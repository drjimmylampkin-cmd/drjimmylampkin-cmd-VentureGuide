-- stripe_events: idempotency log for Stripe webhook deliveries.
-- The webhook handler inserts the event.id before applying side effects;
-- ON CONFLICT DO NOTHING + RETURNING is used to short-circuit retries so
-- Stripe re-deliveries cannot double-charge or double-flip subscription
-- status.
CREATE TABLE IF NOT EXISTS "stripe_events" (
  "id" varchar PRIMARY KEY NOT NULL,
  "type" text NOT NULL,
  "processed_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "stripe_events_type_idx" ON "stripe_events" ("type");
