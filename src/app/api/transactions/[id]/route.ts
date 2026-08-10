import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { updateTransactionSchema } from "@/features/transactions/schemas";
import {
  getTransactionById,
  updateTransaction,
  softDeleteTransaction,
} from "@/features/transactions/queries";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const transaction = await getTransactionById(user.userId, id);
    if (!transaction) {
      return apiError(404, "RESOURCE_NOT_FOUND", "Transaction not found.");
    }

    return apiSuccess(transaction, "Transaction retrieved successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = await req.json();

    const parsed = updateTransactionSchema.safeParse(body);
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

    const updated = await updateTransaction(
      user.userId,
      id,
      parsed.data,
      ipAddress,
      userAgent
    );

    if (!updated) {
      return apiError(404, "RESOURCE_NOT_FOUND", "Transaction not found or not owned.");
    }

    return apiSuccess(updated, "Transaction updated successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const deleted = await softDeleteTransaction(user.userId, id, ipAddress, userAgent);
    if (!deleted) {
      return apiError(404, "RESOURCE_NOT_FOUND", "Transaction not found or not owned.");
    }

    return apiSuccess({ success: true }, "Transaction deleted successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}
