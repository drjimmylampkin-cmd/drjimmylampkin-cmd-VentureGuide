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

## Production-shaped runtime (strict env validation)

`NODE_ENV=production` enforces the contract in `tests/helpers/production-env.ts` (`VALID_PRODUCTION_ENV`). Common trip-ups:

- `SESSION_SECRET` / `AUTH_TOKEN_PEPPER` / `MFA_ENCRYPTION_KEY` have minimum lengths — use long throwaway strings.
- `REDIS_URL` must be `rediss://` (TLS) with a **non-loopback** host. Run Redis with a self-signed cert in Docker, give it a network alias (e.g. `cache.internal`), and point `NODE_EXTRA_CA_CERTS` at the cert.
- Keep `FEATURE_LIVE_FILINGS`, `FEATURE_PRODUCTION_ML`, `FEATURE_AUTONOMOUS_AGENTS`, `FEATURE_COMPLEX_ORGANIZATIONS` set to `false` unless a test explicitly needs them.

**Windows:** older revisions called `httpServer.listen({ reusePort: true })`, which throws `listen ENOTSUP` on Windows. Current code guards this with `reusePort: process.platform !== "win32"`, so `node dist/index.cjs` starts natively on Windows Server. If you hit `ENOTSUP` on an older branch, run the built server in a Linux container instead of debugging the host.

## Migration verification against a genuinely empty database

`npm run db:push` hides migration-ordering bugs. To test what a greenfield deploy actually does, always create a brand-new database and run the compiled migrator:

```powershell
docker exec vg-pg psql -U postgres -c "DROP DATABASE IF EXISTS vgfresh;"
docker exec vg-pg psql -U postgres -c "CREATE DATABASE vgfresh;"
# assert 0 tables first
docker exec vg-pg psql -U postgres -d vgfresh -t -A -c "select count(*) from pg_tables where schemaname='public'"
$env:DATABASE_URL="postgres://postgres:postgres@127.0.0.1:15432/vgfresh"; node dist/migrate.cjs
npx tsx scripts/migration-preflight.ts   # expect ok:true, pending/historicalGaps/rewritten all []
```

Migrations run in a transaction, so a single bad statement rolls back to **zero** tables — the failure mode looks like "nothing happened".

Then diff the declared schema against reality; a table can exist in `shared/schema.ts` yet never be created by any migration (this has happened for `ai_runs`, `action_events`, `action_rollups`, `ai_tutor_sessions`, `ai_tutor_messages`, `outbound_link_events`):

```powershell
$names=@(); foreach($f in Get-ChildItem shared\*.ts){ $t=Get-Content $f.FullName -Raw
  foreach($m in [regex]::Matches($t,'pgTable\(\s*"([A-Za-z_]+)"')){ $names+=$m.Groups[1].Value } }
# compare $names against: select tablename from pg_tables where schemaname='public'
```

Also worth asserting directly in `pg_catalog`: expected indexes exist, `indnullsnotdistinct` on unique rollup indexes, and `relrowsecurity`/`relforcerowsecurity` plus `pg_policies` rows for RLS tables.

**RLS coverage caveat:** policies are written `TO ventureguide_app`, but the app normally connects as the DB owner (`select current_user` → `postgres`) and `ventureguide_app` is `NOLOGIN`. So RLS can only be verified structurally unless you deliberately grant login to that role. Say so explicitly in the report rather than implying the predicates were exercised.

## Seeding an admin (bootstrap + mandatory MFA)

A DB built purely from migrations contains **no users**, so seed via the bootstrap script rather than assuming an account exists:

```powershell
$env:BOOTSTRAP_ADMIN_USERNAME="admin187"      # must be lowercase [a-z0-9_]{3,50}
$env:BOOTSTRAP_ADMIN_EMAIL="admin187@example.com"
$env:BOOTSTRAP_BASE_URL="https://localhost:5443"   # must be HTTPS
node dist/bootstrap-admin.cjs
```

It prints an `invitationUrl`; open it, set the password, and continue. Notes:

