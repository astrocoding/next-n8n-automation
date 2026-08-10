import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { cookies } from "next/headers";
import { pool } from "@/lib/db/pool";
import { validatePasswordPolicy, hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { signAccessToken } from "@/lib/auth/jwt";
import { setAuthCookies } from "@/lib/auth/cookies";
import { apiSuccess } from "@/lib/http/response";
import { apiError, handleRouteError } from "@/lib/http/error";
import { createAuditLog } from "@/features/audit/service";

const registerSchema = z
  .object({
    name: z.string().min(2, "Full name must be at least 2 characters long.").max(120),
    email: z.string().email("Invalid email format.").max(254),
    password: z.string(),
    confirmPassword: z.string(),
    rememberMe: z.boolean().optional().default(false),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(
        422,
        "VALIDATION_ERROR",
        "Please correct the highlighted fields.",
        parsed.error.flatten().fieldErrors
      );
    }

    const { name, email: rawEmail, password, rememberMe } = parsed.data;
    const email = rawEmail.trim().toLowerCase();

    // Password policy check
    const passwordPolicy = validatePasswordPolicy(password);
    if (!passwordPolicy.isValid) {
      return apiError(
        422,
        "VALIDATION_ERROR",
        "Password does not meet complexity requirements.",
        { password: passwordPolicy.errors }
      );
    }

    // Duplicate email check
    const { rows: existingRows } = await pool.query<{ id: string }>(
      `SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL LIMIT 1`,
      [email]
    );

    if (existingRows.length > 0) {
      return apiError(
        409,
        "EMAIL_ALREADY_EXISTS",
        "An account with this email address already exists."
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'user', 'active', NOW(), NOW())`,
      [userId, name, email, passwordHash]
    );

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    // Establish application session
    const sessionRes = await createSession(userId, "credentials", rememberMe, ipAddress, userAgent);
    const { token: accessToken } = await signAccessToken({
      sub: userId,
      sid: sessionRes.sessionId,
      role: "user",
    });

    const cookieStore = await cookies();
    setAuthCookies(cookieStore, accessToken, sessionRes.rawRefreshToken);

    await createAuditLog({
      userId,
      action: "AUTH_REGISTER",
      module: "auth",
      newData: { email, name, role: "user" },
      ipAddress,
      userAgent,
    });

    return apiSuccess(
      {
        user: { id: userId, name, email, role: "user" },
      },
      "Registration successful.",
      201
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
