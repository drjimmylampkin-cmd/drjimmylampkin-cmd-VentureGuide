# Production configuration

Production values belong in the GitHub `production` Environment and the runtime secret manager. Never commit real values to `.env`, Helm values, workflow files, build logs, or deployment payload responses.

## Required runtime secrets

| Secret | Purpose | Validation |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL application and worker database | PostgreSQL URL, non-loopback |
| `SESSION_SECRET` | Session signing and encryption | At least 48 characters |
| `ALLOWED_ORIGINS` | Exact web origins | Comma-separated HTTPS origins |
| `REDIS_URL` | Cache and distributed rate limiting | `redis://` or `rediss://` |
| `STRIPE_SECRET_KEY` | Stripe server API | Stripe secret-key prefix |
| `STRIPE_PUBLISHABLE_KEY` | Browser Stripe initialization | Stripe publishable-key prefix |
| `STRIPE_WEBHOOK_SECRET` | Webhook signature validation | `whsec_` prefix |
| `STRIPE_PRO_PRICE_ID` | Pro subscription price | `price_` prefix |
| `OPENAI_API_KEY` | Live AI generation | OpenAI secret-key prefix |
| `PASSWORD_RESET_WEBHOOK_URL` | Password-reset delivery | Dedicated HTTPS endpoint |
| `PASSWORD_RESET_BASE_URL` | Reset-link origin | Production HTTPS application URL |
| `EMAIL_DELIVERY_WEBHOOK_URL` | Operational email delivery | Dedicated HTTPS endpoint |
| `OBSERVABILITY_WEBHOOK_URL` | Error and backlog alerts | Dedicated HTTPS endpoint |
| `ML_SERVICE_URL` | Internal or private ML service URL | Reachable from web and AI workers |
| `ML_SERVICE_TOKEN` | ML bearer authentication | At least 32 random characters |

Set the Environment variable `MODEL_VERSION=heuristic-shadow-v1` until the promotion policy authorizes another champion.

## Required deployment secrets

- `DEPLOY_HOST` and `DEPLOY_TOKEN`
- `ROLLBACK_HOST` and `ROLLBACK_TOKEN`
- `PRODUCTION_BASE_URL`
- `PRODUCTION_WORKER_URLS`, a comma-separated list of externally reachable health endpoints
- `PRODUCTION_ML_URL`
- `SMOKE_ADMIN_USERNAME` and `SMOKE_ADMIN_PASSWORD` for a dedicated, audited smoke-test administrator

The smoke account must not be a personal administrator. Restrict it to the minimum permissions required for workflow and job verification, rotate it on a fixed schedule, and alert on interactive use outside deployment windows.

## Runtime secret mapping

Create or update the Kubernetes secret referenced by `helm/app/values.yaml`:

```bash
kubectl -n ventureguide create secret generic ventureguide-secrets \
  --from-literal=DATABASE_URL="$DATABASE_URL" \
  --from-literal=SESSION_SECRET="$SESSION_SECRET" \
  --from-literal=ALLOWED_ORIGINS="$ALLOWED_ORIGINS" \
  --from-literal=REDIS_URL="$REDIS_URL" \
  --from-literal=STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY" \
  --from-literal=STRIPE_PUBLISHABLE_KEY="$STRIPE_PUBLISHABLE_KEY" \
  --from-literal=STRIPE_WEBHOOK_SECRET="$STRIPE_WEBHOOK_SECRET" \
  --from-literal=STRIPE_PRO_PRICE_ID="$STRIPE_PRO_PRICE_ID" \
  --from-literal=OPENAI_API_KEY="$OPENAI_API_KEY" \
  --from-literal=PASSWORD_RESET_WEBHOOK_URL="$PASSWORD_RESET_WEBHOOK_URL" \
  --from-literal=PASSWORD_RESET_BASE_URL="$PASSWORD_RESET_BASE_URL" \
  --from-literal=EMAIL_DELIVERY_WEBHOOK_URL="$EMAIL_DELIVERY_WEBHOOK_URL" \
  --from-literal=OBSERVABILITY_WEBHOOK_URL="$OBSERVABILITY_WEBHOOK_URL" \
  --from-literal=ML_SERVICE_TOKEN="$ML_SERVICE_TOKEN" \
  --dry-run=client -o yaml | kubectl apply -f -
```

Prefer an External Secrets operator or cloud secret-store integration over long-lived manually created Kubernetes secrets.

## Verification sequence

1. Add values to the GitHub `production` Environment.
2. Require an Environment reviewer for deployment.
3. Run `NODE_ENV=production npm run verify:production-gates` with the production environment loaded.
4. Confirm the deployment workflow reports the exact Git SHA from `/api/ready`.
5. Confirm all worker `/ready` endpoints and the ML `/ready` endpoint return HTTP 200.
6. Confirm the async workflow smoke test reaches `completed`.
7. Confirm the release metadata artifact contains the deployed and previous SHAs.
8. Rotate any value exposed during setup and record the rotation in the operations log.

The workflow never prints secret values; it reports only missing names and safe metadata.
