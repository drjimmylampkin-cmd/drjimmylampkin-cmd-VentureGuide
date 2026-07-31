# Release and operations runbook

This runbook applies to one exact candidate SHA. Do not merge, publish, deploy, or repair production from a moving branch reference.

## 1. Select and freeze the candidate

Record:

- repository and full candidate SHA;
- proposed application and ML image digests;
- release owner and approvers;
- current production SHA and rollback target;
- database backup identifier;
- change window and communication channel.

Any code change creates a new candidate and invalidates prior exact-SHA evidence.

## 2. Verify repository checks

The candidate requires successful GitHub Actions jobs for:

- TypeScript, ESLint, unit/integration coverage, Python ML tests;
- production-integrity and route/OpenAPI checks;
- worker resilience and production-critical Playwright tests;
- filesystem, secret, dependency, and container scanning;
- application/operational entry-point builds;
- container builds and Helm rendering.

A missing check, cancelled run, skipped required job, `startup_failure`, or run with zero jobs is a failure.

## 3. Repair production prerequisites

Before migration or deployment:

1. rotate the exposed Redis credential;
2. configure private TLS `rediss://` access;
3. configure independent `SESSION_SECRET`, `AUTH_TOKEN_PEPPER`, and `MFA_ENCRYPTION_KEY` values;
4. confirm protected environment reviewers and deployment identity trust;
5. confirm rollback integration, smoke identity, monitoring, and communication ownership.

Never print secret values as evidence.

## 4. Verify backup and restore

Create/confirm a fresh backup, restore it into an isolated environment, and run the checks in [Backup and restore](./ops/BACKUP_RESTORE_RUNBOOK.md). Record the backup identifier, restore target, timestamps, schema version, row-integrity checks, smoke results, and approver.

Do not proceed on backup failure, an overdue restore drill, or unresolved integrity differences.

## 5. Preflight and run migrations

Run production migration verification from the release image. If the known `0009_stripe_events` history mismatch is detected, use the guarded [migration history repair](./ops/MIGRATION_HISTORY_REPAIR.md) before the normal migration job.

Then run:

```bash
NODE_ENV=production RELEASE_SHA=<candidate-sha> npm run db:migrate:production
```

Retain the redacted migration artifact. Production web and workers must keep `RUN_MIGRATIONS_IN_APP=false`.

## 6. Build and publish immutable artifacts

Build application and ML images from the candidate SHA. Produce and retain:

- image digests;
- SBOM and provenance attestations;
- vulnerability scan results;
- Cosign signatures;
- rendered Helm manifests;
- release metadata linking SHA to digests.

Deploy digests, never mutable tags.

## 7. Stage and exercise rollback

Deploy the same digests to staging and verify:

- `/api/health`, `/api/ready`, and exact `releaseSha`;
- authentication, session regeneration, MFA, recovery, and Redis-backed lockout;
- durable, AI, actions, and outbox worker health;
- queue lease/timeout/retry/dead-letter behavior;
- notification delivery and idempotency;
- Stripe webhook signature and test-mode billing flow;
- AI disabled/degraded/live provenance;
- ML health, readiness, audit, and shadow/production mode;
- cross-tenant denial;
- asynchronous workflow checkpoints.

Exercise rollback to the recorded prior digest and confirm schema compatibility.

## 8. Approve and deploy

Use [Production go/no-go](./ops/PRODUCTION_GO_NO_GO.md). Operations, security, product, and legal/compliance approvals must reference the exact SHA and evidence bundle.

Trigger the digest-pinned deployment. The deployment must not report success until production returns the exact candidate SHA and all smoke checks pass.

## 9. Post-deploy verification

Verify:

- web liveness/readiness and release header;
- database and Redis status;
- all worker readiness endpoints and fresh heartbeats;
- outbox backlog and failed deliveries;
- ML service mode/artifact identity;
- error rate, p95 latency, saturation, and alert delivery;
- one authenticated critical user journey;
- one asynchronous workflow.

Observe for the agreed stabilization window and record the final decision.

## 10. Rollback

Rollback when exact-SHA readiness, critical smoke tests, migrations, authentication, external delivery, or SLOs fail.

1. disable newly activated feature flags;
2. invoke the approved rollback integration for the recorded prior digest/SHA;
3. do not reverse a forward-only migration manually;
4. restore the database only under the backup/restore incident procedure;
5. verify the prior release identity and critical paths;
6. open an incident and retain all evidence.

## Evidence bundle

Store a redacted, access-controlled bundle containing:

- exact SHA and image digests;
- CI run and job links;
- scan, SBOM, provenance, and signature references;
- configuration-gate result;
- backup/restore and migration artifacts;
- staging/production smoke output;
- rollback drill/result;
- monitoring snapshot;
- named approvals.

