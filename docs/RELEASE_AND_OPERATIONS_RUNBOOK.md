# VentureGuide release and operations runbook

## Release policy

A production release is authorized only when all required checks pass on the exact commit being deployed:

- Build, test, secure
- CodeQL JavaScript and TypeScript
- Dependency review
- production configuration validation
- immutable image publication and signing
- environment approval

Direct deployments from a workstation are prohibited. Production receives immutable application and ML image digests produced by GitHub Actions.

## Required roles

- **Release approver:** reviews evidence and approves the protected `production` Environment.
- **Incident commander:** coordinates production incidents and rollback decisions.
- **Database operator:** reviews migrations and restore evidence.
- **Model approver:** approves or rejects model promotion; may not be the model author.
- **Deployment smoke account:** machine-only `deployment_smoke` user with read-only operational access.

Personal administrator accounts must not be stored as deployment secrets.

## First production activation

1. Restore GitHub Actions authorization and obtain a passing diagnostic run.
2. Create the component-specific secrets documented in `PRODUCTION_CONFIGURATION.md`.
3. Run `npm run build` and create the initial administrator invitation:
   ```bash
   BOOTSTRAP_ADMIN_USERNAME=... \
   BOOTSTRAP_ADMIN_EMAIL=... \
   BOOTSTRAP_BASE_URL=https://ventureguide.example.com \
   npm run bootstrap:admin
   ```
4. Accept the invitation over a trusted channel and enroll TOTP MFA.
5. Provision the dedicated deployment-smoke account:
   ```bash
   SMOKE_ACCOUNT_EMAIL=deployment-smoke@example.com \
   npm run provision:deployment-smoke
   ```
6. Store its generated password in the protected GitHub Environment.
7. Confirm all launch feature flags remain `false` except those explicitly approved.
8. Apply branch protection only after the required checks exist.

## Release sequence

1. CI applies migrations to an isolated PostgreSQL service and runs all verification.
2. BuildKit builds application and ML images with SBOM and provenance.
3. Trivy scans source and images for high/critical vulnerabilities, secrets, and misconfiguration.
4. CI pushes SHA-tagged images to GHCR and resolves immutable digests.
5. Cosign keyless-signs both digests with GitHub OIDC identity.
6. The protected production Environment validates every required value.
7. The deployment endpoint receives the release SHA and immutable digests.
8. Helm runs the pre-upgrade migration Job under a PostgreSQL advisory lock.
9. Application pods verify that the database migration journal is current; they do not mutate schema.
10. Readiness must report the exact release SHA.
11. The smoke account verifies the application, jobs, worker heartbeats, outbox, ML, and async workflows.
12. Release metadata records the source SHA and both image digests.

## Migration policy

Use expand/contract migrations:

1. Add backward-compatible tables/columns/indexes.
2. Deploy code that can operate with both old and new schema.
3. Backfill data with an observable, restartable worker.
4. Switch reads and writes after verification.
5. Remove legacy schema in a later release.

Every migration must be reviewed for lock duration, table rewrites, rollback impact, and restore requirements. Destructive migrations require a verified database backup and a maintenance decision.

The migration command is:

```bash
NODE_ENV=production npm run db:migrate:production
```

It emits a JSON audit artifact under `migration-artifacts/`.

## Worker operations

Durable work uses database leases, heartbeats, idempotency keys, retry scheduling, cancellation requests, checkpoints, and dead-letter state.

Operational endpoints:

- `GET /api/admin/operations/summary`
- `GET /api/admin/operations/workers`
- `GET /api/admin/jobs/dead-letter/v2`
- `GET /api/admin/workflows/:workflowRunId/checkpoints`
- `GET /api/admin/outbox`

Administrator-only repair actions:

- replay a failed job
- request cancellation
- replay a failed outbox event
- prune terminal data under retention policy

Never replay a filing, payment, notification, or external-provider action until its idempotency record and provider state have been reviewed.

## Common worker incidents

### Queue is growing and no worker is fresh

1. Confirm worker Deployments have available replicas.
2. Read `/api/admin/operations/workers` and pod logs.
3. Check PostgreSQL connectivity and lease query latency.
4. Confirm a worker was not excluded by `WORKER_ALLOWED_TYPES`.
5. Restart only after confirming in-flight lease ownership.
6. Expired leases are recovered automatically; do not manually set all running jobs to queued.

### Job is repeatedly failing

1. Inspect the job error and workflow checkpoints.
2. Determine whether the failure is transient, validation-related, or a permanent provider rejection.
3. Correct the cause.
4. Replay only through the administrative endpoint so attempts and audit history remain intact.
5. Verify downstream side effects using the idempotency key before replay.

### Outbox delivery is delayed

1. Check `GET /api/admin/outbox` metrics.
2. Confirm webhook endpoint reachability and credentials.
3. Review the notification event and outbox error.
4. Restore the provider, then replay only failed events.

## Rollback

Automatic rollback is triggered when post-deployment verification fails. The rollback request contains the failed SHA, target SHA, and workflow run ID.

Before rolling back after a migration:

- confirm the previous application version is compatible with the expanded schema;
- never reverse a data migration by deploying old code alone;
- use a reviewed roll-forward migration when rollback would destroy data.

After rollback:

1. Verify `/api/ready` reports the target SHA.
2. Verify workers and ML readiness.
3. Verify async workflow completion.
4. Freeze further releases until the incident record is reviewed.

## Backup and restore

- Run encrypted PostgreSQL backups at least daily and before destructive migrations.
- Retain point-in-time recovery where supported.
- Test restoration into an isolated environment at least quarterly.
- A backup is not considered valid until a restoration test verifies schema, row counts, critical user flows, and audit integrity.
- Store model artifacts and signatures in versioned immutable object storage; the database registry is not the only copy.

## Feature activation

The following remain off by default:

- `FEATURE_LIVE_FILINGS`
- `FEATURE_PRODUCTION_ML`
- `FEATURE_AUTONOMOUS_AGENTS`
- `FEATURE_COMPLEX_ORGANIZATIONS`

Activation requires a separately reviewed change, staging evidence, rollback procedure, and named business owner. Do not combine a feature activation with unrelated infrastructure or schema changes.
