import React, { useState, useRef, useEffect, useMemo, useId } from 'react';
import { ChevronDown, Search, X, Check, Plus } from 'lucide-react';

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
}

export interface SearchableSelectProps {
  label?: string;
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  allowCustomValue?: boolean;
  emptyMessage?: string;
  className?: string;
  id?: string;
  name?: string;
  helperText?: string;
  clearable?: boolean;
}

function getBadgeClasses(badge: string): string {
  const normalized = badge.toLowerCase();
  if (normalized.includes('suspended') || normalized.includes('rejected') || normalized.includes('overdue')) {
    return 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]';
  }
  if (normalized.includes('pending') || normalized.includes('warning')) {
    return 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]';
  }
  if (normalized.includes('active') || normalized.includes('verified') || normalized.includes('approved')) {
    return 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]';
  }
  return 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]';
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select or type to search...',
  disabled = false,
  required = false,
  error,
  allowCustomValue = false,
  emptyMessage = 'No matching options found',
  className = '',
  id,
  name,
  helperText,
  clearable = true,
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const listboxId = `${inputId}-listbox`;

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hasTyped, setHasTyped] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = (hasTyped ? query : '').trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const l = (opt.label || '').toLowerCase();
      const v = (opt.value || '').toLowerCase();
      const s = (opt.sublabel || '').toLowerCase();
      const b = (opt.badge || '').toLowerCase();
      return l.includes(q) || v.includes(q) || s.includes(q) || b.includes(q);
    });
  }, [options, query, hasTyped]);

  const trimmedQuery = query.trim();
  const exactMatchExists = useMemo(() => {
    if (!trimmedQuery) return true;
    const lower = trimmedQuery.toLowerCase();
    return options.some(
      (opt) => opt.value.toLowerCase() === lower || opt.label.toLowerCase() === lower
    );
  }, [options, trimmedQuery]);

  const showCustomCreateOption = allowCustomValue && hasTyped && trimmedQuery.length > 0 && !exactMatchExists;

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (isOpen) {
          if (allowCustomValue && hasTyped && trimmedQuery) {
            onChange(trimmedQuery);
          }
          setIsOpen(false);
          setHasTyped(false);
          setQuery('');
          setHighlightedIndex(-1);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, allowCustomValue, hasTyped, trimmedQuery, onChange]);

  // Keep highlighted item scrolled into view
  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-option-index="${highlightedIndex}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  const totalItems = filteredOptions.length + (showCustomCreateOption ? 1 : 0);

  const openDropdown = () => {
    if (disabled) return;
    if (!isOpen) {
      setIsOpen(true);
      setHasTyped(false);
      setQuery('');
      const currentIdx = options.findIndex((o) => o.value === value);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : options.length > 0 ? 0 : -1);
    }
  };

  const closeDropdown = () => {
    setIsOpen(false);
    setHasTyped(false);
    setQuery('');
    setHighlightedIndex(-1);
  };

  const selectValue = (nextVal: string) => {
    onChange(nextVal);
    closeDropdown();
    inputRef.current?.blur();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (disabled) return;
    onChange('');
    setQuery('');
    setHasTyped(false);
    setHighlightedIndex(options.length > 0 ? 0 : -1);
    inputRef.current?.focus();
    setIsOpen(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setHasTyped(true);
    if (!isOpen) setIsOpen(true);
    setHighlightedIndex(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        openDropdown();
        return;
      }
      if (totalItems > 0) {
        setHighlightedIndex((prev) => (prev + 1) % totalItems);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openDropdown();
        return;
      }
      if (totalItems > 0) {
        setHighlightedIndex((prev) => (prev - 1 + totalItems) % totalItems);
      }
      return;
    }

    if (e.key === 'Enter') {
      if (!isOpen) {
        openDropdown();
        e.preventDefault();
        return;
      }
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
        selectValue(filteredOptions[highlightedIndex].value);
      } else if (showCustomCreateOption) {
        selectValue(trimmedQuery);
      } else if (filteredOptions.length === 1) {
        selectValue(filteredOptions[0].value);
      } else if (allowCustomValue && hasTyped && trimmedQuery) {
        selectValue(trimmedQuery);
      }
      return;
    }

    if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        closeDropdown();
      }
      return;
    }

    if (e.key === 'Tab' && isOpen) {
      if (allowCustomValue && hasTyped && trimmedQuery) {
        onChange(trimmedQuery);
      }
      closeDropdown();
    }
  };

  const displayValue = isOpen && hasTyped
    ? query
    : selectedOption
      ? selectedOption.label
      : value || '';

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-[#0F172A] mb-1.5"
        >
          {label}
          {required && <span className="text-[#B91C1C] ml-0.5">*</span>}
        </label>
      )}

      <div className="relative">
        <Search
          size={14}
          className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 transition-colors ${
            isOpen ? 'text-[#059669]' : 'text-[#94A3B8]'
          }`}
        />

        <input
          ref={inputRef}
          id={inputId}
          name={name}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-activedescendant={
            isOpen && highlightedIndex >= 0 ? `${listboxId}-opt-${highlightedIndex}` : undefined
          }
          aria-invalid={Boolean(error)}
          disabled={disabled}
          required={required && !value}
          value={displayValue}
          placeholder={selectedOption && isOpen && !hasTyped ? selectedOption.label : placeholder}
          onFocus={openDropdown}
          onClick={openDropdown}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          className={`w-full h-10 pl-9 ${
            clearable && value && !disabled ? 'pr-14' : 'pr-9'
          } bg-white border rounded-lg text-sm text-[#0F172A] placeholder:text-[#94A3B8] tabular-nums transition-all outline-none ${
            error
              ? 'border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/15'
              : isOpen
                ? 'border-[#059669] ring-2 ring-[#059669]/15'
                : 'border-[#E5E9E7] hover:border-[#CBD5E1] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15'
          } ${disabled ? 'bg-[#F4F6F5] text-[#94A3B8] cursor-not-allowed' : 'cursor-text'}`}
        />

        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {clearable && value && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              onClick={handleClear}
              aria-label="Clear selection"
              title="Clear selection"
              className="p-1 rounded-md text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F4F6F5] transition-colors cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              if (disabled) return;
              if (isOpen) {
                closeDropdown();
              } else {
                inputRef.current?.focus();
                openDropdown();
              }
            }}
            aria-label={isOpen ? 'Close options' : 'Open options'}
            className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown
              size={15}
              className={`transition-transform duration-150 ${isOpen ? 'rotate-180 text-[#059669]' : ''}`}
            />
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-1 text-xs font-medium text-[#B91C1C]">{error}</p>
      )}
      {!error && helperText && (
        <p className="mt-1 text-xs text-[#64748B]">{helperText}</p>
      )}

      {isOpen && !disabled && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 bg-white border border-[#E5E9E7] rounded-lg shadow-lg max-h-60 overflow-y-auto py-1 divide-y divide-[#F4F6F5]"
        >
          {filteredOptions.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={`${opt.value}-${idx}`}
                id={`${listboxId}-opt-${idx}`}
                data-option-index={idx}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectValue(opt.value);
                }}
                className={`px-3 py-2 cursor-pointer flex items-center justify-between gap-2.5 text-sm transition-colors ${
                  isHighlighted
                    ? 'bg-[#ECFDF5] text-[#0F172A]'
                    : isSelected
                      ? 'bg-[#F4F6F5] text-[#0F172A]'
                      : 'text-[#0F172A] hover:bg-[#F8FAF9]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`truncate ${isSelected ? 'font-semibold text-[#059669]' : 'font-medium text-[#0F172A]'}`}>
                      {opt.label}
                    </span>
                    {isSelected && <Check size={14} className="text-[#059669] shrink-0" />}
                  </div>
                  {opt.sublabel && (
                    <span className="block text-[11px] text-[#64748B] font-mono tabular-nums truncate mt-0.5">
                      {opt.sublabel}
                    </span>
                  )}
                </div>

                {opt.badge && (
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap tabular-nums ${getBadgeClasses(
                      opt.badge
                    )}`}
                  >
                    {opt.badge}
                  </span>
                )}
              </li>
            );
          })}

          {showCustomCreateOption && (
            <li
              id={`${listboxId}-opt-${filteredOptions.length}`}
              data-option-index={filteredOptions.length}
              role="option"
              aria-selected={false}
              onMouseEnter={() => setHighlightedIndex(filteredOptions.length)}
              onMouseDown={(e) => {
                e.preventDefault();
                selectValue(trimmedQuery);
              }}
              className={`px-3 py-2 cursor-pointer flex items-center gap-2 text-sm font-medium transition-colors ${
                highlightedIndex === filteredOptions.length
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'text-[#059669] hover:bg-[#F8FAF9]'
              }`}
            >
              <Plus size={14} className="shrink-0" />
              <span className="truncate">Use &ldquo;{trimmedQuery}&rdquo;</span>
            </li>
          )}

          {filteredOptions.length === 0 && !showCustomCreateOption && (
            <li className="px-3 py-4 text-center text-xs text-[#64748B]">
              {emptyMessage}
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

export default SearchableSelect;
