import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, X, User } from 'lucide-react';

export interface MemberSearchItem {
  id: string;
  name?: string;
  fullName?: string;
  department?: string;
  status?: string;
  role?: string;
  docId?: string;
  [key: string]: any;
}

interface MemberSearchProps {
  members: MemberSearchItem[];
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
  onClear?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}

/**
 * Normalizes a string for forgiving search:
 * strips commas, periods, hyphens, and extra whitespace, and lowercases.
 */
function cleanTokens(str: string): string[] {
  return (str || '')
    .toLowerCase()
    .replace(/[,.\-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function cleanCompact(str: string): string {
  return (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export default function MemberSearch({
  members,
  selectedMemberId,
  onSelectMember,
  onClear,
  placeholder = 'Search for a member by name or ZIM ID',
  autoFocus = false,
}: MemberSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync query when selectedMemberId changes externally
  useEffect(() => {
    if (selectedMemberId) {
      const selected = members.find(m => m.id === selectedMemberId || m.docId === selectedMemberId);
      if (selected) {
        const displayName = selected.fullName || selected.name || selected.id;
        setQuery(`${displayName} (${selected.id})`);
      }
    } else {
      setQuery('');
    }
  }, [selectedMemberId, members]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter members: match any part of name in either order, or ZIM ID, or department
  const filteredSuggestions = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];

    // If query matches current selection exactly, do not show suggestions
    if (selectedMemberId) {
      const selected = members.find(m => m.id === selectedMemberId || m.docId === selectedMemberId);
      const exactMatch = selected && `${selected.fullName || selected.name} (${selected.id})` === trimmed;
      if (exactMatch && !isOpen) return [];
    }

    const qTokens = cleanTokens(trimmed);
    const qCompact = cleanCompact(trimmed);

    const matches: MemberSearchItem[] = [];

    for (const member of members) {
      // Strictly members only, never staff
      if (member.role && member.role !== 'member') continue;
      if (member.isStaff) continue;

      const mName = member.fullName || member.name || '';
      const mId = member.id || member.memberId || '';
      const mDept = member.department || '';

      const mIdCompact = cleanCompact(mId);
      const mNameTokens = cleanTokens(mName);
      const mDeptTokens = cleanTokens(mDept);

      // Check ID match
      if (mIdCompact.includes(qCompact) || cleanTokens(mId).some(t => t.includes(qCompact))) {
        matches.push(member);
        continue;
      }

      // Check name tokens match in either order:
      // Every query token must match part of at least one member name token (or department token)
      const allTokensMatch = qTokens.length > 0 && qTokens.every(qTok =>
        mNameTokens.some(nTok => nTok.includes(qTok)) ||
        mDeptTokens.some(dTok => dTok.includes(qTok)) ||
        cleanCompact(mName).includes(qTok)
      );

      if (allTokensMatch) {
        matches.push(member);
      }
    }

    // Up to 8 suggestions
    return matches.slice(0, 8);
  }, [members, query, selectedMemberId, isOpen]);

  const handleSelect = (member: MemberSearchItem) => {
    // Crucial: Identifies the member BY THEIR ID, never by the typed text
    onSelectMember(member.id);
    const displayName = member.fullName || member.name || member.id;
    setQuery(`${displayName} (${member.id})`);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    setQuery('');
    setIsOpen(false);
    setActiveIndex(-1);
    if (onClear) {
      onClear();
    } else {
      onSelectMember('');
    }
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredSuggestions.length > 0) {
        setActiveIndex(prev => (prev + 1) % filteredSuggestions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredSuggestions.length > 0) {
        setActiveIndex(prev => (prev - 1 + filteredSuggestions.length) % filteredSuggestions.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < filteredSuggestions.length) {
        handleSelect(filteredSuggestions[activeIndex]);
      } else if (filteredSuggestions.length === 1) {
        handleSelect(filteredSuggestions[0]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const showDropdown = isOpen && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      {/* Search Input Box: Compact 44px tall */}
      <div className="relative flex items-center">
        <div className="absolute left-3.5 pointer-events-none text-slate-400">
          <Search size={18} className="stroke-[2]" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            if (query.trim().length > 0) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          className="w-full min-h-[44px] h-11 pl-10 pr-10 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium rounded-xl border border-slate-200 shadow-xs outline-none transition-all focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
          aria-label={placeholder}
          aria-autocomplete="list"
          aria-expanded={showDropdown}
        />

        {query.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3.5 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Clear search"
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Autocomplete Dropdown */}
      {showDropdown && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50 animate-in fade-in-50 slide-in-from-top-1 duration-150">
          {filteredSuggestions.length > 0 ? (
            <ul className="divide-y divide-slate-100 py-1.5 max-h-80 overflow-y-auto custom-scrollbar" role="listbox">
              {filteredSuggestions.map((member, idx) => {
                const isActive = idx === activeIndex;
                const displayName = member.fullName || member.name || member.id;
                const memberStatus = (member.status || 'active').toLowerCase();

                return (
                  <li
                    key={member.id}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(member)}
                    className={`px-4 py-3 cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                      isActive ? 'bg-emerald-50/80 text-emerald-950' : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        <User size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {displayName}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-xs font-bold text-emerald-700 border border-slate-200/80">
                            {member.id}
                          </span>
                        </div>
                        {member.department && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {member.department}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        memberStatus === 'inactive'
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-100/80 text-emerald-800'
                      }`}>
                        {memberStatus === 'inactive' ? 'Inactive' : 'Active'}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-5 py-6 text-center text-sm font-semibold text-slate-500">
              No member found
            </div>
          )}
        </div>
      )}
    </div>
  );
}
