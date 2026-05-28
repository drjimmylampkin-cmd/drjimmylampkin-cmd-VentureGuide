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
});
