# AI production checklist

AI/ML activation is separate from basic web release readiness.

## Identity, privacy, and limits

- [ ] Project-scoped API key stored in the managed secret store
- [ ] Key rotation and revocation owner recorded
- [ ] Per-user/organization rate and spend limits verified
- [ ] Input/output logging excludes secrets and sensitive personal data
- [ ] Retention, deletion, export, and provider-processing terms approved

## Runtime behavior

- [ ] `/api/ai/status` reports the intended configured mode
- [ ] Disabled/degraded/live responses expose provenance
- [ ] Provider timeout, rate-limit, invalid response, and outage paths tested
- [ ] Disabled/degraded paths do not fabricate generated content
- [ ] User cancellation and retry behavior tested
- [ ] Prompt injection and tool-boundary tests passed
- [ ] External side effects require explicit confirmation and idempotency

## Quality and product claims

- [ ] Prompt and model versions recorded with the release SHA
- [ ] Representative evaluation set and acceptance thresholds approved
- [ ] Legal/financial/compliance disclaimers appear where required
- [ ] Source-backed content exposes source authority and freshness
- [ ] Fallback/heuristic outputs are visibly distinguished from live AI
- [ ] No consequential decision is delegated to AI/ML output

## Monitoring and incident response

- [ ] Error, latency, token, cost, refusal, degraded-mode, and abuse dashboards active
- [ ] Alert delivery tested
- [ ] `/api/admin/ai/runs` audit access verified
- [ ] Key compromise, harmful output, provider outage, and cost-spike runbooks exercised
- [ ] Feature kill switch works without a deployment

## Production ML addendum

- [ ] `FEATURE_PRODUCTION_ML` remains false unless separately approved
- [ ] Artifact digest/signature and offline/online transform parity pass
- [ ] Evaluation/fairness thresholds and shadow observation approved
- [ ] Human champion promotion and rollback champion recorded
- [ ] ML `/ready`, prediction response, and database audit report the same artifact

