import React, { useState } from 'react';
import AdminLayout from './AdminLayout';
import { 
  Settings, 
  KeyRound, 
  Clock, 
  Bell, 
  Save, 
  CheckCircle2, 
  AlertCircle,
  Lock,
  UserCheck,
  Eye,
  EyeOff
} from 'lucide-react';
import { frontendStore } from '../../lib/frontendStore';

export default function AdminSettingsPage() {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const [settingsForm, setSettingsForm] = useState({
    username: localStorage.getItem('zimco_username') || 'admin_officer',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    sessionTimeoutSeconds: Number(localStorage.getItem('zimco_session_timeout_duration')) || 900, // 15 mins default
    enableEmailAlerts: localStorage.getItem('zimco_email_alerts') !== 'false',
    enableSoundAlerts: localStorage.getItem('zimco_sound_alerts') !== 'false'
  });

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();

    const anyPasswordFilled = Boolean(
      settingsForm.currentPassword || settingsForm.newPassword || settingsForm.confirmPassword
    );

    if (anyPasswordFilled) {
      const nextErrors: { current?: string; next?: string; confirm?: string } = {};

      if (!settingsForm.currentPassword) {
        nextErrors.current = 'Please enter your current password.';
      }
      if (!settingsForm.newPassword) {
        nextErrors.next = 'Please enter a new password.';
      } else if (settingsForm.newPassword.length < 8) {
        nextErrors.next = 'New password must be at least 8 characters long.';
      } else if (
        settingsForm.currentPassword &&
        settingsForm.newPassword === settingsForm.currentPassword
      ) {
        nextErrors.next = 'New password must be different from your current password.';
      }
      if (!settingsForm.confirmPassword) {
        nextErrors.confirm = 'Please confirm your new password.';
      } else if (
        settingsForm.newPassword &&
        settingsForm.confirmPassword !== settingsForm.newPassword
      ) {
        nextErrors.confirm = 'Passwords do not match.';
      }

      if (Object.keys(nextErrors).length > 0) {
        setPasswordFieldErrors(nextErrors);
        showToast('Please fix the password fields before saving.', 'error');
        return;
      }

      const staffId = localStorage.getItem('zimco_id') || '';
      const staffEmail = localStorage.getItem('zimco_email') || '';
      const staffRecord =
        (staffId ? frontendStore.findStaff(staffId) : null) ||
        (staffEmail ? frontendStore.findStaff(staffEmail) : null);
      const storedPassword =
        staffRecord?.password || localStorage.getItem('zimco_password') || '';

      if (storedPassword && storedPassword !== settingsForm.currentPassword) {
        setPasswordFieldErrors({
          current: 'Current password is incorrect. Please try again.',
        });
        showToast('Current password is incorrect.', 'error');
        return;
      }

      if (staffId) {
        frontendStore.upsertStaff(staffId, {
          email: staffEmail || undefined,
          password: settingsForm.newPassword,
          updatedAt: new Date().toISOString(),
        });
      }
      localStorage.setItem('zimco_password', settingsForm.newPassword);
    }

    localStorage.setItem('zimco_username', settingsForm.username);
    localStorage.setItem('zimco_session_timeout_duration', String(settingsForm.sessionTimeoutSeconds));
    localStorage.setItem('zimco_email_alerts', String(settingsForm.enableEmailAlerts));
    localStorage.setItem('zimco_sound_alerts', String(settingsForm.enableSoundAlerts));

    // Reset password fields after save
    setPasswordFieldErrors({});
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setSettingsForm(prev => ({
      ...prev,
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    }));

    showToast('Settings, login credentials, and logout screen time saved successfully!', 'success');
  };

  return (
    <AdminLayout 
      title="Settings" 
      subtitle="Configure system preferences, login credentials, and security settings"
    >
      <div className="max-w-4xl mx-auto space-y-6 pb-12 font-sans">
        {/* Toast Alert */}
        {toast && (
          <div className={`p-4 rounded-xl shadow-sm flex items-center gap-3 text-sm font-semibold border ${
            toast.type === 'success' 
              ? 'bg-[#ECFDF5] text-[#059669] border-[#059669]/30' 
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}>
            {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* SECTION 1: ACCOUNT LOGIN CREDENTIALS */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center font-bold">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Account Login Credentials</h3>
                <p className="text-xs text-slate-500">Update your username or change your login access password</p>
              </div>
            </div>

            <div className="space-y-4 text-sm font-sans">
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Login Username *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={settingsForm.username}
                    onChange={e => setSettingsForm({ ...settingsForm, username: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#059669] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              {/* 1. Current Password */}
              <div>
                <label htmlFor="settings-current-password" className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Current Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="settings-current-password"
                    type={showCurrentPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter current password"
                    value={settingsForm.currentPassword}
                    onChange={e => {
                      setSettingsForm({ ...settingsForm, currentPassword: e.target.value });
                      setPasswordFieldErrors(prev => ({ ...prev, current: undefined }));
                    }}
                    className={`w-full pl-9 pr-11 py-2.5 bg-white border rounded-xl focus:outline-none focus:border-[#059669] text-slate-900 font-medium text-xs sm:text-sm ${
                      passwordFieldErrors.current ? 'border-[#DC2626]' : 'border-slate-200'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(prev => !prev)}
                    aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                <label htmlFor="settings-new-password" className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="settings-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={settingsForm.newPassword}
                    onChange={e => {
                      setSettingsForm({ ...settingsForm, newPassword: e.target.value });
                      setPasswordFieldErrors(prev => ({ ...prev, next: undefined }));
                    }}
                    className={`w-full pl-9 pr-11 py-2.5 bg-white border rounded-xl focus:outline-none focus:border-[#059669] text-slate-900 font-medium text-xs sm:text-sm ${
                      passwordFieldErrors.next ? 'border-[#DC2626]' : 'border-slate-200'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(prev => !prev)}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passwordFieldErrors.next ? (
                  <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{passwordFieldErrors.next}</span>
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Use 8–128 characters. Password managers and paste are supported.
                  </p>
                )}
              </div>

              {/* 3. Confirm New Password */}
              <div>
                <label htmlFor="settings-confirm-password" className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="settings-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    value={settingsForm.confirmPassword}
                    onChange={e => {
                      setSettingsForm({ ...settingsForm, confirmPassword: e.target.value });
                      setPasswordFieldErrors(prev => ({ ...prev, confirm: undefined }));
                    }}
                    className={`w-full pl-9 pr-11 py-2.5 bg-white border rounded-xl focus:outline-none focus:border-[#059669] text-slate-900 font-medium text-xs sm:text-sm ${
                      passwordFieldErrors.confirm ||
                      (settingsForm.confirmPassword && settingsForm.newPassword !== settingsForm.confirmPassword)
                        ? 'border-[#DC2626]'
                        : 'border-slate-200'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(prev => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passwordFieldErrors.confirm ? (
                  <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{passwordFieldErrors.confirm}</span>
                  </p>
                ) : settingsForm.confirmPassword && settingsForm.newPassword !== settingsForm.confirmPassword ? (
                  <p className="mt-1.5 text-xs font-medium text-[#B91C1C] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Passwords do not match.</span>
                  </p>
                ) : null}
              </div>

              <p className="text-[11px] text-slate-400 italic">Leave all three password fields blank if you do not wish to change your current password.</p>
            </div>
          </div>

          {/* SECTION 2: INACTIVITY AUTO LOGOUT SCREEN TIME */}
          <div className="bg-[#f0f4f1] rounded-2xl p-6 sm:p-8 border border-[#D1FAE5] shadow-xs space-y-4">
            <div className="flex items-center gap-3 border-b border-[#D1FAE5] pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#059669] text-white flex items-center justify-center font-bold">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#059669]">Inactivity Auto Logout Screen Time</h3>
                <p className="text-xs text-slate-600">Set auto-logout timer duration to protect financial record security when idle</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-800 font-bold mb-1.5 text-xs">
                  Select Screen Inactivity Timeout Duration
                </label>
                <select
                  value={settingsForm.sessionTimeoutSeconds}
                  onChange={e => setSettingsForm({ ...settingsForm, sessionTimeoutSeconds: Number(e.target.value) })}
                  className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#059669] text-slate-900 font-bold text-xs sm:text-sm cursor-pointer shadow-2xs"
                >
                  <option value={300}>5 minutes (High Security)</option>
                  <option value={900}>15 minutes (Standard Recommended)</option>
                  <option value={1800}>30 minutes</option>
                  <option value={3600}>1 hour</option>
                  <option value={7200}>2 hours</option>
                  <option value={86400}>Disabled / Always Active</option>
                </select>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                When active, the system automatically ends your session after the selected period of inactivity to ensure unauthorized personnel cannot view sensitive member payroll and financial data.
              </p>
            </div>
          </div>

          {/* SECTION 3: SYSTEM NOTIFICATION PREFERENCES */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Security Alerts & Notification Sound</h3>
                <p className="text-xs text-slate-500">Configure automated alerts and warning audio chimes</p>
              </div>
            </div>

            <div className="space-y-3 divide-y divide-slate-100 text-xs sm:text-sm">
              <div className="flex items-center justify-between pt-2">
                <div>
                  <span className="font-bold text-slate-800 block">Security Login Email Alerts</span>
                  <span className="text-slate-500 text-xs">Receive email notifications when an administrator logs in from a new device</span>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.enableEmailAlerts}
                  onChange={e => setSettingsForm({ ...settingsForm, enableEmailAlerts: e.target.checked })}
                  className="w-5 h-5 text-[#059669] rounded cursor-pointer accent-[#059669]"
                />
              </div>

              <div className="flex items-center justify-between pt-3">
                <div>
                  <span className="font-bold text-slate-800 block">Audible Warning Sounds</span>
                  <span className="text-slate-500 text-xs">Play notification beep sound on error alerts or session expiration warning</span>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.enableSoundAlerts}
                  onChange={e => setSettingsForm({ ...settingsForm, enableSoundAlerts: e.target.checked })}
                  className="w-5 h-5 text-[#059669] rounded cursor-pointer accent-[#059669]"
                />
              </div>
            </div>
          </div>

          {/* FORM SAVE BUTTON */}
          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="px-6 py-3 bg-[#059669] hover:bg-[#047857] text-white font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer text-xs sm:text-sm"
            >
              <Save className="w-4 h-4" />
              <span>Save System Settings</span>
            </button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}
