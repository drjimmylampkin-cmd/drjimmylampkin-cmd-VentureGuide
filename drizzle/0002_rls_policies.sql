-- Row-Level Security (RLS) Policies for VentureGuide
-- These policies enforce data isolation at the database level.
-- Enable RLS on user-scoped tables so that each user can only see their own data.
-- The application must SET LOCAL app.current_user_id = '<user-id>' at the start of each transaction.

-- Enable RLS on conversations
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_user_isolation ON conversations
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Enable RLS on messages (via conversation ownership)
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_user_isolation ON messages
  USING (conversation_id IN (
    SELECT id FROM conversations WHERE user_id = current_setting('app.current_user_id', true)
  ));

-- Enable RLS on saved_documents
ALTER TABLE saved_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY saved_documents_user_isolation ON saved_documents
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Enable RLS on compliance_reminders
ALTER TABLE compliance_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY compliance_reminders_user_isolation ON compliance_reminders
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Enable RLS on checklist_progress
ALTER TABLE checklist_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY checklist_progress_user_isolation ON checklist_progress
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Enable RLS on wizard_progress
ALTER TABLE wizard_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY wizard_progress_user_isolation ON wizard_progress
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Enable RLS on funding_profiles
ALTER TABLE funding_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY funding_profiles_user_isolation ON funding_profiles
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Enable RLS on saved_funding_options
ALTER TABLE saved_funding_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY saved_funding_options_user_isolation ON saved_funding_options
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

-- Admin bypass: create a role that bypasses RLS for admin operations
-- GRANT ALL ON ALL TABLES IN SCHEMA public TO ventureguide_admin;
-- ALTER ROLE ventureguide_admin BYPASSRLS;

-- Usage in application code (server/db.ts):
--   await db.execute(sql`SET LOCAL app.current_user_id = ${userId}`);
--   // ... perform queries within the same transaction ...
