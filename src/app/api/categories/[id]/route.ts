import { NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveSession } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { updateCategory, deleteCategory } from "@/features/categories/queries";

const updateCategorySchema = z.object({
  categoryName: z.string().min(1).max(100).optional(),
  recipientName: z.string().optional().nullable(),
  accountNumber: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveSession();
    const { id } = await params;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "BAD_REQUEST", "Invalid JSON payload.");
    }

    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return apiError(422, "VALIDATION_ERROR", firstIssue?.message || "Validation failed.");
    }

    const updated = await updateCategory(user.userId, id, parsed.data);
    if (!updated) {
      return apiError(404, "RESOURCE_NOT_FOUND", "Category not found.");
    }

    return apiSuccess(updated, "Category updated successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveSession();
    const { id } = await params;

    const success = await deleteCategory(user.userId, id);
    if (!success) {
      return apiError(404, "RESOURCE_NOT_FOUND", "Category not found.");
    }

    return apiSuccess({ id, deleted: true }, "Category deleted successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}
