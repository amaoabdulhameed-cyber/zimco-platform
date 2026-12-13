import React, { useState, useMemo } from 'react';
import { Search, Users, Filter } from 'lucide-react';

interface MemberRecord {
  id: string;
  name?: string;
  fullName?: string;
  email?: string;
  staffId?: string;
  status?: string;
  role?: string;
  isStaff?: boolean;
  department?: string;
  totalSavings?: number;
  [key: string]: any;
}

interface DeductionRecord {
  id: string;
  name: string;
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
  commodityPurchase: number;
  loanReimbursement: number;
  totalDeduction?: number;
  total?: number;
  [key: string]: any;
}

interface BursaryMemberRosterProps {
  importedRecords: DeductionRecord[];
  registeredMembers: MemberRecord[];
  showToast?: (message: string, type: 'success' | 'warning' | 'error') => void;
}

export default function BursaryMemberRoster({
  importedRecords,
  registeredMembers,
}: BursaryMemberRosterProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Helper to extract numeric part from member ID for clean numerical sorting starting from 1
  const parseZimcoSequence = (idStr: string): number => {
    if (!idStr) return 999999;
    const matches = String(idStr).match(/\d+/g);
    if (matches && matches.length > 0) {
      const num = parseInt(matches[matches.length - 1], 10);
      if (!isNaN(num) && num > 0) return num;
    }
    return 999999;
  };

  // Combine registered members with any sheet records that might not be in the register yet,
  // strictly excluding any staff accounts.
  const roster = useMemo(() => {
    const memberMap = new Map<string, {
      id: string;
      name: string;
      staffId: string;
      email: string;
      status: string;
      department?: string;
      monthlyDeduction?: number;
      sequenceNum: number;
    }>();

    // Add registered members first (strictly filtering out staff/non-member records)
    registeredMembers.forEach((m, idx) => {
      const rawId = String(m.memberId || m.id || m.staffId || '').trim();
      const canonicalId = rawId.startsWith('ZIM-') 
        ? rawId 
        : (rawId ? `ZIM-${rawId.replace(/^ZIM-?/i, '')}` : `ZIM-2026-${String(idx + 1).padStart(3, '0')}`);
      
      const staffId = String(m.staffId || canonicalId).trim();
      
      // Strict Staff Exclusion
      if (
        m.isStaff ||
        (m.role && m.role !== 'member') ||
        rawId.startsWith('STF-') ||
        staffId.startsWith('STF-') ||
        m.isAlias
      ) {
        return;
      }

      const name = m.fullName || m.name || 'Unknown Member';
      const cleanIdForEmail = canonicalId.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const email = m.email || `member_${cleanIdForEmail}@zimco.org`;
      const status = m.status || 'Active';
      const department = m.department || '';
      const seq = parseZimcoSequence(staffId || canonicalId);
      
      // Check if this member has a deduction in importedRecords
      const matchedRecord = importedRecords.find(
        (r) => (r.id && r.id.toLowerCase() === canonicalId.toLowerCase()) || 
               (r.id && r.id.toLowerCase() === rawId.toLowerCase()) ||
               (r.name && r.name.toLowerCase() === name.toLowerCase()) ||
               (staffId && r.id && r.id.toLowerCase() === staffId.toLowerCase())
      );

      memberMap.set(canonicalId, {
        id: canonicalId,
        name,
        staffId,
        email,
        status,
        department,
        monthlyDeduction: matchedRecord ? (matchedRecord.totalDeduction ?? matchedRecord.total) : undefined,
        sequenceNum: seq,
      });
    });

    // Also add importedRecords if not already in map (and not staff ID)
    importedRecords.forEach((r, rIdx) => {
      const rawId = String(r.id || '').trim();
      if (rawId.startsWith('STF-')) return;

      const canonicalId = rawId.startsWith('ZIM-')
        ? rawId
        : (rawId ? `ZIM-${rawId.replace(/^ZIM-?/i, '')}` : `ZIM-2026-${String(memberMap.size + rIdx + 1).padStart(3, '0')}`);

      if (!memberMap.has(canonicalId)) {
        const seq = parseZimcoSequence(canonicalId);
        const cleanIdForEmail = canonicalId.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        memberMap.set(canonicalId, {
          id: canonicalId,
          name: r.name || `Member ${canonicalId}`,
          staffId: canonicalId,
          email: `member_${cleanIdForEmail}@zimco.org`,
          status: 'Active',
          department: '',
          monthlyDeduction: r.totalDeduction ?? r.total,
          sequenceNum: seq,
        });
      }
    });

    // Sort array by ZIMCO ID sequence number ascending so it starts from 1 (e.g. 1, 2, 3...)
    const list = Array.from(memberMap.values());
    list.sort((a, b) => {
      if (a.sequenceNum !== b.sequenceNum) {
        return a.sequenceNum - b.sequenceNum;
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [registeredMembers, importedRecords]);

  // Filter roster
  const filteredRoster = useMemo(() => {
    return roster.filter((m) => {
      const matchesSearch = 
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.staffId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.department && m.department.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus = 
        statusFilter === 'all' || 
        m.status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [roster, searchTerm, statusFilter]);

  const activeCount = roster.filter((m) => m.status.toLowerCase() === 'active').length;
  const suspendedCount = roster.filter((m) => m.status.toLowerCase() === 'suspended').length;
  const inSheetCount = roster.filter((m) => m.monthlyDeduction !== undefined).length;

  return (
    <div className="space-y-6">
      {/* Top Banner with Quick Stats & Admin Link */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
            <Users size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800 font-headline">Member Management</h3>
            <p className="text-xs text-slate-500 mt-0.5 max-w-xl leading-relaxed">
              Verify cooperative members, ZIM IDs, and payroll monthly deductions.
            </p>
          </div>
        </div>
      </div>

      {/* Metrics Strip matching Staff Management */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Members</span>
          <p className="font-headline text-2xl font-black text-slate-800 font-mono">{roster.length}</p>
          <p className="text-[11px] text-slate-400 mt-1">Verified cooperative contributors</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block mb-1">Active Accounts</span>
          <p className="font-headline text-2xl font-black text-emerald-800 font-mono">{activeCount}</p>
          <p className="text-[11px] text-slate-400 mt-1">In good standing with society</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block mb-1">In Current Payroll Sheet</span>
          <p className="font-headline text-2xl font-black text-blue-800 font-mono">{inSheetCount}</p>
          <p className="text-[11px] text-slate-400 mt-1">Active in imported deduction month</p>
        </div>
      </div>

      {/* Search & Status Filter Bar matching Staff Management */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              statusFilter === 'all' ? 'bg-primary text-on-primary shadow-xs' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            All Members ({roster.length})
          </button>
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              statusFilter === 'active' ? 'bg-primary text-on-primary shadow-xs' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Active ({activeCount})
          </button>
          {suspendedCount > 0 && (
            <button
              onClick={() => setStatusFilter('suspended')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                statusFilter === 'suspended' ? 'bg-rose-50 text-rose-800 border border-rose-200 shadow-xs' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Suspended ({suspendedCount})
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by member name, ZIM ID, email..."
            className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-primary w-full md:w-72"
          />
        </div>
      </div>

      {/* Member Management Table matching Staff Management styling */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-4">Member ID</th>
                <th className="py-3.5 px-4">Cooperator Name & Corporate Email</th>
                <th className="py-3.5 px-4">Department / Unit</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Current Sheet Deduction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <p className="font-semibold">No cooperative members match the search criteria.</p>
                  </td>
                </tr>
              ) : (
                filteredRoster.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                      {member.staffId || member.id}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-800 block">{member.name}</span>
                      {member.email ? (
                        <span className="text-[10px] text-slate-400 font-mono">{member.email}</span>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">No email linked</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {member.department || 'General Member'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {member.status?.toLowerCase() === 'suspended' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                          Suspended
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Active
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {member.monthlyDeduction !== undefined ? (
                        <span className="font-mono font-bold text-slate-800 text-xs">
                          ₦{member.monthlyDeduction.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">
                          Not in month sheet
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
