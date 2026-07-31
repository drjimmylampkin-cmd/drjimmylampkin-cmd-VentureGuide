import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SOURCE = readFileSync(
  resolve(__dirname, "..", "server/routes/stripe.ts"),
  "utf8",
);

/**
 * Regression guards for audit P0-2.
 *
 * The Stripe webhook used to fall back to JSON.parse(rawBody) when
 * STRIPE_WEBHOOK_SECRET was missing. Spoofed webhooks could promote users to
 * Pro or hand out credits, so the route must never derive an event from an
 * unverified payload — in any environment, not only production. The
 * behavioural counterparts live in tests/stripe-routes.test.ts; these guards
 * keep the unsafe fallback from being reintroduced into the source.
 */
describe("Stripe webhook fail-closed", () => {
  it("never parses the raw webhook body itself", () => {
    expect(SOURCE).not.toMatch(/JSON\.parse\s*\(\s*rawBody/);
    expect(SOURCE).not.toMatch(/event\s*=\s*JSON\.parse/);
  });

  it("derives the event only from a verified signature", () => {
    expect(SOURCE).toMatch(
      /event\s*=\s*stripe\.webhooks\.constructEvent\(\s*rawBody,\s*signature,\s*webhookSecret,?\s*\)/,
    );
  });

  it("logs and refuses the webhook when the signing secret is missing", () => {
    const block = SOURCE.match(
      /const webhookSecret = runtimeEnv\.STRIPE_WEBHOOK_SECRET;[\s\S]*?\n    \}/,
    );

    expect(block).not.toBeNull();
    expect(block![0]).toContain("captureMessage");
    expect(block![0]).toContain("STRIPE_WEBHOOK_SECRET");
    expect(block![0]).toMatch(/return res\.status\(503\)/);
  });

  it("rejects the webhook before verification when the signature is absent", () => {
    const signatureGuard = SOURCE.indexOf('req.headers["stripe-signature"]');
    const verification = SOURCE.indexOf("stripe.webhooks.constructEvent");

    expect(signatureGuard).toBeGreaterThan(-1);
    expect(verification).toBeGreaterThan(signatureGuard);
  });
});
