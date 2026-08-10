export interface UserSettings {
  id: string;
  userId: string;
  autoRetrieve: boolean;
  period: "daily" | "weekly" | "monthly" | "annually";
  timezone: string;
  notification: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettingsRow {
  id: string;
  user_id: string;
  auto_retrieve: boolean;
  period: string;
  timezone: string;
  notification: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}
