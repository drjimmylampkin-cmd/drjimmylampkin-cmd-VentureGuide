# VentureGuide

VentureGuide is a production-focused TypeScript monorepo for a business formation platform. The repo combines a React web client, an Express API, shared contracts, and a separate Expo mobile app.

## Highlights

- **Web + API in one repo** with React, Express, PostgreSQL, Drizzle, Stripe, and OpenAI integrations
- **Guided business formation flows** with a full 10-step web experience and an adapted mobile companion flow
- **AI-powered tools** for business naming, chat, documents, compliance, funding, and resource discovery
- **Shared contracts** in `shared/` so the client, server, and mobile app stay aligned
- **Swagger/OpenAPI docs** exposed at `/docs`

## Monorepo Layout

| Path                   | Purpose                                                       |
| ---------------------- | ------------------------------------------------------------- |
| `client/`              | React web UI                                                  |
| `server/`              | Express API, auth, integrations, route modules                |
| `shared/`              | Shared Drizzle schema, Zod contracts, types, design tokens    |
| `packages/shared-ui/`  | Cross-platform UI primitives (web via react-native-web)       |
| `mobile/`              | Expo / React Native mobile app                                |
| `migrations/`          | SQL migrations and snapshots                                  |
| `infra/`, `helm/`      | Deployment infrastructure                                     |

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

### End-to-End Tests

Playwright covers the critical user-facing surface from `e2e/`. The config
boots `npm run dev:client` on port 5000 automatically.

```bash
npm run e2e:install    # one-time: install Chromium + system deps
npm run e2e            # headless run
npm run e2e:ui         # Playwright UI mode for debugging
E2E_BASE_URL=https://staging.example.com npm run e2e  # target a remote env
```

### Storybook

The component catalog runs on Storybook 10 with the Vite builder. Stories
live next to their components as `*.stories.tsx`, plus token/intro stories
under `client/src/stories/`.

```bash
npm run storybook         # dev server on http://localhost:6006
npm run storybook:build   # static export to storybook-static/
```

Coverage today: every shadcn primitive that's reused across pages
(Button, Card, Badge), the PageHeader and Breadcrumbs patterns, the
`@ventureguide/shared-ui` Button, and a Foundations section that renders
the canonical tokens. Add a `*.stories.tsx` file alongside any new
reusable component — the config auto-discovers them under `client/src/`
and `packages/shared-ui/src/`.

### OpenTelemetry

Distributed tracing is opt-in. Set either `OTEL_ENABLED=1` or
`OTEL_EXPORTER_OTLP_ENDPOINT=<url>` and the server bootstraps the OTel
Node SDK with auto-instrumentation for HTTP, Express, PostgreSQL (pg),
and ioredis on startup. Traces export over OTLP/HTTP to whatever
endpoint you point at — Datadog, Honeycomb, Tempo, Jaeger, Grafana
Cloud, etc.

```bash
OTEL_ENABLED=1 \
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://otel-collector:4318/v1/traces \
OTEL_SERVICE_NAME=ventureguide-api \
npm run dev
```

Custom spans for AI agent calls (`agent.naming`,
`agent.funding_refresh`, etc.) are wired through the
`withSpan(name, fn)` helper from `server/observability/tracing.ts`.
Wrap any new latency-sensitive operation in `withSpan` to add it to the
trace.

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
- `shared/design-tokens.ts` is the source of truth for visual tokens
  (brand palette, semantic colors, spacing, radii, icon sizes). Mirror any
  change there into the Tailwind `@theme` block in `client/src/index.css`.
- Backend routes are wired in `server/routes.ts`.
- Frontend API helpers are centralized in `client/src/lib/api.ts`.
- `packages/*` (currently just `packages/shared-ui`) are npm workspaces
  declared in the root `package.json`. Running `npm install` from the
  repo root installs the web app and every workspace package.
