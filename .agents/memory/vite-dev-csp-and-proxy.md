---
name: Vite dev CSP and Replit proxy settings
description: Why nonce-based CSP must be relaxed in dev for Vite, and why trust proxy must be 1 on Replit even in dev.
---

# Vite dev CSP & Replit proxy (VentureGuide)

## Nonce-based CSP blanks the page in dev
A strict nonce `script-src` (helmet) causes a blank page in development: a CSP
nonce implicitly disables `'unsafe-inline'`, which blocks Vite's injected inline
preamble (`@react-refresh`) and HMR client scripts. Vite serves index.html
itself, so the server never gets to attach a nonce to those inline tags anyway.

**Fix in place (server/index.ts):** production keeps the strict nonce CSP;
development uses `script-src 'self' 'unsafe-inline' 'unsafe-eval'`.
**How to apply:** never apply the production nonce CSP to dev. If the preview
goes blank with CSP violations in the browser console about inline scripts, this
is the cause.

## trust proxy must be 1 on Replit (dev AND prod)
The Replit preview is always served through a proxy that sets `X-Forwarded-For`,
in development as well as production. With `trust proxy` false, express-rate-limit
v8 throws `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` and can't identify clients.

**Fix in place:** `app.set("trust proxy", 1)` unconditionally — single-hop trust
still ignores spoofed XFF entries beyond Replit's proxy.
**Why:** a prior version gated this to production only (`? 1 : false`),
assuming dev talks to the browser directly. That assumption is false on Replit;
the dev preview is proxied too.
