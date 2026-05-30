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
