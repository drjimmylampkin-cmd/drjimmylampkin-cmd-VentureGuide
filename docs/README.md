# VentureGuide documentation

This directory separates current operating guidance from historical implementation records. When two documents disagree, use the highest-priority source below and verify the release candidate against the exact Git commit being deployed.

## Authoritative status and architecture

| Document | Purpose |
| --- | --- |
| [Project audit](./PROJECT_AUDIT.md) | Current evidence-based findings, limitations, and remediation priorities |
| [Production readiness](./PRODUCTION_READINESS.md) | Current release decision and the evidence required to change it |
| [Architecture](./ARCHITECTURE.md) | Runtime components, trust boundaries, data ownership, and failure modes |
| [Security architecture](./SECURITY_ARCHITECTURE.md) | Authentication, authorization, token, MFA, and platform security controls |
| [Production configuration](./PRODUCTION_CONFIGURATION.md) | Required secrets, variables, and production invariants |

## Release and operations

| Document | Purpose |
| --- | --- |
| [Release and operations runbook](./RELEASE_AND_OPERATIONS_RUNBOOK.md) | Build, migration, deployment, verification, and rollback sequence |
| [Production go/no-go](./ops/PRODUCTION_GO_NO_GO.md) | Sign-off checklist for one exact release SHA |
| [Migration history repair](./ops/MIGRATION_HISTORY_REPAIR.md) | Guarded repair for the missing `0009_stripe_events` migration-history record |
| [Backup and restore](./ops/BACKUP_RESTORE_RUNBOOK.md) | Backup validation, restore drill, and evidence retention |
| [Monitoring and alerts](./ops/MONITORING_ALERTS.md) | Required monitors, alerts, owners, and evidence |
| [SLOs and incident response](./SLOS_AND_INCIDENT_RESPONSE.md) | Service objectives and incident procedure |
| [Data retention and privacy](./DATA_RETENTION_AND_PRIVACY.md) | Data lifecycle and privacy operations |

## Controlled capabilities

| Document | Purpose |
| --- | --- |
| [Feature activation policy](./FEATURE_ACTIVATION_POLICY.md) | Approval and evidence needed to enable controlled features |
| [ML model governance](./ML_MODEL_GOVERNANCE.md) | Advisory-model artifacts, evaluation, promotion, audit, and rollback |
| [AI production checklist](./ops/AI_PRODUCTION_CHECKLIST.md) | AI-specific preflight and operational checks |
| [API versioning](./api-versioning.md) | API compatibility policy |

## Historical records

The following files record prior implementation work. They are useful for provenance but are not release evidence:

- [Phase 2 implementation matrix](./PHASE2_IMPLEMENTATION_MATRIX.md)
- [Phase 2 reviewer checklist](./PHASE2_REVIEW_CHECKLIST.md)
- [Phase 2 pull-request summary](./PR_PHASE2_SUMMARY.md)
- architecture decision records under [`adr/`](./adr/)

Never infer a current test count, score, release state, or production deployment from a historical document. Current claims require artifacts for the exact candidate SHA.


## Stripe payments

- [Stripe payments runbook](./ops/STRIPE_PAYMENTS_RUNBOOK.md)
