-- Migration 0008: Add missing indexes for query performance (H10)
-- and add email_verification_expiry column (H4)

-- Performance indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_saved_documents_user_id ON saved_documents(user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_email_leads_email ON email_leads(email);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_email_leads_source ON email_leads(source);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_email_leads_created_at ON email_leads(created_at DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_partner_clicks_clicked_at ON partner_clicks(clicked_at DESC);

-- Email verification expiry column (H4)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verification_expiry TIMESTAMP;
