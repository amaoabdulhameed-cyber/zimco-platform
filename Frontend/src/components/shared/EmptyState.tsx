import React from 'react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = ''
}: EmptyStateProps) {
  return (
    <div className={`bg-white border border-[#E5E9E7] rounded-xl p-10 text-center space-y-3 font-body shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}>
      {icon && (
        <div className="w-12 h-12 rounded-xl bg-[#F4F6F5] border border-[#E5E9E7] flex items-center justify-center mx-auto text-[#64748B]">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
        {description && (
          <p className="text-xs text-[#64748B] max-w-sm mx-auto leading-relaxed">{description}</p>
        )}
      </div>
      {action && (
        <div className="pt-2">
          <button
            type="button"
            onClick={action.onClick}
            className="h-10 inline-flex items-center gap-1.5 px-4 bg-[#059669] hover:bg-[#047857] text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        </div>
      )}
    </div>
  );
}
