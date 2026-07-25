# Production configuration

Production values belong in the protected GitHub `production` Environment and a cloud secret manager. Never commit real values to `.env`, Helm values, workflow files, logs, images, migration artifacts, or deployment responses.

## Core runtime values

| Value | Purpose | Requirement |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL application, worker, outbox, and ML audit database | private non-loopback PostgreSQL URL |
| `SESSION_SECRET` | session signing | at least 48 independent random characters |
| `AUTH_TOKEN_PEPPER` | one-way reset/verification/challenge token hashing | at least 32 independent random characters |
| `MFA_ENCRYPTION_KEY` | TOTP secret encryption | at least 32 independent random characters |
| `MFA_ENFORCE_PRIVILEGED` | privileged MFA policy | `true` |
| `ALLOWED_ORIGINS` | exact browser origins | comma-separated HTTPS origins |
| `REDIS_URL` | distributed auth controls, cache, and coordination | private `redis://` or `rediss://` URL |
| `LOG_FORMAT` | structured logs | `json` |
| `RELEASE_SHA` | release identity | exact Git commit SHA |
| `RUN_MIGRATIONS_IN_APP` | application migration ownership | absent or `false` |

`DEFAULT_USERS_PASSWORD` must be absent in production. Use `npm run bootstrap:admin` once.

## Stripe and AI

| Secret | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe server API |
| `STRIPE_PUBLISHABLE_KEY` | browser Stripe initialization |
| `STRIPE_WEBHOOK_SECRET` | webhook signature verification |
| `STRIPE_PRO_PRICE_ID` | approved subscription price |
| `OPENAI_API_KEY` | approved AI generation |

Stripe keys and price IDs must belong to the same production account. The webhook secret must match the production endpoint.

## Delivery and observability

Use separately scoped HTTPS endpoints:

- `PASSWORD_RESET_WEBHOOK_URL`
- `EMAIL_DELIVERY_WEBHOOK_URL`
- `OBSERVABILITY_WEBHOOK_URL`
- `PASSWORD_RESET_BASE_URL`

Password reset and verification events are stored in the transactional outbox. The outbox worker requires only the database and delivery credentials it uses.

## ML service

| Value | Purpose |
| --- | --- |
| `ML_SERVICE_URL` | private ML service address |
| `ML_SERVICE_TOKEN` | service bearer authentication |
| `MODEL_VERSION` | expected runtime version |
| `MODEL_ARTIFACT_PATH` | mounted champion artifact path |
| `MODEL_ARTIFACT_SHA256` | exact champion artifact digest |
| `MODEL_ARTIFACT_SIGNING_KEY` | artifact signature verification |
| `CHALLENGER_ARTIFACT_PATH` | optional mounted challenger artifact |
| `CHALLENGER_ARTIFACT_SHA256` | optional challenger digest |
| `ML_AUDIT_REQUIRED` | fail prediction when audit persistence fails | `true` in production |

Production ML may be enabled only after the artifact is registered and approved as the PostgreSQL champion. The service remains advisory-only.

## Controlled launch variables

Set all explicitly:

```text
FEATURE_LIVE_FILINGS=false
FEATURE_PRODUCTION_ML=false
FEATURE_AUTONOMOUS_AGENTS=false
FEATURE_COMPLEX_ORGANIZATIONS=false
```

Activation follows `FEATURE_ACTIVATION_POLICY.md` and requires a separate reviewed release.

## Deployment and registry

Required protected values:

- `DEPLOY_HOST`
- `ROLLBACK_HOST`
- `DEPLOY_OIDC_AUDIENCE` when workload identity is supported
- `DEPLOY_TOKEN` only as a separately reviewed fallback
- `ROLLBACK_TOKEN`
- `PRODUCTION_BASE_URL`
- `PRODUCTION_WORKER_URLS`
- `PRODUCTION_ML_URL`
- `SMOKE_ACCOUNT_USERNAME`
- `SMOKE_ACCOUNT_PASSWORD`

GitHub Actions publishes application and ML images to GHCR, resolves immutable digests, creates SBOM/provenance, signs digests with Cosign, and sends only digest-pinned image references to the deployment service.

## Component-specific Kubernetes secrets

The default chart references:

- `ventureguide-web-secrets`
- `ventureguide-durable-worker-secrets`
- `ventureguide-ai-worker-secrets`
- `ventureguide-actions-worker-secrets`
- `ventureguide-outbox-worker-secrets`
- `ventureguide-ml-secrets`
- `ventureguide-migration-secrets`

Do not give every workload every secret.

### Web/API

Minimum typical values:

- database, session, token pepper, MFA key, Redis
- allowed origins
- Stripe, OpenAI, ML service token
- approved feature settings

### Durable worker

- database
- observability endpoint where alerts are enabled
- only provider credentials needed by registered durable handlers

### AI worker

- database, Redis, OpenAI, ML token
- observability endpoint

### Analytics worker

- database only, plus observability if enabled

### Outbox worker

- database
- reset/email delivery endpoints
- observability endpoint

### ML service

- database
- ML service token
- artifact signing key
- no Stripe or general application session secret

### Migration Job

- database only

Prefer External Secrets or an equivalent cloud secret-store controller. Rotate values independently and restart only the affected workload.

## Identity activation

### Initial administrator

```bash
BOOTSTRAP_ADMIN_USERNAME=... \
BOOTSTRAP_ADMIN_EMAIL=... \
BOOTSTRAP_BASE_URL=https://ventureguide.example.com \
npm run bootstrap:admin
```

The bootstrap is advisory-locked, refuses existing privileged users, creates one invitation, and becomes permanently disabled. Accept the invitation and enroll MFA.

### Deployment-smoke account

```bash
SMOKE_ACCOUNT_EMAIL=deployment-smoke@example.com \
npm run provision:deployment-smoke
```

Store its generated password in the protected GitHub Environment. It is machine-only and has read-only release/operations permissions. Rotate it on a fixed schedule and alert on interactive use outside deployment windows.

## Known migration-history preflight

Before the first release containing hash-based migration-history verification,
run the guarded procedure in
[`MIGRATION_HISTORY_REPAIR.md`](./ops/MIGRATION_HISTORY_REPAIR.md). The command
is dry-run-first, supports only the reviewed `0009_stripe_events` orphan, and
attests the existing schema before writing the missing Drizzle bookkeeping row.
Do this while the current release remains live, then run the normal migration
Job and deploy.

## Verification sequence

1. Restore GitHub Actions authorization and run the diagnostic workflow.
2. Populate protected Environment secrets and variables.
3. Run `NODE_ENV=production npm run verify:production-gates` with the production environment loaded.
4. Confirm CodeQL, dependency review, coverage, Trivy, image, and Helm checks pass.
5. Confirm GHCR contains both immutable digests and Cosign signatures.
6. Confirm the migration Job completes and emits its audit artifact.
7. Confirm `/api/ready` reports the exact Git SHA.
8. Confirm every enabled worker reports a fresh heartbeat and `/ready` returns 200.
9. Confirm ML `/ready` reports the expected artifact digest and champion stage when production ML is enabled.
10. Confirm the transactional outbox has no unresolved delivery failures.
11. Confirm the async workflow reaches `completed` with successful checkpoints.
12. Confirm release metadata contains the Git SHA and both image digests.
13. Perform rollback and backup-restoration exercises before public launch.

The production gate prints only missing names and safe metadata; it never prints secret values.
