-- Add email verification and password reset fields to users
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified" text DEFAULT 'false' NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verification_token" text;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_reset_token" text;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_reset_expiry" timestamp;
--> statement-breakpoint

-- Add userId to conversations for per-user scoping
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "user_id" varchar REFERENCES "users"("id") ON DELETE SET NULL;
--> statement-breakpoint

-- Create checklist_progress table
CREATE TABLE IF NOT EXISTS "checklist_progress" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "completed_items" jsonb DEFAULT '[]' NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "checklist_progress_user_id_idx" ON "checklist_progress" ("user_id");
