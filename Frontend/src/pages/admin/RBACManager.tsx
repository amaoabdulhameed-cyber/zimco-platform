import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import AdminLayout from './AdminLayout';
import {
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Users,
  LayoutGrid,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { apiClient } from '../../lib/apiClient';
import { frontendStore, STORE_UPDATED_EVENT } from '../../lib/frontendStore';
import {
  ALL_DASHBOARD_PERMISSIONS,
  DashboardPermission,
  getStaffPermissions,
  isAdminRole,
} from '../../lib/staffAuth';
import {
  AccessTargetStaff,
  DashboardPermissionPills,
  ManageAccessDrawer,
} from '../../components/shared/ManageAccessDrawer';

interface AccessStaffItem {
  id: string;
  staffId: string;
  fullName: string;
  email: string;
  department: string;
  role: string;
  status: 'Active' | 'Inactive';
  permissions: DashboardPermission[];
}

type FilterMode = 'all' | 'multi' | 'admin' | 'single';

function getInitials(fullName: string): string {
  const parts = fullName.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function RBACManager() {
  const [staffList, setStaffList] = useState<AccessStaffItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [activeStaff, setActiveStaff] = useState<AccessTargetStaff | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await apiClient.staff.list();
      const mapped: AccessStaffItem[] = Array.isArray(raw)
        ? raw.map((item: any, idx: number) => {
            const role = String(item.role || item.roleType || 'Bursary');
            const id = String(item.id || item.staffId || `STF-${idx + 1}`);
            const email = String(item.email || `${id.toLowerCase()}@zimco.org`);
            const staffIdValue = String(item.staffId || id);
            const localOverride = frontendStore.findStaff(staffIdValue) || frontendStore.findStaff(id) || frontendStore.findStaff(email);
            const rawPermissions = Array.isArray(item.permissions)
              ? item.permissions
              : Array.isArray(localOverride?.permissions)
              ? localOverride.permissions
              : undefined;
            return {
              id,
              staffId: staffIdValue,
              fullName: String(item.fullName || item.name || 'Staff Officer'),
              email,
              department: String(item.department || 'Administration'),
              role,
              status: item.status === 'suspended' || item.status === 'Inactive' ? 'Inactive' : 'Active',
              permissions: getStaffPermissions({ role, email, permissions: rawPermissions }),
            };
          })
        : [];
      setStaffList(mapped);
    } catch {
      showToast('Unable to load staff accounts', 'error');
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
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [loadStaff]);

  const counts = useMemo(() => {
    const all = staffList.length;
    const multi = staffList.filter((s) => s.permissions.length > 1).length;
    const admin = staffList.filter(
      (s) => s.permissions.length === ALL_DASHBOARD_PERMISSIONS.length || isAdminRole(s.role) && s.email.toLowerCase() === 'admin@zimco.org'
    ).length;
    const single = staffList.filter((s) => s.permissions.length === 1).length;
    return { all, multi, admin, single };
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return staffList.filter((s) => {
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.staffId.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.permissions.some((p) => p.includes(q));

      if (!matchesSearch) return false;
      if (filterMode === 'multi') return s.permissions.length > 1;
      if (filterMode === 'admin') {
        return (
          s.permissions.length === ALL_DASHBOARD_PERMISSIONS.length ||
          (isAdminRole(s.role) && s.email.toLowerCase() === 'admin@zimco.org')
        );
      }
      if (filterMode === 'single') return s.permissions.length === 1;
      return true;
    });
  }, [staffList, searchQuery, filterMode]);

  const handleSaved = (targetId: string, updatedPermissions: DashboardPermission[], message: string) => {
    setStaffList((prev) =>
      prev.map((s) => (s.id === targetId ? { ...s, permissions: [...updatedPermissions] } : s))
    );
    showToast(message, 'success');
  };

  return (
    <AdminLayout
      portalName="Admin"
      title="Access Control"
      subtitle="Click any staff account to grant or remove dashboard access instantly"
    >
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`fixed top-4 right-4 z-[120] px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-semibold border ${
              toast.type === 'success'
                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-5 pb-12 font-body">
        {/* Clickable Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {([
            {
              key: 'all' as FilterMode,
              label: 'All Staff',
              value: counts.all,
              hint: 'Total portal accounts',
              icon: <Users className="w-4 h-4" />,
              iconBg: 'bg-[#ECFDF5] text-[#059669]',
            },
            {
              key: 'multi' as FilterMode,
              label: 'Multi-Dashboard',
              value: counts.multi,
              hint: 'Backup & cross-desk access',
              icon: <LayoutGrid className="w-4 h-4" />,
              iconBg: 'bg-[#DCFCE7] text-[#15803D]',
            },
            {
              key: 'admin' as FilterMode,
              label: 'Admin',
              value: counts.admin,
              hint: 'Full 8-dashboard access',
              icon: <Shield className="w-4 h-4" />,
              iconBg: 'bg-[#062C22] text-white',
            },
            {
              key: 'single' as FilterMode,
              label: 'Single Dashboard',
              value: counts.single,
              hint: 'Dedicated single desk',
              icon: <SlidersHorizontal className="w-4 h-4" />,
              iconBg: 'bg-[#F4F6F5] text-[#0F172A] border border-[#E5E9E7]',
            },
          ]).map((card) => {
            const isSelected = filterMode === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setFilterMode(card.key)}
                className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#059669] ring-2 ring-[#059669]/15'
                    : 'border-[#E5E9E7] hover:border-[#A7F3D0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                    {card.label}
                  </span>
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                    {card.icon}
                  </span>
                </div>
                <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums">
                  {loading ? '—' : card.value}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">{card.hint}</p>
              </button>
            );
          })}
        </div>

        {/* Search & Filter Row */}
        <div className="bg-white rounded-2xl border border-[#E5E9E7] p-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by staff name, ID, email, or dashboard..."
                className="w-full h-10 pl-10 pr-9 bg-[#F4F6F5] border border-[#E5E9E7] rounded-xl text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={loadStaff}
              disabled={loading}
              className="h-10 px-4 rounded-xl bg-white hover:bg-[#F4F6F5] border border-[#E5E9E7] text-xs font-bold text-[#0F172A] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5E9E7]">
            {([
              { key: 'all' as FilterMode, label: 'All Staff', count: counts.all },
              { key: 'multi' as FilterMode, label: 'Multi-Dashboard', count: counts.multi },
              { key: 'admin' as FilterMode, label: 'Admin', count: counts.admin },
              { key: 'single' as FilterMode, label: 'Single Dashboard', count: counts.single },
            ]).map((tab) => {
              const active = filterMode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterMode(tab.key)}
                  className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap border tabular-nums ${
                    active
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[#F4F6F5] text-[#64748B] hover:text-[#0F172A] border-[#E5E9E7] hover:border-[#A7F3D0]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-[#0F172A] border border-[#E5E9E7]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct Staff Access List */}
        <div className="bg-white rounded-2xl border border-[#E5E9E7] overflow-hidden">
          {loading ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-[#F4F6F5] animate-pulse" />
              ))}
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="p-14 text-center space-y-2.5">
              <Shield className="w-10 h-10 mx-auto text-[#94A3B8] stroke-1" />
              <p className="text-sm font-bold text-[#0F172A]">No staff accounts match this view</p>
              <p className="text-xs text-[#64748B]">
                Try switching filters or clearing your search query.
              </p>
              {(searchQuery || filterMode !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterMode('all');
                  }}
                  className="mt-2 h-9 px-4 rounded-lg bg-[#F4F6F5] hover:bg-[#E5E9E7] text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAF9] text-[#64748B] font-bold text-[11px] uppercase tracking-wider border-b border-[#E5E9E7]">
                    <th className="py-3.5 px-5">Staff Account</th>
                    <th className="py-3.5 px-4">Enabled Dashboards</th>
                    <th className="py-3.5 px-4 hidden sm:table-cell">Status</th>
                    <th className="py-3.5 px-5 text-right w-40">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E9E7]">
                  {filteredStaff.map((staff) => (
                    <tr
                      key={staff.id}
                      onClick={() =>
                        setActiveStaff({
                          id: staff.id,
                          staffId: staff.staffId,
                          fullName: staff.fullName,
                          email: staff.email,
                          role: staff.role,
                          permissions: staff.permissions,
                        })
                      }
                      className="cursor-pointer hover:bg-[#F8FAF9] transition-colors group"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[#062C22] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(staff.fullName)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#0F172A] group-hover:text-[#059669] transition-colors truncate">
                              {staff.fullName}
                            </p>
                            <p className="text-[11px] text-[#64748B] font-mono truncate mt-0.5 tabular-nums">
                              {staff.staffId} · {staff.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <DashboardPermissionPills
                          permissions={staff.permissions}
                          role={staff.role}
                          maxVisible={4}
                          showCount
                        />
                      </td>

                      <td className="py-3.5 px-4 hidden sm:table-cell">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border whitespace-nowrap ${
                            staff.status === 'Active'
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                              : 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
                          }`}
                        >
                          {staff.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveStaff({
                              id: staff.id,
                              staffId: staff.staffId,
                              fullName: staff.fullName,
                              email: staff.email,
                              role: staff.role,
                              permissions: staff.permissions,
                            });
                          }}
                          className="h-8 px-3 rounded-lg bg-white group-hover:bg-[#ECFDF5] border border-[#E5E9E7] group-hover:border-[#D1FAE5] text-[#0F172A] group-hover:text-[#059669] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>Manage Access</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Shared Manage Access Slide-Over Drawer */}
      <ManageAccessDrawer
        staff={activeStaff}
        onClose={() => setActiveStaff(null)}
        onSaved={(perms, msg) => {
          if (activeStaff) handleSaved(activeStaff.id, perms, msg);
        }}
      />
    </AdminLayout>
  );
}
