-- 003_file_blobs.sql
-- Idempotent PostgreSQL BYTEA storage table for durable uploads without an external object store.
-- Compatible with both original server/schema.pg.sql (after 002_reconcile_schema.sql) and 001_init.sql.
-- Never auto-deletes uploaded documents; capacity is enforced by PG_UPLOAD_MAX_TOTAL_BYTES in app code.

CREATE TABLE IF NOT EXISTS file_blobs (
  name TEXT PRIMARY KEY CHECK (name ~ '^[a-f0-9]{32}\.(jpg|png|pdf|webp)$'),
  visibility TEXT NOT NULL CHECK (visibility IN ('private', 'public')),
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  data BYTEA NOT NULL,
  created_at BIGINT NOT NULL DEFAULT unixepoch(),
  CHECK (visibility = 'private' OR mime <> 'application/pdf')
);

CREATE INDEX IF NOT EXISTS idx_file_blobs_visibility ON file_blobs(visibility);
