import express from "express";
import { describe, expect, it } from "vitest";
import { currentUsagePeriod, getToolUsageIdentity } from "../server/services/tool-usage.service";

describe("tool usage service — pure helpers", () => {
  it("computes the period as YYYY-MM", () => {
    const period = currentUsagePeriod(new Date("2026-05-29T12:00:00Z"));
    expect(period).toBe("2026-05");
  });

  it("uses the request ip as the anonymous key for unauthenticated users", () => {
    const req = { ip: "203.0.113.7" } as unknown as express.Request;
    const identity = getToolUsageIdentity(req, null);
    expect(identity).toEqual({ userId: null, anonymousKey: "203.0.113.7" });
  });

  it("clears the anonymous key when a user is signed in", () => {
    const req = { ip: "203.0.113.7" } as unknown as express.Request;
    const identity = getToolUsageIdentity(req, "user_42");
    expect(identity).toEqual({ userId: "user_42", anonymousKey: null });
  });

  it("falls back to 'unknown' when ip is missing", () => {
    const req = {} as unknown as express.Request;
    const identity = getToolUsageIdentity(req, null);
    expect(identity).toEqual({ userId: null, anonymousKey: "unknown" });
  });
});
