# Stripe payments runbook

This runbook covers the Free/Pro subscription flow. It does not authorize a production release or live-mode charges.

## Runtime contract

VentureGuide resolves Stripe credentials in this order:

1. `STRIPE_SECRET_KEY` plus `STRIPE_PUBLISHABLE_KEY` (or `VITE_STRIPE_PUBLIC_KEY`);
2. the Replit Stripe connector for the current environment.

The webhook signing secret is never inferred from an API key. `STRIPE_WEBHOOK_SECRET` must be configured for the exact endpoint. The webhook route rejects every event when the secret is absent, verifies the signature before any vendor or application side effect, and returns HTTP 500 when an atomic entitlement update fails so Stripe retries it.

Application startup performs these Stripe steps before listening for traffic:

1. application migrations;
2. route registration;
3. `stripe-replit-sync` vendor migrations;
4. managed webhook registration when `REPLIT_DOMAINS` is available;
5. vendor backfill;
6. VentureGuide subscription reconciliation for every account with a Stripe customer ID.

Startup reconciliation is best-effort so a temporary Stripe outage does not make the entire application unavailable. Failures are logged and retried at the next startup. The Checkout success return also invokes authenticated reconciliation.

## Seed VentureGuide Pro in test mode

Use test keys or a development Stripe connector. Never run the test seed with live keys.

```bash
npm run stripe:seed
```

The seed is idempotent. It finds or creates:

- product: `VentureGuide Pro`;
- price: USD $9.00, recurring monthly;
- lookup key: `ventureguide_pro_monthly`.

Copy the printed value into the same environment:

```text
STRIPE_PRO_PRICE_ID=price_...
```

Restart the application and confirm `GET /api/stripe/config` succeeds without exposing the secret key.

## Register the test webhook

The endpoint is:

```text
https://<test-host>/api/stripe/webhook
```

Subscribe it to:

- `checkout.session.completed`;
- `customer.subscription.created`;
- `customer.subscription.updated`;
- `customer.subscription.deleted`;
- `invoice.payment_failed`.

For local forwarding with the Stripe CLI:

```bash
stripe listen \
  --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.payment_failed \
  --forward-to http://localhost:5000/api/stripe/webhook
```

Store the CLI's `whsec_...` value as `STRIPE_WEBHOOK_SECRET` for that local process. A Dashboard endpoint and a Stripe CLI listener have different signing secrets.

## Test-mode acceptance cycle

1. Sign in as a normal Free user.
2. Open `/pricing` and select **Upgrade to Pro**.
3. Confirm Stripe Checkout shows **VentureGuide Pro — $9.00/month**.
4. Complete payment with Stripe test card `4242 4242 4242 4242`, any future expiry, and any CVC/postal code.
5. Confirm the return URL is `/dashboard?upgrade=success...` and the page reports that Pro is active.
6. Verify the user has `role = 'pro'`, `subscription_status = 'active'`, and a Stripe customer ID.
7. Verify the billing organization has `plan = 'pro'`, the same Stripe customer ID, and a Pro row in `organization_entitlements`.
8. Open **Manage Subscription** and confirm the Stripe billing portal loads for the same customer.
9. Cancel the subscription in Stripe. Confirm access remains Pro while Stripe reports an active subscription scheduled to cancel.
10. When the subscription is deleted/expired, confirm both user and organization return to Free.
11. Replay the same event ID. Confirm the webhook returns 200 and no entitlement write or application event is repeated.
12. Temporarily disable webhook delivery, change the subscription in Stripe, restart the app or use the Checkout return reconciliation, and confirm the missed state is repaired.

Useful focused checks:

```bash
npm run test:stripe
npm run check
npm run build
```

Do not record card data, API keys, webhook secrets, or full customer details in test evidence.

## Entitlement behavior

| Stripe state | User access | Organization plan |
| --- | --- | --- |
| `active`, `trialing` | Pro | Pro |
| `past_due` | Pro with past-due status | Pro |
| `canceled`, `unpaid`, `incomplete_expired`, no subscription | Free | Free |

Administrator and developer roles are never overwritten by billing transitions. A user whose role was granted by Pro returns to `user` on downgrade.

The entitlement `limits` JSON is synchronized but not enforced by this feature.

## Live-mode publish checklist

Perform these steps only inside the approved release procedure:

1. Switch to the approved Stripe account's live secret and publishable keys.
2. Run `npm run stripe:seed` with live keys and capture the new live `price_...` identifier.
3. Configure `STRIPE_PRO_PRICE_ID` with that live price; test and live price IDs are not interchangeable.
4. Create or verify the production webhook endpoint and store its exact live `whsec_...` value as `STRIPE_WEBHOOK_SECRET`.
5. Confirm the endpoint includes every required event listed above.
6. Run the production configuration gate and deploy the exact reviewed SHA.
7. Perform one approved low-value live subscription, portal, cancel-at-period-end, final downgrade, replay, and reconciliation drill.
8. Retain redacted Stripe event IDs, app release SHA, user/organization IDs, timestamps, and verifier sign-off.

Signature verification must remain fail-closed. Never add a production fallback that parses an unsigned webhook body.
