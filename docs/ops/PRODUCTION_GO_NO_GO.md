# VentureGuide Production Go / No-Go Gate

A production release cannot proceed unless **every** item below is
true. This is a hard gate, not a guideline. Initial each line during
the release readiness review and attach this checklist to the release
ticket.

## Build & quality

- [ ] `npm ci --legacy-peer-deps` succeeds on a clean checkout
- [ ] `npm run check` (TypeScript) succeeds
- [ ] `npm run lint` succeeds
- [ ] `npm test` succeeds with no skipped non-quarantined tests
- [ ] `npm run e2e` succeeds
- [ ] `npm run quality:all` reports zero production-integrity violations
- [ ] `npm run build` succeeds
- [ ] Docker image builds locally and matches CI image SHA
- [ ] `npm audit --omit=dev` reports zero vulnerabilities

## Security

- [ ] Production `SESSION_SECRET` is set, ≥48 chars, and rotated
- [ ] Independent `AUTH_TOKEN_PEPPER` is set with ≥32 random characters
- [ ] Independent `MFA_ENCRYPTION_KEY` is set with ≥32 random characters
- [ ] `MFA_ENFORCE_PRIVILEGED=true`; privileged-account enrollment is tested
- [ ] `STRIPE_WEBHOOK_SECRET` is set (the route fails closed otherwise)
- [ ] `ALLOWED_ORIGINS` contains only production domains
- [ ] No secrets in source control (`git secrets` clean)
- [ ] Trivy / dependency scan has no unresolved high or critical findings
- [ ] All admin routes go through `requireAdminOrDeveloper` (DB-backed
      role lookup) — no `(req.session as any).userRole` checks remain
- [ ] Password reset delivery is wired and a smoke email lands in the
      inbox
- [ ] HTTPS is enforced at the load balancer
- [ ] CSP allows only the domains the app actually calls

## Database

- [ ] All Drizzle migrations reviewed by a DBA
- [ ] Migration-history dry run reports no unapproved historical gaps
- [ ] Known `0009_stripe_events` bookkeeping repair completed and re-run reports `already-recorded`
- [ ] Migrations applied successfully in staging against a copy of prod
      data
- [ ] Automated backup enabled (see `BACKUP_RESTORE_RUNBOOK.md`)
- [ ] **Restore was tested within the last 30 days** — restore-test
      run number recorded here: ____________

## Observability

- [ ] `GET /api/health` is monitored externally
- [ ] `GET /api/ready` is monitored externally
- [ ] `GET /api/metrics.prom` is scraped by Prometheus / equivalent
- [ ] 5xx alert configured with a SLO threshold
- [ ] Latency p95 alert configured per critical route
- [ ] Error logs route to an external sink (not just stdout)
- [ ] `ai_runs` table is reachable for ad-hoc admin queries

## AI

- [ ] `GET /api/ai/status` reports `configured: true` in production
- [ ] `GET /api/admin/ai/runs` returns recent rows — auto-logging from
      the LLM gateway is verified
- [ ] Disabled / degraded AI responses are labelled in the UI
- [ ] Token usage is monitored (per purpose / per day)
- [ ] Prompt and model versions are documented for each AI surface
- [ ] Source-verifier gate is exercised by the latest funding /
      resources refresh run (see `runbook.md`)

## Business

- [ ] Stripe checkout passes the live-mode test plan
- [ ] Billing portal passes the live-mode test plan
- [ ] Webhooks tested with the live signing secret
- [ ] Privacy Policy is published and linked
- [ ] Terms of Service are published and linked
- [ ] Support contact is configured and monitored

## Sign-off

- [ ] Engineering: Dr. Jimmy Lampkin / assigned engineer
- [ ] Product: ____________________
- [ ] Security: ____________________
- [ ] Operations: ____________________
- [ ] Business owner: ____________________

If any line above is unchecked, the release is **No-Go**.
