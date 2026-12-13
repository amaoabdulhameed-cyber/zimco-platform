import React from 'react';
import { Search, Plus } from 'lucide-react';

export interface PageToolbarProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  primaryAction?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
  };
  secondaryActions?: React.ReactNode;
  children?: React.ReactNode;
}

export function PageToolbar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search...',
  primaryAction,
  secondaryActions,
  children
}: PageToolbarProps) {
  const hasSearch = searchQuery !== undefined && onSearchChange !== undefined;
  const hasAction = Boolean(primaryAction || secondaryActions || children);

  if (!hasSearch && !hasAction) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs font-sans">
      {/* Search Input on Left */}
      {hasSearch ? (
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 bg-slate-50/50 border border-slate-200/90 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#164e38] focus:bg-white transition-colors"
          />
        </div>
      ) : (
        <div />
      )}

      {/* Action Buttons / Custom Controls on Right */}
      <div className="flex items-center gap-2.5 ml-auto">
        {secondaryActions}
        {children}
        {primaryAction && (
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="bg-[#164e38] hover:bg-[#113e2d] text-white px-4 py-2 rounded-lg text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {primaryAction.icon || <Plus className="w-3.5 h-3.5" />}
            <span>{primaryAction.label}</span>
          </button>
        )}
      </div>
    </div>
  );
}
