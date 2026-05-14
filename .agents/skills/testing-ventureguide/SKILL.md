---
name: testing-ventureguide
description: Test VentureGuide runtime flows locally with the built Express server and disposable PostgreSQL. Use when verifying auth, default user seeding, or production-server behavior.
description: Test VentureGuide runtime flows end-to-end with local PostgreSQL, browser auth, admin pages, and provider-backed feature constraints.
---

# VentureGuide Runtime Testing

Use this skill when validating VentureGuide behavior end-to-end through the running server. Prefer UI/browser testing when the frontend route renders. If the browser route is blocked by a frontend runtime error, test the changed backend flow through the real production server and HTTP routes, and report the UI blocker explicitly.

## Devin Secrets Needed

- None required for local default-user seed/auth testing.
- Use throwaway local values for `SESSION_SECRET` and `DEFAULT_USERS_PASSWORD`.
- If testing Stripe, OpenAI, email, or observability flows, request the relevant provider secrets before planning those tests.

## Local Production Server Setup

1. Ensure dependencies and build artifacts exist:
   ```bash
   npm install
   npm run build
   ```
2. Start or create a local PostgreSQL container. A known-good container pattern is:
   ```bash
   docker start vg-pr11-postgres || \
     docker run --name vg-pr11-postgres -e POSTGRES_PASSWORD=postgres -p 15432:5432 -d postgres:16-alpine
   ```
3. Create a fresh disposable test database, then apply Drizzle schema:
   ```bash
   docker exec vg-pr11-postgres psql -U postgres -c "DROP DATABASE IF EXISTS ventureguide_test;"
   docker exec vg-pr11-postgres psql -U postgres -c "CREATE DATABASE ventureguide_test;"
   DATABASE_URL="postgresql://postgres:postgres@localhost:15432/ventureguide_test" npm run db:push
   ```
4. For production auth/session testing, pre-create the `connect-pg-simple` session table if the built server cannot find `dist/table.sql`:
   ```bash
   docker exec -i vg-pr11-postgres psql -U postgres -d ventureguide_test < node_modules/connect-pg-simple/table.sql
   ```

## Default User Seeding Test Pattern

### No seed password mode

Start the production server without `DEFAULT_USERS_PASSWORD`:
```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:15432/ventureguide_test" \
SESSION_SECRET="local-test-session-secret" \
ALLOWED_ORIGINS="http://localhost:5000" \
PORT=5000 npm start
```

Expected evidence:
- Startup logs include `Skipping default user seeding: DEFAULT_USERS_PASSWORD is not configured.`
- Startup logs include `serving on port 5000`.
- `POST /api/auth/login` for seeded credentials returns `401` with `{"error":"Invalid credentials"}`.
- The DB query below returns `0`:
  ```sql
  select count(*) from users where username in ('jmlampkinjr','admin787','admin187');
  ```

### Seed password mode

Start the production server with a throwaway seed password:
```bash
DEFAULT_USERS_PASSWORD="TestSeedPass123" \
DATABASE_URL="postgresql://postgres:postgres@localhost:15432/ventureguide_test" \
SESSION_SECRET="local-test-session-secret" \
ALLOWED_ORIGINS="http://localhost:5000" \
PORT=5000 npm start
```

Expected evidence:
- Startup logs include `Default users ensured`.
- Startup logs include `serving on port 5000`.
- DB rows exist for:
  - `admin187` / `admin187@ravdevtech.com` / `user`
  - `admin787` / `bts@ravdevtech.com` / `admin`
  - `jmlampkinjr` / `jimmy.lampkin@ravdevtech.com` / `developer`
- Login returns `200` and `success: true` for `jmlampkinjr` with the configured seed password.

## Production Secure Cookie Notes

The app sets `cookie.secure: true` in production. For shell-based local testing, send `X-Forwarded-Proto: https` so `express-session` emits `Set-Cookie`:

```bash
curl -i -c cookies.txt -b cookies.txt \
  -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "X-Forwarded-Proto: https" \
  --data '{"username":"jmlampkinjr","password":"TestSeedPass123"}'
```

Verify the response includes `Set-Cookie: vg.sid` with `HttpOnly`, `Secure`, and `SameSite=Lax`, then verify persistence:

```bash
curl -i -b cookies.txt http://localhost:5000/api/auth/me \
  -H "X-Forwarded-Proto: https"
```

Expected `/api/auth/me` response is `200` with `user.username: "jmlampkinjr"` and `user.role: "developer"`.

