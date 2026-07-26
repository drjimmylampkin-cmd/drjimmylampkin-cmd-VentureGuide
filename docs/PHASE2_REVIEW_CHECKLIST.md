# Phase 2 reviewer checklist

> **Historical record:** This is the historical Phase 2 review checklist. It is not a current approval record; use [Production go/no-go](./ops/PRODUCTION_GO_NO_GO.md).

## Code correctness

- [ ] TypeScript compiles without errors.
- [ ] Python ML tests pass.
- [ ] Durable jobs cannot be processed twice during a valid lease.
- [ ] Timeout abort reaches cooperative handlers.
- [ ] Workflow `ok: false` produces a failed job.
- [ ] Cancellation and dead-letter transitions are audited.
- [ ] Outbox side effects are idempotent.

## Identity and security

- [ ] Production default-user seeding is impossible.
- [ ] Reset and verification tokens are never stored in plaintext.
- [ ] Password reset revokes active sessions.
- [ ] Privileged access requires verified email and MFA.
- [ ] Deployment-smoke permissions are read-only operations only.
- [ ] Cross-tenant attempts are denied and tested.

## Database and deployment

- [ ] Migrations are backward compatible.
- [ ] Migration Job renders and obtains an advisory lock.
- [ ] Web/worker pods verify rather than mutate schema.
- [ ] Images are deployed by digest.
- [ ] SBOM, provenance, vulnerability scan, and signature steps pass.
- [ ] Rollback target remains schema compatible.

## ML governance

- [ ] Training and serving transforms match.
- [ ] Artifact digest and signature validation pass.
- [ ] Production readiness requires a promoted champion.
- [ ] Prediction and feedback audit rows persist.
- [ ] Sensitive feature values are excluded from scoring/audit storage.
- [ ] Model remains advisory-only.

## Operations

- [ ] Worker services are reachable only internally.
- [ ] NetworkPolicies render for web, workers, and ML.
- [ ] Read-only filesystem and seccomp controls render.
- [ ] Operations summary reports fresh worker heartbeats.
- [ ] Backup restoration and rollback drills are scheduled.
- [ ] Feature flags remain disabled until separately approved.

## Merge prohibition

Do not merge while GitHub Actions reports `startup_failure`, while any required check is absent, or while production environment values are incomplete.
