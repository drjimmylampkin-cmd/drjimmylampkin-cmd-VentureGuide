# Production go/no-go

**Default decision: NO-GO.** Mark **GO** only for one exact SHA after every blocking item has linked evidence.

## Release identity and CI

- [ ] Full candidate SHA recorded
- [ ] Every required GitHub check passed on that SHA
- [ ] No required job is absent, skipped, cancelled, or zero-job
- [ ] Application and ML image digests map to that SHA
- [ ] SBOM, provenance, scans, and signatures retained

## Configuration and security

- [ ] `NODE_ENV=production`
- [ ] Independent `SESSION_SECRET`, `AUTH_TOKEN_PEPPER`, and `MFA_ENCRYPTION_KEY`
- [ ] `MFA_ENFORCE_PRIVILEGED=true`
- [ ] Exact HTTPS `ALLOWED_ORIGINS`
- [ ] Redis credential rotated; old credential revoked
- [ ] `REDIS_URL` is private and uses `rediss://`
- [ ] Production configuration gate passed without exposing values
- [ ] Default-user password absent; administrator bootstrap procedure controlled
- [ ] Deployment-smoke account is restricted and rotated
- [ ] Stripe, OpenAI, delivery, observability, ML, deploy, and rollback credentials are scoped

## Database and recovery

- [ ] Fresh backup identifier recorded
- [ ] Restore drill passed in an isolated environment
- [ ] Migration-history preflight passed
- [ ] Guarded `0009_stripe_events` history repair completed if required
- [ ] Production migration job passed and artifact retained
- [ ] Web and workers verify schema and do not mutate it
- [ ] Prior release remains schema-compatible for rollback

## Runtime verification

- [ ] Web `/api/health` and `/api/ready` pass with exact release SHA
- [ ] PostgreSQL and Redis are healthy
- [ ] Durable, AI, actions, and outbox workers are ready with fresh heartbeats
- [ ] Queue backlog, lease recovery, timeout, retry, and dead-letter checks pass
- [ ] Notification outbox delivery and idempotency pass
- [ ] Stripe webhook and billing smoke tests pass in the intended account/mode
- [ ] AI responses expose disabled/degraded/live provenance
- [ ] ML mode and artifact identity match the approved configuration
- [ ] Cross-tenant denial and privileged MFA smoke tests pass
- [ ] Rollback exercise passed

## Monitoring and ownership

- [ ] On-call owner and escalation path confirmed
- [ ] 5xx, latency, database, Redis, worker, outbox, Stripe, AI/ML, saturation, backup, and restore-drill alerts tested
- [ ] Log/metric retention and dashboard URLs recorded
- [ ] Stabilization window and rollback thresholds agreed

## Product and legal

- [ ] Live filings remain off unless provider/legal/operational evidence is approved
- [ ] Compliance/licensing guidance carries official-source verification warnings
- [ ] Business-plan/funding/ML outputs remain advisory and are not marketed as decisions or guarantees
- [ ] Privacy, terms, data retention, and support URLs are live
- [ ] Mobile is assessed separately before store publication

## Approval

| Role | Name | Decision | Evidence/time |
| --- | --- | --- | --- |
| Release owner |  |  |  |
| Operations |  |  |  |
| Security |  |  |  |
| Product |  |  |  |
| Legal/compliance |  |  |  |

Any unchecked blocking item means **NO-GO**.

