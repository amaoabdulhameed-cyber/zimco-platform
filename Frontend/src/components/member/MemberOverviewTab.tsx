import React, { Component, useState, useMemo, ReactNode, ErrorInfo } from 'react';
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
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
import { getActiveMemberAccounts, getAccountBalance } from '../../lib/memberAccounts';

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
  onDownloadPDF: (scopeAccount?: string) => void;
  isDownloadingPDF: boolean;
  activitySearchQuery: string;
  setActivitySearchQuery: (query: string) => void;
  activityTypeFilter: string;
  setActivityTypeFilter: (filter: any) => void;
  activityDatePreset: string;
  setActivityDatePreset: (preset: any) => void;
  formatGreetingName: (fullName?: string) => string;
  isLoadingProfile?: boolean;
  profileError?: string | null;
  onRetryProfile?: () => void;
  isBalancesHidden?: boolean;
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
  onDownloadPDF,
  isDownloadingPDF,
  activitySearchQuery,
  setActivitySearchQuery,
  activityTypeFilter,
  setActivityTypeFilter,
  activityDatePreset,
  setActivityDatePreset,
  formatGreetingName,
  isLoadingProfile = false,
  profileError = null,
  onRetryProfile,
  isBalancesHidden = false,
}) => {
  const [activeTab, setActiveTab] = useState<'passbook' | 'transactions'>('passbook');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [activeSlipRecord, setActiveSlipRecord] = useState<MonthlySavingsRecordItem | null>(null);

  // Overall account balances resolved dynamically via single source of truth
  const allOS = getAccountBalance(memberData, 'ordinary_savings');
  const allTotalBalance =
    allOS +
    getAccountBalance(memberData, 'special_savings') +
    getAccountBalance(memberData, 'investment_pool') +
    getAccountBalance(memberData, 'muslim_community_balance');

  // Strictly accounts with balance > 0
  const activeAccounts = useMemo(() => getActiveMemberAccounts(memberData), [memberData]);

  const latestRecord = useMemo(() => {
    return monthlySavingsRecords.length > 0 ? monthlySavingsRecords[0] : null;
  }, [monthlySavingsRecords]);

  const maxLoanEligible = 2 * allOS;
  const outstandingLoans = getAccountBalance(memberData, 'outstanding_loans');
  const availableCredit = Math.max(0, maxLoanEligible - outstandingLoans);

  const accountGridClass = useMemo(() => {
    const count = activeAccounts.length;
    if (count === 1) return 'grid grid-cols-1 max-w-md gap-4';
    if (count === 2 || count === 4) return 'grid grid-cols-1 md:grid-cols-2 gap-4';
    return 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';
  }, [activeAccounts.length]);

  const formatCurrency = (val?: number | null) => {
    if (isBalancesHidden) return '₦ ••••••';
    const num = typeof val === 'number' && !isNaN(val) ? val : Number(val || 0) || 0;
    return `₦${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Error Retry Banner if API call fails */}
      {profileError && (
        <div className="bg-error-container/80 border border-error/30 text-on-error-container rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle size={16} className="text-error shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Unable to refresh member balances</p>
              <p className="opacity-90 mt-0.5">{profileError}</p>
            </div>
          </div>
          {onRetryProfile && (
            <button
              type="button"
              onClick={onRetryProfile}
              className="px-3.5 py-1.5 rounded-xl bg-error text-on-error text-xs font-bold hover:opacity-90 transition cursor-pointer self-start sm:self-auto"
            >
              Retry
            </button>
          )}
        </div>
      )}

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
      {isLoadingProfile ? (
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 sm:p-8 shadow-xs animate-pulse space-y-4">
          <div className="h-3.5 w-48 bg-surface-container-high rounded" />
          <div className="h-11 w-64 bg-surface-container-high rounded" />
          <div className="h-3 w-72 bg-surface-container rounded" />
        </div>
      ) : (
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                Total Cumulative Portfolio Balance
              </span>
              <div className="font-headline text-3xl sm:text-4xl lg:text-5xl font-extrabold text-primary font-mono tabular-nums tracking-tight">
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
      )}

      {/* 3. Dynamic Active Accounts Breakdown Cards Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-headline font-bold text-base sm:text-lg text-[#0F172A]">
            My Active Accounts
          </h2>
          <span className="text-xs font-semibold text-[#059669] bg-[#ECFDF5] border border-[#D1FAE5] px-2.5 py-1 rounded-md tabular-nums">
            {activeAccounts.length} Active {activeAccounts.length === 1 ? 'Account' : 'Accounts'}
          </span>
        </div>

        {isLoadingProfile ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#E5E9E7] rounded-2xl p-5 animate-pulse space-y-3">
                <div className="h-3.5 w-32 bg-slate-200 rounded" />
                <div className="h-7 w-40 bg-slate-200 rounded" />
                <div className="h-8 w-full bg-[#F4F6F5] rounded-lg" />
              </div>
            ))}
          </div>
        ) : activeAccounts.length === 0 ? (
          <div className="bg-white border border-[#E5E9E7] rounded-2xl p-8 sm:p-10 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-xl bg-[#F4F6F5] text-[#64748B] flex items-center justify-center mx-auto border border-[#E5E9E7]">
              <Wallet size={22} />
            </div>
            <p className="text-sm font-bold text-[#0F172A]">No active account balances yet</p>
            <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
              No active account balances yet — accounts will appear here once your brought-forward balance or deductions are posted.
            </p>
          </div>
        ) : (
          <div className={accountGridClass}>
            {activeAccounts.map((acc) => {
              const isLoan = acc.key === 'outstanding_loans';
              const monthDeduction = latestRecord ? Number(latestRecord[acc.recordField] || 0) : 0;

              return (
                <AccountCardErrorBoundary key={acc.key} cardTitle={`${acc.label} (${acc.code})`}>
                  <div className={`border rounded-2xl p-4 sm:p-5 shadow-xs transition flex flex-col justify-between h-full ${
                    isLoan
                      ? 'bg-white border-[#FECACA] hover:border-[#B91C1C]/50'
                      : 'bg-white border-[#E5E9E7] hover:border-[#059669]/40'
                  }`}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A]">
                          {acc.label} ({acc.code})
                        </span>
                        {acc.key === 'ordinary_savings' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] font-mono tabular-nums whitespace-nowrap">
                            2× Power: {formatCurrency(maxLoanEligible)}
                          </span>
                        )}
                        {isLoan && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] whitespace-nowrap">
                            Active Loan
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#64748B] pt-1">
                        {isLoan ? 'Outstanding Loan Balance' : 'Total Money in Account'}
                      </p>
                      <p className={`font-headline text-xl font-extrabold font-mono tabular-nums ${
                        isLoan ? 'text-[#B91C1C]' : 'text-[#0F172A]'
                      }`}>
                        {formatCurrency(acc.balance)}
                      </p>

                      <div className="pt-2">
                        <div className="flex items-center justify-between bg-[#F4F6F5] px-2.5 py-1.5 rounded-lg border border-[#E5E9E7]">
                          <span className="text-[11px] text-[#64748B] font-medium truncate pr-2">
                            {isLoan
                              ? `Monthly Repayment (${latestRecord?.month || 'Current'})`
                              : `Month Deduction (${latestRecord?.month || 'Current'})`}
                          </span>
                          <span className={`font-mono font-bold text-xs tabular-nums whitespace-nowrap ${
                            isLoan ? 'text-[#B91C1C]' : 'text-[#059669]'
                          }`}>
                            {formatCurrency(monthDeduction)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#E5E9E7] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigateView(acc.viewKey)}
                        className="text-xs font-bold text-[#059669] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isLoan ? 'Manage Loan Facility' : 'View Monthly Ledger'}</span>
                        <ChevronRight size={14} />
                      </button>
                      {isLoan && allOS > 0 && (
                        <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
                          Headroom: {formatCurrency(availableCredit)}
                        </span>
                      )}
                    </div>
                  </div>
                </AccountCardErrorBoundary>
              );
            })}
          </div>
        )}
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
            memberData={memberData}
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
                                ? 'bg-[#ECFDF5] text-[#059669]' 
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
                          tx.type === 'credit' ? 'text-[#059669]' : 'text-rose-700'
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
