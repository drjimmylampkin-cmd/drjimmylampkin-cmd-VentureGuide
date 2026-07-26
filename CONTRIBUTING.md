# Contributing to VentureGuide

## Set up the repository

Use the versions declared by the root package:

- Node.js 24
- npm 11
- PostgreSQL and Redis for integration work
- Python 3.12+ for ML checks

```bash
cp .env.example .env
npm ci
npm run db:migrate
npm run dev
```

Use `db:migrate` for reviewed migrations. Do not use `db:push` as a production release procedure.

## Branches and commits

Create a branch from current `main`, for example:

- `feat/<description>`
- `fix/<description>`
- `docs/<description>`
- `refactor/<description>`
- `test/<description>`

Use focused Conventional Commit-style messages such as `fix: require TLS Redis in production`.

Do not press a Git UI sync button while another Git process is running. Never force-push shared history without explicit owner approval.

## Code and data conventions

- Keep TypeScript strict and validate external input with Zod.
- Prefer existing shared contracts and design tokens.
- Use Drizzle for normal data access. Raw SQL is acceptable for reviewed migrations, locking, PostgreSQL-specific operations, and performance-sensitive queries when parameterized and tested.
- Preserve personal/organization tenant boundaries and add cross-tenant denial tests.
- Keep external side effects idempotent and use the transactional outbox when a database change and delivery intent must commit together.
- Expose disabled, degraded, fallback, shadow, provider, and model provenance in capability responses.

## Verification

Run the checks relevant to the change. Before requesting final review, run:

```bash
npm run check
npm run lint
npm run test:coverage
npm run test:ml
npm run quality:all
npm run build
```

For production-critical changes also run worker resilience and Playwright acceptance tests:

```bash
npm run smoke:worker-resilience
npm run e2e:production
```

A local pass is not release evidence. Required GitHub checks must pass on the exact PR head.

## Documentation

Update canonical documentation whenever behavior, configuration, migration, feature flags, health semantics, external providers, or release procedures change. Start at [docs/README.md](./docs/README.md).

Do not add static test counts or readiness percentages unless they are generated from a retained artifact and identify the exact SHA. Mark design/PR retrospectives as historical so they cannot be confused with current release state.

## Pull requests

1. Describe the behavior and user/operational impact.
2. Identify migrations, new secrets, flags, compatibility constraints, and rollback.
3. Add or update tests and documentation.
4. Keep controlled features off unless activation evidence is part of the approved change.
5. Wait for every required check on the exact PR head.
6. Obtain the required review; do not merge a zero-job or missing-check run.

Significant architectural decisions belong in `docs/adr/`.

