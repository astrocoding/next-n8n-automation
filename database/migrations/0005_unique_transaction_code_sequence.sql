-- Migration: 0005_unique_transaction_code_sequence.sql
-- Enforces uniqueness per user for (transaction_code, product_sequence) combination

-- 1. Deduplicate any existing duplicate transactions keeping the latest row
DELETE FROM transactions t1
USING transactions t2
WHERE t1.created_at < t2.created_at
  AND t1.user_id = t2.user_id
  AND t1.transaction_code IS NOT NULL
  AND t1.transaction_code = t2.transaction_code
  AND COALESCE(t1.product_sequence, 1) = COALESCE(t2.product_sequence, 1)
  AND t1.deleted_at IS NULL
  AND t2.deleted_at IS NULL;

-- 2. Create unique partial index on active transactions
CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_user_code_seq
ON transactions (user_id, transaction_code, COALESCE(product_sequence, 1))
WHERE deleted_at IS NULL AND transaction_code IS NOT NULL;
