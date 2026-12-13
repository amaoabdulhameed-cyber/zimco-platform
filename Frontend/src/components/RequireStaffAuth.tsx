import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';
import { isStaffRoleAllowed } from '../lib/staffAuth';
import {
  frontendStore,
  getCurrentSession,
  clearAuthSession,
  subscribeAuth,
} from '../lib/frontendStore';
import { ShieldCheck } from 'lucide-react';

interface RequireStaffAuthProps {
  children: React.ReactNode;
  allowedRoles?: string[]; // e.g. ['admin', 'bursary', 'loanOfficer', 'stock', 'audit']
}

type AuthStatus = 'checking' | 'authorized' | 'unauthorized' | 'forbidden';

const SUPER_ADMIN_EMAILS = ['admin@zimco.org'];

/**
 * Shared Route Guard for all Administrative and Bursary portals.
 * - Confirms active staff session.
 * - Verifies user's role is NOT 'member' and matches allowed roles if specified.
 * - Enforces strict role isolation.
 */
export default function RequireStaffAuth({ children, allowedRoles }: RequireStaffAuthProps) {
  const location = useLocation();
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');
  const [userRole, setUserRole] = useState<string>('');
  const [roleSource, setRoleSource] = useState<string>('');

  useEffect(() => {
    let isMounted = true;

    const verifyStaffSession = () => {
      if (!isMounted) return;

      const session = getCurrentSession();
      if (!session.token || !session.id) {
        setAuthStatus('unauthorized');
        return;
      }

      let determinedRole: string | null = null;
      let determinedSource = '';
      let foundEmptyRoleRecord = false;

      const emailLower = (session.email || '').toLowerCase().trim();
      const staffIdUpper = (session.id || '').toUpperCase().trim();

      if (SUPER_ADMIN_EMAILS.includes(emailLower)) {
        determinedRole = 'Admin';
        determinedSource = 'super-admin email';
      }

      if (!determinedRole) {
        const staffRecord =
          frontendStore.findStaff(staffIdUpper) ||
          (emailLower ? frontendStore.findStaff(emailLower) : null);

        if (staffRecord) {
          if (staffRecord.status === 'suspended') {
            setAuthStatus('unauthorized');
            return;
          }
          if (staffRecord.role && typeof staffRecord.role === 'string' && staffRecord.role.trim() !== '') {
            determinedRole = staffRecord.role.trim();
            determinedSource = 'staff directory (frontendStore)';
          } else {
            foundEmptyRoleRecord = true;
            determinedSource = 'staff record (no role set)';
          }
        }
      }

      if (!determinedRole && !foundEmptyRoleRecord) {
        const localRole = session.role;
        if (localRole && localRole.toLowerCase().trim() !== 'member') {
          determinedRole = localRole.trim();
          determinedSource = 'saved at sign-in (localStorage)';
        }
      }

      if (foundEmptyRoleRecord || !determinedRole) {
        setUserRole('');
        setRoleSource(determinedSource || 'this staff record has no role set');
        setAuthStatus('forbidden');
        return;
      }

      const roleNormalized = determinedRole.toLowerCase().trim();
      if (roleNormalized === 'member') {
        setAuthStatus('unauthorized');
        return;
      }

      setUserRole(determinedRole);
      setRoleSource(determinedSource);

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

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [allowedRoles]);

  if (authStatus === 'checking') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 font-sans">
        <div className="w-12 h-12 rounded-2xl bg-white shadow-xs border border-slate-200 flex items-center justify-center mb-4">
          <img
            src={zimcoLogo}
            alt="ZIMCO Logo"
            className="w-8 h-8 rounded-full object-cover shadow-xs"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="w-6 h-6 border-2 border-emerald-700/20 border-t-emerald-700 rounded-full animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          Verifying Staff Authorization
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">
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

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/90 p-8 shadow-sm text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center mx-auto text-amber-700">
            <ShieldCheck className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold font-headline text-slate-900 tracking-tight">
              Portal Access Restricted
            </h1>
            <p className="text-sm font-medium text-slate-700 leading-relaxed">
              {hasNoRoleSet ? (
                <>This staff record has no role set. Sign out and use the right account.</>
              ) : (
                <>
                  This account (role: <strong className="text-emerald-800 font-mono font-bold">{userRole}</strong>) cannot open this portal. Sign out and use the right account.
                </>
              )}
            </p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl text-left space-y-2 text-xs font-mono">
            <div className="flex justify-between items-center text-slate-400 pb-1.5 border-b border-slate-200/60 font-sans">
              <span className="font-bold uppercase tracking-wider text-[10px]">Role Diagnostic</span>
              <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[10px] font-bold">Staff Guard</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-sans shrink-0">Role:</span>
              <span className="font-bold text-slate-900 text-right truncate">
                {userRole || 'this staff record has no role set'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-sans shrink-0">Role Source:</span>
              <span className="font-bold text-emerald-800 text-right truncate">
                {roleSource || 'None'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-sans shrink-0">Attempted Route:</span>
              <span className="font-bold text-slate-700 text-right truncate">
                {location.pathname}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl transition cursor-pointer text-sm shadow-xs"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthorized') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm text-center space-y-6">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-500">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold font-headline text-slate-900">Sign In Required</h1>
            <p className="text-sm text-slate-600">Please sign in with an authorized staff account to access this administrative portal.</p>
          </div>
          <a
            href="/login/staff"
            className="block w-full min-h-[48px] px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-2xl transition text-center text-sm shadow-xs"
          >
            Go to Staff Sign In
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
