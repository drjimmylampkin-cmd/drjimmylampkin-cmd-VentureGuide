# API Versioning Strategy

## Current State

All API endpoints are served under `/api/` without explicit version prefixes. The OpenAPI spec is exposed at `/docs` and covers the full surface area.

## Versioning Approach

VentureGuide uses **URL-prefix versioning** as the primary strategy going forward:

```
/api/v1/conversations
/api/v1/users
/api/v2/conversations   (future breaking changes)
```

### Why URL Prefixes?

- Simple to route in Express (`app.use("/api/v1", v1Router)`)
- Easy to understand for API consumers
- Clear in logs, monitoring, and documentation
- Compatible with Ingress path-based routing

## Migration Plan

### Phase 1: Alias (Current → v1)

Mount all existing `/api/*` routes under `/api/v1/*` as well. Both paths serve the same handlers. No breaking changes.

```typescript
// server/routes.ts
app.use("/api/v1", v1Router);
app.use("/api", v1Router); // backward compatibility
```

### Phase 2: New Features on v1

All new endpoints are added exclusively under `/api/v1/`. The unversioned `/api/` alias continues to work for existing consumers.

### Phase 3: Breaking Changes → v2

When a breaking change is needed:

1. Create a `v2Router` with the new behavior.
2. Mount it under `/api/v2/`.
3. Keep `/api/v1/` unchanged for backward compatibility.
4. Document the migration path in changelog and API docs.
5. Set a deprecation timeline (minimum 6 months).

## Deprecation Policy

- Deprecated versions return a `Deprecation` header: `Deprecation: true`
- Deprecated versions include a `Sunset` header with the removal date
- API docs mark deprecated endpoints clearly
- Minimum 6-month sunset period before removal
- Monitor usage of deprecated versions via access logs

## Mobile App Considerations

The mobile app pins to a specific API version via `EXPO_PUBLIC_API_URL`. Version upgrades are coordinated with app store releases:

1. Release new API version alongside or before app update.
2. Old API version stays live until forced update threshold is met.
3. Use `expo-updates` for OTA patches that don't require API changes.

## OpenAPI Spec

Each version has its own OpenAPI spec:

- `/docs` — latest stable version
- `/docs/v1` — v1 spec (future)
- `/docs/v2` — v2 spec (future)

The existing `scripts/check-openapi-coverage.ts` scanner verifies spec completeness. Extend it to cover versioned routes as they are introduced.
