import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ZimcoWordmark } from './shared/ZimcoWordmark';
import {
  DashboardPermission,
  getFirstAllowedRoute,
  getPermissionMeta,
  hasDashboardPermission,
  isStaffRoleAllowed,
} from '../lib/staffAuth';
import {
  frontendStore,
  getCurrentSession,
  clearAuthSession,
  subscribeAuth,
  STORE_UPDATED_EVENT,
} from '../lib/frontendStore';
import { ShieldCheck, ArrowLeft, LogOut } from 'lucide-react';

interface RequireStaffAuthProps {
  children: React.ReactNode;
  allowedRoles?: string[];
  requiredPermission?: DashboardPermission;
}

type AuthStatus = 'checking' | 'authorized' | 'unauthorized' | 'forbidden';

const SUPER_ADMIN_EMAILS = ['admin@zimco.org'];

function resolveStaffContext() {
  const session = getCurrentSession();
  const emailLower = (session.email || '').toLowerCase().trim();
  const staffIdUpper = (session.id || '').toUpperCase().trim();

  const staffRecord =
    (staffIdUpper ? frontendStore.findStaff(staffIdUpper) : null) ||
    (emailLower ? frontendStore.findStaff(emailLower) : null);

  let storedPermissions: unknown = undefined;
  try {
    const raw = localStorage.getItem('zimco_permissions');
    if (raw) storedPermissions = JSON.parse(raw);
  } catch {
    storedPermissions = undefined;
  }

  let cachedData: any = null;
  try {
    const raw = localStorage.getItem('zimco_cached_admin_data');
    if (raw) cachedData = JSON.parse(raw);
  } catch {
    cachedData = null;
  }

  let determinedRole: string | null = null;
  let determinedSource = '';
  let foundEmptyRoleRecord = false;

  if (SUPER_ADMIN_EMAILS.includes(emailLower)) {
    determinedRole = 'Admin';
    determinedSource = 'super-admin email';
  }

  if (!determinedRole && staffRecord) {
    if (staffRecord.status === 'suspended') {
      return { session, suspended: true, role: '', source: 'suspended staff account', permissions: undefined };
    }
    if (staffRecord.role && typeof staffRecord.role === 'string' && staffRecord.role.trim() !== '') {
      determinedRole = staffRecord.role.trim();
      determinedSource = 'staff directory';
    } else {
      foundEmptyRoleRecord = true;
      determinedSource = 'staff record (no role set)';
    }
  }

  if (!determinedRole && !foundEmptyRoleRecord) {
    const localRole = session.role;
    if (localRole && localRole.toLowerCase().trim() !== 'member') {
      determinedRole = localRole.trim();
      determinedSource = 'saved session';
    }
  }

  const effectivePermissions = Array.isArray(staffRecord?.permissions)
    ? staffRecord.permissions
    : Array.isArray(storedPermissions)
    ? storedPermissions
    : Array.isArray(cachedData?.permissions)
    ? cachedData.permissions
    : undefined;

  return {
    session,
    suspended: false,
    role: determinedRole || '',
    source: determinedSource,
    foundEmptyRoleRecord,
    permissions: effectivePermissions,
  };
}

/**
 * Shared Route Guard for all Administrative and Operational portals.
 * - Confirms active staff session.
 * - Supports multi-dashboard `requiredPermission` checks (preferred) and legacy `allowedRoles`.
 */
