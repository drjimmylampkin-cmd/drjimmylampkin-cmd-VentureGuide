---
name: testing-ventureguide
description: Test VentureGuide runtime flows locally with the built Express server and disposable PostgreSQL. Use when verifying auth, default user seeding, or production-server behavior.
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
