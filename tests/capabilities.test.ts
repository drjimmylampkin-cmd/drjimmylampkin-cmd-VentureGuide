import { describe, expect, it } from "vitest";
import {
  capabilities,
  getCapabilityStatuses,
  summarizeCapabilities,
} from "../server/capabilities";

describe("capability registry", () => {
  it("has unique capability ids", () => {
    const ids = capabilities.map((capability) => capability.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("maps each capability to at least one route", () => {
    for (const capability of capabilities) {
      expect(capability.routes.length).toBeGreaterThan(0);
    }
  });

  it("uses only declared categories", () => {
    const allowed = new Set([
      "core",
      "ai",
      "billing",
      "content",
      "mobile",
      "admin",
      "background",
    ]);
    for (const capability of capabilities) {
      expect(allowed.has(capability.category)).toBe(true);
    }
  });
});

describe("capability statuses", () => {
  it("marks all capabilities ready when env supplies everything required", () => {
    const env: NodeJS.ProcessEnv = {
      SESSION_SECRET: "x",
      OPENAI_API_KEY: "x",
      STRIPE_SECRET_KEY: "x",
      STRIPE_WEBHOOK_SECRET: "x",
    };
    const reports = getCapabilityStatuses(env);
    const summary = summarizeCapabilities(reports);
    expect(summary.total).toBe(reports.length);
    expect(summary.ready).toBe(reports.length);
    expect(summary.degraded).toBe(0);
    expect(summary.disabled).toBe(0);
  });

  it("marks AI capabilities degraded when OPENAI_API_KEY is missing", () => {
    const env: NodeJS.ProcessEnv = {
      SESSION_SECRET: "x",
      STRIPE_SECRET_KEY: "x",
      STRIPE_WEBHOOK_SECRET: "x",
    };
    const reports = getCapabilityStatuses(env);
    const ai = reports.filter((r) => r.category === "ai");
    expect(ai.length).toBeGreaterThan(0);
    expect(ai.every((r) => r.status === "degraded")).toBe(true);
    expect(ai.every((r) => r.missingEnv.includes("OPENAI_API_KEY"))).toBe(true);
  });

  it("treats the Replit integration key as satisfying AI capabilities", () => {
    const env: NodeJS.ProcessEnv = {
      SESSION_SECRET: "x",
      AI_INTEGRATIONS_OPENAI_API_KEY: "x",
      STRIPE_SECRET_KEY: "x",
      STRIPE_WEBHOOK_SECRET: "x",
    };
    const reports = getCapabilityStatuses(env);
    const ai = reports.filter((r) => r.category === "ai");
    expect(ai.length).toBeGreaterThan(0);
    expect(ai.every((r) => r.status === "ready")).toBe(true);
    expect(ai.every((r) => r.missingEnv.length === 0)).toBe(true);
  });

  it("marks billing degraded when Stripe env is missing", () => {
    const env: NodeJS.ProcessEnv = {
      SESSION_SECRET: "x",
      OPENAI_API_KEY: "x",
    };
    const reports = getCapabilityStatuses(env);
    const billing = reports.find((r) => r.id === "billing");
    expect(billing?.status).toBe("degraded");
    expect(billing?.missingEnv).toEqual([
      "STRIPE_SECRET_KEY",
      "STRIPE_WEBHOOK_SECRET",
    ]);
  });

  it("marks core capabilities disabled when their env is missing", () => {
    const env: NodeJS.ProcessEnv = {};
    const reports = getCapabilityStatuses(env);
    const auth = reports.find((r) => r.id === "auth");
    expect(auth?.status).toBe("disabled");
    expect(auth?.missingEnv).toContain("SESSION_SECRET");
  });
});
