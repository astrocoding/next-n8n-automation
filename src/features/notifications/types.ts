export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "transaction_bulk" | "retrieve_automation" | "system";
  metadata?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  metadata: Record<string, unknown> | null;
  is_read: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}
