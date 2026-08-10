import { cookies } from "next/headers";
import { ACCESS_COOKIE_NAME } from "./cookies";
import { verifyAccessToken, AccessTokenPayload } from "./jwt";
import { pool } from "@/lib/db/pool";
import { AppError } from "@/lib/http/error";
import { auth } from "@/auth";

export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  role: "user" | "superadmin";
  email: string;
  name: string;
}

export async function requireActiveSession(): Promise<AuthenticatedUser> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  if (!token) {
    // Fallback: check NextAuth session if access_token cookie is missing
    const nextAuthSession = await auth();
    if (nextAuthSession?.user?.id) {
      const userId = nextAuthSession.user.id;
      const { rows: uRows } = await pool.query<{
        id: string;
        role: "user" | "superadmin";
        status: string;
        email: string;
        name: string;
        deleted_at: Date | null;
      }>(
        `SELECT id, role, status, email, name, deleted_at FROM users WHERE id = $1`,
        [userId]
      );
      const u = uRows[0];
      if (u && !u.deleted_at && u.status === "active") {
        return {
          userId: u.id,
          sessionId: "nextauth-session",
          role: u.role,
          email: u.email,
          name: u.name,
        };
      }
    }

    throw new AppError(401, "AUTH_REQUIRED", "Authentication required.");
  }

  const payload: AccessTokenPayload | null = await verifyAccessToken(token);
  if (!payload) {
    // Fallback: check NextAuth session if access token expired
    const nextAuthSession = await auth();
    if (nextAuthSession?.user?.id) {
      const userId = nextAuthSession.user.id;
      const { rows: uRows } = await pool.query<{
        id: string;
        role: "user" | "superadmin";
        status: string;
        email: string;
        name: string;
        deleted_at: Date | null;
      }>(
        `SELECT id, role, status, email, name, deleted_at FROM users WHERE id = $1`,
        [userId]
      );
      const u = uRows[0];
      if (u && !u.deleted_at && u.status === "active") {
        return {
          userId: u.id,
          sessionId: "nextauth-session",
          role: u.role,
          email: u.email,
          name: u.name,
        };
      }
    }

    throw new AppError(401, "ACCESS_TOKEN_EXPIRED", "Access token expired or invalid.");
  }

  // Double check session & user state in database
  const { rows } = await pool.query<{
    user_id: string;
    role: "user" | "superadmin";
    status: string;
    email: string;
    name: string;
    deleted_at: Date | null;
    revoked_at: Date | null;
  }>(
    `SELECT u.id as user_id, u.role, u.status, u.email, u.name, u.deleted_at, s.revoked_at
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.id = $1`,
    [payload.sid]
  );

  const row = rows[0];
  if (!row || row.revoked_at) {
    throw new AppError(401, "SESSION_REVOKED", "Session has been revoked.");
  }

  if (row.deleted_at || row.status === "inactive") {
    throw new AppError(401, "ACCOUNT_INACTIVE", "Account is inactive.");
  }

  if (row.status === "blocked") {
    throw new AppError(401, "ACCOUNT_BLOCKED", "Account is blocked.");
  }

  return {
    userId: row.user_id,
    sessionId: payload.sid,
    role: row.role,
    email: row.email,
    name: row.name,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await requireActiveSession();
  return user;
}

export async function requireSuperadmin(): Promise<AuthenticatedUser> {
  const user = await requireActiveSession();
  if (user.role !== "superadmin") {
    throw new AppError(403, "FORBIDDEN", "Access denied. Superadmin privileges required.");
  }
  return user;
}
