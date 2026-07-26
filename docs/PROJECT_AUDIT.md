# VentureGuide project audit

**Audit date:** 2026-07-25  
**Baseline reviewed:** `main` at `d2115c7fdd05805b5581e92c2be651bc51a7a4a4`  
**Release decision:** **NO-GO**

This audit covers the web client, API, authentication, database migrations, workers and outbox, AI and ML paths, deterministic business engines, mobile client, OpenAPI contract, containers, Helm, Terraform, CI/CD, and the documentation set.

The decision is evidence-based. At review time GitHub returned no workflow runs and no status checks for the baseline SHA. Repository code can be mature while a release remains unverified.

## What is implemented well

- PostgreSQL sessions, session regeneration, hashed single-use security tokens, encrypted TOTP secrets, recovery-code hashing, and privileged MFA enforcement.
- Redis-backed distributed login/action protection that fails closed on hardened authentication paths.
- Origin/Referer enforcement for unsafe API requests; login is not exempt.
- Production default-user seeding is disabled; one-time administrator invitation and a restricted deployment-smoke identity are provided.
- Guarded migration-history repair for the missing `0013_production_operating_systems.sql` record is merged.
- Production web/worker processes verify schema state while a separate advisory-locked job owns migrations.
- Durable PostgreSQL jobs, renewable leases, cancellation, retry/dead-letter behavior, checkpoints, and transactional outbox delivery.
- Personal and organization contexts with membership and role validation.
- Feature flags keep live filings, autonomous agents, complex organizations, and production ML disabled until separately approved.
- ML outputs are advisory-only and include artifact/governance paths for promotion, audit, and rollback.
- Immutable-image, SBOM, provenance, scanning, signing, Helm-render, smoke-test, and rollback steps exist in the workflow definition.

## Release blockers

### P0 — evidence and production safety

1. **No exact-SHA CI evidence.** The latest reviewed `main` SHA has no associated checks or workflow runs. Zero jobs is not a pass.
2. **Production migration history is not yet evidenced.** Before deploying code that verifies migration history, run the guarded preflight/repair in [Migration history repair](./ops/MIGRATION_HISTORY_REPAIR.md), then retain the redacted artifact.
3. **Redis transport and credentials require production repair.** Production must use `rediss://`. Rotate the previously exposed Redis credential, update the secret atomically, verify TLS connectivity, and revoke the old credential. Mutual TLS is not assumed unless the provider explicitly requires and configures it.
4. **Protected production configuration is unverified.** Required secrets, webhook endpoints, deploy/rollback identities, smoke identity, and component-specific Kubernetes secret mappings need operator evidence.
5. **Operational drills are unverified.** A recent backup restore, rollback exercise, alert delivery test, and stakeholder sign-off are required.

### P1 — capability and integration depth

1. **Formation filing is manual-only.** The provider registry contains the honest manual-review provider; no state supports live submission.
2. **License and compliance guidance is generalized.** Engines return deterministic likely obligations without authoritative jurisdiction datasets or source URLs for each rule.
3. **Business-plan scoring is a transparent text-length/detail rubric.** It should be described as preparation guidance, not investor readiness validation.
4. **Production ML remains conditional.** The heuristic shadow path is implemented, but production scoring requires an approved signed artifact and exact-environment evidence.
5. **Mobile release is not proven.** Expo SDK 51 / React Native 0.74 is present, but store builds, device matrix, deep links, privacy disclosures, production API ownership, and public URLs require verification.
6. **Tenant isolation evidence is incomplete.** Tenant middleware and role checks exist, but every organization-scoped route and query should remain covered by cross-tenant denial tests.
7. **Infrastructure remains partly declarative.** Helm and Terraform express the target posture; they do not prove cluster policies, secret injection, restrictive egress, dashboards, or restore/rollback integrations are active.

### P2 — maintainability

1. Remove shadowed legacy authentication implementations after compatibility verification.
2. Keep OpenAPI security metadata aligned with route middleware, not only path/method coverage.
3. Replace duplicated status documents with links to canonical sources.
4. Generate test counts, coverage, release identity, and deployment status from retained artifacts rather than manually maintained prose.

## Findings resolved by this refresh

- Production Redis configuration is documented and enforced as TLS-only.
- Production readiness includes Redis health instead of treating database connectivity alone as sufficient.
- OpenAPI no longer describes the protected metrics snapshot as unauthenticated.
- Conflicting production-readiness reports are replaced by one current decision and evidence matrix.
- Historical Phase 2 records are labeled as history, not current release evidence.
- Mobile documentation matches Expo SDK 51 / React Native 0.74 and distinguishes configured values from verified live services.

## How the release decision changes

Change **NO-GO** to **GO** only when every required item in [Production go/no-go](./ops/PRODUCTION_GO_NO_GO.md) is linked to evidence for the exact candidate SHA. Do not average missing evidence into a readiness score. A critical missing control remains blocking regardless of how many code controls are present.

