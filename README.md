# VentureGuide

VentureGuide is a production-focused TypeScript monorepo for a business formation platform. The repo combines a React web client, an Express API, shared contracts, and a separate Expo mobile app.

## Highlights

- **Web + API in one repo** with React, Express, PostgreSQL, Drizzle, Stripe, and OpenAI integrations
- **Guided business formation flows** with a full 10-step web experience and an adapted mobile companion flow
- **AI-powered tools** for business naming, chat, documents, compliance, funding, and resource discovery
- **Shared contracts** in `shared/` so the client, server, and mobile app stay aligned
- **Swagger/OpenAPI docs** exposed at `/docs`

## Monorepo Layout

| Path              | Purpose                                        |
| ----------------- | ---------------------------------------------- |
| `client/`         | React web UI                                   |
| `server/`         | Express API, auth, integrations, route modules |
| `shared/`         | Shared Drizzle schema, contracts, and types    |
| `mobile/`         | Expo / React Native mobile app                 |
| `migrations/`     | SQL migrations and snapshots                   |
| `infra/`, `helm/` | Deployment infrastructure                      |

## Prerequisites

- Node.js 20+
- `npm` 10+
- PostgreSQL 14+

## Environment Setup

Copy `.env.example` to `.env` and fill in the values required for your environment:

```bash
cp .env.example .env
```

Typical local development values include:

- `DATABASE_URL`
- `SESSION_SECRET`
- `OPENAI_API_KEY`
- Stripe secrets and publishable key values if you are testing billing flows
- `ALLOWED_ORIGINS` if you are serving the frontend from a non-default host

> For the full list of supported variables and deployment-related settings, review `.env.example`.

## Run the Web App + API

```bash
npm install
npm run db:push
npm run dev
```

Local endpoints:

- App: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`
- API docs: `http://localhost:5000/docs`

## Verify Changes

Run the full quality suite locally:

```bash
npm run check          # tsc — no errors
npm test               # vitest — Supertest + scanner coverage
npm run quality:all    # production-integrity scanner (patterns, empty catches, mount verification)
npm run build          # client + server bundle
```

Route and server tests live under `tests/` and `server/**/*.test.ts`. The
production-integrity scanner is in `scripts/check-production-integrity.ts`
with its allowlist at `scripts/production-integrity-allowlist.json`.

## Production Build

```bash
npm run build
npm start
```

## Mobile App

The Expo app lives in `mobile/` and is developed separately:

```bash
cd mobile
npm install
npm start
npm run ios
npm run android
npm run lint
npm test
```

See `mobile/README.md` and the docs in `mobile/docs/` for mobile-specific guidance.

## Current Status & Known Gaps

Verified as of May 2026 on `claude/analyze-app-documentation-hAa9E`:

- Type check, vitest suite (52 tests), production-integrity scanner, and build all pass cleanly. No merge-conflict markers remain in tracked files.
- The mobile app's stack navigator mounts every screen in `mobile/src/screens/` (Home, Formation, Resources, Funding, Settings as tabs; Chat, Checklist, Compliance, Documents, Partners, StepDetail, CompetitorDetail as stack routes). Dark mode is wired through `useThemePreference` and persisted via `StorageService`.
- Mobile document generation runs natively against `/api/documents/generate`; the "Open in web" link is a fallback, not the primary path.
- `mobile/src/shared/api.ts` reads `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_WEB_URL` first, falling back to `app.json` `extra` values. EAS profiles in `mobile/eas.json` set these per environment.
- Stripe checkout, billing portal, and webhooks (`checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.payment_failed`) are implemented and covered by tests. Verify with live Stripe keys in a staging environment before a public launch.

## Developer Notes

- `shared/schema.ts` is the source of truth for shared database models and contracts.
- Backend routes are wired in `server/routes.ts`.
- Frontend API helpers are centralized in `client/src/lib/api.ts`.
- Use `npm run db:push` only for intentional schema changes.
- All migrations live under `migrations/`. Through `0008_jobs_email_leads_indexes.sql`
  the schema's `jobs`, `email_leads`, FK indexes, and `wizard_progress.completed`
  boolean type are aligned with `shared/schema.ts`.

## CI / Scheduled Workflows

| Workflow | File | Trigger |
| --- | --- | --- |
| Type-check, lint, scanner, tests, build, Docker image | `.github/workflows/ci.yml` | push / PR to `main` |
| Mobile type-check, lint, tests | `.github/workflows/mobile-ci.yml` | PRs touching `mobile/**` |
| Funding / compliance / resource refresh agents | `.github/workflows/content-refresh.yml` | weekly cron + manual dispatch |

The content-refresh workflow runs `scripts/run-content-refresh.ts`, which
exits 0 cleanly when `OPENAI_API_KEY` is unset (useful for CI dry runs) and
exits non-zero only when an agent actually fails.
