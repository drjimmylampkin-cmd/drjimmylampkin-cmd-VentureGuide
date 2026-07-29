import { describe, expect, it } from "vitest";
import { routeContracts } from "../server/route-contracts";

describe("route contracts", () => {
  it("has no unimplemented route contracts", () => {
    const missing = routeContracts.filter((route) => !route.implemented);
    expect(missing).toEqual([]);
  });

  it("has unique method/path pairs", () => {
    const keys = routeContracts.map((route) => `${route.method} ${route.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("uses only HTTP methods that map to Express verbs", () => {
    const allowed = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
    for (const route of routeContracts) {
      expect(allowed.has(route.method)).toBe(true);
    }
  });

  it("requires every route to have an auth policy", () => {
    const policies = new Set([
      "public",
      "user",
      "pro",
      "admin",
      "developer",
    ]);
    for (const route of routeContracts) {
      expect(policies.has(route.auth)).toBe(true);
    }
  });

  it("does not contain client-used routes that are unimplemented", () => {
    const drift = routeContracts.filter(
      (route) => route.clientUsed && !route.implemented,
    );
    expect(drift).toEqual([]);
  });

  it("includes the routes the web client SDK calls", () => {
    const keys = new Set(
      routeContracts.map((route) => `${route.method} ${route.path}`),
    );
    // These four are referenced from client/src/lib/api.ts and dashboard.tsx.
    expect(keys.has("POST /api/agents/funding/refresh")).toBe(true);
    expect(keys.has("POST /api/agents/resources/refresh")).toBe(true);
    expect(keys.has("POST /api/agents/compliance/refresh")).toBe(true);
    expect(keys.has("GET /api/user/documents")).toBe(true);
    expect(keys.has("DELETE /api/user/documents/:id")).toBe(true);
  });

  it("marks paid formation and funding engines as Pro-only", () => {
    const contracts = new Map(
      routeContracts.map((route) => [
        `${route.method} ${route.path}`,
        route.auth,
      ]),
    );
    expect(contracts.get("POST /api/formation/plan")).toBe("pro");
    expect(contracts.get("GET /api/formation/filings")).toBe("pro");
    expect(contracts.get("GET /api/funding/eligibility")).toBe("pro");
  });
});
