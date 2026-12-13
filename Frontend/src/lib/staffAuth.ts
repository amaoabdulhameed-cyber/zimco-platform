/**
 * Utility functions for Staff role routing and authorization.
 */

/**
 * Resolves the portal route for a given staff member based on their ID or role.
 * - Bursary -> /admin/bursary
 * - Loan / Credit / Audit -> /admin/loans
 * - Stock -> /admin/stock
 * - Staff Management -> /admin/staff
 * - Admin / Default -> /admin/dashboard
 */
export function resolveEmployeeDestination(idOrRole?: string | null, docRole?: string | null): string {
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
  if (cleaned.startsWith('STK-') || cleaned.startsWith('STOCK') || roleClean.includes('stock')) {
    return '/admin/stock';
  }
  if (cleaned.startsWith('STF-') || roleClean.includes('staff')) {
    return '/admin/staff';
  }
  return '/admin/dashboard';
}

/**
 * Checks if a normalized staff role is allowed access according to allowedRoles.
 * Admin and SuperAdmin roles have global access across all staff management & operational portals.
 */
export function isStaffRoleAllowed(userRole: string, allowedRoles?: string[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const roleNormalized = userRole.toLowerCase().trim();
  const allowed = allowedRoles.map(r => r.toLowerCase().trim());

  // Global Admin / Super Admin has unconditional access across all portals
  if (
    roleNormalized.includes('admin') || 
    roleNormalized.includes('administrator') || 
    roleNormalized === 'superadmin'
  ) {
    return true;
  }

  if (allowed.includes(roleNormalized)) return true;
  if (allowed.includes('admin') && (roleNormalized.includes('admin') || roleNormalized.includes('administrator'))) return true;
  if (allowed.includes('bursary') && roleNormalized.includes('bursary')) return true;
  if ((allowed.includes('loanofficer') || allowed.includes('loan')) && (roleNormalized.includes('loan') || roleNormalized.includes('credit'))) return true;
  if (allowed.includes('audit') && roleNormalized.includes('audit')) return true;
  if (allowed.includes('stock') && roleNormalized.includes('stock')) return true;
  if (allowed.includes('staff') && roleNormalized.includes('staff')) return true;

  return false;
}