export default function RequireStaffAuth({
  children,
  allowedRoles,
  requiredPermission,
}: RequireStaffAuthProps) {
  const location = useLocation();
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');
  const [userRole, setUserRole] = useState<string>('');
  const [roleSource, setRoleSource] = useState<string>('');
  const [fallbackRoute, setFallbackRoute] = useState<string>('/admin/profile');

  useEffect(() => {
    let isMounted = true;

    const verifyStaffSession = () => {
      if (!isMounted) return;

      const ctx = resolveStaffContext();
      if (!ctx.session.token || !ctx.session.id || ctx.suspended) {
        setAuthStatus('unauthorized');
        return;
      }

      if (ctx.foundEmptyRoleRecord || !ctx.role) {
        setUserRole('');
        setRoleSource(ctx.source || 'this staff record has no role set');
        setFallbackRoute('/admin/profile');
        setAuthStatus('forbidden');
        return;
      }

      const roleNormalized = ctx.role.toLowerCase().trim();
      if (roleNormalized === 'member') {
        setAuthStatus('unauthorized');
        return;
      }

      const staffObj = { role: ctx.role, permissions: ctx.permissions };
      setUserRole(ctx.role);
      setRoleSource(ctx.source);
      setFallbackRoute(getFirstAllowedRoute(staffObj));

      if (requiredPermission) {
        const permitted = hasDashboardPermission(staffObj, requiredPermission);
        if (!permitted) {
          setAuthStatus('forbidden');
          return;
        }
        setAuthStatus('authorized');
        return;
      }

      if (allowedRoles && allowedRoles.length > 0) {
        const isAllowed = isStaffRoleAllowed(roleNormalized, allowedRoles);
        if (!isAllowed) {
          setAuthStatus('forbidden');
          return;
        }
      }

      setAuthStatus('authorized');
    };

    verifyStaffSession();
    const unsubscribe = subscribeAuth(verifyStaffSession);
    const onStoreUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ collection?: string }>).detail;
      if (!detail?.collection || detail.collection === 'staff') {
        verifyStaffSession();
      }
    };
    window.addEventListener(STORE_UPDATED_EVENT, onStoreUpdate as EventListener);

    return () => {
      isMounted = false;
      unsubscribe();
      window.removeEventListener(STORE_UPDATED_EVENT, onStoreUpdate as EventListener);
    };
  }, [allowedRoles, requiredPermission]);

  if (authStatus === 'checking') {
    return (
      <div className="min-h-screen bg-[#F4F6F5] flex flex-col items-center justify-center p-4 font-body">
        <div className="mb-5">
          <ZimcoWordmark variant="light" size="lg" />
        </div>
        <div className="w-6 h-6 border-2 border-[#059669]/20 border-t-[#059669] rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-[#0F172A] tracking-wide">
          Verifying staff authorization
        </p>
        <p className="text-[11px] text-[#64748B] mt-0.5">
          ZIMCO Administrative Portal
        </p>
      </div>
    );
  }

  if (authStatus === 'forbidden') {
    const handleSignOut = () => {
      clearAuthSession();
      window.location.href = '/login/staff';
    };

    const hasNoRoleSet = !userRole || roleSource.includes('no role set');
    const requiredLabel = requiredPermission ? getPermissionMeta(requiredPermission).label : null;

    return (
      <div className="min-h-screen bg-[#F4F6F5] flex flex-col items-center justify-center p-6 font-body">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E5E9E7] p-8 shadow-sm text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center mx-auto text-[#B45309]">
            <ShieldCheck className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold font-headline text-[#0F172A] tracking-tight">
              Access Restricted
            </h1>
            <p className="text-sm text-[#64748B] leading-relaxed">
              {hasNoRoleSet ? (
                <>This staff account has no dashboard role assigned yet. Please contact an administrator.</>
              ) : requiredLabel ? (
                <>
                  Your account does not currently have permission to open{' '}
                  <strong className="text-[#0F172A]">{requiredLabel}</strong>. Ask an administrator to grant access if you need to cover this desk.
                </>
              ) : (
                <>
                  This account (<strong className="text-[#0F172A]">{userRole}</strong>) does not have access to this route.
                </>
              )}
            </p>
          </div>

          <div className="p-4 bg-[#F4F6F5] border border-[#E5E9E7] rounded-xl text-left space-y-2 text-xs">
            <div className="flex justify-between items-center text-[#64748B] pb-1.5 border-b border-[#E5E9E7]">
              <span className="font-bold uppercase tracking-wider text-[10px]">Access Summary</span>
              <span className="px-2 py-0.5 rounded bg-white border border-[#E5E9E7] text-[#0F172A] text-[10px] font-bold">
                Permission Guard
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B] shrink-0">Primary Role:</span>
              <span className="font-bold text-[#0F172A] text-right truncate">
                {userRole || 'Not assigned'}
              </span>
            </div>
            {requiredLabel && (
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B] shrink-0">Required Access:</span>
                <span className="font-bold text-[#059669] text-right truncate">
                  {requiredLabel}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-[#64748B] shrink-0">Attempted Route:</span>
              <span className="font-mono font-semibold text-[#0F172A] text-right truncate">
                {location.pathname}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {!hasNoRoleSet && (
              <Link
                to={fallbackRoute}
                className="w-full min-h-[44px] px-5 py-2.5 bg-[#059669] hover:bg-[#047857] text-white font-bold rounded-xl transition flex items-center justify-center gap-2 text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Allowed Dashboard</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="w-full min-h-[42px] px-5 py-2 bg-[#062C22] hover:bg-[#064E3B] text-white font-semibold rounded-xl transition cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthorized') {
    return (
      <div className="min-h-screen bg-[#F4F6F5] flex flex-col items-center justify-center p-6 font-body">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E5E9E7] p-8 shadow-sm text-center space-y-6">
          <div className="w-12 h-12 rounded-2xl bg-[#F4F6F5] border border-[#E5E9E7] flex items-center justify-center mx-auto text-[#64748B]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold font-headline text-[#0F172A]">Sign In Required</h1>
            <p className="text-sm text-[#64748B]">Please sign in with an authorized staff account to access this administrative portal.</p>
          </div>
          <a
            href="/login/staff"
            className="block w-full min-h-[44px] px-6 py-2.5 bg-[#059669] hover:bg-[#047857] text-white font-bold rounded-xl transition text-center text-sm"
          >
            Go to Staff Sign In
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
