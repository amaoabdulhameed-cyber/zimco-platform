import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Save,
  AlertCircle,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { apiClient } from '../../lib/apiClient';
import { frontendStore, notifyAuthChanged } from '../../lib/frontendStore';
import {
  ALL_DASHBOARD_PERMISSIONS,
  DASHBOARD_PERMISSION_OPTIONS,
  DashboardPermission,
  getDefaultPermissionsForRole,
  getPermissionMeta,
  isAdminRole,
  normalizeDashboardPermissions,
} from '../../lib/staffAuth';
import { renderDashboardIcon } from './AllowedDashboardsGrid';

export interface AccessTargetStaff {
  id: string;
  staffId: string;
  fullName: string;
  email: string;
  role: string;
  permissions?: DashboardPermission[];
}

export interface DashboardPermissionPillsProps {
  permissions?: DashboardPermission[];
  role?: string;
  maxVisible?: number;
  showCount?: boolean;
}

/**
 * Renders live Cobalt-tinted dashboard permission pills plus a subtle count badge.
 */
export function DashboardPermissionPills({
  permissions,
  role = '',
  maxVisible = 4,
  showCount = true,
}: DashboardPermissionPillsProps) {
  const effective = Array.isArray(permissions)
    ? normalizeDashboardPermissions(permissions)
    : getDefaultPermissionsForRole(role);

  const hasAll = effective.length === ALL_DASHBOARD_PERMISSIONS.length;
  const isFullAdmin = hasAll || (isAdminRole(role) && !Array.isArray(permissions));

  if (isFullAdmin) {
    return (
      <div className="flex flex-wrap items-center gap-1.5" title="Access to all 8 dashboards">
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] whitespace-nowrap">
          All Dashboards
        </span>
        {showCount && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4F6F5] text-[#64748B] border border-[#E5E9E7] tabular-nums whitespace-nowrap">
            {ALL_DASHBOARD_PERMISSIONS.length} dashboards
          </span>
        )}
      </div>
    );
  }

  if (effective.length === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] whitespace-nowrap">
        No dashboards
      </span>
    );
  }

  const visible = effective.slice(0, maxVisible);
  const overflow = effective.length - visible.length;
  const tooltip = effective.map((key) => getPermissionMeta(key).label).join(', ');

  return (
    <div className="flex flex-wrap items-center gap-1.5" title={tooltip}>
      {visible.map((key) => (
        <span
          key={key}
          className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] whitespace-nowrap"
        >
          {getPermissionMeta(key).shortLabel}
        </span>
      ))}
      {overflow > 0 && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] tabular-nums whitespace-nowrap">
          +{overflow}
        </span>
      )}
      {showCount && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4F6F5] text-[#64748B] border border-[#E5E9E7] tabular-nums whitespace-nowrap">
          {effective.length} {effective.length === 1 ? 'dashboard' : 'dashboards'}
        </span>
      )}
    </div>
  );
}

export interface ManageAccessDrawerProps {
  staff: AccessTargetStaff | null;
  onClose: () => void;
  onSaved: (updatedPermissions: DashboardPermission[], message: string) => void;
}

