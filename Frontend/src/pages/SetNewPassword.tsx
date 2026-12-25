import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  KeyRound,
  User,
  LogOut,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ZimcoWordmark } from '../components/shared/ZimcoWordmark';
import { deriveDefaultPassword } from '../lib/deductionNormalizer';
import { frontendStore, clearAuthSession, notifyAuthChanged } from '../lib/frontendStore';

const normalizeClean = (str: string) => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function SetNewPassword() {
  const navigate = useNavigate();

  const [memberId] = useState(() => localStorage.getItem('zimco_id') || '');
  const [memberDocId] = useState(() => localStorage.getItem('zimco_doc_id') || localStorage.getItem('zimco_id') || '');
  const [memberName, setMemberName] = useState(() => localStorage.getItem('zimco_name') || 'Cooperative Member');
  const [memberSurname, setMemberSurname] = useState('');
  const [memberFirstName, setMemberFirstName] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    const activeId = memberDocId || memberId;
    if (!activeId) return;

    const record = frontendStore.findMember(activeId);
    if (record) {
      if (record.fullName || record.name) {
        setMemberName(record.fullName || record.name || 'Cooperative Member');
      }
      if (record.surname) setMemberSurname(record.surname);
      if (record.firstName) setMemberFirstName(record.firstName);

      if (record.mustChangePassword === false) {
        localStorage.setItem('zimco_must_change_password', 'false');
        navigate('/dashboard');
      }
    }
  }, [memberDocId, memberId, navigate]);

  const cleanNewPass = newPassword.trim().toLowerCase();
  const cleanId = normalizeClean(memberId);
  const cleanSurname = normalizeClean(memberSurname);
  const cleanFirstName = normalizeClean(memberFirstName);
  const nameTokens = (memberName || '')
    .toLowerCase()
    .split(/[\s,.\-_/]+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ''))
    .filter((t) => t.length >= 3);

  const defaultIdPass = deriveDefaultPassword(memberId).toLowerCase();

  const isMinLength = newPassword.length >= 6;
  const isDifferentFromDefault =
    cleanNewPass !== defaultIdPass &&
    cleanNewPass !== `zimco#${cleanId}` &&
    cleanNewPass !== cleanId;

  const isNotName =
    (!cleanSurname || cleanNewPass !== cleanSurname) &&
    (!cleanFirstName || cleanNewPass !== cleanFirstName) &&
    !nameTokens.some((token) => token === cleanNewPass);

  const isMatching = newPassword.length > 0 && newPassword === confirmPassword;
  const isFormValid = isMinLength && isDifferentFromDefault && isNotName && isMatching;

  // Inline password strength checklist criteria
  const hasMin8Chars = newPassword.length >= 8;
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasLowercase = /[a-z]/.test(newPassword);
  const hasNumberOrSymbol = /[0-9\W_]/.test(newPassword);
  const strengthScore = [
    hasMin8Chars,
    hasUppercase,
    hasLowercase,
    hasNumberOrSymbol,
  ].filter(Boolean).length;

  const strengthMeta =
    newPassword.length === 0
      ? { label: 'Enter password', color: 'text-slate-400', bar: 'bg-slate-200' }
      : strengthScore <= 1
      ? { label: 'Weak', color: 'text-[#B91C1C]', bar: 'bg-[#B91C1C]' }
      : strengthScore === 2
      ? { label: 'Fair', color: 'text-[#B45309]', bar: 'bg-[#B45309]' }
      : strengthScore === 3
      ? { label: 'Good', color: 'text-[#059669]', bar: 'bg-[#059669]' }
      : { label: 'Strong', color: 'text-[#15803D]', bar: 'bg-[#15803D]' };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!isMinLength) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (!isDifferentFromDefault) {
      setErrorMessage('Your new password cannot be your initial default password. Please choose a private one.');
      return;
    }

    if (!isNotName) {
      setErrorMessage('For security, your password cannot simply be your first name, surname, or member ID.');
      return;
    }

    if (!isMatching) {
      setErrorMessage('The passwords you entered do not match. Please verify and try again.');
      return;
    }

    setIsLoading(true);

    try {
      const activeDocId = memberDocId || memberId;
      const nowIso = new Date().toISOString();

      if (activeDocId) {
        frontendStore.upsertMember(activeDocId, {
          password: newPassword,
          mustChangePassword: false,
          passwordChangedAt: nowIso,
          passwordUpdated: true,
        });

        frontendStore.addMemberLoginLog(activeDocId, {
          timestamp: nowIso,
          type: 'PASSWORD_CHANGE_MANDATORY_FIRST_LOGIN',
          status: 'SUCCESS',
          userAgent: navigator.userAgent,
          description: 'Member successfully established private password on initial login prompt.',
        });
      }

      localStorage.setItem('zimco_must_change_password', 'false');
      localStorage.removeItem('zimco_logged_in_with_default_password');
      localStorage.removeItem('zimco_first_login_prompt_profile');

      const cached = localStorage.getItem('zimco_cached_member_data');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          parsed.mustChangePassword = false;
          parsed.passwordChangedAt = nowIso;
          localStorage.setItem('zimco_cached_member_data', JSON.stringify(parsed));
        } catch {
          // Ignore cache error
        }
      }

      notifyAuthChanged();
      setSuccessMessage('Your password has been updated securely. Redirecting to your dashboard...');

      setTimeout(() => {
        navigate('/dashboard');
      }, 900);
    } catch (err: any) {
      console.error('Password update failure:', err);
      setErrorMessage(err.message || 'Unable to update password. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex flex-col justify-between text-[#0F172A] selection:bg-[#ECFDF5] selection:text-[#059669]">
      <header className="bg-white/95 backdrop-blur-md border-b border-[#E5E9E7] py-3.5 px-4 sm:px-8 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ZimcoWordmark variant="light" size="md" />
            <span className="hidden sm:inline-block text-xs font-medium text-[#64748B] border-l border-[#E5E9E7] pl-3">
              Account Security Setup
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoading}
            className="h-9 inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] px-3 rounded-lg hover:bg-[#F4F6F5] border border-[#E5E9E7] transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-2xl border border-[#E5E9E7] shadow-lg overflow-hidden"
        >
          <div className="bg-gradient-to-br from-[#062C22] via-[#064E3B] to-[#064E3B] p-6 sm:p-8 text-white relative">
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-[#A7F3D0] border border-white/15 shadow-xs">
                <KeyRound size={22} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#059669]/25 text-emerald-100 border border-emerald-400/25">
                First-Time Setup
              </span>
            </div>
            <h1 className="font-headline text-xl sm:text-2xl font-bold tracking-tight leading-snug">
              Set a new password to continue
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              Your account is currently using a default setup credential. Please choose a private password to secure your savings and passbook.
            </p>
          </div>

          <div className="bg-[#F8FAF9] px-6 py-3 border-b border-[#E5E9E7] flex items-center justify-between gap-3 text-xs text-[#64748B]">
            <div className="flex items-center gap-2 truncate">
              <User size={14} className="text-[#059669] shrink-0" />
              <span className="font-bold text-[#0F172A] truncate">{memberName}</span>
            </div>
            <span className="font-mono font-bold text-[11px] bg-[#ECFDF5] text-[#059669] px-2.5 py-0.5 rounded-md border border-[#D1FAE5] shrink-0 tabular-nums">
              {memberId || 'MEMBER'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5" aria-busy={isLoading}>
            {errorMessage && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-start gap-2.5"
              >
                <AlertCircle size={16} className="text-[#B91C1C] shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                aria-live="polite"
                className="p-3.5 rounded-xl bg-[#DCFCE7] border border-[#BBF7D0] text-xs text-[#15803D] flex items-start gap-2.5"
              >
                <CheckCircle2 size={16} className="text-[#15803D] shrink-0 mt-0.5" />
                <span className="leading-relaxed font-semibold">{successMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="current-password"
                className="block text-xs font-bold text-[#0F172A] mb-1.5"
              >
                Current (Default) Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B] group-focus-within:text-[#059669] transition-colors">
                  <Lock size={15} />
                </div>
                <input
                  id="current-password"
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={isLoading}
                  placeholder="Enter initial default password"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-11 py-2.5 bg-[#F8FAF9] border border-[#E5E9E7] rounded-xl text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#059669]/15 focus:border-[#059669] disabled:opacity-60 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748B] hover:text-[#059669] focus-visible:text-[#059669] focus-visible:outline-none transition cursor-pointer"
                >
                  {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-bold text-[#0F172A] mb-1.5"
              >
                New Private Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B] group-focus-within:text-[#059669] transition-colors">
                  <KeyRound size={15} />
                </div>
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isLoading}
                  placeholder="Create your new password"
                  autoComplete="new-password"
                  required
                  className="w-full pl-10 pr-11 py-2.5 bg-[#F8FAF9] border border-[#E5E9E7] rounded-xl text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#059669]/15 focus:border-[#059669] disabled:opacity-60 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748B] hover:text-[#059669] focus-visible:text-[#059669] focus-visible:outline-none transition cursor-pointer"
                >
                  {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-bold text-[#0F172A] mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#64748B] group-focus-within:text-[#059669] transition-colors">
                  <KeyRound size={15} />
                </div>
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  placeholder="Re-enter your new password"
                  autoComplete="new-password"
                  required
                  className={`w-full pl-10 pr-11 py-2.5 bg-[#F8FAF9] border rounded-xl text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-3 disabled:opacity-60 transition-all ${
                    confirmPassword.length > 0 && !isMatching
                      ? 'border-[#FECACA] focus:ring-red-500/15 focus:border-[#B91C1C]'
                      : 'border-[#E5E9E7] focus:ring-[#059669]/15 focus:border-[#059669]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748B] hover:text-[#059669] focus-visible:text-[#059669] focus-visible:outline-none transition cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Inline Password Strength Checklist */}
            <div className="p-4 bg-[#F8FAF9] rounded-2xl border border-[#E5E9E7] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#0F172A] uppercase tracking-wider">
                  Password Strength
                </span>
                <span className={`text-[11px] font-bold ${strengthMeta.color}`}>
                  {strengthMeta.label}
                </span>
              </div>

              {/* 4-segment visual bar */}
              <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      newPassword.length > 0 && strengthScore >= step
                        ? strengthMeta.bar
                        : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>

              <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                <li className={`flex items-center gap-1.5 ${hasMin8Chars ? 'text-[#15803D] font-semibold' : 'text-[#64748B]'}`}>
                  <CheckCircle2 size={13} className={hasMin8Chars ? 'text-[#15803D] shrink-0' : 'text-[#94A3B8] shrink-0'} />
                  <span>8+ characters</span>
                </li>
                <li className={`flex items-center gap-1.5 ${hasUppercase ? 'text-[#15803D] font-semibold' : 'text-[#64748B]'}`}>
                  <CheckCircle2 size={13} className={hasUppercase ? 'text-[#15803D] shrink-0' : 'text-[#94A3B8] shrink-0'} />
                  <span>Uppercase (A-Z)</span>
                </li>
                <li className={`flex items-center gap-1.5 ${hasLowercase ? 'text-[#15803D] font-semibold' : 'text-[#64748B]'}`}>
                  <CheckCircle2 size={13} className={hasLowercase ? 'text-[#15803D] shrink-0' : 'text-[#94A3B8] shrink-0'} />
                  <span>Lowercase (a-z)</span>
                </li>
                <li className={`flex items-center gap-1.5 ${hasNumberOrSymbol ? 'text-[#15803D] font-semibold' : 'text-[#64748B]'}`}>
                  <CheckCircle2 size={13} className={hasNumberOrSymbol ? 'text-[#15803D] shrink-0' : 'text-[#94A3B8] shrink-0'} />
                  <span>Number / symbol</span>
                </li>
              </ul>

              <div className="pt-2 border-t border-[#E5E9E7] space-y-1.5 text-[11px]">
                <div
                  className={`flex items-center gap-1.5 ${
                    newPassword.length > 0 && isDifferentFromDefault && isNotName
                      ? 'text-[#15803D] font-semibold'
                      : 'text-[#64748B]'
                  }`}
                >
                  <CheckCircle2
                    size={13}
                    className={
                      newPassword.length > 0 && isDifferentFromDefault && isNotName
                        ? 'text-[#15803D] shrink-0'
                        : 'text-[#94A3B8] shrink-0'
                    }
                  />
                  <span>Not your default password, ID, or name</span>
                </div>
                <div className={`flex items-center gap-1.5 ${isMatching ? 'text-[#15803D] font-semibold' : 'text-[#64748B]'}`}>
                  <CheckCircle2 size={13} className={isMatching ? 'text-[#15803D] shrink-0' : 'text-[#94A3B8] shrink-0'} />
                  <span>Passwords match</span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !isFormValid}
              className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#059669]/30 ${
                isFormValid && !isLoading
                  ? 'bg-[#059669] hover:bg-[#047857] text-white cursor-pointer shadow-[#059669]/20'
                  : 'bg-slate-200 text-[#64748B] cursor-not-allowed shadow-none'
              }`}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Securing Account...</span>
                </>
              ) : (
                <>
                  <span>Save Password &amp; Continue to Dashboard</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="px-6 py-4 bg-[#F8FAF9] border-t border-[#E5E9E7] flex items-center justify-center gap-2 text-[11px] text-[#64748B]">
            <ShieldCheck size={14} className="text-[#059669] shrink-0" />
            <span>Encrypted with standard authentication security</span>
          </div>
        </motion.div>
      </main>

      <footer className="py-4 text-center text-xs text-[#64748B] border-t border-[#E5E9E7] bg-white">
        © {new Date().getFullYear()} ZIMCO Cooperative Society Ltd. All rights reserved.
      </footer>
    </div>
  );
}
