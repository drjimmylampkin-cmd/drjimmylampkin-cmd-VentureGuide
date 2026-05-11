#!/usr/bin/env tsx
import { readFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const REPO_ROOT = resolve(import.meta.dirname ?? __dirname, "..");
const ALLOWLIST_PATH = resolve(REPO_ROOT, "scripts/production-integrity-allowlist.json");

const PRODUCTION_SCAN_PATHS = [
  "client/src",
  "server",
  "shared",
  "mobile/src",
];

const SCAN_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx"]);
const SKIP_DIR_NAMES = new Set(["node_modules", "dist", "build", ".next", ".turbo", ".expo"]);
const TEST_FILE_RE = /\.(test|spec)\.(ts|tsx|js|jsx)$/;

interface AllowlistEntry {
  file: string;
  pattern?: string;
  reason: string;
}

interface Allowlist {
  version: number;
  patternExemptions: AllowlistEntry[];
  fileExemptions: AllowlistEntry[];
  routerMountExemptions: { name: string; reason: string }[];
  pageReachabilityExemptions: AllowlistEntry[];
  mobileScreenMountExemptions: AllowlistEntry[];
}

interface Finding {
  category: "pattern" | "empty-catch" | "unmounted-router" | "unreachable-page" | "unmounted-mobile-screen";
  file: string;
  line?: number;
  rule: string;
  message: string;
  snippet?: string;
}

// ── Glob helpers ─────────────────────────────────────────────────────────────

function globToRegex(glob: string): RegExp {
  // Convert shell-style glob to regex. Supports ** and *.
  let re = "^";
  let i = 0;
  while (i < glob.length) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      re += ".*";
      i += 2;
      if (glob[i] === "/") i += 1;
    } else if (c === "*") {
      re += "[^/]*";
      i += 1;
    } else if (c === "?") {
      re += "[^/]";
      i += 1;
    } else if (".+()|[]{}^$\\".includes(c)) {
      re += "\\" + c;
      i += 1;
    } else {
      re += c;
      i += 1;
    }
  }
  re += "$";
  return new RegExp(re);
}

function matchesGlob(filePath: string, glob: string): boolean {
  const normalized = filePath.split(sep).join("/");
  return globToRegex(glob).test(normalized);
}

function isFileExempt(filePath: string, exemptions: AllowlistEntry[]): AllowlistEntry | undefined {
  return exemptions.find((e) => matchesGlob(filePath, e.file));
}

function isPatternExempt(filePath: string, rule: string, exemptions: AllowlistEntry[]): boolean {
  return exemptions.some((e) => {
    if (!matchesGlob(filePath, e.file)) return false;
    if (!e.pattern) return true;
    return new RegExp(e.pattern).test(rule);
  });
}

// ── File walking ─────────────────────────────────────────────────────────────

async function* walk(dir: string): AsyncGenerator<string> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name)) continue;
      yield* walk(full);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

async function collectProductionFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  for (const dir of PRODUCTION_SCAN_PATHS) {
    const abs = join(root, dir);
    if (!existsSync(abs)) continue;
    for await (const f of walk(abs)) {
      const ext = f.slice(f.lastIndexOf("."));
      if (!SCAN_EXTENSIONS.has(ext)) continue;
      if (TEST_FILE_RE.test(f)) continue;
      files.push(f);
    }
  }
  return files;
}

// ── Comment / string context detection ──────────────────────────────────────

/**
 * Return the substring of `line` that lies inside a single-line comment, or
 * empty string if no `//` comment is present. Naive: ignores `//` that sits
 * inside a string literal on the same line.
 */
function extractLineComment(line: string): string {
  let inString: '"' | "'" | "`" | null = null;
  for (let i = 0; i < line.length - 1; i++) {
    const c = line[i];
    const prev = i > 0 ? line[i - 1] : "";
    if (inString) {
      if (c === inString && prev !== "\\") inString = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      inString = c;
      continue;
    }
    if (c === "/" && line[i + 1] === "/") {
      return line.slice(i + 2);
    }
  }
  return "";
}

/**
 * Mark each line of the file with whether it is inside a /* ... *​/ block.
 * Returns an array of booleans matching the input lines.
 */
