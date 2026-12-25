import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Search, 
  MoreVertical, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Building, 
  Wallet, 
  Coins, 
  TrendingUp, 
  CreditCard, 
  Moon, 
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  User,
  ArrowUpRight,
  Database
} from 'lucide-react';
import { MemberSearchItem } from './MemberSearch';

interface BursaryMemberRecordsViewProps {
  members: MemberSearchItem[];
  isLoading?: boolean;
  showToast?: (msg: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

export type AccountCategory = 
  | 'ordinarySavings' 
  | 'specialSavings' 
  | 'investment' 
  | 'muslimCommunity' 
  | 'loanReimbursement';

export const ACCOUNT_CATEGORY_LABELS: Record<AccountCategory, { label: string; icon: any; color: string; desc: string }> = {
  ordinarySavings: { 
    label: 'Ordinary Savings', 
    icon: Coins, 
    color: 'text-[#059669] bg-[#ECFDF5] border-[#D1FAE5]',
    desc: 'Primary monthly cooperative savings contribution'
  },
  specialSavings: { 
    label: 'Special Savings', 
    icon: Wallet, 
    color: 'text-green-800 bg-green-50 border-green-200',
    desc: 'Voluntary liquid savings facility'
  },
  investment: { 
    label: 'Investment Account', 
    icon: TrendingUp, 
    color: 'text-[#059669] bg-[#ECFDF5] border-[#D1FAE5]',
    desc: 'Share equity & dividend investment yield'
  },
  muslimCommunity: { 
    label: 'Muslim Community', 
    icon: Moon, 
    color: 'text-purple-800 bg-purple-50 border-purple-200',
    desc: 'Community non-interest welfare fund'
  },
  loanReimbursement: { 
    label: 'Loan Reimbursement', 
    icon: CreditCard, 
    color: 'text-amber-900 bg-amber-100/80 border-amber-300',
    desc: 'Credit facility repayment & outstanding debt ledger'
  },
};

const formatCurrency = (val?: number) => {
  return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function BursaryMemberRecordsView({
  members,
  isLoading = false,
  showToast,
}: BursaryMemberRecordsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 50;

  // Rescaling Side Panel state
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedAccountCategory, setSelectedAccountCategory] = useState<AccountCategory>('ordinarySavings');

  // Three-dot action menu state
  const [openMenuMemberId, setOpenMenuMemberId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close three-dot menu on outside click & Escape key to dismiss side panel/menu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenuMemberId(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenMenuMemberId(null);
        setIsSidePanelOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Filter members strictly
  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter(m => {
      if (m.role && m.role !== 'member') return false;
      if (m.isStaff) return false;

      if (!q) return true;
      const name = (m.fullName || m.name || '').toLowerCase();
      const id = (m.id || m.memberId || '').toLowerCase();
      const dept = (m.department || '').toLowerCase();

      return name.includes(q) || id.includes(q) || dept.includes(q);
    });
  }, [members, searchQuery]);

  // Reset to page 1 when query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredMembers.length / rowsPerPage) || 1;
  const paginatedMembers = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredMembers.slice(start, start + rowsPerPage);
  }, [filteredMembers, currentPage, rowsPerPage]);

