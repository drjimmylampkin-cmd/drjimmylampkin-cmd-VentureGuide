-- AI audit, tutor, and action telemetry tables. These were only ever declared in
-- shared/schema.ts, so a database built from the migration journal never had
-- them: ai_runs made 0014 fail outright and every action_events insert failed at
-- runtime.

CREATE TABLE IF NOT EXISTS ai_runs (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  purpose text NOT NULL,
  provider text,
  model text,
  ai_mode text NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  input_hash text,
  output_hash text,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  latency_ms integer,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ai_runs_user_id_idx ON ai_runs (user_id);
CREATE INDEX IF NOT EXISTS ai_runs_purpose_idx ON ai_runs (purpose);
CREATE INDEX IF NOT EXISTS ai_runs_created_at_idx ON ai_runs (created_at);
CREATE INDEX IF NOT EXISTS ai_runs_user_created_idx
  ON ai_runs (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_tutor_sessions (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  skill_level text NOT NULL DEFAULT 'beginner',
  goal text,
  status text NOT NULL DEFAULT 'active',
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ai_tutor_sessions_user_id_idx
  ON ai_tutor_sessions (user_id);
CREATE INDEX IF NOT EXISTS ai_tutor_sessions_topic_idx
  ON ai_tutor_sessions (topic);

CREATE TABLE IF NOT EXISTS ai_tutor_messages (
  id serial PRIMARY KEY,
  session_id varchar NOT NULL REFERENCES ai_tutor_sessions(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ai_tutor_messages_session_id_idx
  ON ai_tutor_messages (session_id);

CREATE TABLE IF NOT EXISTS action_events (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  anonymous_key text,
  session_id text,
  request_id text,
  action_type text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  source text,
  placement text,
  campaign text,
  path text,
  referrer text,
  user_agent text,
  ip_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS action_events_user_id_idx ON action_events (user_id);
CREATE INDEX IF NOT EXISTS action_events_action_type_idx
  ON action_events (action_type);
CREATE INDEX IF NOT EXISTS action_events_target_idx
  ON action_events (target_type, target_id);
CREATE INDEX IF NOT EXISTS action_events_created_at_idx
  ON action_events (created_at);

CREATE TABLE IF NOT EXISTS outbound_link_events (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  action_event_id varchar REFERENCES action_events(id) ON DELETE SET NULL,
  user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  anonymous_key text,
  target_type text NOT NULL,
  target_id text,
  destination_url text NOT NULL,
  destination_host text NOT NULL,
  redirect_status integer NOT NULL DEFAULT 302,
  blocked boolean NOT NULL DEFAULT false,
  block_reason text,
  placement text,
  campaign text,
  referrer text,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS outbound_link_events_user_id_idx
  ON outbound_link_events (user_id);
CREATE INDEX IF NOT EXISTS outbound_link_events_target_idx
  ON outbound_link_events (target_type, target_id);
CREATE INDEX IF NOT EXISTS outbound_link_events_host_idx
  ON outbound_link_events (destination_host);
CREATE INDEX IF NOT EXISTS outbound_link_events_created_at_idx
  ON outbound_link_events (created_at);

CREATE TABLE IF NOT EXISTS action_rollups (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_start timestamp NOT NULL,
  bucket_end timestamp NOT NULL,
  granularity text NOT NULL,
  action_type text,
  target_type text,
  target_id text,
  source text,
  placement text,
  campaign text,
  destination_host text,
  event_count integer NOT NULL DEFAULT 0,
  unique_users integer NOT NULL DEFAULT 0,
  anonymous_users integer NOT NULL DEFAULT 0,
  blocked_count integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  computed_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- NULLS NOT DISTINCT: every dimension below is nullable and the rollup engine
-- always writes at least one NULL, so the default NULL-distinct semantics would
-- make its ON CONFLICT arbiter never match and duplicate the bucket on every
-- recompute.
CREATE UNIQUE INDEX IF NOT EXISTS action_rollups_unique_idx
  ON action_rollups (
    bucket_start,
    bucket_end,
    granularity,
    action_type,
    target_type,
    target_id,
    source,
    placement,
    campaign,
    destination_host
  )
  NULLS NOT DISTINCT;
CREATE INDEX IF NOT EXISTS action_rollups_bucket_idx
  ON action_rollups (bucket_start, bucket_end);
CREATE INDEX IF NOT EXISTS action_rollups_action_type_idx
  ON action_rollups (action_type);
CREATE INDEX IF NOT EXISTS action_rollups_target_idx
  ON action_rollups (target_type, target_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON
  ai_runs,
  ai_tutor_sessions,
  ai_tutor_messages,
  action_events,
  outbound_link_events,
  action_rollups
TO ventureguide_app;

GRANT USAGE, SELECT ON SEQUENCE ai_tutor_messages_id_seq TO ventureguide_app;

-- Row-level security, matching 0013. Rows that belong to nobody (system AI runs,
-- anonymous telemetry) stay writable, and queries that run without a
-- request-scoped context (migrations, workers, admin aggregation) are unchanged;
-- inside withTenantTransaction the runtime role only sees its own rows.

ALTER TABLE ai_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_runs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_runs_tenant_isolation ON ai_runs;
CREATE POLICY ai_runs_tenant_isolation ON ai_runs TO ventureguide_app
  USING (
    app_current_user_id() IS NULL
    OR user_id IS NULL
    OR user_id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_id() IS NULL
    OR user_id IS NULL
    OR user_id = app_current_user_id()
  );

ALTER TABLE ai_tutor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_tutor_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_tutor_sessions_tenant_isolation ON ai_tutor_sessions;
CREATE POLICY ai_tutor_sessions_tenant_isolation ON ai_tutor_sessions
  TO ventureguide_app
  USING (
    app_current_user_id() IS NULL
    OR user_id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_id() IS NULL
    OR user_id = app_current_user_id()
  );

-- Tutor messages inherit isolation from their session, like messages in 0013.
ALTER TABLE ai_tutor_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_tutor_messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_tutor_messages_tenant_isolation ON ai_tutor_messages;
CREATE POLICY ai_tutor_messages_tenant_isolation ON ai_tutor_messages
  TO ventureguide_app
  USING (
    app_current_user_id() IS NULL
    OR session_id IN (
      SELECT id FROM ai_tutor_sessions WHERE user_id = app_current_user_id()
    )
  )
  WITH CHECK (
    app_current_user_id() IS NULL
    OR session_id IN (
      SELECT id FROM ai_tutor_sessions WHERE user_id = app_current_user_id()
    )
  );

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['action_events', 'outbound_link_events']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', target);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', target);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', target || '_tenant_isolation', target);
    EXECUTE format(
      'CREATE POLICY %I ON %I TO ventureguide_app
         USING (
           app_current_user_id() IS NULL
           OR user_id IS NULL
           OR user_id = app_current_user_id()
         )
         WITH CHECK (
           app_current_user_id() IS NULL
           OR user_id IS NULL
           OR user_id = app_current_user_id()
         )',
      target || '_tenant_isolation',
      target
    );
  END LOOP;
END
$$;
