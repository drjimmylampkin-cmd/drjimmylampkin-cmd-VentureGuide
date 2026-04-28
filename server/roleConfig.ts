export type UserRole = 'admin' | 'developer' | 'pro' | 'user';

export const EMAIL_ROLE_ASSIGNMENTS: Record<string, UserRole> = {
  'jimmy.lampkin@ravdevtech.com': 'developer',
  'bts@ravdevtech.com': 'admin',
  'admin187@ravdevtech.com': 'user',
};

export function getRoleByEmail(email: string): UserRole {
  const normalizedEmail = email.toLowerCase();
  return EMAIL_ROLE_ASSIGNMENTS[normalizedEmail] || 'user';
}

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
};

export function hasPermission(role: UserRole, permission: keyof typeof ROLE_PERMISSIONS.admin): boolean {
  return ROLE_PERMISSIONS[role]?.[permission] ?? false;
}

export function isProRole(role: string): boolean {
  return hasPermission(role as UserRole, "canAccessPro");
}
