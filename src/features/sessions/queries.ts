import { pool } from "@/lib/db/pool";
import { withTransaction } from "@/lib/db/transaction";
import { PaginationParams } from "@/lib/http/pagination";
import { createAuditLog } from "@/features/audit/service";

export interface SessionSummary {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  authMethod: string;
  rememberMe: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  lastSeenAt: string;
  refreshExpiresAt: string;
  revokedAt?: string | null;
  revokedReason?: string | null;
  state: "active" | "revoked" | "expired";
}

const SORT_ALLOWLIST: Record<string, string> = {
  createdAt: "s.created_at",
  lastSeenAt: "s.last_seen_at",
  refreshExpiresAt: "s.refresh_expires_at",
};

export async function getAdminSessions(
  params: PaginationParams
): Promise<{ data: SessionSummary[]; totalItems: number }> {
  const { limit, offset, search, sort, order } = params;

  const sortColumn = SORT_ALLOWLIST[sort || "createdAt"] || "s.created_at";
  const orderDirection = order === "asc" ? "ASC" : "DESC";

  const conditions: string[] = [];
  const queryParams: unknown[] = [];

  if (search) {
    queryParams.push(`%${search}%`);
    const idx = queryParams.length;
    conditions.push(`(u.name ILIKE $${idx} OR u.email ILIKE $${idx} OR s.ip_address::text ILIKE $${idx})`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM sessions s JOIN users u ON s.user_id = u.id ${whereClause}`,
    queryParams
  );
  const totalItems = parseInt(countRes.rows[0]?.count || "0", 10);

  const dataParams = [...queryParams, limit, offset];
  const limitIdx = queryParams.length + 1;
  const offsetIdx = queryParams.length + 2;

  const dataRes = await pool.query<{
    id: string;
    user_id: string;
    user_name: string;
    user_email: string;
    auth_method: string;
    remember_me: boolean;
    ip_address: string | null;
    user_agent: string | null;
    created_at: Date;
    last_seen_at: Date;
    refresh_expires_at: Date;
    revoked_at: Date | null;
    revoked_reason: string | null;
  }>(
    `SELECT s.id, s.user_id, u.name as user_name, u.email as user_email,
            s.auth_method, s.remember_me, s.ip_address, s.user_agent,
            s.created_at, s.last_seen_at, s.refresh_expires_at, s.revoked_at, s.revoked_reason
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     ${whereClause}
     ORDER BY ${sortColumn} ${orderDirection}, s.id DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams
  );

  const now = new Date();

  const data: SessionSummary[] = dataRes.rows.map((row) => {
    let state: "active" | "revoked" | "expired" = "active";
    if (row.revoked_at) {
      state = "revoked";
    } else if (new Date(row.refresh_expires_at) <= now) {
      state = "expired";
    }

    return {
      id: row.id,
      userId: row.user_id,
      userName: row.user_name,
      userEmail: row.user_email,
      authMethod: row.auth_method,
      rememberMe: row.remember_me,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      createdAt: row.created_at.toISOString(),
      lastSeenAt: row.last_seen_at.toISOString(),
      refreshExpiresAt: row.refresh_expires_at.toISOString(),
      revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
      revokedReason: row.revoked_reason,
      state,
    };
  });

  return { data, totalItems };
}

export async function revokeAdminSession(
  adminUserId: string,
  sessionId: string,
  reason = "admin_revoked",
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<boolean> {
  return withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE sessions SET revoked_at = NOW(), revoked_reason = $1 WHERE id = $2 AND revoked_at IS NULL`,
      [reason, sessionId]
    );

    if ((res.rowCount ?? 0) === 0) return false;

    await createAuditLog(
      {
        userId: adminUserId,
        action: "AUTH_SESSION_REVOKE",
        module: "sessions",
        newData: { sessionId, reason },
        ipAddress,
        userAgent,
      },
      client
    );

    return true;
  });
}
