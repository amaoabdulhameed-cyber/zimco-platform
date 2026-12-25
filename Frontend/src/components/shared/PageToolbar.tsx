import React from 'react';
import { Search, Plus } from 'lucide-react';

export interface PageToolbarProps {
  title?: string;
  subtitle?: string;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  primaryAction?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
  };
  secondaryActions?: React.ReactNode;
  filters?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function PageToolbar({
  title,
  subtitle,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search...',
  primaryAction,
  secondaryActions,
  filters,
  children,
  className = '',
}: PageToolbarProps) {
  const hasHeader = Boolean(title || subtitle || primaryAction || secondaryActions);
  const hasSearch = searchQuery !== undefined && onSearchChange !== undefined;
  const hasFilterRow = Boolean(hasSearch || filters || children);

  if (!hasHeader && !hasFilterRow) return null;

  return (
    <div className={`space-y-3 font-body ${className}`}>
      {hasHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {(title || subtitle) ? (
            <div className="min-w-0">
              {title && (
                <h2 className="font-headline text-lg sm:text-xl font-bold text-[#0F172A] tracking-tight truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          ) : (
            <div />
          )}

          {(secondaryActions || primaryAction) && (
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              {secondaryActions}
              {primaryAction && (
                <button
                  type="button"
                  onClick={primaryAction.onClick}
                  className="h-10 px-4 bg-[#059669] hover:bg-[#047857] text-white rounded-lg text-xs font-semibold shadow-2xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
                >
                  {primaryAction.icon || <Plus className="w-4 h-4 shrink-0" />}
                  <span>{primaryAction.label}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {hasFilterRow && (
        <div className="bg-white rounded-xl border border-[#E5E9E7] p-2.5 sm:px-3.5 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {hasSearch ? (
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-10 pl-9 pr-3 bg-[#F4F6F5] border border-[#E5E9E7] rounded-lg text-xs sm:text-sm font-medium text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] focus:bg-white transition-colors"
              />
            </div>
          ) : (
            <div className="hidden lg:block" />
          )}

          {(filters || children) && (
            <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar min-h-10 lg:ml-auto">
              {filters}
              {children}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
