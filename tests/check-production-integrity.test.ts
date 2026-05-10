import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runIntegrityChecks } from "../scripts/check-production-integrity";

interface FixtureFile {
  path: string;
  content: string;
}

async function makeFixtureRoot(files: FixtureFile[]): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "integrity-fixture-"));
  for (const f of files) {
    const abs = join(root, f.path);
    const dir = abs.slice(0, abs.lastIndexOf("/"));
    await mkdir(dir, { recursive: true });
    await writeFile(abs, f.content, "utf8");
  }
  return root;
}

async function writeAllowlist(root: string, body: Record<string, unknown>): Promise<string> {
  const p = join(root, "allowlist.json");
  await writeFile(p, JSON.stringify(body), "utf8");
  return p;
}

const EMPTY_ALLOWLIST = {
  version: 1,
  patternExemptions: [],
  fileExemptions: [],
  routerMountExemptions: [],
  pageReachabilityExemptions: [],
  mobileScreenMountExemptions: [],
};

describe("production-integrity scanner — patterns", () => {
  it("flags TODO in single-line comments", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "// TODO: finish this\nexport const x = 1;\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.some((f) => f.rule === "todo")).toBe(true);
  });

  it("does NOT flag TODO when it appears inside a string literal", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "export const msg = \"see TODO in tickets\";\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.filter((f) => f.rule === "todo")).toHaveLength(0);
  });

  it("flags FIXME inside a block comment", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "/*\n * FIXME: revisit this\n */\nexport const x = 1;\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.some((f) => f.rule === "fixme")).toBe(true);
  });

  it("flags `not implemented` anywhere (even in code)", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "throw new Error(\"feature is not implemented yet\");\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.some((f) => f.rule === "not-implemented" || f.rule === "throw-not-implemented")).toBe(true);
  });

  it("flags Math.random anywhere", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "export const r = Math.random();\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.some((f) => f.rule === "math-random")).toBe(true);
  });

  it("does NOT flag `placeholder` when used as a form-field prop value (string literal)", async () => {
    const root = await makeFixtureRoot([
      { path: "client/src/x.tsx", content: "export const f = { placeholder: \"e.g., Acme LLC\" };\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.filter((f) => f.rule === "placeholder-comment")).toHaveLength(0);
  });

  it("flags `placeholder` when it appears in a comment", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "// placeholder for the real impl\nexport const x = 1;\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.some((f) => f.rule === "placeholder-comment")).toBe(true);
  });

  it("skips test files automatically", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.test.ts", content: "// TODO: test more cases\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings).toHaveLength(0);
  });

  it("respects allowlist file-only exemption", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "// TODO: ignore in this file\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, {
      ...EMPTY_ALLOWLIST,
      fileExemptions: [{ file: "server/x.ts", reason: "test fixture" }],
    });
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings).toHaveLength(0);
  });

  it("respects allowlist pattern-id + file glob exemption", async () => {
    const root = await makeFixtureRoot([
      { path: "client/src/components/skel.tsx", content: "export const w = Math.random();\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, {
      ...EMPTY_ALLOWLIST,
      patternExemptions: [
        { file: "client/src/components/**", pattern: "math-random", reason: "skeleton seed" },
      ],
    });
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["patterns"] });
    expect(findings.filter((f) => f.rule === "math-random")).toHaveLength(0);
  });
});

