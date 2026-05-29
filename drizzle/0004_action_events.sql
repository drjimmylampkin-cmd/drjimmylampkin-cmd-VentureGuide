-- Unified action event tables.
-- action_events captures every user interaction (button click, CTA, form submit,
-- wizard step, document action, mobile deeplink) under one schema.
-- outbound_link_events captures every external redirect attempt with the safety
-- decision (allowed/blocked) so admins can audit affiliate and external traffic.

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

CREATE INDEX IF NOT EXISTS action_events_user_id_idx ON action_events(user_id);
CREATE INDEX IF NOT EXISTS action_events_action_type_idx ON action_events(action_type);
CREATE INDEX IF NOT EXISTS action_events_target_idx ON action_events(target_type, target_id);
CREATE INDEX IF NOT EXISTS action_events_created_at_idx ON action_events(created_at);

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

CREATE INDEX IF NOT EXISTS outbound_link_events_user_id_idx ON outbound_link_events(user_id);
CREATE INDEX IF NOT EXISTS outbound_link_events_target_idx ON outbound_link_events(target_type, target_id);
CREATE INDEX IF NOT EXISTS outbound_link_events_host_idx ON outbound_link_events(destination_host);
CREATE INDEX IF NOT EXISTS outbound_link_events_created_at_idx ON outbound_link_events(created_at);
