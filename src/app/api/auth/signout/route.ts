import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { ACCESS_COOKIE_NAME, clearAuthCookies } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { revokeSession } from "@/lib/auth/session";
import { apiSuccess } from "@/lib/http/response";
import { handleRouteError } from "@/lib/http/error";
import { createAuditLog } from "@/features/audit/service";

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

    if (accessToken) {
      const payload = await verifyAccessToken(accessToken);
      if (payload?.sid) {
        await revokeSession(payload.sid, "user_signout");

        const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
        const userAgent = req.headers.get("user-agent");

        await createAuditLog({
          userId: payload.sub,
          action: "AUTH_SIGNOUT",
          module: "auth",
          newData: { sessionId: payload.sid },
          ipAddress,
          userAgent,
        });
      }
    }

    clearAuthCookies(cookieStore);

    return apiSuccess({ success: true }, "Signed out successfully.");
  } catch (err) {
    const cookieStore = await cookies();
    clearAuthCookies(cookieStore);
    return handleRouteError(err);
  }
}