- `mobile/` is **not** an npm workspace because the mobile app pins
  React 18 (Expo SDK 51) while the web app uses React 19. Workspace
  hoisting puts both versions in conflict and breaks the mobile
  TypeScript check. Mobile consumes `@ventureguide/shared-ui` via a
  `file:../packages/shared-ui` dependency, so the package source is
  still shared, but mobile resolves its own node_modules tree.
  Run `cd mobile && npm install --ignore-scripts` to set it up.
  `--ignore-scripts` is required because several Expo native modules
  have postinstall hooks that need a full Android/iOS toolchain;
  Metro and EAS handle the same work at build time.

### Shared UI (`@ventureguide/shared-ui`)

Cross-platform primitives written against React Native APIs that
render on both platforms — `Box`, `Stack`, `Text`, `Button`, `Card`,
`Icon`, `Input`, `QuickLinkGrid`, `FeatureList` — plus a
`SharedUIThemeProvider` for light/dark scheme. The web app aliases
`react-native` → `react-native-web` in `vite.config.ts` so the same
JSX renders in the browser. Visual values come from
`shared/design-tokens.ts` via `packages/shared-ui/src/tokens.ts`, so a
16 px `spacing.md` is identical on both platforms.

**Platform-specific overrides:** When a component needs DOM-only
affordances (Tailwind responsive classes, CSS pseudo-states), add a
sibling `*.web.tsx` file. Vite picks `.web.tsx` over `.tsx` thanks to
`resolve.extensions`. See `packages/shared-ui/src/Text.tsx` (native
path) and `Text.web.tsx` (renders semantic `<h1>`/`<p>`/`<span>` with
className passthrough) for the pattern.

A living showcase is at `/ui-kit` on the web. The mobile `HomeScreen`
uses the shared `Button`, `QuickLinkGrid`, and `FeatureList` so visual
drift between platforms surfaces immediately.

**Cross-platform contract is covered by tests.** `tests/shared-ui-rnw.test.tsx`
renders every primitive through react-native-web under JSDOM. If a
component breaks the RNW contract (or its `.web.tsx` override drifts
from the native version), the test fails.

When adding a new shared component:
1. Implement it in `packages/shared-ui/src/<Name>.tsx` using RN
   primitives (`View`, `Text`, `Pressable`, `StyleSheet`).
2. Optionally add a `<Name>.web.tsx` if you need DOM-only behavior.
3. Export it from `packages/shared-ui/src/index.ts`.
4. Add a story at `<Name>.stories.tsx` (auto-discovered by Storybook).
5. Add a render assertion to `tests/shared-ui-rnw.test.tsx`.
6. Run `npm --workspace @ventureguide/shared-ui run check`.

### Database Migrations

Versioned SQL migrations live under `migrations/` and are applied at server
startup via `server/lib/migrations.ts`. The recommended workflow is:

```bash
# 1. Edit shared/schema.ts
# 2. Generate a new versioned migration file
npm run db:generate
# 3. Review the generated SQL under migrations/
# 4. Apply it
npm run db:migrate
```

`npm run db:push` is retained for local prototyping but should not be used
to apply changes to a shared environment — use `db:generate + db:migrate`
so every change is reviewable, committable, and rollbackable.

## CI / Scheduled Workflows

| Workflow | File | Trigger |
| --- | --- | --- |
| Type-check, lint, scanner, tests, build, Docker image | `.github/workflows/ci.yml` | push / PR to `main` |
| Mobile type-check, lint, tests | `.github/workflows/mobile-ci.yml` | PRs touching `mobile/**` |
| Funding / compliance / resource refresh agents | `.github/workflows/content-refresh.yml` | weekly cron + manual dispatch |

The content-refresh workflow runs `scripts/run-content-refresh.ts`, which
exits 0 cleanly when `OPENAI_API_KEY` is unset (useful for CI dry runs) and
exits non-zero only when an agent actually fails.
