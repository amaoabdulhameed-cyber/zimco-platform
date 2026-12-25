import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  ArrowLeft, 
  FileText, 
  FileDown, 
  CheckCircle2, 
  Search, 
  TrendingUp, 
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Layers,
  Building2,
  Wallet,
  PiggyBank,
  Coins,
  Filter,
  ArrowUpRight,
  ArrowDownLeft,
  History,
  Info
} from 'lucide-react';
import { MonthlySavingsRecordItem } from '../MonthlySavingsPassbookTable';
import { MonthlyDeductionSlipModal } from './MonthlyDeductionSlipModal';
import { MemberViewType } from './MemberSidebar';
import { getVisibleMemberAccounts, ZIMCO_CANONICAL_ACCOUNTS, ZimcoRecordFieldKey } from '../../lib/memberAccounts';

interface MemberYearlyRecordViewProps {
  memberData: any;
  transactions: any[];
  monthlySavingsRecords: MonthlySavingsRecordItem[];
  onBackToOverview: () => void;
  onNavigateView: (view: MemberViewType) => void;
  onDownloadPDF: (scopeAccount?: string) => void;
  isDownloadingPDF: boolean;
}

export const MemberYearlyRecordView: React.FC<MemberYearlyRecordViewProps> = ({
  memberData,
  transactions = [],
  monthlySavingsRecords = [],
  onBackToOverview,
  onNavigateView,
  onDownloadPDF,
  isDownloadingPDF
}) => {
  const currentYear = new Date().getFullYear();

  // Helper to extract 4-digit year from date or month string
  const extractYear = (val: string | number | undefined): number | null => {
    if (!val) return null;
    const str = String(val);
    const match = str.match(/\b(20\d{2})\b/);
    if (match) {
      return parseInt(match[1], 10);
    }
    return null;
  };

  // Discover all distinct years present in actual transactions, monthly cycles, or current year
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>();
    yearSet.add(currentYear);
    yearSet.add(currentYear - 1); // e.g. 2025

    monthlySavingsRecords.forEach(r => {
      const yr = extractYear(r.month) || extractYear(r.cycle) || extractYear(r.date);
      if (yr && yr >= 2018 && yr <= currentYear + 2) {
        yearSet.add(yr);
      }
    });

    transactions.forEach(t => {
      const yr = extractYear(t.date) || extractYear(t.timestamp) || extractYear(t.createdAt);
      if (yr && yr >= 2018 && yr <= currentYear + 2) {
        yearSet.add(yr);
      }
    });

    // Default historical fallbacks if co-op historical data is needed
    [2024, 2023, 2022].forEach(y => yearSet.add(y));

    return Array.from(yearSet).sort((a, b) => b - a); // Descending (e.g. 2026, 2025, 2024...)
  }, [monthlySavingsRecords, transactions, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(() => availableYears[0] || currentYear);
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSlipRecord, setActiveSlipRecord] = useState<MonthlySavingsRecordItem | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'monthly_cycles' | 'transactions_feed'>('monthly_cycles');

  const formatCurrency = (val: number) => {
    return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Filter monthly records strictly by the chosen year
  const yearMonthlyRecords = useMemo(() => {
    return monthlySavingsRecords.filter(r => {
      const yr = extractYear(r.month) || extractYear(r.cycle) || extractYear(r.date);
      // If no year found, default check if string includes selectedYear
      if (!yr) {
        return String(r.month || '').includes(String(selectedYear));
      }
      return yr === selectedYear;
    });
  }, [monthlySavingsRecords, selectedYear]);

  // Filter transactions strictly by the chosen year
  const yearTransactions = useMemo(() => {
    return transactions.filter(t => {
      const yr = extractYear(t.date) || extractYear(t.timestamp) || extractYear(t.createdAt);
      if (!yr) {
        return String(t.date || '').includes(String(selectedYear));
      }
      return yr === selectedYear;
    });
  }, [transactions, selectedYear]);

  // Compute Year-End Balance Continuity ("Balance Brought Forward" from prior years' closing balances)
  const balanceBroughtForward = useMemo(() => {
    // All monthly cycles strictly prior to selectedYear
    const priorMonthlyRecords = monthlySavingsRecords.filter(r => {
      const yr = extractYear(r.month) || extractYear(r.cycle) || extractYear(r.date);
      return yr !== null && yr < selectedYear;
    });

    const priorTransactions = transactions.filter(t => {
      const yr = extractYear(t.date) || extractYear(t.timestamp) || extractYear(t.createdAt);
      return yr !== null && yr < selectedYear;
    });

    const bbfOS = priorMonthlyRecords.reduce((acc, r) => acc + (Number(r.ordinarySavings) || 0), 0);
    const bbfSS = priorMonthlyRecords.reduce((acc, r) => acc + (Number(r.specialSavings) || 0), 0);
    const bbfIA = priorMonthlyRecords.reduce((acc, r) => acc + (Number(r.investment) || 0), 0);
    const bbfMCA = priorMonthlyRecords.reduce((acc, r) => acc + (Number(r.muslimCommunity) || 0), 0);
    const bbfLoanRepaid = priorMonthlyRecords.reduce((acc, r) => acc + (Number(r.loanReimbursement) || 0), 0);
    const bbfTotal = bbfOS + bbfSS + bbfIA + bbfMCA;

    return {
      ordinarySavings: bbfOS,
      specialSavings: bbfSS,
      investment: bbfIA,
      muslimCommunity: bbfMCA,
      loanRepayments: bbfLoanRepaid,
      total: bbfTotal,
      priorCycleCount: priorMonthlyRecords.length,
      hasPriorRecords: priorMonthlyRecords.length > 0 || priorTransactions.length > 0
    };
  }, [monthlySavingsRecords, transactions, selectedYear]);

  // Compute live annual ledger totals directly from year records and transactions
  const yearSummary = useMemo(() => {
    // Totals from monthly savings cycles
    const totalOrdinarySavings = yearMonthlyRecords.reduce((acc, r) => acc + (Number(r.ordinarySavings) || 0), 0);
    const totalSpecialSavings = yearMonthlyRecords.reduce((acc, r) => acc + (Number(r.specialSavings) || 0), 0);
    const totalInvestment = yearMonthlyRecords.reduce((acc, r) => acc + (Number(r.investment) || 0), 0);
    const totalMuslimCommunity = yearMonthlyRecords.reduce((acc, r) => acc + (Number(r.muslimCommunity) || 0), 0);
    const totalLoanRepayments = yearMonthlyRecords.reduce((acc, r) => acc + (Number(r.loanReimbursement) || 0), 0);
    const totalDeductions = yearMonthlyRecords.reduce((acc, r) => acc + (Number(r.total) || 0), 0);

    // Totals from direct transactions for this year
    let totalDirectCredits = 0;
    let totalDirectDebits = 0;

    yearTransactions.forEach(t => {
      const amt = typeof t.amount === 'number' ? t.amount : Number(String(t.amount || '').replace(/[^0-9.-]/g, '')) || 0;
      const type = (t.type || '').toLowerCase();
      if (type.includes('credit') || type.includes('deposit') || type.includes('topup') || type.includes('inflow')) {
        totalDirectCredits += amt;
      } else if (type.includes('debit') || type.includes('withdraw') || type.includes('payout')) {
        totalDirectDebits += amt;
      }
    });

    const netYearInflow = totalDeductions + totalDirectCredits - totalDirectDebits;
    const yearClosingBalance = balanceBroughtForward.total + netYearInflow;

    return {
      totalOrdinarySavings,
      totalSpecialSavings,
      totalInvestment,
      totalMuslimCommunity,
      totalLoanRepayments,
      totalDeductions,
      totalDirectCredits,
      totalDirectDebits,
      netYearInflow,
      yearClosingBalance,
      cycleCount: yearMonthlyRecords.length,
      txCount: yearTransactions.length
    };
  }, [yearMonthlyRecords, yearTransactions, balanceBroughtForward]);

  const bbfByField: Record<ZimcoRecordFieldKey, number> = useMemo(() => ({
    ordinarySavings: balanceBroughtForward.ordinarySavings,
    specialSavings: balanceBroughtForward.specialSavings,
    investment: balanceBroughtForward.investment,
    muslimCommunity: balanceBroughtForward.muslimCommunity,
    loanReimbursement: balanceBroughtForward.loanRepayments,
  }), [balanceBroughtForward]);

  const yearTotalsByField: Record<ZimcoRecordFieldKey, number> = useMemo(() => ({
    ordinarySavings: yearSummary.totalOrdinarySavings,
    specialSavings: yearSummary.totalSpecialSavings,
    investment: yearSummary.totalInvestment,
    muslimCommunity: yearSummary.totalMuslimCommunity,
    loanReimbursement: yearSummary.totalLoanRepayments,
  }), [yearSummary]);

  const bbfVisibleAccounts = useMemo(
    () => ZIMCO_CANONICAL_ACCOUNTS.filter(acc => bbfByField[acc.recordField] > 0),
    [bbfByField]
  );

  const visibleAccounts = useMemo(
    () => getVisibleMemberAccounts(memberData, yearTotalsByField),
    [memberData, yearTotalsByField]
  );

  const annualGridClass = useMemo(() => {
    const count = visibleAccounts.length + 1;
    if (count <= 2) return 'grid-cols-1 sm:grid-cols-2';
    if (count === 3) return 'grid-cols-1 sm:grid-cols-3';
    if (count === 4) return 'grid-cols-2 lg:grid-cols-4';
    if (count === 5) return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
    return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';
  }, [visibleAccounts.length]);

  const renderAccountIcon = (key: string) => {
    switch (key) {
      case 'ordinary_savings': return <PiggyBank className="w-3.5 h-3.5 text-[#059669]" />;
      case 'special_savings': return <Coins className="w-3.5 h-3.5 text-[#0F172A]" />;
      case 'investment_pool': return <TrendingUp className="w-3.5 h-3.5 text-[#059669]" />;
      default: return <Wallet className="w-3.5 h-3.5 text-[#475569]" />;
    }
  };

  // Filtered lists based on search and account type
  const filteredMonthlyRecords = useMemo(() => {
    let list = yearMonthlyRecords;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(r => 
        (r.month || '').toLowerCase().includes(q) || 
        (r.cycle || '').toLowerCase().includes(q) ||
        (r.date || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [yearMonthlyRecords, searchQuery]);

  const filteredTransactions = useMemo(() => {
    let list = yearTransactions;
    if (accountFilter !== 'all') {
      list = list.filter(t => (t.account || '').toLowerCase().includes(accountFilter.toLowerCase()));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(t => 
        (t.description || '').toLowerCase().includes(q) ||
        (t.account || '').toLowerCase().includes(q) ||
        (t.date || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [yearTransactions, accountFilter, searchQuery]);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold border border-outline-variant/50 transition cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Overview</span>
          </button>
          <span className="text-xs text-on-surface-variant">/</span>
          <span className="text-xs font-bold text-on-surface">Yearly Record & Statement</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onDownloadPDF(`Annual Statement - ${selectedYear}`)}
            disabled={isDownloadingPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant/60 text-xs font-bold transition cursor-pointer"
          >
            <FileDown size={14} className="text-primary" />
            <span>{isDownloadingPDF ? 'Generating...' : `Export ${selectedYear} PDF Statement`}</span>
          </button>
        </div>
      </div>

      {/* Hero Card: Year Selector & Summary */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-outline-variant/50">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold border border-primary/20">
                Annual Member Ledger
              </span>
              <span className="text-xs text-on-surface-variant font-medium">
                Live Audited Statement
              </span>
            </div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              {selectedYear} Annual Statement & Records
            </h1>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
              Member ID: <strong className="text-on-surface">{memberData?.id || memberData?.memberId || 'Active Member'}</strong> • {memberData?.fullName || memberData?.name}
            </p>
          </div>

          {/* Year Selector Pills */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <span className="text-xs font-semibold text-on-surface-variant flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-primary" /> Select year:
            </span>
            <div className="flex flex-wrap gap-1.5 p-1 bg-surface-container-low rounded-xl border border-outline-variant/40">
              {availableYears.map(year => (
                <button
                  key={year}
                  type="button"
                  onClick={() => setSelectedYear(year)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-headline font-bold transition cursor-pointer ${
                    selectedYear === year
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                  }`}
                >
                  {year}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Balance Brought Forward (Year-End Continuity) Banner */}
        <div className="mt-6 p-4 sm:p-5 bg-surface-container-low border border-outline-variant/60 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0 mt-0.5">
              <History className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-primary uppercase tracking-widest block">
                Year-End Balance Continuity
              </span>
              <h3 className="font-headline font-bold text-sm sm:text-base text-on-surface">
                Balance Brought Forward (Opening Jan 1, {selectedYear}):{' '}
                <span className="text-[#059669] font-mono tabular-nums font-black">{formatCurrency(balanceBroughtForward.total)}</span>
              </h3>
              <p className="text-[11px] text-on-surface-variant mt-0.5 tabular-nums">
                Carried over from prior years' closing ledgers • Net {selectedYear} Additions: {formatCurrency(yearSummary.netYearInflow)} • Closing Dec 31: {formatCurrency(yearSummary.yearClosingBalance)}
              </p>
            </div>
          </div>

          {bbfVisibleAccounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono tabular-nums">
              {bbfVisibleAccounts.map(acc => (
                <span
                  key={acc.key}
                  className="px-2.5 py-1 bg-white border border-[#E5E9E7] rounded-lg text-[#0F172A]"
                >
                  {acc.code}: {formatCurrency(bbfByField[acc.recordField])}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Annual Breakdown Metric Cards */}
        <div className={`grid gap-3 sm:gap-4 pt-6 ${annualGridClass}`}>
          {visibleAccounts.map((acc) => {
            const amount = yearTotalsByField[acc.recordField];
            const isOrdinary = acc.key === 'ordinary_savings';
            return (
              <div
                key={acc.key}
                className={`p-4 rounded-2xl bg-surface-container-low border ${
                  isOrdinary ? 'border-[#A7F3D0]' : 'border-[#E5E9E7]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface-variant mb-1">
                  <span className="flex items-center gap-1">
                    {renderAccountIcon(acc.key)}
                    <span>{acc.shortLabel}</span>
                  </span>
                </div>
                <p className="font-headline font-mono tabular-nums font-bold text-base sm:text-lg text-[#0F172A]">
                  {formatCurrency(amount)}
                </p>
                <span className="text-[10px] text-[#64748B] block mt-0.5 tabular-nums">
                  Current balance: {formatCurrency(acc.balance)}
                </span>
              </div>
            );
          })}

          {/* Total Annual Inflow */}
          <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#D1FAE5]">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#059669] mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
              <span>Total Annual Inflow</span>
            </div>
            <p className="font-headline font-mono tabular-nums font-bold text-base sm:text-lg text-[#0F172A]">
              {formatCurrency(yearSummary.totalDeductions + yearSummary.totalDirectCredits)}
            </p>
            <span className="text-[10px] text-[#059669] font-medium">
              {visibleAccounts.length} active {visibleAccounts.length === 1 ? 'account' : 'accounts'}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-Tabs: Monthly Cycles vs Transaction Ledger */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl overflow-hidden shadow-xs">
        <div className="p-4 sm:p-6 border-b border-outline-variant/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubTab('monthly_cycles')}
              className={`px-4 py-2 rounded-xl text-xs font-headline font-bold transition cursor-pointer flex items-center gap-2 ${
                activeSubTab === 'monthly_cycles'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Monthly Deductions ({yearMonthlyRecords.length} cycles)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('transactions_feed')}
              className={`px-4 py-2 rounded-xl text-xs font-headline font-bold transition cursor-pointer flex items-center gap-2 ${
                activeSubTab === 'transactions_feed'
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Direct Transactions ({yearTransactions.length})</span>
            </button>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
            <input
              type="text"
              placeholder="Search statements or cycles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-surface border border-outline-variant/60 rounded-xl text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {/* View 1: Monthly Cycles Table */}
        {activeSubTab === 'monthly_cycles' && (
          <div className="overflow-x-auto">
            {filteredMonthlyRecords.length === 0 ? (
              <div className="p-12 text-center text-on-surface-variant space-y-2">
                <Calendar className="w-10 h-10 mx-auto opacity-40 text-primary" />
                <p className="font-headline font-semibold text-sm text-on-surface">No deduction records for {selectedYear}</p>
                <p className="text-xs max-w-sm mx-auto">
                  Either no payroll deductions were posted for this year, or historical records have not yet been imported by the bursary officer.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-on-surface-variant border-b border-outline-variant/60 font-semibold">
                    <th className="py-3 px-4">Cycle / Month</th>
                    {visibleAccounts.map(acc => (
                      <th key={acc.key} className="py-3 px-4 text-right whitespace-nowrap">
                        {acc.shortLabel}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right font-bold text-[#0F172A] whitespace-nowrap">Total Deducted</th>
                    <th className="py-3 px-4 text-center">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {filteredMonthlyRecords.map((rec, idx) => (
                    <tr key={idx} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-on-surface flex items-center gap-2 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                        <span>{rec.month || rec.cycle || `Cycle ${idx + 1}`}</span>
                      </td>
                      {visibleAccounts.map(acc => (
                        <td key={acc.key} className="py-3 px-4 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatCurrency(Number(rec[acc.recordField]) || 0)}
                        </td>
                      ))}
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#059669] whitespace-nowrap">
                        {formatCurrency(Number(rec.total) || 0)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => setActiveSlipRecord(rec)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E9E7] hover:bg-[#F4F6F5] text-[#059669] font-semibold text-[11px] transition cursor-pointer"
                        >
                          View Slip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-surface-container font-bold text-[#0F172A] border-t-2 border-outline-variant/80">
                    <td className="py-3.5 px-4 font-headline text-xs uppercase tracking-wider whitespace-nowrap">
                      {selectedYear} Annual Totals
                    </td>
                    {visibleAccounts.map(acc => (
                      <td key={acc.key} className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrency(yearTotalsByField[acc.recordField])}
                      </td>
                    ))}
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#059669] text-sm font-extrabold whitespace-nowrap">
                      {formatCurrency(yearSummary.totalDeductions)}
                    </td>
                    <td className="py-3.5 px-4 text-center text-xs font-normal text-on-surface-variant">—</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        )}

        {/* View 2: Direct Transactions List */}
        {activeSubTab === 'transactions_feed' && (
          <div className="p-4 sm:p-6 space-y-3">
            {filteredTransactions.length === 0 ? (
              <div className="p-12 text-center text-on-surface-variant space-y-2">
                <FileText className="w-10 h-10 mx-auto opacity-40 text-primary" />
                <p className="font-headline font-semibold text-sm text-on-surface">No direct transactions logged for {selectedYear}</p>
                <p className="text-xs max-w-sm mx-auto">
                  Direct payroll adjustments or dividend payouts for this period will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/40">
                {filteredTransactions.map((tx, idx) => {
                  const isCredit = (tx.type || '').toLowerCase().includes('credit') || (tx.type || '').toLowerCase().includes('deposit');
                  const amt = typeof tx.amount === 'number' ? tx.amount : Number(String(tx.amount || '').replace(/[^0-9.-]/g, '')) || 0;
                  return (
                    <div key={idx} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isCredit ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-rose-50 text-rose-800'
                        }`}>
                          {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-on-surface">{tx.description || tx.reference || 'Transaction'}</p>
                          <p className="text-[11px] text-on-surface-variant">
                            {tx.account || 'Cooperative Account'} • {tx.date || tx.timestamp || `${selectedYear}`}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-headline font-mono tabular-nums font-bold text-xs sm:text-sm ${
                          isCredit ? 'text-[#059669]' : 'text-rose-700'
                        }`}>
                          {isCredit ? '+' : '-'}{formatCurrency(amt)}
                        </p>
                        <span className="text-[10px] text-on-surface-variant uppercase font-medium">
                          {tx.status || 'Verified'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Slip Modal */}
      {activeSlipRecord && (
        <MonthlyDeductionSlipModal
          record={activeSlipRecord}
          memberData={memberData}
          onClose={() => setActiveSlipRecord(null)}
        />
      )}
    </div>
  );
};