  // Selected member object
  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return members.find(m => m.id === selectedMemberId || m.docId === selectedMemberId) || null;
  }, [members, selectedMemberId]);

  // Compute total portfolio net worth for a member
  const getMemberPortfolioTotal = (m: MemberSearchItem) => {
    const ord = Number(m.ordinarySavings || 0);
    const spec = Number(m.specialSavings || 0);
    const inv = Number(m.investment || m.investmentAmount || 0);
    const mus = Number(m.muslimCommunity || m.muslimCommunitySavings || 0);
    const loans = Number(m.outstandingLoans || m.loanBalance || 0);
    return Math.max(0, ord + spec + inv + mus - loans);
  };

  // Open side panel with specific account
  const handleOpenAccountDetails = (memberId: string, category: AccountCategory) => {
    setSelectedMemberId(memberId);
    setSelectedAccountCategory(category);
    setIsSidePanelOpen(true);
    setOpenMenuMemberId(null);
  };

  // Handle Close side panel
  const handleClosePanel = () => {
    setIsSidePanelOpen(false);
    setSelectedMemberId(null);
  };

  // Monthly records for selected member
  const memberMonthlyRecords = useMemo(() => {
    if (!selectedMember) return [];
    return Array.isArray(selectedMember.monthlySavingsRecords) ? selectedMember.monthlySavingsRecords : [];
  }, [selectedMember]);

  // Selected account breakdown values
  const accountDetail = useMemo(() => {
    if (!selectedMember) return { amount: 0, records: [] };

    let amount = 0;
    const records: { month: string; amount: number; date?: string }[] = [];

    switch (selectedAccountCategory) {
      case 'ordinarySavings':
        amount = Number(selectedMember.ordinarySavings || 0);
        memberMonthlyRecords.forEach((r: any) => {
          if (r.ordinarySavings) {
            records.push({ month: r.monthName || r.month || 'Cycle', amount: Number(r.ordinarySavings), date: r.date });
          }
        });
        break;
      case 'specialSavings':
        amount = Number(selectedMember.specialSavings || 0);
        memberMonthlyRecords.forEach((r: any) => {
          if (r.specialSavings) {
            records.push({ month: r.monthName || r.month || 'Cycle', amount: Number(r.specialSavings), date: r.date });
          }
        });
        break;
      case 'investment':
        amount = Number(selectedMember.investment || selectedMember.investmentAmount || 0);
        memberMonthlyRecords.forEach((r: any) => {
          if (r.investment) {
            records.push({ month: r.monthName || r.month || 'Cycle', amount: Number(r.investment), date: r.date });
          }
        });
        break;
      case 'muslimCommunity':
        amount = Number(selectedMember.muslimCommunity || selectedMember.muslimCommunitySavings || 0);
        memberMonthlyRecords.forEach((r: any) => {
          if (r.muslimCommunity) {
            records.push({ month: r.monthName || r.month || 'Cycle', amount: Number(r.muslimCommunity), date: r.date });
          }
        });
        break;
      case 'loanReimbursement':
        amount = Number(selectedMember.outstandingLoans || selectedMember.loanBalance || 0);
        memberMonthlyRecords.forEach((r: any) => {
          if (r.loanReimbursement) {
            records.push({ month: r.monthName || r.month || 'Cycle', amount: Number(r.loanReimbursement), date: r.date });
          }
        });
        break;
    }

    return { amount, records };
  }, [selectedMember, selectedAccountCategory, memberMonthlyRecords]);

  const accountConfig = ACCOUNT_CATEGORY_LABELS[selectedAccountCategory];
  const IconComponent = accountConfig.icon;

  return (
    <div className="space-y-6">
      
      {/* Top Header & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-serif flex items-center gap-2.5">
            <Database className="w-7 h-7 text-[#059669]" />
            <span>Member Records</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Bursary member account portfolio ledger &amp; itemized account allocations.
          </p>
        </div>

        {/* Search Input Box */}
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, ZIM ID, dept..."
            className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 outline-none focus:bg-white focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 font-medium transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Rescales from full width (12 cols) to 7/5 split when side panel is open */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* MEMBER RECORDS TABLE COLUMN */}
        <div className={`space-y-4 transition-all duration-300 ${
          isSidePanelOpen ? 'lg:col-span-7' : 'lg:col-span-12'
        }`}>
          
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Members: <strong className="text-slate-900 font-mono tabular-nums">{filteredMembers.length}</strong>
              </span>
              <span className="text-xs font-medium text-slate-400">
                Displaying 50 rows per page
              </span>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-extrabold uppercase tracking-wider text-[10px]">
                    <th className="px-6 py-4">MEMBER NAME</th>
                    <th className="px-6 py-4">ZIMCO ID</th>
                    <th className="px-6 py-4 text-right">TOTAL PORTFOLIO (ACCOUNT)</th>
                    <th className="px-6 py-4 text-center w-24">OPERATIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                  {isLoading && members.length === 0 ? (
                    Array.from({ length: 6 }).map((_, idx) => (
                      <tr key={`skeleton-${idx}`} className="animate-pulse">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-slate-200 shrink-0" />
                            <div className="space-y-1.5">
                              <div className="h-3.5 w-36 bg-slate-200 rounded" />
                              <div className="h-2.5 w-24 bg-slate-100 rounded" />
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="h-5 w-24 bg-slate-200 rounded-md" />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="h-4 w-28 bg-slate-200 rounded ml-auto" />
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="h-7 w-7 bg-slate-100 rounded-xl mx-auto" />
                        </td>
                      </tr>
                    ))
                  ) : paginatedMembers.length > 0 ? (
                    paginatedMembers.map((member) => {
                      const portfolioTotal = getMemberPortfolioTotal(member);
                      const isSelected = selectedMemberId === member.id;
                      const isMenuOpen = openMenuMemberId === member.id;

                      return (
                        <tr 
                          key={member.id} 
                          className={`hover:bg-slate-50/70 transition-colors ${
                            isSelected ? 'bg-[#ECFDF5]' : ''
                          }`}
                        >
                          {/* 1. Member Name */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                                {(member.fullName || member.name || 'M').charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-bold text-slate-900 block text-sm">
                                  {member.fullName || member.name}
                                </span>
                                {member.department && (
                                  <span className="text-[11px] text-slate-400 block font-normal">
                                    {member.department}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* 2. ZIMCO ID */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-md bg-[#ECFDF5] text-[#059669] font-mono text-xs font-bold border border-[#D1FAE5]">
                              {member.id}
                            </span>
                          </td>

                          {/* 3. Total Account Portfolio */}
                          <td className="px-6 py-4 text-right whitespace-nowrap font-mono tabular-nums font-bold text-sm text-slate-900">
                            {formatCurrency(portfolioTotal)}
                          </td>

                          {/* 4. Three-Dot Operations Column */}
                          <td className="px-6 py-4 text-center relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuMemberId(isMenuOpen ? null : member.id);
                              }}
                              className={`p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer ${
                                isMenuOpen ? 'bg-slate-100 text-slate-900' : ''
                              }`}
                              title="Account options"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {/* Dropdown Options Menu */}
                            {isMenuOpen && (
                              <div 
                                ref={menuRef}
                                className="absolute right-6 top-full mt-1 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in-50 duration-150 text-left"
                              >
                                <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                  Select Account View
                                </div>

                                {(Object.keys(ACCOUNT_CATEGORY_LABELS) as AccountCategory[]).map(catKey => {
                                  const cfg = ACCOUNT_CATEGORY_LABELS[catKey];
                                  const Icon = cfg.icon;

                                  return (
                                    <button
                                      key={catKey}
                                      type="button"
                                      onClick={() => handleOpenAccountDetails(member.id, catKey)}
                                      className="w-full px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#ECFDF5] hover:text-[#059669] transition-colors flex items-center gap-2.5 cursor-pointer"
                                    >
                                      <Icon size={15} className="text-[#059669] shrink-0" />
                                      <span className="truncate">{cfg.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-slate-400 text-sm">
                        {searchQuery ? `No member records found matching "${searchQuery}".` : 'No member records loaded yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="px-6 py-4 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3 text-xs">
              <span className="text-slate-500 font-medium">
                Page <strong className="text-slate-900">{currentPage}</strong> of <strong className="text-slate-900">{totalPages}</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    currentPage <= 1
                      ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ChevronLeft size={14} />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    currentPage >= totalPages
                      ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* SIDE PANEL: RESCALED ACCOUNT DETAIL VIEW */}
        {isSidePanelOpen && selectedMember && (
          <div className="lg:col-span-5 space-y-5 animate-in fade-in-50 slide-in-from-right-3 duration-200">
            
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-6">
              
              {/* Header with Close X Button */}
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#062C22] text-white flex items-center justify-center font-serif text-base font-bold shrink-0">
                    {(selectedMember.fullName || selectedMember.name || 'M').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-serif text-lg font-bold text-slate-900 leading-tight">
                      {selectedMember.fullName || selectedMember.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-xs font-bold text-[#059669]">
                        {selectedMember.id}
                      </span>
                      {selectedMember.department && (
                        <span className="text-[11px] text-slate-400">
                          • {selectedMember.department}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClosePanel}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  title="Close side panel"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Account Category Tabs */}
              <div className="space-y-2">
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Select Account Facility
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(ACCOUNT_CATEGORY_LABELS) as AccountCategory[]).map(catKey => {
                    const cfg = ACCOUNT_CATEGORY_LABELS[catKey];
                    const Icon = cfg.icon;
                    const isTabActive = selectedAccountCategory === catKey;

                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => setSelectedAccountCategory(catKey)}
                        className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                          isTabActive
                            ? 'bg-[#059669] text-white border-[#059669] shadow-xs'
                            : 'bg-slate-50 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon size={14} className={isTabActive ? 'text-emerald-100' : 'text-[#059669]'} />
                        <span className="truncate">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Account Summary Card */}
              <div className={`p-5 rounded-2xl border ${accountConfig.color} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    {accountConfig.label} Total
                  </span>
                  <IconComponent size={18} />
                </div>
                <p className="text-2xl font-black font-mono tabular-nums tracking-tight">
                  {formatCurrency(accountDetail.amount)}
                </p>
                <p className="text-[11px] opacity-90 font-medium">
                  {accountConfig.desc}
                </p>
              </div>

              {/* Monthly Ledger History */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center justify-between">
                  <span>Monthly Contribution Ledger</span>
                  <span className="text-slate-400 font-normal">
                    {accountDetail.records.length} Cycles Recorded
                  </span>
                </h4>

                {accountDetail.records.length > 0 ? (
                  <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 text-xs">
                    {accountDetail.records.map((rec, idx) => (
                      <div key={idx} className="p-3.5 flex items-center justify-between bg-white hover:bg-slate-50">
                        <div>
                          <span className="font-bold text-slate-900 block">{rec.month}</span>
                          {rec.date && <span className="text-[10px] text-slate-400 block mt-0.5">{rec.date}</span>}
                        </div>
                        <span className="font-mono tabular-nums font-bold text-[#059669] text-sm">
                          {formatCurrency(rec.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200/80 text-slate-400 text-xs">
                    No monthly deduction history logged for {accountConfig.label} yet.
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

      </div>

    </div>
  );
}
