import { describe, it, expect } from "vitest";
import { hasPermission, ROLE_PERMISSIONS } from "../roleConfig";

describe("ROLE_PERMISSIONS", () => {
  it("defines permissions for all roles", () => {
    const roles = ["admin", "developer", "pro", "user"] as const;
    for (const role of roles) {
      expect(ROLE_PERMISSIONS[role]).toBeDefined();
    }
  });
});

describe("hasPermission", () => {
  it("grants admin canManageUsers", () => {
    expect(hasPermission("admin", "canManageUsers")).toBe(true);
  });

  it("grants admin canManageContent", () => {
    expect(hasPermission("admin", "canManageContent")).toBe(true);
  });

  it("grants developer canManageContent", () => {
    expect(hasPermission("developer", "canManageContent")).toBe(true);
  });

  it("denies developer canManageUsers", () => {
    expect(hasPermission("developer", "canManageUsers")).toBe(false);
  });

  it("grants pro canAccessPro", () => {
    expect(hasPermission("pro", "canAccessPro")).toBe(true);
  });

  it("denies pro canManageUsers", () => {
    expect(hasPermission("pro", "canManageUsers")).toBe(false);
  });

  it("denies user canAccessPro", () => {
    expect(hasPermission("user", "canAccessPro")).toBe(false);
  });

  it("denies user canManageContent", () => {
    expect(hasPermission("user", "canManageContent")).toBe(false);
  });

  it("returns false for an unknown role", () => {
    expect(hasPermission("unknown" as any, "canManageUsers")).toBe(false);
  });
});
