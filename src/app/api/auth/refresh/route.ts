import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { REFRESH_COOKIE_NAME, setAuthCookies, clearAuthCookies } from "@/lib/auth/cookies";
import { rotateSessionToken } from "@/lib/auth/session";
import { signAccessToken } from "@/lib/auth/jwt";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createAuditLog } from "@/features/audit/service";

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const rawRefreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

    if (!rawRefreshToken) {
      clearAuthCookies(cookieStore);
      return apiError(401, "SESSION_EXPIRED", "Refresh token missing. Please log in again.");
    }

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    const rotation = await rotateSessionToken(rawRefreshToken, ipAddress, userAgent);

    const { token: accessToken } = await signAccessToken({
      sub: rotation.userId,
      sid: rotation.sessionId,
      role: rotation.role,
    });

    setAuthCookies(cookieStore, accessToken, rotation.rawRefreshToken);

    await createAuditLog({
      userId: rotation.userId,
      action: "AUTH_REFRESH",
      module: "auth",
      newData: { sessionId: rotation.sessionId },
      ipAddress,
      userAgent,
    });

    return apiSuccess({ success: true }, "Session refreshed successfully.");
  } catch (err) {
    const cookieStore = await cookies();
    clearAuthCookies(cookieStore);
    return handleRouteError(err);
  }
}