## Reporting

- If browser UI testing is blocked, say so first and include the exact runtime error.
- For shell-only tests, do not record video; include command output and evidence screenshots/images in the report.
- When testing an open PR, post one collapsed PR comment with pass/fail assertions and link the Devin session.
Use this skill when validating VentureGuide web/API changes locally, especially auth-protected pages, admin dashboards, email-lead rendering, handoff queues, conversation security, and other backend-driven UI flows.

## Devin Secrets Needed

For the focused local admin/API smoke tests, no saved secrets are required when using a disposable local PostgreSQL database.

Optional secrets for broader provider-backed E2E coverage:

- `OPENAI_API_KEY` or `AI_INTEGRATIONS_OPENAI_API_KEY` — required for real AI chat/document/name-generation provider calls.
- `EMAIL_DELIVERY_WEBHOOK_URL` — required to verify outbound verification/reminder email webhook delivery instead of admin-review fallback.
- `PASSWORD_RESET_WEBHOOK_URL` — required to verify password reset delivery.
- `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` — required for Stripe subscription/payment flows.
- `DATABASE_URL` — only needed if testing against a shared/staging database instead of a disposable local DB.
- `SESSION_SECRET` — recommended for any production-mode local server.

## Local database setup

1. Start disposable PostgreSQL when no database is already available:

   ```bash
   docker run --rm --name ventureguide-test-pg \
     -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=ventureguide_test \
     -p 5432:5432 \
     -d postgres:16-alpine
   ```

2. Apply the current Drizzle schema:

   ```bash
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ventureguide_test" npm run db:push -- --force
   ```

3. For built/production-mode testing, pre-create the `connect-pg-simple` session table before login. The bundled server may try to read `dist/table.sql` while auto-creating it, so use the module-provided SQL directly:

   ```bash
   node - <<'NODE'
   const fs = require('fs');
   const { Client } = require('./node_modules/pg');
   const sql = fs.readFileSync('./node_modules/connect-pg-simple/table.sql', 'utf8');
   const client = new Client({ connectionString: process.env.DATABASE_URL });
   client.connect().then(() => client.query(sql)).then(() => client.end());
   NODE
   ```

## Running the app for browser testing

Prefer testing the built/static server for production-like UI behavior:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ventureguide_test" \
SESSION_SECRET="devin-local-test-session-secret" \
ALLOWED_ORIGINS="https://localhost:5443" \
PORT=5000 \
npm start
```

If the build does not exist, run `npm run build` first.

The app uses `Secure` session cookies in production mode, so plain `http://localhost:5000` can render pages but may not persist browser auth. For browser-login tests, expose the app through a local HTTPS proxy (for example on `https://localhost:5443`) and include that origin in `ALLOWED_ORIGINS`.

A minimal Node HTTPS proxy works well for local testing: forward requests to `http://localhost:5000`, set `x-forwarded-proto: https`, and use a temporary self-signed localhost certificate. Chrome may show `Not secure`, but the secure cookie will persist because the URL is HTTPS.

## Seeding test data

Seed exact, deterministic records for assertions rather than relying on fuzzy UI state. For admin ops tests, include:

- one admin/developer user for login,
- one email lead with a known email/source,
- one conversation,
- one handoff request with a known reason/status.

Use bcrypt cost 12 for seeded passwords to match app expectations.

## Browser test workflow

1. Complete all setup and login before recording.
2. Start a screen recording only for the actual UI assertions.
3. Navigate with browser UI, not devtools console.
4. Add recording annotations for:
   - setup context,
   - each test start,
   - each consolidated pass/fail assertion.
5. Capture screenshots for the final report.

For an admin ops smoke test, verify:

- `/admin` shows `Admin Panel` and the expected tabs.
- `Analytics` shows exact seeded counts.
- `Email Leads` shows the known seeded email/source and total.
- `Handoffs` shows the known conversation ID, status, total, and reason.

## Security/API checks

For ownership or RBAC checks with no safe user-facing UI path, use authenticated API requests against the local app with separate seeded users. Log in as the unauthorized user, send the protected request with that user’s cookie, and record the exact status/body. For conversation ownership, the expected non-owner response is `404 {"error":"Conversation not found"}`.

## Reporting

- Lead with constraints and anything untested due to missing secrets/provider access.
- Post exactly one PR comment with concise passed/failed bullets, screenshots, recording link, and the Devin session link.
- Attach a `test-report.md` with inline screenshots and command-output evidence.
