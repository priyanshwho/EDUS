ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_reset_token_hash text,
  ADD COLUMN IF NOT EXISTS password_reset_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS password_version integer NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_password_reset_token
  ON users (password_reset_token_hash) WHERE password_reset_token_hash IS NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
CREATE TABLE IF NOT EXISTS signup_tokens (
  digest text PRIMARY KEY,
  email text NOT NULL,
  username text NOT NULL,
  expires timestamptz NOT NULL
);
