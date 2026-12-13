import React, { useState, useEffect, useMemo } from 'react';
import { 
  User, 
  ShieldCheck, 
  Mail, 
  Phone, 
  MapPin, 
  Building2, 
  IdCard, 
  Camera, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  Lock, 
  Users, 
  Info,
  Loader2
} from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import Avatar from './shared/Avatar';
import ProfilePhotoEditor from './shared/ProfilePhotoEditor';
import { removeProfilePhoto } from '../lib/profilePhotoService';

interface MemberProfileProps {
  memberData: any;
  transactions?: any[];
  onUpdateMemberData?: (updatedData: any) => void;
  onNavigateToKYC?: () => void;
  onNavigateToTopUp?: () => void;
  onNavigateToWithdrawal?: () => void;
  onNavigateToYearly?: () => void;
}

export default function MemberProfile({
  memberData,
  onUpdateMemberData,
}: MemberProfileProps) {
  const memberId = memberData?.id || localStorage.getItem('zimco_id') || 'ZIM-MEMBER';
  const docId = memberData?.docId || memberId;

  // Photo Editor Modal state
  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Initial values from memberData
  const initialData = useMemo(() => ({
    email: memberData?.email || '',
    phone: memberData?.phone || '',
    altPhone: memberData?.altPhone || '',
    address: memberData?.address || '',
    // Beneficiary / Next of Kin
    nextOfKinName: memberData?.nextOfKinName || '',
    nextOfKinRelationship: memberData?.nextOfKinRelationship || 'Spouse',
    nextOfKinPhone: memberData?.nextOfKinPhone || '',
    nextOfKinEmail: memberData?.nextOfKinEmail || '',
    nextOfKinAddress: memberData?.nextOfKinAddress || '',
  }), [memberData]);

  // Form State
  const [formData, setFormData] = useState(initialData);

  // Keep form in sync when memberData initially loads
  useEffect(() => {
    setFormData(initialData);
  }, [initialData]);

  // Validation errors
  const [errors, setErrors] = useState<{
    email?: string;
    phone?: string;
    altPhone?: string;
    nextOfKinPhone?: string;
    nextOfKinEmail?: string;
  }>({});

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);

  // Phone validator: 11 digits starting with 0, or +234/234 followed by 10 digits
  const validatePhone = (phone: string, isRequired = false): string | undefined => {
    const trimmed = phone.trim();
    if (!trimmed) {
      return isRequired ? 'Phone number is required.' : undefined;
    }
    const clean = trimmed.replace(/[\s-]/g, '');
    const local11 = /^0\d{10}$/;
    const intl234 = /^(?:\+234|234)\d{10}$/;
    if (!local11.test(clean) && !intl234.test(clean)) {
      return 'Please enter a valid phone number (11 digits starting with 0, or +234 format).';
    }
    return undefined;
  };

  // Email validator
  const validateEmail = (email: string, isRequired = false): string | undefined => {
    const trimmed = email.trim();
    if (!trimmed) {
      return isRequired ? 'Email address is required.' : undefined;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return 'Please enter a valid email address (e.g. name@example.com).';
    }
    return undefined;
  };

  // Run full validation
  const validateAll = (data: typeof formData) => {
    const newErrors: typeof errors = {};
    const emailErr = validateEmail(data.email, true);
    if (emailErr) newErrors.email = emailErr;

    const phoneErr = validatePhone(data.phone, true);
    if (phoneErr) newErrors.phone = phoneErr;

    if (data.altPhone.trim()) {
      const altErr = validatePhone(data.altPhone, false);
      if (altErr) newErrors.altPhone = altErr;
    }

    if (data.nextOfKinPhone.trim()) {
      const nokPhoneErr = validatePhone(data.nextOfKinPhone, false);
      if (nokPhoneErr) newErrors.nextOfKinPhone = nokPhoneErr;
    }

    if (data.nextOfKinEmail.trim()) {
      const nokEmailErr = validateEmail(data.nextOfKinEmail, false);
      if (nokEmailErr) newErrors.nextOfKinEmail = nokEmailErr;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Check if anything has changed
  const isDirty = useMemo(() => {
    return (
      formData.email.trim() !== initialData.email.trim() ||
      formData.phone.trim() !== initialData.phone.trim() ||
      formData.altPhone.trim() !== initialData.altPhone.trim() ||
      formData.address.trim() !== initialData.address.trim() ||
      formData.nextOfKinName.trim() !== initialData.nextOfKinName.trim() ||
      formData.nextOfKinRelationship.trim() !== initialData.nextOfKinRelationship.trim() ||
      formData.nextOfKinPhone.trim() !== initialData.nextOfKinPhone.trim() ||
      formData.nextOfKinEmail.trim() !== initialData.nextOfKinEmail.trim() ||
      formData.nextOfKinAddress.trim() !== initialData.nextOfKinAddress.trim()
    );
  }, [formData, initialData]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = 'You have unsaved profile changes. Are you sure you want to leave?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setSaveSuccessMessage(null);
    setSaveErrorMessage(null);

    // Live validation
    if (name === 'email') {
      setErrors(prev => ({ ...prev, email: validateEmail(value, true) }));
    } else if (name === 'phone') {
      setErrors(prev => ({ ...prev, phone: validatePhone(value, true) }));
    } else if (name === 'altPhone') {
      setErrors(prev => ({ ...prev, altPhone: validatePhone(value, false) }));
    } else if (name === 'nextOfKinPhone') {
      setErrors(prev => ({ ...prev, nextOfKinPhone: validatePhone(value, false) }));
    } else if (name === 'nextOfKinEmail') {
      setErrors(prev => ({ ...prev, nextOfKinEmail: validateEmail(value, false) }));
    }
  };

  // Save changes handler
  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAll(formData)) {
      setSaveErrorMessage('Please correct the highlighted issues before saving.');
      return;
    }

    setIsSaving(true);
    setSaveSuccessMessage(null);
    setSaveErrorMessage(null);

    try {
      const updatedPayload = {
        ...memberData,
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        altPhone: formData.altPhone.trim(),
        address: formData.address.trim(),
        nextOfKinName: formData.nextOfKinName.trim(),
        nextOfKinRelationship: formData.nextOfKinRelationship.trim(),
        nextOfKinPhone: formData.nextOfKinPhone.trim(),
        nextOfKinEmail: formData.nextOfKinEmail.trim(),
        nextOfKinAddress: formData.nextOfKinAddress.trim(),
        updatedAt: new Date().toISOString()
      };

      // 1. Persist all profile and next-of-kin fields to PostgreSQL
      const savedMember = await apiClient.members.upsert(memberId || docId, {
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        altPhone: formData.altPhone.trim(),
        address: formData.address.trim(),
        nextOfKinName: formData.nextOfKinName.trim(),
        nextOfKinRelationship: formData.nextOfKinRelationship.trim(),
        nextOfKinPhone: formData.nextOfKinPhone.trim(),
        nextOfKinEmail: formData.nextOfKinEmail.trim(),
        nextOfKinAddress: formData.nextOfKinAddress.trim(),
      });
      Object.assign(updatedPayload, savedMember);

      // 2. Persist to localStorage cache
      localStorage.setItem('zimco_cached_member_data', JSON.stringify(updatedPayload));
      localStorage.setItem('zimco_phone', formData.phone.trim());

      // 3. Callback to parent
      if (onUpdateMemberData) {
        onUpdateMemberData(updatedPayload);
      }

      setSaveSuccessMessage('Your profile changes have been saved successfully.');
      setTimeout(() => setSaveSuccessMessage(null), 6000);
    } catch (err: any) {
      console.error('Error saving member profile:', err);
      setSaveErrorMessage('Unable to save changes right now. Please check your network and try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Remove photo handler
  const handleRemovePhoto = async () => {
    if (!window.confirm('Are you sure you want to remove your profile photo?')) return;
    setIsRemovingPhoto(true);
    setPhotoMessage(null);
    try {
      await removeProfilePhoto(memberId);
      setPhotoMessage({ type: 'success', text: 'Profile photo removed.' });
      setTimeout(() => setPhotoMessage(null), 4000);
    } catch (err: any) {
      setPhotoMessage({ type: 'error', text: 'Failed to remove photo. Please try again.' });
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  const displayName = memberData?.fullName || memberData?.name || localStorage.getItem('zimco_name') || 'Cooperative Member';
  const displayZimId = memberData?.id || memberId;
  const displayStaffId = memberData?.staffId || memberData?.payrollId || 'Not registered';
  const displayDepartment = memberData?.department || 'General Membership';

  const hasValidationErrors = Object.values(errors).some(Boolean);
  const isSaveDisabled = !isDirty || hasValidationErrors || isSaving;

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* Title */}
      <div>
        <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
          My Profile
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">
          View your registered society details and keep your personal contact information up to date.
        </p>
      </div>

      {/* 1. Photo Section */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <Avatar
            personId={memberId}
            name={displayName}
            size="lg"
            className="w-24 h-24 sm:w-28 sm:h-28 ring-4 ring-primary/10 shadow-md shrink-0"
          />
          <div className="flex-1 text-center sm:text-left space-y-2">
            <div>
              <h2 className="font-headline font-bold text-lg text-on-surface">{displayName}</h2>
              <p className="text-xs sm:text-sm font-mono text-on-surface-variant">ZIM ID: {displayZimId}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsPhotoEditorOpen(true)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-sm hover:bg-primary/90 transition shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <Camera size={18} />
                <span>Change photo</span>
              </button>

              <button
                type="button"
                onClick={handleRemovePhoto}
                disabled={isRemovingPhoto}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-outline-variant/80 bg-surface-container-low text-on-surface font-bold text-sm hover:text-error hover:bg-error-container/20 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={16} />
                <span>{isRemovingPhoto ? 'Removing...' : 'Remove photo'}</span>
              </button>
            </div>

            {photoMessage && (
              <p className={`text-xs font-semibold pt-1 ${photoMessage.type === 'success' ? 'text-primary' : 'text-error'}`}>
                {photoMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 2. Read-Only Box: "Your society details" */}
      <div className="bg-surface-container-low border border-outline-variant/70 rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5 text-primary">
          <Lock size={20} className="shrink-0" />
          <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
            Your society details
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          <div className="p-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/50">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
              Full Name
            </span>
            <span className="font-bold text-on-surface text-base block">{displayName}</span>
          </div>

          <div className="p-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/50">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
              ZIM ID
            </span>
            <span className="font-mono font-bold text-primary text-base block">{displayZimId}</span>
          </div>

          <div className="p-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/50">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
              Staff / Payroll ID
            </span>
            <span className="font-mono font-bold text-on-surface text-base block">{displayStaffId}</span>
          </div>

          <div className="p-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/50">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
              Department
            </span>
            <span className="font-bold text-on-surface text-base block">{displayDepartment}</span>
          </div>
        </div>

        <div className="flex items-start gap-2 pt-1 text-xs text-on-surface-variant">
          <Info size={16} className="text-primary shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">
            To change these, contact the society office. These details are verified by the Bursary to match your monthly payroll deductions.
          </p>
        </div>
      </div>

      {/* 3. Editable Fields: Contact Information & Beneficiary Details */}
      <form onSubmit={handleSaveChanges} className="space-y-6">
        {/* Contact Information Section */}
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5 text-primary border-b border-outline-variant/40 pb-3">
            <Mail size={20} className="shrink-0" />
            <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
              Contact Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Contact Email */}
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="member-email" className="block text-sm font-bold text-on-surface">
                Contact Email Address
              </label>
              <div className="relative">
                <input
                  id="member-email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. member@zimco.org"
                  className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
                />
              </div>
              {errors.email ? (
                <p className="text-xs text-error font-medium flex items-center gap-1.5 mt-1">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errors.email}</span>
                </p>
              ) : (
                <p className="text-xs text-on-surface-variant mt-1">
                  Changing this contact email does not change how you sign in.
                </p>
              )}
            </div>

            {/* Primary Mobile Phone */}
            <div className="space-y-1.5">
              <label htmlFor="member-phone" className="block text-sm font-bold text-on-surface">
                Primary Mobile Phone
              </label>
              <input
                id="member-phone"
                name="phone"
                type="tel"
                required
                value={formData.phone}
                onChange={handleChange}
                placeholder="e.g. 08012345678"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
              {errors.phone && (
                <p className="text-xs text-error font-medium flex items-center gap-1.5 mt-1">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errors.phone}</span>
                </p>
              )}
            </div>

            {/* Alternative / WhatsApp Phone */}
            <div className="space-y-1.5">
              <label htmlFor="member-altPhone" className="block text-sm font-bold text-on-surface">
                Alternative / WhatsApp Phone
              </label>
              <input
                id="member-altPhone"
                name="altPhone"
                type="tel"
                value={formData.altPhone}
                onChange={handleChange}
                placeholder="e.g. 08087654321 (optional)"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
              {errors.altPhone && (
                <p className="text-xs text-error font-medium flex items-center gap-1.5 mt-1">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errors.altPhone}</span>
                </p>
              )}
            </div>

            {/* Residential Address */}
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="member-address" className="block text-sm font-bold text-on-surface">
                Residential Address
              </label>
              <input
                id="member-address"
                name="address"
                type="text"
                value={formData.address}
                onChange={handleChange}
                placeholder="Street address, residential estate, or quarter"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
            </div>
          </div>
        </div>

        {/* Beneficiary Details Section */}
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center gap-2.5 text-primary border-b border-outline-variant/40 pb-3">
            <Users size={20} className="shrink-0" />
            <div>
              <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
                Beneficiary & Next of Kin
              </h2>
              <p className="text-xs text-on-surface-variant">
                Designated beneficiary for cooperative welfare, dividends, and estate distribution.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Beneficiary Full Name */}
            <div className="space-y-1.5">
              <label htmlFor="member-nokName" className="block text-sm font-bold text-on-surface">
                Beneficiary Full Name
              </label>
              <input
                id="member-nokName"
                name="nextOfKinName"
                type="text"
                value={formData.nextOfKinName}
                onChange={handleChange}
                placeholder="Full legal name of beneficiary"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
            </div>

            {/* Relationship */}
            <div className="space-y-1.5">
              <label htmlFor="member-nokRel" className="block text-sm font-bold text-on-surface">
                Relationship
              </label>
              <select
                id="member-nokRel"
                name="nextOfKinRelationship"
                value={formData.nextOfKinRelationship}
                onChange={handleChange}
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none cursor-pointer"
              >
                <option value="Spouse">Spouse</option>
                <option value="Child">Child / Dependant</option>
                <option value="Sibling">Sibling (Brother / Sister)</option>
                <option value="Parent">Parent (Father / Mother)</option>
                <option value="Next of Kin">Next of Kin</option>
                <option value="Other">Other Relative</option>
              </select>
            </div>

            {/* Beneficiary Phone */}
            <div className="space-y-1.5">
              <label htmlFor="member-nokPhone" className="block text-sm font-bold text-on-surface">
                Beneficiary Phone Number
              </label>
              <input
                id="member-nokPhone"
                name="nextOfKinPhone"
                type="tel"
                value={formData.nextOfKinPhone}
                onChange={handleChange}
                placeholder="e.g. 08012345678"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
              {errors.nextOfKinPhone && (
                <p className="text-xs text-error font-medium flex items-center gap-1.5 mt-1">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errors.nextOfKinPhone}</span>
                </p>
              )}
            </div>

            {/* Beneficiary Email */}
            <div className="space-y-1.5">
              <label htmlFor="member-nokEmail" className="block text-sm font-bold text-on-surface">
                Beneficiary Email Address
              </label>
              <input
                id="member-nokEmail"
                name="nextOfKinEmail"
                type="email"
                value={formData.nextOfKinEmail}
                onChange={handleChange}
                placeholder="e.g. beneficiary@example.com (optional)"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
              {errors.nextOfKinEmail && (
                <p className="text-xs text-error font-medium flex items-center gap-1.5 mt-1">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errors.nextOfKinEmail}</span>
                </p>
              )}
            </div>

            {/* Beneficiary Address */}
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="member-nokAddress" className="block text-sm font-bold text-on-surface">
                Beneficiary Residential Address
              </label>
              <input
                id="member-nokAddress"
                name="nextOfKinAddress"
                type="text"
                value={formData.nextOfKinAddress}
                onChange={handleChange}
                placeholder="Street address of beneficiary"
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low border border-outline-variant/70 rounded-xl text-base text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:border-primary transition outline-none"
              />
            </div>
          </div>
        </div>

        {/* Unsaved Changes Banner */}
        {isDirty && !saveSuccessMessage && (
          <div className="p-4 bg-secondary-container/40 border border-secondary/40 rounded-2xl flex items-center justify-between gap-3 text-sm text-on-secondary-container">
            <div className="flex items-center gap-2">
              <Info size={18} className="text-secondary shrink-0" />
              <span>You have unsaved changes. Click Save changes below to record them.</span>
            </div>
          </div>
        )}

        {/* Feedback Messages */}
        {saveSuccessMessage && (
          <div className="p-4 bg-tertiary-container text-on-tertiary-container border border-tertiary/40 rounded-2xl flex items-center gap-3 text-sm font-semibold">
            <CheckCircle2 size={18} className="text-tertiary shrink-0" />
            <span>{saveSuccessMessage}</span>
          </div>
        )}

        {saveErrorMessage && (
          <div className="p-4 bg-error-container text-on-error-container rounded-2xl flex items-center gap-3 text-sm font-semibold">
            <AlertCircle size={18} className="text-error shrink-0" />
            <span>{saveErrorMessage}</span>
          </div>
        )}

        {/* 4. Single Save Changes Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSaveDisabled}
            className="w-full min-h-[48px] py-3.5 px-6 rounded-2xl bg-primary text-on-primary font-bold text-base hover:bg-primary/90 transition shadow-md flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Saving changes...</span>
              </>
            ) : (
              <>
                <Save size={18} />
                <span>Save changes</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Embedded Photo Editor Modal */}
      <ProfilePhotoEditor
        isOpen={isPhotoEditorOpen}
        onClose={() => setIsPhotoEditorOpen(false)}
        personId={memberId}
        personName={displayName}
        isStaff={false}
      />
    </div>
  );
}
