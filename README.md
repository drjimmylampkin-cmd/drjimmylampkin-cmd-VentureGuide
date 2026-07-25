# VentureGuide

VentureGuide is a business formation and operating platform built as a TypeScript monorepo. It combines a React web client, Express API, PostgreSQL data layer, Redis-backed distributed controls, durable workflow workers, a governed Python ML service, shared contracts, and an Expo mobile application.

## Production architecture

- Guided formation, business-plan, compliance, licensing, funding, and document workflows
- Durable database jobs with renewable leases, heartbeats, cancellation, retry scheduling, checkpoints, dead-letter state, and idempotency
- Transactional outbox delivery for external notifications and security messages
- Personal and organization workspaces with verified membership and role-based access
- Redis-backed authentication abuse controls
- Hashed single-use security tokens and encrypted TOTP MFA
- Governed advisory ML artifacts with signed digests, PostgreSQL audit, promotion, and rollback
- Immutable container releases with SBOM, provenance, vulnerability scanning, and Cosign signatures
- Kubernetes web, migration, durable-worker, AI-worker, analytics-worker, outbox-worker, and ML workloads
- OpenAPI documentation at `/docs`

## Repository layout

| Path | Purpose |
| --- | --- |
| `client/` | React web application |
| `server/` | Express API, security, tenancy, orchestration, workers, and integrations |
| `shared/` | Drizzle schema, contracts, shared types, and design tokens |
| `packages/shared-ui/` | Cross-platform UI primitives |
| `mobile/` | Expo / React Native application |
| `ml_service/` | Governed FastAPI prediction service, artifacts, promotion, and training |
| `migrations/` | Reviewed versioned SQL migrations |
| `helm/`, `infra/` | Kubernetes and cloud infrastructure |
| `e2e/` | Playwright acceptance tests |
| `docs/` | Release, security, incident, retention, ML, and feature runbooks |

## Prerequisites

- Node.js 24
- npm 11
- PostgreSQL 14+
- Redis 7+
- Python 3.12+
- Docker BuildKit and Helm for deployment verification

## Local development

```bash
cp .env.example .env
npm ci
npm run db:migrate
npm run dev
```

Local endpoints:

- application: `http://localhost:5000`
- liveness: `http://localhost:5000/api/health`
- readiness: `http://localhost:5000/api/ready`
- API documentation: `http://localhost:5000/docs`

## Verification

```bash
npm run check
npm run lint
npm run test:coverage
npm run test:ml
npm run quality:all
npm run build
npm run smoke:worker-resilience
npm run e2e:production
```

The aggregate local gate is:

```bash
npm run quality:production
```

A release is not verified until these checks execute successfully on the exact Git commit in GitHub Actions. An Actions `startup_failure` with zero jobs is not a passing result.

## Production identities

Production never creates predefined users during web startup.

Create the first administrator once:

```bash
npm run build
BOOTSTRAP_ADMIN_USERNAME=owner \
BOOTSTRAP_ADMIN_EMAIL=owner@example.com \
BOOTSTRAP_BASE_URL=https://ventureguide.example.com \
npm run bootstrap:admin
```

The invitation must be accepted over a trusted channel. The administrator must enroll TOTP MFA before privileged access.

Create a separate deployment-verification account:

```bash
SMOKE_ACCOUNT_EMAIL=deployment-smoke@example.com \
npm run provision:deployment-smoke
```

The `deployment_smoke` role can inspect release and worker health but cannot administer users, billing, roles, or content.

## Durable workers

Production runs four independent supervised workers:

```bash
npm run worker
npm run worker:ai
npm run worker:actions
npm run worker:outbox
```

Every worker exposes internal `/health`, `/ready`, and `/metrics` endpoints. Durable jobs use PostgreSQL leases rather than process-local claims. External delivery uses the transactional outbox.

Read-only operational endpoints include:

- `/api/admin/operations/summary`
- `/api/admin/operations/workers`
- `/api/admin/jobs/dead-letter/v2`
- `/api/admin/workflows/:workflowRunId/checkpoints`
- `/api/admin/outbox`

Replay, cancellation, and retention actions remain administrator/developer-only.

## Database migrations

