import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SUPPORT_SOURCE = readFileSync(
  resolve(process.cwd(), "server/routes/auth.ts"),
  "utf8",
);
const HARDENED_SOURCE = readFileSync(
  resolve(process.cwd(), "server/routes/auth-hardening.ts"),
  "utf8",
);

describe("admin auth routes — DB-backed authorization", () => {
  it("/api/users is mounted with requireAdminOrDeveloper", () => {
    const block = SUPPORT_SOURCE.match(
      /app\.get\(\s*"\/api\/users"[\s\S]*?\}\s*,\s*\)\s*;/,
    );
    expect(block).not.toBeNull();
    expect(block![0]).toContain("requireAdminOrDeveloper");
    expect(block![0]).not.toContain("session as any)?.userRole");
  });

  it("/api/auth/password-reset-preview uses the canonical staff guard", () => {
    const block = HARDENED_SOURCE.match(
      /app\.get\(\s*"\/api\/auth\/password-reset-preview"[\s\S]*?\}\s*,\s*\)\s*;/,
    );
    expect(block).not.toBeNull();
    expect(block![0]).toContain("requireAdminOrDeveloper");
    expect(block![0]).not.toContain("session as any)?.userRole");
  });

  it("does not leave stale session-role admin checks in either auth file", () => {
    const stale = `${SUPPORT_SOURCE}\n${HARDENED_SOURCE}`
      .split("\n")
      .filter(
        (line) =>
          line.includes("hasPermission") &&
          line.includes("canManageUsers"),
      );
    expect(stale).toEqual([]);
  });
});
