-- VentureGuide production hardening phase 2
-- Expand-only migration: additive objects and constraints safe for rolling deploys.

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS locked_by text;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS locked_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS heartbeat_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS cancel_requested_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS workflow_run_id varchar;

CREATE UNIQUE INDEX IF NOT EXISTS jobs_idempotency_key_unique_idx
  ON jobs (idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS jobs_claimable_idx
  ON jobs (status, next_attempt_at, created_at)
  WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS jobs_active_lease_idx
  ON jobs (lease_expires_at)
  WHERE status = 'running';
CREATE INDEX IF NOT EXISTS jobs_workflow_run_idx ON jobs (workflow_run_id);

DO $$
BEGIN
  ALTER TABLE jobs
    ADD CONSTRAINT jobs_status_phase2_check
    CHECK (status IN (
      'queued', 'running', 'completed', 'completed_with_warnings',
      'failed', 'cancelled'
    )) NOT VALID;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS security_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN (
    'password_reset', 'email_verification', 'mfa_login', 'admin_invitation'
  )),
  token_hash text NOT NULL UNIQUE,
  family_id uuid NOT NULL DEFAULT gen_random_uuid(),
  request_ip_hash text,
  device_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS security_tokens_user_purpose_idx
  ON security_tokens (user_id, purpose, issued_at DESC);
CREATE INDEX IF NOT EXISTS security_tokens_expiry_idx
  ON security_tokens (expires_at)
  WHERE used_at IS NULL AND revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS mfa_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  factor_type text NOT NULL DEFAULT 'totp' CHECK (factor_type IN ('totp')),
  secret_ciphertext text NOT NULL,
  recovery_code_hashes jsonb NOT NULL DEFAULT '[]'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  last_used_at timestamptz,
  disabled_at timestamptz
);

CREATE TABLE IF NOT EXISTS auth_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  request_id text,
  ip_hash text,
  user_agent_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_events_user_created_idx
  ON auth_events (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS auth_events_type_created_idx
  ON auth_events (event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS worker_heartbeats (
  worker_name text NOT NULL,
  instance_id text NOT NULL,
  release_sha text,
  status text NOT NULL,
  active_jobs integer NOT NULL DEFAULT 0,
  processed_total bigint NOT NULL DEFAULT 0,
  failed_total bigint NOT NULL DEFAULT 0,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  heartbeat_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (worker_name, instance_id)
);
CREATE INDEX IF NOT EXISTS worker_heartbeats_freshness_idx
  ON worker_heartbeats (worker_name, heartbeat_at DESC);

CREATE TABLE IF NOT EXISTS workflow_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_run_id varchar NOT NULL,
  job_id varchar REFERENCES jobs(id) ON DELETE CASCADE,
  task_name text NOT NULL,
  task_order integer NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  input_hash text,
  result jsonb,
  error text,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workflow_run_id, task_name)
);
CREATE INDEX IF NOT EXISTS workflow_checkpoints_job_idx
  ON workflow_checkpoints (job_id, task_order);

CREATE TABLE IF NOT EXISTS outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL,
  aggregate_id text NOT NULL,
  event_type text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'delivered', 'failed', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 10,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_by text,
  locked_at timestamptz,
  delivered_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS outbox_events_delivery_idx
  ON outbox_events (status, next_attempt_at, created_at)
  WHERE status IN ('pending', 'failed');

CREATE TABLE IF NOT EXISTS bootstrap_state (
  key text PRIMARY KEY,
  completed_at timestamptz NOT NULL,
  completed_by varchar REFERENCES users(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS organization_entitlements (
  organization_id varchar PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'free',
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  effective_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Add foreign keys without a table rewrite or immediate validation. A later
-- contract migration can validate after legacy orphan checks are clean.
DO $$
BEGIN
  ALTER TABLE business_plans
    ADD CONSTRAINT business_plans_organization_fk
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    NOT VALID;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE formation_filings
    ADD CONSTRAINT formation_filings_organization_fk
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    NOT VALID;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
