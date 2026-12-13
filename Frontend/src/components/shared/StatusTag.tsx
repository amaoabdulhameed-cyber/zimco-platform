import React from 'react';

export interface StatusTagProps {
  status: string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function StatusTag({
  status,
  label,
  size = 'sm',
  className = ''
}: StatusTagProps) {
  const norm = (status || '').toLowerCase().trim();
  const text = label || status || 'Unknown';

  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';

  if (['active', 'approved', 'disbursed', 'valid', 'complete', 'ready', 'settled', 'verified', 'plenty'].includes(norm)) {
    colorClasses = 'bg-[#dcfce7] text-[#15803d] border-[#bbf7d0]';
  } else if (['inactive', 'suspended', 'rejected', 'error', 'out of stock', 'out'].includes(norm)) {
    colorClasses = 'bg-[#ffe4e6] text-[#be123c] border-[#fecdd3]';
  } else if (['running low', 'low', 'warning', 'caution', 'threshold'].includes(norm)) {
    colorClasses = 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]';
  } else if (['pending', 'under_review', 'under review', 'review', 'provisioned'].includes(norm)) {
    colorClasses = 'bg-[#e0f2fe] text-[#0369a1] border-[#bae6fd]';
  }

  const sizeClasses = size === 'sm' 
    ? 'px-2.5 py-0.5 text-[11px] font-semibold' 
    : 'px-3 py-1 text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border tracking-wide whitespace-nowrap ${sizeClasses} ${colorClasses} ${className}`}
    >
      {text}
    </span>
  );
}
