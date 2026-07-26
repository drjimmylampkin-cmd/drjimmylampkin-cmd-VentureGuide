# Stripe live-mode verification record

Live-mode verification is a publish gate, not part of feature implementation. Follow the complete [Stripe payments runbook](./STRIPE_PAYMENTS_RUNBOOK.md) and record only redacted evidence here.

## Required environment

- [ ] live `STRIPE_SECRET_KEY`
- [ ] matching live `STRIPE_PUBLISHABLE_KEY` and `VITE_STRIPE_PUBLIC_KEY`
- [ ] live `STRIPE_PRO_PRICE_ID` created by the idempotent seed
- [ ] `STRIPE_WEBHOOK_SECRET` for the exact production endpoint
- [ ] reviewed release SHA deployed
- [ ] production migration and readiness gates passed

## Evidence

| Test | Result | Redacted Stripe event ID | App user/org IDs | Release SHA | Verified by/date |
| --- | --- | --- | --- | --- | --- |
| Checkout + immediate entitlement |  |  |  |  |  |
| Billing portal |  |  |  |  |  |
| Cancel/expire downgrade |  |  |  |  |  |
| Duplicate replay no-op |  |  |  |  |  |
| Missed-webhook reconciliation |  |  |  |  |  |
| Invalid/missing signature rejection |  |  |  |  |  |

Do not paste API keys, webhook secrets, card information, full customer records, or session cookies into this file.
