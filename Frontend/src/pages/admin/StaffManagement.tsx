import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Edit2,
  UserPlus,
  MoreVertical,
  Info,
  KeyRound,
  Lock,
  Save,
  Shield,
  ShieldCheck,
  Users,
  UserCheck,
  UserX,
  Eye,
  EyeOff,
  AlertTriangle,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react';
import AdminLayout from './AdminLayout';
import { apiClient } from '../../lib/apiClient';
import { frontendStore, notifyAuthChanged } from '../../lib/frontendStore';
import {
  ALL_DASHBOARD_PERMISSIONS,
  DashboardPermission,
  getDefaultPermissionsForRole,
  getStaffPermissions,
} from '../../lib/staffAuth';
import { AllowedDashboardsGrid } from '../../components/shared/AllowedDashboardsGrid';
import {
  AccessTargetStaff,
  DashboardPermissionPills,
  ManageAccessDrawer,
} from '../../components/shared/ManageAccessDrawer';
import { SearchableSelect } from '../../components/shared/SearchableSelect';
import { buildDepartmentOptions } from '../../lib/selectOptions';

export interface StaffRecord {
  id: string;
  staffId: string;
  surname: string;
  firstName: string;
  otherNames: string;
  fullName: string;
  department: string;
  email: string;
  phone: string;
  roleType: string;
  permissions: DashboardPermission[];
  status: 'Active' | 'Inactive';
  joinDate: string;
  password?: string;
}

const STORE_UPDATED_EVENT = 'zimco:store-updated';

