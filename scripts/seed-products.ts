#!/usr/bin/env tsx
import { getUncachableStripeClient } from "../server/stripeClient";

const PRODUCT_NAME = "VentureGuide Pro";
const MONTHLY_AMOUNT = 900;
const CURRENCY = "usd";
const LOOKUP_KEY = "ventureguide_pro_monthly";

async function seedProPlan(): Promise<void> {
  const stripe = await getUncachableStripeClient();

  const existingProducts = await stripe.products.search({
    query: "name:'VentureGuide Pro' AND active:'true'",
    limit: 100,
  });
  let product =
    existingProducts.data.find(
      (candidate) => candidate.metadata.ventureguidePlan === "pro",
    ) ?? existingProducts.data[0];

  if (!product) {
    product = await stripe.products.create(
      {
        name: PRODUCT_NAME,
        description:
          "Professional business formation toolkit with AI tools, compliance tracking, document generation, and funding resources.",
        metadata: {
          ventureguidePlan: "pro",
          ventureguideSeedVersion: "1",
        },
      },
      { idempotencyKey: "ventureguide-pro-product-v1" },
    );
    console.log(`Created Stripe product ${product.id} (${product.name}).`);
  } else {
    product = await stripe.products.update(product.id, {
      name: PRODUCT_NAME,
      active: true,
      metadata: {
        ...product.metadata,
        ventureguidePlan: "pro",
        ventureguideSeedVersion: "1",
      },
    });
    console.log(`Using existing Stripe product ${product.id}.`);
  }

  const prices = await stripe.prices.list({
    product: product.id,
    active: true,
    type: "recurring",
    limit: 100,
  });
  let monthlyPrice = prices.data.find(
    (price) =>
      price.currency === CURRENCY &&
      price.unit_amount === MONTHLY_AMOUNT &&
      price.recurring?.interval === "month",
  );

  if (!monthlyPrice) {
    monthlyPrice = await stripe.prices.create(
      {
        product: product.id,
        currency: CURRENCY,
        unit_amount: MONTHLY_AMOUNT,
        recurring: { interval: "month" },
        lookup_key: LOOKUP_KEY,
        nickname: "VentureGuide Pro Monthly",
        metadata: {
          ventureguidePlan: "pro",
          ventureguideSeedVersion: "1",
        },
      },
      { idempotencyKey: "ventureguide-pro-monthly-usd-900-v1" },
    );
    console.log(`Created Stripe monthly price ${monthlyPrice.id}.`);
  } else {
    console.log(`Using existing Stripe monthly price ${monthlyPrice.id}.`);
  }

  console.log("");
  console.log("Stripe test-mode seed complete.");
  console.log(`STRIPE_PRO_PRICE_ID=${monthlyPrice.id}`);
  console.log(
    "Store that price ID with the matching test keys. Repeat with live keys only during the approved publish procedure.",
  );
}

seedProPlan().catch((error: unknown) => {
  console.error(
    "Stripe seed failed:",
    error instanceof Error ? error.message : "Unknown error",
  );
  process.exitCode = 1;
});
