# VentureGuide data retention and privacy controls

Retention periods are defaults subject to contractual, legal, tax, security, and litigation-hold requirements. Production deployments must document the applicable jurisdiction and customer agreement before changing these values.

| Data class | Default retention | Disposal |
| --- | --- | --- |
| Active user and organization records | account lifetime | delete or anonymize after verified closure workflow |
| Authentication events | 365 days | scheduled deletion unless under investigation |
| Session rows | until expiry or revocation | automatic session-store pruning |
| Security tokens | 30 days after terminal state | delete hashed token rows |
| Durable completed jobs | 90 days | administrative retention job |
| Failed/dead-letter jobs | 180 days after resolution | review, then retention job |
| Outbox delivered events | 90 days | retention job |
| Outbox failed events | until resolved plus 180 days | review, then retention job |
| Workflow checkpoints | same as parent job | cascade or coordinated deletion |
| ML predictions | 365 days | delete or anonymize subject and organization IDs |
| ML governed feature records | 365 days | cascade with prediction deletion |
| ML feedback and evaluations | model lifecycle plus 2 years | governed model-retirement process |
| Billing and transaction records | applicable tax/accounting period | provider and database retention policy |
| Application logs | 30–90 days | logging-platform lifecycle policy |
| Security investigation evidence | case-specific | incident owner and legal approval |

## Required controls

- Minimize collection to fields required for the stated product purpose.
- Do not log passwords, MFA secrets, recovery codes, raw reset or verification tokens, Stripe payment details, or sensitive demographic values.
- Store security tokens only as one-way hashes with a separate server-side pepper.
- Encrypt TOTP secrets using a key distinct from the session secret.
- Scope user data by verified personal or organization workspace.
- Record administrative deletion, export, membership, and role changes.
- Apply legal holds before scheduled deletion where required.
- Verify backup expiration as well as primary-database deletion.

## User deletion workflow

1. Reauthenticate the user.
2. Identify personal and organization-owned records.
3. Block deletion that would orphan the final organization owner; require ownership transfer.
4. Cancel queued personal work and request cancellation of running jobs.
5. Revoke sessions, security-token families, and MFA factors.
6. Delete or anonymize records according to legal and contractual obligations.
7. Queue deletion with downstream processors and providers.
8. Record completion without preserving deleted personal content.

## Data export

Exports require reauthentication and verified email. Organization exports require owner or administrator membership. Every export must be time-limited, encrypted in transit, audited, and removed from temporary storage after delivery.

## Retention execution

The administrative endpoint `POST /api/admin/operations/retention/prune` removes terminal jobs, delivered/cancelled outbox records, and expired authentication events within bounded operator-selected retention periods. Production should invoke retention through a scheduled authenticated operations process and alert on failures.
