CREATE TABLE IF NOT EXISTS "resources" (
        "id" serial PRIMARY KEY NOT NULL,
        "title" text NOT NULL,
        "type" text NOT NULL,
        "format" text NOT NULL,
        "description" text NOT NULL,
        "url" text NOT NULL,
        "source_authority" text,
        "active" text DEFAULT 'true' NOT NULL,
        "created_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL,
        "updated_at" timestamp DEFAULT CURRENT_TIMESTAMP NOT NULL
);
