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
} from 'lucide-react';
import AdminLayout from './AdminLayout';
import { apiClient } from '../../lib/apiClient';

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
  status: 'Active' | 'Inactive';
  joinDate: string;
  password?: string;
}

function getRoleBadgeStyle(roleType: string): string {
  const r = roleType.toLowerCase();
  if (r.includes('admin')) return 'bg-emerald-50 text-emerald-900 border-emerald-200';
  if (r.includes('bursary')) return 'bg-sky-50 text-sky-900 border-sky-200';
  if (r.includes('loan')) return 'bg-amber-50 text-[#9c711b] border-amber-200';
  if (r.includes('stock')) return 'bg-violet-50 text-violet-900 border-violet-200';
  if (r.includes('audit')) return 'bg-indigo-50 text-indigo-900 border-indigo-200';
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
    status: 'Active' as 'Active' | 'Inactive',
    password: 'Password123',
  });

  // Password Form State
  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });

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

  const mapApiStaffToRecord = useCallback((data: any): StaffRecord => {
    const rawName = (data.fullName || data.full_name || 'Staff Officer').trim();
    let surname = 'OFFICER';
    let firstName = '';
    let otherNames = '';
    if (rawName.includes(',')) {
      const [surPart, restPart] = rawName.split(',', 2);
      surname = surPart.trim().toUpperCase();
      const restTokens = restPart.trim().split(/\s+/);
      firstName = restTokens[0] || '';
      otherNames = restTokens.slice(1).join(' ');
    } else {
      const parts = rawName.split(/\s+/);
      surname = (parts[0] || 'OFFICER').toUpperCase();
      firstName = parts[1] || '';
      otherNames = parts.slice(2).join(' ');
    }

    return {
      id: data.id,
      staffId: data.staffId || data.id,
      surname,
      firstName,
      otherNames,
      fullName: rawName,
      department: data.department || 'Executive Admin',
      email: data.email || '',
      phone: data.phone || '',
      roleType: data.role || 'Admin',
      status: data.status === 'suspended' ? 'Inactive' : 'Active',
      joinDate: data.createdAt
        ? new Date(data.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        : '-',
    };
  }, []);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const remoteList = await apiClient.staff.list();
      const mapped = Array.isArray(remoteList) ? remoteList.map(mapApiStaffToRecord) : [];
      setStaffList(mapped);
      if (mapped.length > 0) {
        setSelectedStaffId((prev) => (mapped.some((s) => s.id === prev) ? prev : mapped[0].id));
      } else {
        setSelectedStaffId('');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load staff records from server.', 'error');
      setStaffList([]);
    } finally {
      setLoading(false);
    }
  }, [mapApiStaffToRecord, showToast]);

  useEffect(() => {
    loadStaff();
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [loadStaff]);

  // Distinct role filters
  const roleOptions = useMemo(() => {
    const set = new Set<string>(['Admin', 'Bursary', 'Loan Officer', 'Stock Manager', 'Auditor']);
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

  // Operation 1: Info - Opens Slide-Over Profile Inspection Drawer
  const handleInfoOperation = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setIsInfoPanelOpen(true);
    setOpenActionMenuId(null);
  };

  // Operation 2: Edit - Opens Edit Staff Record Modal
  const handleEditOperation = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setStaffForm({
      staffId: staff.staffId,
      surname: staff.surname,
      firstName: staff.firstName,
      otherNames: staff.otherNames,
      department: staff.department,
      email: staff.email,
      phone: staff.phone,
      roleType: staff.roleType,
      status: staff.status,
      password: '',
    });
    setIsEditModalOpen(true);
    setOpenActionMenuId(null);
  };

  // Operation 3: Change of Password - Opens Change Password Modal
  const handleChangePasswordOperation = (staff: StaffRecord) => {
    setSelectedStaffId(staff.id);
    setPasswordForm({
      newPassword: '',
      confirmPassword: '',
    });
    setShowNewPwd(false);
    setShowConfirmPwd(false);
    setIsPasswordModalOpen(true);
    setOpenActionMenuId(null);
  };

  // Toggle Officer Active / Inactive Status (PostgreSQL synced)
  const handleToggleStatus = async (staff: StaffRecord) => {
    const newStatus: 'Active' | 'Inactive' = staff.status === 'Active' ? 'Inactive' : 'Active';
    setIsSaving(true);
    try {
      await apiClient.staff.upsert(staff.id, {
        status: newStatus === 'Inactive' ? 'suspended' : 'active',
      });
      setStaffList((prev) => prev.map((s) => (s.id === staff.id ? { ...s, status: newStatus } : s)));
      showToast(`Staff officer ${staff.fullName} marked as ${newStatus.toLowerCase()}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update staff status.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Edit Staff (PostgreSQL synced)
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    const updatedFormattedName = `${staffForm.surname.toUpperCase()}, ${staffForm.firstName}${
      staffForm.otherNames ? ' ' + staffForm.otherNames : ''
    }`;

    setIsSaving(true);
    try {
      await apiClient.staff.upsert(selectedStaff.id, {
        fullName: updatedFormattedName,
        department: staffForm.department,
        phone: staffForm.phone,
        role: staffForm.roleType,
        status: staffForm.status === 'Inactive' ? 'suspended' : 'active',
      });

      await loadStaff();
      showToast(`Updated officer ${updatedFormattedName}`, 'success');
      setIsEditModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update officer record.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Add New Staff (PostgreSQL synced via apiClient.staff.create)
  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.surname || !staffForm.firstName || !staffForm.email) {
      showToast('Surname, First Name, and Email are required.', 'error');
      return;
    }

    const formattedName = `${staffForm.surname.toUpperCase()}, ${staffForm.firstName}${
      staffForm.otherNames ? ' ' + staffForm.otherNames : ''
    }`;

    setIsSaving(true);
    try {
      const created = await apiClient.staff.create({
        id: staffForm.staffId.trim().toUpperCase() || undefined,
        fullName: formattedName,
        email: staffForm.email.trim(),
        phone: staffForm.phone.trim() || undefined,
        department: staffForm.department.trim() || undefined,
        role: staffForm.roleType,
        password: staffForm.password || 'Password123',
      });

      await loadStaff();
      if (created?.id) setSelectedStaffId(created.id);
      setIsInfoPanelOpen(true);
      showToast(`Provisioned officer ${formattedName} (${created?.id || 'DB'})`, 'success');
      setIsAddModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to create staff account.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Change Password Form (PostgreSQL synced with newPassword payload)
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    if (!passwordForm.newPassword) {
      showToast('Please enter a new password.', 'error');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      showToast('Password must be at least 6 characters long.', 'error');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await apiClient.staff.upsert(selectedStaff.id, {
        newPassword: passwordForm.newPassword,
      });
      showToast(`Password changed successfully for ${selectedStaff.fullName}`, 'success');
      setIsPasswordModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to change staff password.', 'error');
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
                ? 'bg-[#0d5236] text-white border-[#0d5236]'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-slate-800 text-white border-slate-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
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
                ? 'border-emerald-700/50 ring-2 ring-emerald-700/10'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Officers</span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                <Users size={16} />
              </span>
            </div>
            <p className="mt-2 font-serif text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : staffList.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Provisioned portal staff</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'active'
                ? 'border-emerald-700/50 ring-2 ring-emerald-700/10'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active</span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <UserCheck size={16} />
              </span>
            </div>
            <p className="mt-2 font-serif text-2xl sm:text-3xl font-extrabold text-emerald-800 tabular-nums">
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
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-[#b98928] flex items-center justify-center shrink-0">
                <UserX size={16} />
              </span>
            </div>
            <p className="mt-2 font-serif text-2xl sm:text-3xl font-extrabold text-[#b98928] tabular-nums">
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
            <p className="mt-2 font-serif text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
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
                className="w-full min-h-[42px] pl-10 pr-9 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#0d5236] focus:ring-2 focus:ring-emerald-700/15 placeholder-slate-400 transition"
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
                  setStaffForm({
                    staffId: '',
                    surname: '',
                    firstName: '',
                    otherNames: '',
                    department: 'Executive Admin',
                    email: '',
                    phone: '',
                    roleType: 'Admin',
                    status: 'Active',
                    password: 'Password123',
                  });
                  setIsAddModalOpen(true);
                }}
                className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0d5236] hover:bg-[#093d28] rounded-xl transition-colors cursor-pointer"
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
                { key: 'inactive', label: 'Inactive', count: inactiveCount },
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
                      activeTab === tab.key ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="staff-role-filter" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Role:
              </label>
              <select
                id="staff-role-filter"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="min-h-[36px] px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-[#0d5236] cursor-pointer"
              >
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {role === 'All' ? 'All roles' : role}
                  </option>
                ))}
              </select>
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
                  <tr className="bg-slate-50/90 text-slate-500 font-bold text-[11px] border-b border-slate-200 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Staff Officer</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Department</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4 hidden sm:table-cell">Status</th>
                    <th className="py-3.5 px-4 text-right w-16">
                      <span className="sr-only">Operations</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.map((staff) => {
                    const isSelected = selectedStaff?.id === staff.id && isInfoPanelOpen;
                    const isMenuOpen = openActionMenuId === staff.id;
                    const isActive = staff.status === 'Active';

                    return (
                      <tr
                        key={staff.id}
                        onClick={() => handleInfoOperation(staff)}
                        className={`cursor-pointer transition-colors group ${
                          isSelected ? 'bg-emerald-50/75' : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#1b4332] text-emerald-100 font-bold text-xs flex items-center justify-center shrink-0">
                              {getInitials(staff.firstName, staff.surname)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#0d5236] transition truncate">
                                {staff.fullName}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono mt-0.5 tracking-tight uppercase tabular-nums">
                                {staff.staffId}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 hidden md:table-cell">
                          <div className="text-xs font-semibold text-slate-800">{staff.department}</div>
                          <div className="text-[11px] text-slate-400 font-mono truncate max-w-[200px]">
                            {staff.email}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${getRoleBadgeStyle(
                              staff.roleType
                            )}`}
                          >
                            <ShieldCheck size={12} />
                            <span>{staff.roleType}</span>
                          </span>
                        </td>

                        <td className="py-3 px-4 hidden sm:table-cell">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-[#9c711b] border-amber-200'
                            }`}
                          >
                            {isActive ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                            <span>{staff.status}</span>
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right relative" onClick={(e) => e.stopPropagation()}>
                          <div className="relative inline-block text-left" ref={isMenuOpen ? actionMenuRef : null}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenActionMenuId(isMenuOpen ? null : staff.id);
                              }}
                              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                              title="Officer options menu"
                              aria-label="Officer options menu"
                            >
                              <MoreVertical className="w-4 h-4 text-slate-600" />
                            </button>

                            {isMenuOpen && (
                              <div className="absolute right-0 z-50 mt-1 w-48 rounded-xl bg-white shadow-xl border border-slate-200 p-1.5 animate-in fade-in slide-in-from-top-2 duration-150 text-left">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleInfoOperation(staff);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-[#0d5236] font-semibold text-xs transition cursor-pointer"
                                >
                                  <Info className="w-4 h-4 text-emerald-700 shrink-0" />
                                  <span>Info</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditOperation(staff);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-[#0d5236] font-semibold text-xs transition cursor-pointer"
                                >
                                  <Edit2 className="w-4 h-4 text-slate-500 shrink-0" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleChangePasswordOperation(staff);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 hover:bg-emerald-50 hover:text-[#0d5236] font-semibold text-xs transition cursor-pointer border-t border-slate-100 mt-1 pt-2"
                                >
                                  <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                                  <span>Change password</span>
                                </button>
                              </div>
                            )}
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
                  <div className="w-12 h-12 rounded-full bg-[#1b4332] text-white flex items-center justify-center font-bold text-base shrink-0">
                    {getInitials(selectedStaff.firstName, selectedStaff.surname)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-serif text-lg font-bold text-slate-900 leading-tight truncate">
                      {selectedStaff.fullName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs font-bold text-emerald-800 font-mono tabular-nums">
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
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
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
                        ? 'bg-[#0d5236] text-white'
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
                      {selectedStaff.phone || '—'}
                    </dd>
                  </div>
                  <div className="p-3.5 flex justify-between items-center">
                    <dt className="text-slate-400 font-medium">Date appointed</dt>
                    <dd className="text-slate-900 font-semibold text-right tabular-nums">{selectedStaff.joinDate}</dd>
                  </div>
                </dl>

                {/* Action Buttons */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleEditOperation(selectedStaff)}
                      className="flex-1 min-h-[42px] py-2.5 px-3 text-xs font-bold text-white bg-[#0d5236] hover:bg-[#093d28] rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChangePasswordOperation(selectedStaff)}
                      className="flex-1 min-h-[42px] py-2.5 px-3 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      <span>Change Password</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleToggleStatus(selectedStaff)}
                    className={`w-full min-h-[42px] py-2.5 px-3 text-xs font-bold rounded-xl border transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5 ${
                      selectedStaff.status === 'Active'
                        ? 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800'
                        : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {selectedStaff.status === 'Active' ? (
                      <>
                        <UserX className="w-3.5 h-3.5" />
                        <span>Deactivate Officer Access</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Reactivate Officer Access</span>
                      </>
                    )}
                  </button>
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
              className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#0d5236]" />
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
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236] font-mono"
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
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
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
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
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
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Role / Type</label>
                    <select
                      value={staffForm.roleType}
                      onChange={(e) => setStaffForm({ ...staffForm, roleType: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236] cursor-pointer font-semibold"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Bursary">Bursary</option>
                      <option value="Loan Officer">Loan Officer</option>
                      <option value="Stock Manager">Stock Manager</option>
                      <option value="Auditor">Auditor</option>
                      <option value="Data Admin">Data Admin</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Department</label>
                    <input
                      type="text"
                      placeholder="e.g. Bursary Desk"
                      value={staffForm.department}
                      onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="officer@zimco.org"
                      value={staffForm.email}
                      onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      placeholder="0802 000 0000"
                      value={staffForm.phone}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>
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
                    className="px-4 py-2 bg-[#0d5236] hover:bg-[#093d28] disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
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
              className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Edit2 className="w-4 h-4 text-[#0d5236]" />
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
                    readOnly
                    value={staffForm.staffId}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 font-mono cursor-not-allowed"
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
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      value={staffForm.firstName}
                      onChange={(e) => setStaffForm({ ...staffForm, firstName: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Other Names</label>
                  <input
                    type="text"
                    value={staffForm.otherNames}
                    onChange={(e) => setStaffForm({ ...staffForm, otherNames: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Role / Type</label>
                    <select
                      value={staffForm.roleType}
                      onChange={(e) => setStaffForm({ ...staffForm, roleType: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236] cursor-pointer font-semibold"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Bursary">Bursary</option>
                      <option value="Loan Officer">Loan Officer</option>
                      <option value="Stock Manager">Stock Manager</option>
                      <option value="Auditor">Auditor</option>
                      <option value="Data Admin">Data Admin</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Department</label>
                    <input
                      type="text"
                      value={staffForm.department}
                      onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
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
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={staffForm.phone}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                  </div>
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
                    className="px-4 py-2 bg-[#0d5236] hover:bg-[#093d28] disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CHANGE OF PASSWORD MODAL */}
      <AnimatePresence>
        {isPasswordModalOpen && selectedStaff && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-600" />
                  <span>Change Password — {selectedStaff.fullName}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="space-y-4 text-xs font-sans">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <p className="font-bold text-slate-800">{selectedStaff.fullName}</p>
                  <p className="text-[11px] font-mono text-slate-500">Staff ID: {selectedStaff.staffId}</p>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">New Password *</label>
                  <div className="relative">
                    <input
                      type={showNewPwd ? 'text' : 'password'}
                      required
                      placeholder="Enter new password (min 6 chars)"
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      className="w-full min-h-[40px] pl-9 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                    >
                      {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Confirm New Password *</label>
                  <div className="relative">
                    <input
                      type={showConfirmPwd ? 'text' : 'password'}
                      required
                      placeholder="Re-enter new password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      className="w-full min-h-[40px] pl-9 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#0d5236]"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#0d5236] hover:bg-[#093d28] disabled:opacity-60 text-white rounded-xl font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Updating...' : 'Update Password'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AdminLayout>
  );
}