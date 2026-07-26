# VentureGuide incident quick reference

The canonical service objectives and incident procedure are in [SLOs and incident response](./SLOS_AND_INCIDENT_RESPONSE.md). Release, migration, rollback, and recovery procedures are in:

- [Release and operations runbook](./RELEASE_AND_OPERATIONS_RUNBOOK.md)
- [Backup and restore](./ops/BACKUP_RESTORE_RUNBOOK.md)
- [Migration history repair](./ops/MIGRATION_HISTORY_REPAIR.md)
- [Monitoring and alerts](./ops/MONITORING_ALERTS.md)

This page is intentionally short so incident guidance does not diverge across duplicate runbooks.

## First five minutes

1. Declare severity and assign an incident lead.
2. Record the deployed `releaseSha`, image digests, and the last known-good release.
3. Check web health/readiness, PostgreSQL, Redis, all worker readiness endpoints, outbox backlog, and ML mode.
4. Disable newly activated controlled features if they are implicated.
5. Preserve logs and metrics before restarting or rolling back.
6. Communicate the next update time.

## Important cautions

- `/api/health` is liveness; it can be healthy while a worker or external provider is degraded.
- `/api/ready` is the traffic gate and production requires PostgreSQL plus Redis.
- `/api/metrics` is a protected JSON snapshot; `/api/metrics.prom` is the protected Prometheus endpoint.
- Sessions are stored in PostgreSQL. Redis supports distributed authentication protection and caching.
- Do not run `FLUSHDB` as a routine Redis mitigation.
- Do not manually insert migration journal rows; use the guarded repair command.
- Do not reverse forward-only migrations manually. Roll back application digests or follow the approved database-restore procedure.
- Do not paste credentials, tokens, connection URLs, or unredacted logs into tickets or chat.

