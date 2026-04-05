-- Migration 0011: MFA, activation tracking, growth signals

-- MFA (TOTP) support on users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS mfa_secret TEXT,
  ADD COLUMN IF NOT EXISTS first_value_at TIMESTAMP;

-- Activation events — conversion funnel tracking
CREATE TABLE IF NOT EXISTS activation_events (
  id          SERIAL PRIMARY KEY,
  user_id     VARCHAR REFERENCES users(id) ON DELETE CASCADE,
  event       TEXT NOT NULL,
  metadata    JSONB,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activation_events_user_id ON activation_events(user_id);
CREATE INDEX IF NOT EXISTS idx_activation_events_event    ON activation_events(event);
CREATE INDEX IF NOT EXISTS idx_activation_events_created  ON activation_events(created_at DESC);

-- Growth signals — upsell / retention / expansion recommendations
CREATE TABLE IF NOT EXISTS growth_signals (
  id          SERIAL PRIMARY KEY,
  user_id     VARCHAR NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  signal      TEXT NOT NULL,
  reason      TEXT NOT NULL,
  actioned    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actioned_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_growth_signals_user_id   ON growth_signals(user_id);
CREATE INDEX IF NOT EXISTS idx_growth_signals_signal     ON growth_signals(signal);
CREATE INDEX IF NOT EXISTS idx_growth_signals_actioned   ON growth_signals(actioned);
