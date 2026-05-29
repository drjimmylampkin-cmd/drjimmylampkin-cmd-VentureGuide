-- AI run audit table — records every LLM call's purpose, mode, cost, and warnings.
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

CREATE INDEX IF NOT EXISTS ai_runs_user_id_idx ON ai_runs(user_id);
CREATE INDEX IF NOT EXISTS ai_runs_purpose_idx ON ai_runs(purpose);
CREATE INDEX IF NOT EXISTS ai_runs_created_at_idx ON ai_runs(created_at);

-- AI Tutor sessions and messages — first-class learning surface.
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

CREATE INDEX IF NOT EXISTS ai_tutor_sessions_user_id_idx ON ai_tutor_sessions(user_id);
CREATE INDEX IF NOT EXISTS ai_tutor_sessions_topic_idx ON ai_tutor_sessions(topic);

CREATE TABLE IF NOT EXISTS ai_tutor_messages (
  id serial PRIMARY KEY,
  session_id varchar NOT NULL REFERENCES ai_tutor_sessions(id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ai_tutor_messages_session_id_idx ON ai_tutor_messages(session_id);
