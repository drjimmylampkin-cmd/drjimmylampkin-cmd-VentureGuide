# VentureGuide security architecture

## Trust boundaries

1. Browser and mobile clients are untrusted input sources.
2. Express is the authenticated policy enforcement point.
3. PostgreSQL is the durable source of truth for identities, tenancy, jobs, outbox, and ML audit.
4. Redis supplies distributed abuse protection and cache/rate-limit coordination; production authentication fails closed when it is unavailable.
5. Workers own durable leases; web replicas do not recover or execute queued side-effecting work.
6. The ML service is private, bearer-authenticated, advisory-only, and audit-backed.
7. External providers receive idempotency identifiers and are invoked through durable workers or the transactional outbox.
8. GitHub Actions builds immutable images; the deployment system receives signed digests rather than mutable tags.

## Identity controls

- 12-character mixed passwords for new and recovered accounts
- PostgreSQL-backed sessions with secure, HTTP-only cookies
- Redis account/IP lockouts and action-specific throttles
- hashed reset, verification, MFA challenge, and invitation tokens
- token-family revocation and single-use consumption
- session revocation after password reset
- encrypted TOTP factors and single-use recovery codes
- verified email and MFA for privileged roles
- one-time administrator bootstrap
- separate least-privilege deployment-smoke identity

## Authorization controls

- database role revalidation for privileged requests
- personal versus organization workspace resolution
- verified membership before accepting `X-Organization-Id`
- role-based organization writes
- owner-transfer and final-owner protections
- fail-closed feature flags for high-risk capabilities
- administrative repair actions separated from read-only release verification

## Durable execution controls

- PostgreSQL `FOR UPDATE SKIP LOCKED`
- renewable leases and worker heartbeats
- cancellation requests and cooperative abort signals
- exponential retry scheduling with jitter
- per-job and per-microtask idempotency keys
- workflow checkpoints
- dead-letter visibility and controlled replay
- transactional outbox for external delivery

## Data protection

- private production Redis using `rediss://`, rotated credentials, and no assumed mutual TLS unless provider-configured
- no plaintext security tokens in the database
- no raw MFA secrets outside encrypted factor storage
- no sensitive demographic values in ML scoring or governed feature audit
- component-specific Kubernetes secrets
- no automatic service-account token mounting
- read-only container roots with bounded writable `emptyDir` volumes
- non-root users, dropped capabilities, and RuntimeDefault seccomp

## Supply chain

- immutable action SHAs for security workflows
- dependency review and Dependabot
- CodeQL security and quality queries
- Trivy filesystem, secret, misconfiguration, and image scanning
- BuildKit SBOM and provenance
- GHCR digest resolution
- keyless Cosign signing through GitHub OIDC
- exact release SHA and digest verification after deployment

## Residual controls requiring operator activation

- GitHub billing/Actions authorization
- protected branch and Environment reviewers
- cloud workload identity trust
- External Secrets or equivalent secret-store integration
- backup restoration evidence
- external penetration testing
- production SLO monitoring and paging integration
