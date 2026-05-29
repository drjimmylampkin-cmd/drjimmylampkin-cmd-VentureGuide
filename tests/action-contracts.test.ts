import { describe, expect, it } from "vitest";
import {
  actionEventInputSchema,
  outboundRedirectQuerySchema,
} from "../shared/action-contracts";

describe("actionEventInputSchema", () => {
  it("accepts a minimal button click", () => {
    const parsed = actionEventInputSchema.safeParse({
      actionType: "button_click",
      targetType: "button",
    });
    expect(parsed.success).toBe(true);
  });

  it("defaults metadata to an empty object", () => {
    const parsed = actionEventInputSchema.parse({
      actionType: "wizard_next",
      targetType: "wizard",
      targetId: "3",
    });
    expect(parsed.metadata).toEqual({});
  });

  it("rejects an unknown action type", () => {
    const parsed = actionEventInputSchema.safeParse({
      actionType: "did_a_thing",
      targetType: "button",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects an unknown target type", () => {
    const parsed = actionEventInputSchema.safeParse({
      actionType: "button_click",
      targetType: "spaceship",
    });
    expect(parsed.success).toBe(false);
  });

  it("caps long source/placement strings", () => {
    const parsed = actionEventInputSchema.safeParse({
      actionType: "button_click",
      targetType: "button",
      source: "s".repeat(500),
    });
    expect(parsed.success).toBe(false);
  });
});

describe("outboundRedirectQuerySchema", () => {
  it("requires a valid URL", () => {
    const parsed = outboundRedirectQuerySchema.safeParse({
      targetType: "link",
      url: "not a url",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts a valid outbound query", () => {
    const parsed = outboundRedirectQuerySchema.safeParse({
      targetType: "partner",
      targetId: "42",
      url: "https://example.com/landing",
      placement: "card",
      campaign: "spring",
      source: "partners",
    });
    expect(parsed.success).toBe(true);
  });
});
