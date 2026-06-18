CREATE TABLE IF NOT EXISTS "wizard_progress" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "current_step" integer DEFAULT 1 NOT NULL,
  "data" jsonb DEFAULT '{}' NOT NULL,
  "completed" text DEFAULT 'false' NOT NULL,
  "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wizard_progress_user_id_idx" ON "wizard_progress" ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_documents" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "template_slug" text NOT NULL,
  "template_name" text NOT NULL,
  "category" text NOT NULL,
  "title" text NOT NULL,
  "content" text NOT NULL,
  "inputs" jsonb NOT NULL,
  "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
