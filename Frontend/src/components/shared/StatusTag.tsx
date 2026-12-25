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

  let colorClasses = 'bg-[#EEF2F0] text-[#475569] border-[#E5E9E7]';

  if (['active', 'approved', 'disbursed', 'valid', 'complete', 'completed', 'ready', 'settled', 'verified', 'posted', 'plenty', 'fulfilled'].includes(norm)) {
    colorClasses = 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]';
  } else if (['inactive', 'suspended', 'rejected', 'error', 'out', 'failed'].includes(norm)) {
    colorClasses = 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]';
  } else if (['pending', 'under_review', 'under review', 'review', 'running low', 'low', 'warning', 'caution', 'threshold', 'provisioned', 'ready for pickup'].includes(norm)) {
    colorClasses = 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]';
  }

  const sizeClasses = size === 'sm'
    ? 'px-2.5 py-0.5 text-[11px] font-semibold'
    : 'px-3 py-1 text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border tracking-wide whitespace-nowrap ${sizeClasses} ${colorClasses} ${className}`}
    >
      {text}
    </span>
  );
}
