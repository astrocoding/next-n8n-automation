import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { parsePaginationParams } from "@/lib/http/pagination";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createTransactionSchema } from "@/features/transactions/schemas";
import { getTransactions, createTransaction } from "@/features/transactions/queries";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const pagination = parsePaginationParams(req.nextUrl.searchParams);

    const result = await getTransactions(user.userId, pagination);

    const totalPages = Math.ceil(result.totalItems / pagination.limit) || 1;

    return apiSuccess(result.data, "Transactions retrieved successfully.", 200, {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: result.totalItems,
      totalPages,
      unmappedCategoriesInfo: result.unmappedCategoriesInfo || [],
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();

    const parsed = createTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        422,
        "VALIDATION_ERROR",
        "Please correct the highlighted fields.",
        parsed.error.flatten().fieldErrors
      );
    }

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const transaction = await createTransaction(
      user.userId,
      parsed.data,
      ipAddress,
      userAgent
    );

    return apiSuccess(transaction, "Transaction created successfully.", 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
