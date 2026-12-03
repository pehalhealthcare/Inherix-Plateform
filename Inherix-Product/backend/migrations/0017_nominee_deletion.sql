ALTER TABLE nominees
  ADD COLUMN IF NOT EXISTS deletion_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS deletion_expires_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_nominees_deletion_token_hash ON nominees(deletion_token_hash);
