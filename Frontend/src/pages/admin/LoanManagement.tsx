import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import { apiClient } from '../../lib/apiClient';
import {
  LayoutDashboard,
  TrendingUp,
  Clock,
  History as HistoryIcon,
  CreditCard,
  Search,
  CheckCircle2,
  AlertCircle,
  Check,
  X,
  FileText,
  Eye,
  AlertTriangle,
  Calendar,
  Paperclip,
  ExternalLink,
  ChevronRight,
  Users,
  Banknote,
  Wallet,
  PlusCircle,
  Receipt,
  ShieldCheck,
  RefreshCw,
  UserCircle,
} from 'lucide-react';
import StaffProfile from './StaffProfile';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { triggerLoanNotification } from '../../lib/notificationService';

export interface LoanRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberEmail?: string;
  department?: string;
  staffId?: string;

  // Standard Loan fields
  amountApproved: number;           // The loan principal
  validityPeriod: number;           // Duration in months
  charge: number;                   // Standard administrative charge
  monthlyRemittance: number;        // Monthly repayment amount (principal + charge) / validityPeriod
  outstandingBalance: number;       // Running amount still owed
  amountPaidSoFar: number;          // Total repaid so far
  monthsRemaining: number;          // Number of months left
  detailedNarration?: string;       // Loan purpose note

  // Eligibility snapshot
  ordinarySavingsSnapshot: number;  // Ordinary Savings at application time
  grossSalary: number;              // Member's gross monthly salary
  existingZimcoDeductions: number;  // Total of other monthly deductions
  takeHomeAfterZimco: number;       // Net take-home after ZIMCO deductions
  takeHomePercentage: number;       // Percentage of gross salary left after ZIMCO

  // Attached document
  reqLoanFormUrl?: string;          // Uploaded loan form or document data URL
  reqLoanFormName?: string;         // Uploaded file name
  hasReqLoanForm: boolean;

  // Status & Audit
  status: 'pending' | 'under_review' | 'approved' | 'disbursed' | 'liquidated' | 'rejected' | string;
  referenceCode: string;
  createdAt: string;
  approvedAt?: string;
  approvedBy?: string;
  disbursedAt?: string;
  disbursedBy?: string;
  liquidatedAt?: string;
  rejectionReason?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  updatedAt?: string;
}

export interface RepaymentEntry {
  month: string;
  amount: number;
  date?: string;
  reference?: string;
  method?: string;
}