- **Password policy is ≥12 chars with upper/lower/digit/symbol.** User-supplied passwords shorter than 12 will be rejected — use a policy-valid disposable password on your throwaway DB and flag the mismatch to the lead instead of fighting the form.
- In production mode, admin/developer roles **must** enroll TOTP MFA (`mfaRequiredForRole`), so you land on `/mfa-setup?next=%2Fadmin`.
- Do **not** OCR the secret off the screen — a single mis-read character wastes a cycle. Decrypt the pending secret straight from the DB: `mfa_factors.secret_ciphertext` is AES-256-GCM with the key = SHA-256 of `MFA_ENCRYPTION_KEY`. Then generate the 6-digit code (HMAC-SHA1, 30s counter). Codes accept ±1 time step.

## Telemetry / action-event verification

The pricing CTA and footer links are fire-and-forget (`trackAction` in `client/src/lib/actions.ts` → `POST /api/actions/track`, which returns `202` on a non-blocking tracking failure). **The UI looks identical whether tracking works or not**, so never assert on the UI alone — query the table:

```sql
select action_type, target_type, source, placement, path, (user_id is null) as anonymous
from action_events order by created_at desc limit 5;
select * from outbound_link_events order by created_at desc limit 5;
```

and grep the server log for `Failed query: insert into "action_events"`.

Gotcha: the pricing **Upgrade to Pro** CTA is disabled for users who already have Pro (an admin does), so log out and click it anonymously — `trackAction` fires before the `/register` redirect. Footer outbound links (`/api/actions/outbound`, 302) cover the authenticated case.

For rollups, call the worker twice and assert the row count is unchanged while `computed_at` advances (this is what `NULLS NOT DISTINCT` on `action_rollups_unique_idx` guarantees):

```powershell
npx tsx -e "import('./server/workers/action-rollup-worker').then(async m => { await m.runActionRollupOnce(); process.exit(0); })"
```

## Proving admin aggregation endpoints are not silently empty

`GET /api/admin/ai/costs` returns zeros when there are no `ai_runs` — indistinguishable from RLS filtering or a wrong table. Seed deterministic rows (include one with `user_id IS NULL` and one owned by the logged-in admin) with a priced model such as `gpt-4o-mini` (`$0.00015`/1K prompt, `$0.0006`/1K completion) and check the arithmetic matches exactly. Apply the same "seed then assert exact numbers" tactic to any admin summary endpoint.

## Windows browser-automation gotchas

- Typing a URL into the Chrome omnibox often gets hijacked into a Google search. Open pages with `Start-Process chrome.exe -ArgumentList "<url>"` instead.
- Synthetic `type` drops characters (notably `!`, `#`, and sometimes leading capitals — "Harborline Logistics" arrived as "arborline ogistics"). Use `Set-Clipboard` + `ctrl+v`, and always screenshot the field before submitting.
- POST-only admin endpoints can't be exercised from the address bar; drive the underlying worker/service via `npx tsx -e` instead of forging authenticated curl requests.

## Known non-obvious app behaviors

- Signup returns `503 EMAIL_DELIVERY_UNAVAILABLE` (and creates **no** user row) whenever `EMAIL_DELIVERY_WEBHOOK_URL` is unset. This blocks `npm run e2e:production` at test 1 of 8 — the other 7 never run. Report it as an environment limitation, and don't burn time registering through the UI.
- `Save funding profile` calls `financingProfileSchema.parse(profile)` inside the mutation function, so an incomplete profile throws **before any request is sent and with no visible error**. If no `POST /api/user/funding-profile` appears in the log, the form is silently invalid — fill the profile completely before expecting ranked recommendations.
- `/funding` is a Pro-gated route; a non-Pro user is redirected.

## Reporting

- Lead with constraints and anything untested due to missing secrets/provider access.
- Post exactly one PR comment with concise passed/failed bullets, screenshots, recording link, and the Devin session link.
- Attach a `test-report.md` with inline screenshots and command-output evidence.
