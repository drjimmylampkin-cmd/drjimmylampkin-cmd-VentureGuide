# Phase 2 production hardening implementation matrix

> **Historical record:** This is a historical implementation record. It does not establish current release readiness; use [Production readiness](./PRODUCTION_READINESS.md) and exact-SHA artifacts.

| Recommendation | Implemented control | Primary files |
| --- | --- | --- |
| Verified CI | expanded Node/Python/E2E/security/container/Helm pipeline | `.github/workflows/ci.yml` |
| Worker leases and cancellation | SKIP LOCKED leases, heartbeat, AbortSignal, backoff, checkpoints | `server/services/job-lease.service.ts`, `server/workers/job-runner.ts` |
| Immutable artifacts | BuildKit SBOM/provenance, GHCR digests, Cosign signing | `.github/workflows/ci.yml` |
| Worker health connectivity | four internal ClusterIP services and DB heartbeat aggregation | `helm/app/templates/worker-services.yaml`, `server/routes/admin-operations.ts` |
| Secure bootstrap | one-time administrator invitation and dedicated smoke role | `scripts/bootstrap-admin.ts`, `scripts/provision-deployment-smoke.ts` |
| Distributed auth controls | Redis account/IP lockouts and action limits | `server/services/auth-abuse.service.ts` |
| Secure recovery tokens | hashed single-use token families and session revocation | `server/services/security-token.service.ts`, `server/routes/auth-hardening.ts` |
| MFA | encrypted TOTP secrets and one-time recovery codes | `server/services/mfa.service.ts` |
| Tenant boundaries | verified personal/org context and role-scoped business plans | `server/middleware/tenant-context.ts`, `server/routes/organizations.ts` |
| Schema hardening | lease, identity, audit, outbox, tenancy, and ML migrations | `migrations/0011_*`, `migrations/0012_*` |
| Migration ownership | pre-upgrade migration Job and app schema verification | `server/lib/migrations.ts`, `helm/app/templates/migration-job.yaml` |
| Transactional external delivery | durable outbox and supervised outbox worker | `server/services/outbox.service.ts`, `server/workers/outbox-worker.ts` |
| Feature-controlled launch | fail-closed filing, autonomous agent, and production ML flags | `server/middleware/feature-flags.ts`, `server/env.ts` |
| Governed model serving | signed artifact loader, parity transform, PostgreSQL audit | `ml_service/model_runtime.py`, `ml_service/main.py` |
| Model promotion/rollback | human-approved transaction with retained rollback champion | `ml_service/promote_model.py` |
| Supply-chain controls | CodeQL, dependency review, Dependabot, Trivy, signatures | `.github/workflows`, `.github/dependabot.yml` |
| Kubernetes hardening | non-root, read-only FS, seccomp, identities, PDB, policies | `helm/app/templates` |
| Coverage enforcement | V8 coverage thresholds in aggregate quality gate | `package.json`, `vitest.config.ts` |
| Operational procedures | release, incident, SLO, ML, and retention runbooks | `docs/` |

## External activation still required

Repository code cannot independently complete the following operator actions:

1. Restore GitHub Actions authorization/billing so a runner can start.
2. Populate protected production Environment secrets and variables.
3. Configure GHCR package visibility and deployment identity trust.
4. Provide component-specific Kubernetes secrets or External Secrets mappings.
5. Create the first administrator and dedicated deployment-smoke account.
6. Promote a trained ML artifact before enabling production ML.
7. Apply protected-branch and environment-review policies after checks appear.
8. Execute staging backup restoration, rollback, load, accessibility, and penetration tests.

Until those controls are activated and a passing run exists for the exact head SHA, the branch remains implementation-complete but release-unverified.
