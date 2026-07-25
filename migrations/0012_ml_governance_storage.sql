-- Governed ML model registry, prediction audit, feedback, drift, and promotion records.

CREATE TABLE IF NOT EXISTS ml_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL,
  name text NOT NULL,
  description text,
  advisory_only boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (purpose, name)
);

CREATE TABLE IF NOT EXISTS ml_model_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES ml_models(id) ON DELETE CASCADE,
  version text NOT NULL,
  stage text NOT NULL DEFAULT 'candidate' CHECK (stage IN ('candidate', 'challenger', 'champion', 'retired', 'rejected')),
  artifact_uri text,
  artifact_sha256 text NOT NULL,
  artifact_signature text,
  feature_schema_version text NOT NULL,
  transform_version text NOT NULL,
  dataset_sha256 text,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  fairness_metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  promotion_criteria jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  trained_at timestamptz,
  registered_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz,
  UNIQUE (model_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS ml_one_champion_per_model_idx
  ON ml_model_versions (model_id)
  WHERE stage = 'champion';
CREATE INDEX IF NOT EXISTS ml_model_versions_stage_idx
  ON ml_model_versions (stage, registered_at DESC);

CREATE TABLE IF NOT EXISTS ml_predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL UNIQUE,
  user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  organization_id varchar REFERENCES organizations(id) ON DELETE SET NULL,
  purpose text NOT NULL,
  model_version_id uuid REFERENCES ml_model_versions(id) ON DELETE SET NULL,
  model_version text NOT NULL,
  artifact_sha256 text NOT NULL,
  feature_schema_version text NOT NULL,
  input_hash text NOT NULL,
  prediction numeric(10,6) NOT NULL,
  label text NOT NULL,
  confidence text NOT NULL,
  shadow boolean NOT NULL DEFAULT true,
  advisory_only boolean NOT NULL DEFAULT true,
  explanations jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  challenger_result jsonb,
  latency_ms integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ml_predictions_model_created_idx
  ON ml_predictions (model_version, created_at DESC);
CREATE INDEX IF NOT EXISTS ml_predictions_purpose_created_idx
  ON ml_predictions (purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS ml_predictions_org_created_idx
  ON ml_predictions (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ml_prediction_features (
  prediction_id uuid PRIMARY KEY REFERENCES ml_predictions(id) ON DELETE CASCADE,
  governed_features jsonb NOT NULL,
  excluded_feature_names jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ml_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prediction_id uuid NOT NULL REFERENCES ml_predictions(id) ON DELETE CASCADE,
  reviewer_user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  outcome text NOT NULL,
  accepted boolean,
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ml_feedback_prediction_idx ON ml_feedback (prediction_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ml_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid NOT NULL REFERENCES ml_model_versions(id) ON DELETE CASCADE,
  evaluation_type text NOT NULL,
  dataset_sha256 text,
  sample_size integer NOT NULL,
  metrics jsonb NOT NULL,
  fairness_metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  passed boolean NOT NULL,
  evaluated_at timestamptz NOT NULL DEFAULT now(),
  evaluated_by varchar REFERENCES users(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS ml_evaluations_version_idx
  ON ml_evaluations (model_version_id, evaluated_at DESC);

CREATE TABLE IF NOT EXISTS ml_drift_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid REFERENCES ml_model_versions(id) ON DELETE SET NULL,
  model_version text NOT NULL,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  sample_size integer NOT NULL,
  feature_drift jsonb NOT NULL DEFAULT '{}'::jsonb,
  outcome_drift jsonb NOT NULL DEFAULT '{}'::jsonb,
  group_drift jsonb NOT NULL DEFAULT '{}'::jsonb,
  warning_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (model_version, window_start, window_end)
);

CREATE TABLE IF NOT EXISTS ml_promotion_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version_id uuid NOT NULL REFERENCES ml_model_versions(id) ON DELETE CASCADE,
  from_stage text NOT NULL,
  to_stage text NOT NULL,
  approved boolean NOT NULL,
  approver_user_id varchar REFERENCES users(id) ON DELETE SET NULL,
  rationale text NOT NULL,
  criteria_snapshot jsonb NOT NULL,
  rollback_version_id uuid REFERENCES ml_model_versions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ml_promotion_decisions_version_idx
  ON ml_promotion_decisions (model_version_id, created_at DESC);