describe("production-integrity scanner — empty catch", () => {
  it("flags `catch {}` truly empty body", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "export function f() { try { } catch {} }\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["empty-catch"] });
    expect(findings.some((f) => f.rule === "empty-catch")).toBe(true);
  });

  it("flags `catch (e) { /* comment only */ }` as silent swallowing", async () => {
    const root = await makeFixtureRoot([
      { path: "server/x.ts", content: "export function f() { try { } catch (e) { /* ignore */ } }\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["empty-catch"] });
    expect(findings.some((f) => f.rule === "empty-catch")).toBe(true);
  });

  it("does NOT flag catch with a real statement", async () => {
    const root = await makeFixtureRoot([
      {
        path: "server/x.ts",
        content: "export function f() { try { } catch (e) { console.warn('x', e); } }\n",
      },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["empty-catch"] });
    expect(findings.filter((f) => f.rule === "empty-catch")).toHaveLength(0);
  });
});

describe("production-integrity scanner — route mounting", () => {
  it("flags an exported router that is never mounted", async () => {
    const root = await makeFixtureRoot([
      {
        path: "server/routes.ts",
        content:
          'import { registerFooRoutes } from "./routes/foo";\nexport function r(app: any){ registerFooRoutes(app); }\n',
      },
      {
        path: "server/routes/foo.ts",
        content: "export function registerFooRoutes(app: any) { app.get('/foo', () => {}); }\n",
      },
      {
        path: "server/routes/bar.ts",
        content: "export function registerBarRoutes(app: any) { app.get('/bar', () => {}); }\n",
      },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["routes"] });
    expect(findings.some((f) => f.rule === "unmounted-router" && f.message.includes("registerBarRoutes"))).toBe(true);
    expect(findings.some((f) => f.rule === "unmounted-router" && f.message.includes("registerFooRoutes"))).toBe(false);
  });
});

describe("production-integrity scanner — page reachability", () => {
  it("flags a page not imported by App.tsx", async () => {
    const root = await makeFixtureRoot([
      {
        path: "client/src/App.tsx",
        content: 'const Home = lazy(() => import("@/pages/home"));\n',
      },
      { path: "client/src/pages/home.tsx", content: "export default function Home() { return null; }\n" },
      { path: "client/src/pages/orphan.tsx", content: "export default function Orphan() { return null; }\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["pages"] });
    expect(findings.some((f) => f.rule === "unreachable-page" && f.file.includes("orphan"))).toBe(true);
    expect(findings.some((f) => f.rule === "unreachable-page" && f.file.includes("home"))).toBe(false);
  });

  it("respects page allowlist for catch-all pages", async () => {
    const root = await makeFixtureRoot([
      { path: "client/src/App.tsx", content: "const x = 1;\n" },
      { path: "client/src/pages/not-found.tsx", content: "export default function NF() { return null; }\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, {
      ...EMPTY_ALLOWLIST,
      pageReachabilityExemptions: [{ file: "client/src/pages/not-found.tsx", reason: "catch-all" }],
    });
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["pages"] });
    expect(findings.filter((f) => f.rule === "unreachable-page")).toHaveLength(0);
  });
});

describe("production-integrity scanner — mobile screen mounting", () => {
  it("flags a screen not imported by the navigation directory", async () => {
    const root = await makeFixtureRoot([
      {
        path: "mobile/src/navigation/RootNavigator.tsx",
        content:
          'import HomeScreen from "../screens/HomeScreen";\nexport default function R(){ return null; }\n',
      },
      { path: "mobile/src/screens/HomeScreen.tsx", content: "export default () => null;\n" },
      { path: "mobile/src/screens/HiddenScreen.tsx", content: "export default () => null;\n" },
    ]);
    const allowlistPath = await writeAllowlist(root, EMPTY_ALLOWLIST);
    const { findings } = await runIntegrityChecks({ root, allowlistPath, checks: ["screens"] });
    expect(findings.some((f) => f.rule === "unmounted-mobile-screen" && f.file.includes("HiddenScreen"))).toBe(true);
    expect(findings.some((f) => f.rule === "unmounted-mobile-screen" && f.file.includes("HomeScreen"))).toBe(false);
  });
});

describe("production-integrity scanner — actual repo state", () => {
  it("reports zero violations against the live repository", async () => {
    const { findings } = await runIntegrityChecks();
    if (findings.length > 0) {
      console.error("Unexpected violations:", findings);
    }
    expect(findings).toHaveLength(0);
  }, 30_000);
});
