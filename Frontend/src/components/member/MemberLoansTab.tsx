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
  DollarSign
} from 'lucide-react';
import { getCurrentSession } from '../../lib/frontendStore';
import { apiClient } from '../../lib/apiClient';

interface MemberLoansTabProps {
  onViewClearanceCertificate?: () => void;
  memberData: any;
  onOpenHelpdesk: () => void;
}

export const MemberLoansTab: React.FC<MemberLoansTabProps> = ({
  memberData,
  onOpenHelpdesk,
}) => {
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  
  // Application Form State
  const [loanAmount, setLoanAmount] = useState('');
  const [loanTenure, setLoanTenure] = useState('3');
  const [loanPurpose, setLoanPurpose] = useState('Personal / Household Development');
  const [grossSalaryInput, setGrossSalaryInput] = useState<string>(() => {
    return memberData?.grossSalary ? String(memberData.grossSalary) : '100000';
  });
  
  // Document upload state (Req./Loan Form requirement)
  const [uploadedFile, setUploadedFile] = useState<{ name: string; size: number; dataUrl?: string } | null>(null);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [applyState, setApplyState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message?: string }>({ status: 'idle' });
  const [memberLoans, setMemberLoans] = useState<any[]>([]);
  const [isLoadingLoans, setIsLoadingLoans] = useState(true);

  const memberId = memberData?.id || memberData?.memberId || '';
  const session = getCurrentSession();
  const currentUid = memberData?.uid || session.id || memberId;
  const os = Number(memberData?.ordinarySavings || 0);
  const maxLoanEligible = 2 * os;
  const outstandingLoans = Number(memberData?.outstandingLoans || 0);
  const availableCredit = Math.max(0, maxLoanEligible - outstandingLoans);

  // Compute member's current active monthly deductions across all 6 categories
  const existingZimcoMonthlyDeductions = (() => {
    if (Array.isArray(memberData?.monthlySavingsRecords) && memberData.monthlySavingsRecords.length > 0) {
      const recent = memberData.monthlySavingsRecords[memberData.monthlySavingsRecords.length - 1];
      const sum = (Number(recent.ordinarySavings) || 0) +
                  (Number(recent.specialSavings) || 0) +
                  (Number(recent.investment) || 0) +
                  (Number(recent.commodityPurchase) || 0) +
                  (Number(recent.muslimCommunity) || 0) +
                  (Number(recent.loanReimbursement) || 0);
      if (sum > 0) return sum;
    }
    return 0;
  })();

  const loadLoans = async () => {
    setIsLoadingLoans(true);
    try {
      const rawLoans = await apiClient.loans.listMine();
      const mapped = rawLoans.map((l: any) => ({
        ...l,
        id: l.id,
        referenceCode: `LN-${String(l.id).padStart(4, '0')}`,
        amount: Number(l.amount || 0),
        durationMonths: l.duration_months,
        monthlyRepayment: Number(l.monthly_repayment || 0),
        interestRate: Number(l.interest_rate || 6),
        purpose: l.purpose,
        status: (l.status || 'pending').toLowerCase(),
        reviewComments: l.review_comments || '',
        appliedDate: l.created_at ? new Date(l.created_at).toISOString().split('T')[0] : '',
        createdAt: l.created_at,
      }));
      setMemberLoans(mapped);
    } catch (err) {
      console.warn('Failed to load member loans:', err);
      setMemberLoans([]);
    } finally {
      setIsLoadingLoans(false);
    }
  };

  useEffect(() => {
    if (!memberId && !currentUid) {
      setIsLoadingLoans(false);
      return;
    }
    loadLoans();
  }, [memberId, currentUid]);

  const formatCurrency = (val: number) => {
    return `₦${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Handle File Upload for Req./Loan Form
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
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

  // Live Calculations for Application Modal
  const requestedPrincipal = parseFloat(loanAmount) || 0;
  const tenureMonths = parseInt(loanTenure, 10) === 8 ? 8 : 3;
  const chargeAmount = requestedPrincipal * 0.05; // 5% standard cooperative charge
  const totalRepayable = requestedPrincipal + chargeAmount;
  const calculatedMonthlyRemittance = tenureMonths > 0 ? totalRepayable / tenureMonths : 0;

  const enteredGross = parseFloat(grossSalaryInput) || 0;
  const minTakeHomeFloor = enteredGross * 0.30; // 30% protected take-home salary
  const maxAllowableDeduction = enteredGross * 0.70; // 70% maximum deduction ceiling
  const totalPostLoanZimco = existingZimcoMonthlyDeductions + calculatedMonthlyRemittance;
  const takeHomeAfterZimco = enteredGross - totalPostLoanZimco;
  const takeHomePercent = enteredGross > 0 ? (takeHomeAfterZimco / enteredGross) * 100 : 0;
  const passes30PercentRule = enteredGross > 0 && takeHomePercent >= 30;
  const passes2xCap = requestedPrincipal <= maxLoanEligible;
  const requiresManagerEndorsement = requestedPrincipal > 0 && (!passes30PercentRule || !passes2xCap);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyState({ status: 'idle' });

    if (requestedPrincipal <= 0) {
      setApplyState({ status: 'error', message: 'Please enter a valid loan principal amount.' });
      return;
    }

    // 1. Validate Req./Loan Form document presence
    if (!uploadedFile) {
      setApplyState({
        status: 'error',
        message: 'A completed and signed Req./Loan Form document is mandatory before submitting your loan application.'
      });
      return;
    }

    // 2. Validate Gross Salary input for 30% Take-Home Salary Audit
    if (enteredGross <= 0) {
      setApplyState({
        status: 'error',
        message: 'Please provide your gross monthly salary so the 30% take-home rule can be evaluated.'
      });
      return;
    }

    setApplyState({ status: 'loading' });

    try {
      const loanRefCode = `LN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const loanPayload = {
        uid: currentUid,
        memberId: memberId,
        memberEmail: memberData?.email || session.email || '',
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
        detailedNarration: loanPurpose,
        purpose: loanPurpose,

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

      const endorsementReasons: string[] = [];
      if (!passes30PercentRule) {
        endorsementReasons.push(`Take-home ${takeHomePercent.toFixed(1)}% < 30% floor`);
      }
      if (!passes2xCap) {
        endorsementReasons.push(`Exceeds 2x savings limit (${formatCurrency(maxLoanEligible)})`);
      }
      const endorsementTag =
        endorsementReasons.length > 0
          ? ` [ENDORSEMENT REQUIRED: ${endorsementReasons.join('; ')} | Salary: ${formatCurrency(enteredGross)} | Monthly Deduction: ${formatCurrency(calculatedMonthlyRemittance)}]`
          : ` [Within 30% Take-Home Limit | Salary: ${formatCurrency(enteredGross)}]`;

      const createdLoan = await apiClient.loans.create({
        amount: requestedPrincipal,
        duration_months: tenureMonths,
        purpose: `${loanPurpose || 'Cooperative Loan Request'} (Ref: ${loanRefCode}, Form: ${uploadedFile.name})${endorsementTag}`,
      });
      await loadLoans();

      setApplyState({ 
        status: 'success', 
        message: requiresManagerEndorsement
          ? `Loan application #${createdLoan?.id || loanRefCode} for ${formatCurrency(requestedPrincipal)} (${tenureMonths} Months, ${formatCurrency(calculatedMonthlyRemittance)}/mo) has been submitted and flagged for Loan Manager endorsement because it affects your 30% take-home threshold or standard savings limit.`
          : `Loan application #${createdLoan?.id || loanRefCode} for ${formatCurrency(requestedPrincipal)} (${tenureMonths} Months, ${formatCurrency(calculatedMonthlyRemittance)}/mo) submitted for Loan Manager review.`
      });
      setLoanAmount('');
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
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
            <CheckCircle size={12} />
            Active Disbursed
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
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
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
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
          disabled={availableCredit <= 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs hover:bg-primary/90 transition shadow-xs disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <CreditCard size={16} />
          <span>Apply for New Loan</span>
        </button>
      </div>

      {/* 2. Credit Eligibility Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Maximum Borrowing Capacity (2x OS) */}
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs">
          <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
            Max Borrowing Limit (2× OS)
          </p>
          <p className="font-headline text-2xl font-extrabold text-on-surface font-mono">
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
          <p className={`font-headline text-2xl font-extrabold font-mono ${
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
          <p className="font-headline text-2xl font-extrabold text-primary font-mono">
            {formatCurrency(availableCredit)}
          </p>
          <p className="text-[11px] text-on-surface-variant mt-1.5">
            Immediate borrowing headroom
          </p>
        </div>
      </div>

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
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span>Loading loan records...</span>
          </div>
        ) : memberLoans.length > 0 ? (
          <div className="space-y-3">
            {memberLoans.map((loan) => {
              const statusLower = String(loan.status || 'pending').toLowerCase();
              const isApprovedOrActive = ['approved', 'active', 'disbursed', 'settled', 'liquidated'].includes(statusLower);
              const principal = Number(loan.amount || loan.amountApproved || loan.principalAmount || 0);
              const approved = isApprovedOrActive ? principal : 0;
              const remittance = Number(loan.monthlyRepayment || loan.monthly_repayment || loan.monthlyRemittance || 0);
              const tenure = Number(loan.durationMonths || loan.duration_months || 12);
              const totalRepayable = remittance > 0 ? Number((remittance * tenure).toFixed(2)) : Number((principal * 1.06).toFixed(2));
              const charge = Math.max(0, Number((totalRepayable - principal).toFixed(2)));
              const balance = statusLower === 'rejected'
                ? 0
                : isApprovedOrActive
                ? Math.min(totalRepayable, Number(outstandingLoans || totalRepayable))
                : totalRepayable;
              const paid = isApprovedOrActive ? Math.max(0, Number((totalRepayable - balance).toFixed(2))) : 0;
              const monthsLeft = statusLower === 'rejected' ? 0 : (remittance > 0 ? Math.ceil(balance / remittance) : tenure);

              return (
                <div 
                  key={loan.id}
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
                    <div className="self-start sm:self-auto">
                      {getStatusBadge(loan.status)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-outline-variant/30 text-xs">
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Amount Approved</p>
                      <p className="font-bold text-on-surface font-mono mt-0.5">{formatCurrency(approved)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Monthly Remittance</p>
                      <p className="font-bold text-primary font-mono mt-0.5">{formatCurrency(remittance)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Amount Paid So Far</p>
                      <p className="font-bold text-on-surface font-mono mt-0.5">{formatCurrency(paid)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Outstanding Balance</p>
                      <p className="font-bold text-rose-700 font-mono mt-0.5">{formatCurrency(balance)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Months Remaining</p>
                      <p className="font-bold text-on-surface font-mono mt-0.5">{monthsLeft} Mos</p>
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
                disabled={availableCredit <= 0}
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
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
                  <span>Application Submitted</span>
                </div>
                <p className="text-xs leading-relaxed">{applyState.message}</p>
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(false)}
                  className="w-full py-2 bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-emerald-800"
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
                    min="1000"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(e.target.value)}
                    placeholder="e.g. 60000"
                    className={`w-full bg-surface-container-low border rounded-xl px-3.5 py-2.5 text-xs text-on-surface font-mono font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                      !passes2xCap && requestedPrincipal > 0 ? 'border-amber-500 ring-1 ring-amber-400' : 'border-outline-variant/60'
                    }`}
                  />
                  {!passes2xCap && requestedPrincipal > 0 && (
                    <p className="text-[11px] text-amber-800 mt-1 font-medium">
                      Exceeds standard 2× Ordinary Savings limit ({formatCurrency(maxLoanEligible)}) — requires Loan Manager endorsement.
                    </p>
                  )}
                </div>

                {/* Gross Salary Input */}
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Your Gross Monthly Salary (₦) — 30% Minimum Take-Home Audit
                  </label>
                  <input
                    type="number"
                    required
                    min="5000"
                    value={grossSalaryInput}
                    onChange={(e) => setGrossSalaryInput(e.target.value)}
                    placeholder="e.g. 100000"
                    className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3.5 py-2.5 text-xs text-on-surface font-mono font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  />
                </div>

                {/* Validity Period & Purpose */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1">
                      Repayment Tenure
                    </label>
                    <select
                      value={loanTenure}
                      onChange={(e) => setLoanTenure(e.target.value)}
                      className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3 py-2.5 text-xs text-on-surface font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
                    >
                      <option value="3">3 Months</option>
                      <option value="8">8 Months</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1">
                      Purpose / Category
                    </label>
                    <select
                      value={loanPurpose}
                      onChange={(e) => setLoanPurpose(e.target.value)}
                      className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3 py-2.5 text-xs text-on-surface font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
                    >
                      <option value="Personal / Household Development">Personal Development</option>
                      <option value="Housing / Renovation">Housing / Renovation</option>
                      <option value="Education / Tuition">Education / Tuition</option>
                      <option value="Medical / Emergency">Emergency / Medical</option>
                      <option value="Small Business / Agribusiness">Small Scale Agribusiness</option>
                    </select>
                  </div>
                </div>

                {/* Mandatory Req./Loan Form Upload */}
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1 flex items-center justify-between">
                    <span>Mandatory Req./Loan Form Upload</span>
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
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900">
                      <div className="flex items-center gap-2 truncate">
                        <Paperclip className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="font-bold truncate">{uploadedFile.name}</span>
                        <span className="text-[10px] text-emerald-700 font-mono">({Math.round(uploadedFile.size / 1024)} KB)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="p-4 bg-surface-container-low border border-dashed border-outline-variant/80 hover:border-primary rounded-xl text-center cursor-pointer space-y-1 transition-colors"
                    >
                      <Upload className="w-5 h-5 text-on-surface-variant mx-auto opacity-70" />
                      <p className="text-xs font-bold text-on-surface">Click to upload signed Req./Loan Form</p>
                      <p className="text-[10px] text-on-surface-variant">Required by cooperative bylaws before committee approval</p>
                    </div>
                  )}

                  {uploadError && (
                    <p className="text-[11px] text-error mt-1">{uploadError}</p>
                  )}
                </div>

                {/* Live Repayment & 30% Take-Home Salary Breakdown */}
                {requestedPrincipal > 0 && (
                  <div className="p-3.5 bg-surface-container-low rounded-xl border border-outline-variant/60 text-[11px] space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-primary pb-1 border-b border-outline-variant/40">
                      Repayment & Monthly Salary Deduction Schedule ({tenureMonths} Months)
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Requested Loan Principal:</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(requestedPrincipal)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>5% Cooperative Charge:</span>
                      <strong className="text-on-surface font-mono">+ {formatCurrency(chargeAmount)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant font-semibold">
                      <span>Total Repayable ({tenureMonths} Months):</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(totalRepayable)}</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant bg-primary/5 px-2 py-1 rounded-lg">
                      <span className="font-bold text-on-surface">Monthly Loan Deduction ({tenureMonths}×):</span>
                      <strong className="text-primary font-mono">{formatCurrency(calculatedMonthlyRemittance)}/mo</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant pt-1">
                      <span>Existing ZIMCO Monthly Deductions:</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(existingZimcoMonthlyDeductions)}/mo</strong>
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Total Monthly Deductions (70% Max Cap = {formatCurrency(maxAllowableDeduction)}):</span>
                      <strong className="text-on-surface font-mono">{formatCurrency(totalPostLoanZimco)}/mo</strong>
                    </div>
                    <div className="flex justify-between text-on-surface border-t border-outline-variant/40 pt-1.5 font-bold">
                      <span>Projected Net Take-Home (30% Floor = {formatCurrency(minTakeHomeFloor)}):</span>
                      <span className={`font-mono ${passes30PercentRule ? 'text-emerald-800' : 'text-amber-800'}`}>
                        {formatCurrency(takeHomeAfterZimco)} ({takeHomePercent.toFixed(1)}%)
                      </span>
                    </div>

                    {requiresManagerEndorsement ? (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[10px] flex items-start gap-1.5 mt-1.5 leading-relaxed">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          <strong>Loan Manager Endorsement Required:</strong>{' '}
                          {!passes30PercentRule
                            ? `Total monthly deductions leave ${takeHomePercent.toFixed(1)}% take-home pay (below the 30% minimum floor of ${formatCurrency(minTakeHomeFloor)}). `
                            : ''}
                          {!passes2xCap
                            ? `Requested principal exceeds your standard 2× savings limit (${formatCurrency(maxLoanEligible)}). `
                            : ''}
                          You may still submit this application for the <strong>Loan Manager</strong> to review and decide whether to endorse or decline.
                        </span>
                      </div>
                    ) : (
                      <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-[10px] flex items-start gap-1.5 mt-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span>
                          Meets the 30% minimum take-home pay rule and cooperative savings limit.
                        </span>
                      </div>
                    )}
                  </div>
                )}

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
                    disabled={applyState.status === 'loading' || requestedPrincipal <= 0 || !uploadedFile}
                    className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {applyState.status === 'loading'
                      ? 'Submitting...'
                      : requiresManagerEndorsement
                      ? 'Submit for Loan Manager Endorsement'
                      : 'Submit Loan Application'}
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
