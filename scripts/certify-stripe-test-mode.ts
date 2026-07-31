import { mkdirSync, writeFileSync } from "node:fs";
import Stripe from "stripe";

const secretKey = String(process.env.STRIPE_SECRET_KEY || "");
const priceId = String(process.env.STRIPE_PRO_PRICE_ID || "");
const candidateSha = String(process.env.EVIDENCE_COMMIT_SHA || "").toLowerCase();

if (!secretKey.startsWith("sk_test_")) {
  throw new Error("Stripe certification requires a test-mode sk_test_ key");
}
if (!priceId) throw new Error("STRIPE_PRO_PRICE_ID is required");
if (!/^[0-9a-f]{40}$/.test(candidateSha)) {
  throw new Error("EVIDENCE_COMMIT_SHA must be an exact 40-character SHA");
}

const stripe = new Stripe(secretKey);
const evidence = {
  candidateSha,
  startedAt: new Date().toISOString(),
  providerMode: "stripe_test",
  priceId,
  customerId: null as string | null,
  subscriptionId: null as string | null,
  subscribedStatus: null as string | null,
  canceledStatus: null as string | null,
  cleanup: "not_started",
  passed: false,
};

try {
  const price = await stripe.prices.retrieve(priceId);
  if (!price.active || price.type !== "recurring") {
    throw new Error("STRIPE_PRO_PRICE_ID must reference an active recurring test Price");
  }

  const customer = await stripe.customers.create({
    email: `ventureguide-cert-${candidateSha.slice(0, 12)}@example.test`,
    metadata: { ventureGuideCertificationSha: candidateSha },
  });
  evidence.customerId = customer.id;

  const subscription = await stripe.subscriptions.create({
    customer: customer.id,
    items: [{ price: price.id }],
    trial_period_days: 1,
    metadata: { ventureGuideCertificationSha: candidateSha },
  });
  evidence.subscriptionId = subscription.id;
  evidence.subscribedStatus = subscription.status;
  if (subscription.status !== "trialing") {
    throw new Error(`Expected a trialing subscription, received ${subscription.status}`);
  }

  const canceled = await stripe.subscriptions.cancel(subscription.id);
  evidence.canceledStatus = canceled.status;
  if (canceled.status !== "canceled") {
    throw new Error(`Expected a canceled subscription, received ${canceled.status}`);
  }
  evidence.passed = true;
} finally {
  if (evidence.customerId) {
    const deleted = await stripe.customers.del(evidence.customerId);
    evidence.cleanup = deleted.deleted ? "customer_deleted" : "customer_delete_unconfirmed";
  } else {
    evidence.cleanup = "no_customer_created";
  }
  mkdirSync("evidence/stripe-test-mode", { recursive: true });
  writeFileSync(
    "evidence/stripe-test-mode/lifecycle.json",
    `${JSON.stringify({ ...evidence, finishedAt: new Date().toISOString() }, null, 2)}\n`,
  );
}

if (!evidence.passed) process.exitCode = 1;
else console.log(`Stripe test-mode subscribe/cancel lifecycle passed for ${candidateSha}`);
