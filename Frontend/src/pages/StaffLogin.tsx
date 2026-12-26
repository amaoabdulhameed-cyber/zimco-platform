import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { notifyAuthChanged } from '../lib/frontendStore';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { getFirstAllowedRoute, getStaffPermissions } from '../lib/staffAuth';
import { ZimcoWordmark } from '../components/shared/ZimcoWordmark';
import { apiClient } from '../lib/apiClient';

const GENERIC_AUTH_ERROR =
  'Invalid credentials. Please check your Staff ID or email and password and try again.';

export default function StaffLogin() {
  const navigate = useNavigate();

  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [employeePassword, setEmployeePassword] = useState('');
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [showTimeoutAlert] = useState(() => {
    const isAlert = localStorage.getItem('zimco_session_timeout_alert');
    if (isAlert === 'true') {
      localStorage.removeItem('zimco_session_timeout_alert');
      return true;
    }
    return false;
  });

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    const inputClean = employeeIdInput.trim();
    const passwordClean = employeePassword.trim();

    if (!inputClean || !passwordClean) {
      setErrorMessage('Please enter both your Staff ID or email and password.');
      setIsLoading(false);
      return;
    }

    try {
      // Authenticates against POST /api/auth/staff-login, saves real JWT to
      // localStorage['zimco_token'], and fetches GET /api/auth/me
      const staffProfile = await apiClient.auth.staffLogin(inputClean, passwordClean);

      const idClean = staffProfile.id.toUpperCase();
      const targetEmail = (staffProfile.email || `${staffProfile.id.toLowerCase()}@zimco.org`).toLowerCase();
      const assignedRole = staffProfile.role || 'Admin';
      const staffName = staffProfile.fullName || `Staff Officer (${idClean})`;
      const effectivePermissions = getStaffPermissions({
        role: assignedRole,
        permissions: staffProfile.permissions,
      });

      localStorage.setItem('zimco_role', assignedRole);
      localStorage.setItem('zimco_id', idClean);
      localStorage.setItem('zimco_email', targetEmail);
      localStorage.setItem('zimco_name', staffName);
      localStorage.setItem('zimco_admin_auth', 'true');
      localStorage.setItem('zimco_officer_role', assignedRole);
      localStorage.setItem('zimco_permissions', JSON.stringify(effectivePermissions));
      localStorage.setItem('zimco_remember_me', 'true');
      localStorage.setItem(
        'zimco_cached_admin_data',
        JSON.stringify({
          ...staffProfile,
          staffId: idClean,
          fullName: staffName,
          role: assignedRole,
          permissions: effectivePermissions,
          email: targetEmail,
        })
      );

      const loginTime = new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      localStorage.setItem('zimco_last_login', loginTime);

      notifyAuthChanged();
      navigate(getFirstAllowedRoute(assignedRole, effectivePermissions));
    } catch (err: any) {
      const msg = err?.message || GENERIC_AUTH_ERROR;
      setErrorMessage(
        msg.toLowerCase().includes('suspended') ? msg : GENERIC_AUTH_ERROR
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex flex-col items-center justify-center px-4 py-12 font-body text-[#0F172A]">
      {showTimeoutAlert && (
        <div
          role="alert"
          className="w-full max-w-[400px] mb-4 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
        >
          Your session timed out due to inactivity. Please sign in again.
        </div>
      )}

      <div className="w-full max-w-[400px] bg-white border border-[#E5E9E7] rounded-2xl p-8 shadow-xs">
        {/* Minimal Wordmark & Title */}
        <div className="text-center space-y-2 mb-7">
          <Link
            to="/"
            className="inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 rounded-md"
          >
            <ZimcoWordmark variant="light" size="lg" />
          </Link>
          <h1 className="font-headline text-xl font-bold text-[#0F172A] tracking-tight">
            Staff Sign In
          </h1>
        </div>

        {/* Generic Security-Safe Inline Error */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-5 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleEmployeeLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="staffIdInput"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Staff ID or Email
            </label>
            <input
              id="staffIdInput"
              name="username"
              type="text"
              autoComplete="username"
              value={employeeIdInput}
              onChange={(e) => setEmployeeIdInput(e.target.value)}
              placeholder="BUR-2026-571 or admin@zimco.org"
              className="w-full px-3.5 py-2.5 bg-white border border-[#E5E9E7] rounded-lg text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-colors"
              required
              disabled={isLoading}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="staffPassword"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="staffPassword"
                name="password"
                type={showEmployeePassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={employeePassword}
                onChange={(e) => setEmployeePassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 pr-10 py-2.5 bg-white border border-[#E5E9E7] rounded-lg text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-colors"
                required
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowEmployeePassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-[#64748B] hover:text-[#0F172A] cursor-pointer focus-visible:outline-none"
                aria-label={showEmployeePassword ? 'Hide password' : 'Show password'}
              >
                {showEmployeePassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 h-11 bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>

        {/* Subtle Portal Switch Link */}
        <div className="mt-7 pt-5 border-t border-[#E5E9E7] text-center">
          <p className="text-xs text-[#64748B]">
            Member?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#059669] hover:text-[#047857] hover:underline transition-colors"
            >
              Member Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
