import React from 'react';
import {
  Users,
  FileSpreadsheet,
  CreditCard,
  ClipboardCheck,
  Headphones,
  UserCog,
  Settings,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  ALL_DASHBOARD_PERMISSIONS,
  DASHBOARD_PERMISSION_OPTIONS,
  DashboardIconHint,
  DashboardPermission,
} from '../../lib/staffAuth';

export function renderDashboardIcon(icon: DashboardIconHint, className = 'w-4 h-4 shrink-0') {
  switch (icon) {
    case 'Users':
      return <Users className={className} />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet className={className} />;
    case 'CreditCard':
      return <CreditCard className={className} />;
    case 'ClipboardCheck':
      return <ClipboardCheck className={className} />;
    case 'Headphones':
      return <Headphones className={className} />;
    case 'UserCog':
      return <UserCog className={className} />;
    case 'Settings':
      return <Settings className={className} />;
  }
}

export interface AllowedDashboardsGridProps {
  value: DashboardPermission[];
  onChange: (next: DashboardPermission[]) => void;
  error?: string;
  disabled?: boolean;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

export function AllowedDashboardsGrid({
  value,
  onChange,
  error,
  disabled = false,
  label = 'Allowed Dashboards',
  helperText = 'Grant access to one or multiple portals for cross-coverage.',
  compact = false,
}: AllowedDashboardsGridProps) {
  const selectedSet = new Set<DashboardPermission>(value);
  const allSelected = ALL_DASHBOARD_PERMISSIONS.every((k) => selectedSet.has(k));

  const togglePermission = (key: DashboardPermission) => {
    if (disabled) return;
    const next = new Set<DashboardPermission>(selectedSet);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    onChange(ALL_DASHBOARD_PERMISSIONS.filter((k) => next.has(k)));
  };

  const handleSelectAll = () => {
    if (disabled) return;
    onChange([...ALL_DASHBOARD_PERMISSIONS]);
  };

  const handleClearAll = () => {
    if (disabled) return;
    onChange([]);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#0F172A]">{label}</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums border ${
                value.length > 0
                  ? 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]'
                  : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
              }`}
            >
              {value.length}/{ALL_DASHBOARD_PERMISSIONS.length}
            </span>
          </div>
          {helperText && (
            <p className="text-[11px] text-[#64748B] mt-0.5">{helperText}</p>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={disabled || allSelected}
            onClick={handleSelectAll}
            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-[#F4F6F5] hover:bg-[#ECFDF5] text-[#0F172A] hover:text-[#059669] border border-[#E5E9E7] hover:border-[#D1FAE5] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Select All
          </button>
          <button
            type="button"
            disabled={disabled || value.length === 0}
            onClick={handleClearAll}
            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#FEE2E2] text-[#64748B] hover:text-[#B91C1C] border border-[#E5E9E7] hover:border-[#FECACA] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Clear All
          </button>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${
          error ? 'p-1.5 rounded-xl bg-[#FEE2E2]/35 border border-[#FECACA]' : ''
        }`}
        role="group"
        aria-label={label}
      >
        {DASHBOARD_PERMISSION_OPTIONS.map((option) => {
          const checked = selectedSet.has(option.key);
          return (
            <button
              key={option.key}
              type="button"
              role="checkbox"
              aria-checked={checked}
              disabled={disabled}
              onClick={() => togglePermission(option.key)}
              className={`group flex items-start gap-2.5 text-left rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 ${
                compact ? 'p-2.5' : 'p-3'
              } ${
                checked
                  ? 'bg-[#ECFDF5] border-[#059669] ring-1 ring-[#059669]/15'
                  : 'bg-white border-[#E5E9E7] hover:border-[#A7F3D0] hover:bg-[#F4F6F5]'
              }`}
            >
              <span
                className={`mt-0.5 w-4 h-4 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                  checked
                    ? 'bg-[#059669] border-[#059669] text-white'
                    : 'bg-white border-slate-300 group-hover:border-[#059669]'
                }`}
              >
                {checked && <Check className="w-3 h-3 stroke-[3]" />}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`transition-colors ${
                      checked ? 'text-[#059669]' : 'text-[#64748B] group-hover:text-[#0F172A]'
                    }`}
                  >
                    {renderDashboardIcon(option.icon, 'w-3.5 h-3.5 shrink-0')}
                  </span>
                  <span
                    className={`text-xs font-bold truncate ${
                      checked ? 'text-[#0F172A]' : 'text-[#0F172A]'
                    }`}
                  >
                    {option.label}
                  </span>
                </div>
                {!compact && (
                  <p className="text-[11px] text-[#64748B] leading-snug mt-0.5">
                    {option.description}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
