import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { openApiSpec } from "../server/openapi";

const REPO_ROOT = resolve(__dirname, "..");
const EXTRA_ROUTE_FILES = [
  "server/routes.ts",
  "server/replit_integrations/image/routes.ts",
];

/**
 * Every module under server/routes is enumerated instead of being listed by
 * hand: a hand-maintained list silently stopped covering newer route modules
 * such as auth-hardening and organizations.
 */
async function routeFiles(): Promise<string[]> {
  const entries = await readdir(join(REPO_ROOT, "server/routes"));
  return [
    ...EXTRA_ROUTE_FILES,
    ...entries
      .filter((entry) => entry.endsWith(".ts") && !entry.endsWith(".test.ts"))
      .map((entry) => `server/routes/${entry}`),
  ];
}

const ROUTE_LITERAL_RE =
  /app\.(get|post|put|delete|patch)\s*\(\s*["'`]([^"'`]+)["'`]/g;

interface RouteDefinition {
  method: string;
  path: string;
}

async function extractActualRoutes(): Promise<RouteDefinition[]> {
  const found: RouteDefinition[] = [];
  for (const rel of await routeFiles()) {
    const abs = join(REPO_ROOT, rel);
    let source: string;
    try {
      source = await readFile(abs, "utf8");
    } catch {
      continue;
    }
    for (const match of source.matchAll(ROUTE_LITERAL_RE)) {
      const method = match[1].toLowerCase();
      const path = match[2];
      if (!path.startsWith("/api/")) continue;
      found.push({ method, path: path.replace(/^\/api/, "") });
    }
  }
  return found;
}

function listDocumentedRoutes(): RouteDefinition[] {
  const result: RouteDefinition[] = [];
  for (const [path, item] of Object.entries(openApiSpec.paths ?? {})) {
    if (!item) continue;
    for (const method of ["get", "post", "put", "delete", "patch"] as const) {
      if (method in item) {
        result.push({ method, path });
      }
    }
  }
  return result;
}

// Convert /api/foo/:id-style paths to /foo/{id} so they line up with OpenAPI.
function toOpenApiPath(expressPath: string): string {
  return expressPath.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}

describe("OpenAPI coverage", () => {
  it("documents every Express route", async () => {
    const actual = await extractActualRoutes();
    const documented = new Set(
      listDocumentedRoutes().map((r) => `${r.method} ${r.path}`),
    );

    const missing: string[] = [];
    for (const route of actual) {
      const key = `${route.method} ${toOpenApiPath(route.path)}`;
      if (!documented.has(key)) {
        missing.push(key);
      }
    }

    if (missing.length > 0) {
      console.error(
        `Routes registered in code but missing from server/openapi.ts:\n${missing
          .sort()
          .map((m) => `  - ${m}`)
          .join("\n")}`,
      );
    }
    expect(missing).toEqual([]);
  });

  it("does not document routes that no longer exist in code", async () => {
    const actual = new Set(
      (await extractActualRoutes()).map(
        (r) => `${r.method} ${toOpenApiPath(r.path)}`,
      ),
    );

    const orphaned: string[] = [];
    for (const route of listDocumentedRoutes()) {
      const key = `${route.method} ${route.path}`;
      if (!actual.has(key)) {
        orphaned.push(key);
      }
    }

    if (orphaned.length > 0) {
      console.error(
        `Documented in OpenAPI spec but not found as Express route:\n${orphaned
          .sort()
          .map((m) => `  - ${m}`)
          .join("\n")}`,
      );
    }
    expect(orphaned).toEqual([]);
  });
});
