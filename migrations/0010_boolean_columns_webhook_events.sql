-- Migration 0010: Convert text-as-boolean columns to native boolean (L1)
-- and add webhook_events table for Stripe idempotency (L2).

-- funding_options.active
ALTER TABLE funding_options
  ALTER COLUMN active TYPE BOOLEAN USING (active = 'true'),
  ALTER COLUMN active SET DEFAULT TRUE;

-- resources.active
ALTER TABLE resources
  ALTER COLUMN active TYPE BOOLEAN USING (active = 'true'),
  ALTER COLUMN active SET DEFAULT TRUE;

-- state_compliance.active
ALTER TABLE state_compliance
  ALTER COLUMN active TYPE BOOLEAN USING (active = 'true'),
  ALTER COLUMN active SET DEFAULT TRUE;

-- document_templates.active
ALTER TABLE document_templates
  ALTER COLUMN active TYPE BOOLEAN USING (active = 'true'),
  ALTER COLUMN active SET DEFAULT TRUE;

-- document_templates.pro_only
ALTER TABLE document_templates
  ALTER COLUMN pro_only TYPE BOOLEAN USING (pro_only = 'true'),
  ALTER COLUMN pro_only SET DEFAULT FALSE;

-- partners.active
ALTER TABLE partners
  ALTER COLUMN active TYPE BOOLEAN USING (active = 'true'),
  ALTER COLUMN active SET DEFAULT TRUE;

-- partners.recommended
ALTER TABLE partners
  ALTER COLUMN recommended TYPE BOOLEAN USING (recommended = 'true'),
  ALTER COLUMN recommended SET DEFAULT FALSE;

-- wizard_progress.completed
ALTER TABLE wizard_progress
  ALTER COLUMN completed TYPE BOOLEAN USING (completed = 'true'),
  ALTER COLUMN completed SET DEFAULT FALSE;

-- users.email_verified
ALTER TABLE users
  ALTER COLUMN email_verified TYPE BOOLEAN USING (email_verified = 'true'),
  ALTER COLUMN email_verified SET DEFAULT FALSE;

-- webhook_events: tracks processed Stripe event IDs to ensure idempotency (L2)
CREATE TABLE IF NOT EXISTS webhook_events (
  id          SERIAL PRIMARY KEY,
  event_id    TEXT NOT NULL UNIQUE,
  event_type  TEXT NOT NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_event_id ON webhook_events(event_id);
