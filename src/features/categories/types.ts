export interface Category {
  id: string;
  userId: string;
  categoryName: string;
  recipientName?: string | null;
  accountNumber?: string | null;
  address?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRow {
  id: string;
  user_id: string;
  category_name: string;
  recipient_name: string | null;
  account_number: string | null;
  address: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}
