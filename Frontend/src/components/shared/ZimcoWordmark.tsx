import React from 'react';

export interface ZimcoWordmarkProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Refined typographic wordmark for ZIMCO Cooperative Society.
 * - `light`: Deep Forest Obsidian (#062C22) text with Emerald Green (#059669) accent dot.
 * - `dark`: Crisp White (#FFFFFF) text with bright Emerald (#10B981) accent dot.
 */
export function ZimcoWordmark({
  variant = 'light',
  size = 'md',
  className = '',
}: ZimcoWordmarkProps) {
  const sizeClasses =
    size === 'sm'
      ? { text: 'text-base', mark: 'w-1.5 h-1.5', gap: 'gap-1' }
      : size === 'lg'
      ? { text: 'text-2xl sm:text-[26px]', mark: 'w-2 h-2', gap: 'gap-1.5' }
      : { text: 'text-lg sm:text-xl', mark: 'w-1.5 h-1.5', gap: 'gap-1' };

  const textColor = variant === 'dark' ? 'text-white' : 'text-[#062C22]';
  const dotColor = variant === 'dark' ? 'bg-[#10B981]' : 'bg-[#059669]';

  return (
    <span
      className={`zimco-wordmark inline-flex items-baseline whitespace-nowrap shrink-0 font-headline font-extrabold tracking-tight leading-none select-none ${sizeClasses.text} ${textColor} ${sizeClasses.gap} ${className}`}
    >
      <span>ZIMCO</span>
      <span
        aria-hidden="true"
        className={`zimco-wordmark-dot inline-block rounded-full ${dotColor} ${sizeClasses.mark} shrink-0`}
      />
    </span>
  );
}

export default ZimcoWordmark;
