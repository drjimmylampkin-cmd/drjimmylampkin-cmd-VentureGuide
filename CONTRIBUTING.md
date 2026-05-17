# Contributing to VentureGuide

Thank you for your interest in contributing to VentureGuide! This guide covers the conventions and workflows we follow.

## Getting Started

1. Fork the repository and clone your fork.
2. Install dependencies: `npm install --legacy-peer-deps`
3. Copy `.env.example` to `.env` and configure your local environment.
4. Push the database schema: `npm run db:push`
5. Start the dev server: `npm run dev`

## Branch Naming

Use descriptive branch names with a prefix:

- `feat/<short-description>` — new features
- `fix/<short-description>` — bug fixes
- `docs/<short-description>` — documentation changes
- `refactor/<short-description>` — code refactoring
- `test/<short-description>` — adding or improving tests

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add subscription trial period handling
fix: resolve race condition in AI streaming
docs: update API versioning strategy
test: add E2E coverage for wizard flow
chore: update dependencies
```

## Code Style

- TypeScript strict mode throughout
- Prefer named exports over default exports (except React page components)
- Use Drizzle ORM for all database access — no raw SQL in application code
- All entity operations go through the `IStorage` interface in `server/storage.ts`
- Place imports at the top of files; group by external, internal, relative
- Use existing design tokens from `shared/design-tokens.ts` for styling

## Testing

Before submitting a PR, run the full quality suite:

```bash
npm run check          # TypeScript type check
npm test               # Unit and integration tests (vitest)
npm run quality:all    # Production integrity scanner
npm run build          # Full build verification
```

For E2E tests:

```bash
npm run e2e:install    # One-time: install Playwright browsers
npm run e2e            # Run end-to-end tests
```

## Pull Request Process

1. Create a feature branch from `main`.
2. Make your changes with clear, focused commits.
3. Ensure all checks pass locally (`npm run check && npm test && npm run build`).
4. Open a PR against `main` with a descriptive title and body.
5. CI will run type checks, tests, the integrity scanner, and a build.
6. Request a review from a maintainer.

## Architecture Decision Records (ADRs)

We document significant architectural decisions in `docs/adr/`. Each ADR follows this template:

### ADR Template

```markdown
# ADR-NNN: Title

**Status:** Proposed | Accepted | Deprecated | Superseded by ADR-NNN
**Date:** YYYY-MM-DD

## Context
What is the issue that we're seeing that is motivating this decision?

## Decision
What is the change that we're proposing and/or doing?

## Consequences
What becomes easier or more difficult to do because of this change?
```

### Existing ADRs

| ADR | Title | Status |
| --- | ----- | ------ |
| 001 | Monorepo with shared contracts | Accepted |
| 002 | Drizzle ORM over Prisma | Accepted |
| 003 | Session-based auth over JWT | Accepted |
| 004 | Row-Level Security for tenant isolation | Accepted |

## Project Structure

See the [README](./README.md) for the full monorepo layout and developer notes.

## Questions?

Open an issue or reach out to the maintainers.
