# Production hardening phase 2

> **Historical record:** This is a historical pull-request summary retained for provenance. It is not evidence that the current branch or production release passed verification.

This branch implements the production-hardening recommendations as complete repository controls rather than placeholders. It includes durable database leases, cooperative cancellation, workflow checkpoints, transactional external delivery, secure identity recovery, MFA, tenancy, governed ML artifacts, explicit migrations, immutable signed images, hardened Kubernetes resources, static-analysis workflows, and operating procedures.

## Merge prohibition

Do not merge until GitHub Actions allocates a runner and all required checks pass on the exact branch head. A startup failure with zero jobs is not verification.

## External activation required

- restore GitHub Actions authorization and billing;
- populate protected production secrets and variables;
- establish deployment OIDC trust and GHCR access;
- create component-specific Kubernetes secrets;
- create the initial administrator and deployment-smoke identities;
- promote a governed model before enabling production ML;
- apply branch and Environment protection;
- complete backup restoration, rollback, accessibility, load, and penetration exercises.
