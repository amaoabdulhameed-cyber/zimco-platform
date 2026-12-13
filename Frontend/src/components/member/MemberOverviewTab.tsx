import React, { Component, useState, useMemo, ReactNode, ErrorInfo } from 'react';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowDownToLine, 
  FileDown, 
  Search, 
  X, 
  CreditCard, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Layers, 
  Calendar, 
  ExternalLink, 
  Sparkles, 
  ChevronRight, 
  TrendingUp, 
  Wallet, 
  PiggyBank,
  FileText
} from 'lucide-react';
import { MonthlySavingsPassbookTable, MonthlySavingsRecordItem } from '../MonthlySavingsPassbookTable';
import { MonthlyDeductionSlipModal } from './MonthlyDeductionSlipModal';
import { MemberViewType } from './MemberSidebar';

interface AccountCardErrorBoundaryProps {
  cardTitle: string;
  className?: string;
  children: ReactNode;
}

interface AccountCardErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class AccountCardErrorBoundary extends Component<AccountCardErrorBoundaryProps, AccountCardErrorBoundaryState> {
  constructor(props: AccountCardErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): AccountCardErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn(`[ZIMCO Error Boundary] Failed to render account card: "${this.props.cardTitle}".`, {
      error,
      errorInfo,
      timestamp: new Date().toISOString()
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className={`bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[140px] ${this.props.className || ''}`}>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-on-surface">{this.props.cardTitle}</span>
              <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                Unavailable
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant italic pt-1">
              Unable to load this account
            </p>
          </div>
          <div className="pt-3 border-t border-outline-variant/30 flex items-center justify-between">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface MemberOverviewTabProps {
  isLoadingProfile?: boolean;
  profileError?: string | null;
  onRetryProfile?: () => void;
  isBalancesHidden?: boolean;
  memberData: any;
  transactions: any[];
  filteredTransactions: any[];
  monthlySavingsRecords: MonthlySavingsRecordItem[];
  expandedMonthKey: string | null;
  onToggleExpandMonth: (key: string) => void;
  savingsSortAscending: boolean;
  onToggleSavingsSort: () => void;
  kycStatus: 'draft' | 'submitted' | 'failed' | 'verified';
  onNavigateView: (view: MemberViewType) => void;
  onOpenTopUp: (defaultAccount?: string) => void;
  onDownloadPDF: (scopeAccount?: string) => void;
  isDownloadingPDF: boolean;
  activitySearchQuery: string;
  setActivitySearchQuery: (query: string) => void;
  activityTypeFilter: string;
  setActivityTypeFilter: (filter: any) => void;
  activityDatePreset: string;
  setActivityDatePreset: (preset: any) => void;
  formatGreetingName: (fullName?: string) => string;
}

export const MemberOverviewTab: React.FC<MemberOverviewTabProps> = ({
  memberData,
  transactions,
  filteredTransactions,
  monthlySavingsRecords,
  expandedMonthKey,
  onToggleExpandMonth,
  savingsSortAscending,
  onToggleSavingsSort,
  kycStatus,
  onNavigateView,
  onOpenTopUp,
  onDownloadPDF,
  isDownloadingPDF,
  activitySearchQuery,
  setActivitySearchQuery,
  activityTypeFilter,
  setActivityTypeFilter,
  activityDatePreset,
  setActivityDatePreset,
  formatGreetingName,
}) => {
  const [activeTab, setActiveTab] = useState<'passbook' | 'transactions'>('passbook');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [activeSlipRecord, setActiveSlipRecord] = useState<MonthlySavingsRecordItem | null>(null);

  // Overall account balances
  const allOS = Number(memberData?.ordinarySavings || 0);
  const allSS = Number(memberData?.specialSavings || 0);
  const allIA = Number(memberData?.investment || memberData?.investmentAmount || 0);
  const allCP = Number(memberData?.commodityPurchase || memberData?.commoditySavings || 0);
  const allMCA = Number(memberData?.muslimCommunity || memberData?.muslimCommunitySavings || memberData?.muslimSavings || 0);
  const allTotalBalance = allOS + allSS + allIA + allCP + allMCA;

  // Available unique months
  const availableMonths = useMemo(() => {
    return Array.from(new Set(monthlySavingsRecords.map(r => r.month).filter(Boolean)));
  }, [monthlySavingsRecords]);

  // Selected month record (if any)
  const currentMonthRecord = useMemo(() => {
    if (selectedMonth === 'all') return null;
    return monthlySavingsRecords.find(r => r.month === selectedMonth || r.cycle === selectedMonth) || null;
  }, [monthlySavingsRecords, selectedMonth]);

  // Dynamic values depending on selected month
  const displayOS = currentMonthRecord ? Number(currentMonthRecord.ordinarySavings || 0) : allOS;
  const displaySS = currentMonthRecord ? Number(currentMonthRecord.specialSavings || 0) : allSS;
  const displayIA = currentMonthRecord ? Number(currentMonthRecord.investment || 0) : allIA;
  const displayCP = currentMonthRecord ? Number(currentMonthRecord.commodityPurchase || 0) : allCP;
  const displayMCA = currentMonthRecord ? Number(currentMonthRecord.muslimCommunity || 0) : allMCA;
  const displayTotal = currentMonthRecord 
    ? Number(currentMonthRecord.total || (displayOS + displaySS + displayIA + displayCP + displayMCA))
    : allTotalBalance;

  const latestRecord = useMemo(() => {
    return monthlySavingsRecords.length > 0 ? monthlySavingsRecords[0] : null;
  }, [monthlySavingsRecords]);

  const osMonthDeduction = latestRecord ? Number(latestRecord.ordinarySavings || 0) : 0;
  const ssMonthDeduction = latestRecord ? Number(latestRecord.specialSavings || 0) : 0;
  const iaMonthDeduction = latestRecord ? Number(latestRecord.investment || 0) : 0;
  const cpMonthDeduction = latestRecord ? Number(latestRecord.commodityPurchase || 0) : 0;
  const mcaMonthDeduction = latestRecord ? Number(latestRecord.muslimCommunity || 0) : 0;

  const maxLoanEligible = 2 * allOS;
  const outstandingLoans = Number(memberData?.outstandingLoans || 0);
  const availableCredit = Math.max(0, maxLoanEligible - outstandingLoans);

  const formatCurrency = (val?: number | null) => {
    const num = typeof val === 'number' && !isNaN(val) ? val : Number(val || 0) || 0;
    return `₦${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Greeting & Status Overview */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            Welcome back, {formatGreetingName(memberData?.fullName)}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Member ID: <span className="font-mono font-semibold text-on-surface">{memberData?.id || 'ZMC-001'}</span>
            {memberData?.department && ` • ${memberData.department}`}
          </p>
        </div>
      </div>

      {/* 2. Primary Financial Portfolio Hero Card */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
              Total Cumulative Portfolio Balance
            </span>
            <div className="font-headline text-3xl sm:text-4xl lg:text-5xl font-extrabold text-primary font-mono tracking-tight">
              {formatCurrency(allTotalBalance)}
            </div>
            <p className="text-xs text-on-surface-variant flex items-center gap-1.5 pt-1">
              <ShieldCheck size={14} className="text-primary" />
              <span>
                Recorded across {monthlySavingsRecords.length} verified monthly cycles
              </span>
            </p>
          </div>

          {/* Core Action Button */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onDownloadPDF()}
              disabled={isDownloadingPDF}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-on-primary font-bold text-xs transition disabled:opacity-50 cursor-pointer shadow-xs focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <FileDown size={16} />
              <span>{isDownloadingPDF ? 'Generating...' : 'Statement PDF'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Account Breakdown Cards Grid (Focus on Total Money & Month Deductions) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
            Savings & Investment Accounts
          </h2>
          <span className="text-xs text-on-surface-variant">5 Sub-Accounts Active</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Ordinary Savings */}
          <AccountCardErrorBoundary cardTitle="Ordinary Savings (OS)">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 sm:p-5 hover:border-primary/40 transition flex flex-col justify-between h-full">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">Ordinary Savings (OS)</span>
                </div>
                <p className="text-[11px] text-on-surface-variant pt-1">
                  Total Money in Account
                </p>
                <p className="font-headline text-xl font-extrabold text-on-surface font-mono">
                  {formatCurrency(allOS)}
                </p>
                <div className="pt-2">
                  <div className="flex items-center justify-between bg-surface-container-low px-2.5 py-1.5 rounded-lg border border-outline-variant/40">
                    <span className="text-[11px] text-on-surface-variant font-medium">Month Deduction ({latestRecord?.month || 'Current Cycle'})</span>
                    <span className="font-mono font-bold text-emerald-700 text-xs">{formatCurrency(osMonthDeduction)}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigateView('os')}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View Monthly Ledger</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTopUp('ordinarySavings')}
                  className="text-xs text-on-surface-variant hover:text-on-surface font-medium cursor-pointer"
                >
                  + Deposit
                </button>
              </div>
            </div>
          </AccountCardErrorBoundary>

          {/* Special Savings */}
          <AccountCardErrorBoundary cardTitle="Special Savings (SS)">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 sm:p-5 hover:border-primary/40 transition flex flex-col justify-between h-full">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">Special Savings (SS)</span>
                </div>
                <p className="text-[11px] text-on-surface-variant pt-1">
                  Total Money in Account
                </p>
                <p className="font-headline text-xl font-extrabold text-on-surface font-mono">
                  {formatCurrency(allSS)}
                </p>
                <div className="pt-2">
                  <div className="flex items-center justify-between bg-surface-container-low px-2.5 py-1.5 rounded-lg border border-outline-variant/40">
                    <span className="text-[11px] text-on-surface-variant font-medium">Month Deduction ({latestRecord?.month || 'Current Cycle'})</span>
                    <span className="font-mono font-bold text-primary text-xs">{formatCurrency(ssMonthDeduction)}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigateView('ss')}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View Monthly Ledger</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTopUp('specialSavings')}
                  className="text-xs text-on-surface-variant hover:text-on-surface font-medium cursor-pointer"
                >
                  + Deposit
                </button>
              </div>
            </div>
          </AccountCardErrorBoundary>

          {/* Investment Capital */}
          <AccountCardErrorBoundary cardTitle="Investment Capital (IA)">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 sm:p-5 hover:border-primary/40 transition flex flex-col justify-between h-full">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">Investment Capital (IA)</span>
                </div>
                <p className="text-[11px] text-on-surface-variant pt-1">
                  Total Money in Account
                </p>
                <p className="font-headline text-xl font-extrabold text-on-surface font-mono">
                  {formatCurrency(allIA)}
                </p>
                <div className="pt-2">
                  <div className="flex items-center justify-between bg-surface-container-low px-2.5 py-1.5 rounded-lg border border-outline-variant/40">
                    <span className="text-[11px] text-on-surface-variant font-medium">Month Deduction ({latestRecord?.month || 'Current Cycle'})</span>
                    <span className="font-mono font-bold text-primary text-xs">{formatCurrency(iaMonthDeduction)}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigateView('ia')}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View Monthly Ledger</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTopUp('investment')}
                  className="text-xs text-on-surface-variant hover:text-on-surface font-medium cursor-pointer"
                >
                  + Deposit
                </button>
              </div>
            </div>
          </AccountCardErrorBoundary>

          {/* Commodity Purchase */}
          <AccountCardErrorBoundary cardTitle="Commodity Purchase (CP)">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 sm:p-5 hover:border-primary/40 transition flex flex-col justify-between h-full">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">Commodity Purchase (CP)</span>
                </div>
                <p className="text-[11px] text-on-surface-variant pt-1">
                  Total Money in Account
                </p>
                <p className="font-headline text-xl font-extrabold text-on-surface font-mono">
                  {formatCurrency(allCP)}
                </p>
                <div className="pt-2">
                  <div className="flex items-center justify-between bg-surface-container-low px-2.5 py-1.5 rounded-lg border border-outline-variant/40">
                    <span className="text-[11px] text-on-surface-variant font-medium">Month Deduction ({latestRecord?.month || 'Current Cycle'})</span>
                    <span className="font-mono font-bold text-primary text-xs">{formatCurrency(cpMonthDeduction)}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigateView('cp')}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View Monthly Ledger</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTopUp('commodity')}
                  className="text-xs text-on-surface-variant hover:text-on-surface font-medium cursor-pointer"
                >
                  + Deposit
                </button>
              </div>
            </div>
          </AccountCardErrorBoundary>

          {/* Muslim Community Account */}
          <AccountCardErrorBoundary cardTitle="Muslim Community Levy (MCA)" className="sm:col-span-2 lg:col-span-1">
            <div className="bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 sm:p-5 hover:border-primary/40 transition flex flex-col justify-between h-full">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">Muslim Community Levy (MCA)</span>
                </div>
                <p className="text-[11px] text-on-surface-variant pt-1">
                  Total Money in Account
                </p>
                <p className="font-headline text-xl font-extrabold text-on-surface font-mono">
                  {formatCurrency(allMCA)}
                </p>
                <div className="pt-2">
                  <div className="flex items-center justify-between bg-surface-container-low px-2.5 py-1.5 rounded-lg border border-outline-variant/40">
                    <span className="text-[11px] text-on-surface-variant font-medium">Month Deduction ({latestRecord?.month || 'Current Cycle'})</span>
                    <span className="font-mono font-bold text-primary text-xs">{formatCurrency(mcaMonthDeduction)}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigateView('mca')}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View Monthly Ledger</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTopUp('muslimCommunity')}
                  className="text-xs text-on-surface-variant hover:text-on-surface font-medium cursor-pointer"
                >
                  + Deposit
                </button>
              </div>
            </div>
          </AccountCardErrorBoundary>

          {/* Loan Eligibility Quick Card */}
          <AccountCardErrorBoundary cardTitle="Loan Credit Line" className="sm:col-span-2 lg:col-span-1">
            <div className="bg-surface-container-low border border-outline-variant/60 rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-full">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                    <CreditCard size={15} className="text-primary" />
                    <span>Loan Credit Line</span>
                  </span>
                  <span className="text-[10px] font-bold text-on-surface-variant">2x OS Balance</span>
                </div>
                <p className="text-[11px] text-on-surface-variant">Available borrowing headroom based on Ordinary Savings</p>
                <p className="font-headline text-xl font-extrabold text-primary font-mono pt-2">
                  {formatCurrency(availableCredit)}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigateView('loans')}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Apply / Manage Loans</span>
                  <ChevronRight size={14} />
                </button>
                {outstandingLoans > 0 && (
                  <span className="text-[11px] font-mono text-rose-700 font-bold">
                    Owing {formatCurrency(outstandingLoans)}
                  </span>
                )}
              </div>
            </div>
          </AccountCardErrorBoundary>
        </div>
      </div>

      {/* 5. Passbook & Activity Section with Progressive Tabs */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant/40 pb-4">
          <div>
            <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
              Overall Monthly Accounts Ledger
            </h2>
            <p className="text-xs text-on-surface-variant">
              Overall chronological payroll deduction records across all cooperative accounts
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-xl border border-outline-variant/40 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('passbook')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'passbook'
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Calendar size={13} />
              <span>Overall Monthly Ledger ({monthlySavingsRecords.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'transactions'
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Layers size={13} />
              <span>All Receipts ({transactions.length})</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Monthly Savings Passbook Table */}
        {activeTab === 'passbook' && (
          <MonthlySavingsPassbookTable
            records={monthlySavingsRecords}
            expandedMonthKey={expandedMonthKey}
            onToggleExpand={onToggleExpandMonth}
            sortAscending={savingsSortAscending}
            onToggleSort={onToggleSavingsSort}
            onSwitchToAllActivity={() => setActiveTab('transactions')}
            onViewSlip={(rec) => setActiveSlipRecord(rec)}
          />
        )}

        {/* Tab 2: All Transactions with Search & Category Filter */}
        {activeTab === 'transactions' && (
          <div className="space-y-4 pt-1">
            {/* Filter Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-2.5 bg-surface-container-low rounded-xl border border-outline-variant/40">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                <input
                  type="text"
                  value={activitySearchQuery}
                  onChange={(e) => setActivitySearchQuery(e.target.value)}
                  placeholder="Search by description, date, or amount..."
                  className="w-full bg-surface-container-lowest border border-outline-variant/50 text-on-surface text-xs rounded-lg pl-8 pr-7 py-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none placeholder:text-on-surface-variant/60"
                />
                {activitySearchQuery && (
                  <button
                    type="button"
                    onClick={() => setActivitySearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={activityTypeFilter}
                  onChange={(e) => setActivityTypeFilter(e.target.value)}
                  className="bg-surface-container-lowest border border-outline-variant/50 text-on-surface text-xs rounded-lg px-2.5 py-2 font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
                >
                  <option value="all">All Categories</option>
                  <option value="savings">Savings</option>
                  <option value="loans">Loans</option>
                  <option value="commodities">Commodities</option>
                  <option value="withdrawals">Withdrawals</option>
                  <option value="fees">Fees & Levies</option>
                </select>

                <button
                  type="button"
                  onClick={() => onDownloadPDF()}
                  disabled={isDownloadingPDF}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-surface-container-lowest hover:bg-surface-container text-on-surface border border-outline-variant/60 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  <FileDown size={14} className="text-primary" />
                  <span className="hidden sm:inline">Export</span>
                </button>
              </div>
            </div>

            {/* Transactions Table */}
            <div className="overflow-x-auto -mx-2 sm:mx-0">
              <table className="w-full text-left min-w-[500px] sm:min-w-full">
                <thead>
                  <tr className="border-b border-outline-variant/40">
                    <th className="pb-2.5 font-bold text-on-surface-variant text-[10px] sm:text-xs uppercase tracking-wider px-3">Date</th>
                    <th className="pb-2.5 font-bold text-on-surface-variant text-[10px] sm:text-xs uppercase tracking-wider px-3">Description / Account</th>
                    <th className="pb-2.5 font-bold text-on-surface-variant text-[10px] sm:text-xs uppercase tracking-wider text-right px-3">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20 text-xs sm:text-sm">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-xs font-medium text-on-surface-variant">
                        No transactions found matching the filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx, idx) => (
                      <tr key={tx.id || idx} className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="py-3 px-3 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                          {tx.date || 'Recent'}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              tx.type === 'credit' 
                                ? 'bg-emerald-50 text-emerald-700' 
                                : 'bg-rose-50 text-rose-700'
                            }`}>
                              {tx.type === 'credit' ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                            </div>
                            <div>
                              <p className="font-bold text-on-surface line-clamp-1">{tx.description}</p>
                              <p className="text-[10px] text-on-surface-variant">{tx.account || 'Cooperative Ledger'}</p>
                            </div>
                          </div>
                        </td>
                        <td className={`py-3 px-3 font-mono font-bold text-right whitespace-nowrap ${
                          tx.type === 'credit' ? 'text-emerald-700' : 'text-rose-700'
                        }`}>
                          {tx.type === 'credit' ? '+' : '-'}{tx.amount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Official Monthly Deduction Slip Modal */}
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
