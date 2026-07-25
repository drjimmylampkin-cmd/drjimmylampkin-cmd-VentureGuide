---
name: Production release procedure (Replit)
description: How VentureGuide must be published on Replit — pre-deploy migration job, required prod env/secrets, release-SHA discipline, and what the env gates forbid.
---

# Production release procedure on Replit

**Rules:**
- Production migrations run ONLY via the deployment **pre-deploy command** `node dist/migrate.cjs`
  (drizzle migrate under advisory lock + hash-based history verify + audit artifact; exit 1 aborts the
  release). The app itself is verify-only in production.
- `RUN_MIGRATIONS_IN_APP=true` in production makes the app **throw at boot** (env.ts hard gate). Never
  set it there.
- Production boot requires: SESSION_SECRET ≥48, AUTH_TOKEN_PEPPER ≥32, MFA_ENCRYPTION_KEY ≥32,
  `REDIS_URL` (hard-required for distributed auth protection; ioredis, rediss:// TLS fine),
  ALLOWED_ORIGINS exact HTTPS origins. Auth endpoints also fail per-request if Redis is unreachable.
- `RELEASE_SHA` production env var must be updated to the exact commit on EVERY publish; /api/ready
  and the smoke script (`EXPECTED_RELEASE_SHA`) verify it.
- Stripe credentials come from the Replit connector at runtime — no STRIPE_* env vars; don't add them
  (adding STRIPE_SECRET_KEY alone would trip the webhook-secret pairing gate).

**Why:** Upstream hardening (hash-based migration verification + env gates) made the previous
"insert a bookkeeping row / let the app migrate" approaches either impossible or boot-fatal; the
pre-deploy job is the only Replit-compatible path that satisfies the fail-closed design. Discovered
during the 2026-07-25 production repair when a planned RUN_MIGRATIONS_IN_APP release would have
crash-looped.

**How to apply:** Before suggesting publish: typecheck + build + `node dist/migrate.cjs` rehearsal
against dev in NODE_ENV=production, update RELEASE_SHA, confirm the pre-deploy command is still
configured in Publishing settings. Local prod-mode smoke needs a local redis-server (nix pkg
`redis` is installed) since env.ts refuses to boot without REDIS_URL.

**Also:** GitHub Actions in this repo runs ZERO jobs (repository-level startup failure — ghost
workflow id + ci.yml resolving no jobs). Until fixed on GitHub, local check/build/tests/smoke are
the only release verification; don't assume "merged PR" means "CI-tested".
