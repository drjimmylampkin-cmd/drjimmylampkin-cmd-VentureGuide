# ADR-004: Row-Level Security for Tenant Isolation

**Status:** Accepted
**Date:** 2025-05-01

## Context

VentureGuide stores per-user data (conversations, documents, wizard progress, compliance reminders) in a shared PostgreSQL database. Application-level filtering (`WHERE user_id = ?`) is error-prone — a missing filter in any query could leak data across users.

## Decision

Enable PostgreSQL Row-Level Security (RLS) on all user-scoped tables. Each table has a policy that reads `current_setting('app.current_user_id', true)` and restricts SELECT/INSERT/UPDATE/DELETE to rows matching the authenticated user.

The application sets `SET LOCAL app.current_user_id = '<user-id>'` at the start of each transaction. RLS policies are defined in `drizzle/0002_rls_policies.sql`.

## Consequences

- **Easier:** Defense-in-depth — even if application code omits a WHERE clause, the database enforces isolation. Auditable via SQL policy definitions.
- **Harder:** Requires careful connection pool management (session variables must be set per-transaction). Admin queries need `SET ROLE` bypass. Slightly more complex migration workflow.
