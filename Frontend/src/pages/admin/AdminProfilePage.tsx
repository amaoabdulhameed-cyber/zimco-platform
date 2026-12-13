import React, { useState, useRef, useEffect } from 'react';
import { apiClient } from '../../lib/apiClient';
import AdminLayout from './AdminLayout';
import Avatar from '../../components/shared/Avatar';
import { saveProfilePhoto, removeProfilePhoto, useProfilePhoto } from '../../lib/profilePhotoService';
import { 
  User, 
  Camera, 
  Trash2, 
  Save, 
  CheckCircle2, 
  AlertCircle,
  Mail,
  Phone,
  Building,
  ShieldCheck,
  CreditCard,
  Upload
} from 'lucide-react';

export default function AdminProfilePage() {
  const staffId = localStorage.getItem('zimco_id') || 'ZIM-STAFF-001';
  const role = localStorage.getItem('zimco_role') || localStorage.getItem('zimco_officer_role') || 'Admin';

  const [profileForm, setProfileForm] = useState({
    name: localStorage.getItem('zimco_name') || 'Staff Administrator',
    staffId: staffId,
    department: localStorage.getItem('zimco_dept') || 'Bursary & Administration',
    email: localStorage.getItem('zimco_email') || 'admin@zimco.org',
    phone: localStorage.getItem('zimco_phone') || '+234 802 345 6789'
  });

  useEffect(() => {
    apiClient.auth.me().then((me: any) => {
      if (!me) return;
      setProfileForm((prev) => ({
        ...prev,
        name: me.fullName || me.full_name || prev.name,
        staffId: me.id || prev.staffId,
        department: me.department || prev.department,
        email: me.email || prev.email,
        phone: me.phone || prev.phone,
      }));
    }).catch(() => {});
  }, [staffId]);

  const { photoUrl } = useProfilePhoto(staffId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Handle Photo File Select & Upload
  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WEBP).', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image file size must be less than 5MB.', 'error');
      return;
    }

    setIsUploadingPhoto(true);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result as string;
        
        // Resize and optimize image
        const img = new Image();
        img.src = dataUrl;
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const maxDim = 300;
          let w = img.width;
          let h = img.height;

          if (w > h) {
            if (w > maxDim) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            }
          } else {
            if (h > maxDim) {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }

          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

            localStorage.setItem(`zimco_photo_${staffId}`, optimizedDataUrl);
            await saveProfilePhoto(staffId, optimizedDataUrl);
            showToast('Profile photo updated successfully!', 'success');
          }
          setIsUploadingPhoto(false);
        };
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      showToast('Failed to process image photo.', 'error');
      setIsUploadingPhoto(false);
    }
  };

  // Handle Remove Photo
  const handleRemovePhoto = async () => {
    try {
      localStorage.removeItem(`zimco_photo_${staffId}`);
      await removeProfilePhoto(staffId);
      showToast('Profile photo removed.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to remove profile photo.', 'error');
    }
  };

  // Handle Save Profile Details Form
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.staff.upsert(staffId, {
        fullName: profileForm.name,
        department: profileForm.department,
        phone: profileForm.phone,
      });
      localStorage.setItem('zimco_name', profileForm.name);
      localStorage.setItem('zimco_dept', profileForm.department);
      localStorage.setItem('zimco_phone', profileForm.phone);
      showToast('Staff profile updated in database successfully!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update profile on server.', 'error');
    }
  };

  return (
    <AdminLayout 
      title="My profile" 
      subtitle="Manage your staff profile details and official account credentials"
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

        {/* PROFILE PHOTO & IDENTITY HEADER CARD */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            {/* Avatar Display with Photo Upload Trigger */}
            <div className="relative group shrink-0">
              <Avatar 
                personId={staffId} 
                name={profileForm.name} 
                photoUrl={photoUrl}
                size="lg"
                showBorder={true}
                className="w-24 h-24 sm:w-28 sm:h-28 ring-4 ring-[#0d5236]/20 shadow-md" 
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingPhoto}
                className="absolute bottom-0 right-0 w-9 h-9 bg-[#0d5236] hover:bg-[#093d28] text-white rounded-full flex items-center justify-center shadow-md border-2 border-white transition-transform group-hover:scale-110 cursor-pointer"
                title="Change profile photo"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {profileForm.name}
                </h2>
                <span className="px-3 py-1 bg-[#e3f3ec] text-[#0d5236] text-xs font-extrabold uppercase tracking-wider rounded-lg border border-[#0d5236]/20">
                  {role}
                </span>
              </div>

              <div className="flex items-center justify-center sm:justify-start gap-4 text-xs text-slate-500 font-medium flex-wrap">
                <span className="flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-[#0d5236]" />
                  ID: <strong className="font-mono text-slate-700">{profileForm.staffId}</strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  {profileForm.department}
                </span>
              </div>
            </div>
          </div>

          {/* Hidden File Input for Image Selection */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handlePhotoFileChange}
            accept="image/*"
            className="hidden"
          />

          {/* Photo Actions Button Group */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingPhoto}
              className="px-4 py-2.5 bg-[#0d5236] hover:bg-[#093d28] text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-xs"
            >
              <Upload className="w-4 h-4" />
              <span>{isUploadingPhoto ? 'Uploading...' : 'Change Photo'}</span>
            </button>

            {photoUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 border border-rose-200 transition cursor-pointer"
                title="Remove photo"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* PROFILE DETAILS FORM */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0d5236] flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Personal & Official Information</h3>
              <p className="text-xs text-slate-500">Update your official staff details across the cooperative management system</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5 text-sm font-sans">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Full Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={e => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Staff / Payroll ID *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={profileForm.staffId}
                    onChange={e => setProfileForm({ ...profileForm, staffId: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium font-mono text-xs sm:text-sm"
                  />
                  <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Department / Division
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={profileForm.department}
                    onChange={e => setProfileForm({ ...profileForm, department: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <Building className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  System Access Role
                </label>
                <div className="relative">
                  <input
                    type="text"
                    disabled
                    value={role}
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 font-semibold text-xs sm:text-sm cursor-not-allowed"
                  />
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Official Email Address *
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={profileForm.email}
                    onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-xs">
                  Official Contact Phone Number
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0d5236] text-slate-900 font-medium text-xs sm:text-sm"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <button
                type="submit"
                className="px-6 py-3 bg-[#0d5236] hover:bg-[#093d28] text-white font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer text-xs sm:text-sm"
              >
                <Save className="w-4 h-4" />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </AdminLayout>
  );
}
