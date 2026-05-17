# ADR-001: Monorepo with Shared Contracts

**Status:** Accepted
**Date:** 2024-08-01

## Context

VentureGuide has a web client (React), API server (Express), and mobile app (Expo). These three surfaces share database models, validation schemas, and design tokens. Maintaining separate repositories would lead to drift between client and server contracts.

## Decision

Use a single monorepo with npm workspaces. Shared code lives in `shared/` (Drizzle schema, Zod contracts, types) and `packages/shared-ui/` (cross-platform UI primitives). The mobile app is excluded from workspaces to avoid React Native hoisting conflicts but consumes shared-ui via a `"file:"` reference.

## Consequences

- **Easier:** Atomic changes across client + server + shared. Single CI pipeline. Consistent versioning.
- **Harder:** Larger clone size. Mobile dependency isolation requires separate `npm install`. Workspace hoisting can occasionally conflict with React Native's module resolution.
