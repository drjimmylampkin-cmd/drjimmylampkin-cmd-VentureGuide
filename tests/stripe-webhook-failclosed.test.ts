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
 * STRIPE_WEBHOOK_SECRET was missing. Even though the env validator
 * blocks boot in production without the secret, the webhook itself
 * must fail closed in case env validation is bypassed (test envs,
 * misconfigured deploy, the route being copy-pasted elsewhere).
 *
 * Spoofed webhooks could promote users to Pro or hand out credits, so
 * this is a hard rule, not a defense-in-depth nice-to-have.
 */
describe("Stripe webhook fail-closed in production", () => {
  it("rejects unsigned webhook payloads in production before JSON parse", () => {
    const block = SOURCE.match(
      /} else \{[\s\S]*?try\s*\{\s*event = JSON\.parse/,
    );
    expect(block).not.toBeNull();
    expect(block![0]).toMatch(
      /runtimeEnv\.NODE_ENV\s*===\s*"production"/,
    );
    // Confirm there's a 500 (not 400) so it surfaces as a server fault
    // not a "the request was malformed" — admins should be paged.
    expect(block![0]).toMatch(/return res\.status\(500\)/);
  });

  it("logs the fault before refusing the webhook", () => {
    const block = SOURCE.match(
      /} else \{[\s\S]*?try\s*\{\s*event = JSON\.parse/,
    );
    expect(block).not.toBeNull();
    expect(block![0]).toContain("captureMessage");
    expect(block![0]).toContain("STRIPE_WEBHOOK_SECRET");
  });
});
