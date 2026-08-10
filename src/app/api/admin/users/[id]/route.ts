import { NextRequest } from "next/server";
import { requireSuperadmin } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { updateUserStatusSchema } from "@/features/users/schemas";
import { updateUserStatus } from "@/features/users/queries";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperadmin();
    const { id } = await params;
    const body = await req.json();

    const parsed = updateUserStatusSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        422,
        "VALIDATION_ERROR",
        "Please select a valid status.",
        parsed.error.flatten().fieldErrors
      );
    }

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const updated = await updateUserStatus(
      admin.userId,
      id,
      parsed.data.status,
      parsed.data.reason,
      ipAddress,
      userAgent
    );

    if (!updated) {
      return apiError(404, "RESOURCE_NOT_FOUND", "User not found.");
    }

    return apiSuccess({ success: true }, `User status updated to ${parsed.data.status}.`);
  } catch (err) {
    return handleRouteError(err);
  }
}
