import React, { useState, useEffect } from 'react';
import { apiClient } from '../../lib/apiClient';
import Avatar from '../../components/shared/Avatar';
import {
  saveProfilePhoto,
  removeProfilePhoto,
  useProfilePhoto,
} from '../../lib/profilePhotoService';
import ProfilePhotoEditor from '../../components/shared/ProfilePhotoEditor';
import {
  User,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  Key,
  Save,
  Camera,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export default function StaffProfile() {
  const staffId = localStorage.getItem('zimco_id') || 'ZIM-STAFF-001';
  const role =
    localStorage.getItem('zimco_role') ||
    localStorage.getItem('zimco_officer_role') ||
    'Staff';

  const photoUrl = useProfilePhoto(staffId);
  const [editorFile, setEditorFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    fullName: localStorage.getItem('zimco_name') || 'Staff Officer',
    email: localStorage.getItem('zimco_email') || '',
    phone: localStorage.getItem('zimco_phone') || '',
    department: localStorage.getItem('zimco_dept') || 'Cooperative Operations',
  });

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    apiClient.auth
      .me()
      .then((me: any) => {
        if (!me) return;
        setForm({
          fullName: me.fullName || me.name || form.fullName,
          email: me.email || form.email,
          phone: me.phone || form.phone,
          department: me.department || form.department,
        });
      })
      .catch(() => {
        // Keep localStorage values if offline
      });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setBanner(null);
    try {
      await apiClient.staff.upsert(staffId, {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
      });
      localStorage.setItem('zimco_name', form.fullName.trim());
      localStorage.setItem('zimco_phone', form.phone.trim());
      localStorage.setItem('zimco_dept', form.department.trim());
      setBanner({ type: 'success', message: 'Staff profile updated successfully.' });
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.message || 'Could not update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (pwdForm.newPassword.length < 6) {
      setBanner({
        type: 'error',
        message: 'New password must be at least 6 characters.',
      });
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setBanner({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setSavingPwd(true);
    try {
      await apiClient.auth.changePassword(
        pwdForm.currentPassword,
        pwdForm.newPassword
      );
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setBanner({ type: 'success', message: 'Password updated successfully.' });
    } catch (err: any) {
      setBanner({
        type: 'error',
        message: err?.message || 'Failed to change password.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {banner && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 ${
            banner.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-200'
              : 'bg-emerald-50 text-emerald-900 border-emerald-200'
          }`}
        >
          {banner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Identity Header Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <Avatar personId={staffId} name={form.fullName} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline font-bold text-lg text-slate-900">
                {form.fullName}
              </h2>
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                {role}
              </span>
            </div>
            <p className="font-mono text-xs text-slate-500 mt-1">{staffId}</p>
            <p className="text-xs text-slate-500 mt-0.5">{form.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition">
            <Camera className="w-4 h-4" />
            <span>Change Photo</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setEditorFile(file);
                e.target.value = '';
              }}
            />
          </label>
          {photoUrl && (
            <button
              type="button"
              onClick={() => removeProfilePhoto(staffId)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {/* Profile Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4"
      >
        <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <h3 className="font-headline font-bold text-base text-slate-900">
            Staff Identity &amp; Contact Details
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>Official Email</span>
            </label>
            <input
              type="email"
              disabled
              value={form.email}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>Phone Number</span>
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              <span>Department / Unit</span>
            </label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {savingProfile ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save Profile</span>
          </button>
        </div>
      </form>

      {/* Password Update Card */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4"
      >
        <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
          <Key className="w-4 h-4 text-emerald-700" />
          <h3 className="font-headline font-bold text-base text-slate-900">
            Change Security Password
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwdForm.currentPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, currentPassword: e.target.value })
              }
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              New Password
            </label>
            <input
              type="password"
              required
              value={pwdForm.newPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, newPassword: e.target.value })
              }
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={pwdForm.confirmPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
              }
              className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingPwd}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {savingPwd ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Key className="w-4 h-4" />
            )}
            <span>Update Password</span>
          </button>
        </div>
      </form>

      {editorFile && (
        <ProfilePhotoEditor
          isOpen={Boolean(editorFile)}
          personId={staffId}
          personName={form.fullName}
          isStaff={true}
          onClose={() => setEditorFile(null)}
          onPhotoSaved={() => setEditorFile(null)}
        />
      )}
    </div>
  );
}
