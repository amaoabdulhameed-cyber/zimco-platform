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
    <div className={`bg-white border border-slate-200/90 rounded-xl p-10 text-center space-y-3 font-sans shadow-2xs ${className}`}>
      {icon && (
        <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200/80 flex items-center justify-center mx-auto text-slate-400">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {description && (
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">{description}</p>
        )}
      </div>
      {action && (
        <div className="pt-2">
          <button
            type="button"
            onClick={action.onClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#164e38] hover:bg-[#113e2d] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-2xs"
          >
            {action.icon}
            <span>{action.label}</span>
          </button>
        </div>
      )}
    </div>
  );
}
