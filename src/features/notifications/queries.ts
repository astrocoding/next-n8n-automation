import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { pool } from "@/lib/db/pool";
import { AppNotification, NotificationRow } from "./types";

export const notificationBus = new EventEmitter();
notificationBus.setMaxListeners(100);

export function mapRowToNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    type: (row.type as AppNotification["type"]) || "system",
    metadata: row.metadata,
    isRead: row.is_read,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function getUserNotifications(
  userId: string,
  limit = 20
): Promise<{ data: AppNotification[]; unreadCount: number }> {
  const { rows } = await pool.query<NotificationRow>(
    `SELECT * FROM notifications WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT $2`,
    [userId, limit]
  );

  const countRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = FALSE AND deleted_at IS NULL`,
    [userId]
  );
  const unreadCount = parseInt(countRes.rows[0]?.count || "0", 10);

  return {
    data: rows.map(mapRowToNotification),
    unreadCount,
  };
}

export async function createAndDispatchNotification(
  userId: string,
  data: {
    title: string;
    message: string;
    type?: AppNotification["type"];
    metadata?: Record<string, unknown> | null;
  }
): Promise<AppNotification> {
  const notifType = data.type || "system";

  // AGGREGATION LOGIC FOR BULK TRANSACTIONS:
  // If transaction_bulk notification sent for the same user within last 20 seconds, aggregate it!
  if (notifType === "transaction_bulk" && data.metadata) {
    const { rows: recentRows } = await pool.query<NotificationRow>(
      `SELECT * FROM notifications 
       WHERE user_id = $1 AND type = 'transaction_bulk' AND is_read = FALSE AND deleted_at IS NULL
         AND created_at >= NOW() - INTERVAL '20 seconds'
       ORDER BY created_at DESC LIMIT 1`,
      [userId]
    );

    if (recentRows[0]) {
      const existing = recentRows[0];
      const oldMeta = (existing.metadata || {}) as Record<string, unknown>;
      const newMeta = data.metadata || {};

      const oldTotal = (oldMeta.total_items as number) || 0;
      const oldInserted = (oldMeta.inserted_count as number) || 0;
      const oldSkipped = (oldMeta.skipped_count as number) || 0;
      const oldMp = Array.isArray(oldMeta.marketplaces) ? (oldMeta.marketplaces as string[]) : [];

      const addTotal = (newMeta.total_items as number) || 0;
      const addInserted = (newMeta.inserted_count as number) || 0;
      const addSkipped = (newMeta.skipped_count as number) || 0;
      const addMp = Array.isArray(newMeta.marketplaces) ? (newMeta.marketplaces as string[]) : [];

      const combinedTotal = oldTotal + addTotal;
      const combinedInserted = oldInserted + addInserted;
      const combinedSkipped = oldSkipped + addSkipped;
      const combinedMp = Array.from(new Set([...oldMp, ...addMp]));
      const mpString = combinedMp.join(", ") || "Marketplace";

      const updatedTitle = "New Bulk Transactions Received";
      const updatedMessage = `Processed ${combinedTotal} items (${combinedInserted} inserted, ${combinedSkipped} skipped) from ${mpString}.`;
      const updatedMeta = {
        total_items: combinedTotal,
        inserted_count: combinedInserted,
        skipped_count: combinedSkipped,
        marketplaces: combinedMp,
      };

      const { rows: updatedRows } = await pool.query<NotificationRow>(
        `UPDATE notifications 
         SET title = $1, message = $2, metadata = $3, updated_at = NOW() 
         WHERE id = $4 RETURNING *`,
        [updatedTitle, updatedMessage, JSON.stringify(updatedMeta), existing.id]
      );

      const notification = mapRowToNotification(updatedRows[0]!);
      notificationBus.emit(`notification:${userId}`, notification);
      return notification;
    }
  }

  const id = crypto.randomUUID();
  const { rows } = await pool.query<NotificationRow>(
    `INSERT INTO notifications (
      id, user_id, title, message, type, metadata, is_read, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, FALSE, NOW(), NOW()
    ) RETURNING *`,
    [
      id,
      userId,
      data.title.trim(),
      data.message.trim(),
      notifType,
      data.metadata ? JSON.stringify(data.metadata) : null,
    ]
  );

  const notification = mapRowToNotification(rows[0]!);
  notificationBus.emit(`notification:${userId}`, notification);
  return notification;
}

export async function markNotificationsAsRead(
  userId: string,
  notificationId?: string
): Promise<boolean> {
  if (notificationId) {
    const { rowCount } = await pool.query(
      `UPDATE notifications SET is_read = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [notificationId, userId]
    );
    return (rowCount ?? 0) > 0;
  }

  const { rowCount } = await pool.query(
    `UPDATE notifications SET is_read = TRUE, updated_at = NOW() WHERE user_id = $1 AND is_read = FALSE AND deleted_at IS NULL`,
    [userId]
  );
  return (rowCount ?? 0) > 0;
}
