import React, { useState, useMemo } from 'react';
import {
  UserCircle,
  Mail,
  Phone,
  ShieldCheck,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Save,
  BadgeCheck,
} from 'lucide-react';
import { frontendStore } from '../../lib/frontendStore';

function normalizeStaffRole(rawRole: string, staffId: string): {
  label: string;
  defaultEmail: string;
} {
  const roleLower = (rawRole || '').toLowerCase();
  const idUpper = (staffId || '').toUpperCase();

  if (idUpper.startsWith('AUD-') || roleLower.includes('audit')) {
    return {
      label: 'Internal Auditor',
      defaultEmail: 'auditor@zimco.org',
    };
  }
  if (idUpper.startsWith('BUR-') || roleLower.includes('bursary')) {
    return {
      label: 'Bursary Officer',
      defaultEmail: 'bursary@zimco.org',
    };
  }
  if (
    idUpper.startsWith('LOA-') ||
    idUpper.startsWith('LOAN') ||
    roleLower.includes('loan') ||
    roleLower.includes('credit')
  ) {
    return {
      label: 'Loan Officer',
      defaultEmail: 'loans@zimco.org',
    };
  }
  return {
    label: 'System Administrator',
    defaultEmail: 'admin@zimco.org',
  };
}

export default function StaffProfile() {
  // TODO: Connect to GET /api/auth/me
  const staffId = localStorage.getItem('zimco_id') || 'ADM-2026-001';
  const rawRole =
    localStorage.getItem('zimco_role') ||
    localStorage.getItem('zimco_officer_role') ||
    'Admin';

  const roleMeta = useMemo(
    () => normalizeStaffRole(rawRole, staffId),
    [rawRole, staffId]
  );

  // Basic Account Details Form state
  const [fullName, setFullName] = useState(
    () => localStorage.getItem('zimco_name') || 'ZIMCO Staff Officer'
  );
  const [email, setEmail] = useState(
    () => localStorage.getItem('zimco_email') || roleMeta.defaultEmail
  );
  const [phoneNumber, setPhoneNumber] = useState(
    () => localStorage.getItem('zimco_phone') || '+234 800 000 0000'
  );
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Change Password Card state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  const initials = useMemo(() => {
    const parts = (fullName || 'ZS').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'ZS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [fullName]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phoneNumber.trim();

    if (!trimmedName) {
      setProfileFeedback({
        type: 'error',
        message: 'Full Name cannot be empty.',
      });
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setProfileFeedback({
        type: 'error',
        message: 'Please enter a valid official email address.',
      });
      return;
    }

    // TODO: Connect to PATCH /api/auth/me
    localStorage.setItem('zimco_name', trimmedName);
    localStorage.setItem('zimco_email', trimmedEmail);
    localStorage.setItem('zimco_phone', trimmedPhone);

    setProfileFeedback({
      type: 'success',
      message: 'Account details saved successfully.',
    });
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    const nextErrors: { current?: string; next?: string; confirm?: string } = {};

    if (!currentPassword) {
      nextErrors.current = 'Please enter your current password.';
    }
    if (!newPassword) {
      nextErrors.next = 'Please enter a new password.';
    } else if (newPassword.length < 8) {
      nextErrors.next = 'New password must be at least 8 characters long.';
    } else if (currentPassword && newPassword === currentPassword) {
      nextErrors.next = 'New password must be different from your current password.';
    }
    if (!confirmPassword) {
      nextErrors.confirm = 'Please confirm your new password.';
    } else if (newPassword && confirmPassword !== newPassword) {
      nextErrors.confirm = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordFieldErrors(nextErrors);
      return;
    }

    // Verify current password against local/store staff record when present
    const staffRecord = frontendStore.findStaff(staffId) || frontendStore.findStaff(email);
    const storedPassword = staffRecord?.password || localStorage.getItem('zimco_password') || '';
    if (storedPassword && storedPassword !== currentPassword) {
      setPasswordFieldErrors({ current: 'Current password is incorrect. Please try again.' });
      setPasswordFeedback({
        type: 'error',
        message: 'Current password is incorrect. Please verify and try again.',
      });
      return;
    }

    frontendStore.upsertStaff(staffId, {
      email: email.trim(),
      password: newPassword,
      updatedAt: new Date().toISOString(),
    });
    localStorage.setItem('zimco_password', newPassword);

    setPasswordFieldErrors({});
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordFeedback({
      type: 'success',
      message: 'Password updated successfully.',
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* 1. COMPACT STAFF IDENTITY HEADER */}
      <section className="bg-white border border-[#E5E9E7] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#062C22] text-white font-bold text-lg flex items-center justify-center shrink-0">
            {initials}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-headline text-lg sm:text-xl font-bold text-[#0F172A] tracking-tight truncate">
                {fullName || 'ZIMCO Staff Officer'}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{roleMeta.label}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold px-2.5 py-1 rounded-lg bg-[#F4F6F5] text-[#0F172A] border border-[#E5E9E7] tabular-nums">
                <BadgeCheck className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                <span>{staffId}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B] truncate">
                <Mail className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                <span className="truncate">{email}</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BASIC ACCOUNT DETAILS FORM */}
      <section className="bg-white border border-[#E5E9E7] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-[#E5E9E7] pb-4">
          <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] flex items-center justify-center shrink-0">
            <UserCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-headline font-bold text-base text-slate-900">
              Basic Account Details
            </h3>
            <p className="text-xs text-slate-500">
              Update your name, official email address, and phone number.
            </p>
          </div>
        </div>

        {profileFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 border ${
              profileFeedback.type === 'success'
                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
            }`}
          >
            {profileFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
            )}
            <span>{profileFeedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="staff-profile-name"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <UserCircle className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setProfileFeedback(null);
                  }}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#059669]/15 focus:border-[#059669] outline-none transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-profile-phone"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-profile-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    setProfileFeedback(null);
                  }}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#059669]/15 focus:border-[#059669] outline-none transition"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="staff-profile-email"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="staff-profile-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setProfileFeedback(null);
                }}
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#059669]/15 focus:border-[#059669] outline-none transition"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="staff-profile-id-readonly"
                className="block text-xs font-bold text-slate-500 mb-1.5"
              >
                Staff ID
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-profile-id-readonly"
                  type="text"
                  readOnly
                  disabled
                  value={staffId}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-profile-role-readonly"
                className="block text-xs font-bold text-slate-500 mb-1.5"
              >
                Role
              </label>
              <div className="relative">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-profile-role-readonly"
                  type="text"
                  readOnly
                  disabled
                  value={roleMeta.label}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E9E7] flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. CHANGE PASSWORD CARD */}
      <section className="bg-white border border-[#E5E9E7] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-[#E5E9E7] pb-4">
          <div className="w-9 h-9 rounded-xl bg-[#F4F6F5] text-[#0F172A] border border-[#E5E9E7] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-headline font-bold text-base text-[#0F172A]">
              Change Password
            </h3>
            <p className="text-xs text-[#64748B]">
              Update your staff account sign-in password.
            </p>
          </div>
        </div>

        {passwordFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 border ${
              passwordFeedback.type === 'success'
                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
            }`}
          >
            {passwordFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
            )}
            <span>{passwordFeedback.message}</span>
          </div>
        )}

        <form onSubmit={handleUpdatePassword} noValidate className="space-y-4">
          {/* 1. Current Password */}
          <div>
            <label
              htmlFor="staff-current-password"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Current Password <span className="text-[#B91C1C]">*</span>
            </label>
            <div className="relative">
              <input
                id="staff-current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPasswordFeedback(null);
                  setPasswordFieldErrors((prev) => ({ ...prev, current: undefined }));
                }}
                placeholder="Enter current password"
                className={`w-full min-h-[42px] pl-3.5 pr-11 py-2 bg-slate-50 border rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#059669]/15 focus:border-[#059669] outline-none transition ${
                  passwordFieldErrors.current ? 'border-[#DC2626]' : 'border-slate-200'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                aria-label={
                  showCurrentPassword
                    ? 'Hide current password'
                    : 'Show current password'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showCurrentPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            {passwordFieldErrors.current && (
              <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{passwordFieldErrors.current}</span>
              </p>
            )}
          </div>

          {/* 2. New Password */}
          <div>
            <label
              htmlFor="staff-new-password"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              New Password <span className="text-[#B91C1C]">*</span>
            </label>
            <div className="relative">
              <input
                id="staff-new-password"
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordFeedback(null);
                  setPasswordFieldErrors((prev) => ({ ...prev, next: undefined }));
                }}
                placeholder="At least 8 characters"
                className={`w-full min-h-[42px] pl-3.5 pr-11 py-2 bg-slate-50 border rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#059669]/15 focus:border-[#059669] outline-none transition ${
                  passwordFieldErrors.next ? 'border-[#DC2626]' : 'border-slate-200'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={
                  showNewPassword ? 'Hide new password' : 'Show new password'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showNewPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            {passwordFieldErrors.next ? (
              <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{passwordFieldErrors.next}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Use 8–128 characters. Password managers and paste are supported.
              </p>
            )}
          </div>

          {/* 3. Confirm New Password */}
          <div>
            <label
              htmlFor="staff-confirm-password"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Confirm New Password <span className="text-[#B91C1C]">*</span>
            </label>
            <div className="relative">
              <input
                id="staff-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPasswordFeedback(null);
                  setPasswordFieldErrors((prev) => ({ ...prev, confirm: undefined }));
                }}
                placeholder="Re-enter new password"
                className={`w-full min-h-[42px] pl-3.5 pr-11 py-2 bg-slate-50 border rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#059669]/15 focus:border-[#059669] outline-none transition ${
                  passwordFieldErrors.confirm ||
                  (confirmPassword && newPassword !== confirmPassword)
                    ? 'border-[#DC2626]'
                    : 'border-slate-200'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            {passwordFieldErrors.confirm ? (
              <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{passwordFieldErrors.confirm}</span>
              </p>
            ) : confirmPassword && newPassword !== confirmPassword ? (
              <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Passwords do not match.</span>
              </p>
            ) : null}
          </div>

          <div className="pt-3 border-t border-[#E5E9E7] flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
