import { pool } from "@/lib/db/pool";
import { withTransaction } from "@/lib/db/transaction";
import { PaginationParams } from "@/lib/http/pagination";
import { createAuditLog } from "@/features/audit/service";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: "user" | "superadmin";
  status: "active" | "inactive" | "blocked";
  address?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

const SORT_ALLOWLIST: Record<string, string> = {
  createdAt: "created_at",
  name: "name",
  email: "email",
  role: "role",
  status: "status",
};

export async function getUsers(
  params: PaginationParams
): Promise<{ data: UserSummary[]; totalItems: number }> {
  const { limit, offset, search, sort, order } = params;

  const sortColumn = SORT_ALLOWLIST[sort || "createdAt"] || "created_at";
  const orderDirection = order === "asc" ? "ASC" : "DESC";

  const conditions = ["deleted_at IS NULL"];
  const queryParams: unknown[] = [];

  if (search) {
    queryParams.push(`%${search}%`);
    const idx = queryParams.length;
    conditions.push(`(name ILIKE $${idx} OR email ILIKE $${idx})`);
  }

  const whereClause = conditions.join(" AND ");

  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM users WHERE ${whereClause}`,
    queryParams
  );
  const totalItems = parseInt(countRes.rows[0]?.count || "0", 10);

  const dataParams = [...queryParams, limit, offset];
  const limitIdx = queryParams.length + 1;
  const offsetIdx = queryParams.length + 2;

  const dataRes = await pool.query<{
    id: string;
    name: string;
    email: string;
    role: "user" | "superadmin";
    status: "active" | "inactive" | "blocked";
    address: string | null;
    created_at: Date;
    updated_at: Date;
    deleted_at: Date | null;
  }>(
    `SELECT id, name, email, role, status, address, created_at, updated_at, deleted_at
     FROM users
     WHERE ${whereClause}
     ORDER BY ${sortColumn} ${orderDirection}, id DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams
  );

  const data: UserSummary[] = dataRes.rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    address: row.address,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
  }));

  return { data, totalItems };
}

export async function updateUserStatus(
  adminUserId: string,
  targetUserId: string,
  newStatus: "active" | "inactive" | "blocked",
  reason?: string,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<boolean> {
  return withTransaction(async (client) => {
    const { rows: existingRows } = await client.query<{
      id: string;
      status: string;
    }>("SELECT id, status FROM users WHERE id = $1 AND deleted_at IS NULL", [targetUserId]);

    const existing = existingRows[0];
    if (!existing) return false;

    await client.query("UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2", [
      newStatus,
      targetUserId,
    ]);

    // If blocking, revoke all active sessions for this user
    if (newStatus === "blocked") {
      await client.query(
        "UPDATE sessions SET revoked_at = NOW(), revoked_reason = $1 WHERE user_id = $2 AND revoked_at IS NULL",
        [reason || "admin_blocked_user", targetUserId]
      );
    }

    await createAuditLog(
      {
        userId: adminUserId,
        action: "USER_STATUS_CHANGE",
        module: "users",
        oldData: { userId: targetUserId, status: existing.status },
        newData: { userId: targetUserId, status: newStatus, reason },
        ipAddress,
        userAgent,
      },
      client
    );

    return true;
  });
}
