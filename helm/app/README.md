# VentureGuide Helm Chart

Deploys the VentureGuide backend to Kubernetes.

## Prerequisites

- Kubernetes 1.25+
- Helm 3.10+
- A PostgreSQL database reachable from the cluster
- (Optional) [External Secrets Operator](https://external-secrets.io) for automatic secret rotation

## Required Secrets

The chart expects a Kubernetes Secret named `ventureguide-secrets` (configurable via `secretName`) to exist in the target namespace **before** installation. If you enable `externalSecret.enabled: true`, this secret will be created and managed automatically by the External Secrets Operator.

### Required keys

| Key | Description |
|-----|-------------|
| `SESSION_SECRET` | Random 32-byte hex string used to sign Express session cookies |
| `DATABASE_URL` | PostgreSQL connection URL, e.g. `postgres://user:pass@host:5432/dbname` |
| `STRIPE_SECRET_KEY` | Stripe secret API key (starts with `sk_live_` in production) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (starts with `whsec_`) |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (starts with `pk_live_` in production) |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | OpenAI API key |

### Optional keys

| Key | Description | Default |
|-----|-------------|---------|
| `SMTP_HOST` | SMTP server hostname | *(emails disabled if not set)* |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP authentication username | |
| `SMTP_PASS` | SMTP authentication password | |
| `EMAIL_FROM` | Sender address shown in emails | `noreply@ventureguide.app` |
| `APP_URL` | Public base URL (used for email links and Stripe webhooks) | |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | Custom OpenAI base URL (for Azure or proxy) | |

### Creating secrets manually

```bash
kubectl create secret generic ventureguide-secrets \
  --namespace ventureguide \
  --from-literal=SESSION_SECRET=$(openssl rand -hex 32) \
  --from-literal=DATABASE_URL="postgres://user:pass@host:5432/dbname" \
  --from-literal=STRIPE_SECRET_KEY="sk_live_..." \
  --from-literal=STRIPE_WEBHOOK_SECRET="whsec_..." \
  --from-literal=STRIPE_PUBLISHABLE_KEY="pk_live_..." \
  --from-literal=AI_INTEGRATIONS_OPENAI_API_KEY="sk-..."
```

### Using External Secrets Operator (recommended for production)

Store each key in AWS Secrets Manager or GCP Secret Manager under the path prefix set in `externalSecret.secretPath` (default: `ventureguide/production`), then enable:

```yaml
# values.yaml
externalSecret:
  enabled: true
  secretStoreName: my-cluster-secret-store   # name of your ClusterSecretStore
  secretPath: ventureguide/production
  refreshInterval: 1h
```

The chart will create an `ExternalSecret` resource that syncs and rotates the secret automatically.

## Installing

```bash
helm upgrade --install ventureguide ./helm/app \
  --namespace ventureguide \
  --create-namespace \
  -f values.production.yaml
```

## Configuration

| Parameter | Description | Default |
|-----------|-------------|---------|
| `replicaCount` | Number of replicas | `2` |
| `image.repository` | Container image repository | `ventureguide/app` |
| `image.tag` | Image tag (defaults to chart appVersion) | `""` |
| `secretName` | Name of the Kubernetes Secret containing app secrets | `ventureguide-secrets` |
| `externalSecret.enabled` | Enable External Secrets Operator integration | `false` |
| `networkPolicy.enabled` | Enable NetworkPolicy to restrict traffic | `true` |
| `autoscaling.enabled` | Enable Horizontal Pod Autoscaler | `true` |