function markBlockCommentLines(source: string): boolean[] {
  const lines = source.split("\n");
  const inBlock: boolean[] = [];
  let active = false;
  for (const line of lines) {
    let lineActive = active;
    let i = 0;
    while (i < line.length - 1) {
      if (!active && line[i] === "/" && line[i + 1] === "*") {
        active = true;
        lineActive = true;
        i += 2;
        continue;
      }
      if (active && line[i] === "*" && line[i + 1] === "/") {
        active = false;
        i += 2;
        continue;
      }
      i += 1;
    }
    inBlock.push(lineActive);
  }
  return inBlock;
}

// ── Pattern rules ────────────────────────────────────────────────────────────

interface PatternRule {
  id: string;
  description: string;
  regex: RegExp;
  // "any" = flag anywhere on the line; "comment" = flag only when occurrence
  // is inside a // or /* ... */ comment.
  scope: "any" | "comment";
}

const PATTERN_RULES: PatternRule[] = [
  { id: "todo", description: "TODO marker", regex: /\bTODO\b/, scope: "comment" },
  { id: "fixme", description: "FIXME marker", regex: /\bFIXME\b/, scope: "comment" },
  { id: "hack", description: "HACK marker", regex: /\bHACK\b/, scope: "comment" },
  { id: "xxx", description: "XXX marker", regex: /\bXXX\b/, scope: "comment" },
  { id: "not-implemented", description: "`not implemented` text", regex: /not[- ]implemented/i, scope: "any" },
  { id: "coming-soon", description: "`coming soon` text", regex: /coming\s+soon/i, scope: "comment" },
  { id: "placeholder-comment", description: "`placeholder` in comment", regex: /placeholder/i, scope: "comment" },
  { id: "stub-comment", description: "`stub`/`stubbed` in comment", regex: /\bstub(bed|s)?\b/i, scope: "comment" },
  { id: "mock-comment", description: "`mock`/`mocked` in comment", regex: /\bmock(ed|s|ing)?\b/i, scope: "comment" },
  { id: "fake-comment", description: "`fake` in comment", regex: /\bfake[ds]?\b/i, scope: "comment" },
  { id: "dummy", description: "`dummy` value", regex: /\bdummy\b/i, scope: "any" },
  { id: "simulated", description: "`simulated` behavior", regex: /\bsimulated\b/i, scope: "any" },
  { id: "throw-not-implemented", description: "throw 'not implemented'", regex: /throw\s+new\s+Error\(\s*['"`][^'"`]*not\s+implemented/i, scope: "any" },
  { id: "fake-ai", description: "fake AI response", regex: /fake\s+(ai|response|fallback|completion)/i, scope: "any" },
  { id: "fallback-ai", description: "fallback AI presented as real", regex: /fallback\s+(ai|completion|response)/i, scope: "comment" },
  { id: "math-random", description: "Math.random in production code", regex: /\bMath\.random\s*\(/, scope: "any" },
];

// ── Scanners ─────────────────────────────────────────────────────────────────

async function scanPatterns(files: string[], allowlist: Allowlist, root: string): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const abs of files) {
    const rel = relative(root, abs);
    if (isFileExempt(rel, allowlist.fileExemptions)) continue;

    let source: string;
    try {
      source = await readFile(abs, "utf8");
    } catch {
      continue;
    }

    const lines = source.split("\n");
    const inBlockComment = markBlockCommentLines(source);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineComment = extractLineComment(line);
      const isBlockComment = inBlockComment[i];

      for (const rule of PATTERN_RULES) {
        if (isPatternExempt(rel, rule.id, allowlist.patternExemptions)) continue;

        let hit = false;
        if (rule.scope === "any") {
          hit = rule.regex.test(line);
        } else {
          hit = (lineComment && rule.regex.test(lineComment)) ||
                (isBlockComment && rule.regex.test(line));
        }
        if (hit) {
          findings.push({
            category: "pattern",
            file: rel,
            line: i + 1,
            rule: rule.id,
            message: rule.description,
            snippet: line.trim().slice(0, 200),
          });
        }
      }
    }
  }
  return findings;
}

async function scanEmptyCatches(files: string[], allowlist: Allowlist, root: string): Promise<Finding[]> {
  const findings: Finding[] = [];
  // Match `catch (...) { <whitespace-and-comments-only> }`
  // We need to find the line number of the catch.
  const re = /catch\s*(?:\([^)]*\))?\s*\{([^{}]*)\}/g;
  for (const abs of files) {
    const rel = relative(root, abs);
    if (isFileExempt(rel, allowlist.fileExemptions)) continue;
    let source: string;
    try {
      source = await readFile(abs, "utf8");
    } catch {
      continue;
    }
    let m: RegExpExecArray | null;
    while ((m = re.exec(source)) !== null) {
      const body = m[1];
      // Strip whitespace and line/block comments from body
      const stripped = body
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "")
        .trim();
      if (stripped.length === 0) {
        const lineNumber = source.slice(0, m.index).split("\n").length;
        findings.push({
          category: "empty-catch",
          file: rel,
          line: lineNumber,
          rule: "empty-catch",
          message: "Empty/silent catch block — errors are being swallowed",
          snippet: m[0].split("\n")[0].trim().slice(0, 200),
        });
      }
    }
  }
  return findings;
}

