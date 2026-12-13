import React, { useState } from 'react';
import { 
  Shield, 
  Key, 
  Lock, 
  Clock, 
  Smartphone, 
  Laptop, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  Eye, 
  EyeOff, 
  ShieldCheck,
  Bell,
  Type,
  Check,
  Loader2
} from 'lucide-react';
import { apiClient } from '../../lib/apiClient';

export interface NotificationPrefs {
  deductionAlerts: boolean;
  loanDecisions: boolean;
  orderUpdates: boolean;
  announcements: boolean;
}

interface MemberSecurityTabProps {
  memberData?: any;
  onUpdateMemberData?: (updated: any) => void;
  // Transaction PIN
  transactionPin?: string;
  pinCurrentInput: string;
  setPinCurrentInput: (val: string) => void;
  pinNewInput: string;
  setPinNewInput: (val: string) => void;
  pinConfirmInput: string;
  setPinConfirmInput: (val: string) => void;
  pinMessage: { type: 'success' | 'error'; text: string } | null;
  onPinChangeSubmit: (e: React.FormEvent) => void;
  // Session & Devices
  sessionTimeoutDuration: number;
  onSessionTimeoutChange: (duration: number) => void;
  sessions: any[];
  onRevokeSession: (id: string) => void;
  onRevokeAllOtherSessions: () => void;
  // Display text size
  textSize?: 'normal' | 'large' | 'xl';
  onTextSizeChange?: (size: 'normal' | 'large' | 'xl') => void;
}

