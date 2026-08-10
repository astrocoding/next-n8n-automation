import { NextRequest } from "next/server";
import { requireSuperadmin } from "@/lib/auth/guards";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { revokeAdminSession } from "@/features/sessions/queries";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperadmin();
    const { id } = await params;

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const revoked = await revokeAdminSession(
      admin.userId,
      id,
      "admin_manual_revocation",
      ipAddress,
      userAgent
    );

    if (!revoked) {
      return apiError(404, "RESOURCE_NOT_FOUND", "Active session not found.");
    }

    return apiSuccess({ success: true }, "Session revoked successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}