// ── Mount verification ──────────────────────────────────────────────────────

async function scanUnmountedRouters(root: string, allowlist: Allowlist): Promise<Finding[]> {
  const findings: Finding[] = [];
  const routesDir = join(root, "server/routes");
  const routesFile = join(root, "server/routes.ts");
  if (!existsSync(routesDir) || !existsSync(routesFile)) return findings;

  const entries = await readdir(routesDir, { withFileTypes: true });
  const exported = new Map<string, string>(); // name -> file
  for (const e of entries) {
    if (!e.isFile()) continue;
    if (!e.name.endsWith(".ts") || TEST_FILE_RE.test(e.name)) continue;
    const filePath = join(routesDir, e.name);
    const source = await readFile(filePath, "utf8");
    const m = source.matchAll(/export\s+(?:async\s+)?function\s+(register[A-Z]\w*Routes)\b/g);
    for (const match of m) {
      exported.set(match[1], relative(root, filePath));
    }
  }

  const routesSource = await readFile(routesFile, "utf8");
  const mountedCalls = new Set<string>();
  for (const m of routesSource.matchAll(/\b(register[A-Z]\w*Routes)\s*\(/g)) {
    mountedCalls.add(m[1]);
  }

  const allowedNames = new Set(allowlist.routerMountExemptions.map((e) => e.name));
  for (const [name, file] of exported) {
    if (mountedCalls.has(name)) continue;
    if (allowedNames.has(name)) continue;
    findings.push({
      category: "unmounted-router",
      file,
      rule: "unmounted-router",
      message: `Exported router \`${name}\` is not mounted in server/routes.ts`,
    });
  }
  return findings;
}

async function scanUnreachablePages(root: string, allowlist: Allowlist): Promise<Finding[]> {
  const findings: Finding[] = [];
  const pagesDir = join(root, "client/src/pages");
  const appFile = join(root, "client/src/App.tsx");
  if (!existsSync(pagesDir) || !existsSync(appFile)) return findings;

  const appSource = await readFile(appFile, "utf8");
  // Lazy imports: import("@/pages/<name>")  AND  static: from "@/pages/<name>"
  const imported = new Set<string>();
  for (const m of appSource.matchAll(/["'`]@\/pages\/([\w./-]+?)["'`]/g)) {
    imported.add(m[1].replace(/\.(tsx|ts|jsx|js)$/, ""));
  }

  const entries = await readdir(pagesDir, { withFileTypes: true });
  for (const e of entries) {
    if (!e.isFile()) continue;
    if (!/\.(tsx|ts|jsx|js)$/.test(e.name)) continue;
    const stem = e.name.replace(/\.(tsx|ts|jsx|js)$/, "");
    const rel = relative(root, join(pagesDir, e.name));
    if (isFileExempt(rel, allowlist.pageReachabilityExemptions)) continue;
    if (imported.has(stem)) continue;
    findings.push({
      category: "unreachable-page",
      file: rel,
      rule: "unreachable-page",
      message: `Page \`${stem}\` is not imported by client/src/App.tsx`,
    });
  }
  return findings;
}

async function scanUnmountedMobileScreens(root: string, allowlist: Allowlist): Promise<Finding[]> {
  const findings: Finding[] = [];
  const screensDir = join(root, "mobile/src/screens");
  const navDir = join(root, "mobile/src/navigation");
  if (!existsSync(screensDir) || !existsSync(navDir)) return findings;

  // Aggregate imports from every file in the navigation dir
  const navEntries = await readdir(navDir, { withFileTypes: true });
  const imported = new Set<string>();
  for (const e of navEntries) {
    if (!e.isFile()) continue;
    if (!/\.(tsx|ts|jsx|js)$/.test(e.name)) continue;
    const source = await readFile(join(navDir, e.name), "utf8");
    for (const m of source.matchAll(/from\s+["'`]\.\.\/screens\/([\w./-]+?)["'`]/g)) {
      imported.add(m[1].replace(/\.(tsx|ts|jsx|js)$/, ""));
    }
  }

  const entries = await readdir(screensDir, { withFileTypes: true });
  for (const e of entries) {
    if (!e.isFile()) continue;
    if (!/\.(tsx|ts|jsx|js)$/.test(e.name)) continue;
    const stem = e.name.replace(/\.(tsx|ts|jsx|js)$/, "");
    const rel = relative(root, join(screensDir, e.name));
    if (isFileExempt(rel, allowlist.mobileScreenMountExemptions)) continue;
    if (imported.has(stem)) continue;
    findings.push({
      category: "unmounted-mobile-screen",
      file: rel,
      rule: "unmounted-mobile-screen",
      message: `Mobile screen \`${stem}\` is not imported by mobile/src/navigation/`,
    });
  }
  return findings;
}

// ── Orchestrator ─────────────────────────────────────────────────────────────

export interface RunOptions {
  root?: string;
  allowlistPath?: string;
  checks?: Array<"patterns" | "empty-catch" | "routes" | "pages" | "screens">;
}

export interface RunResult {
  findings: Finding[];
  byCategory: Record<string, number>;
}

export async function runIntegrityChecks(options: RunOptions = {}): Promise<RunResult> {
  const root = options.root ?? REPO_ROOT;
  const allowlistPath = options.allowlistPath ?? ALLOWLIST_PATH;
  const checks = new Set(options.checks ?? ["patterns", "empty-catch", "routes", "pages", "screens"]);

  let allowlist: Allowlist;
  try {
    const raw = await readFile(allowlistPath, "utf8");
    allowlist = JSON.parse(raw);
  } catch {
    allowlist = {
      version: 1,
      patternExemptions: [],
      fileExemptions: [],
      routerMountExemptions: [],
      pageReachabilityExemptions: [],
      mobileScreenMountExemptions: [],
    };
  }

  const findings: Finding[] = [];
  const files = await collectProductionFiles(root);

  if (checks.has("patterns")) {
    findings.push(...(await scanPatterns(files, allowlist, root)));
  }
  if (checks.has("empty-catch")) {
    findings.push(...(await scanEmptyCatches(files, allowlist, root)));
  }
  if (checks.has("routes")) {
    findings.push(...(await scanUnmountedRouters(root, allowlist)));
  }
  if (checks.has("pages")) {
    findings.push(...(await scanUnreachablePages(root, allowlist)));
  }
  if (checks.has("screens")) {
    findings.push(...(await scanUnmountedMobileScreens(root, allowlist)));
  }

  const byCategory: Record<string, number> = {};
  for (const f of findings) {
    byCategory[f.category] = (byCategory[f.category] ?? 0) + 1;
  }
  return { findings, byCategory };
}

function formatFindings(findings: Finding[]): string {
  if (findings.length === 0) return "[ok] No production-integrity violations found.\n";
  const lines: string[] = [];
  const grouped = new Map<string, Finding[]>();
  for (const f of findings) {
    if (!grouped.has(f.category)) grouped.set(f.category, []);
    grouped.get(f.category)!.push(f);
  }
  for (const [cat, items] of grouped) {
    lines.push(`\n── ${cat} (${items.length}) ──`);
    for (const f of items) {
      const loc = f.line ? `${f.file}:${f.line}` : f.file;
      lines.push(`  ${loc}  [${f.rule}]  ${f.message}`);
      if (f.snippet) lines.push(`    ${f.snippet}`);
    }
  }
  lines.push(`\nTotal: ${findings.length} violation(s).`);
  return lines.join("\n") + "\n";
}

async function main() {
  const args = process.argv.slice(2);
  const checks: RunOptions["checks"] = [];
  if (args.includes("--patterns")) checks.push("patterns");
  if (args.includes("--empty-catch")) checks.push("empty-catch");
  if (args.includes("--routes")) checks.push("routes", "pages", "screens");
  const result = await runIntegrityChecks(checks.length ? { checks } : {});
  process.stdout.write(formatFindings(result.findings));
  if (result.findings.length > 0) {
    process.exit(1);
  }
}

const isDirectExec = typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("check-production-integrity.ts");

if (isDirectExec) {
  main().catch((err) => {
    console.error(err);
    process.exit(2);
  });
}
