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

After resolving the current merge conflicts on `main`, run:

```bash
npm run check
npm run build
```

Additional route and server tests live under `tests/` and `server/**/*.test.ts`.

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

> As of April 2026, the root workspace still contains unresolved merge conflict markers in files such as `package.json`, `.env.example`, `server/index.ts`, `server/routes.ts`, `server/routes/auth.ts`, and `server/lib/event-bus.ts`. Resolve those before relying on type checks, builds, or production deployment.

Other verified repo caveats:

- The Stripe checkout and billing portal flow needs route cleanup and end-to-end verification before release.
- The mobile app has additional implemented screens (`Checklist`, `Compliance`, `Documents`, and `Partners`) that are not yet exposed in the default navigation.
- Mobile document generation currently hands users off to the web app, and the mobile dark-mode toggle is still intentionally disabled.
- `mobile/app.json` and `mobile/src/shared/api.ts` still contain placeholder production values that must be replaced before a public mobile release.

## Developer Notes

- `shared/schema.ts` is the source of truth for shared database models and contracts.
- Backend routes are wired in `server/routes.ts`.
- Frontend API helpers are centralized in `client/src/lib/api.ts`.
- Use `npm run db:push` only for intentional schema changes.
