import { describe, expect, it } from "vitest";
import {
  businessNameSchema,
  step1Schema,
  step5Schema,
  step10Schema,
  wizardDataSchema,
} from "../shared/wizard-schemas";

describe("businessNameSchema", () => {
  it("accepts plain English names", () => {
    expect(businessNameSchema.safeParse("Acme Holdings").success).toBe(true);
    expect(businessNameSchema.safeParse("  Trim Me  ").data).toBe("Trim Me");
  });

  it("rejects too-short names", () => {
    expect(businessNameSchema.safeParse("A").success).toBe(false);
    expect(businessNameSchema.safeParse("").success).toBe(false);
  });

  it("flags risky industry keywords", () => {
    const r = businessNameSchema.safeParse("Greenleaf Cannabis Co");
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toMatch(/high-risk/i);
    }
  });
});

describe("step1Schema", () => {
  it("accepts name + suffix", () => {
    const r = step1Schema.safeParse({
      businessName: "Acme",
      nameSuffix: "LLC",
    });
    expect(r.success).toBe(true);
  });
});

describe("step5Schema (NAICS)", () => {
  it("requires a 6-digit code", () => {
    expect(step5Schema.safeParse({ naicsCode: "541611" }).success).toBe(true);
    expect(step5Schema.safeParse({ naicsCode: "54161" }).success).toBe(false);
    expect(step5Schema.safeParse({ naicsCode: "abc123" }).success).toBe(false);
  });
});

describe("step10Schema", () => {
  it("requires a bank pick", () => {
    expect(step10Schema.safeParse({ bankSelected: "Mercury" }).success).toBe(true);
    expect(step10Schema.safeParse({ bankSelected: "" }).success).toBe(false);
  });
});

describe("wizardDataSchema", () => {
  it("accepts an empty payload (partial saves)", () => {
    expect(wizardDataSchema.safeParse({}).success).toBe(true);
  });

  it("accepts a full payload", () => {
    const r = wizardDataSchema.safeParse({
      businessName: "Acme",
      nameSuffix: "LLC",
      selectedState: { name: "Delaware", abbr: "DE" },
      addressType: "registered_agent",
      naicsCode: "541611",
      einConfirmed: true,
      emailProvider: "google_workspace",
      websiteBuilder: "framer",
      directoryListed: true,
      bankSelected: "Mercury",
    });
    expect(r.success).toBe(true);
  });

  it("rejects malformed state ref", () => {
    const r = wizardDataSchema.safeParse({
      selectedState: { name: "Delaware", abbr: "DELAWARE" },
    });
    expect(r.success).toBe(false);
  });
});
