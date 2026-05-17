# VentureGuide Incident Response Runbook

## Severity Levels

| Level | Definition | Response Time | Examples |
| ----- | ---------- | ------------- | -------- |
| P0 — Critical | Service completely down, data loss risk | 15 min | DB unreachable, auth broken for all users |
| P1 — High | Major feature broken, significant user impact | 1 hour | Stripe webhooks failing, AI chat down |
| P2 — Medium | Feature degraded, workaround exists | 4 hours | Slow queries, intermittent 500s on one endpoint |
| P3 — Low | Minor issue, cosmetic | Next business day | UI glitch, non-critical log noise |

## Incident Response Steps

### 1. Detect & Acknowledge

- Monitor alerts from Prometheus/Grafana dashboards
- Check `/api/health` and `/api/ready` endpoints
- Review application logs for error spikes

### 2. Triage

- Determine severity level
- Identify affected components (API, database, Stripe, AI, mobile)
- Assign an incident lead

### 3. Mitigate

Quick mitigation actions by component:

#### Application Server (Express)

```bash
# Check pod status
kubectl get pods -l app=ventureguide

# View recent logs
kubectl logs -l app=ventureguide --tail=200

# Restart pods (rolling)
kubectl rollout restart deployment/ventureguide

# Scale up if under load
kubectl scale deployment/ventureguide --replicas=4
```

#### Database (PostgreSQL / RDS)

```bash
# Check connection count
psql -c "SELECT count(*) FROM pg_stat_activity;"

# Kill long-running queries (> 5 min)
psql -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'active' AND query_start < now() - interval '5 minutes';"

# Check replication lag (if applicable)
psql -c "SELECT now() - pg_last_xact_replay_timestamp() AS replication_lag;"
```

#### Redis (ElastiCache)

```bash
# Check Redis connectivity
redis-cli -h $REDIS_HOST ping

# Check memory usage
redis-cli -h $REDIS_HOST info memory

# Flush session cache if corrupted (caution: logs out all users)
redis-cli -h $REDIS_HOST FLUSHDB
```

#### Stripe Webhooks

- Check Stripe Dashboard > Developers > Webhooks for failed deliveries
- Verify `STRIPE_WEBHOOK_SECRET` is set correctly in production
- Manually replay failed webhook events from Stripe Dashboard

#### AI/OpenAI

- Check OpenAI status page: https://status.openai.com
- Review cost tracking: check `getCostSummary()` for unexpected spikes
- If rate-limited, the 60s timeout will return 504 — monitor for clusters of 504s

### 4. Communicate

- Post status updates in #incidents channel
- Update status page if user-facing
- Notify affected users if data was impacted

### 5. Resolve & Post-Mortem

- Confirm fix is deployed and metrics have recovered
- Write a post-mortem within 48 hours:
  - Timeline of events
  - Root cause analysis
  - Action items to prevent recurrence
- File follow-up tickets for preventive measures

## Health Check Endpoints

| Endpoint | Purpose | Expected Response |
| -------- | ------- | ----------------- |
| `GET /api/health` | Basic liveness | `{ "status": "ok" }` |
| `GET /api/ready` | Readiness (DB connected) | `{ "status": "ready" }` |
| `GET /api/metrics` | Prometheus metrics | Text format metrics |

## Key Environment Variables

| Variable | Purpose |
| -------- | ------- |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection (sessions, cache) |
| `SESSION_SECRET` | Express session signing key |
| `STRIPE_SECRET_KEY` | Stripe API key |
| `STRIPE_WEBHOOK_SECRET` | Webhook signature verification |
| `OPENAI_API_KEY` | AI features |
| `ALLOWED_ORIGINS` | CORS allowed origins |

## Rollback Procedures

### Application Rollback

```bash
# Roll back to previous deployment
kubectl rollout undo deployment/ventureguide

# Roll back to a specific revision
kubectl rollout undo deployment/ventureguide --to-revision=N

# Verify rollback
kubectl rollout status deployment/ventureguide
```

### Database Rollback

- Migrations are forward-only by default
- For critical issues, restore from RDS automated snapshot
- Snapshot retention is configured in Terraform (7 days)

## Escalation Contacts

| Role | Responsibility |
| ---- | -------------- |
| On-call Engineer | First responder, triage and mitigate |
| Tech Lead | Architecture decisions, complex debugging |
| Infrastructure | AWS/Kubernetes issues, scaling |
| Product | User communication, feature decisions |
