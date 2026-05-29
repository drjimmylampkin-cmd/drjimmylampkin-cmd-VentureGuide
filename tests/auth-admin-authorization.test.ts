import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SOURCE = readFileSync(
  resolve(__dirname, "..", "server/routes/auth.ts"),
  "utf8",
);

/**
 * Regression guards for the audit P0-1 finding.
 *
 * /api/users and /api/auth/password-reset-preview previously gated on
 * (req.session as any).userRole, which is set at login and NEVER
 * re-checked. A role downgrade in the DB had no effect on the session
 * until the cookie expired — privilege drift.
 *
 * Both routes must now go through requireAdminOrDeveloper, which
 * re-reads the role from the users table on every call.
 *
 * Source-string verification is the tightest guard available without
 * spinning up a real session store in a unit test.
 */
describe("admin auth routes — DB-backed authorization", () => {
  it("/api/users is mounted with requireAdminOrDeveloper", () => {
    const block = SOURCE.match(
      /app\.get\(\s*"\/api\/users"[\s\S]*?\}\s*,\s*\)\s*;/,
    );
    expect(block).not.toBeNull();
    expect(block![0]).toContain("requireAdminOrDeveloper");
    expect(block![0]).not.toContain("session as any)?.userRole");
  });

  it("/api/auth/password-reset-preview is mounted with requireAdminOrDeveloper", () => {
    const block = SOURCE.match(
      /app\.get\(\s*"\/api\/auth\/password-reset-preview"[\s\S]*?\}\s*,\s*\)\s*;/,
    );
    expect(block).not.toBeNull();
    expect(block![0]).toContain("requireAdminOrDeveloper");
    expect(block![0]).not.toContain("session as any)?.userRole");
  });

  it("does not leave stale session-role admin checks in the file", () => {
    // hasPermission(...) used to be the legacy path; if it reappears
    // inside a privileged route, this guard trips.
    const lines = SOURCE.split("\n");
    const stale = lines.filter(
      (line) =>
        line.includes("hasPermission") &&
        line.includes("canManageUsers"),
    );
    expect(stale).toEqual([]);
  });
});
