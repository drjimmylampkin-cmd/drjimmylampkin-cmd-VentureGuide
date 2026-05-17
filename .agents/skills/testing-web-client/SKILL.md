---
name: testing-ventureguide-web
description: Test the VentureGuide web client and shared-ui primitives. Use when verifying UI changes, new shared-ui components, dark mode, or accessibility.
---

# Testing VentureGuide Web Client

## Prerequisites

- Node.js 20+
- Run `npm install --legacy-peer-deps` at repo root (needed due to react-native peer dep conflicts)

## Starting the Dev Server

The web client runs independently of the backend API:

```bash
npm run dev:client
```

This starts Vite on **port 5000**. No database or backend server is required for client-only pages.

**Note:** `npm run dev` starts the full Node.js server (requires PostgreSQL). For UI-only testing, use `dev:client`.

## Key Test Pages

### /ui-kit — Shared-UI Showcase

This page renders all `@ventureguide/shared-ui` primitives through react-native-web. Sections to verify:

1. **Buttons** — Primary, Secondary, Ghost, Danger variants; Small/Medium/Large sizes; Loading spinner; Full-width
2. **Cards** — Elevated (with shadow), inner Box on muted surface
3. **Typography** — Display (h1), Heading (h2), Title (h3), Body large, Body (p), Caption muted (span)
4. **Card Variants** — Featured (accent-colored shadow), Ghost (transparent background)
5. **Icon** — 4 sizes in a row (sm < md < lg < xl), should visually increase in size
6. **Input** — Email field with label + helper text; Password field with red error border + error message
7. **QuickLinkGrid** — 2x2 responsive grid with icon/title/subtitle cards
8. **FeatureList** — Green indicators for included features, red for excluded, with optional description text

### / — Homepage

Verify the hero section loads with "Launch your Business" heading, search input, and feature badges.

## Dark Mode Testing

Click the moon/sun icon in the navbar (near the Pricing link). All shared-ui components should adapt:
- Card backgrounds darken
- Text switches to light colors
- QuickLinkGrid cards get dark backgrounds
- FeatureList indicators remain visible
- Input fields adapt borders and backgrounds

**Known cosmetic nit:** Icon checkmarks may have slightly low contrast in dark mode.

## Accessibility Checks

1. **Skip-to-content link**: Press Tab on any page — a blue "Skip to main content" link should appear at top-left. It targets `#main-content`.
2. **aria-labels**: Theme toggle button has aria-label. Mobile menu button has aria-label.
3. **prefers-reduced-motion**: CSS rule disables animations when OS motion preference is reduced.

## Automated Tests

```bash
npx vitest run
```

Runs all test suites including:
- `tests/shared-ui-rnw.test.tsx` — 6 cross-platform contract tests rendering primitives via react-native-web under JSDOM
- Schema, token, health, OpenAPI, and other backend tests

## Build Verification

```bash
npx vite build        # Web build
npx tsc --noEmit      # Type checking (expect pre-existing openapi-types error)
npm --workspace @ventureguide/shared-ui run check  # Shared-UI types
```

## Console Warnings to Ignore

- `"shadow*" style props are deprecated. Use "boxShadow"` — from react-native-web internals, not app code
- "Download React DevTools" — standard React info message

## Playwright CDP

Chrome exposes CDP on `http://localhost:29229`. Useful for programmatic verification:

```javascript
const browser = await pw.chromium.connectOverCDP('http://localhost:29229');
const page = browser.contexts()[0].pages()[0];
```

This is helpful for verifying DOM elements that are visually hidden (like skip-to-content links).
