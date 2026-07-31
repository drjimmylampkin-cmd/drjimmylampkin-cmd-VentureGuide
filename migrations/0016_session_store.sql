-- Session storage for connect-pg-simple. Owning this table in the migration
-- journal keeps DDL out of every web replica's startup path.
CREATE TABLE IF NOT EXISTS "session" (
  "sid" varchar NOT NULL,
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL
);

ALTER TABLE "session"
  DROP CONSTRAINT IF EXISTS "session_pkey";

ALTER TABLE "session"
  ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid");

CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
