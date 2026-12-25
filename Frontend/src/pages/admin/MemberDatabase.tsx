import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import {
  Search,
  UserPlus,
  Download,
  Upload,
  Wallet,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Edit,
  FileText,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Info,
  ShieldCheck,
  Users,
  UserCheck,
  UserX,
  Landmark,
} from 'lucide-react';
import AdminLayout from './AdminLayout';
import { apiClient } from '../../lib/apiClient';
import { SearchableSelect } from '../../components/shared/SearchableSelect';
import { buildDepartmentOptions } from '../../lib/selectOptions';

export interface MemberRecord {
  id: string;
  zimId: string;
  staffId: string;
  surname: string;
  firstName: string;
  otherNames: string;
  fullName: string;
  category: string;
  department: string;
  payrollId: string;
  equity: number;
  ordinarySavings: number;
  specialSavings: number;
  investmentEquity: number;
  muslimCommunityAccount: number;
  activeLoan: number;
  tier: string;
  email: string;
  phone: string;
  status: 'Active' | 'Suspended / Inactive';
  joinDate: string;
  avatarBg?: string;
}

const STORE_UPDATED_EVENT = 'zimco:store-updated';

function getPageNumbers(current: number, total: number): (number | string)[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | string)[] = [];
  pages.push(1);

  if (current > 3) {
    pages.push('...');
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let i = start; i <= end; i++) {
    if (!pages.includes(i)) {
      pages.push(i);
    }
  }

  if (current < total - 2) {
    pages.push('...');
  }

  if (!pages.includes(total)) {
    pages.push(total);
  }

  return pages;
}

