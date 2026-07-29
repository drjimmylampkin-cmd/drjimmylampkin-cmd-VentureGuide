export type UserRole = "admin" | "developer" | "pro" | "user";

/**
 * Roles are assigned only by trusted provisioning, invitation, billing, or
 * administrative workflows. Email addresses are identity attributes and must
 * never imply authorization.
 */
export const ROLE_PERMISSIONS = {
  admin: {
    canManageUsers: true,
    canManageContent: true,
    canViewAnalytics: true,
    canManageSettings: true,
    canAccessPro: true,
  },
  developer: {
    canManageUsers: false,
    canManageContent: true,
    canViewAnalytics: true,
    canManageSettings: false,
    canAccessPro: true,
  },
  pro: {
    canManageUsers: false,
    canManageContent: false,
    canViewAnalytics: false,
    canManageSettings: false,
    canAccessPro: true,
  },
  user: {
    canManageUsers: false,
    canManageContent: false,
    canViewAnalytics: false,
    canManageSettings: false,
    canAccessPro: false,
  },
} as const;

export function hasPermission(
  role: UserRole,
  permission: keyof (typeof ROLE_PERMISSIONS)["admin"],
): boolean {
  return ROLE_PERMISSIONS[role]?.[permission] ?? false;
}

export function isProRole(role: string): boolean {
  return hasPermission(role as UserRole, "canAccessPro");
}
