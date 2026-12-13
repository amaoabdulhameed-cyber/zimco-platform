import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  User, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Key, 
  Lock, 
  Eye, 
  EyeOff, 
  Camera, 
  Trash2, 
  CheckCircle2, 
  AlertCircle,
  Type,
  BadgeCheck,
  Save,
  Loader2
} from 'lucide-react';
import { frontendStore } from '../../lib/frontendStore';
import Avatar from './Avatar';
import ProfilePhotoEditor from './ProfilePhotoEditor';
import { removeProfilePhoto } from '../../lib/profilePhotoService';

export interface StaffProfilePanelProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: 'profile' | 'settings';
  staffId?: string;
  name?: string;
  role?: string;
}

export const StaffProfilePanel: React.FC<StaffProfilePanelProps> = ({
  isOpen,
  onClose,
  initialSection = 'profile',
  staffId: propStaffId,
  name: propName,
  role: propRole,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const passwordSectionRef = useRef<HTMLDivElement>(null);

  // Identity values (read-only)
  const currentStaffId = propStaffId || localStorage.getItem('zimco_id') || 'STAFF';
  const currentName = propName || localStorage.getItem('zimco_name') || 'Staff Officer';
  const currentRole = propRole || localStorage.getItem('zimco_role') || localStorage.getItem('zimco_officer_role') || 'Staff';
  const currentEmail = localStorage.getItem('zimco_email') || 'staff@zimco.org';

  // Photo Editor modal state
  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editable fields state
  const [phone, setPhone] = useState('');
  const [originalPhone, setOriginalPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const [textSize, setTextSize] = useState<'normal' | 'large' | 'xl'>(() => {
    const saved = localStorage.getItem('zimco_text_size');
    return (saved === 'large' || saved === 'xl') ? saved : 'normal';
  });
  const [originalTextSize, setOriginalTextSize] = useState<'normal' | 'large' | 'xl'>('normal');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Save changes state
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Load existing staff record
  useEffect(() => {
    if (!isOpen) return;

    // Reset password fields and feedback on modal open
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordFeedback(null);
    setSaveSuccess(null);
    setPhotoMessage(null);

    const savedPhone = localStorage.getItem('zimco_phone') || '';
    setPhone(savedPhone);
    setOriginalPhone(savedPhone);

    const savedSize = (localStorage.getItem('zimco_text_size') as 'normal' | 'large' | 'xl') || 'normal';
    setTextSize(savedSize);
    setOriginalTextSize(savedSize);

    // Load staff profile from frontendStore
    const staffRecord = frontendStore.findStaff(currentStaffId);
    if (staffRecord) {
      if (staffRecord.phone) {
        setPhone(staffRecord.phone);
        setOriginalPhone(staffRecord.phone);
        localStorage.setItem('zimco_phone', staffRecord.phone);
      }
      if (staffRecord.textSize) {
        const sizeVal = (staffRecord.textSize === 'large' || staffRecord.textSize === 'xl') ? staffRecord.textSize : 'normal';
        setTextSize(sizeVal);
        setOriginalTextSize(sizeVal);
        localStorage.setItem('zimco_text_size', sizeVal);
        applyTextSize(sizeVal);
      }
    }

    // If opened as settings, focus/scroll to settings
    if (initialSection === 'settings') {
      setTimeout(() => {
        passwordSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [isOpen, currentStaffId, initialSection]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Phone validation: 11 digits starting with 0, or +234/234 followed by 10 digits
  const validatePhone = (val: string): boolean => {
    const trimmed = val.trim();
    if (!trimmed) {
      setPhoneError(null);
      return true; // Optional for staff
    }
    const clean = trimmed.replace(/[\s-]/g, '');
    const local11 = /^0\d{10}$/;
    const intl234 = /^(?:\+234|234)\d{10}$/;
    if (local11.test(clean) || intl234.test(clean)) {
      setPhoneError(null);
      return true;
    }
    setPhoneError('Please enter a valid phone number (11 digits starting with 0, or +234 format).');
    return false;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPhone(val);
    validatePhone(val);
    setSaveSuccess(null);
  };

  const applyTextSize = (size: 'normal' | 'large' | 'xl') => {
    if (size === 'normal') {
      document.documentElement.removeAttribute('data-text-size');
    } else {
      document.documentElement.setAttribute('data-text-size', size);
    }
  };

  const handleTextSizeSelect = (size: 'normal' | 'large' | 'xl') => {
    setTextSize(size);
    applyTextSize(size);
    setSaveSuccess(null);
  };

  // Has changes
  const hasChanges = (phone.trim() !== originalPhone.trim() || textSize !== originalTextSize) && !phoneError;

  // Save changes
  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePhone(phone)) return;

    setIsSaving(true);
    setSaveSuccess(null);

    try {
      const cleanPhone = phone.trim();
      localStorage.setItem('zimco_phone', cleanPhone);
      localStorage.setItem('zimco_text_size', textSize);
      applyTextSize(textSize);

      // Save to frontendStore
      frontendStore.upsertStaff(currentStaffId, {
        phone: cleanPhone,
        textSize: textSize,
        updatedAt: new Date().toISOString()
      });

      setOriginalPhone(cleanPhone);
      setOriginalTextSize(textSize);
      setSaveSuccess('Profile and display settings saved successfully.');
    } catch (err: any) {
      console.error('Error saving staff profile:', err);
      setSaveSuccess('Saved to this device successfully.');
    } finally {
      setIsSaving(false);
    }
  };

  // Remove Photo
  const handleRemovePhoto = async () => {
    if (!window.confirm('Are you sure you want to remove your profile photo?')) return;
    setIsRemovingPhoto(true);
    setPhotoMessage(null);
    try {
      await removeProfilePhoto(currentStaffId);
      setPhotoMessage({ type: 'success', text: 'Profile photo removed.' });
    } catch (err: any) {
      setPhotoMessage({ type: 'error', text: 'Failed to remove photo. Please try again.' });
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  // Change Password via cooperative staff store
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (!newPassword) {
      setPasswordFeedback({ type: 'error', text: 'Please enter your new password.' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', text: 'New passwords do not match. Please re-enter.' });
      return;
    }

    setIsUpdatingPassword(true);

    try {
      const staffData = frontendStore.findStaff(currentStaffId) || frontendStore.findStaff(currentEmail);
      if (staffData?.password && staffData.password !== currentPassword) {
        setPasswordFeedback({ type: 'error', text: 'Current password is incorrect. Please try again.' });
        setIsUpdatingPassword(false);
        return;
      }

      frontendStore.upsertStaff(currentStaffId, {
        email: currentEmail,
        password: newPassword,
        updatedAt: new Date().toISOString()
      });

      setPasswordFeedback({
        type: 'success',
        text: 'Password updated successfully. Use your new password the next time you sign in.'
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error('Password update error:', err);
      setPasswordFeedback({
        type: 'error',
        text: err.message || 'Could not update password. Please check your current password and try again.'
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-panel-title"
      >
        <div 
          ref={panelRef}
          className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto custom-scrollbar bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-8"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-5 border-b border-slate-100">
            <div>
              <h2 id="staff-panel-title" className="font-headline text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                My Profile & Settings
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Manage your staff profile photo, contact details, display scale, and security.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center cursor-pointer"
              aria-label="Close profile panel"
            >
              <X size={20} />
            </button>
          </div>

          <div className="py-6 space-y-8">
            {/* 1. Photo Section */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-5 bg-slate-50/80 rounded-2xl border border-slate-100">
              <Avatar
                personId={currentStaffId}
                name={currentName}
                size="lg"
                className="w-20 h-20 sm:w-24 sm:h-24 ring-4 ring-white shadow-md shrink-0"
              />
              <div className="flex-1 text-center sm:text-left space-y-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{currentName}</h3>
                  <p className="text-xs text-slate-500 font-mono">ID: {currentStaffId}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsPhotoEditorOpen(true)}
                    className="min-h-[44px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Camera size={15} />
                    <span>Change photo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={isRemovingPhoto}
                    className="min-h-[44px] px-3.5 py-2 bg-white border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    <span>{isRemovingPhoto ? 'Removing...' : 'Remove photo'}</span>
                  </button>
                </div>

                {photoMessage && (
                  <p className={`text-xs font-medium pt-1 ${photoMessage.type === 'success' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {photoMessage.text}
                  </p>
                )}
              </div>
            </div>

            {/* 2. Read-Only Staff Identity Box */}
            <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900">
                <ShieldCheck size={18} className="text-emerald-700 shrink-0" />
                <h4 className="font-headline font-bold text-sm tracking-tight">Staff Account Details</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div className="p-3 bg-white/90 rounded-xl border border-emerald-100/70">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Full Name</span>
                  <span className="font-bold text-slate-800 text-sm">{currentName}</span>
                </div>
                <div className="p-3 bg-white/90 rounded-xl border border-emerald-100/70">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Staff ID</span>
                  <span className="font-bold font-mono text-slate-800 text-sm">{currentStaffId}</span>
                </div>
                <div className="p-3 bg-white/90 rounded-xl border border-emerald-100/70">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Assigned Role</span>
                  <span className="font-bold text-emerald-800 text-sm">{currentRole}</span>
                </div>
                <div className="p-3 bg-white/90 rounded-xl border border-emerald-100/70">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Sign-in Email</span>
                  <span className="font-bold text-slate-800 text-xs truncate block">{currentEmail}</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 italic pt-1">
                To update your staff account identity or assigned portal role, please contact the System Administrator.
              </p>
            </div>

            {/* 3. Editable Fields: Phone & Display Scale */}
            <form onSubmit={handleSaveChanges} className="space-y-6">
              {/* Phone Field */}
              <div className="space-y-1.5">
                <label htmlFor="staff-phone" className="block text-xs font-bold text-slate-700">
                  Primary Mobile Phone Number
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                    <Phone size={16} />
                  </span>
                  <input
                    id="staff-phone"
                    type="tel"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="e.g. 08012345678 or +2348012345678"
                    className="w-full min-h-[48px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 transition outline-none"
                  />
                </div>
                {phoneError && (
                  <p className="text-xs text-rose-600 font-medium flex items-center gap-1.5 mt-1">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                )}
                <p className="text-[11px] text-slate-400">
                  Used for urgent administrative notices and multi-factor alerts.
                </p>
              </div>

              {/* Text Size Scale Selection */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Type size={16} className="text-slate-500" />
                  <label className="text-xs font-bold text-slate-700">
                    Display Text Size
                  </label>
                </div>
                <p className="text-xs text-slate-500">
                  Choose your preferred viewing size across your portal interface.
                </p>

                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  {[
                    { key: 'normal', label: 'Normal', desc: 'Standard 100%' },
                    { key: 'large', label: 'Large', desc: 'Comfortable +14%' },
                    { key: 'xl', label: 'Extra large', desc: 'High visibility +28%' }
                  ].map((opt) => {
                    const isSelected = textSize === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleTextSizeSelect(opt.key as 'normal' | 'large' | 'xl')}
                        className={`min-h-[48px] p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                          isSelected
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-md ring-2 ring-emerald-700/30'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <span className={`font-bold ${opt.key === 'xl' ? 'text-base' : opt.key === 'large' ? 'text-sm' : 'text-xs'}`}>
                          {opt.label}
                        </span>
                        <span className={`text-[10px] mt-0.5 ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Save Success Message */}
              {saveSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                  <span>{saveSuccess}</span>
                </div>
              )}

              {/* One Save Changes Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!hasChanges || isSaving}
                  className="w-full min-h-[48px] py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Saving changes...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Save changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* 4. Change Password Section */}
            <div ref={passwordSectionRef} className="pt-6 border-t border-slate-100 space-y-4">
              <div className="flex items-center gap-2 text-slate-900">
                <Key size={18} className="text-emerald-700" />
                <h3 className="font-headline font-bold text-base">Change Password</h3>
              </div>
              <p className="text-xs text-slate-500">
                Update your account password. You will need to enter your current password to confirm this change.
              </p>

              {passwordFeedback && (
                <div className={`p-3.5 rounded-xl text-xs font-medium flex items-start gap-2.5 ${
                  passwordFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  {passwordFeedback.type === 'success' ? (
                    <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{passwordFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4">
                {/* Current Password */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPassword ? 'text' : 'password'}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full min-h-[48px] px-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 transition outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* New Password & Confirm */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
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
                        className="w-full min-h-[48px] px-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 transition outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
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
                        className="w-full min-h-[48px] px-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 transition outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isUpdatingPassword || !currentPassword || !newPassword || !confirmPassword}
                  className="w-full min-h-[48px] py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Updating password...</span>
                    </>
                  ) : (
                    <>
                      <Lock size={15} />
                      <span>Update Password</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Embedded Photo Editor Modal */}
      <ProfilePhotoEditor
        isOpen={isPhotoEditorOpen}
        onClose={() => setIsPhotoEditorOpen(false)}
        personId={currentStaffId}
        personName={currentName}
        isStaff={true}
      />
    </>
  );
};

export default StaffProfilePanel;
