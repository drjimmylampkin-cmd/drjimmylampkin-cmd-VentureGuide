# Monitoring and alerts

Monitoring is a release dependency. Endpoint existence is not proof that a monitor, notification path, retention policy, or on-call response works.

## Required monitors

| Component | Signal | Suggested interval | Page when |
| --- | --- | --- | --- |
| Web liveness | `/api/health` | 1 minute | repeated non-2xx or timeout |
| Web readiness | `/api/ready` | 1 minute | any sustained 503 |
| Release identity | `releaseSha` / release header | deployment + 1 minute | differs from approved SHA |
| API | request rate, 5xx, p95/p99 latency | continuous | SLO burn threshold |
| PostgreSQL | connectivity, saturation, locks, replication/backup | continuous | unavailable or threshold breach |
| Redis | TLS connectivity, latency, errors | continuous | unavailable/degraded |
| Workers | internal `/ready`, heartbeat age, restarts | 1 minute | stale/unready |
| Durable queue | queued age, lease expiry, retries, dead letters | 1 minute | backlog/age threshold |
| Outbox | queued age, failures, dead letters | 1 minute | delivery threshold |
| Stripe | webhook failures and billing errors | 1–5 minutes | signature/delivery failures |
| AI | provider availability, errors, latency, spend | 1–5 minutes | budget/error threshold |
| ML | readiness, audit failures, drift, artifact identity | 1–5 minutes | unready or artifact mismatch |
| Backups | completion and age | daily | failure or stale backup |
| Restore drills | last successful drill | daily | policy overdue |

`/api/metrics.prom` is protected by operations access. Configure the scraper with an approved internal identity; do not expose it publicly.

## Required alert routing

For each alert record:

- query/condition and threshold;
- severity and owning team;
- primary and backup notification channel;
- linked runbook;
- expected acknowledgement time;
- last test time and result.

## Security-specific alerts

- repeated authentication lockouts or Redis protection failures;
- privileged login/MFA anomalies;
- recovery-token reuse or unusual reset volume;
- secret/credential rotation failure;
- deployment SHA or image digest mismatch;
- cross-tenant access denial spikes;
- unexpected feature-flag activation.

Treat use of a revoked Redis credential as a security incident. Rotate again, review access logs, revoke affected sessions if warranted, and preserve evidence.

## Release evidence

Before GO, attach:

- dashboard and alert-rule links;
- a screenshot/export of healthy candidate services;
- one successful test page for the release channel;
- backup freshness and last restore-drill evidence;
- the named on-call owner and escalation contact.

