---
description: "Run a VentureGuide pre-merge release check. Reviews changed files, verifies typecheck and build, and calls out env-sensitive risks before merging."
name: "VentureGuide Release Check"
argument-hint: "Optional scope, ticket, or release goal"
agent: "agent"
---
Perform a pre-merge release check for the current VentureGuide changes.

If the user supplied extra scope or release context, factor that into the review.

## Review goals
1. Summarize the scope of the current changes in 3-6 bullets.
2. Verify the most relevant root checks for web/server work:
   - `npm run check`
   - `npm run build`
3. If the diff touches `server/`, `shared/`, auth, Stripe, sessions, database code, or deploy config, call out required environment or integration assumptions such as:
   - `DATABASE_URL`
   - `SESSION_SECRET`
   - `REPLIT_DEPLOYMENT`
   - Stripe / Replit integration settings
4. Note that root `npm run lint` and `npm test` are not currently defined unless the changes add them.
5. Highlight blockers, regressions, or follow-up checks that should happen before merging.

## Output format

### Summary
- ...

### Verification
- `npm run check`: pass/fail with evidence
- `npm run build`: pass/fail with evidence

### Env-sensitive notes
- ...

### Risks / follow-ups
- ...

### Merge verdict
Use one of: `Ready`, `Ready with notes`, or `Blocked`.

If a verification step fails, include the concrete error and the most likely root cause instead of guessing.
