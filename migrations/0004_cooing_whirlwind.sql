CREATE TABLE IF NOT EXISTS "partner_clicks" (
        "id" serial PRIMARY KEY NOT NULL,
        "partner_id" integer NOT NULL,
        "referrer_page" text,
        "clicked_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partners" (
        "id" serial PRIMARY KEY NOT NULL,
        "name" text NOT NULL,
        "category" text NOT NULL,
        "description" text NOT NULL,
        "logo_url" text,
        "affiliate_url" text NOT NULL,
        "regular_url" text NOT NULL,
        "commission_type" text,
        "recommended" text DEFAULT 'false' NOT NULL,
        "recommended_reason" text,
        "wizard_steps" jsonb,
        "features" jsonb,
        "active" text DEFAULT 'true' NOT NULL,
        "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'partner_clicks_partner_id_partners_id_fk'
  ) THEN
    ALTER TABLE "partner_clicks" ADD CONSTRAINT "partner_clicks_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
