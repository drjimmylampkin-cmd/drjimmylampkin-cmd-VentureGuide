ALTER TABLE mfa_factors
  ADD COLUMN IF NOT EXISTS factor_version integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS mfa_factors_user_version_idx
  ON mfa_factors (user_id, factor_version);
