import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { openApiSpec } from "../server/openapi";
import { routeContracts } from "../server/route-contracts";

describe("financing Pro enforcement contract", () => {
  it("server-gates both financing workspace prefixes", () => {
    const routesSource = readFileSync(
      new URL("../server/routes.ts", import.meta.url),
      "utf8",
    );
    expect(routesSource).toMatch(
      /"\/api\/user\/financing-recommendations"[\s\S]*"\/api\/user\/financing-alerts"[\s\S]*requireProAccess/,
    );
  });

  it("marks every financing workspace contract as Pro", () => {
    const contracts = routeContracts.filter(
      (contract) =>
        contract.feature === "funding" &&
        (contract.path.startsWith("/api/funding") ||
          contract.path.startsWith("/api/user/financing") ||
          contract.path === "/api/user/funding-profile"),
    );

    expect(contracts.length).toBeGreaterThanOrEqual(17);
    expect(contracts.every((contract) => contract.auth === "pro")).toBe(true);
    expect(contracts.every((contract) => contract.implemented)).toBe(true);
  });

  it("documents the protected financing workspace in OpenAPI", () => {
    const expectedPaths = [
      "/user/funding-profile",
      "/funding/recommendations",
      "/funding/re-evaluate",
      "/funding/eligibility",
      "/funding/calculator",
      "/funding/application-package",
      "/user/financing-recommendations",
      "/user/financing-recommendations/{id}",
      "/user/financing-alerts",
      "/user/financing-alerts/{id}",
      "/funding/directory",
    ];

    for (const path of expectedPaths) {
      expect(openApiSpec.paths?.[path]).toBeDefined();
    }
  });
});
