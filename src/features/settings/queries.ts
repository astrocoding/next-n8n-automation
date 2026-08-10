import crypto from "node:crypto";
import { pool } from "@/lib/db/pool";
import { UserSettings, UserSettingsRow } from "./types";

export function mapRowToUserSettings(row: UserSettingsRow): UserSettings {
  return {
    id: row.id,
    userId: row.user_id,
    autoRetrieve: row.auto_retrieve,
    period: (row.period as UserSettings["period"]) || "daily",
    timezone: row.timezone || "Asia/Jakarta",
    notification: row.notification,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function getUserSettings(userId: string): Promise<UserSettings> {
  const { rows } = await pool.query<UserSettingsRow>(
    `SELECT * FROM user_settings WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`,
    [userId]
  );

  if (rows[0]) {
    return mapRowToUserSettings(rows[0]);
  }

  // If no settings exist yet, create default settings for user
  const id = crypto.randomUUID();
  const insertRes = await pool.query<UserSettingsRow>(
    `INSERT INTO user_settings (
      id, user_id, auto_retrieve, period, timezone, notification, created_at, updated_at
    ) VALUES (
      $1, $2, TRUE, 'daily', 'Asia/Jakarta', TRUE, NOW(), NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
    RETURNING *`,
    [id, userId]
  );

  return mapRowToUserSettings(insertRes.rows[0]!);
}

export async function updateUserSettings(
  userId: string,
  data: {
    autoRetrieve?: boolean;
    period?: UserSettings["period"];
    timezone?: string;
    notification?: boolean;
  }
): Promise<UserSettings> {
  const id = crypto.randomUUID();
  const current = await getUserSettings(userId);

  const newAutoRetrieve = data.autoRetrieve !== undefined ? data.autoRetrieve : current.autoRetrieve;
  const newPeriod = data.period || current.period;
  const newTimezone = data.timezone || current.timezone;
  const newNotification = data.notification !== undefined ? data.notification : current.notification;

  const { rows } = await pool.query<UserSettingsRow>(
    `INSERT INTO user_settings (
      id, user_id, auto_retrieve, period, timezone, notification, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, NOW(), NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      auto_retrieve = EXCLUDED.auto_retrieve,
      period = EXCLUDED.period,
      timezone = EXCLUDED.timezone,
      notification = EXCLUDED.notification,
      updated_at = NOW()
    RETURNING *`,
    [id, userId, newAutoRetrieve, newPeriod, newTimezone, newNotification]
  );

  return mapRowToUserSettings(rows[0]!);
}
