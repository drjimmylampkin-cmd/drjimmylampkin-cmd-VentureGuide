# VentureGuide — Incident Response Runbook

This runbook defines standard procedures for detecting, isolating, resolving, and
communicating incidents in the VentureGuide production environment.

---

## 1. Severity Classification

| Level | Description | Response SLA |
|-------|-------------|--------------|
| **P1 — Critical** | Platform down, data loss, active security breach | 15 minutes |
| **P2 — High** | Core feature unavailable, payment failures, auth broken | 1 hour |
| **P3 — Medium** | Degraded performance, AI agent failures, email delivery broken | 4 hours |
| **P4 — Low** | Minor UI bugs, non-critical feature degradation | Next business day |

---

## 2. Standard Response Workflow

```
1. DETECT    — Alert fires or user report received
2. TRIAGE    — Confirm severity, assign incident commander
3. ISOLATE   — Contain damage (disable feature, scale down, isolate pod)
4. DIAGNOSE  — Collect logs, traces, metrics
5. RESOLVE   — Apply fix or rollback
6. VERIFY    — Confirm resolution with health checks
7. POSTMORTEM — Write incident report within 48 hours
```

---

## 3. Alert Triggers and Initial Response

### 3a. Suspicious Login Activity
**Trigger**: >10 failed login attempts from a single IP in 15 minutes.  
**Response**:
1. Check `audit_logs` table: `SELECT * FROM audit_logs WHERE action = 'login_failed' ORDER BY created_at DESC LIMIT 50;`
2. If brute-force confirmed: block IP at WAF/load-balancer level.
3. If account compromise suspected: force logout affected user → `DELETE FROM sessions WHERE sess->>'userId' = '<user_id>';`
4. Rotate `SESSION_SECRET` and `DATABASE_URL` if breach confirmed (see §5).

### 3b. API Abuse / Rate Limit Anomalies
**Trigger**: >100 requests/15 min per IP to AI endpoints (`/api/conversations`, `/api/documents/generate`).  
**Response**:
1. Check access logs and `audit_logs` for the source IP.
2. Tighten `RATE_LIMIT_CONFIG` values in `server/config/constants.ts` and redeploy.
3. If ongoing: add IP to WAF block list.

### 3c. AI Cost Spike
**Trigger**: OpenAI billing dashboard shows >2× normal daily spend.  
**Response**:
1. Immediately set `AI_INTEGRATIONS_OPENAI_API_KEY` to a **new key** with a hard spending limit.
2. Reduce `AI_CONFIG.COMPLIANCE_MAX_TOKENS` and `AI_CONFIG.DOCUMENT_MAX_TOKENS` if necessary.
3. Check `growth_signals` table for unexpected UPSELL loops.
4. Audit conversation history: `SELECT conversation_id, COUNT(*) FROM messages GROUP BY conversation_id ORDER BY COUNT(*) DESC LIMIT 20;`

### 3d. Database Connection Exhaustion
**Trigger**: `DB_CONFIG.POOL_MAX` exceeded; `ECONNREFUSED` errors in logs.  
**Response**:
1. Check active connections: `SELECT count(*) FROM pg_stat_activity WHERE datname = 'ventureguide';`
2. Kill idle connections: `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'idle' AND query_start < NOW() - INTERVAL '5 minutes';`
3. If persistent: scale up the DB instance or reduce `DB_CONFIG.POOL_MAX` and restart the application.

### 3e. Memory / CPU Spike (Kubernetes)
**Trigger**: HPA at max replicas; pod OOMKilled.  
**Response**:
1. Check which pod is at fault: `kubectl top pods -n ventureguide`
2. Check logs: `kubectl logs <pod-name> -n ventureguide --previous`
3. If agent loop: kill the pod: `kubectl delete pod <pod-name> -n ventureguide`
4. Rollback if a recent deployment is suspected: see §4.

