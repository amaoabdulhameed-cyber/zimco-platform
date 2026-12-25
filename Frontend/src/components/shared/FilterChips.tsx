import React from 'react';

export interface FilterOption {
  id: string;
  label: string;
  count?: number | string;
}

export interface FilterChipsProps {
  options: FilterOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function FilterChips({
  options,
  selectedId,
  onSelect,
  className = ''
}: FilterChipsProps) {
  if (!options || options.length === 0) return null;

  return (
    <div className={`flex items-center gap-1.5 overflow-x-auto custom-scrollbar ${className}`}>
      {options.map((opt) => {
        const isSelected = selectedId === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`h-10 px-3.5 rounded-lg text-xs transition-colors duration-150 cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 ${
              isSelected
                ? 'bg-[#059669] text-white font-semibold shadow-2xs'
                : 'bg-white border border-[#E5E9E7] text-[#475569] hover:text-[#0F172A] hover:bg-[#F4F6F5] font-medium'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono font-bold tabular-nums leading-none ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EEF2F0] text-[#64748B]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
