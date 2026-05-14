---
name: testing-ventureguide-backends
description: Test backend infrastructure modules (Redis client, job queue, health endpoint) in VentureGuide. Use when verifying Redis integration, job queue changes, or graceful degradation behavior.
---

# Testing VentureGuide Backend Infrastructure

## Prerequisites

- Node.js v20+ with npm
- Dependencies should already be installed (check with `ls node_modules/.package-lock.json`)

## Devin Secrets Needed

- `DATABASE_URL` — required by `server/env.ts` validation. Even for shell-based testing of non-DB modules (like Redis), you must set a dummy value: `DATABASE_URL=postgresql://localhost:5432/test`
- No other secrets needed for shell-based backend module testing.

## Quick Test Commands

```bash
# TypeScript typecheck (pre-existing error in seed-users.ts:119)
npm run check

# Vitest suite (baseline: 110 pass, 19 files)
npx vitest run

# Lint
npm run lint

# Build
npm run build
```

## Expected Baselines (as of PR #14)

| Suite | Expected | Notes |
|-------|----------|-------|
| TypeScript | 1 pre-existing error | `server/seed-users.ts:119` missing `}` — not from our code |
| Vitest | 110 pass, 19 files, 0 fail | All tests pass |

## Testing Redis Module Graceful Degradation

**IMPORTANT**: VentureGuide's `server/env.ts` throws if `DATABASE_URL` is missing. You must set it even when only testing Redis:

```bash
# Redis graceful degradation (should return null and 'unavailable' without REDIS_URL)
DATABASE_URL=postgresql://localhost:5432/test npx tsx -e "import { getRedisClient, checkHealth } from './server/lib/redis'; async function t() { const c = await getRedisClient(); console.log('client:', c); const h = await checkHealth(); console.log('health:', JSON.stringify(h)); } t();"
```

## Source-Level Invariant Checks

After modifying Redis or related modules, verify:

```bash
# Redis uses validated runtimeEnv (not raw process.env)
grep 'runtimeEnv' server/lib/redis.ts  # should contain runtimeEnv.REDIS_URL

# Health endpoint includes Redis status
grep -A2 'redis' server/routes.ts  # should show redis: redisHealth

# Job queue publishes via Redis pub/sub
grep -c 'publish(' server/jobQueue.ts  # should be >= 2 (completed + failed)

# Redis disconnect in graceful shutdown
grep 'disconnectRedis' server/index.ts  # should show import and call

# Stale client cleanup exists
grep -c 'stale' server/lib/redis.ts  # should be >= 1
```

## Known Issues

- **DATABASE_URL required for tsx**: Even when testing non-DB modules, `env.ts` validates DATABASE_URL at import time. Set a dummy value.
- **Pre-existing TS error**: `server/seed-users.ts:119` has a missing `}`. Not from our code.
- **No CI configured**: GitHub Actions may show 0 checks. Run tests locally.
- **ioredis import pattern**: The module uses `type IORedisClient = import('ioredis').default` for type-only imports to avoid loading ioredis when Redis isn't configured.

## Key Files

- `server/lib/redis.ts` — Centralized ioredis client (lazy singleton, graceful degradation)
- `server/env.ts` — Environment validation (REDIS_URL added as optionalUrl)
- `server/routes.ts` — Health endpoint (`/api/health` includes Redis status)
- `server/index.ts` — Graceful shutdown (disconnects Redis)
- `server/jobQueue.ts` — Job queue with Redis pub/sub for completion notifications
- `server/lib/observability.ts` — Structured logging (console-based, no heavy deps)
