-- Migration: 0002_transactions.sql
-- Creates transactions table for user financial transaction management

CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  marketplace TEXT,
  transaction_type TEXT,
  transaction_date TIMESTAMPTZ,
  store_name TEXT,
  product_sequence INTEGER CHECK (product_sequence IS NULL OR product_sequence > 0),
  product_name TEXT NOT NULL,
  product_qty NUMERIC(18, 3),
  product_price NUMERIC(18, 2),
  customer_number TEXT,
  customer_name TEXT,
  token_number TEXT,
  recipient_name TEXT,
  address TEXT,
  subtotal NUMERIC(18, 2),
  seller_discount NUMERIC(18, 2),
  platform_discount NUMERIC(18, 2),
  shipping_cost NUMERIC(18, 2),
  shipping_discount NUMERIC(18, 2),
  shipping_insurance NUMERIC(18, 2),
  cod_fee NUMERIC(18, 2),
  voucher_discount NUMERIC(18, 2),
  service_fee NUMERIC(18, 2),
  total_payment NUMERIC(18, 2),
  received_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS transactions_user_created_idx ON transactions (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS transactions_user_transaction_date_idx ON transactions (user_id, transaction_date DESC) WHERE deleted_at IS NULL;
