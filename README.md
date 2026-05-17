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
npm install --legacy-peer-deps
npm run db:push
npm run dev
```

> **Why `--legacy-peer-deps`?** The root `react-native` devDependency
> (needed for TypeScript type resolution) has peer-dep conflicts with
> React 19. The flag is harmless for the web build — Vite aliases
> `react-native` → `react-native-web` at runtime.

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
- `packages/*` is an npm workspace declared in the root `package.json`.
  `mobile/` is **not** a workspace — it is isolated to avoid hoisting
  `@react-navigation` dependencies against the web's React 19 types.
  Mobile consumes `@ventureguide/shared-ui` via a `"file:"` reference.
  You must install it separately:

  ```bash
  cd mobile && npm install
  ```

  Some Expo native modules have postinstall scripts that require a full
  RN dev environment — pass `--ignore-scripts` when running
  `npm install` from CI or sandboxed environments without a configured
  Android/iOS toolchain.

### Shared UI (`@ventureguide/shared-ui`)

Cross-platform primitives — `Box`, `Stack`, `Text`, `Button`, `Card`,
plus a `SharedUIThemeProvider` — written against React Native APIs.
Mobile imports them directly; the web app aliases `react-native` →
`react-native-web` in `vite.config.ts`, so the same JSX renders in the
browser. Visual values come from `shared/design-tokens.ts` via the
`tokens.ts` bridge, so a 16 px `spacing.md` is identical on both
platforms.

A living showcase is at `/ui-kit` on the web. The mobile `HomeScreen`'s
primary CTA is wired through the shared `Button` to keep both platforms
honest about visual parity.

When adding a new shared component:
1. Implement it in `packages/shared-ui/src/<Name>.tsx` using RN
   primitives (`View`, `Text`, `Pressable`, `StyleSheet`).
2. Export it from `packages/shared-ui/src/index.ts`.
3. Run `npm --workspace @ventureguide/shared-ui run check` to verify
   it builds against the package's stricter standalone tsconfig.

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
