import React, { useState, useEffect, useRef } from 'react';
import { 
  CreditCard, 
  ShieldCheck, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  Calendar, 
  TrendingUp, 
  X, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Upload, 
  Paperclip, 
  Calculator, 
  Info,
  DollarSign,
  Award,
  RefreshCw
} from 'lucide-react';
import { apiClient } from '../../lib/apiClient';
import { SearchableSelect } from '../shared/SearchableSelect';
import { COOPERATIVE_LOAN_PURPOSES, LOAN_DURATION_OPTIONS } from '../../lib/selectOptions';

const MEMBER_LOAN_PURPOSE_OPTIONS = [
  { value: 'Personal / Household Development', label: 'Personal / Household Development' },
  { value: 'Housing / Renovation', label: 'Housing / Renovation' },
  { value: 'Medical / Emergency', label: 'Medical / Emergency' },
  { value: 'Small Business / Agribusiness', label: 'Small Scale Agribusiness' },
  ...COOPERATIVE_LOAN_PURPOSES.filter(
    (p) => p.value !== 'Other' && p.value !== 'Medical Emergency'
  ),
  { value: 'Other', label: 'Other' },
];

interface MemberLoansTabProps {
  memberData: any;
  onOpenHelpdesk: () => void;
  onViewClearanceCertificate?: () => void;
}

