# Production configuration

Store production values in the protected GitHub `production` Environment and a managed secret store. Never commit real values to `.env`, Helm values, workflow files, logs, images, screenshots, migration artifacts, or deployment responses.

## Core runtime invariants

| Value | Requirement |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Private non-loopback PostgreSQL URL |
| `SESSION_SECRET` | Independent random value, at least 48 characters |
| `AUTH_TOKEN_PEPPER` | Independent random value, at least 32 characters |
| `MFA_ENCRYPTION_KEY` | Independent random value, at least 32 characters |
| `MFA_ENFORCE_PRIVILEGED` | `true` |
| `ALLOWED_ORIGINS` | Comma-separated exact HTTPS origins; never `*` |
| `REDIS_URL` | Private TLS URL using `rediss://` |
| `LOG_FORMAT` | `json` |
| `RELEASE_SHA` | Full or unambiguous Git commit SHA for the deployed release |
| `RUN_MIGRATIONS_IN_APP` | absent or `false` |
| `DATABASE_RUNTIME_ROLE` | absent (see below) |

`AUTH_TOKEN_PEPPER` and `MFA_ENCRYPTION_KEY` are required production controls, not optional enhancements. They must not reuse the session secret or each other.

## Runtime database role

`DATABASE_RUNTIME_ROLE` names a bare PostgreSQL role that request-serving connections assume through the connection startup packet, so the `FORCE ROW LEVEL SECURITY` policies from `0013_tenant_isolation_rls` and `0018_ai_and_telemetry_tables` are evaluated instead of being bypassed by the table owner. `0019_runtime_role_grants` gives `ventureguide_app` the privileges startup and the session store need. Schema migrations and `npm run bootstrap:admin` keep the owner's privileges through a separate pool, so the migration Job is unaffected.

Leave it unset for now. Only request paths that run inside `withTenantTransaction` set `app.current_user_id`, so routes that query outside it (for example `POST /api/business-plans`) are correctly filtered to nothing while the role is active. Enable it only after request tenant context is propagated to every pooled query, and verify a tenant-positive and a cross-tenant-negative request against staging first.

`DEFAULT_USERS_PASSWORD` must be absent. Create the first administrator once through `npm run bootstrap:admin`.

## Redis transport and credential repair

Production Redis carries distributed authentication-abuse state, so plaintext `redis://` is prohibited even on a private network.

Before the next release:

1. rotate the Redis password/token that was previously exposed;
2. store only the replacement credential in the managed secret store;
3. construct `REDIS_URL` with the `rediss://` scheme and URL-encode the username/password components;
4. update web and worker workloads atomically;
5. verify `/api/ready` and authentication lockout behavior;
6. revoke the old credential and confirm it no longer authenticates.

Do not enable mutual TLS unless the Redis provider explicitly requires it and the client trust/certificate configuration is tested. TLS server authentication plus a rotated credential is the current requirement.

## External services

| Value | Requirement |
| --- | --- |
| `STRIPE_SECRET_KEY` | Key for the approved production account |
| `STRIPE_PUBLISHABLE_KEY` | Matching production publishable key |
| `STRIPE_WEBHOOK_SECRET` | Secret for the exact production webhook endpoint |
| `STRIPE_PRO_PRICE_ID` | Approved price in the same Stripe account |
| `OPENAI_API_KEY` | Approved project-scoped key with budget/usage controls |
| `PASSWORD_RESET_WEBHOOK_URL` | Dedicated HTTPS delivery endpoint |
| `PASSWORD_RESET_BASE_URL` | Canonical HTTPS application URL |
| `EMAIL_DELIVERY_WEBHOOK_URL` | Dedicated HTTPS delivery endpoint |
| `OBSERVABILITY_WEBHOOK_URL` | Dedicated HTTPS telemetry/alert endpoint |
| `ML_SERVICE_URL` | Private service URL |
| `ML_SERVICE_TOKEN` | Independent random service token, at least 32 characters |

The three webhook URLs must be independently scoped. The production gate rejects reuse.

Stripe test and live objects are separate. The live secret key, publishable key, Pro price ID, and webhook endpoint must all belong to the same approved live account. Follow [Stripe payments](./ops/STRIPE_PAYMENTS_RUNBOOK.md); the webhook secret must be the signing secret for the exact production endpoint.

## Controlled features

Set every feature flag explicitly. Keep all flags `false` until the evidence in [Feature activation policy](./FEATURE_ACTIVATION_POLICY.md) is approved.

```text
FEATURE_LIVE_FILINGS=false
FEATURE_PRODUCTION_ML=false
FEATURE_AUTONOMOUS_AGENTS=false
FEATURE_COMPLEX_ORGANIZATIONS=false
```

When production ML is enabled, also configure and verify:

- `MODEL_ARTIFACT_PATH`
- `MODEL_ARTIFACT_SHA256`
- `MODEL_ARTIFACT_SIGNING_KEY`
- an approved `MODEL_VERSION`
- a matching human promotion record

## Deployment and smoke values

The protected release environment also needs:

- `DEPLOY_HOST` and an OIDC trust path or narrowly scoped fallback token;
- `ROLLBACK_HOST` and a narrowly scoped rollback credential;
- `PRODUCTION_BASE_URL`;
- `PRODUCTION_WORKER_URLS`;
- `PRODUCTION_ML_URL`;
- `SMOKE_ACCOUNT_USERNAME` and `SMOKE_ACCOUNT_PASSWORD`.

The deployment-smoke identity is for release/health verification only. It must not manage users, roles, billing, or content.

## Migration preflight

The merged code verifies migration history before serving traffic. Run the normal production migration job only after the preflight succeeds:

```bash
NODE_ENV=production npm run db:migrate:production
```

If it reports that `0009_stripe_events` is absent from the migration journal but its schema objects already exist, stop and use [Migration history repair](./ops/MIGRATION_HISTORY_REPAIR.md). Do not insert a journal row manually.

## Validation

Run the repository gate with the exact candidate SHA:

```bash
NODE_ENV=production RELEASE_SHA=<candidate-sha> npm run verify:production-gates
```

Successful validation proves only that the supplied configuration satisfies static invariants. It does not prove secrets are correctly mounted in every workload or that external services are reachable. Retain redacted web, worker, migration, and ML startup/smoke evidence.

