---
description: "Use when editing React pages, components, hooks, or client-side API calls in client/src. Covers UI patterns, shared types, and API-call conventions."
name: "Frontend Guidelines"
applyTo: "client/src/**"
---
# Frontend Guidelines

- Keep server communication centralized in `client/src/lib/api.ts`; avoid ad hoc raw `fetch()` calls in components unless you are extending the shared API layer.
- Preserve `credentials: "include"` for session-based auth and prefer TanStack Query patterns for server-backed reads.
- Reuse shared contracts from `@shared/` and existing helpers from `@/lib/*` instead of duplicating request or response shapes.
- Follow the existing React + Tailwind + shadcn/Radix patterns in `client/src/components/ui/` and `client/src/components/ui-custom/`.
- Keep UI copy simple and practical for entrepreneurs; prefer clear, everyday language over jargon.
- Respect the app’s theme and layout conventions in `client/src/lib/theme.tsx`, `client/src/components/layout.tsx`, and `client/src/index.css`.
- For larger features, keep data access and reusable logic in hooks or `lib/` utilities so page components stay readable.
