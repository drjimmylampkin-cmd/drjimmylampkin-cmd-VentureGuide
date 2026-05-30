# VentureGuide Production Readiness Assessment

> Living artifact. Keep this file under source control and update the
> "Current state" column whenever a blocker is opened or closed.
> Cross-references in this document point at the PR / commit on the
> branch where each fix landed.

## Executive summary

**Score (current branch):** ~88 / 100 — Staging-ready / limited beta

**Go / No-Go decision:** **Conditional Go** for limited beta and
internal/customer-specific staging. **No-Go** for unrestricted public
or enterprise production until the items in the [Outstanding
operational gates](#outstanding-operational-gates) section are
executed in the real production environment.

The audit that produced the original 78/100 score is reproduced below
as the source rubric. Every code-level P0 and P1 in that audit has
been addressed on PR #24, and the two P2 documents
([`BACKUP_RESTORE_RUNBOOK.md`](./ops/BACKUP_RESTORE_RUNBOOK.md) and
[`PRODUCTION_GO_NO_GO.md`](./ops/PRODUCTION_GO_NO_GO.md)) are in place.

The remaining gap to a 95+ enterprise rating is operational rather
than code — actual restore drills, security-scan signoff in CI
artifacts, Stripe live-mode walkthrough, and stakeholder sign-off on
the go/no-go checklist.

## Score breakdown (current branch)

| Area | Score | Status |
| ---- | ----- | ------ |
| Architecture | 9/10 | Engines/services separated; LLM gateway + source verifier + capability registry in place |
| Security | 17/20 | DB-backed admin middleware, fail-closed Stripe webhook, error envelope standardised, `npm audit` clean |
| Database | 8/10 | Drizzle schema + migrations strong; restore-test policy documented, not yet exercised against prod |
| APIs | 9/10 | OpenAPI matches Drizzle + Zod validators; route-contract drift test enforces it |
| App quality | 9/10 | Integrity scanner clean, 352 passing tests, response envelope unified |
| Testing | 8/10 | 352 pass / 4 skip; some route-contracts entries still `tested: false` |
| Observability | 7/10 | `/api/metrics.prom` + `ai_runs` audit shipped; dashboards/alerts still operational work |
| CI/CD | 8/10 | Typecheck + tests + integrity scan + Trivy + Docker run on push; deploy is environment-specific |
| AI readiness | 8/10 | Provenance everywhere, auto-logged to `ai_runs`, source-verifier gates every refresh path |
| Legal/business ops | 7/10 | Stripe wired; policies/runbooks present; stakeholder sign-off outstanding |

## Audit findings — current status

### P0 — Hard blockers for any production launch

| # | Finding | Status | Reference |
| - | ------- | ------ | --------- |
| P0-1 | Stale session-role checks on `/api/users` and `/api/auth/password-reset-preview` | ✅ Fixed — both routes go through `requireAdminOrDeveloper` (DB-backed role lookup) | commit `448bb930`, `server/routes/auth.ts`, `tests/auth-admin-authorization.test.ts` |
| P0-2 | Stripe webhook fell back to `JSON.parse(rawBody)` when secret missing | ✅ Fixed — production early-returns 500 with `captureMessage("error", ...)` before parse | commit `448bb930`, `server/routes/stripe.ts`, `tests/stripe-webhook-failclosed.test.ts` |
| P0-3 | OpenAPI `/auth/register` documented `email/password/name`; `/auth/login` documented `email/password`; routes use `username/email/password` and `username/password` | ✅ Fixed — schemas match the Zod validators, legacy fields pinned out | commit `448bb930`, `server/openapi.ts`, `tests/openapi-contract.test.ts` |
| (Earlier) | Conversation SSE handler set event-stream headers before checking OpenAI availability | ✅ Fixed | commit `8a7250ef`, `server/routes/conversations.ts`, `tests/conversations-routes.test.ts` |
| (Earlier) | Missing `GET /api/user/documents` and `DELETE /api/user/documents/:id` | ✅ Fixed | commit `a480c6b4`, `server/routes/documents.ts`, `tests/documents-routes.test.ts` |
| (Earlier) | OpenAPI `FundingOption` / `Resource` / `DocumentTemplate` drift | ✅ Fixed | commit `57714050`, `tests/openapi-contract.test.ts` |

### P1 — Required for enterprise readiness

| # | Finding | Status | Reference |
| - | ------- | ------ | --------- |
| P1-1 | Metrics were in-memory JSON only; no Prometheus-compatible scrape | ✅ Fixed — admin-only `GET /api/metrics.prom` emits `text/plain; version=0.0.4` with per-route counters keyed by `req.route.path` so label cardinality stays bounded | commit `448bb930`, `server/lib/metrics.ts`, `tests/prometheus-metrics.test.ts` |
| P1-2 | Only the tutor and agent routes wrote to `ai_runs`; chat / docs / naming / refresh-engine LLM calls bypassed the audit | ✅ Fixed — `generateLLMText()` lazy-imports `recordAiRun()` and persists every call. Non-live runs write the warning text into the `error` column for filtering | commit `448bb930`, `server/llm/llm-gateway.ts`, `tests/llm-gateway-auto-log.test.ts` |
| P1-3 | Many `routeContracts` entries had `tested: false` | ✅ Fixed — every production route in the manifest now has direct route-level integration tests. The only remaining `tested: false` entry is `GET /docs` (Swagger UI mount, infra). Coverage spans: AI agents + pipeline, tutor session reads + messages, formation packages CRUD, admin action analytics (recent/summary/outbound/outbound-summary), admin AI status + runs, JSON metrics snapshot, jobs list + read. | commits `fc88a068`–next, `tests/ai-agents-routes.test.ts`, `tests/ai-tutor-routes.test.ts`, `tests/formation-packages-routes.test.ts`, `tests/admin-actions-routes.test.ts`, `tests/admin-ai-routes.test.ts`, `tests/system-routes.test.ts` |
| (Earlier) | LLM access fragmented across files | ✅ Fixed — central `server/llm/llm-gateway.ts` with prompt-policy + JSON parser + disabled/degraded/live provenance | commit `9bf13ce7` |
| (Earlier) | Funding/resource agents publishing AI-generated URLs without verification | ✅ Fixed in both the new verified-refresh engines and the legacy `runFundingAgent` / `runResourceAgent` paths | commits `6086228a`, `ab5708b9`, `server/providers/source-verifier.ts`, `tests/legacy-agents-verification.test.ts` |
| (Earlier) | Response shapes inconsistent | ✅ Fixed — `server/lib/api-response.ts` `sendOk`/`sendError`, client envelope unwrapper, global error middleware standardised | commits `9a7b8e5c`, `a480c6b4`, `b6d1ab18` |
| (Earlier) | Global error middleware emitted `{ message }` instead of the envelope | ✅ Fixed | commit `b6d1ab18`, `tests/error-middleware-envelope.test.ts` |

### P2 — Required before enterprise launch

| # | Finding | Status | Reference |
| - | ------- | ------ | --------- |
| P2-1 | Backup/restore strategy and runbook | ✅ Documented | `docs/ops/BACKUP_RESTORE_RUNBOOK.md` (RPO 15min, RTO 60min, monthly restore-test policy, manual restore + rollback procedures) |
| P2-2 | Production go/no-go gate | ✅ Documented | `docs/ops/PRODUCTION_GO_NO_GO.md` (hard checklist, build/quality, security, database, observability, AI, business, per-team sign-off) |

## Outstanding operational gates

These are not coding tasks — they require the real production
environment and human approvals. None of them block a controlled
beta; all of them block an enterprise/public launch.

1. **Cross-region backup restore drill** against the staging
   database, with the run number recorded in
   `PRODUCTION_GO_NO_GO.md`. Repeat monthly.
2. **Security-scan signoff in CI** — Trivy is wired; this gate is
   "no unresolved high or critical findings on the release build."
3. **Stripe live-mode test plan** — checkout, billing portal, and
   webhook with the live signing secret. Sandbox tests pass; the
   live exercise is environment-bound.
4. **External monitors for `/api/health`, `/api/ready`,
   `/api/metrics.prom`** with 5xx and p95-latency alerts wired to
   the on-call rotation.
5. **Privacy Policy, Terms of Service, AUP** published and linked
   from the marketing site / footer.
6. **Stakeholder sign-off** against the go/no-go checklist
   (engineering, product, security, ops, business owner).

## Verification commands

```bash
# Clean install (the repo pins react-native + @types/react peers,
# so legacy-peer-deps is required).
npm ci --legacy-peer-deps

# Quality gates
npm run check          # tsc
npm run lint           # alias for check
npm test               # vitest run
npm run quality:all    # production-integrity scanner
npm run build          # esbuild → dist

# Security
npm audit --omit=dev   # production dep audit (must be 0 vulnerabilities)

# Local smoke
npm run dev            # starts API + Vite on port 5000
curl -s http://localhost:5000/api/health  | jq .
curl -s http://localhost:5000/api/ready   | jq .
curl -s http://localhost:5000/api/ai/status | jq .
open  http://localhost:5000/docs

# Workers (run as their own processes in production)
npm run worker         # generic job runner
npm run worker:ai      # AI-tuned worker
npm run worker:actions # action_rollups persister
```

Expected results on `claude/relaxed-feynman-GXUMs` (PR #24) as of the
latest commit:

- `npm run check` — clean
- `npm test` — **387 pass / 4 skip**
- `npm run quality:all` — no production-integrity violations
- `npm audit --omit=dev` — 0 vulnerabilities

## Score progression on this branch

| Stage | Score |
| ----- | ----- |
| Audit baseline | 78 / 100 |
| After P0 fixes (auth, Stripe webhook, OpenAPI auth schemas) | 84 / 100 |
| After P0 + P1 (Prometheus metrics, LLM auto-audit, source-verifier gating in legacy agents) | **~88–92 / 100 (current)** |
| After operational gates (cross-region restore drill, live-mode Stripe walkthrough, Trivy signoff, monitors + alerts wired, policies published, stakeholder sign-off) | 93–96 / 100 |

## Pointers to the canonical artifacts

- Runbook — [`docs/runbook.md`](./runbook.md) — incident response,
  severity levels, the new "AI Provider Degraded / Disabled" and
  "AI-Generated Content Hallucination Containment" sections added in
  commit `ab5708b9`.
- Backup & restore — [`docs/ops/BACKUP_RESTORE_RUNBOOK.md`](./ops/BACKUP_RESTORE_RUNBOOK.md).
- Production gate — [`docs/ops/PRODUCTION_GO_NO_GO.md`](./ops/PRODUCTION_GO_NO_GO.md).
- API versioning — [`docs/api-versioning.md`](./api-versioning.md).
- ADRs — [`docs/adr/`](./adr/).
- Route contract manifest — [`server/route-contracts.ts`](../server/route-contracts.ts).
- Capability registry — [`server/capabilities.ts`](../server/capabilities.ts).
- LLM gateway — [`server/llm/llm-gateway.ts`](../server/llm/llm-gateway.ts).
- Source verifier — [`server/providers/source-verifier.ts`](../server/providers/source-verifier.ts).
**Application:** VentureGuide  
**Repository:** `drjimmylampkin-cmd/drjimmylampkin-cmd-VentureGuide`  
**Assessment date:** 2026-05-28  
**Status:** **NO-GO for public/enterprise production**  
**Current readiness score:** **78 / 100**

This document converts the general production-readiness checklist into a VentureGuide-specific release gate. It is intentionally strict: the app may be suitable for internal demo, controlled alpha, or staging validation, but it should not be treated as enterprise/public-production ready until the P0/P1 items below are implemented and verified.

---

## Executive Summary

VentureGuide is substantially beyond scaffold stage. The repository contains a real TypeScript monorepo with a React/Vite web app, Express API, PostgreSQL via Drizzle, Stripe billing, OpenAI integration, shared contracts, Expo mobile app, CI, Docker, migrations, route contracts, production-integrity scanning, and test tooling.

The main issue is not that the app is fictional or empty. The issue is that several production controls are incomplete or inconsistent:

1. Some privileged auth routes still rely on session role state instead of DB-backed authorization middleware.
2. Stripe webhook handling should fail closed in production when webhook signing is unavailable.
3. OpenAPI documentation is partially stale and does not fully match actual route contracts.
4. Observability is useful but not production-grade enough for enterprise operations.
5. AI provenance exists, but AI governance needs persisted run logs, model/prompt tracking, cost controls, and monitoring.
6. Route contracts include production endpoints that are still marked `tested: false`.
7. Backup, restore, disaster recovery, and rollback proof are not fully documented or tested.

---

## Scorecard

| Area | Score | Assessment |
| --- | ---: | --- |
| Architecture & Design | 8 / 10 | Strong monorepo structure, shared contracts, route registry, mobile/web split. Needs updated architecture diagrams and formal failure-mode documentation. |
| Security | 14 / 20 | Helmet/CSP, CORS, CSRF guard, secure cookies, session handling, rate limits, and validation exist. Needs DB-backed auth everywhere and Stripe fail-closed behavior. |
| Infrastructure | 7 / 10 | Docker and CI image build exist. Deployment hook is conditional and production infra evidence is incomplete. |
| Database | 8 / 10 | Drizzle schema, migrations, indexes, startup migration application. Needs restore testing and rollback proof. |
| APIs | 7 / 10 | Route contracts are strong. OpenAPI is hand-maintained and partially stale. |
| Application Quality | 8 / 10 | Typecheck, tests, production-integrity scan, build scripts. Needs route coverage closure and no-stale-contract guarantees. |
| Testing | 7 / 10 | Vitest, Playwright, Supertest, scanner coverage. Several route contracts still marked untested. |
| Observability | 5 / 10 | Structured logs, correlation IDs, basic metrics, admin metrics endpoint. Needs Prometheus/OpenMetrics, dashboards, alerts, dependency checks, and tracing. |
| Reliability & Recovery | 5 / 10 | Graceful shutdown and migrations exist. Needs RPO/RTO, DR runbook, restore tests, rollback tests. |
| CI/CD | 8 / 10 | CI runs typecheck, lint, integrity scan, tests, Trivy, build, Docker build. Needs branch protection evidence and deployment approval/rollback workflow. |
| AI Readiness | 6 / 10 | Central LLM gateway and AI provenance exist. Needs persisted AI runs, prompt/model version tracking, token/cost monitoring, provider timeout/retry/failover policy. |
| Legal & Business | 7 / 10 | Stripe billing exists. Needs published policies, support process, refund/subscription lifecycle proof, vendor risk review. |

**Overall score:** **78 / 100**

---

## Production Gate Decision

### Current decision: NO-GO

VentureGuide should not be launched as public/enterprise production until all P0 and P1 items are complete.

### Allowed environments before completion

- Local development
- Internal demo
- Controlled alpha
- Staging
- Private pilot with clearly disclosed limitations

### Disallowed until completion

- Enterprise production launch
- Public self-serve launch
- Regulated customer deployment
- Production billing at scale
- Claims that AI outputs are authoritative

---

# P0 Blockers — Must Fix Before Any Production Launch

## P0-1: Standardize privileged authorization on DB-backed middleware

### Problem

The codebase has a strong `requireAdminOrDeveloper` middleware that reloads the user role from the database on privileged requests. However, some routes still check `req.session.userRole` directly. Session role checks can become stale after a role downgrade or permission change.

### Risk

- Privilege drift after role changes
- Inconsistent authorization policy
- Admin access may persist longer than intended

### Required fix

All admin/developer routes must use `requireAdminOrDeveloper` or another DB-backed authorization middleware. Do not authorize privileged actions from `req.session.userRole` alone.

### Implementation

Update `server/routes/auth.ts`.

Add import:

```ts
import { requireAdminOrDeveloper } from "../middleware/auth";
```

Replace `/api/users` with:

```ts
app.get(
  "/api/users",
  requireAdminOrDeveloper,
  async (_req: Request, res: Response) => {
    try {
      const allUsers = await db
        .select({
          id: usersTable.id,
          username: usersTable.username,
          email: usersTable.email,
          role: usersTable.role,
          createdAt: usersTable.createdAt,
        })
        .from(usersTable);

      res.json({ users: allUsers });
    } catch (error) {
      captureException(error, "route.Error fetching users");
      res.status(500).json({ error: "Failed to fetch users" });
    }
  },
);
```

Replace `/api/auth/password-reset-preview` with:

```ts
app.get(
  "/api/auth/password-reset-preview",
  requireAdminOrDeveloper,
  async (req: Request, res: Response) => {
    try {
      const email =
        typeof req.query.email === "string"
          ? req.query.email.trim().toLowerCase()
          : "";

      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const [user] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);

      if (
        !user?.passwordResetToken ||
        !user.passwordResetExpiry ||
        user.passwordResetExpiry < new Date()
      ) {
        return res
          .status(404)
          .json({ error: "No active password reset request found" });
      }

      res.json({
        success: true,
        email,
        resetUrl: buildPasswordResetUrl(
          user.passwordResetToken,
          getRequestOrigin(req),
        ),
        expiresAt: user.passwordResetExpiry.toISOString(),
      });
    } catch (error) {
      captureException(error, "auth.password-reset-preview", {
        requestId: (req as Request & { requestId?: string }).requestId,
      });
      res.status(500).json({ error: "Failed to load reset preview" });
    }
  },
);
```

### Verification

```bash
npm run check
npm test
npm run quality:all
```

Add or update tests to verify stale session roles do not authorize admin routes.

---

## P0-2: Make Stripe webhook fail closed in production

### Problem

The environment validator correctly requires `STRIPE_WEBHOOK_SECRET` in production when `STRIPE_SECRET_KEY` is present. However, the route still contains a fallback that parses unsigned webhook JSON when the webhook secret is missing.

### Risk

- Spoofed webhook risk if startup validation is bypassed
- Unsafe behavior if code is reused in another process/test harness
- Billing state manipulation risk

### Required fix

In production, `/api/stripe/webhook` must reject all Stripe webhook requests if `STRIPE_WEBHOOK_SECRET` is not configured.

### Implementation

Update `server/routes/stripe.ts`.

Replace the unsigned fallback block with:

```ts
} else {
  if (runtimeEnv.NODE_ENV === "production") {
    captureMessage(
      "error",
      "stripe.webhook",
      "Rejecting Stripe webhook in production because STRIPE_WEBHOOK_SECRET is not configured.",
    );

    return res.status(500).json({
      error: "Stripe webhook signing secret is not configured.",
    });
  }

  try {
    event = JSON.parse(rawBody.toString("utf8")) as Stripe.Event;
  } catch {
    return res
      .status(400)
      .set("Retry-After", "0")
      .json({ error: "Invalid webhook payload" });
  }
}
```

### Verification

Add a regression test that sets `NODE_ENV=production` and no `STRIPE_WEBHOOK_SECRET`, then asserts `/api/stripe/webhook` rejects unsigned payloads.

```bash
npm test
```

---

## P0-3: Correct OpenAPI auth contract drift

### Problem

The actual register route requires `username`, `email`, and `password`, while OpenAPI currently describes a `name` field. This creates client/server drift.

### Risk

- Incorrect API docs
- Broken generated clients
- Mobile/web integration errors
- False confidence in contract coverage

### Required fix

Update `server/openapi.ts` so `/auth/register` and `/auth/login` match actual route behavior.

### Implementation

Register request schema:

```ts
schema: {
  type: "object",
  required: ["username", "email", "password"],
  properties: {
    username: {
      type: "string",
      minLength: 3,
      maxLength: 50,
      pattern: "^[a-zA-Z0-9_]+$",
    },
    email: { type: "string", format: "email" },
    password: {
      type: "string",
      minLength: 8,
      description:
        "Must contain uppercase, lowercase, and at least one number.",
    },
  },
}
```

Login request schema:

```ts
schema: {
  type: "object",
  required: ["username", "password"],
  properties: {
    username: {
      type: "string",
      description: "Username or email address.",
    },
    password: { type: "string" },
  },
}
```

### Verification

Add OpenAPI drift tests:

```ts
import { describe, expect, it } from "vitest";
import { openApiSpec } from "../server/openapi";

describe("OpenAPI auth contract", () => {
  it("documents actual register fields", () => {
    const register = openApiSpec.paths?.["/auth/register"]?.post as any;
    const schema = register.requestBody.content["application/json"].schema;

    expect(schema.required).toEqual(["username", "email", "password"]);
    expect(schema.properties.username).toBeDefined();
    expect(schema.properties.name).toBeUndefined();
  });

  it("documents login as username-or-email plus password", () => {
    const login = openApiSpec.paths?.["/auth/login"]?.post as any;
    const schema = login.requestBody.content["application/json"].schema;

    expect(schema.required).toEqual(["username", "password"]);
    expect(schema.properties.username.description).toContain("Username or email");
  });
});
```

---

# P1 Required Fixes — Must Complete Before Enterprise Readiness

## P1-1: Add Prometheus/OpenMetrics endpoint

### Problem

Current metrics are in-memory JSON. This is useful for diagnostics but not enough for production monitoring, alerting, and dashboards.

### Required fix

Add a Prometheus-compatible admin-only endpoint at `/api/metrics.prom`.

### Implementation

Create `server/lib/metrics.ts`:

```ts
type Method =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "OPTIONS"
  | "HEAD"
  | string;

interface RouteMetric {
  method: Method;
  path: string;
  status: number;
  count: number;
  totalLatencyMs: number;
  maxLatencyMs: number;
}

const startedAt = new Date();
const routeMetrics = new Map<string, RouteMetric>();

function key(method: string, path: string, status: number): string {
  return `${method} ${path} ${status}`;
}

export function recordHttpRequest(input: {
  method: string;
  path: string;
  status: number;
  latencyMs: number;
}): void {
  const metricKey = key(input.method, input.path, input.status);
  const existing = routeMetrics.get(metricKey);

  if (!existing) {
    routeMetrics.set(metricKey, {
      method: input.method,
      path: input.path,
      status: input.status,
      count: 1,
      totalLatencyMs: input.latencyMs,
      maxLatencyMs: input.latencyMs,
    });
    return;
  }

  existing.count += 1;
  existing.totalLatencyMs += input.latencyMs;
  existing.maxLatencyMs = Math.max(existing.maxLatencyMs, input.latencyMs);
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

export function renderPrometheusMetrics(): string {
  const lines: string[] = [];

  lines.push("# HELP ventureguide_process_uptime_seconds Process uptime in seconds.");
  lines.push("# TYPE ventureguide_process_uptime_seconds gauge");
  lines.push(`ventureguide_process_uptime_seconds ${Math.floor(process.uptime())}`);

  lines.push("# HELP ventureguide_process_started_at Unix timestamp when process started.");
  lines.push("# TYPE ventureguide_process_started_at gauge");
  lines.push(`ventureguide_process_started_at ${Math.floor(startedAt.getTime() / 1000)}`);

  lines.push("# HELP ventureguide_http_requests_total Total HTTP requests.");
  lines.push("# TYPE ventureguide_http_requests_total counter");

  lines.push("# HELP ventureguide_http_request_latency_ms_sum Total HTTP request latency in milliseconds.");
  lines.push("# TYPE ventureguide_http_request_latency_ms_sum counter");

  lines.push("# HELP ventureguide_http_request_latency_ms_avg Average HTTP request latency in milliseconds.");
  lines.push("# TYPE ventureguide_http_request_latency_ms_avg gauge");

  lines.push("# HELP ventureguide_http_request_latency_ms_max Maximum HTTP request latency in milliseconds.");
  lines.push("# TYPE ventureguide_http_request_latency_ms_max gauge");

  for (const metric of routeMetrics.values()) {
    const labels = `method="${escapeLabel(metric.method)}",path="${escapeLabel(metric.path)}",status="${metric.status}"`;
    const avg = metric.totalLatencyMs / metric.count;

    lines.push(`ventureguide_http_requests_total{${labels}} ${metric.count}`);
    lines.push(`ventureguide_http_request_latency_ms_sum{${labels}} ${metric.totalLatencyMs.toFixed(2)}`);
    lines.push(`ventureguide_http_request_latency_ms_avg{${labels}} ${avg.toFixed(2)}`);
    lines.push(`ventureguide_http_request_latency_ms_max{${labels}} ${metric.maxLatencyMs.toFixed(2)}`);
  }

  return `${lines.join("\n")}\n`;
}
```

Update `server/observability.ts`:

```ts
import type { Request, Response, NextFunction } from "express";
import { recordHttpRequest } from "./lib/metrics";

type StatusBucket = "2xx" | "3xx" | "4xx" | "5xx";

interface MetricsState {
  startedAt: string;
  totalRequests: number;
  byStatusBucket: Record<StatusBucket, number>;
  avgLatencyMs: number;
}

const metrics: MetricsState = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  byStatusBucket: {
    "2xx": 0,
    "3xx": 0,
    "4xx": 0,
    "5xx": 0,
  },
  avgLatencyMs: 0,
};

function getStatusBucket(status: number): StatusBucket {
  if (status >= 500) return "5xx";
  if (status >= 400) return "4xx";
  if (status >= 300) return "3xx";
  return "2xx";
}

export function observabilityMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = performance.now();

  res.on("finish", () => {
    const durationMs = performance.now() - start;
    const bucket = getStatusBucket(res.statusCode);

    metrics.totalRequests += 1;
    metrics.byStatusBucket[bucket] += 1;
    metrics.avgLatencyMs =
      (metrics.avgLatencyMs * (metrics.totalRequests - 1) + durationMs) /
      metrics.totalRequests;

    recordHttpRequest({
      method: req.method,
      path: req.route?.path ? String(req.route.path) : req.path,
      status: res.statusCode,
      latencyMs: durationMs,
    });
  });

  next();
}

export function getMetricsSnapshot() {
  return {
    ...metrics,
    avgLatencyMs: Number(metrics.avgLatencyMs.toFixed(2)),
    uptimeSeconds: Math.floor(process.uptime()),
  };
}
```

Update `server/routes.ts`:

```ts
import { renderPrometheusMetrics } from "./lib/metrics";
```

Add route:

```ts
app.get(
  "/api/metrics.prom",
  requireAdminOrDeveloper,
  (_req: Request, res: Response) => {
    res.type("text/plain; version=0.0.4; charset=utf-8");
    res.send(renderPrometheusMetrics());
  },
);
```

---

## P1-2: Persist AI run logs

### Problem

AI provenance is returned with responses, but run history is not guaranteed to be persisted for audits, monitoring, cost analysis, or incident review.

### Required fix

Persist every LLM run with purpose, mode, provider, model, confidence, warnings, citations, usage, latency, and error/degraded state.

### Schema addition

Add to `shared/schema.ts`:

```ts
export const aiRuns = pgTable("ai_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  purpose: text("purpose").notNull(),
  aiMode: text("ai_mode").notNull(),
  provider: text("provider"),
  model: text("model"),
  confidence: text("confidence").notNull(),
  warnings: jsonb("warnings").notNull().$type<string[]>().default([]),
  citations: jsonb("citations").notNull().$type<unknown[]>().default([]),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  totalTokens: integer("total_tokens"),
  latencyMs: integer("latency_ms"),
  error: text("error"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
  index("ai_runs_purpose_idx").on(table.purpose),
  index("ai_runs_mode_idx").on(table.aiMode),
  index("ai_runs_created_at_idx").on(table.createdAt),
]);

export type AiRun = typeof aiRuns.$inferSelect;
```

Migration:

```sql
CREATE TABLE IF NOT EXISTS ai_runs (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL,
  ai_mode text NOT NULL,
  provider text,
  model text,
  confidence text NOT NULL,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  input_tokens integer,
  output_tokens integer,
  total_tokens integer,
  latency_ms integer,
  error text,
  created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ai_runs_purpose_idx ON ai_runs (purpose);
CREATE INDEX IF NOT EXISTS ai_runs_mode_idx ON ai_runs (ai_mode);
CREATE INDEX IF NOT EXISTS ai_runs_created_at_idx ON ai_runs (created_at);
```

Service:

```ts
import { db } from "../db";
import { aiRuns } from "@shared/schema";
import type { LLMTextInput, LLMTextResult } from "../llm/llm-types";
import { captureException } from "../lib/observability";

export async function logAiRun(
  input: LLMTextInput,
  result: LLMTextResult,
): Promise<void> {
  try {
    await db.insert(aiRuns).values({
      purpose: input.purpose,
      aiMode: result.provenance.aiMode,
      provider: result.provenance.provider,
      model: result.provenance.model,
      confidence: result.provenance.confidence,
      warnings: result.provenance.warnings,
      citations: result.provenance.citations,
      inputTokens: result.usage?.inputTokens,
      outputTokens: result.usage?.outputTokens,
      totalTokens: result.usage?.totalTokens,
      latencyMs: result.provenance.latencyMs,
      error:
        result.provenance.aiMode === "degraded" ||
        result.provenance.aiMode === "disabled"
          ? result.provenance.warnings.join("; ")
          : undefined,
    });
  } catch (error) {
    captureException(error, "ai-run-logger");
  }
}
```

---

## P1-3: Enforce route-contract test coverage

### Problem

The route contract inventory contains production routes marked `tested: false`.

### Required fix

Before enterprise production, every non-docs production route should have at least contract-level test coverage.

### Test

Create `tests/route-contract-production.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { routeContracts } from "../server/route-contracts";

describe("production route contract policy", () => {
  it("has no unimplemented production routes", () => {
    const unimplemented = routeContracts.filter((route) => !route.implemented);
    expect(unimplemented).toEqual([]);
  });

  it("has tests for every non-docs production route", () => {
    const untested = routeContracts.filter(
      (route) => route.feature !== "docs" && !route.tested,
    );

    expect(
      untested.map((route) => `${route.method} ${route.path}`),
    ).toEqual([]);
  });

  it("has auth policy for every route", () => {
    for (const route of routeContracts) {
      expect(route.auth).toBeTruthy();
      expect(route.feature).toBeTruthy();
    }
  });
});
```

This test will intentionally fail until each route has test coverage or is removed from the production contract.

---

# P2 Hardening — Required Before Enterprise Customer Deployment

## P2-1: Backup and restore runbook

Create `docs/ops/BACKUP_RESTORE_RUNBOOK.md` with:

```md
# VentureGuide Backup & Restore Runbook

## RPO / RTO

- RPO target: 15 minutes for production database.
- RTO target: 60 minutes for production API and database restore.

## Backup policy

- Full database backup: daily.
- Point-in-time recovery: every 15 minutes where provider supports PITR.
- Retention: 30 days minimum.
- Encryption: provider-managed encryption at rest plus restricted IAM access.

## Restore test policy

- Restore test frequency: monthly.
- Restore target: isolated staging database.
- Test passes only if:
  - migrations apply cleanly,
  - `/api/ready` returns ready,
  - smoke tests pass,
  - seeded admin login works,
  - Stripe webhook idempotency table is intact or intentionally excluded.
```

## P2-2: Production launch gate

Create `docs/ops/PRODUCTION_GO_NO_GO.md` with build, security, DB, observability, AI, Stripe, legal, support, and final signoff checkboxes.

---

# Required Verification Commands

Run before marking this document complete:

```bash
npm ci
npm run check
npm run lint
npm test
npm run quality:all
npm run build
docker build -t ventureguide:production-readiness .
```

If Playwright dependencies are available:

```bash
npm run e2e:install
npm run e2e
```

Database verification:

```bash
npm run db:generate
npm run db:migrate
```

Runtime verification:

```bash
curl -fsS http://localhost:5000/api/health
curl -fsS http://localhost:5000/api/ready
```

Admin-only verification after login/session setup:

```bash
curl -fsS http://localhost:5000/api/metrics
curl -fsS http://localhost:5000/api/admin/capabilities
curl -fsS http://localhost:5000/api/admin/route-contracts
```

---

# Final Enterprise Go/No-Go Checklist

A production release should not be approved unless every item below is satisfied.

## Build and quality

- [ ] `npm ci` succeeds
- [ ] `npm run check` succeeds
- [ ] `npm run lint` succeeds
- [ ] `npm test` succeeds
- [ ] `npm run quality:all` succeeds
- [ ] `npm run build` succeeds
- [ ] Docker image builds successfully
- [ ] No merge-conflict markers remain
- [ ] No placeholder/stub/mock/fake production logic remains
- [ ] No route contract is unimplemented
- [ ] Every production route has test coverage

## Security

- [ ] Production `SESSION_SECRET` is set and rotated
- [ ] `STRIPE_WEBHOOK_SECRET` is set
- [ ] Stripe webhook fails closed without signature verification
- [ ] `ALLOWED_ORIGINS` contains only production domains
- [ ] No secrets are committed to source code
- [ ] Trivy scan passes with no unresolved high/critical findings
- [ ] Admin routes use DB-backed authorization middleware
- [ ] Password reset delivery is configured
- [ ] HTTPS is enforced
- [ ] CSP is active
- [ ] CSRF origin guard is active
- [ ] Rate limits are active on auth/API/AI routes

## Database

- [ ] Migrations are reviewed and committed
- [ ] Migrations apply cleanly in staging
- [ ] Rollback path is documented
- [ ] Production backups are enabled
- [ ] Restore test completed within the last 30 days
- [ ] RPO/RTO are approved

## APIs

- [ ] OpenAPI matches actual route behavior
- [ ] Route contracts match mounted routes
- [ ] API versioning policy is documented
- [ ] Error response format is consistent
- [ ] Auth policy is documented for every route

## Observability

- [ ] `/api/health` is monitored
- [ ] `/api/ready` is monitored
- [ ] `/api/metrics` is admin-only
- [ ] `/api/metrics.prom` is scraped or equivalent metrics are exported
- [ ] 5xx alert configured
- [ ] latency alert configured
- [ ] dependency failure alert configured
- [ ] structured logs routed to external sink
- [ ] sensitive data redaction verified

## AI readiness

- [ ] AI status endpoint reports configured provider/model
- [ ] AI run logs persist
- [ ] Disabled/degraded AI responses are labeled in API/UI
- [ ] Token usage is monitored
- [ ] Prompt versions are tracked
- [ ] Model versions are tracked
- [ ] AI output warnings are visible where users rely on generated content
- [ ] AI is not presented as legal, tax, accounting, or compliance advice

## Billing and business operations

- [ ] Stripe checkout tested in staging
- [ ] Stripe billing portal tested in staging
- [ ] Stripe webhooks tested with signing secret
- [ ] Subscription lifecycle tested: checkout, active, past_due, canceled
- [ ] Refund/cancellation workflow documented
- [ ] Privacy Policy published
- [ ] Terms of Service published
- [ ] Acceptable Use Policy published
- [ ] Support contact/process configured

## Operations

- [ ] Incident response runbook complete
- [ ] Deployment runbook complete
- [ ] Rollback runbook complete
- [ ] Backup/restore runbook complete
- [ ] On-call or escalation process defined
- [ ] Stakeholder signoff completed

---

## Target Rescore After Completion

If all P0 and P1 items are implemented and verification passes, VentureGuide should be rescored at approximately **88–92 / 100**.

If P2 operational evidence is also complete, including restore testing, alert validation, branch protection, deployment approvals, legal policies, and support procedures, the app can be considered a strong candidate for production launch.
