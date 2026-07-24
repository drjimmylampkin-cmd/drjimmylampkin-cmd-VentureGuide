# VentureGuide

VentureGuide is a production-focused business formation platform built as a TypeScript monorepo. It combines a React web client, Express API, PostgreSQL data layer, durable workflow workers, a governed Python ML service, shared contracts, and an Expo mobile app.

## Platform highlights

- Guided business formation and launch workflows
- Deterministic compliance, licensing, funding-eligibility, and business-plan scoring engines
- AI-assisted naming, chat, documents, funding, and resource discovery
- Durable macroprocessing workflows with retry and restart recovery
- Governed champion/challenger ML serving with drift, audit, feedback, and promotion controls
- Stripe subscriptions and signed, idempotent webhook processing
- Shared web/mobile contracts and design tokens
- Swagger/OpenAPI documentation at `/docs`

## Repository layout

| Path | Purpose |
| --- | --- |
| `client/` | React web application |
| `server/` | Express API, orchestration, workers, integrations, and operations |
| `shared/` | Drizzle schema, Zod contracts, shared types, and design tokens |
| `packages/shared-ui/` | Cross-platform UI primitives |
| `mobile/` | Expo / React Native application |
| `ml_service/` | FastAPI prediction service, governance metadata, tests, and training pipeline |
| `migrations/` | Versioned SQL migrations and snapshots |
| `helm/`, `infra/` | Kubernetes and cloud infrastructure |
| `e2e/` | Playwright browser and API acceptance tests |

## Prerequisites

- Node.js 20+
- npm 10+
- PostgreSQL 14+
- Redis 7+
- Python 3.12+ for ML service development
- Docker and Helm for deployment verification

## Local setup

```bash
cp .env.example .env
npm ci
npm run db:migrate
npm run dev
```

Local endpoints:

- Application: `http://localhost:5000`
- Liveness: `http://localhost:5000/api/health`
- Readiness: `http://localhost:5000/api/ready`
- API documentation: `http://localhost:5000/docs`

Review `.env.example` for the supported application, worker, ML, Stripe, email, observability, and deployment variables. Production setup is documented in `docs/PRODUCTION_CONFIGURATION.md`.

## Verification

```bash
npm run check                    # TypeScript
npm run lint                     # ESLint: TypeScript, hooks, imports, unused code, security
npm test                         # Vitest unit and integration tests
npm run test:ml                  # Python ML governance tests
npm run quality:all              # Production-integrity scanner
npm run build                    # Web and server build
npm run smoke:worker-resilience  # Retry and restart-recovery verification
npm run e2e:production           # Production-critical Playwright suite
```

The aggregate local gate is:

```bash
npm run quality:production
```

Playwright starts the complete API and web application, not only the Vite client. Point it at a deployed environment with:

```bash
E2E_BASE_URL=https://staging.example.com npm run e2e:production
```

## Durable workers

Run workers as independent supervised processes:

```bash
npm run worker          # deterministic and general workflows
npm run worker:ai       # AI-intensive jobs
npm run worker:actions  # analytics rollups
```

Each worker exposes:

- `/health` for liveness
- `/ready` for database-backed readiness
- `/metrics` for Prometheus-compatible metrics

Default ports are 9000, 9001, and 9002. Helm deploys all three processes with rolling updates, probes, resource limits, graceful termination, concurrency controls, timeouts, stale-job recovery, backlog alerts, and isolated job routing.

Administrative job operations include queue metrics, oldest-job age, dead-letter visibility, replay, retry, and cancellation.

## Async workflow verification

The production smoke test submits:

```http
POST /api/workflows/run
```

with `workflow: "business_launch"` and `mode: "async"`, then verifies that the worker claims the durable row, every microtask succeeds, attempts are recorded, and the job reaches `completed`.

Run it against a deployed environment:

```bash
SMOKE_BASE_URL=https://ventureguide.example.com \
SMOKE_ADMIN_USERNAME=smoke-admin \
SMOKE_ADMIN_PASSWORD='...' \
npm run smoke:async-workflow
```

Restart and retry behavior is tested separately by `npm run smoke:worker-resilience`.

## ML service

Local development:

```bash
cd ml_service
pip install -r requirements.txt
ML_SERVICE_TOKEN='generate-a-long-random-token' \
uvicorn main:app --host 0.0.0.0 --port 8000
```

The service provides `/health`, `/ready`, `/predict`, `/feedback`, `/registry`, and `/metrics`. It includes:

- a governed feature schema;
- champion and challenger model versions;
- input hashes and prediction audit records;
- drift warnings;
- sensitive-feature scoring exclusions;
- human feedback capture;
- a versioned training and evaluation pipeline;
- accuracy, precision, recall, F1, AUC, and fairness reporting;
- explicit human-approved promotion criteria and rollback requirements.

The default champion remains `heuristic-shadow-v1`. A trained model must not replace it until the criteria in `ml_service/model_registry.json` are satisfied and approved.

## Kubernetes deployment

```bash
helm lint helm/app
helm upgrade --install ventureguide helm/app \
  --namespace ventureguide \
  --create-namespace \
  --set image.tag=<git-sha> \
  --set ml.image.tag=<git-sha> \
  --set env.RELEASE_SHA=<git-sha>
```

The chart deploys the web/API replicas, durable workers, AI worker, action-rollup worker, ML service, health probes, and ML audit storage. Runtime secrets come from `ventureguide-secrets`.

## CI/CD and release governance

`.github/workflows/ci.yml` performs:

1. database migrations;
2. TypeScript and ESLint checks;
3. TypeScript and Python tests;
4. production-integrity and worker-resilience checks;
5. Playwright acceptance tests with a live worker;
6. Trivy security scanning;
7. application and ML container builds;
8. Helm linting and rendering;
9. production-secret validation;
10. exact-Git-SHA deployment verification;
11. application, worker, ML, and async-workflow smoke tests;
12. release metadata capture;
13. automatic rollback on failed verification.

Branch ownership is defined in `.github/CODEOWNERS`. Apply the protected-branch policy using `scripts/configure-branch-protection.sh` after GitHub Actions is authorized and the required check exists. See `docs/BRANCH_PROTECTION.md`.

## Current status — July 24, 2026

- Current protected target: `main` at pre-hardening commit `5e6480dfd7684ff53488213c70d42fddb7e84ad6`.
- PR #31 reported 445 passing tests and added the initial workflow, durable-job, and ML boundaries.
- The production-hardening branch adds monitored worker deployments, restart-safe retries, complete workflow adapters, ML governance and training, production configuration gates, real linting, production-critical E2E coverage, release verification, rollback, and branch-governance assets.
- The authoritative post-change test count and passing status must come from GitHub Actions after the account-level Actions authorization problem is corrected.
- Real production secret values, deployment endpoints, health URLs, and the dedicated smoke account must be configured in the GitHub `production` Environment.
- Branch protection must be applied after the `Build, test, secure` check appears successfully.

Until those account and environment controls are activated, the repository is implementation-ready but not production-authorized.

## Database migrations

```bash
# Edit shared/schema.ts
npm run db:generate
# Review the generated SQL
npm run db:migrate
```

Use `db:push` only for disposable local prototyping. Shared environments must use reviewed, versioned migrations.

## Mobile application

```bash
cd mobile
npm ci --ignore-scripts
npm start
npm run lint
npm test
```

Mobile consumes `@ventureguide/shared-ui` through a local file reference and remains isolated from the root workspace to avoid React Native dependency hoisting conflicts.
