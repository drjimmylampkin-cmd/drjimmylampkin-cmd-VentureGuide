ALTER TABLE "users" ADD COLUMN "stripe_customer_id" text UNIQUE;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "subscription_status" text DEFAULT 'inactive' NOT NULL;
