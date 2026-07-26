# API versioning

## Current behavior

The canonical route surface is `/api/*`. The server also accepts `/api/v1/*` by rewriting that prefix to `/api/*` before routing. Both paths currently execute the same handlers and contracts.

The OpenAPI UI is served at `/docs`; its server list includes `/api` and the `/api/v1` alias.

This is an alias, not an independently implemented v1 router. A change to an underlying handler changes both paths.

## Compatibility policy

- Prefer additive request/response changes.
- Do not remove or reinterpret an existing field without a versioned migration.
- Keep authorization, tenancy, idempotency, provenance, and error semantics consistent across aliases.
- Update `server/openapi.ts`, route contracts, clients, tests, and release notes together.
- The OpenAPI coverage test checks registered literal path/method pairs, but reviewers must also verify schemas, status codes, security metadata, and runtime middleware.

## Introducing a breaking version

When a breaking change is unavoidable:

1. document the incompatibility and affected clients;
2. create an explicit router/handler set for the new version rather than another string rewrite;
3. publish an independent OpenAPI document;
4. add contract and compatibility tests for both versions;
5. coordinate web and mobile rollout;
6. emit `Deprecation`, `Sunset`, and migration-link headers for the old version;
7. maintain the old version for the approved support period;
8. remove it only after usage evidence and owner approval.

The default deprecation window is at least six months unless a security issue requires a separately approved accelerated path.

## Mobile

The mobile app must pin to a supported API base/version in its release profile. Keep the prior server version available across app-store review and staged rollout. Expo OTA updates cannot safely change behavior that depends on incompatible native code or an already-removed API.

