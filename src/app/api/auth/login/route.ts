import { NextRequest } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { pool } from "@/lib/db/pool";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { signAccessToken } from "@/lib/auth/jwt";
import { setAuthCookies } from "@/lib/auth/cookies";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createAuditLog } from "@/features/audit/service";

import { extractClientIp } from "@/lib/http/ip";

const loginSchema = z.object({
  email: z.string().email("Invalid email format."),
  password: z.string().min(1, "Password is required."),
  rememberMe: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        422,
        "VALIDATION_ERROR",
        "Please correct the highlighted fields.",
        parsed.error.flatten().fieldErrors
      );
    }

    const { email: rawEmail, password, rememberMe } = parsed.data;
    const email = rawEmail.trim().toLowerCase();

    const ipAddress = extractClientIp(req);
    const userAgent = req.headers.get("user-agent");

    const { rows } = await pool.query<{
      id: string;
      name: string;
      email: string;
      password_hash: string | null;
      role: "user" | "superadmin";
      status: string;
      deleted_at: Date | null;
    }>(
      `SELECT id, name, email, password_hash, role, status, deleted_at
       FROM users
       WHERE lower(email) = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );

    const user = rows[0];

    // Generic error to prevent email enumeration
    if (!user || !user.password_hash) {
      await createAuditLog({
        action: "AUTH_LOGIN_FAILURE",
        module: "auth",
        oldData: { email },
        ipAddress,
        userAgent,
      });
      return apiError(401, "AUTH_INVALID_CREDENTIALS", "Invalid email or password.");
    }

    if (user.status === "blocked") {
      await createAuditLog({
        userId: user.id,
        action: "AUTH_LOGIN_FAILURE",
        module: "auth",
        oldData: { email, reason: "blocked" },
        ipAddress,
        userAgent,
      });
      return apiError(401, "ACCOUNT_BLOCKED", "Your account has been blocked.");
    }

    if (user.status === "inactive") {
      await createAuditLog({
        userId: user.id,
        action: "AUTH_LOGIN_FAILURE",
        module: "auth",
        oldData: { email, reason: "inactive" },
        ipAddress,
        userAgent,
      });
      return apiError(401, "ACCOUNT_INACTIVE", "Your account is inactive.");
    }

    const isValidPassword = await verifyPassword(user.password_hash, password);
    if (!isValidPassword) {
      await createAuditLog({
        userId: user.id,
        action: "AUTH_LOGIN_FAILURE",
        module: "auth",
        oldData: { email, reason: "invalid_password" },
        ipAddress,
        userAgent,
      });
      return apiError(401, "AUTH_INVALID_CREDENTIALS", "Invalid email or password.");
    }

    // Create session and set cookies
    const sessionRes = await createSession(user.id, "credentials", rememberMe, ipAddress, userAgent);
    const { token: accessToken } = await signAccessToken({
      sub: user.id,
      sid: sessionRes.sessionId,
      role: user.role,
    });

    const cookieStore = await cookies();
    setAuthCookies(cookieStore, accessToken, sessionRes.rawRefreshToken);

    await createAuditLog({
      userId: user.id,
      action: "AUTH_LOGIN_SUCCESS",
      module: "auth",
      newData: { email, role: user.role },
      ipAddress,
      userAgent,
    });

    return apiSuccess({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    }, "Signed in successfully.");
  } catch (err) {
    return handleRouteError(err);
  }
}
