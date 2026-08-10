import crypto from "node:crypto";
import { pool } from "@/lib/db/pool";
import { PaginationParams } from "@/lib/http/pagination";
import { Category, CategoryRow } from "./types";

const SORT_ALLOWLIST: Record<string, string> = {
  createdAt: "created_at",
  categoryName: "category_name",
  recipientName: "recipient_name",
  accountNumber: "account_number",
  address: "address",
};

export function mapRowToCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    userId: row.user_id,
    categoryName: row.category_name,
    recipientName: row.recipient_name,
    accountNumber: row.account_number,
    address: row.address,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function getCategories(userId: string): Promise<Category[]> {
  const { rows } = await pool.query<CategoryRow>(
    `SELECT * FROM categories WHERE user_id = $1 AND deleted_at IS NULL ORDER BY category_name ASC`,
    [userId]
  );
  return rows.map(mapRowToCategory);
}

export async function getPaginatedCategories(
  userId: string,
  params: PaginationParams
): Promise<{ data: Category[]; totalItems: number }> {
  const { limit, offset, search, sort, order } = params;

  const sortColumn = SORT_ALLOWLIST[sort || "createdAt"] || "created_at";
  const orderDirection = order === "asc" ? "ASC" : "DESC";

  const conditions = ["user_id = $1", "deleted_at IS NULL"];
  const queryParams: unknown[] = [userId];

  if (search) {
    queryParams.push(`%${search}%`);
    const searchIdx = queryParams.length;
    conditions.push(
      `(category_name ILIKE $${searchIdx} OR recipient_name ILIKE $${searchIdx} OR account_number ILIKE $${searchIdx} OR address ILIKE $${searchIdx})`
    );
  }

  const whereClause = conditions.join(" AND ");

  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM categories WHERE ${whereClause}`,
    queryParams
  );
  const totalItems = parseInt(countRes.rows[0]?.count || "0", 10);

  const dataParams = [...queryParams, limit, offset];
  const limitIdx = queryParams.length + 1;
  const offsetIdx = queryParams.length + 2;

  const dataRes = await pool.query<CategoryRow>(
    `SELECT * FROM categories
     WHERE ${whereClause}
     ORDER BY ${sortColumn} ${orderDirection}, id DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams
  );

  return {
    data: dataRes.rows.map(mapRowToCategory),
    totalItems,
  };
}

export async function getCategoryById(userId: string, id: string): Promise<Category | null> {
  const { rows } = await pool.query<CategoryRow>(
    `SELECT * FROM categories WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL LIMIT 1`,
    [id, userId]
  );
  if (!rows[0]) return null;
  return mapRowToCategory(rows[0]);
}

export async function createCategory(
  userId: string,
  data: {
    categoryName: string;
    recipientName?: string | null;
    accountNumber?: string | null;
    address?: string | null;
  }
): Promise<Category> {
  const id = crypto.randomUUID();
  const { rows } = await pool.query<CategoryRow>(
    `INSERT INTO categories (
      id, user_id, category_name, recipient_name, account_number, address, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, NOW(), NOW()
    ) RETURNING *`,
    [
      id,
      userId,
      data.categoryName.trim(),
      data.recipientName?.trim() || null,
      data.accountNumber?.trim() || null,
      data.address?.trim() || null,
    ]
  );
  return mapRowToCategory(rows[0]!);
}

export async function updateCategory(
  userId: string,
  id: string,
  data: {
    categoryName?: string;
    recipientName?: string | null;
    accountNumber?: string | null;
    address?: string | null;
  }
): Promise<Category | null> {
  const { rows } = await pool.query<CategoryRow>(
    `UPDATE categories SET
      category_name = COALESCE($1, category_name),
      recipient_name = COALESCE($2, recipient_name),
      account_number = COALESCE($3, account_number),
      address = COALESCE($4, address),
      updated_at = NOW()
     WHERE id = $5 AND user_id = $6 AND deleted_at IS NULL
     RETURNING *`,
    [
      data.categoryName?.trim() ?? null,
      data.recipientName !== undefined ? (data.recipientName?.trim() || null) : null,
      data.accountNumber !== undefined ? (data.accountNumber?.trim() || null) : null,
      data.address !== undefined ? (data.address?.trim() || null) : null,
      id,
      userId,
    ]
  );
  if (!rows[0]) return null;
  return mapRowToCategory(rows[0]);
}

export async function deleteCategory(userId: string, id: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE categories SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
    [id, userId]
  );
  return (rowCount ?? 0) > 0;
}
