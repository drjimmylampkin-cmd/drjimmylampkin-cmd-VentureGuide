---
name: Drizzle migration journal & startup migrate behavior
description: How runtime migrate() decides what to apply (timestamp, not per-hash), the duplicate-tag journal bug, and safe repair.
---

# Drizzle migration journal & startup migrate (VentureGuide)

## migrate() applies by timestamp, not per-migration hash
At startup, drizzle's `migrate()` reads `migrations/meta/_journal.json`, then
queries the single newest row in `drizzle.__drizzle_migrations` and applies only
journal entries whose `when` (folderMillis) is **greater** than that row's
`created_at`. It does NOT check each migration's hash individually.

Consequences:
- On an **existing** DB, bumping the max recorded `created_at` makes everything
  with an earlier `when` count as "already applied" (even if its hash differs).
- On a **fresh/empty** DB, it applies every journal entry in array order.

## The duplicate-tag journal bug (fixed)
`_journal.json` idx 9 once had TWO `"tag"` keys; `JSON.parse` keeps the last, so
`0009_stripe_events.sql` was orphaned and never applied on fresh DBs — silently
dropping the `stripe_events` table (used for Stripe webhook idempotency).
**Fix:** each entry now has a unique `idx`, `tag`, and `when`;
`0009_stripe_events` got its own entry.

**Why it matters:** the dev DB worked because the table was created manually, but
a fresh production deploy would have missed it. Always verify migration replay
against an empty DB, not just the running one.

## Idempotent migrations make manual application safe
Pending migrations 0007–0010 (and 0009_stripe_events) all use
`CREATE TABLE/ADD COLUMN/CREATE INDEX IF NOT EXISTS` and guarded `DO $$` blocks,
so applying their SQL directly via executeSql is safe and re-runnable.
**Do NOT use `drizzle-kit push`** here — it prompts interactively on rename
ambiguity (e.g. session→action_events) and risks data loss.

## Count-based startup verifier makes the orphan fatal
The startup flow now counts `drizzle.__drizzle_migrations` rows against journal
entries and refuses to boot when behind ("Database schema is behind the
application release"). Because `migrate()` compares only max(created_at), an
orphaned historical row is invisible to it — the count check throws while
migrate() applies nothing.
**Repair:** confirm the migration's objects already exist in the DB, then
insert the missing bookkeeping row: `INSERT INTO drizzle.__drizzle_migrations
(hash, created_at) VALUES (sha256-hex-of-file, journal-when)`. Drizzle's hash
is the plain sha256 of the .sql file. The production DB likely carries the
same orphan and needs the same repair before the next deploy.
