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

## Hash-based startup verification and guarded repair
Web and worker startup compares the sha256 hash of every journaled SQL file with
the rows in `drizzle.__drizzle_migrations`. A simple row count is insufficient:
an unrelated or duplicate row could hide a real historical gap.

Because `migrate()` compares only max(created_at), an orphaned historical row is
invisible to it — the hash check throws while migrate() applies nothing. Do not
insert the row manually. Use the dry-run-first command documented in
`docs/ops/MIGRATION_HISTORY_REPAIR.md`:

```bash
npm run db:migrations:repair -- --tag=0009_stripe_events
npm run db:migrations:repair -- --tag=0009_stripe_events --apply
```

The command supports only the reviewed `0009_stripe_events` repair. It takes an
advisory transaction lock, rejects any other historical gap or timestamp
conflict, and verifies the table, columns, primary key, and index before adding
the exact migration hash and journal timestamp.

## Hash-based verification (2026-07 hardening)

The startup verifier now checks that every migration file's sha256 exists in
`drizzle.__drizzle_migrations` (set membership, not count). Two durable lessons:
- **Editing an already-applied migration file orphans its bookkeeping row** — the stored hash no
  longer matches the file, and the verifier reports it as a "history gap" even though the schema is
  fine. Dev hit this on 7 early files that were reformatted upstream after application.
- **Dev-side fix**: align rows to the current manifest with UPDATEs inside one transaction guarded by
  a DO-block that RAISEs (auto-rollback) unless all (hash, created_at) pairs match the journal
  exactly. Never do this on production — prod uses the guarded repair tool / migration job only.
