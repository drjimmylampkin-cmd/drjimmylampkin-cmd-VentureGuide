-- Versioned tenant isolation. Supersedes the unversioned drizzle/0002_rls_policies.sql,
-- which was never part of the migration journal and only enabled (never forced)
-- row-level security.
--
-- Operating model:
--   * The application connects as the non-owner role ventureguide_app.
--   * Every request-scoped transaction sets app.current_user_id and, for
--     organization workspaces, app.current_organization_id
--     (see withTenantTransaction in server/db.ts).
--   * Table owners and the migration role must retain BYPASSRLS (or be
--     superuser) so migrations, workers, and operational tooling keep working;
--     FORCE ROW LEVEL SECURITY otherwise also applies to the owner.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ventureguide_app') THEN
    CREATE ROLE ventureguide_app NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO ventureguide_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ventureguide_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ventureguide_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ventureguide_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO ventureguide_app;

-- Helper predicates ----------------------------------------------------------

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_user_id', true), '')
$$;

CREATE OR REPLACE FUNCTION app_current_organization_id() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.current_organization_id', true), '')
$$;

-- True when the request context is a member of the given organization. The
-- membership row is read with SECURITY DEFINER so the check itself is not
-- filtered by the policies that depend on it.
CREATE OR REPLACE FUNCTION app_is_organization_member(target_organization_id text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT target_organization_id IS NOT NULL
     AND target_organization_id = app_current_organization_id()
     AND EXISTS (
       SELECT 1 FROM organization_members
       WHERE organization_id = target_organization_id
         AND user_id = app_current_user_id()
     )
$$;

-- User-scoped tables ---------------------------------------------------------

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'conversations',
    'saved_documents',
    'compliance_reminders',
    'checklist_progress',
    'wizard_progress',
    'funding_profiles',
    'saved_funding_options'
  ]
  LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = target) THEN
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', target);
      EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', target);
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', target || '_user_isolation', target);
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', target || '_tenant_isolation', target);
      EXECUTE format(
        'CREATE POLICY %I ON %I TO ventureguide_app
           USING (user_id = app_current_user_id())
           WITH CHECK (user_id = app_current_user_id())',
        target || '_tenant_isolation',
        target
      );
    END IF;
  END LOOP;
END
$$;

-- Messages inherit isolation from their conversation.
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS messages_user_isolation ON messages;
CREATE POLICY messages_tenant_isolation ON messages TO ventureguide_app
  USING (
    conversation_id IN (
      SELECT id FROM conversations WHERE user_id = app_current_user_id()
    )
  )
  WITH CHECK (
    conversation_id IN (
      SELECT id FROM conversations WHERE user_id = app_current_user_id()
    )
  );

-- Organization-scoped tables -------------------------------------------------
-- Rows without an organization belong to the personal workspace of their owner;
-- rows with one are visible only to verified members of that organization.

DO $$
DECLARE
  target text;
BEGIN
  FOREACH target IN ARRAY ARRAY['business_plans', 'formation_filings']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = target) THEN
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', target);
      EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', target);
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', target || '_tenant_isolation', target);
      EXECUTE format(
        'CREATE POLICY %I ON %I TO ventureguide_app
           USING (
             CASE
               WHEN organization_id IS NULL THEN user_id = app_current_user_id()
               ELSE app_is_organization_member(organization_id)
             END
           )
           WITH CHECK (
             CASE
               WHEN organization_id IS NULL THEN user_id = app_current_user_id()
               ELSE app_is_organization_member(organization_id)
             END
           )',
        target || '_tenant_isolation',
        target
      );
    END IF;
  END LOOP;
END
$$;

ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS organization_members_tenant_isolation ON organization_members;
CREATE POLICY organization_members_tenant_isolation ON organization_members TO ventureguide_app
  USING (
    user_id = app_current_user_id()
    OR app_is_organization_member(organization_id)
  );
