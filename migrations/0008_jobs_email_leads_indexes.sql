-- email_leads: declared in shared/schema.ts but missing from migrations
CREATE TABLE IF NOT EXISTS "email_leads" (
  "id" serial PRIMARY KEY NOT NULL,
  "email" text NOT NULL,
  "source" text NOT NULL,
  "context" jsonb,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint

-- jobs: DB-backed queue used by server/jobQueue.ts
CREATE TABLE IF NOT EXISTS "jobs" (
  "id" varchar PRIMARY KEY NOT NULL,
  "type" text NOT NULL,
  "status" text DEFAULT 'queued' NOT NULL,
  "payload" jsonb NOT NULL,
  "result" jsonb,
  "error" text,
  "attempts" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 3 NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "jobs_status_idx" ON "jobs" ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "jobs_created_at_idx" ON "jobs" ("created_at");
--> statement-breakpoint

-- Indexes declared in shared/schema.ts but missing from earlier migrations
CREATE INDEX IF NOT EXISTS "conversations_user_id_idx" ON "conversations" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "messages_conversation_id_idx" ON "messages" ("conversation_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_clicks_partner_id_idx" ON "partner_clicks" ("partner_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_documents_user_id_idx" ON "saved_documents" ("user_id");
--> statement-breakpoint

-- wizard_progress.completed: schema declares boolean, migration 0006 used text.
-- Convert in place, defaulting any non-'true' value to false.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'wizard_progress'
      AND column_name = 'completed'
      AND data_type = 'text'
  ) THEN
    ALTER TABLE "wizard_progress"
      ALTER COLUMN "completed" DROP DEFAULT;
    ALTER TABLE "wizard_progress"
      ALTER COLUMN "completed" TYPE boolean
      USING (lower("completed") IN ('true', 't', '1', 'yes'));
    ALTER TABLE "wizard_progress"
      ALTER COLUMN "completed" SET DEFAULT false;
    ALTER TABLE "wizard_progress"
      ALTER COLUMN "completed" SET NOT NULL;
  END IF;
END$$;
