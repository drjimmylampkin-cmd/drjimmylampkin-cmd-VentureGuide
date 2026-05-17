# ADR-002: Drizzle ORM over Prisma

**Status:** Accepted
**Date:** 2024-08-01

## Context

The project needs a TypeScript-first ORM for PostgreSQL. Prisma and Drizzle are the two leading options. Prisma requires a separate schema language and code generation step. Drizzle defines schemas in plain TypeScript and produces SQL-like query builders.

## Decision

Use Drizzle ORM. Schema definitions live in `shared/schema.ts` and are shared across client, server, and mobile (for type inference). Migrations are generated via `drizzle-kit` and stored in `migrations/`.

## Consequences

- **Easier:** No codegen step. Schema is TypeScript — IDE autocomplete works everywhere. SQL-like API is familiar. Lightweight runtime.
- **Harder:** Smaller ecosystem than Prisma. Fewer third-party integrations. Relation inference requires explicit `relations()` calls.
