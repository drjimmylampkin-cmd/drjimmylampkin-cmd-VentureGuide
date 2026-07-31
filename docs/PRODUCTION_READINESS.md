# Production readiness

**Status:** **NO-GO**  
**Reviewed:** 2026-07-25  
**Audit baseline:** `main` at `d2115c7fdd05805b5581e92c2be651bc51a7a4a4`

The repository contains substantial production-hardening code, but production readiness is not established by implementation alone. At review time, GitHub reported no checks and no workflow runs for the baseline SHA. The exact release candidate also lacks recorded production migration repair, secret validation, restore, rollback, monitoring, and sign-off evidence.

## Evidence matrix

| Gate | Repository control | Current evidence | Decision |
| --- | --- | --- | --- |
| Exact-SHA CI | `.github/workflows/ci.yml` | No run/status returned for baseline SHA | Blocked |
| Migration integrity | Guarded history repair and migration job | Code present; production artifact absent | Blocked |
| Production secrets | Runtime and workflow gates | Values and successful gate artifact not available | Blocked |
| Redis security | TLS-only production invariant | Code/docs updated; credential rotation and live connection not evidenced | Blocked |
| Immutable artifacts | BuildKit, digests, SBOM, provenance, Cosign | Workflow defined; artifacts absent | Blocked |
| Deployment verification | Exact-SHA, web/worker/outbox/ML smoke paths | Workflow defined; run absent | Blocked |
| Monitoring | Health, readiness, metrics, alert plan | Endpoints/code present; external alert evidence absent | Blocked |
| Backup/restore | Runbook and infrastructure settings | Recent restore artifact absent | Blocked |
| Rollback | Rollback integration in workflow | Staging exercise absent | Blocked |
| Legal/product activation | Feature gates and disclaimers | Operator/legal approvals absent | Blocked |
| Mobile release | Expo build/submit scripts | Store/device/privacy evidence absent | Not launch-ready |

## Required release sequence

1. Select one candidate commit and record its full SHA.
2. Restore/confirm GitHub Actions execution and require every relevant check for that SHA.
3. Rotate the exposed Redis credential and configure a private `rediss://` URL.
4. Configure independent `SESSION_SECRET`, `AUTH_TOKEN_PEPPER`, and `MFA_ENCRYPTION_KEY` values.
5. Run the production migration preflight. If the known `0009_stripe_events` history mismatch is reported, execute the guarded repair before the normal migration job.
6. Run production-configuration validation without revealing secret values.
7. Build, scan, attest, sign, and publish immutable image digests.
8. Restore a recent backup into an isolated environment and verify schema, auth, and critical business records.
9. Deploy to staging, test rollback, then run web, worker, outbox, ML, and asynchronous workflow smoke tests.
10. Obtain operations, security, product, and legal/compliance sign-off.
11. Deploy the same digests and verify the production release SHA.

## Product claims that remain conditional

- Government formation submission is not live; the current provider records a manual-review requirement.
- Licensing and compliance results are generalized informational guidance and require official-source verification.
- Business-plan and funding-readiness scores are advisory heuristics, not financing, underwriting, legal, or investment decisions.
- Production ML is off until a governed artifact is promoted.
- Autonomous agents and complex organization capabilities remain off until their activation policy is satisfied.
- Mobile store availability is separate from web production readiness.

## Scoring policy

This document intentionally does not maintain a static percentage. A score can make missing critical evidence look acceptable and becomes stale immediately after a commit. Release status is binary: every blocking gate has exact-SHA evidence, or the decision remains **NO-GO**.

Use [Project audit](./PROJECT_AUDIT.md) for findings and [Production go/no-go](./ops/PRODUCTION_GO_NO_GO.md) for sign-off.

