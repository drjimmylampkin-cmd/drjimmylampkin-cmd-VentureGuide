CREATE TABLE IF NOT EXISTS "document_templates" (
        "id" serial PRIMARY KEY NOT NULL,
        "slug" text NOT NULL,
        "name" text NOT NULL,
        "description" text NOT NULL,
        "category" text NOT NULL,
        "pro_only" text DEFAULT 'false' NOT NULL,
        "input_fields" jsonb NOT NULL,
        "prompt_template" text NOT NULL,
        "active" text DEFAULT 'true' NOT NULL,
        "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
        CONSTRAINT "document_templates_slug_unique" UNIQUE("slug")
);
