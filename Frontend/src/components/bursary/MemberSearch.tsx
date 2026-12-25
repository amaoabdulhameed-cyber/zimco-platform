import React, { useMemo } from 'react';
import { SearchableSelect } from '../shared/SearchableSelect';
import { buildMemberOptions } from '../../lib/selectOptions';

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

export default function MemberSearch({
  members,
  selectedMemberId,
  onSelectMember,
  onClear,
  placeholder = 'Search for a member by name or ZIM ID',
}: MemberSearchProps) {
  const memberOptions = useMemo(() => {
    const strictlyMembers = members.filter((m) => {
      if (m.role && m.role !== 'member') return false;
      if (m.isStaff) return false;
      return true;
    });
    return buildMemberOptions(strictlyMembers, 'id');
  }, [members]);

  const handleChange = (nextId: string) => {
    if (!nextId) {
      if (onClear) {
        onClear();
      } else {
        onSelectMember('');
      }
      return;
    }
    onSelectMember(nextId);
  };

  return (
    <div className="w-full max-w-xl">
      <SearchableSelect
        options={memberOptions}
        value={selectedMemberId || ''}
        onChange={handleChange}
        placeholder={placeholder}
        emptyMessage="No matching member found"
        clearable
      />
    </div>
  );
}
