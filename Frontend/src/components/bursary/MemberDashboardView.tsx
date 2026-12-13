import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  ChevronDown, 
  ChevronUp, 
  ShoppingBag, 
  CreditCard, 
  FileSpreadsheet, 
  Coins, 
  Loader2,
  Search,
  User,
  Building,
  CheckCircle2,
  TrendingUp,
  PieChart as PieIcon,
  BarChart3,
  Users
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip 
} from 'recharts';
import MemberSearch, { MemberSearchItem } from './MemberSearch';

interface MemberDashboardViewProps {
  isLoading?: boolean;
  members: MemberSearchItem[];
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
  latestMonthSaved: string;
}

// Format currency as ₦X,XXX.XX
const formatCurrency = (val?: number) => {
  return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function MemberDashboardView({
  members,
  selectedMemberId,
  onSelectMember,
  latestMonthSaved,
}: MemberDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'deductions' | 'commodity' | 'loans'>('deductions');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  // Transactions state loaded on-demand for chosen member only
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);

  // Identify chosen member record
  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return members.find(m => m.id === selectedMemberId || m.docId === selectedMemberId) || null;
  }, [members, selectedMemberId]);

  // Extract saved monthly records for this member
  const memberMonthlyRecords = useMemo(() => {
    if (!selectedMember) return [];
    const list: any[] = Array.isArray(selectedMember.monthlySavingsRecords) 
      ? [...selectedMember.monthlySavingsRecords] 
      : [];

    // Fallback: If member has lastDeductionBreakdown and list is empty, synthesize latest record
    if (list.length === 0 && selectedMember.lastDeductionBreakdown) {
      const bk = selectedMember.lastDeductionBreakdown;
      list.push({
        month: bk.cycle || latestMonthSaved,
        monthName: bk.cycle || latestMonthSaved,
        date: selectedMember.lastDeductionDate,
        ordinarySavings: bk.ordinarySavings || selectedMember.ordinarySavings || 0,
        specialSavings: bk.specialSavings || selectedMember.specialSavings || 0,
        investment: bk.investment || selectedMember.investment || 0,
        commodityPurchase: bk.commodityPurchase || selectedMember.commodityPurchase || 0,
        loanReimbursement: bk.loanReimbursement || 0,
        muslimCommunity: bk.muslimCommunity || selectedMember.muslimCommunity || 0,
        total: bk.total || selectedMember.lastDeductionAmount || 0,
        status: 'verified'
      });
    }

    return list;
  }, [selectedMember, latestMonthSaved]);

  // Extract all available years from member's saved records
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    for (const rec of memberMonthlyRecords) {
      if (rec.yearNum) {
        yearsSet.add(Number(rec.yearNum));
      } else {
        const text = String(rec.month || rec.monthName || '');
        const match = text.match(/20\d\d/);
        if (match) {
          yearsSet.add(parseInt(match[0], 10));
        }
      }
    }
    const arr = Array.from(yearsSet).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [2026];
  }, [memberMonthlyRecords]);

  // Update selectedYear default when member changes
  useEffect(() => {
    if (availableYears.length > 0) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedMemberId]);

  // Derive member ledger entries directly from PostgreSQL monthly deduction records
  useEffect(() => {
    if (!selectedMember) {
      setTransactions([]);
      return;
    }

    setIsLoadingTransactions(true);
    const items: any[] = [];
    memberMonthlyRecords.forEach((rec, idx) => {
      const dateLabel = rec.date || rec.month || 'Current Cycle';
      const ts = rec.createdAt || new Date().toISOString();
      if (Number(rec.ordinarySavings) > 0) {
        items.push({
          id: `os-${rec.id || idx}`,
          date: dateLabel,
          description: `Ordinary Savings Allocation (${rec.month})`,
          amount: Number(rec.ordinarySavings),
          account: 'Ordinary Savings',
          type: 'credit',
          category: 'savings',
          createdAt: ts,
        });
      }
      if (Number(rec.specialSavings) > 0) {
        items.push({
          id: `ss-${rec.id || idx}`,
          date: dateLabel,
          description: `Special Savings Allocation (${rec.month})`,
          amount: Number(rec.specialSavings),
          account: 'Special Savings',
          type: 'credit',
          category: 'savings',
          createdAt: ts,
        });
      }
      if (Number(rec.investment) > 0) {
        items.push({
          id: `ia-${rec.id || idx}`,
          date: dateLabel,
          description: `Investment Capital Allocation (${rec.month})`,
          amount: Number(rec.investment),
          account: 'Investment Account',
          type: 'credit',
          category: 'investment',
          createdAt: ts,
        });
      }
      if (Number(rec.commodityPurchase) > 0) {
        items.push({
          id: `cp-${rec.id || idx}`,
          date: dateLabel,
          description: `Commodity Purchase Deduction (${rec.month})`,
          amount: Number(rec.commodityPurchase),
          account: 'Commodity Account',
          type: 'credit',
          category: 'commodities',
          createdAt: ts,
        });
      }
      if (Number(rec.muslimCommunity) > 0) {
        items.push({
          id: `mca-${rec.id || idx}`,
          date: dateLabel,
          description: `Muslim Community Allocation (${rec.month})`,
          amount: Number(rec.muslimCommunity),
          account: 'Muslim Community Account',
          type: 'credit',
          category: 'savings',
          createdAt: ts,
        });
      }
      if (Number(rec.loanReimbursement) > 0) {
        items.push({
          id: `loan-${rec.id || idx}`,
          date: dateLabel,
          description: `Loan Repayment Recovery (${rec.month})`,
          amount: Number(rec.loanReimbursement),
          account: 'Loan Disbursement',
          type: 'debit',
          category: 'loans',
          createdAt: ts,
        });
      }
    });

    items.sort(
      (a, b) =>
        new Date(b.createdAt || b.timestamp || 0).getTime() -
        new Date(a.createdAt || a.timestamp || 0).getTime()
    );
    setTransactions(items);
    setIsLoadingTransactions(false);
  }, [selectedMember, memberMonthlyRecords]);

  // Filter months for the selected year
  const recordsForSelectedYear = useMemo(() => {
    return memberMonthlyRecords.filter(rec => {
      if (rec.yearNum) return Number(rec.yearNum) === selectedYear;
      const text = String(rec.month || rec.monthName || '');
      return text.includes(String(selectedYear));
    });
  }, [memberMonthlyRecords, selectedYear]);

  // Filter commodity purchase records from member transactions
  const commodityTransactions = useMemo(() => {
    return transactions.filter(t => {
      const acct = String(t.account || '').toLowerCase();
      const cat = String(t.category || '').toLowerCase();
      const desc = String(t.description || '').toLowerCase();
      return acct.includes('commodity') || cat.includes('commodity') || desc.includes('commodity');
    });
  }, [transactions]);

  // Loan summary calculations
  const loanSummary = useMemo(() => {
    if (!selectedMember) {
      return { approved: 0, monthlyRepay: 0, paidSoFar: 0, stillOwed: 0 };
    }

    const approved = Number(
      selectedMember.approvedLoanAmount ?? 
      selectedMember.totalLoanAmount ?? 
      selectedMember.totalLoan ?? 
      0
    );

    const monthlyRepay = Number(
      selectedMember.expectedLoanRepay ?? 
      selectedMember.monthlyLoanRepayment ?? 
      0
    );

    const paidFromRecords = memberMonthlyRecords.reduce((sum, r) => sum + (Number(r.loanReimbursement) || 0), 0);
    const paidFromTx = transactions
      .filter(t => {
        const acct = String(t.account || '').toLowerCase();
        const cat = String(t.category || '').toLowerCase();
        return (acct.includes('loan') || cat.includes('loan')) && (t.type === 'debit' || Number(t.amount) > 0);
      })
      .reduce((sum, t) => {
        const val = typeof t.amount === 'number' 
          ? t.amount 
          : parseFloat(String(t.amount).replace(/[^0-9.-]/g, '')) || 0;
        return sum + Math.abs(val);
      }, 0);

    const paidSoFar = Math.max(paidFromRecords, paidFromTx);

    const stillOwed = Number(
      selectedMember.outstandingLoans ?? 
      selectedMember.loanBalance ?? 
      (approved > 0 ? Math.max(0, approved - paidSoFar) : 0)
    );

    return {
      approved: approved > 0 ? approved : stillOwed + paidSoFar,
      monthlyRepay,
      paidSoFar,
      stillOwed
    };
  }, [selectedMember, memberMonthlyRecords, transactions]);

  // Total Accumulated Savings
  const accumulatedSavings = useMemo(() => {
    if (!selectedMember) return 0;
    const ord = Number(selectedMember.ordinarySavings || 0);
    const spec = Number(selectedMember.specialSavings || 0);
    const inv = Number(selectedMember.investment || selectedMember.investmentAmount || 0);
    return ord + spec + inv;
  }, [selectedMember]);

  // Total Commodity Purchases
  const totalCommodityAmount = useMemo(() => {
    if (!selectedMember) return 0;
    const direct = Number(selectedMember.commodityPurchase || selectedMember.commoditySavings || 0);
    const fromTx = commodityTransactions.reduce((sum, t) => {
      const val = typeof t.amount === 'number' ? t.amount : parseFloat(String(t.amount).replace(/[^0-9.-]/g, '')) || 0;
      return sum + Math.abs(val);
    }, 0);
    return Math.max(direct, fromTx);
  }, [selectedMember, commodityTransactions]);

  // Latest monthly remittance amount
  const lastRemittance = useMemo(() => {
    if (!memberMonthlyRecords || memberMonthlyRecords.length === 0) {
      return { amount: Number(selectedMember?.lastDeductionAmount || 0), month: latestMonthSaved };
    }
    const latest = memberMonthlyRecords[memberMonthlyRecords.length - 1];
    return {
      amount: Number(latest.total || 0),
      month: latest.monthName || latest.month || latestMonthSaved
    };
  }, [memberMonthlyRecords, selectedMember, latestMonthSaved]);

  // Donut Chart Data: Savings vs Liabilities
  const donutData = useMemo(() => {
    if (!selectedMember) return [];
    const ord = Number(selectedMember.ordinarySavings || 0);
    const spec = Number(selectedMember.specialSavings || 0);
    const inv = Number(selectedMember.investment || selectedMember.investmentAmount || 0);
    const loans = Number(loanSummary.stillOwed || 0);

    const result = [];
    if (ord > 0) result.push({ name: 'Ordinary savings', value: ord, color: '#0d5236' });
    if (spec > 0) result.push({ name: 'Special savings', value: spec, color: '#166534' });
    if (inv > 0) result.push({ name: 'Investment', value: inv, color: '#047857' });
    if (loans > 0) result.push({ name: 'Outstanding loans', value: loans, color: '#b98928' });

    if (result.length === 0) {
      result.push({ name: 'Ordinary savings', value: 1000, color: '#0d5236' });
    }
    return result;
  }, [selectedMember, loanSummary]);

  // 6-Month Remittance History Bar Chart
  const sixMonthChartData = useMemo(() => {
    if (!memberMonthlyRecords || memberMonthlyRecords.length === 0) {
      return [
        { month: 'May 2026', total: 45000 },
        { month: 'Jun 2026', total: 45000 }
      ];
    }
    const recent = memberMonthlyRecords.slice(-6);
    return recent.map(r => ({
      month: String(r.monthName || r.month || '').replace(' 2026', "'26"),
      total: Number(r.total || 0)
    }));
  }, [memberMonthlyRecords]);

  // List of loan repayment entries by month
  const loanRepaymentEntries = useMemo(() => {
    return memberMonthlyRecords
      .filter(r => Number(r.loanReimbursement) > 0)
      .map(r => ({
        month: r.month || r.monthName || 'Deduction Month',
        amount: Number(r.loanReimbursement) || 0,
        date: r.date || 'Posted'
      }));
  }, [memberMonthlyRecords]);

  const memberStatus = (selectedMember?.status || 'active').toLowerCase();

  // =========================================================================
  // VIEW 1: HERO SEARCH EMPTY STATE (When no member is selected)
  // =========================================================================
  if (!selectedMember) {
    return (
      <div className="min-h-[360px] flex flex-col items-center justify-center py-6 px-4">
        <div className="max-w-xl w-full text-center space-y-4">
          
          {/* Hero Icon Badge */}
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shadow-xs">
            <Coins className="w-6 h-6 text-emerald-800" />
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-1">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Member Account Lookup
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-sm mx-auto">
              Search member by name, Staff ID, or ZIM ID.
            </p>
          </div>

          {/* Centered Search Input Box */}
          <div className="w-full flex justify-center">
            <MemberSearch
              members={members}
              selectedMemberId={selectedMemberId}
              onSelectMember={onSelectMember}
              placeholder="Search member..."
              autoFocus={true}
            />
          </div>

          {/* Quick Info Badges */}
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-slate-500">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200/80 text-slate-700 flex items-center gap-1.5">
              <Users size={13} className="text-emerald-700" />
              <span><strong>{members.length}</strong> Members</span>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-900 flex items-center gap-1.5 font-medium">
              <Calendar size={13} className="text-emerald-700" />
              <span>Latest Month: <strong>{latestMonthSaved}</strong></span>
            </span>
          </div>

        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ACTIVE MEMBER LEDGER & DESCRIPTIVE STATISTICS
  // =========================================================================
  return (
    <div className="space-y-7 animate-in fade-in-50 duration-200">
      
      {/* Top Bar: Compact Search Bar & Member Header */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        
        {/* Compact Search Bar for Quick Switching */}
        <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-slate-100">
          <div className="flex-1 min-w-[280px]">
            <MemberSearch
              members={members}
              selectedMemberId={selectedMemberId}
              onSelectMember={onSelectMember}
              onClear={() => onSelectMember('')}
              placeholder="Search another member..."
            />
          </div>
          <button
            type="button"
            onClick={() => onSelectMember('')}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0"
          >
            Clear Member
          </button>
        </div>

        {/* Member Profile Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0d3b2c] text-white flex items-center justify-center font-serif text-xl font-bold border border-emerald-900 shrink-0 shadow-xs">
              {(selectedMember.fullName || selectedMember.name || 'M')
                .split(' ')
                .map(n => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-serif text-2xl font-bold text-slate-900 tracking-tight">
                  {selectedMember.fullName || selectedMember.name}
                </h2>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono text-xs font-bold border border-emerald-200">
                  {selectedMember.id}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                  memberStatus === 'inactive'
                    ? 'bg-slate-100 text-slate-600 border border-slate-200'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                }`}>
                  {memberStatus === 'inactive' ? 'Inactive' : 'Active'}
                </span>
              </div>

              {selectedMember.department && (
                <p className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-1.5">
                  <Building size={14} className="text-slate-400" />
                  <span>Department: <strong className="text-slate-700">{selectedMember.department}</strong></span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          DESCRIPTIVE STATISTICS & SUMMARY GRAPH CARDS
         ===================================================================== */}
      
      {/* 4 Primary Financial Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Metric 1: Total Accumulated Savings */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
            Accumulated Savings
          </span>
          <p className="text-xl font-bold text-slate-900 font-mono tracking-tight">
            {formatCurrency(accumulatedSavings)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
            Ordinary, Special & Investment
          </p>
        </div>

        {/* Metric 2: Outstanding Loan Facility */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
            Outstanding Loans
          </span>
          <p className="text-xl font-bold text-[#b98928] font-mono tracking-tight">
            {formatCurrency(loanSummary.stillOwed)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
            Repayment: {formatCurrency(loanSummary.monthlyRepay)}/mo
          </p>
        </div>

        {/* Metric 3: Latest Remittance */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
            Last Remittance
          </span>
          <p className="text-xl font-bold text-emerald-800 font-mono tracking-tight">
            {formatCurrency(lastRemittance.amount)}
          </p>
          <p className="text-[11px] text-emerald-700 mt-0.5 font-medium">
            Cycle: {lastRemittance.month}
          </p>
        </div>

        {/* Metric 4: Commodity Purchases */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-0.5">
            Commodity Purchases
          </span>
          <p className="text-xl font-bold text-slate-900 font-mono tracking-tight">
            {formatCurrency(totalCommodityAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
            Store credit facility
          </p>
        </div>
      </div>

      {/* Visual Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7">
        
        {/* Chart A: Savings vs. Liabilities Donut */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col">
          <div className="mb-4">
            <h3 className="font-headline font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <PieIcon size={18} className="text-emerald-800" />
              <span>Savings & Liabilities</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Composition of member's total cooperative standing
            </p>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center min-h-[200px]">
            <div className="relative w-48 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {donutData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val: any, name: any) => [formatCurrency(Number(val)), name]}
                    contentStyle={{ borderRadius: '12px', fontSize: '13px', border: '1px solid #e2e8f0' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-center gap-4 mt-3 text-xs font-semibold">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0d5236]" />
                <span className="text-slate-700">Ordinary</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#166534]" />
                <span className="text-slate-700">Special</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#b98928]" />
                <span className="text-slate-700">Loans</span>
              </div>
            </div>
          </div>
        </div>

        {/* Chart B: 6-Month Remittance History Bar Chart */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col lg:col-span-2">
          <div className="mb-4">
            <h3 className="font-headline font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
              <BarChart3 size={18} className="text-emerald-800" />
              <span>Remittance Consistency</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Total monthly deductions collected for this cooperator over recent cycles
            </p>
          </div>

          <div className="flex-1 min-h-[200px] w-full pt-1">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={sixMonthChartData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 11, fill: '#64748b' }} 
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 11, fill: '#64748b' }} 
                  tickFormatter={(val) => `₦${(val / 1000).toFixed(0)}k`}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  formatter={(val: any) => [formatCurrency(Number(val)), 'Total Remittance']}
                  contentStyle={{ borderRadius: '12px', fontSize: '13px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="total" fill="#0d5236" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* =====================================================================
          DETAILED ITEMIZED PASSBOOK TABS
         ===================================================================== */}
      
      <div className="space-y-4">
        
        {/* Tab Selection */}
        <div className="border-b border-slate-200 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('deductions')}
            className={`pb-3 px-4 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === 'deductions'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileSpreadsheet size={16} />
            <span>Monthly Deductions</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('commodity')}
            className={`pb-3 px-4 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === 'commodity'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShoppingBag size={16} />
            <span>Commodity Purchase</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('loans')}
            className={`pb-3 px-4 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
              activeTab === 'loans'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CreditCard size={16} />
            <span>Loan Repayments</span>
          </button>
        </div>

        {/* TAB 1: MONTHLY DEDUCTIONS */}
        {activeTab === 'deductions' && (
          <div className="space-y-4">
            
            {/* Year Selector */}
            <div className="flex items-center justify-between gap-4 flex-wrap bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-slate-400" />
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Select Year:
                </span>
              </div>

              <div className="flex gap-2 flex-wrap">
                {availableYears.map(year => (
                  <button
                    key={year}
                    type="button"
                    onClick={() => setSelectedYear(year)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                      selectedYear === year
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {year}
                  </button>
                ))}
              </div>
            </div>

            {/* List of months with saved records */}
            {recordsForSelectedYear.length > 0 ? (
              <div className="space-y-3">
                {recordsForSelectedYear.map((record, idx) => {
                  const monthKey = record.month || record.monthName || `month_${idx}`;
                  const isExpanded = expandedMonth === monthKey;
                  const totalDeduction = Number(record.total) || 
                    (Number(record.ordinarySavings || 0) +
                     Number(record.specialSavings || 0) +
                     Number(record.investment || 0) +
                     Number(record.commodityPurchase || 0) +
                     Number(record.loanReimbursement || 0) +
                     Number(record.muslimCommunity || 0));

                  return (
                    <div
                      key={monthKey}
                      className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden transition-all"
                    >
                      {/* Month summary row */}
                      <button
                        type="button"
                        onClick={() => setExpandedMonth(isExpanded ? null : monthKey)}
                        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div>
                          <h4 className="font-bold text-base text-slate-900">
                            {record.monthName || record.month}
                          </h4>
                          {record.date && (
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Posted: {record.date}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-base font-black text-emerald-800 font-mono">
                            ₦{totalDeduction.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <div className="p-1.5 rounded-lg bg-slate-100 text-slate-500">
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                        </div>
                      </button>

                      {/* Itemized Allocation Breakdown */}
                      {isExpanded && (
                        <div className="px-5 py-4 bg-slate-50/60 border-t border-slate-100">
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                            <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Ordinary Savings
                              </span>
                              <span className="text-sm font-bold text-slate-900 font-mono mt-1 block">
                                ₦{Number(record.ordinarySavings || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Special Savings
                              </span>
                              <span className="text-sm font-bold text-slate-900 font-mono mt-1 block">
                                ₦{Number(record.specialSavings || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Investment Account
                              </span>
                              <span className="text-sm font-bold text-slate-900 font-mono mt-1 block">
                                ₦{Number(record.investment || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Commodity Purchase
                              </span>
                              <span className="text-sm font-bold text-slate-900 font-mono mt-1 block">
                                ₦{Number(record.commodityPurchase || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Loan Reimbursement
                              </span>
                              <span className="text-sm font-bold text-slate-900 font-mono mt-1 block">
                                ₦{Number(record.loanReimbursement || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>

                            <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Muslim Community
                              </span>
                              <span className="text-sm font-bold text-slate-900 font-mono mt-1 block">
                                ₦{Number(record.muslimCommunity || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 text-sm">
                No saved deduction records found for {selectedYear}.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: COMMODITY PURCHASES */}
        {activeTab === 'commodity' && (
          <div className="space-y-4">
            {isLoadingTransactions ? (
              <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 flex items-center justify-center gap-2 text-slate-500 text-sm">
                <Loader2 size={18} className="animate-spin text-emerald-700" />
                <span>Loading commodity transactions...</span>
              </div>
            ) : commodityTransactions.length > 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                      <th className="px-5 py-3.5">Date</th>
                      <th className="px-5 py-3.5">Description</th>
                      <th className="px-5 py-3.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    {commodityTransactions.map((tx, idx) => {
                      const amountStr = typeof tx.amount === 'number' 
                        ? `₦${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                        : String(tx.amount || '₦0.00');

                      return (
                        <tr key={tx.id || idx} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 whitespace-nowrap text-slate-500">
                            {tx.date || (tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : '—')}
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-900">
                            {tx.description || 'Commodity Purchase Allocation'}
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold font-mono text-emerald-800">
                            {amountStr}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 text-sm">
                No commodity purchase records found for this member.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LOAN REPAYMENTS */}
        {activeTab === 'loans' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-500">
                Monthly Loan Repayment History
              </h4>

              {loanRepaymentEntries.length > 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                        <th className="px-5 py-3.5">Month</th>
                        <th className="px-5 py-3.5">Posting Date</th>
                        <th className="px-5 py-3.5 text-right">Repayment Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {loanRepaymentEntries.map((entry, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5 font-bold text-slate-900">
                            {entry.month}
                          </td>
                          <td className="px-5 py-3.5 text-slate-500">
                            {entry.date}
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold font-mono text-emerald-800">
                            ₦{entry.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 text-sm">
                  No monthly loan repayment records found for this member.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