### 3f. Stripe Webhook Failures
**Trigger**: Stripe dashboard shows >5% webhook failure rate.  
**Response**:
1. Check `webhook_events` table for duplicates or missing event IDs.
2. Verify `STRIPE_WEBHOOK_SECRET` matches the Stripe dashboard endpoint secret.
3. Check server logs for `stripe-webhook` source errors.
4. Re-send failed events from the Stripe dashboard once the root cause is fixed.

### 3g. Email Delivery Failure
**Trigger**: Users reporting no verification or reset emails.  
**Response**:
1. Check SMTP provider dashboard for bounces or auth failures.
2. Verify `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` secrets are current.
3. The email service has 3 retries with exponential backoff — check if errors persist past that.

---

## 4. Rollback Procedure

### Option A: CI/CD Automatic Rollback
The deploy job in `.github/workflows/ci.yml` automatically re-deploys the previous commit SHA on failure.

### Option B: Manual Rollback (Kubernetes)
```bash
# List recent rollout history
kubectl rollout history deployment/ventureguide -n ventureguide

# Roll back to the previous revision
kubectl rollout undo deployment/ventureguide -n ventureguide

# Roll back to a specific revision
kubectl rollout undo deployment/ventureguide -n ventureguide --to-revision=<N>
```

### Option C: Environment Variable / Feature Flag Override
For AI or payment features, set a feature flag environment variable and restart:
```bash
kubectl set env deployment/ventureguide DISABLE_AI_ENDPOINTS=true -n ventureguide
```

---

## 5. Credential Rotation

When credentials must be rotated (breach, accidental exposure, scheduled rotation):

1. Generate new secret in the secrets manager (AWS SSM / GCP Secret Manager / Vault).
2. The `ExternalSecret` resource (`helm/app/templates/external-secret.yaml`) will sync the new secret into the Kubernetes `ventureguide-secrets` within the configured `refreshInterval` (default: 1 hour).
3. To force an immediate sync: `kubectl annotate externalsecret ventureguide-ext -n ventureguide force-sync=$(date +%s) --overwrite`
4. Rolling restart to pick up new secret: `kubectl rollout restart deployment/ventureguide -n ventureguide`
5. Verify via health check: `curl https://your-domain.com/api/health`

**Secrets to rotate in order of priority:**
- `SESSION_SECRET` — invalidates all active sessions (users must re-login)
- `AI_INTEGRATIONS_OPENAI_API_KEY` — rotate in OpenAI dashboard first
- `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` — rotate in Stripe dashboard first
- `DATABASE_URL` — rotate DB password in the cloud provider console first

---

## 6. Stakeholder Communication Templates

### Initial Notification (P1/P2)
```
Subject: [INCIDENT] VentureGuide Service Disruption — [Date/Time]

We are currently investigating an issue affecting [feature/service].
Impact: [describe user impact]
Status: Investigating
Next update: [time]
```

### Resolution Notification
```
Subject: [RESOLVED] VentureGuide Service Restored — [Date/Time]

The incident affecting [feature/service] has been resolved at [time].
Root cause: [brief description]
Actions taken: [brief description]
Postmortem: Will be published within 48 hours.
```

---

## 7. Key Observability Resources

| Resource | Location |
|----------|----------|
| Structured logs | Centralized log aggregator (Datadog / CloudWatch / Grafana Loki) |
| Error tracking | Application error logs tagged with `source` and `level` |
| Health endpoint | `GET /api/health` |
| Readiness endpoint | `GET /api/ready` |
| Activation metrics | `GET /api/admin/activation/metrics` (admin only) |
| Growth signals | `GET /api/admin/growth/signals` (admin only) |
| Audit logs | `audit_logs` table in PostgreSQL |
| Webhook events | `webhook_events` table in PostgreSQL |

---

## 8. Contact Escalation

| Role | Responsibility |
|------|---------------|
| On-call engineer | First responder — diagnose and contain |
| Platform lead | Escalation for P1/P2 |
| Stripe support | Payment/webhook issues |
| OpenAI support | API quota or reliability issues |
