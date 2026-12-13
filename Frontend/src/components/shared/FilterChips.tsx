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
    <div className={`flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar ${className}`}>
      {options.map((opt) => {
        const isSelected = selectedId === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1.5 ${
              isSelected
                ? 'bg-[#164e38] text-white shadow-2xs font-semibold'
                : 'bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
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