export const MemberLoansTab: React.FC<MemberLoansTabProps> = ({
  memberData,
  onOpenHelpdesk,
  onViewClearanceCertificate,
}) => {
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  
  // Application Form State
  const [loanAmount, setLoanAmount] = useState('');
  const [loanTenure, setLoanTenure] = useState('12');
  const [loanPurpose, setLoanPurpose] = useState('Personal / Household Development');
  const [loanNarration, setLoanNarration] = useState('');
  const [grossSalaryInput, setGrossSalaryInput] = useState<string>(() => {
    return memberData?.grossSalary ? String(memberData.grossSalary) : '250000';
  });
  
  // Document upload state (Req./Loan Form requirement)
  const [uploadedFile, setUploadedFile] = useState<{ name: string; size: number; dataUrl?: string } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [applyState, setApplyState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message?: string }>({ status: 'idle' });
  const [memberLoans, setMemberLoans] = useState<any[]>([]);
  const [isLoadingLoans, setIsLoadingLoans] = useState(true);
  const [loansError, setLoansError] = useState<string | null>(null);

  const memberId = memberData?.id || memberData?.memberId || localStorage.getItem('zimco_id') || '';
  const memberEmail = memberData?.email || localStorage.getItem('zimco_email') || '';
  const currentUid = memberData?.uid || localStorage.getItem('zimco_doc_id') || memberId;
  const os = Number(memberData?.ordinarySavings || 0);
  const maxLoanEligible = 2 * os;
  const outstandingLoans = Number(memberData?.outstandingLoans || 0);
  const activeUnsettledLoan = memberLoans.find((loan) => {
    const status = String(loan.status || '').toLowerCase().trim();
    const balance = Number(loan.outstandingBalance ?? loan.outstanding_balance ?? 0);
    if (['rejected', 'declined', 'cancelled', 'canceled', 'liquidated', 'paid', 'settled'].includes(status)) {
      return false;
    }
    if (['pending', 'under review', 'approved', 'disbursed', 'active'].includes(status)) {
      return true;
    }
    return balance > 0;
  });
  const hasActiveLoan = outstandingLoans > 0 || Boolean(activeUnsettledLoan);
  const availableCredit = hasActiveLoan ? 0 : Math.max(0, maxLoanEligible - outstandingLoans);

  // Compute member's current active monthly deductions across all 5 categories
  const existingZimcoMonthlyDeductions = (() => {
    if (Array.isArray(memberData?.monthlySavingsRecords) && memberData.monthlySavingsRecords.length > 0) {
      const recent = memberData.monthlySavingsRecords[memberData.monthlySavingsRecords.length - 1];
      const sum = (Number(recent.ordinarySavings) || 0) +
                  (Number(recent.specialSavings) || 0) +
                  (Number(recent.investment) || 0) +
                  (Number(recent.muslimCommunity) || 0) +
                  (Number(recent.loanReimbursement) || 0);
      if (sum > 0) return sum;
    }
    return 30000;
  })();

  const fetchMemberLoans = async () => {
    if (!memberId && !currentUid && !memberEmail) {
      setIsLoadingLoans(false);
      return;
    }
    setIsLoadingLoans(true);
    setLoansError(null);

    try {
      const cleanMemId = (memberId || '').toUpperCase();
      const cleanEmail = (memberEmail || '').toLowerCase();
      const allLoans = await apiClient.loans.list();
      const fetched = (Array.isArray(allLoans) ? allLoans : []).filter(
        (l: any) =>
          (cleanMemId && (l.memberId || '').toUpperCase() === cleanMemId) ||
          (currentUid && (l.uid || '') === currentUid) ||
          (cleanEmail && (l.memberEmail || '').toLowerCase() === cleanEmail)
      );

      fetched.sort((a: any, b: any) => {
        const dateA = new Date(a.createdAt || 0).getTime();
        const dateB = new Date(b.createdAt || 0).getTime();
        return dateB - dateA;
      });

      setMemberLoans(fetched);
    } catch (err: any) {
      console.error('Failed to load member loans:', err);
      setLoansError(err?.message || 'Unable to load loan facilities from server.');
    } finally {
      setIsLoadingLoans(false);
    }
  };

  // Fetch member's loan applications via apiClient
  useEffect(() => {
    fetchMemberLoans();

    const handleStoreUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail === 'loans' || detail === 'all') {
        fetchMemberLoans();
      }
    };
    window.addEventListener('zimco:store-updated', handleStoreUpdate);
    return () => window.removeEventListener('zimco:store-updated', handleStoreUpdate);
  }, [memberId, currentUid, memberEmail]);

  const formatCurrency = (val: number) => {
    return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Handle File Upload for Req./Loan Form (click or drop)
  const processSelectedFile = (file?: File) => {
    setUploadError('');
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Document exceeds 5MB size limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedFile({
        name: file.name,
        size: file.size,
        dataUrl: reader.result as string
      });
    };
    reader.onerror = () => {
      setUploadError('Failed to read file. Please try another document.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processSelectedFile(e.target.files?.[0]);
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    processSelectedFile(e.dataTransfer.files?.[0]);
  };

  // Live Calculations for Application Modal
  const requestedPrincipal = parseFloat(loanAmount) || 0;
  const tenureMonths = parseInt(loanTenure, 10) || 12;
  const chargeAmount = requestedPrincipal * 0.05; // 5% standard cooperative charge
  const totalRepayable = requestedPrincipal + chargeAmount;
  const calculatedMonthlyRemittance = tenureMonths > 0 ? totalRepayable / tenureMonths : 0;
  
  const enteredGross = parseFloat(grossSalaryInput) || 0;
  const totalPostLoanZimco = existingZimcoMonthlyDeductions + calculatedMonthlyRemittance;
  const takeHomeAfterZimco = enteredGross - totalPostLoanZimco;
  const takeHomePercent = enteredGross > 0 ? (takeHomeAfterZimco / enteredGross) * 100 : 0;
  const passes30PercentRule = takeHomePercent >= 30;
  const passes2xCap = requestedPrincipal <= maxLoanEligible;

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyState({ status: 'idle' });

    if (hasActiveLoan) {
      setApplyState({
        status: 'error',
        message: outstandingLoans > 0
          ? `You cannot apply for a new loan while you have an outstanding balance of ${formatCurrency(outstandingLoans)}. Please clear your existing debt first.`
          : 'You already have an active or pending loan application. Please settle or resolve it before applying again.',
      });
      return;
    }

    if (requestedPrincipal <= 0) {
      setApplyState({ status: 'error', message: 'Please enter a valid loan principal amount.' });
      return;
    }

    // 1. Validate 2x Ordinary Savings Cap (client-side enforcement)
    if (requestedPrincipal > maxLoanEligible) {
      setApplyState({ 
        status: 'error', 
        message: `Requested loan of ${formatCurrency(requestedPrincipal)} exceeds your maximum borrowing capacity of 2× Ordinary Savings (${formatCurrency(maxLoanEligible)}).` 
      });
      return;
    }

    // 2. Validate Req./Loan Form document presence
    if (!uploadedFile) {
      setApplyState({
        status: 'error',
        message: 'A completed and signed Req./Loan Form document is mandatory before submitting your loan application.'
      });
      return;
    }

    // 3. Validate 30% take-home pay rule
    if (enteredGross <= 0) {
      setApplyState({
        status: 'error',
        message: 'Please provide a valid gross monthly salary for the 30% take-home pay calculation.'
      });
      return;
    }

    if (!passes30PercentRule) {
      setApplyState({
        status: 'error',
        message: `This loan remittance of ${formatCurrency(calculatedMonthlyRemittance)}/mo would reduce your take-home pay below 30% of your gross salary after ZIMCO deductions (projected take-home: ${takeHomePercent.toFixed(1)}%). Please select a longer tenure or reduce the requested amount.`
      });
      return;
    }

    setApplyState({ status: 'loading' });

    try {
      const loanRefCode = `LN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const combinedPurpose = loanNarration.trim() ? `${loanPurpose} — ${loanNarration.trim()}` : loanPurpose;

      const loanPayload = {
        id: loanRefCode,
        uid: currentUid,
        memberId: memberId,
        memberEmail: memberEmail,
        memberName: memberData?.legacyFormattedName || memberData?.fullName || 'Cooperative Member',
        department: memberData?.department || 'General',
        staffId: memberData?.staffId || '',
        loanType: 'Regular Cooperative Loan',

        // Loan amounts & tenure (normalized + legacy compatible)
        amount: requestedPrincipal,
        principal: requestedPrincipal,
        amountApproved: requestedPrincipal,
        principalAmount: requestedPrincipal,
        validityPeriod: tenureMonths,
        tenureMonths: tenureMonths,
        charge: chargeAmount,
        monthlyRepayment: calculatedMonthlyRemittance,
        monthlyRemittance: calculatedMonthlyRemittance,
        monthlyDeduction: calculatedMonthlyRemittance,
        totalRepayable: totalRepayable,
        outstandingBalance: totalRepayable,
        amountPaidSoFar: 0,
        monthsRemaining: tenureMonths,
        detailedNarration: combinedPurpose,
        purpose: combinedPurpose,

        // Financial & Eligibility Snapshot
        ordinarySavingsSnapshot: os,
        grossSalary: enteredGross,
        existingZimcoDeductions: existingZimcoMonthlyDeductions,
        takeHomeAfterZimco: takeHomeAfterZimco,
        takeHomePercentage: takeHomePercent,

        // Req./Loan Form Documentation
        hasReqLoanForm: true,
        reqLoanFormName: uploadedFile.name,
        reqLoanFormUrl: uploadedFile.dataUrl || '',

        // Status & Lifecycle
        referenceCode: loanRefCode,
        status: 'pending',
        stage: 'pending_review',
        appliedDate: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString(),
      };

      // TODO: Connect to POST /api/loans/apply
      setMemberLoans((prev) => [loanPayload, ...prev]);

      setApplyState({ 
        status: 'success', 
        message: `Loan application for ${formatCurrency(requestedPrincipal)} (${tenureMonths} Months) prepared for submission with signed Req./Loan Form attached. Reference: ${loanRefCode}.` 
      });
      setLoanAmount('');
      setLoanNarration('');
      setUploadedFile(null);
    } catch (err: any) {
      console.error('Loan submission failed:', err);
      setApplyState({ 
        status: 'error', 
        message: err.message || 'Failed to submit loan application. Please check your connection and try again.' 
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'disbursed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
            <CheckCircle size={12} />
            Active Disbursed
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
            <CheckCircle size={12} />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
            <XCircle size={12} />
            Rejected
          </span>
        );
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Clock size={12} />
            Under Review
          </span>
        );
      case 'liquidated':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
            <CheckCircle size={12} />
            Fully Liquidated
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <Clock size={12} />
            Pending Review
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Quick Apply */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            Loans & Credit Facilities
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Legacy LoanRem cooperative financing backed by your Ordinary Savings
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setApplyState({ status: 'idle' });
            setIsApplyModalOpen(true);
          }}
          disabled={hasActiveLoan || availableCredit <= 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs hover:bg-primary/90 transition shadow-xs disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <CreditCard size={16} />
          <span>Apply for Loan</span>
        </button>
      </div>

      {/* 2. Credit Eligibility Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Maximum Borrowing Capacity (2x OS) */}
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
            Max Borrowing Limit (2× OS)
          </p>
          <p className="font-headline text-2xl font-extrabold text-on-surface font-mono tabular-nums">
            {formatCurrency(maxLoanEligible)}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-1.5">
            Based on {formatCurrency(os)} Ordinary Savings
          </p>
        </div>

        {/* Current Active Loan Outstanding */}
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
            Outstanding Balance
          </p>
          <p className={`font-headline text-2xl font-extrabold font-mono tabular-nums ${
            outstandingLoans > 0 ? 'text-rose-700' : 'text-on-surface'
          }`}>
            {formatCurrency(outstandingLoans)}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-1.5">
            {outstandingLoans > 0 ? 'Decremented via Bursary monthly payroll' : 'No active outstanding debt'}
          </p>
        </div>

        {/* Available Credit Headroom */}
        <div className="bg-surface-container-low border border-outline-variant/60 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold text-primary uppercase tracking-wider mb-1">
            Available Borrowing Headroom
          </p>
          <p className="font-headline text-2xl font-extrabold text-primary font-mono tabular-nums">
            {formatCurrency(availableCredit)}
          </p>
          <p className={`text-[11px] mt-1.5 ${hasActiveLoan ? 'text-rose-700 font-semibold' : 'text-on-surface-variant'}`}>
            {hasActiveLoan ? 'Locked until current loan is fully repaid' : 'Immediate borrowing headroom'}
          </p>
        </div>
      </div>

      {loansError && (
        <div className="bg-error-container/80 border border-error/30 text-on-error-container rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertCircle size={16} className="text-error shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Could not load loan facilities</p>
              <p className="opacity-90 mt-0.5">{loansError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchMemberLoans}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-error text-on-error text-xs font-bold hover:opacity-90 transition cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={13} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 3. Real Applications History List */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
            My Loan Facilities & Applications
          </h2>
          <span className="text-xs text-on-surface-variant font-medium font-mono">
            {memberLoans.length} Record{memberLoans.length === 1 ? '' : 's'}
          </span>
        </div>

        {isLoadingLoans ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="bg-surface-container-low border border-outline-variant/40 rounded-2xl p-5 animate-pulse space-y-3">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-48 bg-surface-container-high rounded" />
                  <div className="h-5 w-24 bg-surface-container-high rounded-full" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                  {[1, 2, 3, 4, 5].map((c) => (
                    <div key={c} className="h-8 bg-surface-container rounded-lg" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : memberLoans.length > 0 ? (
          <div className="space-y-3">
            {memberLoans.map((loan) => {
              const approved = Number(loan.amountApproved || loan.principalAmount || loan.principal || loan.amount || 0);
              const charge = Number(loan.charge || (approved * 0.05));
              const totalRepayable = approved + charge;
              const paid = Number(loan.amountPaidSoFar || loan.repaidAmount || 0);
              const balance = Number(loan.outstandingBalance ?? Math.max(0, totalRepayable - paid));
              const remittance = Number(loan.monthlyRemittance || loan.monthlyRepayment || loan.monthlyDeduction || 0);
              const monthsLeft = Number(loan.monthsRemaining ?? (remittance > 0 ? Math.ceil(balance / remittance) : 0));
              const isSettled = balance === 0 || loan.status?.toLowerCase() === 'liquidated';

              return (
                <div 
                  key={loan.id || loan.referenceCode}
                  className="bg-surface-container-low border border-outline-variant/50 rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <CreditCard size={20} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm sm:text-base text-on-surface">
                            {loan.detailedNarration || loan.purpose || 'Cooperative Credit Facility'}
                          </h3>
                        </div>
                        <p className="text-[11px] font-mono text-on-surface-variant">
                          Ref: {loan.referenceCode || loan.id} • {loan.validityPeriod || loan.tenureMonths || 12} Mos Validity
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                      {getStatusBadge(loan.status)}
                      {isSettled && onViewClearanceCertificate && (
                        <button
                          type="button"
                          onClick={onViewClearanceCertificate}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/15 text-[11px] font-bold transition cursor-pointer"
                        >
                          <Award size={12} />
                          <span>View Clearance Certificate</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-outline-variant/30 text-xs">
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Amount Approved</p>
                      <p className="font-bold text-on-surface font-mono tabular-nums mt-0.5">{formatCurrency(approved)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Monthly Remittance</p>
                      <p className="font-bold text-primary font-mono tabular-nums mt-0.5">{formatCurrency(remittance)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Amount Paid So Far</p>
                      <p className="font-bold text-on-surface font-mono tabular-nums mt-0.5">{formatCurrency(paid)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Outstanding Balance</p>
                      <p className={`font-bold font-mono tabular-nums mt-0.5 ${balance > 0 ? 'text-rose-700' : 'text-[#059669]'}`}>{formatCurrency(balance)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Months Remaining</p>
                      <p className="font-bold text-on-surface font-mono tabular-nums mt-0.5">{monthsLeft} Mos</p>
                    </div>
                  </div>

                  {loan.rejectionReason && loan.status === 'rejected' && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Committee Review Note:</strong>
                        <span>{loan.rejectionReason}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center bg-surface-container-low/50 rounded-2xl border border-dashed border-outline-variant/60 space-y-2">
            <CheckCircle2 size={32} className="text-primary mx-auto opacity-70" />
            <h3 className="font-bold text-sm text-on-surface">No Outstanding Loan Obligations</h3>
            <p className="text-xs text-on-surface-variant max-w-md mx-auto">
              Your account is in good standing with {formatCurrency(availableCredit)} in available borrowing capacity.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setApplyState({ status: 'idle' });
                  setIsApplyModalOpen(true);
                }}
                disabled={hasActiveLoan || availableCredit <= 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition cursor-pointer disabled:opacity-50"
              >
                <span>Start Loan Application</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Policy & Rules Notice */}
      <div className="bg-surface-container-low border border-outline-variant/60 rounded-2xl p-5 flex items-start gap-3.5">
        <ShieldCheck size={20} className="text-primary shrink-0 mt-0.5" />
        <div className="text-xs text-on-surface-variant space-y-1">
          <p className="font-bold text-on-surface">Cooperative Loan Bylaws & Eligibility Rules</p>
          <p className="leading-relaxed">
            1. <strong>2× Ordinary Savings Cap:</strong> Maximum principal cannot exceed twice your Ordinary Savings balance ({formatCurrency(maxLoanEligible)}).
          </p>
          <p className="leading-relaxed">
            2. <strong>30% Take-Home Rule:</strong> Monthly deductions to ZIMCO across all savings and loan categories must not exceed 70% of your gross salary.
          </p>
          <p className="leading-relaxed">
            3. <strong>One Active Loan Policy:</strong> Members with an unpaid loan balance or pending application cannot borrow again until the existing obligation is fully settled.
          </p>
          <p className="leading-relaxed">
            3. <strong>Req./Loan Form:</strong> An official loan application form must be signed and submitted on file before approval.
          </p>
        </div>
      </div>

      {/* Loan Application Modal */}
      {isApplyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsApplyModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h2 className="font-headline font-bold text-lg sm:text-xl text-on-surface">
                Cooperative Loan Application (LoanRem)
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Maximum 2× Ordinary Savings limit: <strong className="text-primary font-mono">{formatCurrency(maxLoanEligible)}</strong>
              </p>
            </div>

            {applyState.status === 'success' ? (
              <div className="p-4 bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] rounded-xl space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 size={18} className="text-[#15803D] shrink-0" />
                  <span>Application Submitted</span>
                </div>
                <p className="text-xs leading-relaxed">{applyState.message}</p>
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(false)}
                  className="w-full py-2 bg-[#059669] text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-[#047857]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="space-y-4">
                {applyState.status === 'error' && (
                  <div className="p-3 bg-error-container text-on-error-container rounded-xl text-xs flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{applyState.message}</span>
                  </div>
                )}

                {/* Read-Only Ordinary Savings */}
                <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/50 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">Ordinary Savings Balance (Read-Only)</span>
                    <strong className="text-on-surface font-mono text-sm">{formatCurrency(os)}</strong>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">Max 2× Headroom</span>
                    <strong className="text-primary font-mono text-sm">{formatCurrency(maxLoanEligible)}</strong>
                  </div>
                </div>

                {/* Requested Principal */}
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Requested Principal Amount (₦)
                  </label>
                  <input
                    type="number"
                    required
                    min="5000"
                    max={maxLoanEligible}
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(e.target.value)}
                    placeholder={`e.g. ${Math.min(maxLoanEligible, 200000)}`}
                    className={`w-full bg-surface-container-low border rounded-xl px-3.5 py-2.5 text-xs text-on-surface font-mono font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                      !passes2xCap && requestedPrincipal > 0 ? 'border-error ring-1 ring-error' : 'border-outline-variant/60'
                    }`}
                  />
                  {!passes2xCap && requestedPrincipal > 0 && (
                    <p className="text-[11px] text-error mt-1 font-medium">
                      Amount exceeds 2× Ordinary Savings ceiling ({formatCurrency(maxLoanEligible)}).
                    </p>
                  )}
                </div>

                {/* Gross Salary Input */}
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Your Gross Monthly Salary (₦) — For 30% Take-Home Rule Audit
                  </label>
                  <input
                    type="number"
                    required
                    min="10000"
                    value={grossSalaryInput}
                    onChange={(e) => setGrossSalaryInput(e.target.value)}
                    placeholder="e.g. 250000"
                    className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3.5 py-2.5 text-xs text-on-surface font-mono font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  />
                </div>

                {/* Validity Period & Purpose */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <SearchableSelect
                      label="Validity Period (Tenure)"
                      options={LOAN_DURATION_OPTIONS}
                      value={loanTenure}
                      onChange={(val) => setLoanTenure(val || '12')}
                      placeholder="Select duration..."
                      allowCustomValue
                      clearable={false}
                      emptyMessage="Type number of months"
                    />
                  </div>

                  <div>
                    <SearchableSelect
                      label="Purpose / Category"
                      options={MEMBER_LOAN_PURPOSE_OPTIONS}
                      value={loanPurpose}
                      onChange={(val) => setLoanPurpose(val)}
                      placeholder="Select or type purpose..."
                      allowCustomValue
                      clearable={false}
                      emptyMessage="Type a custom loan purpose"
                    />
                  </div>
                </div>

                {/* Purpose / Detailed Narration */}
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Purpose / Detailed Narration
                  </label>
                  <textarea
                    rows={2}
                    value={loanNarration}
                    onChange={(e) => setLoanNarration(e.target.value)}
                    placeholder="Briefly describe the purpose of this loan facility..."
                    className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3.5 py-2 text-xs text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none resize-none"
                  />
                </div>

                {/* Mandatory Req./Loan Form Upload Dropzone */}
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1 flex items-center justify-between">
                    <span>Signed Req./Loan Form Upload</span>
                    <span className="text-[10px] text-primary font-semibold">PDF or Image (Max 5MB)</span>
                  </label>
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                  />

                  {uploadedFile ? (
                    <div className="p-3 bg-[#ECFDF5] border border-[#D1FAE5] rounded-xl flex items-center justify-between text-xs text-[#0F172A]">
                      <div className="flex items-center gap-2 truncate">
                        <Paperclip className="w-4 h-4 text-[#059669] shrink-0" />
                        <span className="font-bold truncate">{uploadedFile.name}</span>
                        <span className="text-[10px] text-[#059669] font-mono">({Math.round(uploadedFile.size / 1024)} KB)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-[#059669] hover:text-[#059669] cursor-pointer"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={handleFileDrop}
                      className={`p-4 border border-dashed rounded-xl text-center cursor-pointer space-y-1 transition-colors ${
                        isDragOver
                          ? 'bg-primary/5 border-primary'
                          : 'bg-surface-container-low border-outline-variant/80 hover:border-primary'
                      }`}
                    >
                      <Upload className="w-5 h-5 text-on-surface-variant mx-auto opacity-70" />
                      <p className="text-xs font-bold text-on-surface">Click or drag &amp; drop signed Req./Loan Form</p>
                      <p className="text-[10px] text-on-surface-variant">Required by cooperative bylaws before committee approval</p>
                    </div>
                  )}

                  {uploadError && (
                    <p className="text-[11px] text-error mt-1">{uploadError}</p>
                  )}
                </div>

                {/* Live Client-Side Eligibility Preview & Badges */}
                <div className="p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/60 text-[11px] space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-outline-variant/40">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      requestedPrincipal > 0 && passes2xCap
                        ? 'bg-[#ECFDF5] text-[#0F172A] border border-[#D1FAE5]'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}>
                      {requestedPrincipal > 0 && passes2xCap ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
                      <span>{requestedPrincipal > 0 && passes2xCap ? 'Within 2× OS Cap' : `Max Eligible: ${formatCurrency(maxLoanEligible)}`}</span>
                    </span>

                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      requestedPrincipal > 0 && passes30PercentRule
                        ? 'bg-[#ECFDF5] text-[#0F172A] border border-[#D1FAE5]'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}>
                      {requestedPrincipal > 0 && passes30PercentRule ? <CheckCircle2 size={11} /> : <Info size={11} />}
                      <span>{requestedPrincipal > 0 ? `Take-Home: ${takeHomePercent.toFixed(1)}% (Min 30%)` : '30% Take-Home Rule'}</span>
                    </span>

                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      uploadedFile
                        ? 'bg-[#ECFDF5] text-[#0F172A] border border-[#D1FAE5]'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}>
                      {uploadedFile ? <CheckCircle2 size={11} /> : <Paperclip size={11} />}
                      <span>{uploadedFile ? 'Form Attached' : 'Signed Form Needed'}</span>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Maximum Eligible Amount (2× OS):</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(maxLoanEligible)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Estimated 5% Admin Charge:</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(chargeAmount)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Total Repayable (Principal + 5%):</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(totalRepayable)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Estimated Monthly Repayment ({tenureMonths} mos):</span>
                      <strong className="text-primary font-mono">{formatCurrency(calculatedMonthlyRemittance)}/mo</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant border-t border-outline-variant/40 pt-1">
                      <span>Existing ZIMCO + Loan Monthly Deductions:</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(totalPostLoanZimco)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface border-t border-outline-variant/40 pt-1 font-bold">
                      <span>Projected Take-Home Salary:</span>
                      <span className={`font-mono ${passes30PercentRule ? 'text-[#059669]' : 'text-error'}`}>
                        {formatCurrency(takeHomeAfterZimco)} ({takeHomePercent.toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  {requestedPrincipal > 0 && !passes30PercentRule && (
                    <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[10px] flex items-start gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>Fails 30% take-home rule: Deductions would exceed 70% of gross salary.</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsApplyModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applyState.status === 'loading' || hasActiveLoan || !passes2xCap || !passes30PercentRule || !uploadedFile}
                    className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {applyState.status === 'loading' ? 'Submitting...' : 'Submit Loan Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
