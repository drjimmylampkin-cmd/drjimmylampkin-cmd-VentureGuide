# VentureGuide Project Guidelines

## Architecture
- This repo is a TypeScript monorepo with a React web client in `client/`, an Express API in `server/`, a React Native app in `mobile/`, shared contracts in `shared/`, and deployment assets in `infra/` and `helm/`.
- Treat `shared/schema.ts` as the source of truth for Drizzle models, Zod-backed insert schemas, and shared backend contracts.
- Add backend features through the modular files in `server/routes/` and wire new `register*Routes(app)` calls in `server/routes.ts`.

## Build and Verify
- Install dependencies with `npm install` at the repo root.
- Use `npm run dev` as the default local entrypoint; use `npm run dev:client` only for client-only Vite work.
- Verify TypeScript with `npm run check`, and run `npm run build` for bundling or deployment-affecting changes.
- Run `npm run db:push` only for intentional schema updates.
- Mobile work is separate: `cd mobile && npm install`, then use `npm start`, `npm test`, or `npm run lint` there.

## Conventions
- Keep frontend API calls centralized in `client/src/lib/api.ts`; preserve `credentials: "include"` for session-based auth.
- Reuse shared types and validation instead of duplicating request or response shapes across `client/`, `server/`, and `mobile/`.
- Use the configured path aliases: `@/` for `client/src` and `@shared/` for shared code.
- Preserve middleware order in `server/index.ts`, especially `correlationIdMiddleware` before downstream middleware and validation.
- Keep UI copy and user-facing docs in clear, simple language.

## Known Pitfalls
- `.github/workflows/ci.yml` currently calls `npm run lint` and `npm test` at the repo root, but those scripts are not defined in the root `package.json`. Do not assume root lint or test coverage exists unless you add and verify it.
- Backend and Stripe-related work depends on environment such as `DATABASE_URL`, `SESSION_SECRET`, and Replit/Stripe integration settings.
- The mobile app has its own tooling and release flow; avoid mixing Expo-specific changes into the web/server build path.

## Reference Docs
- See `replit.md` for product scope, monetization, and external integrations.
- See `mobile/docs/ARCHITECTURE.md`, `mobile/docs/PLATFORM_TESTING.md`, and `mobile/docs/STORE_OPTIMIZATION.md` for mobile-specific guidance.
- See `.github/workflows/ci.yml` before changing build, test, or deployment assumptions.
