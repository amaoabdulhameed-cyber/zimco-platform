/**
 * Utility functions for Staff multi-dashboard permissions, routing, and authorization.
 */

export type DashboardPermission =
  | 'members'
  | 'bursary'
  | 'loans'
  | 'audit'
  | 'support'
  | 'staff'
  | 'settings';

export type DashboardIconHint =
  | 'Users'
  | 'FileSpreadsheet'
  | 'CreditCard'
  | 'ClipboardCheck'
  | 'Headphones'
  | 'UserCog'
  | 'Settings';

export interface DashboardPermissionOption {
  key: DashboardPermission;
  label: string;
  shortLabel: string;
  description: string;
  route: string;
  icon: DashboardIconHint;
}

export const DASHBOARD_PERMISSION_OPTIONS: DashboardPermissionOption[] = [
  {
    key: 'members',
    label: 'Member Database',
    shortLabel: 'Members',
    description: 'View and manage cooperative member profiles, accounts, and records.',
    route: '/admin/members',
    icon: 'Users',
  },
  {
    key: 'bursary',
    label: 'Bursary Operations',
    shortLabel: 'Bursary',
    description: 'Import payroll schedules, edit deductions, and post monthly remittances.',
    route: '/admin/bursary',
    icon: 'FileSpreadsheet',
  },
  {
    key: 'loans',
    label: 'Loans & Credit',
    shortLabel: 'Loans',
    description: 'Review loan applications, track repayments, and manage active portfolios.',
    route: '/admin/loans',
    icon: 'CreditCard',
  },
  {
    key: 'audit',
    label: 'Audit & Compliance',
    shortLabel: 'Audit',
    description: 'Inspect system audit trails, financial ledgers, and compliance reports.',
    route: '/admin/audit',
    icon: 'ClipboardCheck',
  },
  {
    key: 'support',
    label: 'Member Support',
    shortLabel: 'Support',
    description: 'Handle member inquiries, service tickets, and resolution queues.',
    route: '/admin/support',
    icon: 'Headphones',
  },
  {
    key: 'staff',
    label: 'Staff & Access Control',
    shortLabel: 'Staff',
    description: 'Provision staff accounts, manage roles, and assign dashboard permissions.',
    route: '/admin/staff',
    icon: 'UserCog',
  },
  {
    key: 'settings',
    label: 'System Settings',
    shortLabel: 'Settings',
    description: 'Configure cooperative policies, thresholds, and portal preferences.',
    route: '/admin/settings',
    icon: 'Settings',
  },
];

export const ALL_DASHBOARD_PERMISSIONS: DashboardPermission[] =
  DASHBOARD_PERMISSION_OPTIONS.map((opt) => opt.key);

const VALID_PERMISSION_SET = new Set<string>(ALL_DASHBOARD_PERMISSIONS);

const ROUTE_PRIORITY: DashboardPermission[] = [
  'staff',
  'members',
  'bursary',
  'loans',
  'audit',
  'support',
  'settings',
];

export function isAdminRole(role?: string | null): boolean {
  const normalized = (role || '').toLowerCase().trim();
  return (
    normalized.includes('admin') ||
    normalized.includes('administrator') ||
    normalized === 'superadmin'
  );
}

/**
 * Filters and deduplicates an unknown value into a clean DashboardPermission array.
 */
export function normalizeDashboardPermissions(raw: unknown): DashboardPermission[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<DashboardPermission>();
  for (const item of raw) {
    if (typeof item === 'string') {
      const key = item.toLowerCase().trim();
      if (VALID_PERMISSION_SET.has(key)) {
        seen.add(key as DashboardPermission);
      }
    }
  }
  return Array.from(seen);
}

/**
 * Returns default dashboard permissions for legacy single-role accounts.
 */
export function getDefaultPermissionsForRole(role: string): DashboardPermission[] {
  const normalized = (role || '').toLowerCase().trim();

  if (isAdminRole(normalized)) {
    return [...ALL_DASHBOARD_PERMISSIONS];
  }
  if (normalized.includes('bursary')) {
    return ['bursary', 'members'];
  }
  if (normalized.includes('loan') || normalized.includes('credit')) {
    return ['loans', 'members'];
  }
  if (normalized.includes('audit')) {
    return ['audit', 'members'];
  }
  if (normalized.includes('support') || normalized.includes('helpdesk')) {
    return ['support', 'members'];
  }
  if (normalized.includes('staff')) {
    return ['staff'];
  }

  return [];
}

const SUPER_ADMIN_EMAIL = 'admin@zimco.org';

