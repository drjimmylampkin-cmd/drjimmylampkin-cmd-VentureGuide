-- Organization-first read paths. Workspace listings order by updated_at within
-- one organization, which previously fell back to a scan over every plan.

CREATE INDEX IF NOT EXISTS business_plans_organization_updated_idx
  ON business_plans (organization_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS formation_filings_organization_created_idx
  ON formation_filings (organization_id, created_at DESC);

-- Claimable-job lookups are always filtered by status first; the partial index
-- keeps the hot set small as completed jobs accumulate.
CREATE INDEX IF NOT EXISTS jobs_eligible_idx
  ON jobs (next_attempt_at, created_at)
  WHERE status IN ('queued', 'running');

CREATE INDEX IF NOT EXISTS ai_runs_user_created_idx
  ON ai_runs (user_id, created_at DESC);
