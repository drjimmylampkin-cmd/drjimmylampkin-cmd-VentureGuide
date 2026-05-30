# VentureGuide Backup & Restore Runbook

This runbook is the recovery contract for the production database. Keep
it under source control and update it whenever the recovery procedure
changes.

## RPO / RTO

- **RPO (recovery point objective):** 15 minutes for the production
  database. Acceptable data loss is bounded by point-in-time recovery
  granularity.
- **RTO (recovery time objective):** 60 minutes to restore the API
  and database to ready state.

## Backup policy

- **Full database backup:** daily, retained for 30 days.
- **WAL / point-in-time recovery:** every 15 minutes where the
  managed provider supports PITR.
- **Encryption:** provider-managed encryption at rest. Backup IAM is
  scoped to the DR role only.
- **Cross-region copy:** at least one backup per day shipped to a
  second region.

## Restore-test policy

- **Frequency:** monthly. Tracked in the on-call calendar.
- **Target:** an isolated staging database (never restore over the
  live production database during a test).
- **A restore test passes only if all of the following are true:**
  - Drizzle migrations apply cleanly against the restored DB.
  - `GET /api/ready` returns `ready` against the restored DB.
  - `npm test` smoke suite passes (auth, documents, funding, AI status).
  - Seeded admin login works.
  - `stripe_events` idempotency table is intact (or intentionally
    excluded if the restore is a partial schema test).
  - `ai_runs` table is intact — the audit trail is required for
    compliance reporting.

## Manual restore procedure (production incident)

1. **Freeze deploys** — pause CI/CD, post in the incident channel.
2. **Capture the current DB identifier and the latest backup
   timestamp** for the incident timeline.
3. **Restore the backup to a new database instance.** Do not overwrite
   the existing production DB until the restore is verified.
4. **Apply pending migrations** against the restored DB:
   ```bash
   DATABASE_URL=$RESTORED_DB_URL npm run db:migrate
   ```
5. **Run the readiness smoke** against the restored DB:
   ```bash
   DATABASE_URL=$RESTORED_DB_URL npm run check
   DATABASE_URL=$RESTORED_DB_URL npm test
   DATABASE_URL=$RESTORED_DB_URL npm run build
   ```
6. **Promote the restored DB** by rotating production
   `DATABASE_URL` to the restored instance and restarting the app
   pods.
7. **Verify the public surface:**
   ```bash
   curl -i https://<prod-host>/api/ready
   curl -i https://<prod-host>/api/health
   ```
8. **Document the incident** — incident time, decision time, restore
   point, recovery time, and any data delta in the post-mortem.

## Rollback procedure (bad deploy)

1. `kubectl rollout undo deployment/ventureguide --to-revision=<N>`
2. `kubectl rollout status deployment/ventureguide`
3. Run `/api/ready` and `/api/metrics.prom` to confirm the prior
   version is back up.
4. If the bad deploy ran migrations, evaluate whether a database
   restore is also required (forward-only migrations may have changed
   the schema in ways the previous code can't read).

## Escalation

| Role             | Responsibility                                  |
| ---------------- | ----------------------------------------------- |
| On-call Engineer | First responder, triage, mitigate                |
| DBA              | Performs restore, validates row integrity       |
| Tech Lead        | Approves the production cutover                 |
| Infra            | Manages the restored compute / network          |
| Product          | User communication, status page updates         |
