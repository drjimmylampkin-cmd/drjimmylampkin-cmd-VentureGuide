# ADR-003: Session-Based Auth over JWT

**Status:** Accepted
**Date:** 2024-08-01

## Context

The application needs authentication for both web and mobile clients. JWT-based auth is stateless but requires careful token refresh handling and cannot be revoked server-side without additional infrastructure. Session-based auth stores state server-side and integrates naturally with Express middleware.

## Decision

Use `express-session` with a PostgreSQL session store (connect-pg-simple). Sessions are identified by a signed cookie (`vg.sid`). The mobile app sends the same cookie via `credentials: "include"` in fetch requests.

Redis is available as an optional session store for higher-throughput deployments (configured via `REDIS_URL`).

## Consequences

- **Easier:** Server-side revocation (destroy session). No token refresh logic. CSRF protection via SameSite cookies. Simple middleware chain.
- **Harder:** Requires sticky sessions or shared session store in multi-instance deployments. Mobile must handle cookie persistence. Slightly more server-side state.
