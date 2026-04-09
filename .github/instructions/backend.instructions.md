---
description: "Use when editing Express routes, shared backend contracts, middleware, database schema, or server-side integrations in server or shared. Covers route registration, schema reuse, and middleware safety."
name: "Backend Guidelines"
applyTo:
  - "server/**"
  - "shared/**"
---
# Backend Guidelines

- Treat `shared/schema.ts` as the source of truth for Drizzle models, insert schemas, and shared backend contracts.
- Add new API behavior in the modular files under `server/routes/`, then wire it into `server/routes.ts` with the appropriate `register*Routes(app)` call.
- Preserve middleware order in `server/index.ts`, especially `correlationIdMiddleware` before downstream middleware, validation, and route handling.
- Reuse shared validation and types instead of redefining request or response shapes in multiple places.
- Keep route handlers thin when possible; move reusable logic into `server/services/`, `server/lib/`, or other focused modules.
- Be careful with env-sensitive work such as PostgreSQL, sessions, Stripe, and Replit integrations; verify assumptions around `DATABASE_URL`, `SESSION_SECRET`, and deployment-specific settings.
- Maintain existing health, readiness, and session-auth patterns unless the change intentionally updates those behaviors.
