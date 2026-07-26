# Backup and restore runbook

Use this procedure for scheduled restore drills and database-recovery incidents. Production release approval requires a recent successful drill, not only a configured retention value.

## Scope and ownership

Record:

- backup provider and account/project;
- database cluster and region;
- retention and point-in-time recovery window;
- encryption key ownership;
- restore operator, approver, and incident/change reference;
- target RPO and RTO from [SLOs and incident response](../SLOS_AND_INCIDENT_RESPONSE.md).

## Before a drill

1. Choose a recent production backup or recovery timestamp.
2. Create an isolated network and database target with no application write traffic.
3. Use separate credentials and deny outbound delivery to Stripe, email, AI, and webhooks.
4. Record the source backup identifier and timestamps.
5. Confirm enough capacity and the approved deletion/cleanup window for the restored target.

## Restore

Restore through the database provider’s supported mechanism. Do not copy production credentials into the drill environment.

After restore, connect with a read/write drill identity and record:

```sql
SELECT current_database(), current_user, now();
SELECT extname, extversion FROM pg_extension ORDER BY extname;
SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id;
```

Redact hostnames, usernames, and sensitive row data from retained output.

## Migration and schema verification

Build or use the exact candidate image. First run the migration-history preflight. If it identifies the known `0013_production_operating_systems.sql` journal mismatch and the guarded repair proves the schema/hash conditions, use [Migration history repair](./MIGRATION_HISTORY_REPAIR.md).

Then run:

```bash
NODE_ENV=production RELEASE_SHA=<candidate-sha> npm run db:migrate:production
```

Do not use `db:push` or manually edit the migration journal.

## Integrity checks

Validate at minimum:

- migration history and required tables/indexes;
- user, role, email-verification, MFA, and bootstrap state;
- session-table readability without disclosing session contents;
- organization membership and entitlement relationships;
- durable job, checkpoint, lease, and dead-letter state;
- notification/outbox event relationships;
- Stripe customer/subscription references;
- ML model, prediction, feedback, and promotion records;
- expected row-count ranges and foreign-key/orphan checks.

Use aggregate counts and identifiers in evidence, never sensitive row payloads.

## Application smoke

Run the candidate against the restored target with external side effects disabled. Verify:

- `/api/health` and `/api/ready`;
- a dedicated restore-smoke login, session regeneration, and logout;
- privileged MFA policy with a controlled test identity;
- representative read/write operations;
- organization cross-tenant denial;
- one durable asynchronous workflow;
- worker lease/retry behavior;
- outbox remains contained and does not contact production providers.

Do not reuse the production deployment-smoke password. Provision a drill-only identity and destroy or rotate it after the exercise.

## Acceptance

A restore drill passes only when:

- restore completes within the RTO;
- recovered data satisfies the RPO;
- migration/schema verification passes;
- integrity checks find no unexplained differences;
- critical application and worker smoke tests pass;
- no external production side effect occurs;
- the operator and approver sign the artifact.

## Evidence record

Store:

- source backup/recovery timestamp;
- isolated target identifier;
- start/end time and measured RPO/RTO;
- candidate SHA and image digest;
- redacted migration/integrity output;
- smoke results;
- deviations and remediation owner;
- operator and approver;
- target cleanup confirmation.

## Emergency production recovery

1. Declare an incident and freeze writes when required.
2. Preserve logs, metrics, release metadata, and the suspected failure timeline.
3. Select the recovery point with product/data owners.
4. Restore to a new target where practical; do not overwrite the only recoverable database.
5. Run the verification above before redirecting traffic.
6. Rotate any credentials exposed during the incident.
7. verify the application release SHA, workers, outbox, and external delivery after cutover.
8. Communicate data-loss bounds and complete the post-incident review.

