# Monitoring and Alerts

## Required monitors

| Monitor | URL | Frequency | Alert Channel | Status |
| --- | --- | --- | --- | --- |
| Health | `/api/health` | 1 min | On-call | Pending |
| Readiness | `/api/ready` | 1 min | On-call | Pending |
| Metrics | `/api/metrics.prom` | 1 min | On-call | Pending |

## Required alerts

- [ ] 5xx rate above threshold
- [ ] p95 latency above threshold
- [ ] Database connection failures
- [ ] Redis unavailable
- [ ] Stripe webhook failure
- [ ] AI provider unavailable
- [ ] Disk/memory/CPU saturation
- [ ] Backup failure
- [ ] Restore drill overdue

## Required log sink

- Provider:
- Dashboard URL:
- Retention:
- Owner:
