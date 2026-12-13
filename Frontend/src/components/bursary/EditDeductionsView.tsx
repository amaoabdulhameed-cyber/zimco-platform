import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileEdit, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ArrowRight, 
  RotateCcw,
  Calendar,
  Building,
  User,
  Users,
  Check,
  Search
} from 'lucide-react';
import { apiClient } from '../../lib/apiClient';
import MemberSearch, { MemberSearchItem } from './MemberSearch';

interface EditDeductionsViewProps {
  isLoading?: boolean;
  members: MemberSearchItem[];
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
  onMemberUpdated?: (updatedMember: MemberSearchItem) => void;
}

interface AccountValues {
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
  commodityPurchase: number;
  loanReimbursement: number;
  muslimCommunity: number;
}

const ACCOUNT_LABELS: Record<keyof AccountValues, string> = {
  ordinarySavings: 'Ordinary Savings',
  specialSavings: 'Special Savings',
  investment: 'Investment',
  commodityPurchase: 'Commodity Purchase',
  loanReimbursement: 'Loan Reimbursement',
  muslimCommunity: 'Muslim Community',
};

function roundCurrency(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export default function EditDeductionsView({
  members,
  selectedMemberId,
  onSelectMember,
  onMemberUpdated,
}: EditDeductionsViewProps) {
  // Selected month state
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  // Editable amounts
  const [amounts, setAmounts] = useState<AccountValues>({
    ordinarySavings: 0,
    specialSavings: 0,
    investment: 0,
    commodityPurchase: 0,
    loanReimbursement: 0,
    muslimCommunity: 0,
  });

  // Original amounts for comparison
  const [originalAmounts, setOriginalAmounts] = useState<AccountValues>({
    ordinarySavings: 0,
    specialSavings: 0,
    investment: 0,
    commodityPurchase: 0,
    loanReimbursement: 0,
    muslimCommunity: 0,
  });

  // Two-step saving workflow state
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [correctionReason, setCorrectionReason] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Identify chosen member
  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return members.find(m => m.id === selectedMemberId || m.docId === selectedMemberId) || null;
  }, [members, selectedMemberId]);

  // Extract saved months for chosen member
  const savedMonthlyRecords = useMemo(() => {
    if (!selectedMember) return [];
    const list: any[] = Array.isArray(selectedMember.monthlySavingsRecords) 
      ? [...selectedMember.monthlySavingsRecords] 
      : [];

    // Fallback: If member has lastDeductionBreakdown and list is empty
    if (list.length === 0 && selectedMember.lastDeductionBreakdown) {
      const bk = selectedMember.lastDeductionBreakdown;
      list.push({
        month: bk.cycle || 'Latest Saved Record',
        monthName: bk.cycle || 'Latest Saved Record',
        date: selectedMember.lastDeductionDate,
        ordinarySavings: bk.ordinarySavings || selectedMember.ordinarySavings || 0,
        specialSavings: bk.specialSavings || selectedMember.specialSavings || 0,
        investment: bk.investment || selectedMember.investment || 0,
        commodityPurchase: bk.commodityPurchase || selectedMember.commodityPurchase || 0,
        loanReimbursement: bk.loanReimbursement || 0,
        muslimCommunity: bk.muslimCommunity || selectedMember.muslimCommunity || 0,
        total: bk.total || selectedMember.lastDeductionAmount || 0,
      });
    }

    return list;
  }, [selectedMember]);

  // Default month to the latest saved month when member changes
  useEffect(() => {
    if (savedMonthlyRecords.length > 0) {
      // Pick latest record (last in array)
      const latest = savedMonthlyRecords[savedMonthlyRecords.length - 1];
      const mName = latest.month || latest.monthName || '';
      setSelectedMonth(mName);
    } else {
      setSelectedMonth('');
    }
    setIsReviewing(false);
    setCorrectionReason('');
    setSaveSuccessMessage(null);
    setErrorMessage(null);
  }, [savedMonthlyRecords, selectedMemberId]);

  // Update form amounts when selectedMonth changes
  useEffect(() => {
    if (!selectedMonth || savedMonthlyRecords.length === 0) {
      const zeros = {
        ordinarySavings: 0,
        specialSavings: 0,
        investment: 0,
        commodityPurchase: 0,
        loanReimbursement: 0,
        muslimCommunity: 0,
      };
      setAmounts(zeros);
      setOriginalAmounts(zeros);
      return;
    }

    const currentRecord = savedMonthlyRecords.find(
      r => (r.month === selectedMonth) || (r.monthName === selectedMonth)
    );

    if (currentRecord) {
      const vals: AccountValues = {
        ordinarySavings: Number(currentRecord.ordinarySavings || 0),
        specialSavings: Number(currentRecord.specialSavings || 0),
        investment: Number(currentRecord.investment || 0),
        commodityPurchase: Number(currentRecord.commodityPurchase || 0),
        loanReimbursement: Number(currentRecord.loanReimbursement || 0),
        muslimCommunity: Number(currentRecord.muslimCommunity || 0),
      };
      setAmounts(vals);
      setOriginalAmounts(vals);
    }
    setIsReviewing(false);
    setCorrectionReason('');
    setSaveSuccessMessage(null);
    setErrorMessage(null);
  }, [selectedMonth, savedMonthlyRecords]);

  // Handle amount input change
  const handleAmountChange = (field: keyof AccountValues, valStr: string) => {
    const cleaned = valStr.replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned) || 0;
    setAmounts(prev => ({
      ...prev,
      [field]: num,
    }));
  };

  // Compute live current total
  const currentTotal = useMemo(() => {
    return roundCurrency(
      (Number(amounts.ordinarySavings) || 0) +
      (Number(amounts.specialSavings) || 0) +
      (Number(amounts.investment) || 0) +
      (Number(amounts.commodityPurchase) || 0) +
      (Number(amounts.loanReimbursement) || 0) +
      (Number(amounts.muslimCommunity) || 0)
    );
  }, [amounts]);

  // Compute original total
  const originalTotal = useMemo(() => {
    return roundCurrency(
      (Number(originalAmounts.ordinarySavings) || 0) +
      (Number(originalAmounts.specialSavings) || 0) +
      (Number(originalAmounts.investment) || 0) +
      (Number(originalAmounts.commodityPurchase) || 0) +
      (Number(originalAmounts.loanReimbursement) || 0) +
      (Number(originalAmounts.muslimCommunity) || 0)
    );
  }, [originalAmounts]);

  // Identify differences per account
  const changes = useMemo(() => {
    const diffs: {
      field: keyof AccountValues;
      label: string;
      oldVal: number;
      newVal: number;
      diff: number;
    }[] = [];

    (Object.keys(ACCOUNT_LABELS) as (keyof AccountValues)[]).forEach(field => {
      const oldVal = roundCurrency(Number(originalAmounts[field]) || 0);
      const newVal = roundCurrency(Number(amounts[field]) || 0);
      const diff = roundCurrency(newVal - oldVal);
      if (diff !== 0) {
        diffs.push({
          field,
          label: ACCOUNT_LABELS[field],
          oldVal,
          newVal,
          diff,
        });
      }
    });

    return diffs;
  }, [amounts, originalAmounts]);

  const hasChanges = changes.length > 0;
  const totalDifference = roundCurrency(currentTotal - originalTotal);

  // Save changes to cooperative ledger and record correction entry
  const handleConfirmSave = async () => {
    if (!selectedMember || !selectedMonth || !hasChanges) return;
    if (!correctionReason.trim()) {
      setErrorMessage('Please provide a short reason for this correction.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const targetDocId = selectedMember.docId || selectedMember.id;
      const staffName = localStorage.getItem('zimco_name') || 'Staff';
      const nowIso = new Date().toISOString();
      const formattedDate = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });

      // Prepare updated monthly savings records
      const existingList: any[] = Array.isArray(selectedMember.monthlySavingsRecords) 
        ? [...selectedMember.monthlySavingsRecords] 
        : [];

      const recordIndex = existingList.findIndex(
        r => (r.month === selectedMonth) || (r.monthName === selectedMonth)
      );

      const updatedRecord = {
        ...(recordIndex >= 0 ? existingList[recordIndex] : {}),
        month: selectedMonth,
        monthName: selectedMonth,
        ordinarySavings: amounts.ordinarySavings,
        specialSavings: amounts.specialSavings,
        investment: amounts.investment,
        commodityPurchase: amounts.commodityPurchase,
        loanReimbursement: amounts.loanReimbursement,
        muslimCommunity: amounts.muslimCommunity,
        total: currentTotal,
        lastModifiedAt: nowIso,
        modifiedByStaff: staffName,
        correctionReason: correctionReason.trim(),
      };

      if (recordIndex >= 0) {
        existingList[recordIndex] = updatedRecord;
      } else {
        existingList.push(updatedRecord);
      }

      // Calculate account balance adjustments
      const diffOrd = roundCurrency((amounts.ordinarySavings || 0) - (originalAmounts.ordinarySavings || 0));
      const diffSpec = roundCurrency((amounts.specialSavings || 0) - (originalAmounts.specialSavings || 0));
      const diffInv = roundCurrency((amounts.investment || 0) - (originalAmounts.investment || 0));
      const diffComm = roundCurrency((amounts.commodityPurchase || 0) - (originalAmounts.commodityPurchase || 0));
      const diffMuslim = roundCurrency((amounts.muslimCommunity || 0) - (originalAmounts.muslimCommunity || 0));
      const diffLoan = roundCurrency((amounts.loanReimbursement || 0) - (originalAmounts.loanReimbursement || 0));

      const currentOrd = Number(selectedMember.ordinarySavings || 0);
      const currentSpec = Number(selectedMember.specialSavings || 0);
      const currentInv = Number(selectedMember.investment || selectedMember.investmentAmount || 0);
      const currentComm = Number(selectedMember.commodityPurchase || selectedMember.commoditySavings || 0);
      const currentMuslim = Number(selectedMember.muslimCommunity || selectedMember.muslimCommunitySavings || 0);
      const currentOutstandingLoans = Number(selectedMember.outstandingLoans || selectedMember.loanBalance || 0);

      const newOrd = roundCurrency(Math.max(0, currentOrd + diffOrd));
      const newSpec = roundCurrency(Math.max(0, currentSpec + diffSpec));
      const newInv = roundCurrency(Math.max(0, currentInv + diffInv));
      const newComm = roundCurrency(Math.max(0, currentComm + diffComm));
      const newMuslim = roundCurrency(Math.max(0, currentMuslim + diffMuslim));
      const newOutstandingLoans = roundCurrency(Math.max(0, currentOutstandingLoans - diffLoan));

        // 1. Persist deduction edit directly to PostgreSQL (atomically updates DeductionRecord + SavingsBalance + AuditLog)
        const targetRecord = recordIndex >= 0 ? existingList[recordIndex] : null;
        const dbRecordId = targetRecord && !isNaN(Number(targetRecord.id)) ? Number(targetRecord.id) : null;

        if (dbRecordId) {
          await apiClient.bursary.editDeductionRecord(dbRecordId, {
            ordinary_savings_allocated: Number(amounts.ordinarySavings || 0),
            special_savings_allocated: Number(amounts.specialSavings || 0),
            investment_allocated: Number(amounts.investment || 0),
            commodity_purchase_deduction: Number(amounts.commodityPurchase || 0),
            muslim_community_allocated: Number(amounts.muslimCommunity || 0),
            loan_repayment_deduction: Number(amounts.loanReimbursement || 0),
            edit_reason: correctionReason.trim(),
          });
        } else {
          await apiClient.bursary.pushBulkDeductions(
            [
              {
                id: targetDocId,
                data: {
                  ordinarySavings: Number(amounts.ordinarySavings || 0),
                  specialSavings: Number(amounts.specialSavings || 0),
                  investment: Number(amounts.investment || 0),
                  commodityPurchase: Number(amounts.commodityPurchase || 0),
                  muslimCommunity: Number(amounts.muslimCommunity || 0),
                  loanReimbursement: Number(amounts.loanReimbursement || 0),
                },
              },
            ],
            selectedMonth
          );
        }

        const memberUpdatePayload: any = {
          monthlySavingsRecords: existingList,
          ordinarySavings: newOrd,
          specialSavings: newSpec,
          investment: newInv,
          investmentAmount: newInv,
          commodityPurchase: newComm,
          commoditySavings: newComm,
          muslimCommunity: newMuslim,
          muslimCommunitySavings: newMuslim,
          muslimSavings: newMuslim,
          outstandingLoans: newOutstandingLoans,
          lastCorrectionDate: nowIso,
          lastCorrectionReason: correctionReason.trim(),
          lastCorrectionStaff: staffName,
        };
      // Update local state
      const updatedMemberRecord = {
        ...selectedMember,
        ...memberUpdatePayload,
      };

      if (onMemberUpdated) {
        onMemberUpdated(updatedMemberRecord);
      }

      setOriginalAmounts({ ...amounts });
      setIsReviewing(false);
      setSaveSuccessMessage(`Deduction for ${selectedMonth} updated for ${selectedMember.fullName || selectedMember.name}.`);
    } catch (err: any) {
      console.error('Error saving deduction correction:', err);
      setErrorMessage(err.message || 'Failed to save correction. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const memberStatus = (selectedMember?.status || 'active').toLowerCase();

  // =========================================================================
  // VIEW 1: HERO SEARCH EMPTY STATE (When no member is selected)
  // Matching Member Account Lookup Design Approach exactly
  // =========================================================================
  if (!selectedMember) {
    return (
      <div className="min-h-[360px] flex flex-col items-center justify-center py-6 px-4">
        <div className="max-w-xl w-full text-center space-y-4">
          
          {/* Hero Icon Badge */}
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shadow-xs">
            <FileEdit className="w-6 h-6 text-emerald-800" />
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-1">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Edit Deductions
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-sm mx-auto">
              Search member by name, Staff ID, or ZIM ID to edit deductions.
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
              <RotateCcw size={13} className="text-emerald-700" />
              <span>Bursary Payroll Correction</span>
            </span>
          </div>

        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ACTIVE MEMBER DEDUCTION EDITING FORM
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
              onClear={() => {
                onSelectMember('');
                setIsReviewing(false);
                setSaveSuccessMessage(null);
              }}
              placeholder="Search another member..."
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectMember('');
              setIsReviewing(false);
              setSaveSuccessMessage(null);
            }}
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

      {/* Save Success Message Alert */}
      {saveSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-5 py-4 rounded-2xl flex items-center justify-between gap-4 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={20} className="text-emerald-700 shrink-0" />
            <span className="text-sm font-semibold">{saveSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMessage(null)}
            className="text-xs font-bold text-emerald-800 hover:text-emerald-950 px-2 py-1 rounded-lg cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Message Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 text-rose-900 px-5 py-4 rounded-2xl flex items-center gap-3 animate-in fade-in duration-200">
          <AlertCircle size={20} className="text-rose-600 shrink-0" />
          <span className="text-sm font-semibold">{errorMessage}</span>
        </div>
      )}

      {/* Month Selector: only months with saved records */}
      {savedMonthlyRecords.length > 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-xs space-y-6">
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-2.5">
              Select Saved Month to Edit
            </label>
            <div className="flex flex-wrap gap-2">
              {savedMonthlyRecords.map((rec, idx) => {
                const mName = rec.month || rec.monthName || `Record ${idx + 1}`;
                const isSelected = selectedMonth === mName;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedMonth(mName)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                      isSelected
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Calendar size={14} />
                    <span>{mName}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              Modifying an entry updates only the selected month.
            </p>
          </div>

          {/* STEP 1: INPUT AMOUNTS */}
          {!isReviewing ? (
            <div className="space-y-6 border-t border-slate-100 pt-6">
              <div className="space-y-4 max-w-xl">
                <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Deduction Amounts for {selectedMonth}
                </h3>

                {(Object.keys(ACCOUNT_LABELS) as (keyof AccountValues)[]).map(field => {
                  const val = amounts[field];
                  const origVal = originalAmounts[field];
                  const isModified = val !== origVal;

                  return (
                    <div key={field} className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-bold text-slate-700">
                          {ACCOUNT_LABELS[field]}
                        </label>
                        {isModified && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Changed from ₦{origVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>

                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-xs font-bold text-slate-400">
                          ₦
                        </span>
                        <input
                          type="number"
                          step="any"
                          value={val === 0 ? '' : val}
                          placeholder="0.00"
                          onChange={(e) => handleAmountChange(field, e.target.value)}
                          className={`w-full h-10 pl-7 pr-3 text-xs sm:text-sm font-semibold rounded-lg border outline-none transition-all ${
                            isModified
                              ? 'border-emerald-600 bg-emerald-50/20 text-emerald-950 focus:ring-2 focus:ring-emerald-600/10'
                              : 'border-slate-200 bg-white text-slate-900 focus:border-slate-400'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Total Card */}
              <div className="max-w-xl p-5 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                    Updated Total Deduction
                  </span>
                  <span className="text-xl font-black text-slate-900 font-mono mt-0.5 block">
                    ₦{currentTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  {hasChanges && (
                    <span className="text-xs font-semibold text-slate-500 mt-1 block">
                      Original: ₦{originalTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({totalDifference >= 0 ? `+₦${totalDifference.toLocaleString()}` : `-₦${Math.abs(totalDifference).toLocaleString()}`})
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!hasChanges}
                  onClick={() => setIsReviewing(true)}
                  className={`px-6 py-3.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all ${
                    hasChanges
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <span>Review Changes</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: REVIEW CHANGES & CONFIRM */
            <div className="space-y-6 border-t border-slate-100 pt-6 animate-in fade-in-50 duration-150">
              <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-5 space-y-4">
                <h3 className="text-xs font-black text-amber-950 uppercase tracking-wider">
                  Review Changes for {selectedMonth}
                </h3>

                {/* Table of changes */}
                <div className="bg-white rounded-xl border border-amber-200/60 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                        <th className="px-4 py-3">Account</th>
                        <th className="px-4 py-3 text-right">Old Amount</th>
                        <th className="px-4 py-3 text-right">New Amount</th>
                        <th className="px-4 py-3 text-right">Difference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {changes.map(ch => (
                        <tr key={ch.field}>
                          <td className="px-4 py-3 font-bold text-slate-900">{ch.label}</td>
                          <td className="px-4 py-3 text-right font-mono text-slate-600">
                            ₦{ch.oldVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                            ₦{ch.newVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>
                          <td className={`px-4 py-3 text-right font-mono font-bold ${
                            ch.diff >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}>
                            {ch.diff >= 0 ? `+₦${ch.diff.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : `-₦${Math.abs(ch.diff).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-bold border-t border-slate-200">
                        <td className="px-4 py-3 text-slate-900">Total Deduction</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-600">
                          ₦{originalTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-900">
                          ₦{currentTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className={`px-4 py-3 text-right font-mono ${
                          totalDifference >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}>
                          {totalDifference >= 0 ? `+₦${totalDifference.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : `-₦${Math.abs(totalDifference).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Require Reason */}
                <div className="space-y-1.5 pt-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-800">
                    Reason for Correction <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                    placeholder="Enter reason for correction..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsReviewing(false)}
                  className="px-5 py-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Back to Edit
                </button>

                <button
                  type="button"
                  disabled={isSaving || !correctionReason.trim()}
                  onClick={handleConfirmSave}
                  className={`px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all ${
                    isSaving || !correctionReason.trim()
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs cursor-pointer'
                  }`}
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Saving Correction...</span>
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      <span>Confirm & Save Correction</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 text-sm">
          No saved deduction records found for this member to edit.
        </div>
      )}
    </div>
  );
}
