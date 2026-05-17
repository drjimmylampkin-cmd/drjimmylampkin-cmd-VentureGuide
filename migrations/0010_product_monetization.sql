-- ─────────────────────────────────────────────────────────────────────────────
-- 0010_product_monetization.sql
--
-- New tables for the P0 product features:
--   - formation_service_requests: "File for Me" $99 concierge add-on intake
--   - document_review_requests:   Attorney review queue (free/$X expedited)
--
-- Existing tables for the other P0 items (annual plan, mobile shipping)
-- don't need new columns — that work lives in the Stripe price catalog
-- and the EAS / app-store submission profiles.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS "formation_service_requests" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "status" text DEFAULT 'intake' NOT NULL,
    "intake_data" jsonb NOT NULL,
    "stripe_session_id" text,
    "price_paid_cents" integer,
    "internal_notes" text,
    "assigned_at" timestamp,
    "filed_at" timestamp,
    "completed_at" timestamp,
    "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS "formation_service_requests_user_id_idx"
    ON "formation_service_requests" ("user_id");
CREATE INDEX IF NOT EXISTS "formation_service_requests_status_idx"
    ON "formation_service_requests" ("status");

CREATE TABLE IF NOT EXISTS "document_review_requests" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" varchar NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "template_slug" text NOT NULL,
    "document_title" text NOT NULL,
    "document_content" text NOT NULL,
    "status" text DEFAULT 'pending' NOT NULL,
    "reviewer_id" varchar,
    "reviewer_notes" text,
    "expedited" boolean DEFAULT false NOT NULL,
    "stripe_session_id" text,
    "price_paid_cents" integer,
    "requested_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "completed_at" timestamp
);

CREATE INDEX IF NOT EXISTS "document_review_requests_user_id_idx"
    ON "document_review_requests" ("user_id");
CREATE INDEX IF NOT EXISTS "document_review_requests_status_idx"
    ON "document_review_requests" ("status");
