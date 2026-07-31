-- Runtime-role grants.
--
-- Web and worker replicas connect as (or SET ROLE to) ventureguide_app so the
-- 0013 row-level security policies actually execute instead of being bypassed
-- by the table owner. Startup verifies the applied migration history before
-- serving traffic, which reads drizzle.__drizzle_migrations, and the session
-- store writes to "session" — both have to be reachable by that role while it
-- still holds no DDL privileges.

GRANT USAGE ON SCHEMA drizzle TO ventureguide_app;
GRANT SELECT ON drizzle.__drizzle_migrations TO ventureguide_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "session" TO ventureguide_app;

-- Tables and sequences added after 0013 (default privileges only apply to
-- objects created after that statement ran, and only for the role that ran it).
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ventureguide_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ventureguide_app;
