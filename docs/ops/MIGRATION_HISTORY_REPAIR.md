# Production migration-history repair

This runbook repairs the known historical Drizzle bookkeeping gap for
`0009_stripe_events`. It does not execute migration SQL, alter application
tables, or deploy a release. The command refuses every other migration tag and
will not write anything unless the reviewed `public.stripe_events` table,
columns, primary key, and type index all match the migration.

## Why this is required

An earlier migration journal accidentally orphaned `0009_stripe_events`.
Databases created during that period can contain the correct table while
`drizzle.__drizzle_migrations` lacks the corresponding hash and timestamp.
Drizzle compares only the latest recorded timestamp when deciding what to run,
so it will not replay this historical migration. VentureGuide's startup
integrity check correctly treats the missing record as a release blocker.

Do not use `drizzle-kit push` and do not add the row manually. Use the guarded
command below so the schema is attested before the bookkeeping record is added.

## Release-safe procedure

1. Keep the current production release serving traffic. Do not start the new
   application or worker replicas.
2. Take and verify a restorable production database snapshot.
3. Build the candidate commit so `dist/repair-migration-history.cjs` exists.
4. Provide only `DATABASE_URL` to a one-off task using the candidate image.
5. Run the read-only history preflight and keep its JSON output as evidence:

   ```bash
   npm run db:migrations:preflight
   ```

   `historicalGaps` should list only `0009_stripe_events`. Stop the release if
   `rewritten` is non-empty: a migration file was edited after it was applied,
   and bookkeeping repair would hide that divergence.
6. Run the dry check:

   ```bash
   npm run db:migrations:repair -- --tag=0009_stripe_events
   ```

   Continue only when the result says `repair-required` and
   `schemaAttested: true`. `pendingTailMigrations` may list normal release
   migrations that the migration Job will apply later.
7. Apply the bookkeeping repair:

   ```bash
   npm run db:migrations:repair -- --tag=0009_stripe_events --apply
   ```

   The expected status is `repaired`. A second run must report
   `already-recorded`.
8. Run the normal production migration Job. It applies only genuine pending
   migrations and then performs the full hash-based history verification.
9. Start the candidate release and confirm `/api/ready` reports the exact
   release SHA. Complete the normal smoke tests before directing traffic.

If the command reports a schema-attestation error, another historical gap, or a
timestamp conflict, stop the release and investigate. The transaction is
rolled back and no bookkeeping row is written.

## One-off: `0014_organization_first_indexes` was rewritten

`0014` originally ended with `CREATE INDEX ai_runs_user_created_idx ON ai_runs`,
but no migration created `ai_runs`, so the migration Job could never complete on
a database built from the journal. That statement moved to
`0018_ai_and_telemetry_tables`, which changes the file hash of `0014`.

Only a database whose `ai_runs` table came from `drizzle-kit push` can have
applied `0014` successfully. On such a database `npm run db:migrations:preflight`
now reports `0014_organization_first_indexes` under `rewritten`, and both startup
verification and the preflight exit non-zero.

Confirm the divergence is only this move — `ai_runs_user_created_idx` already
exists and the rest of `0014` is unchanged:

```sql
SELECT indexdef FROM pg_indexes WHERE indexname = 'ai_runs_user_created_idx';
```

Then delete the stale `0014` bookkeeping row inside a transaction so the
migration Job re-applies the shortened file (every statement in it is
`CREATE INDEX IF NOT EXISTS`, so re-applying is a no-op):

```sql
BEGIN;
DELETE FROM drizzle.__drizzle_migrations WHERE created_at = 1785456060000;
COMMIT;
```

Re-run the preflight; `rewritten` must be empty and `0014` must appear under
`pending` before the migration Job runs. Databases that never applied `0014`
need nothing.

## Add the production security secrets

Generate three independent values. Never reuse the session secret as either
the token pepper or MFA key.

```bash
openssl rand -base64 48  # SESSION_SECRET
openssl rand -base64 48  # AUTH_TOKEN_PEPPER
openssl rand -base64 48  # MFA_ENCRYPTION_KEY
```

Store them in the protected production environment and the web/API secret
store before the release:

- `AUTH_TOKEN_PEPPER` invalidates outstanding reset, verification, invitation,
  and recovery tokens when changed. Set it during a controlled window.
- `MFA_ENCRYPTION_KEY` encrypts enrolled TOTP secrets. Once users are enrolled,
  changing it requires a planned re-encryption or MFA re-enrollment procedure.
- `MFA_ENFORCE_PRIVILEGED` must be `true` in production.

Do not place any generated value in source control, command output, tickets, or
deployment logs.
