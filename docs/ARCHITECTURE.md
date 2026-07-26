# VentureGuide architecture

## System context

VentureGuide is a TypeScript monorepo with a React web client, an Express API, PostgreSQL-backed application and operational state, Redis-backed distributed authentication protection and caching, independently supervised workers, a governed FastAPI ML service, and an Expo mobile client.

```mermaid
flowchart LR
  Web[React web client] --> API[Express API]
  Mobile[Expo mobile client] --> API
  API --> PG[(PostgreSQL)]
  API --> Redis[(Redis)]
  API --> Providers[Stripe, OpenAI, delivery webhooks]
  Workers[Durable, AI, actions, outbox workers] --> PG
  Workers --> Providers
  API --> ML[FastAPI ML service]
  ML --> PG
```

The API and workers are separate deployment units. PostgreSQL is the durable source of truth. Redis is not the session store; sessions use PostgreSQL. Redis supports distributed authentication-abuse controls, cache, and coordination.

## Repository boundaries

| Path | Responsibility |
| --- | --- |
| `client/` | React browser application |
| `server/` | API, auth, orchestration, integrations, and worker entry points |
| `shared/` | Database schema and shared contracts |
| `packages/shared-ui/` | Cross-platform UI primitives |
| `mobile/` | Expo SDK 51 / React Native companion application |
| `ml_service/` | Advisory prediction service and model-governance tooling |
| `migrations/` | Ordered, reviewed SQL migrations |
| `helm/app/` | Kubernetes workloads and policies |
| `infra/` | Cloud infrastructure scaffolding |
| `docs/` | Canonical architecture, release, security, and operations guidance |

## Request and identity flow

1. Helmet, CORS, request limits, origin checks, and session middleware run before feature routes.
2. Sessions are stored in PostgreSQL and the session identifier is regenerated at authentication boundaries.
3. Hardened registration, login, recovery, verification, and MFA handlers are registered before legacy compatibility routes.
4. Privileged requests revalidate the user in PostgreSQL and require verified email and MFA.
5. Organization-aware routes resolve `X-Organization-Id`, verify membership, and apply role checks. No header selects the personal workspace.

The legacy auth module remains in the tree for compatibility and is shadowed by hardened handlers. Removing duplicated legacy implementations remains worthwhile defense-in-depth work.

## Data and asynchronous work

- Drizzle models in `shared/schema.ts` are the application schema source.
- Versioned SQL under `migrations/` is the production migration history.
- Production web and worker processes verify schema compatibility. A separate, advisory-locked migration job owns schema changes.
- Durable jobs use PostgreSQL claims, renewable leases, timeouts, retries, checkpoints, cancellation, and dead-letter state.
- External notification delivery uses a transactional outbox so a database commit and side-effect intent cannot diverge.
- Worker liveness, readiness, and metrics are exposed on internal-only services.

## Capability modes and provenance

Not every route represents a live external integration:

| Capability | Current default mode | Required user-facing meaning |
| --- | --- | --- |
| Formation filing | Manual review provider | A package was prepared; no government filing is claimed |
| License discovery | Deterministic general rules | Likely requirements; verify against official local/state/federal sources |
| Compliance rules | Deterministic general rules | Informational guidance, not legal or tax advice |
| Business-plan score | Transparent length/detail rubric | Advisor-readiness signal, not investor approval |
| ML scoring | Heuristic shadow mode unless a governed artifact is promoted | Advisory only; expose model, shadow, fallback, and confidence metadata |
| AI generation | Live only when configured and available | Disabled/degraded responses must not fabricate generated content |

Controlled capabilities remain off by default:

```text
FEATURE_LIVE_FILINGS=false
FEATURE_PRODUCTION_ML=false
FEATURE_AUTONOMOUS_AGENTS=false
FEATURE_COMPLEX_ORGANIZATIONS=false
```

See [Feature activation policy](./FEATURE_ACTIVATION_POLICY.md).

## Health model

- `/api/health` is a liveness snapshot and reports dependency status.
- `/api/ready` is the production traffic gate. Production readiness requires PostgreSQL and Redis because Redis backs distributed authentication protection.
- Each worker has independent health, readiness, and metrics endpoints.
- The ML service has separate health and readiness; production ML readiness additionally requires a validated promoted artifact.

A healthy web pod does not prove that workers, outbox delivery, ML, backups, or external providers are healthy. Release verification must check each dependency explicitly.

## Deployment model

The intended production path is:

1. run all required checks on one exact Git SHA;
2. build application and ML images with SBOM and provenance;
3. scan and keyless-sign immutable image digests;
4. run the migration job;
5. deploy digest-pinned workloads;
6. verify the exact release SHA plus web, workers, outbox, ML, and asynchronous workflows;
7. retain evidence and roll back automatically on verification failure.

The Helm chart is an implementation artifact, not proof that a cluster, secret mapping, monitoring system, or rollback integration is active. Terraform is infrastructure scaffolding and must be reviewed and completed for the chosen production environment.

