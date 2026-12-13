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
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';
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
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between text-slate-800 selection:bg-emerald-100 selection:text-emerald-900">
      <header className="bg-white border-b border-slate-200 py-4 px-4 sm:px-8">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={zimcoLogo} alt="ZIMCO Logo" className="h-10 w-auto object-contain" />
            <div>
              <span className="font-headline font-extrabold text-slate-900 text-sm sm:text-base block leading-tight">
                ZIMCO Cooperative
              </span>
              <span className="text-[11px] font-semibold text-emerald-800">Member Account Security Setup</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 md:p-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden"
        >
          <div className="bg-gradient-to-r from-emerald-800 to-emerald-900 p-6 sm:p-8 text-white relative">
            <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-emerald-300 mb-4 border border-white/10">
              <KeyRound size={24} />
            </div>
            <h1 className="font-headline text-xl sm:text-2xl font-bold tracking-tight">Set a new password to continue</h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 mt-1.5 leading-relaxed">
              Your account is currently using a default setup credential. Please choose a private password to secure your savings and passbook.
            </p>
          </div>

          <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <div className="flex items-center gap-2 truncate">
              <User size={14} className="text-emerald-700 shrink-0" />
              <span className="font-bold text-slate-900 truncate">{memberName}</span>
            </div>
            <span className="font-mono font-bold text-[11px] bg-slate-200/80 px-2 py-0.5 rounded text-slate-700 shrink-0">
              {memberId || 'MEMBER'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            {errorMessage && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-semibold">{successMessage}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Current (Default) Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock size={15} />
                </div>
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter initial default password"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">New Private Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound size={15} />
                </div>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Create your new password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Confirm New Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound size={15} />
                </div>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
              <span className="text-[11px] font-bold text-slate-600 block">Password Requirements:</span>
              <ul className="space-y-1.5 text-xs">
                <li className={`flex items-center gap-2 ${isMinLength ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                  <CheckCircle2 size={13} className={isMinLength ? 'text-emerald-600' : 'text-slate-300'} />
                  <span>At least 6 characters</span>
                </li>
                <li
                  className={`flex items-center gap-2 ${
                    isDifferentFromDefault && isNotName ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                  }`}
                >
                  <CheckCircle2 size={13} className={isDifferentFromDefault && isNotName ? 'text-emerald-600' : 'text-slate-300'} />
                  <span>Cannot be your default password or your name</span>
                </li>
                <li className={`flex items-center gap-2 ${isMatching ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                  <CheckCircle2 size={13} className={isMatching ? 'text-emerald-600' : 'text-slate-300'} />
                  <span>Passwords match</span>
                </li>
              </ul>
            </div>

            <button
              type="submit"
              disabled={isLoading || !isFormValid}
              className={`w-full py-3.5 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-md ${
                isFormValid && !isLoading
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
              }`}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Securing Account...</span>
                </>
              ) : (
                <>
                  <span>Save Password & Continue to Dashboard</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck size={14} className="text-emerald-700 shrink-0" />
            <span>Encrypted with standard authentication security</span>
          </div>
        </motion.div>
      </main>

      <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200/60 bg-white">
        © {new Date().getFullYear()} ZIMCO Cooperative Society Ltd. All rights reserved.
      </footer>
    </div>
  );
}