// Format currency as ₦X,XXX.XX
const formatCurrency = (val?: number) => {
  return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Format currency without decimals for compact charts/figures
const formatCurrencyCompact = (val?: number) => {
  return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

// Generate list of the last 12 months (e.g. Nov 2025 - Oct 2026)
const getLast12Months = () => {
  const result: Array<{
    year: number;
    monthIndex: number;
    shortLabel: string;
    fullLabel: string;
    key: string;
  }> = [];

  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yr = d.getFullYear();
    const mo = d.getMonth();
    const shortMo = d.toLocaleString('en-US', { month: 'short' });
    const fullMo = d.toLocaleString('en-US', { month: 'long' });
    const shortYr = String(yr).slice(-2);
    result.push({
      year: yr,
      monthIndex: mo,
      shortLabel: `${shortMo} '${shortYr}`,
      fullLabel: `${fullMo} ${yr}`,
      key: `${yr}-${String(mo + 1).padStart(2, '0')}`,
    });
  }
  return result;
};

const normalizeStatus = (status?: string) => (status || 'pending').toLowerCase();

export default function LoanManagement() {
  const location = useLocation();

  // Sidebar section: Overview, Active loans, Loan requests, History, My Profile
  const [activeSection, setActiveSection] = useState<'overview' | 'active' | 'requests' | 'history' | 'profile'>('overview');

  useEffect(() => {
    const path = location.pathname.toLowerCase();
    if (path.includes('/active')) {
      setActiveSection('active');
    } else if (path.includes('/requests')) {
      setActiveSection('requests');
    } else if (path.includes('/history')) {
      setActiveSection('history');
    } else if (path.includes('/profile')) {
      setActiveSection('profile');
    } else {
      setActiveSection('overview');
    }
  }, [location.pathname]);

  // Data states (loaded from PostgreSQL via apiClient)
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [membersMap, setMembersMap] = useState<Map<string, any>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Search & Filters
  const [activeSearch, setActiveSearch] = useState('');
  const [activeSearchFocused, setActiveSearchFocused] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyYear, setHistoryYear] = useState<string>('all');

  // Side Panel state (Drawer for Active Loans and History)
  const [panelLoan, setPanelLoan] = useState<LoanRecord | null>(null);

  // Modals & Feedback
  const [rejectionModalLoan, setRejectionModalLoan] = useState<LoanRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [documentModal, setDocumentModal] = useState<{ url: string; name: string } | null>(null);

  // Manual Repayment / Early Settlement Modal UI Shell state
  const [repaymentModalLoan, setRepaymentModalLoan] = useState<LoanRecord | null>(null);
  const [repaymentMode, setRepaymentMode] = useState<'installment' | 'settlement'>('installment');
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [repaymentMethod, setRepaymentMethod] = useState<'Bank Transfer' | 'Payroll Adjustment' | 'Cash at Secretariat'>('Bank Transfer');
  const [repaymentReference, setRepaymentReference] = useState('');
  const [repaymentDate, setRepaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [repaymentNote, setRepaymentNote] = useState('');
  const [repaymentFormError, setRepaymentFormError] = useState<string | null>(null);
  const [localManualRepayments, setLocalManualRepayments] = useState<Record<string, RepaymentEntry[]>>({});

  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Dismiss suggestions on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setActiveSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close drawers/modals on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (repaymentModalLoan) {
          setRepaymentModalLoan(null);
        } else if (documentModal) {
          setDocumentModal(null);
        } else if (rejectionModalLoan) {
          setRejectionModalLoan(null);
        } else if (panelLoan) {
          setPanelLoan(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [repaymentModalLoan, documentModal, rejectionModalLoan, panelLoan]);

  // Load members, deductions, and loans directly from PostgreSQL
  const reloadLoanManagementData = useCallback(async () => {
    setLoadError(null);
    setIsLoading(true);
    try {
      const [apiMembers, apiDeductions, apiLoans] = await Promise.all([
        apiClient.members.list().catch(() => []),
        apiClient.deductions.list().catch(() => []),
        apiClient.loans.list(),
      ]);

      const deductionsByMember = new Map<string, any[]>();
      (Array.isArray(apiDeductions) ? apiDeductions : []).forEach((d: any) => {
        const memId = String(d.member_id || '').trim().toUpperCase();
        if (!memId) return;
        const list = deductionsByMember.get(memId) || [];
        list.push({
          id: String(d.id),
          month: d.cycle_period,
          date: d.created_at,
          loanReimbursement: Number(d.loan_repayment_deduction || 0),
          ordinarySavings: Number(d.ordinary_savings_allocated || 0),
        });
        deductionsByMember.set(memId, list);
      });

      const map = new Map<string, any>();
      (Array.isArray(apiMembers) ? apiMembers : []).forEach((m: any) => {
        const canonicalId = String(m.id || m.memberId || '').trim().toUpperCase();
        if (!canonicalId) return;
        const enriched = {
          ...m,
          docId: canonicalId,
          id: canonicalId,
          memberId: canonicalId,
          monthlySavingsRecords: deductionsByMember.get(canonicalId) || [],
        };
        map.set(canonicalId, enriched);
        map.set(m.id, enriched);
      });
      setMembersMap(map);

      const list: LoanRecord[] = (Array.isArray(apiLoans) ? apiLoans : []).map((data: any) => {
        const memId = String(data.member_id || data.memberId || '').trim().toUpperCase();
        const mem = map.get(memId);
        const amountApproved = Number(data.amount ?? data.amountApproved ?? 0);
        const validityPeriod = Number(data.duration_months ?? data.validityPeriod ?? 12);
        const rate = Number(data.interest_rate ?? 6);
        const totalInterest = amountApproved * (rate / 100) * (validityPeriod / 12);
        const charge = Number(data.charge ?? totalInterest);
        const totalRepayable = amountApproved + charge;
        const monthlyRemittance = Number(
          data.monthly_repayment ??
            data.monthlyRemittance ??
            (validityPeriod > 0 ? totalRepayable / validityPeriod : 0)
        );

        const rawStatus = String(data.status || 'Pending').toLowerCase();
        const uiStatus: LoanRecord['status'] =
          rawStatus === 'active' || rawStatus === 'disbursed'
            ? 'disbursed'
            : rawStatus === 'settled' || rawStatus === 'liquidated'
            ? 'liquidated'
            : rawStatus === 'approved'
            ? 'approved'
            : rawStatus === 'rejected'
            ? 'rejected'
            : 'pending';

        const memberMonthly = mem?.monthlySavingsRecords || [];
        const repaidFromDeductions = memberMonthly.reduce(
          (sum: number, r: any) => sum + Number(r.loanReimbursement || 0),
          0
        );
        const amountPaidSoFar = Number(data.amountPaidSoFar ?? repaidFromDeductions);
        const outstandingBalance = Math.max(0, totalRepayable - amountPaidSoFar);
        const monthsRemaining =
          monthlyRemittance > 0 ? Math.max(0, Math.ceil(outstandingBalance / monthlyRemittance)) : 0;

        return {
          id: String(data.id),
          memberId: memId,
          memberName: mem?.fullName || mem?.name || data.memberName || memId || 'Cooperative Member',
          memberEmail: mem?.email || data.memberEmail || '',
          department: mem?.department || data.department || 'General',
          staffId: memId,
          amountApproved,
          validityPeriod,
          charge,
          monthlyRemittance,
          outstandingBalance,
          amountPaidSoFar,
          monthsRemaining,
          detailedNarration: data.purpose || data.detailedNarration || 'Cooperative Credit Facility',
          ordinarySavingsSnapshot: Number(mem?.ordinarySavings ?? data.ordinarySavingsSnapshot ?? 0),
          grossSalary: Number(mem?.grossSalary ?? data.grossSalary ?? 250000),
          existingZimcoDeductions: Number(data.existingZimcoDeductions ?? 30000),
          takeHomeAfterZimco: Number(data.takeHomeAfterZimco ?? 0),
          takeHomePercentage: Number(data.takeHomePercentage ?? 0),
          reqLoanFormUrl: data.reqLoanFormUrl || '',
          reqLoanFormName: data.reqLoanFormName || '',
          hasReqLoanForm: Boolean(data.hasReqLoanForm || data.reqLoanFormUrl),
          status: uiStatus,
          referenceCode: data.referenceCode || `LN-${String(data.id).padStart(4, '0')}`,
          createdAt: data.created_at || data.createdAt || new Date().toISOString(),
          approvedAt: uiStatus !== 'pending' ? data.created_at : undefined,
          approvedBy: data.reviewed_by || undefined,
          disbursedAt: uiStatus === 'disbursed' ? data.created_at : undefined,
          disbursedBy: uiStatus === 'disbursed' ? data.reviewed_by : undefined,
          liquidatedAt: uiStatus === 'liquidated' ? data.created_at : undefined,
          rejectionReason: uiStatus === 'rejected' ? data.review_comments || 'Declined by Loan Officer' : undefined,
          rejectedBy: uiStatus === 'rejected' ? data.reviewed_by : undefined,
          updatedAt: data.created_at,
        };
      });

      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setLoans(list);
    } catch (err: any) {
      console.error('Failed to load Loan Management data from PostgreSQL:', err);
      setLoadError(err?.message || 'Unable to synchronize cooperative loan portfolio.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadLoanManagementData();

    const handleStoreUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail === 'loans' || detail === 'members' || detail === 'deductions' || detail === 'all') {
        reloadLoanManagementData();
      }
    };
    window.addEventListener('zimco:store-updated', handleStoreUpdate);
    return () => window.removeEventListener('zimco:store-updated', handleStoreUpdate);
  }, [reloadLoanManagementData]);

  // Synchronize loan repayments and outstanding balances with Bursary deduction records + session manual previews
  const synchronizedLoans = useMemo(() => {
    return loans.map((loan) => {
      const member = membersMap.get(loan.memberId) || membersMap.get(loan.memberId?.toUpperCase());
      const currentOS = Number(member?.ordinarySavings ?? loan.ordinarySavingsSnapshot ?? 0);
      const statusNorm = normalizeStatus(loan.status);

      const manualEntries = localManualRepayments[loan.id] || [];
      const manualPreviewSum = manualEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);

      if (
        statusNorm === 'disbursed' ||
        statusNorm === 'liquidated' ||
        statusNorm === 'approved' ||
        statusNorm === 'active'
      ) {
        const monthlyRecords: any[] = Array.isArray(member?.monthlySavingsRecords) ? member.monthlySavingsRecords : [];
        const totalDeductedForLoan = monthlyRecords.reduce((sum, rec) => sum + Number(rec.loanReimbursement || 0), 0);
        const totalRepayable = loan.amountApproved + loan.charge;

        const basePaid = Math.max(loan.amountPaidSoFar, totalDeductedForLoan);
        const effectivePaid = Math.min(totalRepayable, basePaid + manualPreviewSum);
        const effectiveRemaining = Math.max(0, totalRepayable - effectivePaid);
        const effectiveMonthsRemaining =
          loan.monthlyRemittance > 0 ? Math.max(0, Math.ceil(effectiveRemaining / loan.monthlyRemittance)) : 0;

        const isFullySettled = effectiveRemaining <= 0;

        return {
          ...loan,
          ordinarySavingsSnapshot: currentOS,
          amountPaidSoFar: effectivePaid,
          outstandingBalance: effectiveRemaining,
          monthsRemaining: effectiveMonthsRemaining,
          status: isFullySettled ? ('liquidated' as const) : loan.status,
          liquidatedAt: isFullySettled ? loan.liquidatedAt || new Date().toISOString() : undefined,
        };
      }

      return {
        ...loan,
        ordinarySavingsSnapshot: currentOS,
      };
    });
  }, [loans, membersMap, localManualRepayments]);

  // Keep side panel loan in sync with synchronized values
  useEffect(() => {
    if (panelLoan) {
      const found = synchronizedLoans.find((l) => l.id === panelLoan.id);
      if (found) {
        setPanelLoan(found);
      }
    }
  }, [synchronizedLoans, panelLoan?.id]);

  // Extract month-by-month repayments for a specific loan
  const getLoanRepayments = (loan: LoanRecord): RepaymentEntry[] => {
    const member = membersMap.get(loan.memberId) || membersMap.get(loan.memberId?.toUpperCase());
    const monthlyRecords: any[] = Array.isArray(member?.monthlySavingsRecords) ? member.monthlySavingsRecords : [];

    const matched: RepaymentEntry[] = monthlyRecords
      .filter((rec) => Number(rec.loanReimbursement || 0) > 0)
      .map((rec) => ({
        month: rec.month || rec.cycle || 'Monthly Deduction',
        amount: Number(rec.loanReimbursement || 0),
        date: rec.date || rec.createdAt,
        method: 'Payroll Deduction',
      }));

    const manualEntries = localManualRepayments[loan.id] || [];
    return [...matched, ...manualEntries];
  };

  // -------------------------------------------------------------
  // Data groupings for the 4 Sections
  // -------------------------------------------------------------

  // Section 2: Active loans (loans not yet fully repaid, outstandingBalance > 0)
  const activeLoans = useMemo(() => {
    return synchronizedLoans
      .filter((l) => {
        const st = normalizeStatus(l.status);
        return (st === 'disbursed' || st === 'approved' || st === 'active') && l.outstandingBalance > 0;
      })
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance);
  }, [synchronizedLoans]);

  // Section 3: Loan requests (pending or under review queue)
  const pendingRequests = useMemo(() => {
    return synchronizedLoans
      .filter((l) => {
        const st = normalizeStatus(l.status);
        return st === 'pending' || st === 'under_review';
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [synchronizedLoans]);

  // Section 4: History (loans that have been fully repaid, outstanding balance reaches zero)
  const historyLoans = useMemo(() => {
    return synchronizedLoans
      .filter((l) => {
        const st = normalizeStatus(l.status);
        return (
          st === 'liquidated' ||
          st === 'settled' ||
          st === 'completed' ||
          (st !== 'rejected' && st !== 'pending' && st !== 'under_review' && l.outstandingBalance <= 0)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime()
      );
  }, [synchronizedLoans]);

  // -------------------------------------------------------------
  // Overview Calculations
  // -------------------------------------------------------------
  const allDisbursedOrFinished = useMemo(() => {
    return synchronizedLoans.filter((l) => {
      const st = normalizeStatus(l.status);
      return st === 'disbursed' || st === 'active' || st === 'approved' || st === 'liquidated' || st === 'settled';
    });
  }, [synchronizedLoans]);

  const totalLent = useMemo(() => {
    return allDisbursedOrFinished.reduce((sum, l) => sum + l.amountApproved, 0);
  }, [allDisbursedOrFinished]);

  const totalRepaid = useMemo(() => {
    return allDisbursedOrFinished.reduce((sum, l) => sum + l.amountPaidSoFar, 0);
  }, [allDisbursedOrFinished]);

  const totalStillOwed = useMemo(() => {
    return activeLoans.reduce((sum, l) => sum + l.outstandingBalance, 0);
  }, [activeLoans]);

  const activeBorrowersCount = useMemo(() => {
    const uniqueMembers = new Set(activeLoans.map((l) => l.memberId));
    return uniqueMembers.size;
  }, [activeLoans]);

  const repaidPercentage = useMemo(() => {
    const totalPrincipalWithCharges = totalRepaid + totalStillOwed;
    if (totalPrincipalWithCharges <= 0) return 0;
    return Math.min(100, Math.round((totalRepaid / totalPrincipalWithCharges) * 100));
  }, [totalRepaid, totalStillOwed]);

  // Donut Chart Data: Repaid & Still Owed
  const donutData = useMemo(() => {
    if (totalRepaid <= 0 && totalStillOwed <= 0) return [];
    return [
      { name: 'Repaid', value: Math.round(totalRepaid), color: '#164b33' },
      { name: 'Still owed', value: Math.round(totalStillOwed), color: '#b98928' },
    ];
  }, [totalRepaid, totalStillOwed]);

  // 12 Months Repayments Chart Data
  const monthlyRepaymentsChartData = useMemo(() => {
    const months12 = getLast12Months();
    const dataMap: Record<string, number> = {};
    months12.forEach((m) => {
      dataMap[m.shortLabel] = 0;
    });

    const seenMembers = new Set<string>();
    membersMap.forEach((member) => {
      const uniqueKey = member.docId || member.id || member.memberId;
      if (uniqueKey && seenMembers.has(uniqueKey)) return;
      if (uniqueKey) seenMembers.add(uniqueKey);

      if (Array.isArray(member.monthlySavingsRecords)) {
        member.monthlySavingsRecords.forEach((rec: any) => {
          const reimb = Number(rec.loanReimbursement || 0);
          if (reimb > 0) {
            const monthStr = String(rec.month || rec.cycle || rec.date || '').toLowerCase();
            let matchedAny = false;
            for (const m of months12) {
              const fullLower = m.fullLabel.toLowerCase();
              const shortLower = m.shortLabel.toLowerCase();
              if (monthStr.includes(fullLower) || monthStr.includes(m.key) || monthStr.includes(shortLower)) {
                dataMap[m.shortLabel] = (dataMap[m.shortLabel] || 0) + reimb;
                matchedAny = true;
                break;
              }
            }
            if (!matchedAny && months12.length > 0) {
              const latest = months12[months12.length - 1];
              dataMap[latest.shortLabel] = (dataMap[latest.shortLabel] || 0) + reimb;
            }
          }
        });
      }
    });

    return months12.map((m) => ({
      month: m.shortLabel,
      amount: Math.round(dataMap[m.shortLabel] || 0),
    }));
  }, [membersMap]);

  const hasAnyRepaymentsIn12Months = useMemo(() => {
    return monthlyRepaymentsChartData.some((d) => d.amount > 0);
  }, [monthlyRepaymentsChartData]);

  // 12 Months Loans Approved Chart Data
  const monthlyApprovalsChartData = useMemo(() => {
    const months12 = getLast12Months();
    const dataMap: Record<string, number> = {};
    months12.forEach((m) => {
      dataMap[m.shortLabel] = 0;
    });

    synchronizedLoans.forEach((loan) => {
      const st = normalizeStatus(loan.status);
      if (st === 'approved' || st === 'disbursed' || st === 'active' || st === 'liquidated') {
        const approvedDate = loan.approvedAt
          ? new Date(loan.approvedAt)
          : loan.createdAt
          ? new Date(loan.createdAt)
          : null;
        if (approvedDate && !isNaN(approvedDate.getTime())) {
          const yr = approvedDate.getFullYear();
          const mo = approvedDate.getMonth();
          const matched = months12.find((m) => m.year === yr && m.monthIndex === mo);
          if (matched) {
            dataMap[matched.shortLabel] = (dataMap[matched.shortLabel] || 0) + 1;
          }
        }
      }
    });

    return months12.map((m) => ({
      month: m.shortLabel,
      count: dataMap[m.shortLabel] || 0,
    }));
  }, [synchronizedLoans]);

  const hasAnyApprovalsIn12Months = useMemo(() => {
    return monthlyApprovalsChartData.some((d) => d.count > 0);
  }, [monthlyApprovalsChartData]);

  // -------------------------------------------------------------
  // Filtering for Active Loans
  // -------------------------------------------------------------
  const filteredActiveLoans = useMemo(() => {
    const q = activeSearch.toLowerCase().trim();
    if (!q) return activeLoans;
    return activeLoans.filter(
      (l) =>
        l.memberName.toLowerCase().includes(q) ||
        l.memberId.toLowerCase().includes(q) ||
        (l.staffId && l.staffId.toLowerCase().includes(q)) ||
        (l.referenceCode && l.referenceCode.toLowerCase().includes(q))
    );
  }, [activeLoans, activeSearch]);

  // Autocomplete Suggestions for Active Loans search
  const activeSearchSuggestions = useMemo(() => {
    const q = activeSearch.toLowerCase().trim();
    if (!q) return [];
    return activeLoans
      .filter((l) => l.memberName.toLowerCase().includes(q) || l.memberId.toLowerCase().includes(q))
      .slice(0, 6);
  }, [activeLoans, activeSearch]);

  // -------------------------------------------------------------
  // Filtering for History
  // -------------------------------------------------------------
  const availableHistoryYears = useMemo(() => {
    const years = new Set<string>();
    historyLoans.forEach((l) => {
      const d = l.liquidatedAt || l.approvedAt || l.createdAt;
      if (d) {
        const yr = new Date(d).getFullYear();
        if (!isNaN(yr)) years.add(String(yr));
      }
    });
    return Array.from(years).sort().reverse();
  }, [historyLoans]);

  const filteredHistoryLoans = useMemo(() => {
    return historyLoans.filter((l) => {
      const q = historySearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        l.memberName.toLowerCase().includes(q) ||
        l.memberId.toLowerCase().includes(q) ||
        (l.referenceCode && l.referenceCode.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      if (historyYear !== 'all') {
        const d = l.liquidatedAt || l.approvedAt || l.createdAt;
        if (d) {
          const yr = String(new Date(d).getFullYear());
          if (yr !== historyYear) return false;
        } else {
          return false;
        }
      }

      return true;
    });
  }, [historyLoans, historySearch, historyYear]);

  // -------------------------------------------------------------
  // Action Handlers (Approve / Reject via PostgreSQL apiClient)
  // -------------------------------------------------------------
  const handleApproveLoan = async (loan: LoanRecord) => {
    setIsProcessingAction(true);
    setActionFeedback(null);
    try {
      const currentStaffEmail = localStorage.getItem('zimco_email') || 'loan_officer@zimco.org';
      await apiClient.loans.update(loan.id, {
        status: 'Active',
        review_comments: `Approved and disbursed by ${currentStaffEmail}`,
      });

      await reloadLoanManagementData();

      try {
        await triggerLoanNotification({
          memberId: loan.memberId,
          memberName: loan.memberName,
          memberEmail: loan.memberEmail || `${loan.memberId}@zimco.org`,
          amount: loan.amountApproved,
          status: 'Approved',
          loanId: loan.referenceCode || loan.id,
          monthlyRepayment: loan.monthlyRemittance,
        });
      } catch {}

      setActionFeedback({
        type: 'success',
        message: `Loan request for ${loan.memberName} (${formatCurrency(loan.amountApproved)}) approved and disbursed.`,
      });
    } catch (err: any) {
      console.error('Failed to approve loan:', err);
      setActionFeedback({ type: 'error', message: err.message || 'Failed to approve loan.' });
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleOpenRejectModal = (loan: LoanRecord) => {
    setRejectionModalLoan(loan);
    setRejectionReason('');
    setRejectionError(null);
  };

  const handleConfirmRejection = async () => {
    if (!rejectionModalLoan) return;
    if (!rejectionReason.trim()) {
      setRejectionError('Please provide an official reason so the member understands why.');
      return;
    }

    setIsProcessingAction(true);
    setActionFeedback(null);
    setRejectionError(null);
    try {
      await apiClient.loans.update(rejectionModalLoan.id, {
        status: 'Rejected',
        review_comments: rejectionReason.trim(),
      });

      await reloadLoanManagementData();

      try {
        await triggerLoanNotification({
          memberId: rejectionModalLoan.memberId,
          memberName: rejectionModalLoan.memberName,
          memberEmail: rejectionModalLoan.memberEmail || `${rejectionModalLoan.memberId}@zimco.org`,
          amount: rejectionModalLoan.amountApproved,
          status: 'Rejected',
          loanId: rejectionModalLoan.referenceCode || rejectionModalLoan.id,
        });
      } catch {}

      setActionFeedback({
        type: 'success',
        message: `Loan request for ${rejectionModalLoan.memberName} rejected.`,
      });
      setRejectionModalLoan(null);
    } catch (err: any) {
      console.error('Failed to record rejection:', err);
      setActionFeedback({ type: 'error', message: err.message || 'Failed to record rejection.' });
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Manual Repayment / Early Settlement Modal Handlers
  const handleOpenRepaymentModal = (loan: LoanRecord) => {
    setRepaymentModalLoan(loan);
    setRepaymentMode('installment');
    const defaultInstallment = Math.min(loan.monthlyRemittance || loan.outstandingBalance, loan.outstandingBalance);
    setRepaymentAmount(defaultInstallment > 0 ? String(Math.round(defaultInstallment * 100) / 100) : '');
    setRepaymentMethod('Bank Transfer');
    setRepaymentReference(`REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    setRepaymentDate(new Date().toISOString().slice(0, 10));
    setRepaymentNote('');
    setRepaymentFormError(null);
  };

  const handleRepaymentModeSwitch = (mode: 'installment' | 'settlement') => {
    setRepaymentMode(mode);
    setRepaymentFormError(null);
    if (!repaymentModalLoan) return;
    if (mode === 'settlement') {
      setRepaymentAmount(String(Math.round(repaymentModalLoan.outstandingBalance * 100) / 100));
    } else {
      const defaultInstallment = Math.min(
        repaymentModalLoan.monthlyRemittance || repaymentModalLoan.outstandingBalance,
        repaymentModalLoan.outstandingBalance
      );
      setRepaymentAmount(String(Math.round(defaultInstallment * 100) / 100));
    }
  };

  const handleSubmitManualRepayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repaymentModalLoan) return;

    const numericAmount = Number(repaymentAmount);
    if (!numericAmount || isNaN(numericAmount) || numericAmount <= 0) {
      setRepaymentFormError('Enter a valid repayment amount greater than ₦0.00.');
      return;
    }
    if (numericAmount > repaymentModalLoan.outstandingBalance + 0.01) {
      setRepaymentFormError(
        `Amount cannot exceed the current outstanding balance of ${formatCurrency(repaymentModalLoan.outstandingBalance)}.`
      );
      return;
    }

    const newEntry: RepaymentEntry = {
      month:
        repaymentMode === 'settlement'
          ? 'Early Settlement (Session Preview)'
          : `Manual Repayment (${repaymentMethod})`,
      amount: numericAmount,
      date: repaymentDate,
      reference: repaymentReference.trim() || undefined,
      method: repaymentMethod,
    };

    setLocalManualRepayments((prev) => ({
      ...prev,
      [repaymentModalLoan.id]: [...(prev[repaymentModalLoan.id] || []), newEntry],
    }));

    setActionFeedback({
      type: 'success',
      message: `${repaymentMode === 'settlement' ? 'Early settlement' : 'Manual repayment'} of ${formatCurrency(
        numericAmount
      )} previewed for ${repaymentModalLoan.memberName} (Ref: ${repaymentReference || 'N/A'}).`,
    });
    setRepaymentModalLoan(null);
  };

  // -------------------------------------------------------------
  // Sidebar Navigation Items
  // -------------------------------------------------------------
  const loanPortalNavItems = [
    {
      label: 'Overview',
      icon: <LayoutDashboard className="w-5 h-5 shrink-0" />,
      active: activeSection === 'overview',
      onClick: () => {
        setActiveSection('overview');
        setPanelLoan(null);
      },
    },
    {
      label: 'Active loans',
      icon: <TrendingUp className="w-5 h-5 shrink-0" />,
      active: activeSection === 'active',
      onClick: () => {
        setActiveSection('active');
        setPanelLoan(null);
      },
      badge: activeLoans.length > 0 ? activeLoans.length : undefined,
    },
    {
      label: 'Loan requests',
      icon: <Clock className="w-5 h-5 shrink-0" />,
      active: activeSection === 'requests',
      onClick: () => {
        setActiveSection('requests');
        setPanelLoan(null);
      },
      badge: pendingRequests.length > 0 ? pendingRequests.length : undefined,
    },
    {
      label: 'History',
      icon: <HistoryIcon className="w-5 h-5 shrink-0" />,
      active: activeSection === 'history',
      onClick: () => {
        setActiveSection('history');
        setPanelLoan(null);
      },
      badge: historyLoans.length > 0 ? historyLoans.length : undefined,
    },
    {
      label: 'My Profile',
      icon: <UserCircle className="w-5 h-5 shrink-0" />,
      active: activeSection === 'profile',
      onClick: () => {
        setActiveSection('profile');
        setPanelLoan(null);
      },
    },
  ];

  const { title, subtitle } = useMemo(() => {
    switch (activeSection) {
      case 'active':
        return {
          title: 'Active loans',
          subtitle: 'Members whose loans are not yet fully repaid, sorted by remaining balance',
        };
      case 'requests':
        return {
          title: 'Loan requests',
          subtitle: 'Pending credit facility applications awaiting credit review and authorization',
        };
      case 'history':
        return {
          title: 'History',
          subtitle: 'Archive of fully settled or liquidated credit facilities',
        };
      case 'profile':
        return {
          title: 'My Profile',
          subtitle: 'Manage your staff identity, security credentials, and portal permissions',
        };
      case 'overview':
      default:
        return {
          title: 'Overview',
          subtitle: 'Loan distribution, collection performance, and recent activity across the cooperative',
        };
    }
  }, [activeSection]);

  const parsedModalRepayment = Number(repaymentAmount) || 0;
  const projectedBalanceAfterRepayment = repaymentModalLoan
    ? Math.max(0, repaymentModalLoan.outstandingBalance - parsedModalRepayment)
    : 0;

  return (
    <AdminLayout portalName="Loans" title={title} subtitle={subtitle} customNavItems={loanPortalNavItems}>
      <div className="space-y-6 pb-12">
        {/* Load Error Banner */}
        {loadError && (
          <div className="p-4 rounded-2xl text-sm font-medium bg-rose-50 text-rose-900 border border-rose-200 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={reloadLoanManagementData}
              className="px-3 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Top Feedback Banner */}
        {actionFeedback && (
          <div
            className={`p-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-3 shadow-xs ${
              actionFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'bg-rose-50 text-rose-900 border border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {actionFeedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span>{actionFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              aria-label="Dismiss alert"
              className="p-1 hover:bg-black/5 rounded-lg text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ========================================================
            SECTION 1: OVERVIEW (CHARTS)
           ======================================================== */}
        {activeSection === 'overview' && (
          <div className="space-y-6 sm:space-y-8">
            {/* Row of 4 Polished KPI Cards */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 animate-pulse space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-3 w-24 bg-surface-container-high rounded" />
                      <div className="w-9 h-9 rounded-xl bg-surface-container-high" />
                    </div>
                    <div className="h-7 w-36 bg-surface-container-high rounded" />
                    <div className="h-3 w-28 bg-surface-container rounded" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* KPI 1: Total Lent */}
                <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-primary/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Total lent
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Banknote className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-xl sm:text-2xl font-black text-on-surface font-mono tabular-nums tracking-tight mt-2">
                    {formatCurrency(totalLent)}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1.5">Approved principal volume</p>
                </div>

                {/* KPI 2: Total Repaid */}
                <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-primary/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Total repaid
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/70 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-xl sm:text-2xl font-black text-emerald-800 font-mono tabular-nums tracking-tight mt-2">
                    {formatCurrency(totalRepaid)}
                  </p>
                  <p className="text-xs text-emerald-800 mt-1.5 font-medium tabular-nums">
                    {repaidPercentage}% of facility volume
                  </p>
                </div>

                {/* KPI 3: Still Owed */}
                <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-amber-600/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Still owed
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#b98928] border border-amber-200/70 flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-xl sm:text-2xl font-black text-[#b98928] font-mono tabular-nums tracking-tight mt-2">
                    {formatCurrency(totalStillOwed)}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1.5">Active amortization balance</p>
                </div>

                {/* KPI 4: Active Borrowers */}
                <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-primary/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Active borrowers
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-surface-container-low text-on-surface border border-outline-variant/60 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-xl sm:text-2xl font-black text-on-surface font-mono tabular-nums tracking-tight mt-2">
                    {activeBorrowersCount}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1.5">Members currently repaying</p>
                </div>
              </div>
            )}

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Chart 1: Repaid and still owed (Donut chart) */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs flex flex-col">
                <div className="pb-4 border-b border-outline-variant/40 mb-4">
                  <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
                    Repaid and still owed
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Proportion of lent volume recovered through payroll deductions.
                  </p>
                </div>

                {isLoading ? (
                  <div className="flex-1 min-h-[260px] flex items-center justify-center">
                    <div className="w-44 h-44 rounded-full border-[18px] border-surface-container-high animate-pulse" />
                  </div>
                ) : donutData.length === 0 ? (
                  <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-on-surface-variant text-sm font-medium gap-1.5">
                    <CreditCard className="w-8 h-8 opacity-30" />
                    <span>No loans recorded yet</span>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <div className="relative w-56 h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={donutData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={66}
                            outerRadius={92}
                            paddingAngle={3}
                            startAngle={90}
                            endAngle={-270}
                            strokeWidth={0}
                          >
                            <Cell fill="#164b33" />
                            <Cell fill="#b98928" />
                          </Pie>
                          <Tooltip
                            formatter={(val: any, name: any) => [formatCurrency(Number(val)), name]}
                            contentStyle={{
                              borderRadius: '12px',
                              fontSize: '12px',
                              border: '1px solid #e2e8f0',
                              boxShadow: '0 8px 20px -4px rgba(15, 23, 42, 0.12)',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>

                      {/* Percentage in the center */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                        <span className="font-headline font-black text-3xl text-on-surface font-mono tabular-nums leading-tight">
                          {repaidPercentage}%
                        </span>
                        <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                          Repaid
                        </span>
                      </div>
                    </div>

                    {/* Clean Legend */}
                    <div className="w-full pt-4 mt-2 border-t border-outline-variant/40 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#164b33] shrink-0" />
                        <span className="text-on-surface font-mono tabular-nums">
                          Repaid ({formatCurrencyCompact(totalRepaid)})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#b98928] shrink-0" />
                        <span className="text-on-surface font-mono tabular-nums">
                          Still owed ({formatCurrencyCompact(totalStillOwed)})
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Chart 2: Repayments received each month (Bar chart) */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs flex flex-col lg:col-span-2">
                <div className="pb-4 border-b border-outline-variant/40 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
                      Repayments received each month
                    </h2>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Monthly total loan reimbursements collected by the Bursary over the past 12 months.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-on-surface-variant shrink-0">
                    12-month window
                  </span>
                </div>

                {isLoading ? (
                  <div className="flex-1 min-h-[260px] flex items-end justify-between gap-2 px-4 pb-6 pt-8">
                    {[40, 65, 50, 80, 60, 75, 90, 55, 70, 85, 65, 95].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 bg-surface-container-high rounded-t-md animate-pulse"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                ) : !hasAnyRepaymentsIn12Months ? (
                  <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-on-surface-variant text-sm font-medium gap-1.5">
                    <TrendingUp className="w-8 h-8 opacity-30" />
                    <span>No repayments collected in the past 12 months</span>
                  </div>
                ) : (
                  <div className="flex-1 min-h-[260px] w-full pt-1">
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={monthlyRepaymentsChartData} margin={{ top: 10, right: 12, left: 4, bottom: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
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
                          formatter={(val: any) => [formatCurrency(Number(val)), 'Repayments']}
                          contentStyle={{
                            borderRadius: '12px',
                            fontSize: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 8px 20px -4px rgba(15, 23, 42, 0.12)',
                          }}
                        />
                        <Bar dataKey="amount" fill="#164b33" radius={[6, 6, 0, 0]} maxBarSize={38} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Chart 3: Loans approved each month (Bar chart) */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs flex flex-col lg:col-span-3">
                <div className="pb-4 border-b border-outline-variant/40 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
                      Loans approved each month
                    </h2>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Count of credit facilities authorized and approved in each of the last 12 months.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-on-surface-variant shrink-0">
                    Monthly volume
                  </span>
                </div>

                {isLoading ? (
                  <div className="flex-1 min-h-[220px] flex items-end justify-between gap-3 px-4 pb-6 pt-8">
                    {[30, 50, 40, 70, 45, 60, 80, 50, 65, 55, 75, 60].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 bg-surface-container-high rounded-t-md animate-pulse"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                ) : !hasAnyApprovalsIn12Months ? (
                  <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-on-surface-variant text-sm font-medium gap-1.5">
                    <Calendar className="w-8 h-8 opacity-30" />
                    <span>No loan approvals in the last 12 months</span>
                  </div>
                ) : (
                  <div className="flex-1 min-h-[220px] w-full pt-1">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={monthlyApprovalsChartData} margin={{ top: 10, right: 12, left: 4, bottom: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={{ stroke: '#cbd5e1' }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          formatter={(val: any) => [`${val} loans`, 'Approved']}
                          contentStyle={{
                            borderRadius: '12px',
                            fontSize: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 8px 20px -4px rgba(15, 23, 42, 0.12)',
                          }}
                        />
                        <Bar dataKey="count" fill="#b98928" radius={[6, 6, 0, 0]} maxBarSize={38} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            SECTION 2: ACTIVE LOANS
           ======================================================== */}
        {activeSection === 'active' && (
          <div className="space-y-6">
            {/* Search & Count Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-xl" ref={searchContainerRef}>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-on-surface-variant pointer-events-none">
                    <Search size={18} />
                  </span>
                  <input
                    type="text"
                    value={activeSearch}
                    onChange={(e) => {
                      setActiveSearch(e.target.value);
                      setActiveSearchFocused(true);
                    }}
                    onFocus={() => setActiveSearchFocused(true)}
                    placeholder="Search active loans by member name, ZIM ID, or reference..."
                    className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-surface-container-lowest border border-outline-variant/80 rounded-xl text-sm font-medium text-on-surface placeholder-on-surface-variant/70 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition shadow-xs"
                  />
                  {activeSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSearch('');
                        setActiveSearchFocused(false);
                      }}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1 cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {/* Suggestions Dropdown */}
                {activeSearchFocused && activeSearchSuggestions.length > 0 && (
                  <div className="absolute z-20 mt-1.5 w-full bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-xl overflow-hidden divide-y divide-outline-variant/40">
                    <div className="px-3.5 py-2 bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Matching active accounts
                    </div>
                    {activeSearchSuggestions.map((suggestion) => (
                      <button
                        key={suggestion.id}
                        type="button"
                        onClick={() => {
                          setActiveSearch(suggestion.memberName);
                          setActiveSearchFocused(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-primary/5 transition flex items-center justify-between gap-3 text-sm cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-on-surface truncate">{suggestion.memberName}</span>
                          <span className="font-mono text-[11px] text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20 font-semibold shrink-0">
                            {suggestion.memberId}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-bold text-[#b98928] shrink-0">
                          Owed: {formatCurrency(suggestion.outstandingBalance)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="text-xs text-on-surface-variant font-medium font-mono tabular-nums self-start sm:self-auto">
                {filteredActiveLoans.length} active {filteredActiveLoans.length === 1 ? 'facility' : 'facilities'} · Total
                owed {formatCurrency(totalStillOwed)}
              </div>
            </div>

            {/* Active loans list / table */}
            {isLoading ? (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 space-y-4">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-12 bg-surface-container-low rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredActiveLoans.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-12 text-center text-on-surface-variant space-y-2.5">
                <CreditCard className="w-10 h-10 mx-auto opacity-30" />
                <p className="text-base font-bold text-on-surface">No active loans</p>
                <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
                  {activeSearch
                    ? 'No active loan accounts match your search query.'
                    : 'All cooperative loans are fully settled or no facilities are currently active.'}
                </p>
                {activeSearch && (
                  <button
                    type="button"
                    onClick={() => setActiveSearch('')}
                    className="mt-2 px-4 py-2 rounded-xl bg-surface-container-low border border-outline-variant/60 text-xs font-bold text-on-surface hover:bg-surface-container transition cursor-pointer"
                  >
                    Reset search
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant/60 bg-surface-container-low/80 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                        <th className="py-3.5 px-5">Member & ZIM ID</th>
                        <th className="py-3.5 px-4 text-right">Amount approved</th>
                        <th className="py-3.5 px-4 text-right">Repaid so far</th>
                        <th className="py-3.5 px-4 text-right">Still owed</th>
                        <th className="py-3.5 px-4 text-right">Monthly repayment</th>
                        <th className="py-3.5 px-4 text-center">Months left</th>
                        <th className="py-3.5 px-5 text-left min-w-[155px]">Progress</th>
                        <th className="py-3.5 px-5 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/40 font-medium">
                      {filteredActiveLoans.map((loan) => {
                        const totalWithCharge = loan.amountApproved + loan.charge;
                        const pct =
                          totalWithCharge > 0
                            ? Math.min(100, Math.round((loan.amountPaidSoFar / totalWithCharge) * 100))
                            : 0;

                        return (
                          <tr
                            key={loan.id}
                            onClick={() => setPanelLoan(loan)}
                            className="hover:bg-primary/[0.03] transition-colors cursor-pointer group"
                          >
                            <td className="py-3.5 px-5">
                              <p className="font-bold text-on-surface group-hover:text-primary transition-colors">
                                {loan.memberName}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="inline-block font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface-variant border border-outline-variant/60">
                                  {loan.memberId}
                                </span>
                                <span className="text-[11px] font-mono text-on-surface-variant">
                                  {loan.referenceCode}
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-on-surface">
                              {formatCurrency(loan.amountApproved)}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-800">
                              {formatCurrency(loan.amountPaidSoFar)}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#b98928]">
                              {formatCurrency(loan.outstandingBalance)}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-on-surface-variant">
                              {formatCurrency(loan.monthlyRemittance)}
                            </td>

                            <td className="py-3.5 px-4 text-center font-mono tabular-nums font-semibold text-on-surface">
                              {loan.monthsRemaining} {loan.monthsRemaining === 1 ? 'mo' : 'mos'}
                            </td>

                            <td className="py-3.5 px-5">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-on-surface-variant mb-1">
                                <span>{pct}% repaid</span>
                              </div>
                              <div className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#164b33] rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>

                            <td className="py-3.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPanelLoan(loan);
                                }}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:bg-primary hover:text-white hover:border-primary text-on-surface text-xs font-bold transition-colors inline-flex items-center gap-1 ml-auto cursor-pointer whitespace-nowrap"
                              >
                                <span>View</span>
                                <ChevronRight size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            SECTION 3: LOAN REQUESTS
           ======================================================== */}
        {activeSection === 'requests' && (
          <div className="space-y-6">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 animate-pulse space-y-4"
                  >
                    <div className="h-6 w-56 bg-surface-container-high rounded" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="h-24 bg-surface-container-low rounded-xl" />
                      <div className="h-24 bg-surface-container-low rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-12 text-center text-on-surface-variant space-y-2">
                <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-700 opacity-60" />
                <p className="text-base font-bold text-on-surface">No pending loan requests</p>
                <p className="text-xs text-on-surface-variant">All member credit applications have been processed.</p>
              </div>
            ) : (
              <div className="space-y-5">
                {pendingRequests.map((loan) => {
                  const maxSavingsCap = loan.ordinarySavingsSnapshot * 2;
                  const passesSavingsCheck = loan.amountApproved <= maxSavingsCap;
                  const savingsUsagePct =
                    maxSavingsCap > 0 ? Math.min(100, Math.round((loan.amountApproved / maxSavingsCap) * 100)) : 100;

                  // Take-home check: gross - (existing deductions + proposed monthly remittance) >= 30% of gross
                  const gross = loan.grossSalary || 250000;
                  const existing = loan.existingZimcoDeductions || 30000;
                  const totalPostDeductions = existing + loan.monthlyRemittance;
                  const netTakeHome = gross - totalPostDeductions;
                  const takeHomePct = gross > 0 ? (netTakeHome / gross) * 100 : 0;
                  const passesTakeHomeCheck = takeHomePct >= 30;
                  const boundedTakeHomeBar = Math.max(0, Math.min(100, Math.round(takeHomePct)));

                  return (
                    <div
                      key={loan.id}
                      className="bg-surface-container-lowest border border-outline-variant/70 rounded-2xl p-6 shadow-xs space-y-5"
                    >
                      {/* Top Row: Applicant name & requested amount */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant/40 pb-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h2 className="font-headline font-bold text-lg sm:text-xl text-on-surface">
                              {loan.memberName}
                            </h2>
                            <span className="font-mono text-xs font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-md border border-primary/20">
                              {loan.memberId}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-on-surface-variant flex-wrap">
                            <span>{loan.department || 'General Member'}</span>
                            <span aria-hidden="true">·</span>
                            <span>Ref {loan.referenceCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Requested{' '}
                              {new Date(loan.createdAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>

                        <div className="sm:text-right shrink-0">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant block">
                            Requested amount
                          </span>
                          <span className="text-2xl font-black text-on-surface font-mono tabular-nums">
                            {formatCurrency(loan.amountApproved)}
                          </span>
                          <span className="text-xs text-on-surface-variant font-mono tabular-nums block mt-0.5">
                            {loan.validityPeriod} mos · {formatCurrency(loan.monthlyRemittance)}/mo
                          </span>
                        </div>
                      </div>

                      {/* Eligibility Verification Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* 1. Ordinary Savings Rule Check (2x max) */}
                        <div
                          className={`p-4 rounded-xl border ${
                            passesSavingsCheck
                              ? 'bg-emerald-50/60 border-emerald-200/90'
                              : 'bg-rose-50/60 border-rose-200/90'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-on-surface">
                              Ordinary Savings (2× max)
                            </span>
                            {passesSavingsCheck ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300/80 whitespace-nowrap">
                                <Check size={12} />
                                <span>Eligible · Within limit</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-900 border border-rose-300/80 whitespace-nowrap">
                                <AlertTriangle size={12} />
                                <span>Failed · Exceeds 2×</span>
                              </span>
                            )}
                          </div>

                          <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mb-3 border border-black/5">
                            <div
                              className={`h-full rounded-full transition-all ${
                                passesSavingsCheck ? 'bg-emerald-700' : 'bg-rose-600'
                              }`}
                              style={{ width: `${savingsUsagePct}%` }}
                            />
                          </div>

                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between text-on-surface-variant">
                              <span>Current Ordinary Savings</span>
                              <strong className="font-mono tabular-nums text-on-surface">
                                {formatCurrency(loan.ordinarySavingsSnapshot)}
                              </strong>
                            </div>
                            <div className="flex justify-between text-on-surface-variant">
                              <span>Maximum 2× borrowing limit</span>
                              <strong className="font-mono tabular-nums text-on-surface">
                                {formatCurrency(maxSavingsCap)}
                              </strong>
                            </div>
                          </div>
                        </div>

                        {/* 2. Take-Home Pay Rule Check (>= 30%) */}
                        <div
                          className={`p-4 rounded-xl border ${
                            passesTakeHomeCheck
                              ? 'bg-emerald-50/60 border-emerald-200/90'
                              : 'bg-rose-50/60 border-rose-200/90'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-on-surface">
                              Take-Home Pay (≥30%)
                            </span>
                            {passesTakeHomeCheck ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300/80 font-mono tabular-nums whitespace-nowrap">
                                <Check size={12} />
                                <span>Eligible · {takeHomePct.toFixed(1)}%</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-900 border border-rose-300/80 font-mono tabular-nums whitespace-nowrap">
                                <AlertTriangle size={12} />
                                <span>Below 30% · {takeHomePct.toFixed(1)}%</span>
                              </span>
                            )}
                          </div>

                          <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mb-3 border border-black/5">
                            <div
                              className={`h-full rounded-full transition-all ${
                                passesTakeHomeCheck ? 'bg-emerald-700' : 'bg-rose-600'
                              }`}
                              style={{ width: `${boundedTakeHomeBar}%` }}
                            />
                          </div>

                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between text-on-surface-variant">
                              <span>Gross monthly salary</span>
                              <strong className="font-mono tabular-nums text-on-surface">{formatCurrency(gross)}</strong>
                            </div>
                            <div className="flex justify-between text-on-surface-variant">
                              <span>Projected net take-home</span>
                              <strong className="font-mono tabular-nums text-on-surface">
                                {formatCurrency(netTakeHome)}
                              </strong>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Purpose Narration & Attached Documents */}
                      <div className="bg-surface-container-low/80 p-4 rounded-xl border border-outline-variant/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1 min-w-0">
                          {loan.detailedNarration && (
                            <p className="text-on-surface-variant truncate">
                              <strong className="text-on-surface">Purpose:</strong> {loan.detailedNarration}
                            </p>
                          )}
                          <div className="flex items-center gap-2 text-on-surface">
                            <Paperclip size={14} className="text-on-surface-variant shrink-0" />
                            <span className="font-bold">Attached document:</span>
                            {loan.hasReqLoanForm ? (
                              <span className="text-on-surface-variant font-medium truncate max-w-xs">
                                {loan.reqLoanFormName || 'Signed loan application form on file'}
                              </span>
                            ) : (
                              <span className="text-amber-800 font-medium">No document uploaded</span>
                            )}
                          </div>
                        </div>

                        {loan.hasReqLoanForm && loan.reqLoanFormUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setDocumentModal({
                                url: loan.reqLoanFormUrl!,
                                name: loan.reqLoanFormName || 'Signed loan form',
                              })
                            }
                            className="min-h-[38px] px-3.5 py-1.5 bg-surface-container-lowest border border-outline-variant/80 rounded-xl text-xs font-bold text-on-surface hover:bg-surface-container transition inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
                          >
                            <Eye size={14} />
                            <span>View document</span>
                          </button>
                        )}
                      </div>

                      {/* Action buttons (Approve / Reject) */}
                      <div className="flex items-center justify-end gap-3 pt-1">
                        <button
                          type="button"
                          disabled={isProcessingAction}
                          onClick={() => handleOpenRejectModal(loan)}
                          className="min-h-[42px] px-5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-sm font-bold transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          Reject
                        </button>

                        <button
                          type="button"
                          disabled={isProcessingAction}
                          onClick={() => handleApproveLoan(loan)}
                          className="min-h-[42px] px-6 py-2 rounded-xl bg-[#164b33] hover:bg-[#0d3b2c] text-white text-sm font-bold transition shadow-xs cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <Check size={16} />
                          <span>{isProcessingAction ? 'Authorizing...' : 'Approve & Disburse'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            SECTION 4: HISTORY
           ======================================================== */}
        {activeSection === 'history' && (
          <div className="space-y-6">
            {/* Search Bar & Year Filter Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-xl">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-on-surface-variant pointer-events-none">
                  <Search size={18} />
                </span>
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search settled history by member name, ZIM ID, or reference..."
                  className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-surface-container-lowest border border-outline-variant/80 rounded-xl text-xs sm:text-sm font-medium text-on-surface placeholder-on-surface-variant/70 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition shadow-xs"
                />
                {historySearch && (
                  <button
                    type="button"
                    onClick={() => setHistorySearch('')}
                    aria-label="Clear history search"
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-on-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Year Selector */}
              <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
                <span className="text-xs text-on-surface-variant font-mono tabular-nums">
                  {filteredHistoryLoans.length} {filteredHistoryLoans.length === 1 ? 'record' : 'records'}
                </span>
                {availableHistoryYears.length > 0 && (
                  <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/80 rounded-xl px-3 py-1.5 shadow-xs">
                    <Calendar size={14} className="text-on-surface-variant shrink-0" />
                    <label htmlFor="history-year-filter" className="text-xs font-bold text-on-surface-variant">
                      Year:
                    </label>
                    <select
                      id="history-year-filter"
                      value={historyYear}
                      onChange={(e) => setHistoryYear(e.target.value)}
                      className="bg-transparent text-xs sm:text-sm font-bold text-on-surface outline-none cursor-pointer pr-1"
                    >
                      <option value="all">All years</option>
                      {availableHistoryYears.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* History Table */}
            {isLoading ? (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 space-y-4">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-12 bg-surface-container-low rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredHistoryLoans.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-12 text-center text-on-surface-variant space-y-2">
                <HistoryIcon className="w-10 h-10 mx-auto opacity-30" />
                <p className="text-base font-bold text-on-surface">No completed loans yet</p>
                <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
                  {historySearch || historyYear !== 'all'
                    ? 'No settled loans match your current filter.'
                    : 'Loans move here automatically when their outstanding balance reaches zero.'}
                </p>
              </div>
            ) : (
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant/60 bg-surface-container-low/80 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                        <th className="py-3.5 px-5">Member & ZIM ID</th>
                        <th className="py-3.5 px-4 text-right">Amount approved</th>
                        <th className="py-3.5 px-4 text-right">Total repaid</th>
                        <th className="py-3.5 px-4 text-center">Date approved</th>
                        <th className="py-3.5 px-4 text-center">Date completed</th>
                        <th className="py-3.5 px-4 text-center">Months taken</th>
                        <th className="py-3.5 px-5 text-right">Repayment record</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/40 font-medium">
                      {filteredHistoryLoans.map((loan) => {
                        const totalRepaidWithCharge = loan.amountApproved + loan.charge;
                        const approvedDateStr = loan.approvedAt
                          ? new Date(loan.approvedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : 'Recorded';
                        const completedDateStr = loan.liquidatedAt
                          ? new Date(loan.liquidatedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : 'Settled';

                        return (
                          <tr
                            key={loan.id}
                            onClick={() => setPanelLoan(loan)}
                            className="hover:bg-primary/[0.03] transition-colors cursor-pointer group"
                          >
                            <td className="py-3.5 px-5">
                              <p className="font-bold text-on-surface group-hover:text-primary transition-colors">
                                {loan.memberName}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="inline-block font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface-variant border border-outline-variant/60">
                                  {loan.memberId}
                                </span>
                                <span className="text-[11px] font-mono text-on-surface-variant">
                                  {loan.referenceCode}
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-on-surface">
                              {formatCurrency(loan.amountApproved)}
                            </td>

                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-800">
                              {formatCurrency(totalRepaidWithCharge)}
                            </td>

                            <td className="py-3.5 px-4 text-center text-xs text-on-surface-variant font-mono tabular-nums">
                              {approvedDateStr}
                            </td>

                            <td className="py-3.5 px-4 text-center text-xs text-emerald-800 font-semibold font-mono tabular-nums">
                              {completedDateStr}
                            </td>

                            <td className="py-3.5 px-4 text-center font-mono tabular-nums font-semibold text-on-surface">
                              {loan.validityPeriod} mos
                            </td>

                            <td className="py-3.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPanelLoan(loan);
                                }}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:bg-primary hover:text-white hover:border-primary text-on-surface text-xs font-bold transition-colors inline-flex items-center gap-1 ml-auto cursor-pointer whitespace-nowrap"
                              >
                                <span>Record</span>
                                <ChevronRight size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            SECTION 5: MY PROFILE
           ======================================================== */}
        {activeSection === 'profile' && <StaffProfile />}
      </div>

      {/* ========================================================
          SLIDE-OVER LOAN DETAIL DRAWER
          Used for both Active Loans and History
         ======================================================== */}
      {panelLoan &&
        (() => {
          const totalWithCharge = panelLoan.amountApproved + panelLoan.charge;
          const repaymentPct =
            totalWithCharge > 0 ? Math.min(100, Math.round((panelLoan.amountPaidSoFar / totalWithCharge) * 100)) : 0;
          const isSettled = panelLoan.outstandingBalance <= 0 || normalizeStatus(panelLoan.status) === 'liquidated';
          const repaymentsList = getLoanRepayments(panelLoan);

          return (
            <div
              className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
              role="dialog"
              aria-modal="true"
              aria-label="Loan facility details"
              onClick={() => setPanelLoan(null)}
            >
              <div
                className="w-full max-w-lg bg-surface-container-lowest h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 border-l border-outline-variant/60"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Drawer Header */}
                <div className="px-6 py-5 border-b border-outline-variant/50 flex items-center justify-between gap-3 bg-surface-container-lowest">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-headline font-bold text-lg sm:text-xl text-on-surface truncate">
                        {panelLoan.memberName}
                      </h2>
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 shrink-0">
                        {panelLoan.memberId}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant font-mono mt-0.5">
                      {panelLoan.referenceCode} · {panelLoan.department || 'General'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPanelLoan(null)}
                    className="min-h-[40px] min-w-[40px] p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Close panel"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                  {/* Status & Amortization Progress */}
                  <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/60 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                        Amortization Progress
                      </span>
                      {isSettled ? (
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300/80 rounded-lg text-xs font-bold inline-flex items-center gap-1.5">
                          <CheckCircle2 size={13} />
                          <span>Fully repaid</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300/80 rounded-lg text-xs font-bold inline-flex items-center gap-1.5">
                          <Clock size={13} />
                          <span>In repayment · {panelLoan.monthsRemaining} mos left</span>
                        </span>
                      )}
                    </div>

                    <div className="w-full h-2.5 bg-surface-container-high rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#164b33] rounded-full transition-all duration-300"
                        style={{ width: `${repaymentPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-emerald-800 font-bold">{repaymentPct}% recovered</span>
                      <span className="text-on-surface-variant">
                        {formatCurrency(panelLoan.amountPaidSoFar)} / {formatCurrency(totalWithCharge)}
                      </span>
                    </div>
                  </div>

                  {/* Action Button for Active Loans: Record Manual Repayment / Early Settlement */}
                  {!isSettled && (
                    <button
                      type="button"
                      onClick={() => handleOpenRepaymentModal(panelLoan)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#164b33] hover:bg-[#0d3b2c] text-white text-xs sm:text-sm font-bold transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <PlusCircle size={16} />
                      <span>Record Manual Repayment / Early Settlement</span>
                    </button>
                  )}

                  {/* Facility Figures Grid */}
                  <div className="space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">
                      Facility summary
                    </span>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/60">
                        <span className="text-[11px] text-on-surface-variant block font-medium">Amount approved</span>
                        <strong className="font-mono tabular-nums text-on-surface text-base">
                          {formatCurrency(panelLoan.amountApproved)}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/60">
                        <span className="text-[11px] text-on-surface-variant block font-medium">Admin charge</span>
                        <strong className="font-mono tabular-nums text-on-surface text-base">
                          {formatCurrency(panelLoan.charge)}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/60">
                        <span className="text-[11px] text-on-surface-variant block font-medium">Total repayable</span>
                        <strong className="font-mono tabular-nums text-on-surface text-base">
                          {formatCurrency(totalWithCharge)}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/60">
                        <span className="text-[11px] text-on-surface-variant block font-medium">
                          Monthly remittance
                        </span>
                        <strong className="font-mono tabular-nums text-emerald-800 text-base">
                          {formatCurrency(panelLoan.monthlyRemittance)}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200/80">
                        <span className="text-[11px] text-emerald-900/75 block font-medium">Amount repaid</span>
                        <strong className="font-mono tabular-nums text-emerald-800 text-base">
                          {formatCurrency(panelLoan.amountPaidSoFar)}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-amber-50/50 rounded-xl border border-amber-200/80">
                        <span className="text-[11px] text-amber-900/75 block font-medium">Still owed</span>
                        <strong className="font-mono tabular-nums text-[#b98928] text-base">
                          {formatCurrency(panelLoan.outstandingBalance)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Repayment Progress Timeline */}
                  <div className="space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant block">
                      Repayment progress timeline
                    </span>

                    <div className="p-4 rounded-2xl bg-surface-container-low/60 border border-outline-variant/50 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Check size={12} />
                        </div>
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="font-bold text-on-surface">Application submitted</p>
                          <p className="text-on-surface-variant font-mono mt-0.5">
                            {new Date(panelLoan.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                          <ShieldCheck size={12} />
                        </div>
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="font-bold text-on-surface">Approved & disbursed</p>
                          <p className="text-on-surface-variant font-mono mt-0.5">
                            {panelLoan.approvedAt
                              ? new Date(panelLoan.approvedAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : 'Authorized by Credit Committee'}
                            {panelLoan.validityPeriod ? ` · ${panelLoan.validityPeriod} months tenure` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                            isSettled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isSettled ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                        </div>
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="font-bold text-on-surface">
                            {isSettled
                              ? 'Facility fully liquidated'
                              : `Active amortization (${repaymentsList.length} deduction${
                                  repaymentsList.length === 1 ? '' : 's'
                                } logged)`}
                          </p>
                          <p className="text-on-surface-variant font-mono mt-0.5">
                            {isSettled
                              ? panelLoan.liquidatedAt
                                ? `Settled on ${new Date(panelLoan.liquidatedAt).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })}`
                                : 'Zero balance verified'
                              : `${panelLoan.monthsRemaining} monthly cycle${
                                  panelLoan.monthsRemaining === 1 ? '' : 's'
                                } remaining`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Month-by-month List of Repayments */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-headline font-bold text-base text-on-surface">
                        Month-by-month repayments
                      </h3>
                      <span className="text-xs text-on-surface-variant font-mono tabular-nums">
                        {repaymentsList.length} recorded
                      </span>
                    </div>

                    {repaymentsList.length === 0 ? (
                      <div className="p-6 bg-surface-container-low border border-outline-variant/60 rounded-2xl text-center text-on-surface-variant space-y-1">
                        <p className="text-sm font-semibold text-on-surface">No repayments recorded yet</p>
                        <p className="text-xs text-on-surface-variant">
                          Deductions posted by the Bursary or recorded manually will appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="border border-outline-variant/60 rounded-2xl overflow-hidden divide-y divide-outline-variant/40">
                        {repaymentsList.map((rep, idx) => (
                          <div key={idx} className="p-3.5 bg-surface-container-lowest flex items-center justify-between text-sm">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-xs font-bold font-mono flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-on-surface text-xs sm:text-sm truncate">{rep.month}</p>
                                {(rep.date || rep.reference) && (
                                  <p className="text-[11px] text-on-surface-variant font-mono truncate">
                                    {[rep.date, rep.reference].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums font-bold text-emerald-800 text-sm shrink-0 ml-2">
                              {formatCurrency(rep.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Drawer Footer */}
                <div className="px-6 py-3.5 bg-surface-container-low border-t border-outline-variant/50 text-xs text-on-surface-variant flex items-center justify-between gap-2">
                  <span>Ledger synchronized with ZIMCO PostgreSQL records</span>
                  <button
                    type="button"
                    onClick={() => setPanelLoan(null)}
                    className="font-bold text-on-surface hover:text-primary transition cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* ========================================================
          MANUAL REPAYMENT / EARLY SETTLEMENT MODAL
         ======================================================== */}
      {repaymentModalLoan && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="Record manual repayment or early settlement"
          onClick={() => setRepaymentModalLoan(null)}
        >
          <form
            onSubmit={handleSubmitManualRepayment}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-outline-variant/80 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-outline-variant/40 pb-4">
              <div>
                <h2 className="font-headline font-bold text-lg text-on-surface flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-primary" />
                  <span>Record Manual Repayment</span>
                </h2>
                <p className="text-xs text-on-surface-variant font-mono mt-0.5">
                  {repaymentModalLoan.memberName} · {repaymentModalLoan.memberId} · Owed{' '}
                  {formatCurrency(repaymentModalLoan.outstandingBalance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRepaymentModalLoan(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Segmented Mode Selector */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-surface-container-low rounded-xl border border-outline-variant/50">
              <button
                type="button"
                onClick={() => handleRepaymentModeSwitch('installment')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                  repaymentMode === 'installment'
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Manual Installment
              </button>
              <button
                type="button"
                onClick={() => handleRepaymentModeSwitch('settlement')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                  repaymentMode === 'settlement'
                    ? 'bg-surface-container-lowest text-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Full Early Settlement
              </button>
            </div>

            {repaymentFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{repaymentFormError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="manual-repayment-amount" className="block text-xs font-bold text-on-surface mb-1.5">
                  Amount (₦)
                </label>
                <input
                  id="manual-repayment-amount"
                  type="number"
                  step="0.01"
                  min="1"
                  max={repaymentModalLoan.outstandingBalance}
                  required
                  value={repaymentAmount}
                  onChange={(e) => {
                    setRepaymentAmount(e.target.value);
                    setRepaymentFormError(null);
                  }}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-surface-container-low border border-outline-variant/80 rounded-xl text-sm font-mono tabular-nums font-bold text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>

              <div>
                <label htmlFor="manual-repayment-method" className="block text-xs font-bold text-on-surface mb-1.5">
                  Payment Channel
                </label>
                <select
                  id="manual-repayment-method"
                  value={repaymentMethod}
                  onChange={(e) => setRepaymentMethod(e.target.value as any)}
                  className="w-full min-h-[42px] px-3 py-2 bg-surface-container-low border border-outline-variant/80 rounded-xl text-xs sm:text-sm font-semibold text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none cursor-pointer"
                >
                  <option value="Bank Transfer">Bank Transfer / Teller</option>
                  <option value="Payroll Adjustment">Payroll Adjustment</option>
                  <option value="Cash at Secretariat">Cash at Secretariat</option>
                </select>
              </div>

              <div>
                <label htmlFor="manual-repayment-ref" className="block text-xs font-bold text-on-surface mb-1.5">
                  Receipt / Bank Reference
                </label>
                <input
                  id="manual-repayment-ref"
                  type="text"
                  value={repaymentReference}
                  onChange={(e) => setRepaymentReference(e.target.value)}
                  placeholder="e.g. REC-2026-8412"
                  className="w-full min-h-[42px] px-3.5 py-2 bg-surface-container-low border border-outline-variant/80 rounded-xl text-xs sm:text-sm font-mono text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>

              <div>
                <label htmlFor="manual-repayment-date" className="block text-xs font-bold text-on-surface mb-1.5">
                  Value Date
                </label>
                <input
                  id="manual-repayment-date"
                  type="date"
                  value={repaymentDate}
                  onChange={(e) => setRepaymentDate(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-surface-container-low border border-outline-variant/80 rounded-xl text-xs sm:text-sm font-mono text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="manual-repayment-note" className="block text-xs font-bold text-on-surface mb-1.5">
                Officer Note (Optional)
              </label>
              <input
                id="manual-repayment-note"
                type="text"
                value={repaymentNote}
                onChange={(e) => setRepaymentNote(e.target.value)}
                placeholder="Verification remark or teller slip details..."
                className="w-full min-h-[42px] px-3.5 py-2 bg-surface-container-low border border-outline-variant/80 rounded-xl text-xs sm:text-sm text-on-surface focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            {/* Live Balance Projection */}
            <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 flex items-center justify-between text-xs">
              <span className="text-on-surface-variant font-medium">Projected remaining balance</span>
              <strong
                className={`font-mono tabular-nums text-sm ${
                  projectedBalanceAfterRepayment === 0 ? 'text-emerald-800' : 'text-on-surface'
                }`}
              >
                {formatCurrency(projectedBalanceAfterRepayment)}
                {projectedBalanceAfterRepayment === 0 ? ' (Liquidated)' : ''}
              </strong>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setRepaymentModalLoan(null)}
                className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-bold text-on-surface-variant hover:bg-surface-container-low transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-6 py-2 rounded-xl bg-[#164b33] hover:bg-[#0d3b2c] text-white text-sm font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-2"
              >
                <Check size={16} />
                <span>{repaymentMode === 'settlement' ? 'Confirm Early Settlement' : 'Record Payment'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================
          REJECTION MODAL WITH REQUIRED REASON
         ======================================================== */}
      {rejectionModalLoan && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="Reject loan request"
          onClick={() => setRejectionModalLoan(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-outline-variant/80 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-headline font-bold text-lg text-on-surface">Reject loan request</h2>
                <p className="text-xs text-on-surface-variant font-mono mt-0.5">
                  {rejectionModalLoan.memberName} ({rejectionModalLoan.memberId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectionModalLoan(null)}
                aria-label="Close rejection modal"
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-on-surface-variant">
              Please enter the official reason for declining this application. The member will see this reason in their
              portal.
            </p>

            {/* Preset reasons */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider block">
                Common reasons
              </span>
              <div className="space-y-1.5">
                {[
                  'Requested amount exceeds twice Ordinary Savings ceiling.',
                  'Monthly deduction breaches 30% minimum take-home salary threshold.',
                  'Attached loan application paperwork is incomplete or unverified.',
                  'Existing outstanding obligations must be regularized first.',
                ].map((reason, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setRejectionReason(reason);
                      setRejectionError(null);
                    }}
                    className="w-full text-left text-xs p-2.5 rounded-xl border border-outline-variant/70 hover:border-primary/50 hover:bg-primary/5 text-on-surface transition cursor-pointer"
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            {rejectionError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{rejectionError}</span>
              </div>
            )}

            {/* Custom Reason Input */}
            <div className="space-y-1.5">
              <label htmlFor="rejection-reason" className="block text-xs font-bold text-on-surface">
                Reason description
              </label>
              <textarea
                id="rejection-reason"
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => {
                  setRejectionReason(e.target.value);
                  if (e.target.value.trim()) setRejectionError(null);
                }}
                placeholder="State the specific reason for rejecting this loan request..."
                className="w-full p-3 bg-surface-container-low border border-outline-variant/80 rounded-xl text-sm text-on-surface outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setRejectionModalLoan(null)}
                className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-bold text-on-surface-variant hover:bg-surface-container-low transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessingAction || !rejectionReason.trim()}
                onClick={handleConfirmRejection}
                className="min-h-[42px] px-6 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-bold transition cursor-pointer disabled:opacity-50"
              >
                {isProcessingAction ? 'Processing...' : 'Confirm rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          ATTACHED DOCUMENT PREVIEW MODAL
         ======================================================== */}
      {documentModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="Attached loan document preview"
          onClick={() => setDocumentModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-outline-variant/80 overflow-hidden"
          >
            <div className="p-5 border-b border-outline-variant/50 flex items-center justify-between">
              <div>
                <h3 className="font-headline font-bold text-base text-on-surface">Attached loan document</h3>
                <p className="text-xs text-on-surface-variant font-mono mt-0.5">{documentModal.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setDocumentModal(null)}
                aria-label="Close preview"
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto flex items-center justify-center bg-surface-container-low">
              {documentModal.url.startsWith('data:image') || documentModal.url.match(/\.(jpg|jpeg|png|webp)/i) ? (
                <img
                  src={documentModal.url}
                  alt={documentModal.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[60vh] max-w-full object-contain rounded-xl shadow-md border border-outline-variant/60"
                />
              ) : (
                <div className="p-8 text-center bg-surface-container-lowest rounded-2xl shadow-sm border border-outline-variant/60 space-y-4">
                  <FileText className="w-12 h-12 text-primary mx-auto" />
                  <div>
                    <p className="font-bold text-on-surface text-sm">{documentModal.name}</p>
                    <p className="text-xs text-on-surface-variant mt-1">Application form attachment</p>
                  </div>
                  <a
                    href={documentModal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#164b33] text-white rounded-xl text-xs font-bold hover:bg-[#0d3b2c] transition"
                  >
                    <span>Open in new window</span>
                    <ExternalLink size={14} />
                  </a>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-outline-variant/50 bg-surface-container-lowest flex justify-end">
              <button
                type="button"
                onClick={() => setDocumentModal(null)}
                className="px-5 py-2 bg-surface-container-low hover:bg-surface-container text-on-surface font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}