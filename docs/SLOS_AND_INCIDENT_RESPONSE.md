# VentureGuide service objectives and incident response

## Service-level objectives

Initial objectives are measured monthly. Alerting should use burn-rate windows rather than single transient failures.

| Capability | Indicator | Initial objective |
| --- | --- | --- |
| Public application | successful non-maintenance HTTP requests | 99.9% availability |
| Authentication | successful login p95 latency | under 750 ms |
| Password reset | accepted reset requests delivered or queued | 99.5% within 5 minutes |
| Durable workflows | accepted jobs reaching a terminal state | 99.5% within 15 minutes |
| Queue consumption | oldest eligible queued job | under 5 minutes |
| Worker availability | at least one fresh worker heartbeat per enabled role | 99.9% |
| Document generation | accepted document jobs completing | 99% within 10 minutes |
| Stripe webhooks | verified events processed | 99.9% within 5 minutes |
| ML advisory service | governed prediction requests returning or explicitly falling back | 99.5% within 3 seconds |
| Compliance sources | production source freshness | within the source-specific review interval |

## Required telemetry dimensions

Every request or asynchronous operation should carry:

- request ID
- user ID when authenticated
- organization ID when scoped
- workflow run ID
- durable job ID
- microtask name
- idempotency key
- release SHA
- application image digest
- model version and artifact digest when ML is involved

Do not place plaintext passwords, security tokens, full reset links, raw payment data, or sensitive demographic fields in logs or traces.

## Severity levels

### SEV-1

- confirmed cross-tenant disclosure
- authentication bypass or privileged-account compromise
- unauthorized filing, payment, or destructive action
- widespread outage or unrecoverable data corruption

Response target: acknowledge within 15 minutes and engage executive, security, legal, and technical owners.

### SEV-2

- major user flow unavailable
- durable work not being consumed
- subscription state broadly incorrect
- reset or verification delivery broadly failing
- production ML artifact mismatch or audit persistence unavailable

Response target: acknowledge within 30 minutes.

### SEV-3

- degraded noncritical integration
- isolated job failures
- delayed analytics or nonessential notifications

Response target: acknowledge during the current operating day.

## Incident lifecycle

1. **Detect:** alert, customer report, security report, or release verification failure.
2. **Classify:** name an incident commander and assign severity.
3. **Contain:** disable affected feature flags, revoke credentials, pause workers, or block an endpoint as appropriate.
4. **Preserve:** retain logs, traces, database snapshots, release metadata, provider event IDs, and audit rows.
5. **Recover:** roll back or roll forward using the documented release process.
6. **Verify:** run production smoke, async workflow, tenant isolation, and security checks.
7. **Communicate:** provide dated factual updates without speculation.
8. **Review:** complete a blameless post-incident review with corrective owners and dates.

## Security-specific containment

For suspected credential compromise:

- for Redis, rotate the credential, update all workloads atomically, revoke the old credential, verify TLS `rediss://` connectivity and auth protection, and review access logs;
- rotate the affected secret and dependent credentials;
- revoke user sessions and active security-token families;
- disable bootstrap and deployment-smoke credentials if implicated;
- review auth events, role changes, outbox events, jobs, and organization memberships;
- preserve source IP and device hashes without exposing raw values;
- notify legal/privacy owners when regulated or personal data may be affected.

For suspected cross-tenant access:

- disable organization features;
- snapshot relevant tables and logs;
- identify every affected organization and record;
- add a regression test before re-enabling the feature;
- consider PostgreSQL row-level security for the affected table family.

## Alert examples

- no fresh durable-worker heartbeat for 90 seconds while eligible jobs exist
- oldest eligible queued job exceeds five minutes
- outbox failed count increases for three consecutive intervals
- login failure rate or lockout rate exceeds baseline
- password-reset delivery falls below objective
- Stripe webhook processing lag exceeds five minutes
- ML readiness artifact digest differs from prediction digest
- ML audit persistence errors are nonzero
- compliance source freshness exceeds policy
- release SHA differs between readiness, pod annotation, and deployment metadata
