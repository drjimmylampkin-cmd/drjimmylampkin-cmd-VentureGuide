ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripe_customer_id" text UNIQUE;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "subscription_status" text DEFAULT 'inactive' NOT NULL;
