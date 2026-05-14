ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verification_expiry" timestamp;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "notification_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar REFERENCES "users"("id") ON DELETE SET NULL,
  "email" text NOT NULL,
  "type" text NOT NULL,
  "subject" text NOT NULL,
  "status" text DEFAULT 'queued' NOT NULL,
  "provider" text,
  "metadata" jsonb,
  "error" text,
  "sent_at" timestamp,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_events_user_id_idx" ON "notification_events" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_events_type_idx" ON "notification_events" ("type");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "formation_launch_packages" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "state_abbr" text,
  "entity_type" text,
  "business_name" text,
  "package_data" jsonb NOT NULL,
  "content" text NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "formation_launch_packages_user_id_idx" ON "formation_launch_packages" ("user_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "compliance_reminders" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "state_abbr" text,
  "requirement_type" text NOT NULL,
  "due_date" timestamp NOT NULL,
  "reminder_days_before" integer DEFAULT 30 NOT NULL,
  "channel" text DEFAULT 'email' NOT NULL,
  "status" text DEFAULT 'active' NOT NULL,
  "notes" text,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compliance_reminders_user_id_idx" ON "compliance_reminders" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compliance_reminders_due_date_idx" ON "compliance_reminders" ("due_date");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "handoff_requests" (
  "id" serial PRIMARY KEY NOT NULL,
  "conversation_id" integer NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "user_id" varchar REFERENCES "users"("id") ON DELETE SET NULL,
  "reason" text,
  "status" text DEFAULT 'open' NOT NULL,
  "assigned_to" varchar REFERENCES "users"("id") ON DELETE SET NULL,
  "internal_notes" text,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "resolved_at" timestamp
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "handoff_requests_status_idx" ON "handoff_requests" ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "handoff_requests_conversation_id_idx" ON "handoff_requests" ("conversation_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "tool_usage" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar REFERENCES "users"("id") ON DELETE CASCADE,
  "anonymous_key" text,
  "tool" text NOT NULL,
  "period" text NOT NULL,
  "count" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tool_usage_user_tool_period_idx" ON "tool_usage" ("user_id", "tool", "period");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tool_usage_anon_tool_period_idx" ON "tool_usage" ("anonymous_key", "tool", "period");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "funding_profiles" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "business_stage" text,
  "monthly_revenue" integer,
  "credit_score_range" text,
  "funding_need" integer,
  "preferred_categories" jsonb DEFAULT '[]' NOT NULL,
  "profile_data" jsonb DEFAULT '{}' NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "funding_profiles_user_id_idx" ON "funding_profiles" ("user_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "saved_funding_options" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "funding_option_id" integer NOT NULL REFERENCES "funding_options"("id") ON DELETE CASCADE,
  "notes" text,
  "status" text DEFAULT 'saved' NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_funding_options_user_option_idx" ON "saved_funding_options" ("user_id", "funding_option_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "partner_impressions" (
  "id" serial PRIMARY KEY NOT NULL,
  "partner_id" integer NOT NULL REFERENCES "partners"("id") ON DELETE CASCADE,
  "user_id" varchar REFERENCES "users"("id") ON DELETE SET NULL,
  "placement" text,
  "campaign" text,
  "referrer_page" text,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_impressions_partner_id_idx" ON "partner_impressions" ("partner_id");