Production web and worker replicas verify schema compatibility but never apply migrations. Helm runs an advisory-locked pre-upgrade migration Job:

```bash
NODE_ENV=production npm run db:migrate:production
```

Migrations follow expand/contract practices. See `docs/RELEASE_AND_OPERATIONS_RUNBOOK.md`.

## Organization tenancy

Clients select an organization workspace with the `X-Organization-Id` header. The server verifies membership in PostgreSQL before resolving tenant context. Omitting the header selects the user’s personal workspace.

Organization roles:

- owner
- admin
- member
- viewer

The final owner cannot be removed without transferring ownership.

## ML service

ML output is advisory educational guidance only and must not be used as an underwriting or credit decision.

The training pipeline and serving runtime share one feature transform. A production artifact must have:

- feature and transform versions;
- ordered weights and bias;
- dataset digest;
- evaluation and fairness metrics;
- artifact digest and signature;
- a human-approved champion promotion record.

Production ML remains disabled until the artifact is promoted:

```bash
python ml_service/promote_model.py \
  --artifact /secure/models/model.json \
  --approver-user-id <uuid> \
  --rationale "Reviewed shadow evaluation and approved advisory rollout" \
  --confirm PROMOTE
```

The service stores governed predictions, features, feedback, evaluations, drift snapshots, and promotion decisions in PostgreSQL. `/ready` fails if production ML is enabled but the loaded artifact is not the approved champion.

## Controlled launch flags

These are disabled by default:

```text
FEATURE_LIVE_FILINGS=false
FEATURE_PRODUCTION_ML=false
FEATURE_AUTONOMOUS_AGENTS=false
FEATURE_COMPLEX_ORGANIZATIONS=false
```

Each activation requires a separate reviewed change and evidence described in `docs/FEATURE_ACTIVATION_POLICY.md`.

## Kubernetes deployment

The Helm chart deploys:

- web/API replicas
- pre-upgrade migration Job
- durable, AI, analytics, and outbox workers
- internal worker Services
- governed ML service
- workload-specific ServiceAccounts and secrets
- read-only root filesystems, non-root identities, seccomp, capability drops
- startup, readiness, and liveness probes
- PodDisruptionBudget, topology spread, and NetworkPolicies

Deploy immutable digests rather than tags:

```bash
helm upgrade --install ventureguide helm/app \
  --namespace ventureguide \
  --create-namespace \
  --set image.digest=sha256:<application-digest> \
  --set ml.image.digest=sha256:<ml-digest> \
  --set env.RELEASE_SHA=<git-sha>
```

## CI/CD and supply chain

The main workflow performs:

1. migrations against isolated PostgreSQL;
2. TypeScript, ESLint, coverage, Python, integrity, and worker-resilience checks;
3. Playwright acceptance testing;
4. Trivy source and image scans;
5. application and ML builds;
6. Helm rendering and policy assertions;
7. production configuration validation;
8. BuildKit SBOM and provenance generation;
9. GHCR publication and immutable digest resolution;
10. keyless Cosign signing through GitHub OIDC;
11. digest-pinned deployment;
12. exact release, worker, outbox, ML, and async-workflow verification;
13. automatic rollback on failed verification.

Additional workflows provide pinned CodeQL analysis and dependency review. Dependabot covers root npm, mobile npm, Python, Actions, and containers.

## Operating documentation

- `docs/PHASE2_IMPLEMENTATION_MATRIX.md`
- `docs/RELEASE_AND_OPERATIONS_RUNBOOK.md`
- `docs/SLOS_AND_INCIDENT_RESPONSE.md`
- `docs/SECURITY_ARCHITECTURE.md`
- `docs/ML_MODEL_GOVERNANCE.md`
- `docs/DATA_RETENTION_AND_PRIVACY.md`
- `docs/FEATURE_ACTIVATION_POLICY.md`
- `docs/PRODUCTION_CONFIGURATION.md`

## Current release status

The phase-two branch is implementation-complete but release-unverified until GitHub Actions can allocate a runner and all required checks pass on the exact branch head. Production secrets, deployment identity trust, administrator bootstrap, smoke-account provisioning, model promotion, branch protection, backup restoration, rollback, accessibility, load, mobile release, and penetration exercises require operator activation before launch.
