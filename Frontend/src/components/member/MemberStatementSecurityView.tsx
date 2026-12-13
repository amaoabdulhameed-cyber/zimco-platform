import React, { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  FileDown,
  Award,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
  Calendar,
  X,
} from 'lucide-react';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';
import { MonthlySavingsRecordItem } from '../MonthlySavingsPassbookTable';
import { apiClient } from '../../lib/apiClient';

interface MemberStatementSecurityViewProps {
  memberData: any;
  transactions: any[];
  monthlySavingsRecords: MonthlySavingsRecordItem[];
  loans: any[];
  isBalancesHidden?: boolean;
  onDownloadPDF: (scopeAccount?: string) => void;
  isDownloadingPDF: boolean;
  onBackToOverview: () => void;
  openCertificateInitially?: boolean;
  onCertificateClosed?: () => void;
}

export const MemberStatementSecurityView: React.FC<MemberStatementSecurityViewProps> = ({
  memberData,
  transactions = [],
  monthlySavingsRecords = [],
  loans = [],
  isBalancesHidden = false,
  onDownloadPDF,
  isDownloadingPDF,
  onBackToOverview,
  openCertificateInitially = false,
  onCertificateClosed,
}) => {
  // Available years extracted from passbook records and transactions
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    const extractYear = (str?: string) => {
      const m = String(str || '').match(/20\d\d/);
      if (m) years.add(m[0]);
    };
    monthlySavingsRecords.forEach((r) => {
      extractYear(r.month);
      extractYear(r.cycle);
      extractYear(r.date);
    });
    transactions.forEach((t) => {
      extractYear(t.date);
      extractYear(t.createdAt);
    });
    years.add(String(new Date().getFullYear()));
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [monthlySavingsRecords, transactions]);

  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [showClearanceModal, setShowClearanceModal] = useState<boolean>(
    openCertificateInitially
  );

  useEffect(() => {
    if (openCertificateInitially) {
      setShowClearanceModal(true);
    }
  }, [openCertificateInitially]);

  // 4-Digit Transaction PIN Setup Card state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showPinValues, setShowPinValues] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [pinStatus, setPinStatus] = useState<{
    status: 'idle' | 'submitting' | 'success' | 'error';
    message?: string;
  }>({ status: 'idle' });

  const os = Number(memberData?.ordinarySavings || 0);
  const ss = Number(memberData?.specialSavings || 0);
  const ia = Number(memberData?.investment ?? memberData?.investmentAmount ?? 0);
  const cp = Number(memberData?.commodityPurchase ?? memberData?.commoditySavings ?? 0);
  const mca = Number(
    memberData?.muslimCommunity ??
      memberData?.muslimCommunitySavings ??
      memberData?.muslimSavings ??
      0
  );
  const outstandingLoans = Number(memberData?.outstandingLoans ?? 0);
  const totalEquity = os + ss + ia + cp + mca;

  const settledLoans = useMemo(() => {
    return (Array.isArray(loans) ? loans : []).filter((loan) => {
      const approved = Number(
        loan.amountApproved || loan.principalAmount || loan.principal || loan.amount || 0
      );
      const charge = Number(loan.charge || approved * 0.05);
      const totalRepayable = approved + charge;
      const paid = Number(loan.amountPaidSoFar || loan.repaidAmount || 0);
      const balance = Number(
        loan.outstandingBalance ?? Math.max(0, totalRepayable - paid)
      );
      return balance === 0 || loan.status?.toLowerCase() === 'liquidated';
    });
  }, [loans]);

  const hasSettledLoan = settledLoans.length > 0;
  const primarySettledLoan = settledLoans[0] || null;

  const filteredPassbook = useMemo(() => {
    if (selectedYear === 'all') return monthlySavingsRecords;
    return monthlySavingsRecords.filter((rec) => {
      const blob = `${rec.month} ${rec.cycle} ${rec.date}`;
      return blob.includes(selectedYear) || !/20\d\d/.test(blob);
    });
  }, [monthlySavingsRecords, selectedYear]);

  const filteredTransactions = useMemo(() => {
    if (selectedYear === 'all') return transactions;
    return transactions.filter((tx) => {
      const blob = `${tx.date || ''} ${tx.createdAt || ''}`;
      return blob.includes(selectedYear) || !/20\d\d/.test(blob);
    });
  }, [transactions, selectedYear]);

  const passbookTotals = useMemo(() => {
    return filteredPassbook.reduce(
      (acc, rec) => {
        const rowOs = Number(rec.ordinarySavings) || 0;
        const rowSs = Number(rec.specialSavings) || 0;
        const rowCp = Number(rec.commodityPurchase) || 0;
        const rowLr = Number(rec.loanReimbursement) || 0;
        const rowTotal = Number(rec.total) || rowOs + rowSs + rowCp + rowLr;
        return {
          os: acc.os + rowOs,
          ss: acc.ss + rowSs,
          cp: acc.cp + rowCp,
          lr: acc.lr + rowLr,
          total: acc.total + rowTotal,
        };
      },
      { os: 0, ss: 0, cp: 0, lr: 0, total: 0 }
    );
  }, [filteredPassbook]);

  const formatCurrency = (val: number, maskable = false) => {
    if (maskable && isBalancesHidden) return '₦ ••••••';
    return `₦${Number(val || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const handlePrintStatement = () => {
    window.print();
  };

  const memberFullName =
    memberData?.fullName ||
    memberData?.name ||
    localStorage.getItem('zimco_name') ||
    'Cooperative Member';
  const memberCode =
    memberData?.id || localStorage.getItem('zimco_id') || 'ZIM-001';
  const memberDepartment = memberData?.department || 'Member Services';

  const handlePinSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinStatus({ status: 'idle' });

    if (!/^\d{4}$/.test(newPin)) {
      setPinStatus({
        status: 'error',
        message: 'New Transaction PIN must be exactly 4 numeric digits.',
      });
      return;
    }

    if (newPin !== confirmPin) {
      setPinStatus({
        status: 'error',
        message: 'New PIN and Confirm PIN do not match.',
      });
      return;
    }

    if (!currentPassword.trim()) {
      setPinStatus({
        status: 'error',
        message: 'Please enter your current account password to authorize PIN setup.',
      });
      return;
    }

    setPinStatus({ status: 'submitting' });

    try {
      const authApi = (apiClient as any).auth;
      if (authApi && typeof authApi.setTransactionPin === 'function') {
        await authApi.setTransactionPin({
          memberId: memberCode,
          pin: newPin,
          currentPassword,
        });
      } else {
        const token = localStorage.getItem('zimco_token');
        const baseUrl =
          (import.meta as any).env?.VITE_API_URL || 'http://localhost:8080';
        const res = await fetch(`${baseUrl}/api/auth/transaction-pin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            memberId: memberCode,
            pin: newPin,
            currentPassword,
          }),
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.detail || 'Unable to verify password or save Transaction PIN.'
          );
        }
      }

      try {
        await apiClient.audit.log({
          action: 'MEMBER_TRANSACTION_PIN_UPDATED',
          memberId: memberCode,
          details: `4-digit transaction PIN updated by ${memberFullName}`,
        });
      } catch {
        // Non-blocking audit log
      }

      setNewPin('');
      setConfirmPin('');
      setCurrentPassword('');
      setPinStatus({
        status: 'success',
        message: '4-Digit Transaction PIN saved and activated for payouts and store checkouts.',
      });
    } catch (err: any) {
      setPinStatus({
        status: 'error',
        message: err?.message || 'Unable to save Transaction PIN.',
      });
    }
  };

  const statementPeriodLabel =
    selectedYear === 'all' ? 'All Recorded Years' : `Year ${selectedYear}`;
  const datePrintedLabel = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="space-y-6 pb-12 print:pb-0">
      {/* Scoped Print Styles for Statement & Loan Clearance Certificate */}
      <style>{`
        @media print {
          @page {
            margin: 12mm;
            size: auto;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          header,
          aside,
          nav,
          .print\:hidden {
            display: none !important;
          }
          #zimco-member-statement table tr {
            break-inside: avoid;
          }
          ${
            showClearanceModal
              ? `
          body * {
            visibility: hidden !important;
          }
          #zimco-loan-clearance-backdrop {
            position: static !important;
            background: #ffffff !important;
            padding: 0 !important;
          }
          #zimco-loan-clearance-certificate,
          #zimco-loan-clearance-certificate * {
            visibility: visible !important;
          }
          #zimco-loan-clearance-certificate {
            position: absolute !important;
            left: 0 !important;
            right: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 680px !important;
            margin: 0 auto !important;
            padding: 28px !important;
            background: #ffffff !important;
            box-shadow: none !important;
          }
          `
              : ''
          }
        }
      `}</style>

      {/* Top Action & Filter Toolbar (hidden on print) */}
      <div className="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
          <span className="text-xs font-bold text-on-surface">
            Statement &amp; Security
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/60 rounded-xl px-3 py-1.5">
            <Calendar size={14} className="text-primary" />
            <label
              htmlFor="statement-year-filter"
              className="text-[11px] font-bold text-on-surface-variant"
            >
              Year:
            </label>
            <select
              id="statement-year-filter"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-transparent text-xs font-bold text-on-surface focus:outline-none cursor-pointer"
            >
              <option value="all">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowClearanceModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary-container text-on-secondary-container border border-secondary/30 text-xs font-bold hover:opacity-90 transition cursor-pointer"
          >
            <Award size={15} />
            <span>
              {hasSettledLoan
                ? 'View Loan Clearance Certificate'
                : 'Clearance & Standing Certificate'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadPDF()}
            disabled={isDownloadingPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant/60 text-xs font-bold transition cursor-pointer disabled:opacity-50"
          >
            <FileDown size={15} className="text-primary" />
            <span>{isDownloadingPDF ? 'Generating...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintStatement}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition shadow-xs cursor-pointer"
          >
            <Printer size={15} />
            <span>Print / Save PDF Statement</span>
          </button>
        </div>
      </div>

      {/* Printable Statement of Account Sheet */}
      <section
        id="zimco-member-statement"
        className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6 print:border-none print:shadow-none print:p-0 print:rounded-none print:bg-white"
      >
        {/* Clean Cooperative Statement Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-primary/20 pb-5">
          <div className="flex items-center gap-4">
            <img
              src={zimcoLogo}
              alt="ZIMCO Cooperative Society Logo"
              className="w-16 h-16 object-contain rounded-xl border border-slate-200 p-1 bg-white shrink-0"
              style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              referrerPolicy="no-referrer"
            />
            <div>
              <p className="text-[11px] font-bold text-primary uppercase tracking-widest">
                ZIMCO Cooperative Society
              </p>
              <h1 className="font-headline text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Official Member Statement of Account
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Statement Period:{' '}
                <strong className="text-slate-900">{statementPeriodLabel}</strong>
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs space-y-1 min-w-[230px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Member Name:</span>
              <span className="font-bold text-slate-900 text-right">{memberFullName}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Member ID:</span>
              <span className="font-mono font-bold text-slate-900">{memberCode}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Department / Unit:</span>
              <span className="font-medium text-slate-800 text-right">{memberDepartment}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Date Printed:</span>
              <span className="font-semibold text-slate-800 tabular-nums">{datePrintedLabel}</span>
            </div>
          </div>
        </div>

        {/* Account Balances Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">
              Ordinary Savings
            </span>
            <p className="font-mono font-bold text-sm text-slate-900 tabular-nums mt-1">
              {formatCurrency(os, true)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">
              Special Savings
            </span>
            <p className="font-mono font-bold text-sm text-slate-900 tabular-nums mt-1">
              {formatCurrency(ss, true)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">
              Commodity Purchase
            </span>
            <p className="font-mono font-bold text-sm text-slate-900 tabular-nums mt-1">
              {formatCurrency(cp, true)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">
              Investment
            </span>
            <p className="font-mono font-bold text-sm text-slate-900 tabular-nums mt-1">
              {formatCurrency(ia, true)}
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">
              Muslim Community
            </span>
            <p className="font-mono font-bold text-sm text-slate-900 tabular-nums mt-1">
              {formatCurrency(mca, true)}
            </p>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
            <span className="text-[10px] font-bold text-emerald-900 uppercase block">
              Total Cooperative Equity
            </span>
            <p className="font-mono font-extrabold text-sm text-emerald-900 tabular-nums mt-1">
              {formatCurrency(totalEquity, true)}
            </p>
          </div>
        </div>

        {/* Clean Passbook Ledger Table */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-base text-slate-900">
              Passbook Deduction Ledger
            </h2>
            <span className="print:hidden text-xs text-slate-500 font-mono">
              {filteredPassbook.length} cycle(s)
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs min-w-[600px] border-collapse">
              <thead className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Period / Month</th>
                  <th className="py-2.5 px-3 font-bold text-right">Ordinary Savings (₦)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Special Savings (₦)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Commodity Deduction (₦)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Loan Repayment (₦)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total Deducted (₦)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {filteredPassbook.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-slate-500"
                    >
                      No payroll deduction cycles found for the selected period.
                    </td>
                  </tr>
                ) : (
                  filteredPassbook.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {rec.month || rec.cycle}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {formatCurrency(rec.ordinarySavings)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {formatCurrency(rec.specialSavings)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {formatCurrency(rec.commodityPurchase)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {formatCurrency(rec.loanReimbursement)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-900 tabular-nums">
                        {formatCurrency(rec.total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredPassbook.length > 0 && (
                <tfoot>
                  <tr className="bg-emerald-50/80 border-t-2 border-emerald-900/20 font-bold text-slate-900">
                    <td className="py-3 px-3 uppercase text-[11px] tracking-wider text-emerald-950">
                      Totals ({filteredPassbook.length} period
                      {filteredPassbook.length === 1 ? '' : 's'})
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(passbookTotals.os)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(passbookTotals.ss)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(passbookTotals.cp)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatCurrency(passbookTotals.lr)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-emerald-950 tabular-nums">
                      {formatCurrency(passbookTotals.total)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Itemized Transactions Table */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-bold text-base text-slate-900">
              Recent Ledger Transactions
            </h2>
            <span className="print:hidden text-xs text-slate-500 font-mono">
              {filteredTransactions.length} entry(ies)
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs min-w-[520px] border-collapse">
              <thead className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Date</th>
                  <th className="py-2.5 px-3 font-bold">Description</th>
                  <th className="py-2.5 px-3 font-bold">Account</th>
                  <th className="py-2.5 px-3 font-bold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-6 text-center text-xs text-slate-500"
                    >
                      No itemized receipts recorded for this period.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx, idx) => (
                    <tr key={tx.id || idx}>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {tx.date || 'Recent'}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {tx.description}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {tx.account || 'Cooperative Ledger'}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap ${
                          tx.type === 'credit' ? 'text-emerald-800' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'credit' ? '+' : '-'}
                        {tx.amount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Statement Certification Footer */}
        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-primary shrink-0" />
            <span>
              Official Member Statement of Account — ZIMCO Cooperative Society Ledger
            </span>
          </div>
          <span className="font-mono">Printed {datePrintedLabel}</span>
        </div>
      </section>

      {/* 4-Digit Transaction PIN Setup Card (hidden on print) */}
      <section className="print:hidden bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5 max-w-2xl">
        <div className="flex items-start gap-3 border-b border-outline-variant/40 pb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="font-headline font-bold text-lg text-on-surface">
              4-Digit Transaction PIN Setup
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Create or update your 4-digit authorization PIN used for payouts and commodity checkouts.
            </p>
          </div>
        </div>

        {pinStatus.status === 'success' && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
            <CheckCircle2 size={16} className="text-emerald-700 shrink-0 mt-0.5" />
            <span>{pinStatus.message}</span>
          </div>
        )}

        {pinStatus.status === 'error' && (
          <div className="p-3.5 rounded-xl bg-error-container text-on-error-container text-xs flex items-start gap-2">
            <AlertCircle size={16} className="text-error shrink-0 mt-0.5" />
            <span>{pinStatus.message}</span>
          </div>
        )}

        <form onSubmit={handlePinSetupSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">
                New PIN (4 Digits)
              </label>
              <div className="relative">
                <input
                  type={showPinValues ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  required
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3.5 py-2.5 pr-10 text-sm font-mono tracking-widest text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPinValues((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
                  aria-label="Toggle PIN visibility"
                >
                  {showPinValues ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">
                Confirm PIN
              </label>
              <input
                type={showPinValues ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                required
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                placeholder="••••"
                className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3.5 py-2.5 text-sm font-mono tracking-widest text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrentPassword ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your account password"
                className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl px-3.5 py-2.5 pr-10 text-xs text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={pinStatus.status === 'submitting'}
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition shadow-xs disabled:opacity-50 cursor-pointer"
          >
            {pinStatus.status === 'submitting' ? 'Saving PIN...' : 'Save 4-Digit Transaction PIN'}
          </button>
        </form>
      </section>

      {/* Loan Clearance / Standing Certificate Modal */}
      {showClearanceModal && (
        <div
          id="zimco-loan-clearance-backdrop"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            id="zimco-loan-clearance-certificate"
            className="bg-white border-2 border-primary/30 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 relative print:shadow-none"
          >
            <button
              type="button"
              onClick={() => {
                setShowClearanceModal(false);
                if (onCertificateClosed) onCertificateClosed();
              }}
              className="print:hidden absolute top-4 right-4 p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
              aria-label="Close clearance certificate"
            >
              <X size={18} />
            </button>

            <div className="text-center space-y-2 border-b border-slate-200 pb-4">
              <img
                src={zimcoLogo}
                alt="ZIMCO Cooperative Society Seal"
                className="w-14 h-14 object-contain mx-auto rounded-xl border border-slate-200 bg-white p-1"
                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                referrerPolicy="no-referrer"
              />
              <p className="text-[11px] font-bold text-primary uppercase tracking-widest">
                ZIMCO Cooperative Society
              </p>
              <p className="text-[10px] font-bold text-secondary uppercase tracking-widest">
                {primarySettledLoan
                  ? 'Certificate of Full Loan Liquidation'
                  : 'Member Financial Standing & Clearance'}
              </p>
              <h3 className="font-headline text-xl font-extrabold text-slate-900">
                {primarySettledLoan
                  ? 'Official Member Loan Clearance Certificate'
                  : 'Official Cooperative Standing Certificate'}
              </h3>
            </div>

            {primarySettledLoan ? (
              <div className="space-y-3 text-xs text-slate-800 leading-relaxed">
                <p>
                  This is to certify that{' '}
                  <strong>{memberFullName}</strong> (Member ID:{' '}
                  <span className="font-mono font-bold">{memberCode}</span>) has
                  fully repaid and liquidated the cooperative loan facility detailed below with zero outstanding balance:
                </p>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Department / Unit:</span>
                    <strong className="text-slate-900">{memberDepartment}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Purpose:</span>
                    <strong className="text-slate-900 text-right">
                      {primarySettledLoan.detailedNarration ||
                        primarySettledLoan.purpose ||
                        'Cooperative Credit Facility'}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Principal Approved:</span>
                    <strong className="font-mono text-slate-900">
                      {formatCurrency(
                        Number(
                          primarySettledLoan.amountApproved ||
                            primarySettledLoan.principalAmount ||
                            primarySettledLoan.principal ||
                            primarySettledLoan.amount ||
                            0
                        )
                      )}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
                    <span className="text-slate-500">Outstanding Balance:</span>
                    <strong className="font-mono text-emerald-800">₦0.00 (CLEARED)</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Date Printed:</span>
                    <strong className="tabular-nums text-slate-800">{datePrintedLabel}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-800 leading-relaxed">
                <p>
                  This is to certify the current cooperative financial standing of{' '}
                  <strong>{memberFullName}</strong> (Member ID:{' '}
                  <span className="font-mono font-bold">{memberCode}</span>):
                </p>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Department / Unit:</span>
                    <strong className="text-slate-900">{memberDepartment}</strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Total Cooperative Equity:</span>
                    <strong className="font-mono text-emerald-900">
                      {formatCurrency(totalEquity)}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
                    <span className="text-slate-500">Active Loan Exposure:</span>
                    <strong className="font-mono text-slate-900">
                      {formatCurrency(outstandingLoans)}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Date Printed:</span>
                    <strong className="tabular-nums text-slate-800">{datePrintedLabel}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-6 pt-4 text-[10px] text-slate-500">
              <div className="border-t border-slate-300 pt-1.5 text-center">General Secretary</div>
              <div className="border-t border-slate-300 pt-1.5 text-center">Treasury / Audit Seal</div>
            </div>

            <div className="print:hidden flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowClearanceModal(false);
                  if (onCertificateClosed) onCertificateClosed();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 cursor-pointer"
              >
                <Printer size={14} />
                <span>Print Certificate</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
