import crypto from "node:crypto";
import { pool } from "@/lib/db/pool";
import { withTransaction } from "@/lib/db/transaction";
import { AppError } from "@/lib/http/error";

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function sanitizeInetIp(ip?: string | null): string | null {
  if (!ip || !ip.trim()) return null;
  const first = ip.split(",")[0]?.trim();
  return first || null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  auth_method: "credentials" | "google";
  refresh_token_hash: string;
  previous_refresh_token_hash?: string | null;
  previous_refresh_valid_until?: Date | null;
  access_jti?: string | null;
  remember_me: boolean;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: Date;
  updated_at: Date;
  last_seen_at: Date;
  access_expires_at: Date;
  refresh_expires_at: Date;
  revoked_at?: Date | null;
  revoked_reason?: string | null;
}

export interface CreateSessionResult {
  sessionId: string;
  userId: string;
  rawRefreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}

export async function createSession(
  userId: string,
  authMethod: "credentials" | "google",
  rememberMe = false,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<CreateSessionResult> {
  const sessionId = crypto.randomUUID();
  const rawRefreshToken = crypto.randomBytes(32).toString("hex");
  const refreshTokenHash = hashToken(rawRefreshToken);
  const cleanIp = sanitizeInetIp(ipAddress);

  const accessTtl = parseInt(process.env.AUTH_ACCESS_TTL_SECONDS || "900", 10);
  const refreshTtl = rememberMe
    ? parseInt(process.env.AUTH_REMEMBER_REFRESH_TTL_SECONDS || "7776000", 10)
    : parseInt(process.env.AUTH_REFRESH_TTL_SECONDS || "2592000", 10);

  const now = new Date();
  const accessExpiresAt = new Date(now.getTime() + accessTtl * 1000);
  const refreshExpiresAt = new Date(now.getTime() + refreshTtl * 1000);

  await pool.query(
    `INSERT INTO sessions (
      id, user_id, auth_method, refresh_token_hash, remember_me, ip_address, user_agent,
      created_at, updated_at, last_seen_at, access_expires_at, refresh_expires_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW(), $8, $9)`,
    [
      sessionId,
      userId,
      authMethod,
      refreshTokenHash,
      rememberMe,
      cleanIp,
      userAgent || null,
      accessExpiresAt,
      refreshExpiresAt,
    ]
  );

  return {
    sessionId,
    userId,
    rawRefreshToken,
    accessExpiresAt,
    refreshExpiresAt,
  };
}

export interface RotateSessionResult {
  sessionId: string;
  userId: string;
  role: "user" | "superadmin";
  rawRefreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}

export async function rotateSessionToken(
  rawRefreshToken: string,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<RotateSessionResult> {
  const presentedHash = hashToken(rawRefreshToken);
  const cleanIp = sanitizeInetIp(ipAddress);

  return withTransaction(async (client) => {
    // 1. Lock and fetch session row matching current or valid previous hash
    const { rows: sessionRows } = await client.query<SessionRow>(
      `SELECT * FROM sessions
       WHERE (refresh_token_hash = $1 OR (previous_refresh_token_hash = $1 AND previous_refresh_valid_until > NOW()))
       FOR UPDATE`,
      [presentedHash]
    );

    const session = sessionRows[0];
    if (!session) {
      throw new AppError(401, "SESSION_EXPIRED", "Invalid or expired session token.");
    }

    if (session.revoked_at) {
      throw new AppError(401, "SESSION_REVOKED", "Session has been revoked.");
    }

    if (new Date(session.refresh_expires_at) <= new Date()) {
      throw new AppError(401, "SESSION_EXPIRED", "Session expired. Please log in again.");
    }

    // 2. Fetch user and verify active status
    const { rows: userRows } = await client.query<{
      id: string;
      role: "user" | "superadmin";
      status: string;
      deleted_at: Date | null;
    }>(
      `SELECT id, role, status, deleted_at FROM users WHERE id = $1`,
      [session.user_id]
    );

    const user = userRows[0];
    if (!user || user.deleted_at) {
      throw new AppError(401, "ACCOUNT_INACTIVE", "Account no longer exists.");
    }

    if (user.status === "blocked") {
      throw new AppError(401, "ACCOUNT_BLOCKED", "Your account has been blocked.");
    }

    if (user.status === "inactive") {
      throw new AppError(401, "ACCOUNT_INACTIVE", "Your account is inactive.");
    }

    // 3. Generate new refresh token
    const newRawRefreshToken = crypto.randomBytes(32).toString("hex");
    const newRefreshHash = hashToken(newRawRefreshToken);

    const graceSeconds = parseInt(process.env.AUTH_REFRESH_GRACE_SECONDS || "30", 10);
    const graceValidUntil = new Date(Date.now() + graceSeconds * 1000);

    const accessTtl = parseInt(process.env.AUTH_ACCESS_TTL_SECONDS || "900", 10);
    const refreshTtl = session.remember_me
      ? parseInt(process.env.AUTH_REMEMBER_REFRESH_TTL_SECONDS || "7776000", 10)
      : parseInt(process.env.AUTH_REFRESH_TTL_SECONDS || "2592000", 10);

    const accessExpiresAt = new Date(Date.now() + accessTtl * 1000);
    const refreshExpiresAt = new Date(Date.now() + refreshTtl * 1000);

    await client.query(
      `UPDATE sessions
       SET previous_refresh_token_hash = refresh_token_hash,
           previous_refresh_valid_until = $1,
           refresh_token_hash = $2,
           updated_at = NOW(),
           last_seen_at = NOW(),
           access_expires_at = $3,
           refresh_expires_at = $4,
           ip_address = COALESCE($5, ip_address),
           user_agent = COALESCE($6, user_agent)
       WHERE id = $7`,
      [
        graceValidUntil,
        newRefreshHash,
        accessExpiresAt,
        refreshExpiresAt,
        cleanIp,
        userAgent || null,
        session.id,
      ]
    );

    return {
      sessionId: session.id,
      userId: user.id,
      role: user.role,
      rawRefreshToken: newRawRefreshToken,
      accessExpiresAt,
      refreshExpiresAt,
    };
  });
}

export async function revokeSession(sessionId: string, reason = "user_signout"): Promise<void> {
  await pool.query(
    `UPDATE sessions SET revoked_at = NOW(), revoked_reason = $1 WHERE id = $2 AND revoked_at IS NULL`,
    [reason, sessionId]
  );
}

export async function revokeAllUserSessions(userId: string, reason = "user_blocked"): Promise<void> {
  await pool.query(
    `UPDATE sessions SET revoked_at = NOW(), revoked_reason = $1 WHERE user_id = $2 AND revoked_at IS NULL`,
    [reason, userId]
  );
}
