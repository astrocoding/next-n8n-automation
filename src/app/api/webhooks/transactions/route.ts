import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { pool } from "@/lib/db/pool";
import { ACCESS_COOKIE_NAME } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createBulkTransactions, RawBulkTransactionItem } from "@/features/transactions/queries";
import { createAndDispatchNotification } from "@/features/notifications/queries";

export async function POST(req: NextRequest) {
  try {
    let userId: string | null = null;

    // 1. Extract user_id from Query Parameters (e.g. ?user_id=...)
    const queryUserId = req.nextUrl.searchParams.get("user_id");
    if (queryUserId && queryUserId.trim()) {
      userId = queryUserId.trim();
    }

    // 2. Extract user_id from Headers if not set
    if (!userId) {
      const headerUserId = req.headers.get("x-user-id") || req.headers.get("user_id");
      if (headerUserId && headerUserId.trim()) {
        userId = headerUserId.trim();
      }
    }

    // 3. Extract user_id from Cookie Session Token if not set
    if (!userId) {
      try {
        const cookieStore = await cookies();
        const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
        if (token) {
          const payload = await verifyAccessToken(token);
          if (payload?.sub) {
            userId = payload.sub;
          }
        }
      } catch {
        // Ignore cookie parsing error
      }
    }

    // 4. Parse JSON body payload
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return apiError(400, "BAD_REQUEST", "Invalid JSON request payload.");
    }

    let items: RawBulkTransactionItem[] = [];
    if (Array.isArray(rawBody)) {
      items = rawBody as RawBulkTransactionItem[];
      if (!userId) {
        for (const item of items) {
          if (typeof item.user_id === "string" && item.user_id.trim()) {
            userId = item.user_id.trim();
            break;
          }
        }
      }
    } else if (rawBody && typeof rawBody === "object") {
      const obj = rawBody as Record<string, unknown>;
      if (Array.isArray(obj.data)) items = obj.data as RawBulkTransactionItem[];
      else if (Array.isArray(obj.items)) items = obj.items as RawBulkTransactionItem[];
      else if (Array.isArray(obj.transactions)) items = obj.transactions as RawBulkTransactionItem[];
      else if (obj.marketplace || obj["Market Place"] || obj.product_name || obj.store_name || obj.transaction_type || obj.total_payment !== undefined) {
        items = [obj as RawBulkTransactionItem];
      }

      if (!userId && typeof obj.user_id === "string" && obj.user_id.trim()) {
        userId = obj.user_id.trim();
      }
    }

    // 5. Fallback: Lookup most recently active logged-in session user in PostgreSQL
    if (!userId) {
      const { rows } = await pool.query<{ user_id: string }>(
        `SELECT s.user_id FROM sessions s
         JOIN users u ON s.user_id = u.id
         WHERE u.status = 'active' AND u.deleted_at IS NULL
         ORDER BY s.updated_at DESC
         LIMIT 1`
      );
      if (rows[0]?.user_id) {
        userId = rows[0].user_id;
      } else {
        const fallbackUser = await pool.query<{ id: string }>(
          `SELECT id FROM users WHERE status = 'active' AND deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`
        );
        userId = fallbackUser.rows[0]?.id || null;
      }
    }

    if (!userId) {
      return apiError(400, "RESOURCE_NOT_FOUND", "No active user found in database to assign transactions.");
    }

    if (items.length === 0) {
      return apiSuccess({ inserted_count: 0, skipped_count: 0, received_count: 0 }, "No transactions found in request payload.");
    }

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    // 6. Perform transactional bulk creation with ON CONFLICT DO NOTHING deduplication
    const result = await createBulkTransactions(userId, items, ipAddress, userAgent);

    // Extract unique marketplaces from items for notification text
    const marketplacesSet = new Set<string>();
    items.forEach((it) => {
      const mp = it["Market Place"] || it.marketplace;
      if (mp) marketplacesSet.add(String(mp));
    });
    const mpString = Array.from(marketplacesSet).join(", ") || "Marketplace";

    // 7. Dispatch real-time notification to WebSocket/SSE & OS Desktop
    await createAndDispatchNotification(userId, {
      title: "New Bulk Transactions Received",
      message: `Processed ${items.length} items (${result.insertedCount} inserted, ${result.skippedCount} skipped) from ${mpString}.`,
      type: "transaction_bulk",
      metadata: {
        total_items: items.length,
        inserted_count: result.insertedCount,
        skipped_count: result.skippedCount,
        marketplaces: Array.from(marketplacesSet),
      },
    });

    return apiSuccess(
      {
        inserted_count: result.insertedCount,
        skipped_count: result.skippedCount,
        received_count: items.length,
        user_id: userId,
      },
      `Successfully processed ${items.length} transactions: ${result.insertedCount} inserted, ${result.skippedCount} skipped (duplicates).`,
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
