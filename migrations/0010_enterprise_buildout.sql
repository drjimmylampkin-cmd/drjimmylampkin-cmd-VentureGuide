CREATE TABLE IF NOT EXISTS "organizations" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "plan" text DEFAULT 'free' NOT NULL,
  "stripe_customer_id" text UNIQUE,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organization_members" (
  "id" serial PRIMARY KEY NOT NULL,
  "organization_id" varchar NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" text DEFAULT 'member' NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "organization_members_org_user_idx" ON "organization_members" ("organization_id", "user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "formation_filings" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "organization_id" varchar,
  "package_id" integer NOT NULL REFERENCES "formation_launch_packages"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "state_abbr" text NOT NULL,
  "entity_type" text NOT NULL,
  "legal_name" text NOT NULL,
  "status" text DEFAULT 'queued' NOT NULL,
  "external_filing_id" text,
  "confirmation_number" text,
  "receipt_url" text,
  "request_payload" jsonb NOT NULL,
  "provider_response" jsonb,
  "error" text,
  "submitted_at" timestamp,
  "completed_at" timestamp,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "formation_filings_user_id_idx" ON "formation_filings" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "formation_filings_package_id_idx" ON "formation_filings" ("package_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "formation_filings_status_idx" ON "formation_filings" ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "formation_filings_state_idx" ON "formation_filings" ("state_abbr");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "business_plans" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "organization_id" varchar,
  "title" text NOT NULL,
  "industry" text,
  "stage" text DEFAULT 'idea' NOT NULL,
  "plan_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "score" integer,
  "score_breakdown" jsonb,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "business_plans_user_id_idx" ON "business_plans" ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_usage_quotas" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar REFERENCES "users"("id") ON DELETE CASCADE,
  "organization_id" varchar,
  "period" text NOT NULL,
  "max_requests" integer NOT NULL,
  "max_tokens" integer NOT NULL,
  "used_requests" integer DEFAULT 0 NOT NULL,
  "used_tokens" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_usage_quotas_user_period_idx" ON "ai_usage_quotas" ("user_id", "period");
