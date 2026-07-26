# VentureGuide

VentureGuide is a business formation and operating platform built as a TypeScript monorepo. It combines a React web client, an Express API, PostgreSQL data and operational state, Redis-backed distributed authentication protection, independently supervised workers, a governed Python ML service, shared contracts, and an Expo mobile application.

> **Release status:** **NO-GO** as of 2026-07-25. The latest audited `main` SHA has no associated GitHub checks or workflow runs, and production repair/drill evidence is incomplete. See [Production readiness](./docs/PRODUCTION_READINESS.md).

## What is in the repository

- Guided formation, business-plan, compliance, license, funding, and document workflows
- PostgreSQL sessions and organization-aware authorization
- Hashed single-use security tokens and encrypted TOTP MFA
- Redis-backed distributed authentication-abuse controls
- Durable jobs with leases, heartbeat, retry, cancellation, checkpoints, and dead-letter state
- Transactional outbox delivery for external notifications
- Advisory AI/ML paths with explicit disabled, degraded, shadow, and governed-production modes
- Expo SDK 51 / React Native 0.74 mobile companion
- Containers, Helm, Terraform scaffolding, and an immutable-release GitHub Actions definition
- OpenAPI UI at `/docs`

Some capabilities are deliberately conditional. Formation filing currently routes to manual review, license/compliance engines provide generalized informational guidance, business-plan scoring is a transparent detail rubric, and production ML requires a promoted governed artifact.

## Repository layout

| Path | Purpose |
| --- | --- |
| `client/` | React browser application |
| `server/` | Express API, security, orchestration, integrations, and workers |
| `shared/` | Drizzle schema and shared contracts |
| `packages/shared-ui/` | Cross-platform UI primitives |
| `mobile/` | Expo / React Native application |
| `ml_service/` | FastAPI advisory prediction service and governance tooling |
| `migrations/` | Reviewed versioned SQL migrations |
| `helm/app/`, `infra/` | Kubernetes and cloud infrastructure |
| `e2e/`, `tests/` | Playwright and Vitest coverage |
| `docs/` | Canonical architecture, release, security, and operations guidance |

## Prerequisites

- Node.js 24
- npm 11
- PostgreSQL 14+ (production infrastructure currently targets PostgreSQL 16)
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

Local Redis may use `redis://`. Production must use private TLS `rediss://`.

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

A release is not verified until required checks complete successfully on the exact candidate SHA in GitHub Actions. A missing run, missing required check, skipped required job, or zero-job startup failure is not a pass.

## Database and identities

Production web and workers verify schema compatibility but do not own migrations. The release migration job runs:

```bash
NODE_ENV=production RELEASE_SHA=<candidate-sha> npm run db:migrate:production
```

The production database may require the guarded history repair before the next release. Use [Migration history repair](./docs/ops/MIGRATION_HISTORY_REPAIR.md); never insert a migration journal row manually.

Production does not seed default users. Create the initial administrator once:

```bash
npm run build
BOOTSTRAP_ADMIN_USERNAME=owner \
BOOTSTRAP_ADMIN_EMAIL=owner@example.com \
BOOTSTRAP_BASE_URL=https://ventureguide.example.com \
npm run bootstrap:admin
```

Create a separate restricted release-verification identity:

```bash
SMOKE_ACCOUNT_EMAIL=deployment-smoke@example.com \
npm run provision:deployment-smoke
```

Privileged users must verify email and enroll MFA. `SESSION_SECRET`, `AUTH_TOKEN_PEPPER`, and `MFA_ENCRYPTION_KEY` are independent required production secrets.

## Workers and controlled features

Production uses four supervised worker entry points:

```bash
npm run worker
npm run worker:ai
npm run worker:actions
npm run worker:outbox
```

Keep controlled capabilities off until their separate evidence and approvals are complete:

```text
FEATURE_LIVE_FILINGS=false
FEATURE_PRODUCTION_ML=false
FEATURE_AUTONOMOUS_AGENTS=false
FEATURE_COMPLEX_ORGANIZATIONS=false
```

## Documentation

Start with the [documentation index](./docs/README.md), then read:

- [Project audit](./docs/PROJECT_AUDIT.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Production readiness](./docs/PRODUCTION_READINESS.md)
- [Production configuration](./docs/PRODUCTION_CONFIGURATION.md)
- [Release and operations runbook](./docs/RELEASE_AND_OPERATIONS_RUNBOOK.md)
- [Production go/no-go](./docs/ops/PRODUCTION_GO_NO_GO.md)

Historical Phase 2 files record implementation provenance; they are not current release evidence.

