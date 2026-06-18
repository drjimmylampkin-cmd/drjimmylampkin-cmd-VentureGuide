# Stripe Live-Mode Test Plan

## Required environment

- STRIPE_SECRET_KEY uses live key
- STRIPE_PUBLISHABLE_KEY uses live key
- VITE_STRIPE_PUBLIC_KEY uses live key
- STRIPE_WEBHOOK_SECRET uses live endpoint signing secret
- STRIPE_PRO_PRICE_ID uses live recurring price ID

## Test cases

- [ ] User can open checkout
- [ ] Checkout creates subscription
- [ ] `checkout.session.completed` updates user to Pro
- [ ] Billing portal opens for subscribed user
- [ ] Subscription update is reflected in app
- [ ] Failed invoice sets subscription status to `past_due`
- [ ] Canceled subscription downgrades user
- [ ] Duplicate webhook delivery does not duplicate side effects
- [ ] Invalid webhook signature returns HTTP 400
- [ ] Side-effect failure returns HTTP 500 for Stripe retry

## Evidence

| Test | Result | Stripe Event ID | App User ID | Verified By | Date |
| --- | --- | --- | --- | --- | --- |
| Checkout |  |  |  |  |  |
| Portal |  |  |  |  |  |
| Webhook retry |  |  |  |  |  |
| Cancelation |  |  |  |  |  |
