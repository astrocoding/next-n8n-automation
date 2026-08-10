-- Migration: 0004_add_transaction_code.sql
-- Adds transaction_code column to transactions table for order/invoice tracking

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS transaction_code TEXT;
CREATE INDEX IF NOT EXISTS transactions_transaction_code_idx ON transactions (transaction_code);
