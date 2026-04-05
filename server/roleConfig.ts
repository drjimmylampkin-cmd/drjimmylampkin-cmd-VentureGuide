export type UserRole = 'admin' | 'developer' | 'pro' | 'user';

export const ROLE_PERMISSIONS = {
  admin: {
    canManageUsers: true,
    canManageContent: true,
    canViewAnalytics: true,
    canManageSettings: true,
    canAccessPro: true,
    canManagePayments: true,
    canAuditLogs: true,
    canAccessAdminPanel: true,
  },
  developer: {
    canManageUsers: false,
    canManageContent: true,
    canViewAnalytics: true,
    canManageSettings: false,
    canAccessPro: true,
    canManagePayments: false,
    canAuditLogs: false,
    canAccessAdminPanel: false,
  },
  pro: {
    canManageUsers: false,
    canManageContent: false,
    canViewAnalytics: false,
    canManageSettings: false,
    canAccessPro: true,
    canManagePayments: false,
    canAuditLogs: false,
    canAccessAdminPanel: false,
  },
  user: {
    canManageUsers: false,
    canManageContent: false,
    canViewAnalytics: false,
    canManageSettings: false,
    canAccessPro: false,
    canManagePayments: false,
    canAuditLogs: false,
    canAccessAdminPanel: false,
  },
};

export function hasPermission(role: UserRole, permission: keyof typeof ROLE_PERMISSIONS.admin): boolean {
  if (!ROLE_PERMISSIONS[role]) {
    return false;
  }
  return ROLE_PERMISSIONS[role]?.[permission] ?? false;
}
