-- 002_reconcile_schema.sql
-- Safe, idempotent reconciliation for databases initialized with either the original
-- server/schema.pg.sql or server/migrations/001_init.sql.
-- Keeps existing generated geography `location` columns intact; API outputs exclude them
-- via explicit projections in application code.

CREATE OR REPLACE FUNCTION unixepoch() RETURNS BIGINT
LANGUAGE SQL VOLATILE
AS $$ SELECT EXTRACT(EPOCH FROM clock_timestamp())::BIGINT $$;

CREATE INDEX IF NOT EXISTS idx_users_referral_code_lower ON users(lower(referral_code));
CREATE INDEX IF NOT EXISTS idx_coupons_code_lower ON coupons(lower(code));

-- Ensure users.wallet_balance has a non-negative CHECK constraint (works whether created
-- inline by 001_init.sql or added onto an existing schema.pg.sql database).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
     WHERE n.nspname = current_schema()
       AND t.relname = 'users'
       AND c.contype = 'c'
       AND pg_get_constraintdef(c.oid) ILIKE '%wallet_balance%'
       AND pg_get_constraintdef(c.oid) LIKE '%>= 0%'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_wallet_balance_nonneg CHECK (wallet_balance >= 0) NOT VALID;
    ALTER TABLE users VALIDATE CONSTRAINT users_wallet_balance_nonneg;
  END IF;
END $$;

-- Ensure holidays(scope, ref_id, date) enforces UNIQUE NULLS NOT DISTINCT so duplicate
-- platform holidays (where ref_id IS NULL) cannot be inserted concurrently.
DO $$
DECLARE
  existing_name TEXT;
  already_distinct BOOLEAN;
BEGIN
  SELECT c.conname, i.indnullsnotdistinct
    INTO existing_name, already_distinct
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_index i ON i.indexrelid = c.conindid
   WHERE n.nspname = current_schema()
     AND t.relname = 'holidays'
     AND c.contype = 'u'
     AND pg_get_constraintdef(c.oid) LIKE '%(scope, ref_id, date)%'
   LIMIT 1;

  IF existing_name IS NULL THEN
    ALTER TABLE holidays
      ADD CONSTRAINT holidays_scope_ref_id_date_key UNIQUE NULLS NOT DISTINCT (scope, ref_id, date);
  ELSIF NOT already_distinct THEN
    EXECUTE format('ALTER TABLE holidays DROP CONSTRAINT %I', existing_name);
    ALTER TABLE holidays
      ADD CONSTRAINT holidays_scope_ref_id_date_key UNIQUE NULLS NOT DISTINCT (scope, ref_id, date);
  END IF;
END $$;
