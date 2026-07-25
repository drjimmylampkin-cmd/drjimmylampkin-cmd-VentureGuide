# Controlled feature activation policy

High-risk capabilities are disabled by default and require a separate reviewed activation change.

## Controlled features

| Flag | Capability | Default |
| --- | --- | --- |
| `FEATURE_LIVE_FILINGS` | external government or provider filing submission | false |
| `FEATURE_PRODUCTION_ML` | approved model artifact used outside shadow fallback | false |
| `FEATURE_AUTONOMOUS_AGENTS` | multi-step autonomous agent execution | false |
| `FEATURE_COMPLEX_ORGANIZATIONS` | advanced organization workspaces and entitlement behavior | false |

## Activation evidence

Every activation requires:

- named product and technical owners;
- staging results on the exact release candidate;
- security and privacy review;
- operational dashboards and alerts;
- provider idempotency and replay evidence;
- rollback procedure;
- user-facing disclosures and support material;
- a defined observation period;
- a separate pull request containing only the activation and necessary configuration.

## Feature-specific requirements

### Live filings

- verified email and recent reauthentication;
- provider contract and legal review;
- exact request/response audit;
- idempotency key confirmed at the provider boundary;
- duplicate-submission test;
- manual exception queue;
- receipt and confirmation reconciliation.

### Production ML

- signed artifact and digest;
- database champion promotion decision;
- shadow observation period;
- offline/online parity;
- evaluation and fairness thresholds;
- advisory-only UI and API language;
- immediate rollback champion.

### Autonomous agents

- bounded tool allowlist;
- explicit user-approved objective;
- maximum steps, cost, and duration;
- human confirmation before external side effects;
- immutable action history;
- kill switch and cancellation test.

### Complex organizations

- cross-tenant denial tests;
- membership and ownership recovery procedures;
- organization billing and entitlement reconciliation;
- export/deletion behavior;
- final-owner protection;
- support and audit tooling.

## Deactivation

Operators may disable a feature immediately during an incident. Deactivation must not require a code deployment. Running work should receive cancellation requests where safe; irreversible provider actions must be reconciled rather than repeated.
