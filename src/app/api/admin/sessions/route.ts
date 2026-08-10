import { NextRequest } from "next/server";
import { requireSuperadmin } from "@/lib/auth/guards";
import { parsePaginationParams } from "@/lib/http/pagination";
import { apiSuccess } from "@/lib/http/response";
import { handleRouteError } from "@/lib/http/error";
import { getAdminSessions } from "@/features/sessions/queries";
import { createAuditLog } from "@/features/audit/service";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireSuperadmin();
    const pagination = parsePaginationParams(req.nextUrl.searchParams);

    const result = await getAdminSessions(pagination);

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    await createAuditLog({
      userId: admin.userId,
      action: "ADMIN_SESSION_VIEW",
      module: "admin",
      newData: { page: pagination.page, search: pagination.search },
      ipAddress,
      userAgent,
    });

    const totalPages = Math.ceil(result.totalItems / pagination.limit) || 1;

    return apiSuccess(result.data, "Sessions retrieved successfully.", 200, {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: result.totalItems,
      totalPages,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
