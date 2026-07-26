# VentureGuide workspace guide

VentureGuide is a TypeScript monorepo for business formation and operations. The browser client is React, the API is Express, durable state is PostgreSQL, distributed authentication protection/cache uses Redis, asynchronous work runs in separate workers, advisory ML is served by FastAPI, and the companion mobile app uses Expo SDK 51 / React Native 0.74.

## Communication preference

Use simple, everyday language. Distinguish implemented code from verified production behavior.

## Safe repository workflow

- Do not use the Git pane sync button while another Git operation is running.
- Work on a named branch, make intentional commits, and push explicitly.
- Never force-push unless the repository owner specifically requests it.
- Do not merge or deploy merely because code exists; require exact-SHA evidence.
- Preserve local user changes and resolve conflicts deliberately.

## Local setup

```bash
cp .env.example .env
npm ci
npm run db:migrate
npm run dev
```

The supported root toolchain is Node 24 and npm 11. The mobile workspace has its own dependencies under `mobile/`.

## Runtime boundaries

- `client/`: React browser application
- `server/`: API, authentication, business engines, integrations, and worker entry points
- `shared/`: Drizzle schema and contracts
- `mobile/`: Expo companion application
- `ml_service/`: governed advisory-model service
- `migrations/`: ordered SQL history
- `helm/app/` and `infra/`: deployment/infrastructure definitions

Sessions use PostgreSQL. Redis supports distributed auth-abuse controls, caching, and coordination. Production Redis must be private and use `rediss://`.

## Product truth

- Live government formation submission is not configured; the manual provider returns `requires_manual_review`.
- License and compliance results are generalized guidance that must be verified with official sources.
- Business-plan scoring is a transparent detail rubric, not investment approval.
- ML defaults to advisory heuristic shadow mode until a governed artifact is promoted.
- AI disabled/degraded paths must expose provenance and must not fabricate generated content.
- Mobile store readiness is separate from web readiness.

## Quality and release

```bash
npm run quality:production
npm run smoke:worker-resilience
npm run e2e:production
```

These local commands are useful but do not replace GitHub checks for the exact candidate SHA.

As of 2026-07-25, the project is **NO-GO** for production release because the audited `main` SHA has no associated workflow/status evidence and production migration repair, Redis credential rotation, restore, rollback, monitoring, and sign-off artifacts are not complete.

Canonical guidance:

- `docs/README.md`
- `docs/PROJECT_AUDIT.md`
- `docs/PRODUCTION_READINESS.md`
- `docs/PRODUCTION_CONFIGURATION.md`
- `docs/RELEASE_AND_OPERATIONS_RUNBOOK.md`