function isProtectedSuperAdmin(staff: any): boolean {
  const email = String(staff?.email || '').toLowerCase().trim();
  return email === SUPER_ADMIN_EMAIL;
}

/**
 * Resolves the effective permissions list for a staff object.
 * - Super-admin (`admin@zimco.org`) always retains all 7 permissions for recovery safety.
 * - Explicit `permissions` array takes precedence when present (even for staff with role='Admin').
 * - Missing `permissions` falls back to `getDefaultPermissionsForRole(staff.role)`.
 */
export function getStaffPermissions(staff: any): DashboardPermission[] {
  if (!staff) return [];

  if (isProtectedSuperAdmin(staff)) {
    return [...ALL_DASHBOARD_PERMISSIONS];
  }

  if (Array.isArray(staff.permissions)) {
    return normalizeDashboardPermissions(staff.permissions);
  }

  const role = String(staff.role || staff.roleType || '');
  return getDefaultPermissionsForRole(role);
}

/**
 * Checks whether a staff object can access a given dashboard key.
 */
export function hasDashboardPermission(staff: any, permission: DashboardPermission): boolean {
  if (!staff) return false;

  if (isProtectedSuperAdmin(staff)) {
    return true;
  }

  if (Array.isArray(staff.permissions)) {
    return normalizeDashboardPermissions(staff.permissions).includes(permission);
  }

  const role = String(staff.role || staff.roleType || '');
  return getDefaultPermissionsForRole(role).includes(permission);
}

/**
 * Returns the route for the first dashboard this staff member is allowed to access.
 */
export function getFirstAllowedRoute(staff: any): string {
  for (const key of ROUTE_PRIORITY) {
    if (hasDashboardPermission(staff, key)) {
      const option = DASHBOARD_PERMISSION_OPTIONS.find((opt) => opt.key === key);
      if (option) return option.route;
    }
  }
  return '/admin/profile';
}

/**
 * Returns the metadata object for a dashboard permission key.
 */
export function getPermissionMeta(permission: DashboardPermission): DashboardPermissionOption {
  return (
    DASHBOARD_PERMISSION_OPTIONS.find((opt) => opt.key === permission) ||
    DASHBOARD_PERMISSION_OPTIONS[0]
  );
}

/**
 * Resolves the portal route for a given staff member based on their ID or role.
 * Kept for backward compatibility; prefers multi-dashboard permissions when available.
 */
export function resolveEmployeeDestination(
  idOrRole?: string | null,
  docRole?: string | null,
  permissions?: unknown
): string {
  if (Array.isArray(permissions) && permissions.length > 0) {
    return getFirstAllowedRoute({ role: docRole || '', permissions });
  }

  const cleaned = (idOrRole || '').toUpperCase();
  const roleClean = (docRole || '').toLowerCase();

  if (cleaned.startsWith('BUR-') || roleClean.includes('bursary')) {
    return '/admin/bursary';
  }
  if (cleaned.startsWith('LOA-') || cleaned.startsWith('LOAN') || roleClean.includes('loan')) {
    return '/admin/loans';
  }
  if (cleaned.startsWith('AUD-') || roleClean.includes('audit')) {
    return '/admin/audit';
  }
  if (roleClean.includes('support')) {
    return '/admin/support';
  }
  if (cleaned.startsWith('STF-') || roleClean.includes('staff')) {
    return '/admin/staff';
  }
  return '/admin/staff';
}

/**
 * Checks if a normalized staff role is allowed access according to allowedRoles.
 * Admin and SuperAdmin roles have global access across all staff management & operational portals.
 */
export function isStaffRoleAllowed(userRole: string, allowedRoles?: string[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const roleNormalized = userRole.toLowerCase().trim();
  const allowed = allowedRoles.map((r) => r.toLowerCase().trim());

  if (isAdminRole(roleNormalized)) {
    return true;
  }

  if (allowed.includes(roleNormalized)) return true;
  if (allowed.includes('admin') && isAdminRole(roleNormalized)) return true;
  if (allowed.includes('bursary') && roleNormalized.includes('bursary')) return true;
  if ((allowed.includes('loanofficer') || allowed.includes('loan')) && (roleNormalized.includes('loan') || roleNormalized.includes('credit'))) return true;
  if (allowed.includes('audit') && roleNormalized.includes('audit')) return true;
  if (allowed.includes('support') && roleNormalized.includes('support')) return true;
  if (allowed.includes('staff') && roleNormalized.includes('staff')) return true;

  return false;
}
