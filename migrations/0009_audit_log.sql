-- Migration 0009: Add audit_logs table (M4)

CREATE TABLE IF NOT EXISTS audit_logs (
  id          SERIAL PRIMARY KEY,
  user_id     VARCHAR REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  resource_type TEXT,
  resource_id VARCHAR,
  details     JSONB,
  ip_address  VARCHAR,
  user_agent  TEXT,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id   ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action     ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