function mapRawMember(data: any, index: number): MemberRecord {
  const rawZimId = data.zimId || data.memberId || data.id || `ZM-${String(index + 241).padStart(5, '0')}`;
  const rawStaffId = data.staffId || data.payrollId || `STAFF-${String(index + 100).padStart(3, '0')}`;
  const rawName = String(data.fullName || data.name || 'MEMBER').trim();
  const nameParts = rawName.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
  const surname = String(data.surname || nameParts[0] || 'MEMBER').trim();
  const firstName = String(data.firstName || nameParts[1] || '').trim();
  const otherNames = String(data.otherNames || nameParts.slice(2).join(' ') || '').trim();

  let memberStatus: 'Active' | 'Suspended / Inactive' = 'Active';
  const rawStatus = String(data.status || '').toLowerCase();
  if (rawStatus === 'suspended' || rawStatus === 'inactive' || rawStatus === 'suspended / inactive') {
    memberStatus = 'Suspended / Inactive';
  }

  const os = Number(data.ordinarySavings || 0);
  const ss = Number(data.specialSavings || 0);
  const ie = Number(data.investmentEquity ?? data.investment ?? data.investmentAmount ?? 0);
  const mc = Number(data.muslimCommunityAccount ?? data.muslimCommunity ?? 0);
  const totalEq = os + ss + ie;
  const computedTier =
    totalEq >= 5000000
      ? 'PLATINUM TIER'
      : totalEq >= 3000000
      ? 'GOLD TIER'
      : totalEq >= 1500000
      ? 'SILVER TIER'
      : 'BRONZE TIER';

  return {
    id: String(data.id || rawZimId),
    zimId: String(rawZimId),
    staffId: String(rawStaffId),
    surname: surname.toUpperCase(),
    firstName,
    otherNames,
    fullName: `${surname.toUpperCase()}${firstName ? ', ' + firstName : ''}${otherNames ? ' ' + otherNames : ''}`,
    category: data.category || 'Academic Staff',
    department: data.department || 'General Administration',
    payrollId: String(data.payrollId || rawStaffId),
    equity: Number(data.equity ?? totalEq),
    ordinarySavings: os,
    specialSavings: ss,
    investmentEquity: ie,
    muslimCommunityAccount: mc,
    activeLoan: Number(data.activeLoan ?? data.outstandingLoans ?? 0),
    tier: data.tier || computedTier,
    email: data.email || 'member@zimco.org',
    phone: data.phone || data.phoneNumber || '—',
    status: memberStatus,
    joinDate:
      data.joinDate ||
      data.joinedDate ||
      (data.createdAt
        ? new Date(data.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        : '—'),
    avatarBg: index % 2 === 0 ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-slate-200 text-slate-700',
  };
}

export default function MemberDatabase() {
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'All' | 'Active' | 'Suspended / Inactive'>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [isSidePanelOpen, setIsSidePanelOpen] = useState<boolean>(false);
  const [sidePanelTab, setSidePanelTab] = useState<'info' | 'accounts' | 'status'>('info');
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Close three-dot action menu on outside click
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

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Form State
  const [memberForm, setMemberForm] = useState({
    surname: '',
    firstName: '',
    otherNames: '',
    staffId: '',
    category: 'Academic Staff',
    department: 'Computer Science',
    payrollId: '',
    email: '',
    phone: '',
    equity: 0,
    ordinarySavings: 0,
    specialSavings: 0,
    investmentEquity: 0,
    muslimCommunityAccount: 0,
    status: 'Active' as 'Active' | 'Suspended / Inactive',
  });

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  // Load member records via apiClient.members.list()
  const fetchMembers = useCallback(async () => {
    setLoading(true);
    try {
      const rawList = await apiClient.members.list();
      const fetched: MemberRecord[] = [];

      if (Array.isArray(rawList)) {
        rawList.forEach((data: any, idx: number) => {
          if (!data?.isAlias && !data?.isStaff && (data?.role === 'member' || !data?.role || data?.isCooperator)) {
            fetched.push(mapRawMember(data, idx));
          }
        });
      }

      setMembers(fetched);
      if (fetched.length > 0) {
        setSelectedMemberId((prev) => (fetched.some((m) => m.id === prev) ? prev : fetched[0].id));
      } else {
        setSelectedMemberId('');
      }
    } catch {
      showToast('Unable to load member directory', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchMembers();

    const handleStoreUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ collection?: string }>).detail;
      if (!detail?.collection || detail.collection === 'members') {
        fetchMembers();
      }
    };

    window.addEventListener(STORE_UPDATED_EVENT, handleStoreUpdate as EventListener);
    return () => {
      window.removeEventListener(STORE_UPDATED_EVENT, handleStoreUpdate as EventListener);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [fetchMembers]);

  // Distinct departments for filter dropdown
  const departments = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.department) set.add(m.department);
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [members]);

  // Filtered members list
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.zimId.toLowerCase().includes(q) ||
        (m.staffId && m.staffId.toLowerCase().includes(q)) ||
        m.department.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.payrollId.toLowerCase().includes(q);

      const matchesStatus = activeTab === 'All' || m.status === activeTab;
      const matchesDept = departmentFilter === 'All' || m.department === departmentFilter;
      return matchesSearch && matchesStatus && matchesDept;
    });
  }, [members, searchQuery, activeTab, departmentFilter]);

  // 50-by-50 pagination
  const ITEMS_PER_PAGE = 50;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeTab, departmentFilter]);

  const totalItems = filteredMembers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const validPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validPage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);

  const paginatedMembers = useMemo(() => {
    return filteredMembers.slice(startIndex, endIndex);
  }, [filteredMembers, startIndex, endIndex]);

  // Summary counts & total equity
  const counts = useMemo(() => {
    return {
      all: members.length,
      active: members.filter((m) => m.status === 'Active').length,
      suspended: members.filter((m) => m.status === 'Suspended / Inactive').length,
      totalEquity: members.reduce((sum, m) => sum + (Number(m.equity) || 0), 0),
    };
  }, [members]);

  const selectedMember = useMemo(() => {
    return members.find((m) => m.id === selectedMemberId) || filteredMembers[0] || members[0] || null;
  }, [members, selectedMemberId, filteredMembers]);

  const getInitials = (firstName: string, surname: string) => {
    const f = (firstName || 'A')[0]?.toUpperCase() || 'A';
    const s = (surname || 'J')[0]?.toUpperCase() || 'J';
    return `${f}${s}`;
  };

  // Export CSV Action
  const handleExportCSV = () => {
    const headers = [
      'Staff ID',
      'Surname',
      'First Name',
      'Other Names',
      'Category',
      'Department',
      'Equity (NGN)',
      'Ordinary Savings',
      'Special Savings',
      'Investment Equity',
      'Muslim Community Account',
      'Status',
      'Phone',
      'Email',
    ];
    const rows = filteredMembers.map((m) => [
      m.staffId || m.payrollId,
      m.surname,
      m.firstName,
      m.otherNames,
      m.category,
      m.department,
      m.equity,
      m.ordinarySavings,
      m.specialSavings,
      m.investmentEquity,
      m.muslimCommunityAccount || 0,
      m.status,
      m.phone,
      m.email,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `zimco_members_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported member database to CSV successfully.', 'success');
  };

  // Import Excel expecting 4 columns: Staff ID, Surname, First name, Other names
  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      showToast('Parsing Excel file with Staff ID, Surname, First name, Other names...', 'info');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (!jsonRows || jsonRows.length === 0) {
        showToast('The uploaded Excel file contains no member rows.', 'error');
        return;
      }

      let count = 0;
      const importedRecords: MemberRecord[] = [];

      for (const row of jsonRows) {
        const staffIdRaw =
          row['Staff ID'] || row['StaffId'] || row['STAFF ID'] || row['ID'] || row['Payroll Staff ID'] || '';
        const surnameRaw = row['Surname'] || row['surname'] || row['Last Name'] || row['Name'] || '';
        const firstNameRaw = row['First name'] || row['First Name'] || row['firstname'] || '';
        const otherNamesRaw = row['Other names'] || row['Other Names'] || row['othernames'] || row['Middle Name'] || '';

        if (!surnameRaw && !firstNameRaw && !staffIdRaw) continue;

        const staffId = String(
          staffIdRaw || `STAFF-2026-${String(members.length + count + 100).padStart(3, '0')}`
        ).trim();
        const surname = String(surnameRaw || 'MEMBER').trim().toUpperCase();
        const firstName = String(firstNameRaw || '').trim();
        const otherNames = String(otherNamesRaw || '').trim();
        const fullName = `${surname}, ${firstName}${otherNames ? ' ' + otherNames : ''}`;

        const zimId = `ZM-${String(members.length + count + 300).padStart(5, '0')}`;
        const category = String(row['Category'] || 'Academic Staff').trim();
        const department = String(row['Department'] || 'General Office').trim();
        const ordinarySavings = Number(row['Ordinary Savings (OS)'] || row['Ordinary Savings'] || 0);
        const specialSavings = Number(row['Special Savings (SS)'] || row['Special Savings'] || 0);
        const investmentEquity = Number(row['Investment / Equity'] || row['Investment'] || 0);
        const muslimCommunityAccount = Number(row['Muslim Community Account'] || row['MC Account'] || 0);
        const equity = ordinarySavings + specialSavings + investmentEquity;

        const newId = `MEM-IMP-${Date.now()}-${count}`;
        const record: MemberRecord = {
          id: newId,
          zimId,
          staffId,
          surname,
          firstName,
          otherNames,
          fullName,
          category,
          department,
          payrollId: staffId,
          equity,
          ordinarySavings,
          specialSavings,
          investmentEquity,
          muslimCommunityAccount,
          activeLoan: 0,
          tier: 'SILVER TIER',
          email: 'member@zimco.org',
          phone: 'N/A',
          status: 'Active',
          joinDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          avatarBg: 'bg-[#ECFDF5] text-[#059669]',
        };

        try {
          await apiClient.members.upsert(newId, {
            ...record,
            investment: investmentEquity,
            investmentAmount: investmentEquity,
            muslimCommunity: muslimCommunityAccount,
            role: 'member',
            isCooperator: true,
            status: 'active',
            createdAt: new Date().toISOString(),
          });
        } catch (sErr) {
          console.warn('API write warning during Excel import:', sErr);
        }

        importedRecords.push(record);
        count++;
      }

      if (importedRecords.length > 0) {
        setMembers((prev) => [...importedRecords, ...prev]);
        setSelectedMemberId(importedRecords[0].id);
        showToast(`Imported ${importedRecords.length} members! Use Edit Profile to update details.`, 'success');
      } else {
        showToast(
          'No valid member rows found. Ensure Excel header columns are: Staff ID, Surname, First name, Other names.',
          'error'
        );
      }
    } catch (err) {
      console.error('Excel Import Failure:', err);
      showToast('Error reading Excel spreadsheet. Columns should be: Staff ID, Surname, First name, Other names.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Toggle Suspend Status
  const handleToggleSuspend = async (member: MemberRecord) => {
    const newStatus: 'Active' | 'Suspended / Inactive' =
      member.status === 'Active' ? 'Suspended / Inactive' : 'Active';
    try {
      await apiClient.members.upsert(member.id, {
        status: newStatus === 'Active' ? 'active' : 'suspended',
        updatedAt: new Date().toISOString(),
      });

      setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, status: newStatus } : m)));
      showToast(`Member ${member.fullName} status set to ${newStatus}.`, 'success');
    } catch {
      setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, status: newStatus } : m)));
      showToast(`Updated status locally to ${newStatus}.`, 'info');
    }
  };

  // Open Edit Modal
  const handleOpenEdit = () => {
    if (!selectedMember) return;
    setMemberForm({
      surname: selectedMember.surname,
      firstName: selectedMember.firstName,
      otherNames: selectedMember.otherNames,
      staffId: selectedMember.staffId || selectedMember.payrollId || '',
      category: selectedMember.category,
      department: selectedMember.department,
      payrollId: selectedMember.payrollId,
      email: selectedMember.email,
      phone: selectedMember.phone,
      equity: selectedMember.equity,
      ordinarySavings: selectedMember.ordinarySavings,
      specialSavings: selectedMember.specialSavings,
      investmentEquity: selectedMember.investmentEquity,
      muslimCommunityAccount: selectedMember.muslimCommunityAccount || 0,
      status: selectedMember.status,
    });
    setIsEditModalOpen(true);
  };

  // Save Edit Member
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) return;

    const formattedName = `${memberForm.surname.toUpperCase()}, ${memberForm.firstName}${
      memberForm.otherNames ? ' ' + memberForm.otherNames : ''
    }`;
    const calculatedEquity =
      memberForm.ordinarySavings + memberForm.specialSavings + memberForm.investmentEquity;

    const updated: MemberRecord = {
      ...selectedMember,
      surname: memberForm.surname.toUpperCase(),
      firstName: memberForm.firstName,
      otherNames: memberForm.otherNames,
      fullName: formattedName,
      staffId: memberForm.staffId || memberForm.payrollId,
      category: memberForm.category,
      department: memberForm.department,
      payrollId: memberForm.staffId || memberForm.payrollId,
      email: memberForm.email,
      phone: memberForm.phone,
      equity: calculatedEquity,
      ordinarySavings: memberForm.ordinarySavings,
      specialSavings: memberForm.specialSavings,
      investmentEquity: memberForm.investmentEquity,
      muslimCommunityAccount: memberForm.muslimCommunityAccount,
      status: memberForm.status,
    };

    setIsSaving(true);
    try {
      await apiClient.members.upsert(selectedMember.id, {
        ...updated,
        investment: updated.investmentEquity,
        investmentAmount: updated.investmentEquity,
        muslimCommunity: updated.muslimCommunityAccount,
        status: updated.status === 'Active' ? 'active' : 'suspended',
        updatedAt: new Date().toISOString(),
      });

      setMembers((prev) => prev.map((m) => (m.id === selectedMember.id ? updated : m)));
      showToast(`Updated details for ${formattedName}`, 'success');
      setIsEditModalOpen(false);
    } catch {
      setMembers((prev) => prev.map((m) => (m.id === selectedMember.id ? updated : m)));
      showToast('Updated details locally.', 'info');
      setIsEditModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Save Add Member
  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberForm.surname || !memberForm.firstName) {
      showToast('Surname and First name are required.', 'error');
      return;
    }

    const newId = `MEM-${Date.now()}`;
    const cleanZimId = `ZM-${String(members.length + 300).padStart(5, '0')}`;
    const cleanStaffId = memberForm.staffId || `STAFF-2026-${String(members.length + 300).padStart(3, '0')}`;
    const formattedName = `${memberForm.surname.toUpperCase()}, ${memberForm.firstName}${
      memberForm.otherNames ? ' ' + memberForm.otherNames : ''
    }`;
    const calculatedEquity =
      (memberForm.ordinarySavings || 0) + (memberForm.specialSavings || 0) + (memberForm.investmentEquity || 0);

    const newRecord: MemberRecord = {
      id: newId,
      zimId: cleanZimId,
      staffId: cleanStaffId,
      surname: memberForm.surname.toUpperCase(),
      firstName: memberForm.firstName,
      otherNames: memberForm.otherNames,
      fullName: formattedName,
      category: memberForm.category,
      department: memberForm.department,
      payrollId: cleanStaffId,
      equity: calculatedEquity,
      ordinarySavings: memberForm.ordinarySavings || 0,
      specialSavings: memberForm.specialSavings || 0,
      investmentEquity: memberForm.investmentEquity || 0,
      muslimCommunityAccount: memberForm.muslimCommunityAccount || 0,
      activeLoan: 0,
      tier: 'SILVER TIER',
      email: memberForm.email || 'member@zimco.org',
      phone: memberForm.phone || '—',
      status: memberForm.status,
      joinDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      avatarBg: 'bg-[#ECFDF5] text-[#059669]',
    };

    setIsSaving(true);
    try {
      await apiClient.members.upsert(newId, {
        ...newRecord,
        investment: newRecord.investmentEquity,
        investmentAmount: newRecord.investmentEquity,
        muslimCommunity: newRecord.muslimCommunityAccount,
        role: 'member',
        isCooperator: true,
        status: memberForm.status === 'Active' ? 'active' : 'suspended',
        createdAt: new Date().toISOString(),
      });

      setMembers((prev) => [newRecord, ...prev]);
      setSelectedMemberId(newId);
      showToast(`Added member ${formattedName}`, 'success');
      setIsAddModalOpen(false);
    } catch {
      setMembers((prev) => [newRecord, ...prev]);
      setSelectedMemberId(newId);
      showToast('Member added locally.', 'info');
      setIsAddModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AdminLayout
      portalName="Admin"
      title="Member database"
      subtitle={`${members.length.toLocaleString()} registered cooperative members on record`}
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

      <div className="space-y-6 font-sans text-slate-800 pb-12">
        {/* 4-Card Directory KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('All')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'All'
                ? 'border-[#059669] ring-2 ring-[#059669]/20'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Members</span>
              <span className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                <Users size={16} />
              </span>
            </div>
            <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : counts.all.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Registered cooperators</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('Active')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'Active'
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
              {loading ? '—' : counts.active.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Payroll eligible</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('Suspended / Inactive')}
            className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
              activeTab === 'Suspended / Inactive'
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
              {loading ? '—' : counts.suspended.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Suspended or closed</p>
          </button>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Equity</span>
              <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <Landmark size={16} />
              </span>
            </div>
            <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums truncate">
              {loading ? '—' : `₦${counts.totalEquity.toLocaleString()}`}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-medium">Combined savings &amp; shares</p>
          </div>
        </div>

        {/* Search Bar & Action Buttons Row */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Box */}
            <div className="relative flex-1 max-w-2xl">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by member name, Staff ID, ZIM ID, phone or department..."
                className="w-full min-h-[42px] pl-10 pr-9 py-2 bg-slate-50 text-slate-800 placeholder-slate-400 text-xs sm:text-sm rounded-xl border border-slate-200 focus:bg-white focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 focus:outline-none transition"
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

            {/* Action Buttons: Refresh, Import Excel, Export CSV, Add Member */}
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={fetchMembers}
                disabled={loading}
                className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-60"
                title="Refresh member directory"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <label
                title="Import Excel file with columns: Staff ID, Surname, First name, Other names"
                className="min-h-[40px] flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#059669]" />
                <span>Import Excel</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleImportExcel}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleExportCSV}
                className="min-h-[40px] flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMemberForm({
                    surname: '',
                    firstName: '',
                    otherNames: '',
                    staffId: '',
                    category: 'Academic Staff',
                    department: 'Computer Science',
                    payrollId: '',
                    email: '',
                    phone: '',
                    equity: 0,
                    ordinarySavings: 0,
                    specialSavings: 0,
                    investmentEquity: 0,
                    muslimCommunityAccount: 0,
                    status: 'Active',
                  });
                  setIsAddModalOpen(true);
                }}
                className="min-h-[40px] flex items-center gap-2 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-white" />
                <span>Add new member</span>
              </button>
            </div>
          </div>

          {/* Responsive Filter Bar: Status Segmented Strip + Department Select */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto max-w-full">
              {([
                { key: 'All', label: 'All', count: counts.all },
                { key: 'Active', label: 'Active', count: counts.active },
                { key: 'Suspended / Inactive', label: 'Suspended / Inactive', count: counts.suspended },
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
                    {tab.count.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 min-w-[220px]">
              <label htmlFor="member-dept-filter" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                Department:
              </label>
              <SearchableSelect
                id="member-dept-filter"
                options={[
                  { value: 'All', label: 'All departments' },
                  ...buildDepartmentOptions(departments.filter((d) => d !== 'All')),
                ]}
                value={departmentFilter}
                onChange={(val) => setDepartmentFilter(val || 'All')}
                placeholder="All departments"
                emptyMessage="No matching department"
                className="w-56"
              />
            </div>
          </div>
        </div>

        {/* Directory Table Container */}
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col">
          {loading ? (
            <div className="p-4 sm:p-5 space-y-3">
              {Array.from({ length: 8 }).map((_, idx) => (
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
                  <div className="hidden sm:block h-5 bg-slate-100 rounded-lg w-20" />
                  <div className="h-3.5 bg-slate-200 rounded w-24" />
                </div>
              ))}
            </div>
          ) : paginatedMembers.length === 0 ? (
            <div className="p-14 text-center space-y-3">
              <Users className="w-11 h-11 mx-auto text-slate-300 stroke-1" />
              <p className="text-sm font-bold text-slate-800">
                {members.length === 0 ? 'No registered members on record yet' : 'No members match your filter'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {members.length === 0
                  ? 'Add a member manually or import a spreadsheet to populate the cooperative registry.'
                  : 'Try clearing your search query or switching department and status filters.'}
              </p>
              {(searchQuery || activeTab !== 'All' || departmentFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('All');
                    setDepartmentFilter('All');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-500 uppercase tracking-wider font-bold text-[11px]">
                    <th className="py-3.5 px-5">Staff ID</th>
                    <th className="py-3.5 px-5">Member</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Department &amp; Role</th>
                    <th className="py-3.5 px-4 hidden sm:table-cell">Status</th>
                    <th className="py-3.5 px-4 text-right hidden lg:table-cell">Total Equity</th>
                    <th className="py-3.5 px-4 text-right w-16">
                      <span className="sr-only">Operations</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedMembers.map((member) => {
                    const isSelected = selectedMember?.id === member.id && isSidePanelOpen;
                    const isMenuOpen = openActionMenuId === member.id;
                    const isActive = member.status === 'Active';

                    return (
                      <tr
                        key={member.id}
                        onClick={() => {
                          setSelectedMemberId(member.id);
                          setSidePanelTab('info');
                          setIsSidePanelOpen(true);
                        }}
                        className={`cursor-pointer transition-colors group ${
                          isSelected ? 'bg-[#ECFDF5]' : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <td className="py-3 px-5 font-bold font-mono text-xs text-[#059669] whitespace-nowrap tabular-nums">
                          {member.staffId || member.payrollId}
                        </td>

                        <td className="py-3 px-5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center shrink-0 uppercase ${
                                member.avatarBg || 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {getInitials(member.firstName, member.surname)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#059669] transition truncate">
                                {member.fullName}
                              </div>
                              <div className="text-[11px] text-slate-400 font-medium tabular-nums">
                                ZIM ID: {member.zimId}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 hidden md:table-cell">
                          <div className="text-xs font-semibold text-slate-800">{member.department}</div>
                          <div className="text-[11px] text-slate-400">{member.category}</div>
                        </td>

                        <td className="py-3 px-4 hidden sm:table-cell">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${
                              isActive
                                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                                : 'bg-amber-50 text-[#B45309] border-amber-200'
                            }`}
                          >
                            {isActive ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                            <span>{isActive ? 'Active' : 'Suspended'}</span>
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap hidden lg:table-cell">
                          ₦{member.equity.toLocaleString()}
                        </td>

                        <td className="py-3 px-4 text-right relative" onClick={(e) => e.stopPropagation()}>
                          <div className="relative inline-block text-left" ref={isMenuOpen ? actionMenuRef : null}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenActionMenuId(isMenuOpen ? null : member.id);
                              }}
                              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                              title="Member options menu"
                              aria-label="Member options menu"
                            >
                              <MoreVertical className="w-4 h-4 text-slate-600" />
                            </button>

                            {isMenuOpen && (
                              <div className="absolute right-0 z-50 mt-1 w-44 rounded-xl bg-white shadow-xl border border-slate-200 p-1.5 animate-in fade-in slide-in-from-top-2 duration-150 text-left">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMemberId(member.id);
                                    setSidePanelTab('info');
                                    setIsSidePanelOpen(true);
                                    setOpenActionMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer"
                                >
                                  <Info className="w-4 h-4 text-[#059669] shrink-0" />
                                  <span>Info</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMemberId(member.id);
                                    setSidePanelTab('accounts');
                                    setIsSidePanelOpen(true);
                                    setOpenActionMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer"
                                >
                                  <Wallet className="w-4 h-4 text-slate-600 shrink-0" />
                                  <span>Accounts</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMemberId(member.id);
                                    setSidePanelTab('status');
                                    setIsSidePanelOpen(true);
                                    setOpenActionMenuId(null);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 hover:bg-[#ECFDF5] hover:text-[#059669] font-semibold text-xs transition cursor-pointer border-t border-slate-100 mt-1 pt-2"
                                >
                                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                                  <span>{member.status === 'Active' ? 'Deactivate' : 'Reactivate'}</span>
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

          {/* Pagination Footer */}
          <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium select-none">
            <div className="tabular-nums">
              Showing <strong className="font-bold text-slate-800">{totalItems === 0 ? 0 : startIndex + 1}</strong> to{' '}
              <strong className="font-bold text-slate-800">{endIndex}</strong> of{' '}
              <strong className="font-bold text-slate-800">{totalItems.toLocaleString()}</strong> records (50 per page)
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={validPage === 1}
                className={`p-1.5 rounded-lg border transition cursor-pointer flex items-center justify-center ${
                  validPage === 1
                    ? 'border-slate-200 text-slate-300 cursor-not-allowed opacity-50'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-[#059669]'
                }`}
                title="Previous 50 member rows"
                aria-label="Previous 50 member rows"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {getPageNumbers(validPage, totalPages).map((p, idx) => {
                if (p === '...') {
                  return (
                    <span key={`ellipsis-${idx}`} className="px-1 text-slate-400 font-bold">
                      ...
                    </span>
                  );
                }
                const pageNum = p as number;
                const isActive = pageNum === validPage;
                return (
                  <button
                    key={`page-${pageNum}`}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`min-w-[32px] h-8 px-2 rounded-lg font-bold flex items-center justify-center text-xs transition cursor-pointer tabular-nums ${
                      isActive
                        ? 'bg-[#059669] text-white'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={validPage === totalPages}
                className={`p-1.5 rounded-lg border transition cursor-pointer flex items-center justify-center ${
                  validPage === totalPages
                    ? 'border-slate-200 text-slate-300 cursor-not-allowed opacity-50'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-[#059669]'
                }`}
                title="Next 50 member rows"
                aria-label="Next 50 member rows"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SLIDE-OVER PROFILE INSPECTION DRAWER */}
      <AnimatePresence>
        {isSidePanelOpen && selectedMember && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex justify-end"
            role="dialog"
            aria-modal="true"
            onClick={() => setIsSidePanelOpen(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-y-auto border-l border-slate-200"
            >
              {/* Drawer Header */}
              <div className="p-5 sm:p-6 border-b border-slate-200 flex items-start justify-between gap-3 sticky top-0 bg-white z-10">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0 ${
                      selectedMember.avatarBg || 'bg-[#ECFDF5] text-[#059669]'
                    }`}
                  >
                    {getInitials(selectedMember.firstName, selectedMember.surname)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-headline text-lg font-bold text-slate-900 leading-tight truncate">
                      {selectedMember.fullName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs text-[#059669] font-bold font-mono tabular-nums">
                        {selectedMember.staffId || selectedMember.payrollId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border inline-flex items-center gap-1 ${
                          selectedMember.status === 'Active'
                            ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                            : 'bg-amber-50 text-[#B45309] border-amber-200'
                        }`}
                      >
                        {selectedMember.status === 'Active' ? (
                          <CheckCircle2 size={10} />
                        ) : (
                          <AlertTriangle size={10} />
                        )}
                        <span>{selectedMember.status}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSidePanelOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                  title="Close member details display"
                  aria-label="Close member details display"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="p-5 sm:p-6 space-y-5 flex-1">
                {/* Drawer Navigation Tabs */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setSidePanelTab('info')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      sidePanelTab === 'info'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Info
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanelTab('accounts')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      sidePanelTab === 'accounts'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Accounts
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanelTab('status')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      sidePanelTab === 'status'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Active/Deactive
                  </button>
                </div>

                {/* TAB 1: INFO */}
                {sidePanelTab === 'info' && (
                  <div className="space-y-4 text-xs">
                    <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Surname</span>
                        <span className="text-slate-900 font-bold">{selectedMember.surname}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">First name</span>
                        <span className="text-slate-900 font-semibold">{selectedMember.firstName || '—'}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Other names</span>
                        <span className="text-slate-900 font-semibold">{selectedMember.otherNames || '—'}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Staff ID / Payroll ID</span>
                        <span className="text-[#059669] font-mono font-bold tabular-nums">
                          {selectedMember.staffId || selectedMember.payrollId}
                        </span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">ZIM Member ID</span>
                        <span className="text-slate-800 font-mono font-bold tabular-nums">{selectedMember.zimId}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Membership Category</span>
                        <span className="text-slate-900 font-semibold">{selectedMember.category}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Department</span>
                        <span className="text-slate-900 font-semibold">{selectedMember.department}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Email address</span>
                        <span className="text-slate-900 font-mono font-semibold">{selectedMember.email}</span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Phone number</span>
                        <span className="text-slate-900 font-mono font-semibold tabular-nums">
                          {selectedMember.phone}
                        </span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Date enrolled</span>
                        <span className="text-slate-900 font-semibold tabular-nums">{selectedMember.joinDate}</span>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleOpenEdit}
                        className="flex-1 min-h-[42px] bg-[#059669] hover:bg-[#047857] text-white py-2.5 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit Profile</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => showToast(`Generating statement for ${selectedMember.fullName}...`, 'info')}
                        className="flex-1 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-500" />
                        <span>Ledger Statement</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 2: ACCOUNTS */}
                {sidePanelTab === 'accounts' && (
                  <div className="space-y-3 text-xs">
                    <div className="bg-[#059669] text-white p-4 rounded-2xl space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100 block">
                        TOTAL ACCUMULATED SAVINGS &amp; EQUITY
                      </span>
                      <span className="text-2xl font-black font-headline tabular-nums block">
                        ₦{selectedMember.equity.toLocaleString()}
                      </span>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-800 block text-xs">Ordinary Savings (OS)</span>
                          <span className="text-[11px] text-slate-400">Regular monthly contribution</span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                          ₦{selectedMember.ordinarySavings.toLocaleString()}
                        </span>
                      </div>

                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-800 block text-xs">Special Savings (SS)</span>
                          <span className="text-[11px] text-slate-400">Voluntary special deposit</span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                          ₦{selectedMember.specialSavings.toLocaleString()}
                        </span>
                      </div>

                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-800 block text-xs">Investment / Share Equity</span>
                          <span className="text-[11px] text-slate-400">Cooperative shareholding</span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                          ₦{selectedMember.investmentEquity.toLocaleString()}
                        </span>
                      </div>

                      <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-amber-900 block text-xs">Muslim Community Account</span>
                          <span className="text-[11px] text-amber-700">Dedicated interest-free account</span>
                        </div>
                        <span className="font-mono font-bold text-amber-900 text-sm tabular-nums">
                          ₦{(selectedMember.muslimCommunityAccount || 0).toLocaleString()}
                        </span>
                      </div>

                      <div className="p-3.5 bg-rose-50/70 rounded-xl border border-rose-200 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-rose-900 block text-xs">Outstanding Loan Facility</span>
                          <span className="text-[11px] text-rose-700">Active credit balance</span>
                        </div>
                        <span className="font-mono font-bold text-rose-900 text-sm tabular-nums">
                          ₦{selectedMember.activeLoan.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: ACTIVE / DEACTIVE */}
                {sidePanelTab === 'status' && (
                  <div className="space-y-4 text-xs">
                    <div
                      className={`p-4 rounded-2xl border flex items-center justify-between ${
                        selectedMember.status === 'Active'
                          ? 'bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]'
                          : 'bg-slate-100 border-slate-300 text-slate-800'
                      }`}
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-500">
                          CURRENT ACCOUNT STATUS
                        </span>
                        <span className="font-extrabold text-sm block mt-0.5">
                          {selectedMember.status === 'Active' ? 'Active Member Account' : 'Closed / Deactivated Account'}
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                          selectedMember.status === 'Active'
                            ? 'bg-[#059669] text-white'
                            : 'bg-slate-300 text-slate-800'
                        }`}
                      >
                        {selectedMember.status === 'Active' ? (
                          <CheckCircle2 size={12} />
                        ) : (
                          <AlertTriangle size={12} />
                        )}
                        <span>{selectedMember.status}</span>
                      </span>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/90 text-slate-600 space-y-2 leading-relaxed text-xs">
                      <div className="flex items-center gap-2 text-slate-800 font-bold">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Account Status &amp; Retention</span>
                      </div>
                      {selectedMember.status === 'Active' ? (
                        <p>
                          Deactivating this member&apos;s account will close the account. Once deactivated, the
                          cooperative will no longer expect or process monthly payroll deduction records for this
                          account. You can reactivate and recover the account at any time.
                        </p>
                      ) : (
                        <p>
                          This member&apos;s account is currently closed. Activating this account will recover its
                          active status, allowing it to receive monthly savings deposits and cooperative services again.
                        </p>
                      )}
                    </div>

                    <div className="pt-2">
                      {selectedMember.status === 'Active' ? (
                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(selectedMember)}
                          className="w-full min-h-[44px] py-3 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition cursor-pointer text-xs flex items-center justify-center gap-2"
                        >
                          <X className="w-4 h-4" />
                          <span>Deactivate / Close Member Account</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(selectedMember)}
                          className="w-full min-h-[44px] py-3 px-4 bg-[#059669] hover:bg-[#047857] text-white font-bold rounded-xl transition cursor-pointer text-xs flex items-center justify-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Reactivate / Recover Member Account</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ADD MEMBER MODAL */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#059669]" />
                  <span>Add New Member Record</span>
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
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Surname *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ADEWALE"
                      value={memberForm.surname}
                      onChange={(e) => setMemberForm({ ...memberForm, surname: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Johnson"
                      value={memberForm.firstName}
                      onChange={(e) => setMemberForm({ ...memberForm, firstName: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Other Names</label>
                    <input
                      type="text"
                      placeholder="e.g. Babatunde"
                      value={memberForm.otherNames}
                      onChange={(e) => setMemberForm({ ...memberForm, otherNames: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label className="block text-[#059669] font-semibold mb-1">Staff ID</label>
                    <input
                      type="text"
                      placeholder="e.g. AOCOED-ACAD-884"
                      value={memberForm.staffId}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, staffId: e.target.value, payrollId: e.target.value })
                      }
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Category</label>
                    <select
                      value={memberForm.category}
                      onChange={(e) => setMemberForm({ ...memberForm, category: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] cursor-pointer"
                    >
                      <option value="Academic Staff">Academic Staff</option>
                      <option value="Senior Administrative">Senior Administrative</option>
                      <option value="Technical Staff">Technical Staff</option>
                      <option value="Executive Officer">Executive Officer</option>
                      <option value="Junior Staff">Junior Staff</option>
                      <option value="Health Services">Health Services</option>
                    </select>
                  </div>

                  <div>
                    <SearchableSelect
                      label="Department"
                      options={buildDepartmentOptions(departments.filter((d) => d !== 'All'))}
                      value={memberForm.department}
                      onChange={(val) => setMemberForm({ ...memberForm, department: val })}
                      placeholder="Select or type department..."
                      allowCustomValue
                      emptyMessage="Type to add a new department"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      placeholder="0802 345 6789"
                      value={memberForm.phone}
                      onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="a.johnson@zimco.org"
                      value={memberForm.email}
                      onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Ordinary Savings (OS)</label>
                    <input
                      type="number"
                      value={memberForm.ordinarySavings}
                      onChange={(e) => setMemberForm({ ...memberForm, ordinarySavings: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Special Savings (SS)</label>
                    <input
                      type="number"
                      value={memberForm.specialSavings}
                      onChange={(e) => setMemberForm({ ...memberForm, specialSavings: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Investment / Equity</label>
                    <input
                      type="number"
                      value={memberForm.investmentEquity}
                      onChange={(e) => setMemberForm({ ...memberForm, investmentEquity: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-amber-800 font-semibold mb-1">Muslim Community Account</label>
                    <input
                      type="number"
                      value={memberForm.muslimCommunityAccount}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, muslimCommunityAccount: Number(e.target.value) })
                      }
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-amber-300 rounded-xl focus:bg-white focus:outline-none focus:border-amber-600 tabular-nums"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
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
                    {isSaving ? 'Saving...' : 'Save Member'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT MEMBER MODAL */}
      <AnimatePresence>
        {isEditModalOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Edit className="w-4 h-4 text-[#059669]" />
                  <span>Edit Member Profile</span>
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
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Surname *</label>
                    <input
                      type="text"
                      required
                      value={memberForm.surname}
                      onChange={(e) => setMemberForm({ ...memberForm, surname: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      value={memberForm.firstName}
                      onChange={(e) => setMemberForm({ ...memberForm, firstName: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Other Names</label>
                    <input
                      type="text"
                      value={memberForm.otherNames}
                      onChange={(e) => setMemberForm({ ...memberForm, otherNames: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label className="block text-[#059669] font-semibold mb-1">Staff ID</label>
                    <input
                      type="text"
                      value={memberForm.staffId}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, staffId: e.target.value, payrollId: e.target.value })
                      }
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Category</label>
                    <select
                      value={memberForm.category}
                      onChange={(e) => setMemberForm({ ...memberForm, category: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] cursor-pointer"
                    >
                      <option value="Academic Staff">Academic Staff</option>
                      <option value="Senior Administrative">Senior Administrative</option>
                      <option value="Technical Staff">Technical Staff</option>
                      <option value="Executive Officer">Executive Officer</option>
                      <option value="Junior Staff">Junior Staff</option>
                      <option value="Health Services">Health Services</option>
                    </select>
                  </div>

                  <div>
                    <SearchableSelect
                      label="Department"
                      options={buildDepartmentOptions(departments.filter((d) => d !== 'All'))}
                      value={memberForm.department}
                      onChange={(val) => setMemberForm({ ...memberForm, department: val })}
                      placeholder="Select or type department..."
                      allowCustomValue
                      emptyMessage="Type to add a new department"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={memberForm.phone}
                      onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Email Address</label>
                    <input
                      type="email"
                      value={memberForm.email}
                      onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Ordinary Savings (OS)</label>
                    <input
                      type="number"
                      value={memberForm.ordinarySavings}
                      onChange={(e) => setMemberForm({ ...memberForm, ordinarySavings: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Special Savings (SS)</label>
                    <input
                      type="number"
                      value={memberForm.specialSavings}
                      onChange={(e) => setMemberForm({ ...memberForm, specialSavings: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Investment / Equity</label>
                    <input
                      type="number"
                      value={memberForm.investmentEquity}
                      onChange={(e) => setMemberForm({ ...memberForm, investmentEquity: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-amber-800 font-semibold mb-1">Muslim Community Account</label>
                    <input
                      type="number"
                      value={memberForm.muslimCommunityAccount}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, muslimCommunityAccount: Number(e.target.value) })
                      }
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-amber-300 rounded-xl focus:bg-white focus:outline-none focus:border-amber-600 tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1">
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">Status</label>
                    <select
                      value={memberForm.status}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, status: e.target.value as 'Active' | 'Suspended / Inactive' })
                      }
                      className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#059669] cursor-pointer"
                    >
                      <option value="Active">Active</option>
                      <option value="Suspended / Inactive">Suspended / Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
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
    </AdminLayout>
  );
}
