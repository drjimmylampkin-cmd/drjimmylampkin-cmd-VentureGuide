import { describe, expect, it } from "vitest";
import { routeContracts } from "../server/route-contracts";
import { openApiSpec } from "../server/openapi";

function toOpenApiPath(path: string): string {
  return path.replace(/^\/api/, "").replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}

describe("OpenAPI route-contract completeness", () => {
  it("documents every implemented production route except Swagger UI itself", () => {
    const paths =
      (openApiSpec as { paths?: Record<string, unknown> }).paths ?? {};

    const missing = routeContracts
      .filter((contract) => contract.implemented)
      .filter((contract) => contract.path !== "/docs")
      .filter((contract) => !paths[toOpenApiPath(contract.path)])
      .map((contract) => `${contract.method} ${contract.path}`);

    expect(missing).toEqual([]);
  });
});
