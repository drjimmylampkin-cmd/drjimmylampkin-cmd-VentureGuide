import { describe, it, expect } from "vitest";
import { hasPermission, ROLE_PERMISSIONS } from "../roleConfig";

describe("ROLE_PERMISSIONS", () => {
  it("defines permissions for all roles", () => {
    const roles = ["admin", "developer", "pro", "user"] as const;
    for (const role of roles) {
      expect(ROLE_PERMISSIONS[role]).toBeDefined();
    }
  });

  it("admin has all management permissions", () => {
    expect(ROLE_PERMISSIONS.admin.canManageUsers).toBe(true);
    expect(ROLE_PERMISSIONS.admin.canManageContent).toBe(true);
    expect(ROLE_PERMISSIONS.admin.canManagePayments).toBe(true);
    expect(ROLE_PERMISSIONS.admin.canAuditLogs).toBe(true);
    expect(ROLE_PERMISSIONS.admin.canAccessAdminPanel).toBe(true);
  });

  it("developer has content access but no payment/audit access", () => {
    expect(ROLE_PERMISSIONS.developer.canManageContent).toBe(true);
    expect(ROLE_PERMISSIONS.developer.canManagePayments).toBe(false);
    expect(ROLE_PERMISSIONS.developer.canAuditLogs).toBe(false);
  });

  it("user has no elevated permissions", () => {
    const userPerms = ROLE_PERMISSIONS.user;
    for (const [_key, value] of Object.entries(userPerms)) {
      expect(value).toBe(false);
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

  it("grants admin canManagePayments", () => {
    expect(hasPermission("admin", "canManagePayments")).toBe(true);
  });

  it("grants admin canAuditLogs", () => {
    expect(hasPermission("admin", "canAuditLogs")).toBe(true);
  });

  it("grants developer canManageContent", () => {
    expect(hasPermission("developer", "canManageContent")).toBe(true);
  });

  it("denies developer canManageUsers", () => {
    expect(hasPermission("developer", "canManageUsers")).toBe(false);
  });

  it("denies developer canManagePayments", () => {
    expect(hasPermission("developer", "canManagePayments")).toBe(false);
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

  it("returns false for unknown permission on valid role", () => {
    expect(hasPermission("admin", "unknownPerm" as any)).toBe(false);
  });
});