export const MemberSecurityTab: React.FC<MemberSecurityTabProps> = ({
  memberData,
  onUpdateMemberData,
  transactionPin,
  pinCurrentInput,
  setPinCurrentInput,
  pinNewInput,
  setPinNewInput,
  pinConfirmInput,
  setPinConfirmInput,
  pinMessage,
  onPinChangeSubmit,
  sessionTimeoutDuration,
  onSessionTimeoutChange,
  sessions,
  onRevokeSession,
  onRevokeAllOtherSessions,
  textSize: propTextSize,
  onTextSizeChange,
}) => {
  const memberId = memberData?.id || localStorage.getItem('zimco_id') || 'MEMBER';
  const docId = memberData?.docId || memberId;

  // 1. Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // PIN Visibility toggle
  const [showPin, setShowPin] = useState(false);

  // 2. Notification Preferences state
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => {
    const existing = memberData?.notificationPreferences;
    return {
      deductionAlerts: existing?.deductionAlerts ?? true,
      loanDecisions: existing?.loanDecisions ?? true,
      orderUpdates: existing?.orderUpdates ?? true,
      announcements: existing?.announcements ?? true,
    };
  });
  const [isSavingNotifs, setIsSavingNotifs] = useState(false);

  React.useEffect(() => {
    if (memberData?.notificationPreferences) {
      setNotifPrefs({
        deductionAlerts: memberData.notificationPreferences.deductionAlerts ?? true,
        loanDecisions: memberData.notificationPreferences.loanDecisions ?? true,
        orderUpdates: memberData.notificationPreferences.orderUpdates ?? true,
        announcements: memberData.notificationPreferences.announcements ?? true,
      });
    }
  }, [memberData?.notificationPreferences]);
  const [notifSaveSuccess, setNotifSaveSuccess] = useState(false);

  // 3. Display Text Size state
  const [currentTextSize, setCurrentTextSize] = useState<'normal' | 'large' | 'xl'>(() => {
    if (propTextSize) return propTextSize;
    const saved = localStorage.getItem('zimco_text_size');
    return (saved === 'large' || saved === 'xl') ? saved : (memberData?.textSize || 'normal');
  });

  // Handle password change against local cooperative store
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (!currentPassword) {
      setPasswordMessage({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (!newPassword) {
      setPasswordMessage({ type: 'error', text: 'Please enter your new password.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMessage({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'New passwords do not match. Please re-enter.' });
      return;
    }

    setIsChangingPassword(true);

    try {
      await apiClient.auth.changePassword(currentPassword, newPassword);

      localStorage.setItem('zimco_must_change_password', 'false');
      localStorage.removeItem('zimco_logged_in_with_default_password');

      setPasswordMessage({
        type: 'success',
        text: 'Your password was updated in the database successfully.'
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordMessage(null), 5000);
    } catch (err: any) {
      console.error('Password change error:', err);
      setPasswordMessage({
        type: 'error',
        text: err.message || 'Could not update password. Please verify your current password and try again.'
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Toggle notification preference & save to member's record
  const handleToggleNotification = async (key: keyof NotificationPrefs) => {
    const updatedPrefs = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(updatedPrefs);
    setIsSavingNotifs(true);
    setNotifSaveSuccess(false);
    try {
      await apiClient.members.upsert(memberId || docId, {
        notificationPreferences: updatedPrefs,
      });
      localStorage.setItem('zimco_member_notif_prefs', JSON.stringify(updatedPrefs));
      if (onUpdateMemberData) {
        onUpdateMemberData({ notificationPreferences: updatedPrefs });
      }
      window.dispatchEvent(new Event('zimco_notifications_updated'));
      setNotifSaveSuccess(true);
      setTimeout(() => setNotifSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save notification settings:', err);
    } finally {
      setIsSavingNotifs(false);
    }
  };

  // Change display text size & save to member's record
  const handleSelectTextSize = async (size: 'normal' | 'large' | 'xl') => {
    setCurrentTextSize(size);
    localStorage.setItem('zimco_text_size', size);

    if (size === 'normal') {
      document.documentElement.removeAttribute('data-text-size');
    } else {
      document.documentElement.setAttribute('data-text-size', size);
    }

    if (onTextSizeChange) {
      onTextSizeChange(size);
    }

    try {


      if (onUpdateMemberData) {
        onUpdateMemberData({ textSize: size });
      }
    } catch (err) {
      console.warn('Could not save text size setting:', err);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-14">
      {/* View Header */}
      <div>
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Manage your account security, notification alerts, and accessibility display size.
        </p>
      </div>

      {/* ========================================================
          SECTION 1: SECURITY
          - Change Password
          - Change Transaction PIN
          - Signed-in Devices & Timeout
         ======================================================== */}
      <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Shield size={22} />
          </div>
          <div>
            <h2 className="font-headline font-bold text-lg text-on-surface">Security</h2>
            <p className="text-xs sm:text-sm text-on-surface-variant">
              Manage your sign-in password, transaction authorization PIN, and active sessions.
            </p>
          </div>
        </div>

        {/* 1A. Change Sign-in Password */}
        <div className="space-y-4 pt-1">
          <div className="flex items-center gap-2">
            <Lock size={18} className="text-primary" />
            <h3 className="font-headline font-bold text-base text-on-surface">Change Password</h3>
          </div>

          {passwordMessage && (
            <div className={`p-4 rounded-2xl text-xs sm:text-sm font-medium flex items-start gap-2.5 ${
              passwordMessage.type === 'success' 
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' 
                : 'bg-error-container text-on-error-container'
            }`}>
              {passwordMessage.type === 'success' ? (
                <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={18} className="text-error shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{passwordMessage.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs sm:text-sm font-bold text-on-surface mb-1">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full min-h-[48px] bg-surface-container-low border border-outline-variant/60 rounded-xl px-4 pr-11 text-sm sm:text-base text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1"
                >
                  {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-on-surface mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full min-h-[48px] bg-surface-container-low border border-outline-variant/60 rounded-xl px-4 pr-11 text-sm sm:text-base text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1"
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold text-on-surface mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full min-h-[48px] bg-surface-container-low border border-outline-variant/60 rounded-xl px-4 pr-11 text-sm sm:text-base text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-sm hover:bg-primary/90 transition shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isChangingPassword ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Updating password...</span>
                </>
              ) : (
                <span>Update Password</span>
              )}
            </button>
          </form>
        </div>

        {/* 1B. Change Transaction PIN */}
        <div className="pt-6 border-t border-outline-variant/40 space-y-4">
          <div className="flex items-center gap-2">
            <Key size={18} className="text-primary" />
            <div>
              <h3 className="font-headline font-bold text-base text-on-surface">Change Transaction PIN</h3>
              <p className="text-xs text-on-surface-variant">Used to authorize withdrawals and sensitive fund transfers.</p>
            </div>
          </div>

          {pinMessage && (
            <div className={`p-4 rounded-2xl text-xs sm:text-sm font-medium flex items-start gap-2.5 ${
              pinMessage.type === 'success' 
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' 
                : 'bg-error-container text-on-error-container'
            }`}>
              {pinMessage.type === 'success' ? (
                <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={18} className="text-error shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{pinMessage.text}</span>
            </div>
          )}

          <form onSubmit={onPinChangeSubmit} className="space-y-3.5">
            {memberData?.has_transaction_pin && (
            <div>
              <label className="block text-xs sm:text-sm font-bold text-on-surface mb-1">
                Current Transaction PIN
              </label>
              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  maxLength={6}
                  required
                  value={pinCurrentInput}
                  onChange={(e) => setPinCurrentInput(e.target.value)}
                  placeholder="Enter current 4-6 digit PIN"
                  className="w-full min-h-[48px] bg-surface-container-low border border-outline-variant/60 rounded-xl px-4 pr-11 text-sm sm:text-base text-on-surface font-mono focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1"
                >
                  {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-on-surface mb-1">
                  New PIN
                </label>
                <input
                  type={showPin ? 'text' : 'password'}
                  maxLength={6}
                  required
                  value={pinNewInput}
                  onChange={(e) => setPinNewInput(e.target.value)}
                  placeholder="4-6 numeric digits"
                  className="w-full min-h-[48px] bg-surface-container-low border border-outline-variant/60 rounded-xl px-4 text-sm sm:text-base text-on-surface font-mono focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold text-on-surface mb-1">
                  Confirm New PIN
                </label>
                <input
                  type={showPin ? 'text' : 'password'}
                  maxLength={6}
                  required
                  value={pinConfirmInput}
                  onChange={(e) => setPinConfirmInput(e.target.value)}
                  placeholder="Repeat new PIN"
                  className="w-full min-h-[48px] bg-surface-container-low border border-outline-variant/60 rounded-xl px-4 text-sm sm:text-base text-on-surface font-mono focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-sm hover:bg-primary/90 transition shadow-xs cursor-pointer"
            >
              Update Transaction PIN
            </button>
          </form>
        </div>

        {/* 1C. Inactivity Timeout */}
        <div className="pt-6 border-t border-outline-variant/40 space-y-3">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-primary" />
            <h3 className="font-headline font-bold text-base text-on-surface">Automatic Session Timeout</h3>
          </div>
          <p className="text-xs text-on-surface-variant">
            To safeguard your financial account, automatically sign out when left inactive:
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {[
              { label: '3 mins', seconds: 180 },
              { label: '5 mins', seconds: 300 },
              { label: '10 mins', seconds: 600 },
              { label: '15 mins', seconds: 900 },
            ].map((opt) => {
              const isSelected = sessionTimeoutDuration === opt.seconds;
              return (
                <button
                  key={opt.seconds}
                  type="button"
                  onClick={() => onSessionTimeoutChange(opt.seconds)}
                  className={`min-h-[48px] p-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'bg-primary text-on-primary border-primary shadow-xs'
                      : 'bg-surface-container-low text-on-surface border-outline-variant/60 hover:bg-surface-container'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 1D. Signed-in Devices */}
        <div className="pt-6 border-t border-outline-variant/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-headline font-bold text-base text-on-surface">Signed-in Devices</h3>
              <p className="text-xs text-on-surface-variant">Devices currently logged into your cooperative account.</p>
            </div>

            {sessions.filter((s) => !s.isCurrent && s.status !== 'revoked').length > 0 && (
              <button
                type="button"
                onClick={onRevokeAllOtherSessions}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-error-container text-on-error-container text-xs font-bold hover:opacity-90 transition cursor-pointer self-start sm:self-auto"
              >
                <Trash2 size={14} />
                <span>Revoke All Other Devices</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {sessions.map((sess) => {
              const isRevoked = sess.status === 'revoked';
              const isDesktop = !sess.device.toLowerCase().includes('mobile') && !sess.device.toLowerCase().includes('phone');

              return (
                <div 
                  key={sess.id}
                  className={`p-4 rounded-2xl border transition flex items-start justify-between gap-3 ${
                    sess.isCurrent 
                      ? 'bg-primary/5 border-primary/40' 
                      : isRevoked 
                      ? 'bg-surface-container-low/40 border-outline-variant/30 opacity-60' 
                      : 'bg-surface-container-low border-outline-variant/50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-on-surface-variant flex items-center justify-center shrink-0 mt-0.5">
                      {isDesktop ? <Laptop size={20} /> : <Smartphone size={20} />}
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-xs sm:text-sm text-on-surface">{sess.device}</p>
                        {sess.isCurrent && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-primary text-on-primary">
                            This Device
                          </span>
                        )}
                        {isRevoked && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-error-container text-on-error-container">
                            Revoked
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-on-surface-variant">{sess.browser} • {sess.os}</p>
                      <p className="text-[11px] font-mono text-on-surface-variant/80">{sess.location} • {sess.timestamp}</p>
                    </div>
                  </div>

                  {!sess.isCurrent && !isRevoked && (
                    <button
                      type="button"
                      onClick={() => onRevokeSession(sess.id)}
                      className="min-h-[44px] min-w-[44px] p-2 text-on-surface-variant hover:text-error hover:bg-surface-container-lowest rounded-xl transition cursor-pointer flex items-center justify-center"
                      title="Revoke session"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================
          SECTION 2: NOTIFICATIONS
          - Deduction alerts
          - Loan decisions
          - Order updates
          - Society announcements
         ======================================================== */}
      <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-outline-variant/50 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center shrink-0">
              <Bell size={22} />
            </div>
            <div>
              <h2 className="font-headline font-bold text-lg text-on-surface">Notifications</h2>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Control which updates and alerts you wish to receive.
              </p>
            </div>
          </div>

          {notifSaveSuccess && (
            <span className="text-xs font-bold text-primary flex items-center gap-1">
              <Check size={14} /> Saved
            </span>
          )}
        </div>

        <div className="divide-y divide-outline-variant/40">
          {/* Deduction Alerts */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-bold text-sm sm:text-base text-on-surface">Deduction alerts</p>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Instant confirmation when monthly payroll deductions or direct top-ups post to your ledger.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notifPrefs.deductionAlerts}
              onClick={() => handleToggleNotification('deductionAlerts')}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary ${
                notifPrefs.deductionAlerts ? 'bg-primary' : 'bg-surface-container-high'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  notifPrefs.deductionAlerts ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Loan Decisions */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-bold text-sm sm:text-base text-on-surface">Loan decisions</p>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Alerts on credit applications, officer approvals, committee reviews, and disbursements.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notifPrefs.loanDecisions}
              onClick={() => handleToggleNotification('loanDecisions')}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary ${
                notifPrefs.loanDecisions ? 'bg-primary' : 'bg-surface-container-high'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  notifPrefs.loanDecisions ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Order Updates */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-bold text-sm sm:text-base text-on-surface">Order updates</p>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Notifications regarding commodity foodstuff packages, household inventory, and pickup slips.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notifPrefs.orderUpdates}
              onClick={() => handleToggleNotification('orderUpdates')}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary ${
                notifPrefs.orderUpdates ? 'bg-primary' : 'bg-surface-container-high'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  notifPrefs.orderUpdates ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Society Announcements */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="font-bold text-sm sm:text-base text-on-surface">Society announcements</p>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Notice of Annual General Meetings (AGM), annual dividend distributions, and administrative holiday closures.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notifPrefs.announcements}
              onClick={() => handleToggleNotification('announcements')}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary ${
                notifPrefs.announcements ? 'bg-primary' : 'bg-surface-container-high'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  notifPrefs.announcements ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================
          SECTION 3: DISPLAY
          - Text size (Normal, Large, Extra large)
          - Large big controls for older members
         ======================================================== */}
      <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center gap-3 border-b border-outline-variant/50 pb-4">
          <div className="w-10 h-10 rounded-xl bg-tertiary/15 text-tertiary flex items-center justify-center shrink-0">
            <Type size={22} />
          </div>
          <div>
            <h2 className="font-headline font-bold text-lg text-on-surface">Display & Reading Size</h2>
            <p className="text-xs sm:text-sm text-on-surface-variant">
              Adjust the text magnification across your member dashboard for comfortable reading.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs sm:text-sm text-on-surface-variant">
            Older members and members with vision preferences can increase the font scale at any time:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
            {[
              { key: 'normal', label: 'Normal', desc: 'Standard 100%' },
              { key: 'large', label: 'Large', desc: 'Comfortable +14%' },
              { key: 'xl', label: 'Extra large', desc: 'High visibility +28%' }
            ].map((opt) => {
              const isSelected = currentTextSize === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleSelectTextSize(opt.key as 'normal' | 'large' | 'xl')}
                  className={`min-h-[64px] p-4 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-primary text-on-primary border-primary shadow-md ring-2 ring-primary/30'
                      : 'bg-surface-container-low hover:bg-surface-container text-on-surface border-outline-variant/70'
                  }`}
                >
                  <span className={`font-extrabold ${opt.key === 'xl' ? 'text-xl' : opt.key === 'large' ? 'text-lg' : 'text-base'}`}>
                    {opt.label}
                  </span>
                  <span className={`text-xs mt-1 ${isSelected ? 'text-on-primary/80 font-medium' : 'text-on-surface-variant'}`}>
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

export default MemberSecurityTab;
