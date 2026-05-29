-- Persisted action rollups.
-- Aggregates over action_events and outbound_link_events so admin
-- dashboards can read pre-computed numbers instead of scanning the raw
-- event tables on every request. The unique index over the full
-- (bucket_start, bucket_end, granularity, dimensions...) tuple lets the
-- rollup engine upsert via ON CONFLICT.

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

CREATE UNIQUE INDEX IF NOT EXISTS action_rollups_unique_idx ON action_rollups (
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
);

CREATE INDEX IF NOT EXISTS action_rollups_bucket_idx ON action_rollups(bucket_start, bucket_end);
CREATE INDEX IF NOT EXISTS action_rollups_action_type_idx ON action_rollups(action_type);
CREATE INDEX IF NOT EXISTS action_rollups_target_idx ON action_rollups(target_type, target_id);
