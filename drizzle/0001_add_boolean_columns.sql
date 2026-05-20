-- Migration: Add boolean columns alongside text columns for gradual migration
-- Phase 1: Add new boolean columns with defaults matching current text values
-- Phase 2: Backfill from text columns
-- Phase 3: Application code reads from boolean columns (text columns kept for backward compat)

-- Users: emailVerified
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_bool boolean NOT NULL DEFAULT false;
UPDATE users SET email_verified_bool = (email_verified = 'true') WHERE email_verified_bool IS DISTINCT FROM (email_verified = 'true');

-- Funding options: active
ALTER TABLE funding_options ADD COLUMN IF NOT EXISTS active_bool boolean NOT NULL DEFAULT true;
UPDATE funding_options SET active_bool = (active = 'true') WHERE active_bool IS DISTINCT FROM (active = 'true');

-- Resources: active
ALTER TABLE resources ADD COLUMN IF NOT EXISTS active_bool boolean NOT NULL DEFAULT true;
UPDATE resources SET active_bool = (active = 'true') WHERE active_bool IS DISTINCT FROM (active = 'true');

-- State compliance: active
ALTER TABLE state_compliance ADD COLUMN IF NOT EXISTS active_bool boolean NOT NULL DEFAULT true;
UPDATE state_compliance SET active_bool = (active = 'true') WHERE active_bool IS DISTINCT FROM (active = 'true');

-- Document templates: pro_only, active
ALTER TABLE document_templates ADD COLUMN IF NOT EXISTS pro_only_bool boolean NOT NULL DEFAULT false;
UPDATE document_templates SET pro_only_bool = (pro_only = 'true') WHERE pro_only_bool IS DISTINCT FROM (pro_only = 'true');
ALTER TABLE document_templates ADD COLUMN IF NOT EXISTS active_bool boolean NOT NULL DEFAULT true;
UPDATE document_templates SET active_bool = (active = 'true') WHERE active_bool IS DISTINCT FROM (active = 'true');

-- Partners: recommended, active
ALTER TABLE partners ADD COLUMN IF NOT EXISTS recommended_bool boolean NOT NULL DEFAULT false;
UPDATE partners SET recommended_bool = (recommended = 'true') WHERE recommended_bool IS DISTINCT FROM (recommended = 'true');
ALTER TABLE partners ADD COLUMN IF NOT EXISTS active_bool boolean NOT NULL DEFAULT true;
UPDATE partners SET active_bool = (active = 'true') WHERE active_bool IS DISTINCT FROM (active = 'true');
