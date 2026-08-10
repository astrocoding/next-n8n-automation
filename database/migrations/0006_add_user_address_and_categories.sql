-- Migration: 0006_add_user_address_and_categories.sql
-- Adds address column to users table and creates categories table with transaction matching index

ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL,
  recipient_name TEXT,
  account_number TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS categories_user_idx ON categories (user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS categories_matching_idx ON categories (user_id, recipient_name, address) WHERE deleted_at IS NULL;