function getInitials(fullName: string): string {
  const parts = fullName
    .replace(/,/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function ManageAccessDrawer({ staff, onClose, onSaved }: ManageAccessDrawerProps) {
  const [selected, setSelected] = useState<DashboardPermission[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!staff) return;
    const initial = Array.isArray(staff.permissions)
      ? normalizeDashboardPermissions(staff.permissions)
      : getDefaultPermissionsForRole(staff.role);
    setSelected(initial);
  }, [staff]);

  useEffect(() => {
    if (!staff) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [staff, onClose]);

  const selectedSet = new Set<DashboardPermission>(selected);
  const allSelected = ALL_DASHBOARD_PERMISSIONS.every((k) => selectedSet.has(k));
  const hasZero = selected.length === 0;

  const toggle = (key: DashboardPermission) => {
    const next = new Set<DashboardPermission>(selectedSet);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    setSelected(ALL_DASHBOARD_PERMISSIONS.filter((k) => next.has(k)));
  };

  const handleSave = async () => {
    if (!staff || hasZero) return;
    setSaving(true);

    const nextPermissions = ALL_DASHBOARD_PERMISSIONS.filter((k) => selectedSet.has(k));
    const now = new Date().toISOString();

    // Update frontend store immediately so changes persist across refreshes
    try {
      frontendStore.upsertStaff(staff.id, {
        staffId: staff.staffId,
        fullName: staff.fullName,
        email: staff.email,
        role: staff.role,
        permissions: nextPermissions,
        updatedAt: now,
      });
    } catch {
      // ignore local store issues
    }

    // Also attempt backend API sync cleanly (gracefully ignored if backend is not yet updated)
    try {
      await apiClient.staff.upsert(staff.id, {
        staffId: staff.staffId,
        role: staff.role,
        permissions: nextPermissions,
        updatedAt: now,
      });
    } catch {
      // Backend sync deferred until FastAPI update
    }

    // Refresh current session & sidebar immediately if editing own account
    const currentId = (localStorage.getItem('zimco_id') || '').toUpperCase().trim();
    const currentEmail = (localStorage.getItem('zimco_email') || '').toLowerCase().trim();
    if (
      currentId === staff.staffId.toUpperCase().trim() ||
      currentId === staff.id.toUpperCase().trim() ||
      (currentEmail && currentEmail === staff.email.toLowerCase().trim())
    ) {
      localStorage.setItem('zimco_permissions', JSON.stringify(nextPermissions));
      try {
        const cached = JSON.parse(localStorage.getItem('zimco_cached_admin_data') || '{}');
        localStorage.setItem(
          'zimco_cached_admin_data',
          JSON.stringify({ ...cached, permissions: nextPermissions })
        );
      } catch {
        // ignore cache parse errors
      }
      notifyAuthChanged();
    }

    const displayName = staff.fullName.trim();
    const countLabel = `${nextPermissions.length} ${nextPermissions.length === 1 ? 'dashboard' : 'dashboards'}`;
    onSaved(nextPermissions, `Updated access for ${displayName} — ${countLabel} enabled`);
    setSaving(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {staff && (
        <div
          className="fixed inset-0 z-[95] bg-[#062C22]/45 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage Access — ${staff.fullName}`}
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E5E9E7] flex flex-col font-body"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-5 border-b border-[#E5E9E7] bg-[#F8FAF9] flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#062C22] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {getInitials(staff.fullName)}
                </div>
                <div className="min-w-0">
                  <h2 className="font-headline text-base sm:text-lg font-bold text-[#0F172A] leading-tight truncate">
                    Manage Access — {staff.fullName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-[#64748B]">
                    <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                      {staff.staffId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{staff.email}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close manage access panel"
                className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#E5E9E7]/60 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 space-y-4">
              {/* Top Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E9E7]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#0F172A]">Allowed Dashboards</span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums border ${
                      hasZero
                        ? 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                        : 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]'
                    }`}
                  >
                    {selected.length} / {ALL_DASHBOARD_PERMISSIONS.length} enabled
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={allSelected}
                    onClick={() => setSelected([...ALL_DASHBOARD_PERMISSIONS])}
                    className="h-8 px-3 rounded-lg text-xs font-semibold bg-[#F4F6F5] hover:bg-[#ECFDF5] text-[#0F172A] hover:text-[#059669] border border-[#E5E9E7] hover:border-[#D1FAE5] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    disabled={hasZero}
                    onClick={() => setSelected([])}
                    className="h-8 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-[#FEE2E2] text-[#64748B] hover:text-[#B91C1C] border border-[#E5E9E7] hover:border-[#FECACA] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {isAdminRole(staff.role) && staff.email.toLowerCase() === 'admin@zimco.org' && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[11px] text-[#064E3B]">
                  <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>
                    Primary super-admin account (<strong className="font-mono">admin@zimco.org</strong>) retains global recovery access even if portals are unchecked.
                  </span>
                </div>
              )}

              {/* Checklist / Toggle List of all 8 Dashboards */}
              <div className="space-y-2" role="group" aria-label="Dashboard access toggles">
                {DASHBOARD_PERMISSION_OPTIONS.map((option) => {
                  const enabled = selectedSet.has(option.key);
                  return (
                    <button
                      key={option.key}
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => toggle(option.key)}
                      className={`w-full flex items-center justify-between gap-3.5 p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 ${
                        enabled
                          ? 'bg-[#ECFDF5]/70 border-[#059669]'
                          : 'bg-white border-[#E5E9E7] hover:bg-[#F8FAF9] hover:border-[#A7F3D0]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                            enabled
                              ? 'bg-[#059669] text-white border-[#059669]'
                              : 'bg-[#F4F6F5] text-[#64748B] border-[#E5E9E7]'
                          }`}
                        >
                          {renderDashboardIcon(option.icon, 'w-4 h-4 shrink-0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                              {option.label}
                            </span>
                            {enabled && (
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#DCFCE7] text-[#15803D] shrink-0">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#64748B] leading-snug mt-0.5">
                            {option.description}
                          </p>
                        </div>
                      </div>

                      {/* Crisp Cobalt Toggle Switch */}
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          enabled ? 'bg-[#059669]' : 'bg-slate-200'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                            enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              {hasZero && (
                <div
                  role="alert"
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Enable at least 1 dashboard before saving access.</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-4 border-t border-[#E5E9E7] bg-[#F8FAF9] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl bg-white hover:bg-[#F4F6F5] border border-[#E5E9E7] text-xs font-bold text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={hasZero || saving}
                onClick={handleSave}
                className="h-10 px-5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:bg-slate-200 disabled:text-[#64748B] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Access'}</span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
