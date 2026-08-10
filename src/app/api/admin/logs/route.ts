import { NextRequest } from "next/server";
import { requireSuperadmin } from "@/lib/auth/guards";
import { parsePaginationParams } from "@/lib/http/pagination";
import { apiSuccess } from "@/lib/http/response";
import { handleRouteError } from "@/lib/http/error";
import { pool } from "@/lib/db/pool";
import { createAuditLog } from "@/features/audit/service";

export interface AuditLogRow {
  id: string;
  user_id: string | null;
  user_email: string | null;
  action: string;
  module: string;
  old_data: unknown;
  new_data: unknown;
  ip_address: string | null;
  user_agent: string | null;
  created_at: Date;
}

export async function GET(req: NextRequest) {
  try {
    const admin = await requireSuperadmin();
    const pagination = parsePaginationParams(req.nextUrl.searchParams);
    const { limit, offset, search } = pagination;

    const conditions: string[] = [];
    const queryParams: unknown[] = [];

    if (search) {
      queryParams.push(`%${search}%`);
      const idx = queryParams.length;
      conditions.push(`(l.action ILIKE $${idx} OR l.module ILIKE $${idx} OR u.email ILIKE $${idx})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await pool.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM audit_logs l LEFT JOIN users u ON l.user_id = u.id ${whereClause}`,
      queryParams
    );
    const totalItems = parseInt(countRes.rows[0]?.count || "0", 10);

    const dataParams = [...queryParams, limit, offset];
    const limitIdx = queryParams.length + 1;
    const offsetIdx = queryParams.length + 2;

    const dataRes = await pool.query<AuditLogRow>(
      `SELECT l.id, l.user_id, u.email as user_email, l.action, l.module,
              l.old_data, l.new_data, l.ip_address, l.user_agent, l.created_at
       FROM audit_logs l
       LEFT JOIN users u ON l.user_id = u.id
       ${whereClause}
       ORDER BY l.created_at DESC, l.id DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    await createAuditLog({
      userId: admin.userId,
      action: "ADMIN_LOG_VIEW",
      module: "admin",
      newData: { page: pagination.page, search: pagination.search },
      ipAddress,
      userAgent,
    });

    const data = dataRes.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      userEmail: row.user_email || "System/Public",
      action: row.action,
      module: row.module,
      oldData: row.old_data,
      newData: row.new_data,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      createdAt: row.created_at.toISOString(),
    }));

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return apiSuccess(data, "Audit logs retrieved successfully.", 200, {
      page: pagination.page,
      limit: pagination.limit,
      totalItems,
      totalPages,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
