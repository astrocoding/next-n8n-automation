-- Migration: 0002_add_auth_account_access_token.sql
-- Adds access_token column to auth_accounts to persist OAuth tokens for API integrations

ALTER TABLE auth_accounts ADD COLUMN IF NOT EXISTS access_token TEXT;