function getRoleBadgeStyle(roleType: string): string {
  const r = roleType.toLowerCase();
  if (r.includes('admin')) return 'bg-[#ECFDF5] text-[#0F172A] border-[#D1FAE5]';
  if (r.includes('bursary')) return 'bg-sky-50 text-sky-900 border-sky-200';
  if (r.includes('loan')) return 'bg-amber-50 text-[#B45309] border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export default function StaffManagement() {
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<string>('All');

  // Selection and Slide-Over Drawer control
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [isInfoPanelOpen, setIsInfoPanelOpen] = useState<boolean>(false);
  const [accessDrawerStaff, setAccessDrawerStaff] = useState<AccessTargetStaff | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  // Form State
  const [staffForm, setStaffForm] = useState({
    staffId: '',
    surname: '',
    firstName: '',
    otherNames: '',
    department: 'Executive Admin',
    email: '',
    phone: '',
    roleType: 'Admin',
    permissions: [...ALL_DASHBOARD_PERMISSIONS] as DashboardPermission[],
    status: 'Active' as 'Active' | 'Inactive',
    password: '',
    confirmPassword: '',
  });
  const [permissionsError, setPermissionsError] = useState('');
  const [showAddPwd, setShowAddPwd] = useState(false);
  const [showAddConfirmPwd, setShowAddConfirmPwd] = useState(false);
  const [addPasswordError, setAddPasswordError] = useState('');

  // Password Form State
  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [resetPasswordError, setResetPasswordError] = useState('');

  // Deactivation Confirmation Modal State
  const [deactivateTarget, setDeactivateTarget] = useState<StaffRecord | null>(null);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Close three-dot action menu on outside click
  const actionMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setOpenActionMenuId(null);
      }
    };
    if (openActionMenuId) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [openActionMenuId]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const rawStaff = await apiClient.staff.list();
      const fetched: StaffRecord[] = Array.isArray(rawStaff)
        ? rawStaff.map((data: any, idx: number) => {
            const rawName = String(data.fullName || data.name || 'Staff Officer').trim();
            const parts = rawName.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
            const surname = String(data.surname || parts[0] || 'OFFICER').trim();
            const firstName = String(data.firstName || parts[1] || '').trim();
            const otherNames = String(data.otherNames || parts.slice(2).join(' ') || '').trim();

            const roleValue = data.role || data.roleType || 'Admin';
            const emailValue = data.email || `${String(data.id || data.staffId || 'staff').toLowerCase()}@zimco.org`;
            const idValue = String(data.id || data.staffId || `STF-${idx + 1}`);
            const staffIdValue = String(data.staffId || `STF-2026-${String(idx + 1).padStart(3, '0')}`);
            const localOverride = frontendStore.findStaff(staffIdValue) || frontendStore.findStaff(idValue) || frontendStore.findStaff(emailValue);
            const rawPermissions = Array.isArray(data.permissions)
              ? data.permissions
              : Array.isArray(localOverride?.permissions)
              ? localOverride.permissions
              : undefined;
            return {
              id: idValue,
              staffId: staffIdValue,
              surname: surname.toUpperCase(),
              firstName,
              otherNames,
              fullName: `${surname.toUpperCase()}${firstName ? ', ' + firstName : ''}${otherNames ? ' ' + otherNames : ''}`,
              department: data.department || (roleValue === 'Bursary' ? 'Bursary Desk' : 'Executive Admin'),
              email: emailValue,
              phone: data.phone || '—',
              roleType: roleValue,
              permissions: getStaffPermissions({ role: roleValue, email: emailValue, permissions: rawPermissions }),
              status: data.status === 'suspended' || data.status === 'Inactive' ? 'Inactive' : 'Active',
              joinDate: data.createdAt
                ? new Date(data.createdAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : '15 Jan 2021',
              password: data.password,
            };
          })
        : [];

      setStaffList(fetched);
      if (fetched.length > 0) {
        setSelectedStaffId((prev) => (fetched.some((s) => s.id === prev) ? prev : fetched[0].id));
      } else {
        setSelectedStaffId('');
      }
    } catch {
      showToast('Unable to load staff directory', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadStaff();

    const handleStoreUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ collection?: string }>).detail;
      if (!detail?.collection || detail.collection === 'staff') {
        loadStaff();
      }
    };

    window.addEventListener(STORE_UPDATED_EVENT, handleStoreUpdate as EventListener);
    return () => {
      window.removeEventListener(STORE_UPDATED_EVENT, handleStoreUpdate as EventListener);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [loadStaff]);

  // Distinct role filters
  const roleOptions = useMemo(() => {
    const set = new Set<string>(['Admin', 'Bursary', 'Loan Officer', 'Auditor', 'Support']);
    staffList.forEach((s) => {
      if (s.roleType) set.add(s.roleType);
    });
    return ['All', ...Array.from(set)];
  }, [staffList]);

  // Filtered staff list
  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.staffId.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.roleType.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q);

      const matchesStatus = activeTab === 'all' || s.status.toLowerCase() === activeTab;
      const matchesRole = roleFilter === 'All' || s.roleType.toLowerCase() === roleFilter.toLowerCase();
      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [staffList, searchQuery, activeTab, roleFilter]);

  // Counts
  const activeCount = useMemo(() => staffList.filter((s) => s.status === 'Active').length, [staffList]);
  const inactiveCount = useMemo(() => staffList.filter((s) => s.status === 'Inactive').length, [staffList]);
  const distinctRoleCount = useMemo(
    () => new Set(staffList.map((s) => s.roleType.trim().toLowerCase()).filter(Boolean)).size,
    [staffList]
  );

  // Selected Staff Record
  const selectedStaff = useMemo(() => {
    return staffList.find((s) => s.id === selectedStaffId) || filteredStaff[0] || staffList[0] || null;
  }, [staffList, selectedStaffId, filteredStaff]);

  // Avatar initials
  const getInitials = (firstName: string, surname: string) => {
    const f = (firstName || 'A')[0]?.toUpperCase() || 'A';
    const s = (surname || 'G')[0]?.toUpperCase() || 'G';
    return `${f}${s}`;
  };

  // Operation 0: Manage Access - Opens direct multi-dashboard toggle drawer
  const handleManageAccess = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setOpenActionMenuId(null);
    setAccessDrawerStaff({
      id: staff.id,
      staffId: staff.staffId,
      fullName: staff.fullName,
      email: staff.email,
      role: staff.roleType,
      permissions: staff.permissions,
    });
  };

  // Operation 1: Info - Opens Slide-Over Profile Inspection Drawer
  const handleInfoOperation = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setIsInfoPanelOpen(true);
    setOpenActionMenuId(null);
  };

  // Operation 2: Edit - Opens Edit Staff Record Modal
  const handleEditOperation = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setPermissionsError('');
    setStaffForm({
      staffId: staff.staffId,
      surname: staff.surname,
      firstName: staff.firstName,
      otherNames: staff.otherNames,
      department: staff.department,
      email: staff.email,
      phone: staff.phone,
      roleType: staff.roleType,
      permissions: getStaffPermissions({ role: staff.roleType, permissions: staff.permissions }),
      status: staff.status,
      password: staff.password || '',
      confirmPassword: '',
    });
    setIsEditModalOpen(true);
    setOpenActionMenuId(null);
  };

  const handlePrimaryRoleChange = (newRole: string) => {
    setStaffForm((prev) => ({
      ...prev,
      roleType: newRole,
      permissions: getDefaultPermissionsForRole(newRole),
    }));
    setPermissionsError('');
  };

  const handlePermissionsChange = (next: DashboardPermission[]) => {
    setStaffForm((prev) => ({ ...prev, permissions: next }));
    if (next.length > 0) setPermissionsError('');
  };

  const renderPermissionPills = (staff: StaffRecord, showAll = false) => (
    <DashboardPermissionPills
      permissions={staff.permissions}
      role={staff.roleType}
      maxVisible={showAll ? ALL_DASHBOARD_PERMISSIONS.length : 4}
      showCount
    />
  );

  const syncCurrentSessionIfMatching = (staff: StaffRecord) => {
    const currentId = (localStorage.getItem('zimco_id') || '').toUpperCase().trim();
    const currentEmail = (localStorage.getItem('zimco_email') || '').toLowerCase().trim();
    if (
      currentId === staff.staffId.toUpperCase().trim() ||
      currentId === staff.id.toUpperCase().trim() ||
      (currentEmail && currentEmail === staff.email.toLowerCase().trim())
    ) {
      localStorage.setItem('zimco_role', staff.roleType);
      localStorage.setItem('zimco_officer_role', staff.roleType);
      localStorage.setItem('zimco_permissions', JSON.stringify(staff.permissions));
      try {
        const cached = JSON.parse(localStorage.getItem('zimco_cached_admin_data') || '{}');
        localStorage.setItem(
          'zimco_cached_admin_data',
          JSON.stringify({ ...cached, role: staff.roleType, permissions: staff.permissions })
        );
      } catch {
        // ignore cache parse errors
      }
      notifyAuthChanged();
    }
  };

  const isCurrentLoggedInStaff = (staff: StaffRecord): boolean => {
    const currentId = (localStorage.getItem('zimco_id') || '').toUpperCase().trim();
    const currentEmail = (localStorage.getItem('zimco_email') || '').toLowerCase().trim();
    return Boolean(
      (currentId &&
        (currentId === staff.staffId.toUpperCase().trim() ||
          currentId === staff.id.toUpperCase().trim())) ||
        (currentEmail && currentEmail === staff.email.toLowerCase().trim())
    );
  };

  // Operation 3: Admin Reset Password - Opens Reset Password Modal (no current password)
  const handleChangePasswordOperation = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setPasswordForm({
      newPassword: '',
      confirmPassword: '',
    });
    setResetPasswordError('');
    setShowNewPwd(false);
    setShowConfirmPwd(false);
    setIsPasswordModalOpen(true);
    setOpenActionMenuId(null);
  };

  // Open deactivation confirmation or reactivate immediately
  const handleRequestToggleStatus = (staff: StaffRecord) => {
    setOpenActionMenuId(null);
    if (staff.status === 'Active') {
      if (isCurrentLoggedInStaff(staff)) {
        showToast('You cannot deactivate your own logged-in account.', 'error');
        return;
      }
      setDeactivateTarget(staff);
    } else {
      void handleConfirmToggleStatus(staff, 'Active');
    }
  };

  // Toggle Officer Active / Deactivated Status
  const handleConfirmToggleStatus = async (staff: StaffRecord, newStatus: 'Active' | 'Inactive') => {
    const actorName = localStorage.getItem('zimco_name') || 'Admin';
    const actorId = localStorage.getItem('zimco_id') || 'ADMIN';
    const isDeactivating = newStatus === 'Inactive';

    setIsSaving(true);
    try {
      frontendStore.upsertStaff(staff.id, {
        status: isDeactivating ? 'suspended' : 'active',
        updatedAt: new Date().toISOString(),
      });
      await apiClient.staff.upsert(staff.id, {
        status: isDeactivating ? 'suspended' : 'active',
        updatedAt: new Date().toISOString(),
      });
      frontendStore.addAuditLog({
        action: isDeactivating ? 'STAFF_ACCOUNT_DEACTIVATED' : 'STAFF_ACCOUNT_REACTIVATED',
        actorName,
        actorId,
        targetType: 'staff',
        targetId: staff.staffId || staff.id,
        details: `${isDeactivating ? 'Deactivated' : 'Reactivated'} officer account ${staff.fullName} (${staff.staffId}).`,
      });

      setStaffList((prev) => prev.map((s) => (s.id === staff.id ? { ...s, status: newStatus } : s)));
      showToast(
        isDeactivating
          ? `${staff.fullName} has been deactivated.`
          : `${staff.fullName} has been reactivated.`,
        'success'
      );
    } catch {
      setStaffList((prev) => prev.map((s) => (s.id === staff.id ? { ...s, status: newStatus } : s)));
      showToast(
        isDeactivating
          ? `${staff.fullName} deactivated locally.`
          : `${staff.fullName} reactivated locally.`,
        'info'
      );
    } finally {
      setIsSaving(false);
      setDeactivateTarget(null);
    }
  };

  // Save Edit Staff
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    if (staffForm.permissions.length === 0) {
      setPermissionsError('Select at least 1 allowed dashboard before saving.');
      return;
    }

    const updatedFormattedName = `${staffForm.surname.toUpperCase()}, ${staffForm.firstName}${
      staffForm.otherNames ? ' ' + staffForm.otherNames : ''
    }`;

    const updated: StaffRecord = {
      ...selectedStaff,
      staffId: staffForm.staffId,
      surname: staffForm.surname.toUpperCase(),
      firstName: staffForm.firstName,
      otherNames: staffForm.otherNames,
      fullName: updatedFormattedName,
      department: staffForm.department,
      email: staffForm.email,
      phone: staffForm.phone,
      roleType: staffForm.roleType,
      permissions: [...staffForm.permissions],
      status: staffForm.status,
      password: staffForm.password,
    };

    setIsSaving(true);
    try {
      frontendStore.upsertStaff(selectedStaff.id, {
        staffId: updated.staffId,
        surname: updated.surname,
        firstName: updated.firstName,
        otherNames: updated.otherNames,
        fullName: updated.fullName,
        department: updated.department,
        email: updated.email,
        phone: updated.phone,
        role: updated.roleType,
        permissions: updated.permissions,
        status: updated.status === 'Inactive' ? 'suspended' : 'active',
        password: updated.password,
        updatedAt: new Date().toISOString(),
      });

      await apiClient.staff.upsert(selectedStaff.id, {
        staffId: updated.staffId,
        surname: updated.surname,
        firstName: updated.firstName,
        otherNames: updated.otherNames,
        fullName: updated.fullName,
        department: updated.department,
        email: updated.email,
        phone: updated.phone,
        role: updated.roleType,
        permissions: updated.permissions,
        status: updated.status === 'Inactive' ? 'suspended' : 'active',
        password: updated.password,
        updatedAt: new Date().toISOString(),
      });

      setStaffList((prev) => prev.map((s) => (s.id === selectedStaff.id ? updated : s)));
      syncCurrentSessionIfMatching(updated);
      showToast(`Updated officer ${updated.fullName}`, 'success');
      setIsEditModalOpen(false);
    } catch {
      setStaffList((prev) => prev.map((s) => (s.id === selectedStaff.id ? updated : s)));
      syncCurrentSessionIfMatching(updated);
      showToast('Updated officer details locally.', 'info');
      setIsEditModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Save Add New Staff
  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.surname || !staffForm.firstName) {
      showToast('Surname and First Name are required.', 'error');
      return;
    }

    if (staffForm.permissions.length === 0) {
      setPermissionsError('Select at least 1 allowed dashboard before creating this officer.');
      return;
    }

    if (!staffForm.password || staffForm.password.length < 8) {
      setAddPasswordError('Password must be at least 8 characters long.');
      return;
    }

    if (!staffForm.confirmPassword || staffForm.confirmPassword.length < 8) {
      setAddPasswordError('Please confirm the password (minimum 8 characters).');
      return;
    }

    if (staffForm.password !== staffForm.confirmPassword) {
      setAddPasswordError('Passwords do not match');
      return;
    }

    setAddPasswordError('');

    const cleanStaffId =
      staffForm.staffId.trim().toUpperCase() || `STF-2026-${String(staffList.length + 10).padStart(3, '0')}`;
    const docId = `STF-${Date.now()}`;
    const formattedName = `${staffForm.surname.toUpperCase()}, ${staffForm.firstName}${
      staffForm.otherNames ? ' ' + staffForm.otherNames : ''
    }`;

    const newRecord: StaffRecord = {
      id: docId,
      staffId: cleanStaffId,
      surname: staffForm.surname.toUpperCase(),
      firstName: staffForm.firstName,
      otherNames: staffForm.otherNames,
      fullName: formattedName,
      department: staffForm.department,
      email: staffForm.email || `${cleanStaffId.toLowerCase()}@zimco.org`,
      phone: staffForm.phone || '0803 000 0000',
      roleType: staffForm.roleType,
      permissions: [...staffForm.permissions],
      status: staffForm.status,
      joinDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      password: staffForm.password,
    };

    setIsSaving(true);
    try {
      await apiClient.staff.upsert(docId, {
        ...newRecord,
        role: staffForm.roleType,
        permissions: newRecord.permissions,
        status: staffForm.status === 'Inactive' ? 'suspended' : 'active',
        createdAt: new Date().toISOString(),
      });

      setStaffList((prev) => [newRecord, ...prev]);
      setSelectedStaffId(docId);
      setIsInfoPanelOpen(true);
      showToast(`Provisioned officer ${formattedName}`, 'success');
      setIsAddModalOpen(false);
    } catch {
      setStaffList((prev) => [newRecord, ...prev]);
      setSelectedStaffId(docId);
      setIsInfoPanelOpen(true);
      showToast('Officer provisioned locally.', 'info');
      setIsAddModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Save Admin Reset Password Form (no current password required)
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    if (!passwordForm.newPassword) {
      setResetPasswordError('Please enter a temporary new password.');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setResetPasswordError('Temporary password must be at least 8 characters long.');
      return;
    }
    if (!passwordForm.confirmPassword) {
      setResetPasswordError('Please confirm the temporary password.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setResetPasswordError('Passwords do not match.');
      return;
    }

    setResetPasswordError('');
    setIsSaving(true);
    const updatedAt = new Date().toISOString();
    try {
      frontendStore.upsertStaff(selectedStaff.id, {
        password: passwordForm.newPassword,
        mustChangePassword: true,
        updatedAt,
      });
      await apiClient.staff.upsert(selectedStaff.id, {
        password: passwordForm.newPassword,
        mustChangePassword: true,
        updatedAt,
      });
      frontendStore.addAuditLog({
        action: 'STAFF_PASSWORD_RESET_BY_ADMIN',
        actorName: localStorage.getItem('zimco_name') || 'Admin',
        actorId: localStorage.getItem('zimco_id') || 'ADMIN',
        targetType: 'staff',
        targetId: selectedStaff.staffId || selectedStaff.id,
        details: `Admin issued a temporary password reset for ${selectedStaff.fullName} (${selectedStaff.staffId}).`,
      });

      setStaffList((prev) =>
        prev.map((s) => (s.id === selectedStaff.id ? { ...s, password: passwordForm.newPassword } : s))
      );
      showToast(`Temporary password set for ${selectedStaff.fullName}. Change required on next sign-in.`, 'success');
      setPasswordForm({ newPassword: '', confirmPassword: '' });
      setIsPasswordModalOpen(false);
    } catch {
      setStaffList((prev) =>
        prev.map((s) => (s.id === selectedStaff.id ? { ...s, password: passwordForm.newPassword } : s))
      );
      showToast('Temporary password updated locally.', 'info');
      setPasswordForm({ newPassword: '', confirmPassword: '' });
      setIsPasswordModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminLayout
      portalName="Admin"
      title="Staff management"
      subtitle={`${staffList.length} staff officers on record`}
    >
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-[100] px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-medium border ${
              toast.type === 'success'
                ? 'bg-[#059669] text-white border-[#059669]'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-slate-800 text-white border-slate-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-green-200 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-6 font-sans text-slate-700 pb-12">
        {/* 4-Card Staff KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'all'
                ? 'border-[#059669] ring-2 ring-[#059669]/20'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Officers</span>
              <span className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                <Users size={16} />
              </span>
            </div>
            <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : staffList.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Provisioned portal staff</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'active'
                ? 'border-[#059669] ring-2 ring-[#059669]/20'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active</span>
              <span className="w-8 h-8 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                <UserCheck size={16} />
              </span>
            </div>
            <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-[#059669] tabular-nums">
              {loading ? '—' : activeCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Active portal access</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inactive')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'inactive'
                ? 'border-amber-600/60 ring-2 ring-amber-600/15'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Inactive</span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-[#B45309] flex items-center justify-center shrink-0">
                <UserX size={16} />
              </span>
            </div>
            <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-[#B45309] tabular-nums">
              {loading ? '—' : inactiveCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Suspended accounts</p>
          </button>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Access Roles</span>
              <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <Shield size={16} />
              </span>
            </div>
            <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : distinctRoleCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Distinct portal roles</p>
          </div>
        </div>

        {/* Search, Filter Bar & Add Action */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-xl">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Search by name, Staff ID, role or department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[42px] pl-10 pr-9 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 placeholder-slate-400 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadStaff}
                disabled={loading}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition cursor-pointer disabled:opacity-60"
                title="Refresh staff directory"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPermissionsError('');
                  setAddPasswordError('');
                  setShowAddPwd(false);
                  setShowAddConfirmPwd(false);
                  setStaffForm({
                    staffId: '',
                    surname: '',
                    firstName: '',
                    otherNames: '',
                    department: 'Executive Admin',
                    email: '',
                    phone: '',
                    roleType: 'Bursary',
                    permissions: getDefaultPermissionsForRole('Bursary'),
                    status: 'Active',
                    password: '',
                    confirmPassword: '',
                  });
                  setIsAddModalOpen(true);
                }}
                className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#059669] hover:bg-[#047857] rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add staff</span>
              </button>
            </div>
          </div>

          {/* Responsive Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 self-start">
              {([
                { key: 'all', label: 'All', count: staffList.length },
                { key: 'active', label: 'Active', count: activeCount },
                { key: 'inactive', label: 'Deactivated', count: inactiveCount },
              ] as const).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 tabular-nums ${
                    activeTab === tab.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                      activeTab === tab.key ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 min-w-[180px]">
              <label htmlFor="staff-role-filter" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Role:
              </label>
              <SearchableSelect
                id="staff-role-filter"
                options={roleOptions.map((role) => ({
                  value: role,
                  label: role === 'All' ? 'All roles' : role,
                }))}
                value={roleFilter}
                onChange={(val) => setRoleFilter(val || 'All')}
                placeholder="All roles"
                emptyMessage="No matching role"
                className="w-44"
              />
            </div>
          </div>
        </div>

        {/* Staff Directory Table Container */}
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
          {loading ? (
            <div className="p-4 sm:p-5 space-y-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 py-2.5 border-b border-slate-100 last:border-0 animate-pulse"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-9 h-9 rounded-full bg-slate-100 shrink-0" />
                    <div className="space-y-1.5 flex-1 max-w-xs">
                      <div className="h-3.5 bg-slate-200 rounded w-3/4" />
                      <div className="h-2.5 bg-slate-100 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="hidden md:block h-3 bg-slate-100 rounded w-28" />
                  <div className="hidden sm:block h-5 bg-slate-100 rounded-lg w-24" />
                  <div className="h-5 bg-slate-100 rounded-lg w-16" />
                </div>
              ))}
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="p-14 text-center space-y-3">
              <Shield className="w-11 h-11 mx-auto text-slate-300 stroke-1" />
              <p className="text-sm font-bold text-slate-800">
                {staffList.length === 0 ? 'No staff officers provisioned yet' : 'No staff officers match your filter'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {staffList.length === 0
                  ? 'Use Add staff to provision your first administrative, bursary, loan, or store officer.'
                  : 'Try clearing your search query or switching role and status filters.'}
              </p>
              {(searchQuery || activeTab !== 'all' || roleFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('all');
                    setRoleFilter('All');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead>
                  <tr className="bg-[#F8FAF9] text-[#64748B] font-bold text-[11px] border-b border-[#E5E9E7] uppercase tracking-wider">
                    <th className="py-3.5 px-5">Staff Officer</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Department</th>
                    <th className="py-3.5 px-4">Allowed Dashboards</th>
                    <th className="py-3.5 px-4 hidden sm:table-cell">Status</th>
                    <th className="py-3.5 px-5 text-right w-48">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E9E7]">
                  {filteredStaff.map((staff) => {
                    const isSelected = accessDrawerStaff?.id === staff.id || (selectedStaff?.id === staff.id && isInfoPanelOpen);
                    const isMenuOpen = openActionMenuId === staff.id;
                    const isActive = staff.status === 'Active';

                    return (
                      <tr
                        key={staff.id}
                        onClick={() => handleManageAccess(staff)}
                        className={`cursor-pointer transition-colors group ${
                          isSelected ? 'bg-[#ECFDF5]' : 'hover:bg-[#F8FAF9]'
                        }`}
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-[#062C22] text-white font-bold text-xs flex items-center justify-center shrink-0">
                              {getInitials(staff.firstName, staff.surname)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-[#0F172A] group-hover:text-[#059669] transition truncate">
                                {staff.fullName}
                              </div>
                              <div className="text-[11px] text-[#64748B] font-mono mt-0.5 tracking-tight uppercase tabular-nums">
                                {staff.staffId}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 hidden md:table-cell">
                          <div className="text-xs font-semibold text-[#0F172A]">{staff.department}</div>
                          <div className="text-[11px] text-[#64748B] font-mono truncate max-w-[200px]">
                            {staff.email}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {renderPermissionPills(staff)}
                        </td>

                        <td className="py-3.5 px-4 hidden sm:table-cell">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap ${
                              isActive
                                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                                : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive ? 'bg-[#059669]' : 'bg-[#B91C1C]'
                              }`}
                            />
                            <span>{isActive ? 'Active' : 'Deactivated'}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-5 text-right relative" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleManageAccess(staff);
                              }}
                              className="h-8 px-3 rounded-lg bg-white group-hover:bg-[#ECFDF5] border border-[#E5E9E7] group-hover:border-[#D1FAE5] text-[#0F172A] group-hover:text-[#059669] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <span>Manage Access</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>

                            <div className="relative inline-block text-left" ref={isMenuOpen ? actionMenuRef : null}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenActionMenuId(isMenuOpen ? null : staff.id);
                                }}
                                className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F4F6F5] transition cursor-pointer"
                                title="Officer options menu"
                                aria-label="Officer options menu"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {isMenuOpen && (
                                <div className="absolute right-0 z-50 mt-1 w-48 rounded-xl bg-white shadow-xl border border-[#E5E9E7] p-1.5 text-left">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleManageAccess(staff);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#0F172A] hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer"
                                  >
                                    <SlidersHorizontal className="w-4 h-4 text-[#059669] shrink-0" />
                                    <span>Manage Access</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleInfoOperation(staff);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#0F172A] hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer"
                                  >
                                    <Info className="w-4 h-4 text-[#64748B] shrink-0" />
                                    <span>Profile Info</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditOperation(staff);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#0F172A] hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer"
                                  >
                                    <Edit2 className="w-4 h-4 text-[#64748B] shrink-0" />
                                    <span>Edit Details</span>
                                  </button>

                                  {isActive && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleChangePasswordOperation(staff);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#0F172A] hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer border-t border-[#E5E9E7] mt-1 pt-2"
                                    >
                                      <KeyRound className="w-4 h-4 text-[#059669] shrink-0" />
                                      <span>Reset Password</span>
                                    </button>
                                  )}

                                  {(() => {
                                    const isSelf = isCurrentLoggedInStaff(staff);
                                    const deactivateDisabled = isActive && isSelf;
                                    return (
                                      <button
                                        type="button"
                                        disabled={deactivateDisabled}
                                        title={
                                          deactivateDisabled
                                            ? 'You cannot deactivate your own account'
                                            : undefined
                                        }
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRequestToggleStatus(staff);
                                        }}
                                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-semibold text-xs transition ${
                                          !isActive ? 'border-t border-[#E5E9E7] mt-1 pt-2' : ''
                                        } ${
                                          deactivateDisabled
                                            ? 'text-[#94A3B8] cursor-not-allowed opacity-60'
                                            : isActive
                                              ? 'text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer'
                                              : 'text-[#047857] hover:bg-[#ECFDF5] cursor-pointer'
                                        }`}
                                      >
                                        {isActive ? (
                                          <>
                                            <UserX className="w-4 h-4 shrink-0" />
                                            <span>Deactivate Account</span>
                                          </>
                                        ) : (
                                          <>
                                            <UserCheck className="w-4 h-4 shrink-0" />
                                            <span>Reactivate Account</span>
                                          </>
                                        )}
                                      </button>
                                    );
                                  })()}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SLIDE-OVER PROFILE INSPECTION DRAWER */}
      <AnimatePresence>
        {isInfoPanelOpen && selectedStaff && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex justify-end"
            role="dialog"
            aria-modal="true"
            onClick={() => setIsInfoPanelOpen(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-y-auto border-l border-slate-200"
            >
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-200 flex items-start justify-between gap-3 sticky top-0 bg-white z-10">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-full bg-[#062C22] text-white flex items-center justify-center font-bold text-base shrink-0">
                    {getInitials(selectedStaff.firstName, selectedStaff.surname)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-headline text-lg font-bold text-slate-900 leading-tight truncate">
                      {selectedStaff.fullName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs font-bold text-[#059669] font-mono tabular-nums">
                        {selectedStaff.staffId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border inline-flex items-center gap-1 ${getRoleBadgeStyle(
                          selectedStaff.roleType
                        )}`}
                      >
                        <ShieldCheck size={10} />
                        <span>{selectedStaff.roleType}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsInfoPanelOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                  title="Close staff information display"
                  aria-label="Close staff information display"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="p-5 sm:p-6 space-y-5 flex-1">
                {/* Account Status Card */}
                <div
                  className={`p-4 rounded-2xl border flex items-center justify-between ${
                    selectedStaff.status === 'Active'
                      ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]'
                      : 'bg-amber-50/70 border-amber-200 text-amber-950'
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-500">
                      Portal Access Status
                    </span>
                    <span className="font-bold text-sm block mt-0.5">
                      {selectedStaff.status === 'Active' ? 'Active Staff Officer' : 'Suspended / Inactive Officer'}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                      selectedStaff.status === 'Active'
                        ? 'bg-[#059669] text-white'
                        : 'bg-amber-600 text-white'
                    }`}
                  >
                    {selectedStaff.status === 'Active' ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <AlertTriangle size={12} />
                    )}
                    <span>{selectedStaff.status}</span>
                  </span>
                </div>

                {/* Staff Metadata List */}
                <dl className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 text-xs">
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Surname</dt>
                    <dd className="text-slate-900 font-bold text-right">{selectedStaff.surname}</dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">First name</dt>
                    <dd className="text-slate-900 font-semibold text-right">{selectedStaff.firstName || '—'}</dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Other names</dt>
                    <dd className="text-slate-900 font-semibold text-right">{selectedStaff.otherNames || '—'}</dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Role / Access Type</dt>
                    <dd>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 ${getRoleBadgeStyle(
                          selectedStaff.roleType
                        )}`}
                      >
                        {selectedStaff.roleType}
                      </span>
                    </dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Department</dt>
                    <dd className="text-slate-900 font-semibold text-right">{selectedStaff.department}</dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Email address</dt>
                    <dd className="text-slate-900 font-semibold text-right font-mono">{selectedStaff.email}</dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Phone number</dt>
                    <dd className="text-slate-900 font-semibold text-right font-mono tabular-nums">
                      {selectedStaff.phone}
                    </dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Date appointed</dt>
                    <dd className="text-slate-900 font-semibold text-right tabular-nums">{selectedStaff.joinDate}</dd>
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-400 font-medium">Allowed Dashboards</dt>
                      <button
                        type="button"
                        onClick={() => handleManageAccess(selectedStaff)}
                        className="text-[11px] font-bold text-[#059669] hover:underline cursor-pointer"
                      >
                        Manage Access
                      </button>
                    </div>
                    <dd>{renderPermissionPills(selectedStaff, true)}</dd>
                  </div>
                </dl>

                {/* Action Buttons */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleEditOperation(selectedStaff)}
                      className="flex-1 min-h-[42px] py-2.5 px-3 text-xs font-bold text-white bg-[#059669] hover:bg-[#047857] rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>

                    {selectedStaff.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => handleChangePasswordOperation(selectedStaff)}
                        className="flex-1 min-h-[42px] py-2.5 px-3 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#059669]" />
                        <span>Reset Password</span>
                      </button>
                    )}
                  </div>

                  {(() => {
                    const isSelf = isCurrentLoggedInStaff(selectedStaff);
                    const isActiveOfficer = selectedStaff.status === 'Active';
                    const deactivateDisabled = isActiveOfficer && isSelf;
                    return (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          disabled={deactivateDisabled}
                          title={
                            deactivateDisabled
                              ? 'You cannot deactivate your own account'
                              : undefined
                          }
                          onClick={() => handleRequestToggleStatus(selectedStaff)}
                          className={`w-full min-h-[42px] py-2.5 px-3 text-xs font-bold rounded-xl border transition flex items-center justify-center gap-1.5 ${
                            deactivateDisabled
                              ? 'border-[#E5E9E7] bg-[#F4F6F5] text-[#94A3B8] cursor-not-allowed'
                              : isActiveOfficer
                                ? 'border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] cursor-pointer'
                                : 'border-[#A7F3D0] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] cursor-pointer'
                          }`}
                        >
                          {isActiveOfficer ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Deactivate Account</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Reactivate Account</span>
                            </>
                          )}
                        </button>
                        {deactivateDisabled && (
                          <p className="text-[11px] text-[#64748B] text-center">
                            You cannot deactivate your own logged-in account.
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ADD STAFF MODAL */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl max-w-xl w-full shadow-xl border border-[#E5E9E7] p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#059669]" />
                  <span>Provision New Staff Officer</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveAdd} className="space-y-3 text-xs font-sans">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Staff ID / Identifier</label>
                  <input
                    type="text"
                    placeholder="e.g. STF-2026-088"
                    value={staffForm.staffId}
                    onChange={(e) => setStaffForm({ ...staffForm, staffId: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Surname *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. OGUNLEYE"
                      value={staffForm.surname}
                      onChange={(e) => setStaffForm({ ...staffForm, surname: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Babatunde"
                      value={staffForm.firstName}
                      onChange={(e) => setStaffForm({ ...staffForm, firstName: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Other Names</label>
                  <input
                    type="text"
                    placeholder="e.g. S."
                    value={staffForm.otherNames}
                    onChange={(e) => setStaffForm({ ...staffForm, otherNames: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Title / Primary Role</label>
                    <select
                      value={staffForm.roleType}
                      onChange={(e) => handlePrimaryRoleChange(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] cursor-pointer font-semibold"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Bursary">Bursary</option>
                      <option value="Loan Officer">Loan Officer</option>
                      <option value="Auditor">Auditor</option>
                      <option value="Support">Support</option>
                    </select>
                  </div>

                  <div>
                    <SearchableSelect
                      label="Department"
                      options={buildDepartmentOptions(staffList.map((s) => s.department))}
                      value={staffForm.department}
                      onChange={(val) => setStaffForm({ ...staffForm, department: val })}
                      placeholder="Select or type department..."
                      allowCustomValue
                      emptyMessage="Type to add a new department"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="officer@zimco.org"
                      value={staffForm.email}
                      onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      placeholder="0802 000 0000"
                      value={staffForm.phone}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E5E9E7]">
                  <AllowedDashboardsGrid
                    value={staffForm.permissions}
                    onChange={handlePermissionsChange}
                    error={permissionsError}
                    compact
                  />
                </div>

                <div className="pt-2 border-t border-[#E5E9E7] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="add-staff-password" className="block text-slate-600 font-semibold mb-1">
                        Password *
                      </label>
                      <div className="relative">
                        <input
                          id="add-staff-password"
                          type={showAddPwd ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          placeholder="Minimum 8 characters"
                          value={staffForm.password}
                          onChange={(e) => {
                            setStaffForm({ ...staffForm, password: e.target.value });
                            if (addPasswordError) setAddPasswordError('');
                          }}
                          className={`w-full min-h-[40px] pl-3 pr-10 py-2 bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] ${
                            addPasswordError ? 'border-[#DC2626]' : 'border-slate-200'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowAddPwd((prev) => !prev)}
                          aria-label={showAddPwd ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                        >
                          {showAddPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="add-staff-confirm-password" className="block text-slate-600 font-semibold mb-1">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <input
                          id="add-staff-confirm-password"
                          type={showAddConfirmPwd ? 'text' : 'password'}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          placeholder="Repeat password"
                          value={staffForm.confirmPassword}
                          onChange={(e) => {
                            setStaffForm({ ...staffForm, confirmPassword: e.target.value });
                            if (addPasswordError) setAddPasswordError('');
                          }}
                          className={`w-full min-h-[40px] pl-3 pr-10 py-2 bg-slate-50 border rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] ${
                            addPasswordError ||
                            (staffForm.confirmPassword && staffForm.password !== staffForm.confirmPassword)
                              ? 'border-[#DC2626]'
                              : 'border-slate-200'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowAddConfirmPwd((prev) => !prev)}
                          aria-label={showAddConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                        >
                          {showAddConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {addPasswordError ? (
                    <p className="text-[11px] text-[#B91C1C] font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{addPasswordError}</span>
                    </p>
                  ) : staffForm.confirmPassword && staffForm.password !== staffForm.confirmPassword ? (
                    <p className="text-[11px] text-[#B91C1C] font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Passwords do not match</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Must be at least 8 characters and match exactly.
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
                  >
                    {isSaving ? 'Provisioning...' : 'Provision Officer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT STAFF MODAL */}
      <AnimatePresence>
        {isEditModalOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl max-w-xl w-full shadow-xl border border-[#E5E9E7] p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Edit2 className="w-4 h-4 text-[#059669]" />
                  <span>Edit Staff Record</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-3 text-xs font-sans">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Staff ID</label>
                  <input
                    type="text"
                    value={staffForm.staffId}
                    onChange={(e) => setStaffForm({ ...staffForm, staffId: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Surname *</label>
                    <input
                      type="text"
                      required
                      value={staffForm.surname}
                      onChange={(e) => setStaffForm({ ...staffForm, surname: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      value={staffForm.firstName}
                      onChange={(e) => setStaffForm({ ...staffForm, firstName: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Other Names</label>
                  <input
                    type="text"
                    value={staffForm.otherNames}
                    onChange={(e) => setStaffForm({ ...staffForm, otherNames: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Title / Primary Role</label>
                    <select
                      value={staffForm.roleType}
                      onChange={(e) => handlePrimaryRoleChange(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] cursor-pointer font-semibold"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Bursary">Bursary</option>
                      <option value="Loan Officer">Loan Officer</option>
                      <option value="Auditor">Auditor</option>
                      <option value="Support">Support</option>
                    </select>
                  </div>

                  <div>
                    <SearchableSelect
                      label="Department"
                      options={buildDepartmentOptions(staffList.map((s) => s.department))}
                      value={staffForm.department}
                      onChange={(val) => setStaffForm({ ...staffForm, department: val })}
                      placeholder="Select or type department..."
                      allowCustomValue
                      emptyMessage="Type to add a new department"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                    <input
                      type="email"
                      value={staffForm.email}
                      onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={staffForm.phone}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E5E9E7]">
                  <AllowedDashboardsGrid
                    value={staffForm.permissions}
                    onChange={handlePermissionsChange}
                    error={permissionsError}
                    compact
                  />
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DEACTIVATE ACCOUNT CONFIRMATION MODAL */}
      <AnimatePresence>
        {deactivateTarget && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="deactivate-modal-title"
              className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-[#E5E9E7] p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center shrink-0">
                    <UserX className="w-5 h-5" />
                  </div>
                  <div>
                    <h2
                      id="deactivate-modal-title"
                      className="text-sm font-bold text-[#0F172A]"
                    >
                      Deactivate Account?
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {deactivateTarget.fullName} ({deactivateTarget.staffId})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeactivateTarget(null)}
                  className="p-1 rounded text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] leading-relaxed">
                Deactivating this account immediately blocks login and revokes active sessions. Historical audit logs and actions performed by this officer remain preserved.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E9E7]">
                <button
                  type="button"
                  onClick={() => setDeactivateTarget(null)}
                  className="px-4 py-2 border border-[#E5E9E7] text-[#475569] hover:bg-[#F4F6F5] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleConfirmToggleStatus(deactivateTarget, 'Inactive')}
                  className="px-4 py-2 bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Deactivating...' : 'Deactivate Account'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN RESET PASSWORD MODAL (NO CURRENT PASSWORD REQUIRED) */}
      <AnimatePresence>
        {isPasswordModalOpen && selectedStaff && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-reset-pwd-title"
              className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-[#E5E9E7] p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#E5E9E7] pb-3">
                <h2
                  id="admin-reset-pwd-title"
                  className="text-sm font-bold text-[#0F172A] flex items-center gap-2"
                >
                  <KeyRound className="w-4 h-4 text-[#059669]" />
                  <span>Reset Password — {selectedStaff.fullName}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="p-1 rounded text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePassword} noValidate className="space-y-4 text-xs font-sans">
                <div className="p-3 bg-[#F4F6F5] rounded-xl border border-[#E5E9E7] space-y-1">
                  <p className="font-bold text-[#0F172A]">{selectedStaff.fullName}</p>
                  <p className="text-[11px] font-mono text-[#64748B]">Staff ID: {selectedStaff.staffId}</p>
                </div>

                <div>
                  <label htmlFor="admin-reset-temp-password" className="block text-[#0F172A] font-semibold mb-1">
                    Temporary New Password *
                  </label>
                  <div className="relative">
                    <input
                      id="admin-reset-temp-password"
                      type={showNewPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      value={passwordForm.newPassword}
                      onChange={(e) => {
                        setPasswordForm({ ...passwordForm, newPassword: e.target.value });
                        if (resetPasswordError) setResetPasswordError('');
                      }}
                      className={`w-full min-h-[40px] pl-9 pr-10 py-2 bg-[#F4F6F5] border rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] ${
                        resetPasswordError ? 'border-[#DC2626]' : 'border-[#E5E9E7]'
                      }`}
                    />
                    <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer p-1"
                      aria-label={showNewPwd ? 'Hide temporary password' : 'Show temporary password'}
                    >
                      {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-reset-confirm-password" className="block text-[#0F172A] font-semibold mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <input
                      id="admin-reset-confirm-password"
                      type={showConfirmPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Repeat temporary password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => {
                        setPasswordForm({ ...passwordForm, confirmPassword: e.target.value });
                        if (resetPasswordError) setResetPasswordError('');
                      }}
                      className={`w-full min-h-[40px] pl-9 pr-10 py-2 bg-[#F4F6F5] border rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] ${
                        resetPasswordError ||
                        (passwordForm.confirmPassword && passwordForm.newPassword !== passwordForm.confirmPassword)
                          ? 'border-[#DC2626]'
                          : 'border-[#E5E9E7]'
                      }`}
                    />
                    <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer p-1"
                      aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {resetPasswordError ? (
                  <p className="text-[11px] font-semibold text-[#B91C1C] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{resetPasswordError}</span>
                  </p>
                ) : passwordForm.confirmPassword && passwordForm.newPassword !== passwordForm.confirmPassword ? (
                  <p className="text-[11px] font-semibold text-[#B91C1C] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Passwords do not match.</span>
                  </p>
                ) : null}

                <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] text-[#064E3B] leading-relaxed">
                  The officer will be required to change this password on their next sign-in.
                </div>

                <div className="pt-3 border-t border-[#E5E9E7] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(false)}
                    className="px-4 py-2 border border-[#E5E9E7] text-[#475569] hover:bg-[#F4F6F5] rounded-xl font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Resetting...' : 'Reset Password'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MANAGE ACCESS SLIDE-OVER DRAWER */}
      <ManageAccessDrawer
        staff={accessDrawerStaff}
        onClose={() => setAccessDrawerStaff(null)}
        onSaved={(perms, msg) => {
          if (!accessDrawerStaff) return;
          setStaffList((prev) =>
            prev.map((s) =>
              s.id === accessDrawerStaff.id ? { ...s, permissions: [...perms] } : s
            )
          );
          showToast(msg, 'success');
        }}
      />
    </AdminLayout>
  );
}
