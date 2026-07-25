---
name: Tailwind v4 theme tokens
description: "@theme color tokens must be complete CSS colors; bare R G B triplets silently render transparent."
---

# Tailwind v4 @theme color tokens

Rule: every color token in a Tailwind v4 `@theme` block must be a complete CSS
color (`rgb(37 99 235)`, `#2563eb`, `oklch(...)`) — never a bare `37 99 235`
triplet (the Tailwind v3 `rgb(var(--x))` convention).

**Why:** bare triplets are invalid CSS color values; utilities still compile,
but every use renders transparent, breaking colors site-wide with no build
error and no console warning.

**How to apply:** if brand colors vanish (transparent buttons/headers) after a
token change or a merge, inspect the `@theme` values first. Related: stray git
conflict markers inside `@theme` crash the dev server with a cryptic
"`@theme` blocks must only contain custom properties" error — grep for markers
before debugging Tailwind itself.
