import React, { useState } from 'react';
import AdminLayout from './AdminLayout';
import { apiClient } from '../../lib/apiClient';
import { 
  Settings, 
  KeyRound, 
  Clock, 
  Bell, 
  Save, 
  CheckCircle2, 
  AlertCircle,
  Lock,
  UserCheck
} from 'lucide-react';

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

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();

    if (settingsForm.newPassword) {
      if (!settingsForm.currentPassword) {
        showToast('Please enter your Current Password before creating a new password.', 'error');
        return;
      }
      if (settingsForm.newPassword.length < 6) {
        showToast('New password must be at least 6 characters long.', 'error');
        return;
      }
      if (settingsForm.newPassword !== settingsForm.confirmPassword) {
        showToast('New password and Confirm password do not match.', 'error');
        return;
      }
      try {
        await apiClient.auth.changePassword(settingsForm.currentPassword, settingsForm.newPassword);
      } catch (err: any) {
        showToast(err?.message || 'Failed to update password on server.', 'error');
        return;
      }
    }

    localStorage.setItem('zimco_username', settingsForm.username);
    localStorage.setItem('zimco_session_timeout_duration', String(settingsForm.sessionTimeoutSeconds));
    localStorage.setItem('zimco_email_alerts', String(settingsForm.enableEmailAlerts));
    localStorage.setItem('zimco_sound_alerts', String(settingsForm.enableSoundAlerts));

    setSettingsForm(prev => ({
      ...prev,
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    }));

    showToast('Settings and credentials saved successfully!', 'success');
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
              ? 'bg-[#e3f3ec] text-[#0d5236] border-[#0d5236]/30' 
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
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0d5236] flex items-center justify-center font-bold">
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
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Current Password (Required for password changes)
                </label>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="Enter current password"
                    value={settingsForm.currentPassword}
                    onChange={e => setSettingsForm({ ...settingsForm, currentPassword: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={settingsForm.newPassword}
                      onChange={e => setSettingsForm({ ...settingsForm, newPassword: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={settingsForm.confirmPassword}
                      onChange={e => setSettingsForm({ ...settingsForm, confirmPassword: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 italic">Leave password fields blank if you do not wish to change your current password.</p>
            </div>
          </div>

          {/* SECTION 2: INACTIVITY AUTO LOGOUT SCREEN TIME */}
          <div className="bg-[#f0f4f1] rounded-2xl p-6 sm:p-8 border border-emerald-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-3 border-b border-emerald-200/60 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0d5236] text-white flex items-center justify-center font-bold">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0d5236]">Inactivity Auto Logout Screen Time</h3>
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
                  className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-bold text-xs sm:text-sm cursor-pointer shadow-2xs"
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
                  className="w-5 h-5 text-[#0d5236] rounded cursor-pointer accent-[#0d5236]"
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
                  className="w-5 h-5 text-[#0d5236] rounded cursor-pointer accent-[#0d5236]"
                />
              </div>
            </div>
          </div>

          {/* FORM SAVE BUTTON */}
          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="px-6 py-3 bg-[#0d5236] hover:bg-[#093d28] text-white font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer text-xs sm:text-sm"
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
