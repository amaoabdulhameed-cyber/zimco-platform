import React, { useState, useMemo } from 'react';
import { Printer, FileDown, Award, ArrowLeft, Calendar, X } from 'lucide-react';
import { MonthlySavingsRecordItem } from '../MonthlySavingsPassbookTable';
import {
  PrintDocumentHeader,
  PrintDocumentFooter,
  formatPrintRef,
} from '../shared/PrintDocumentLayout';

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
  transactions,
  monthlySavingsRecords,
  loans,
  isBalancesHidden = false,
  onDownloadPDF,
  isDownloadingPDF,
  onBackToOverview,
  openCertificateInitially = false,
  onCertificateClosed,
}) => {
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

  const os = Number(memberData?.ordinarySavings || 0);
  const ss = Number(memberData?.specialSavings || 0);
  const ia = Number(memberData?.investment ?? memberData?.investmentAmount ?? 0);
  const mca = Number(
    memberData?.muslimCommunity ??
      memberData?.muslimCommunitySavings ??
      memberData?.muslimSavings ??
      0
  );
  const loanBalance = Number(
    memberData?.outstandingLoans ??
      memberData?.activeLoan ??
      memberData?.loanDisbursement ??
      0
  );
  const netPortfolio = os + ss + ia + mca - loanBalance;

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
        const rowIa = Number(rec.investment) || 0;
        const rowMca = Number(rec.muslimCommunity) || 0;
        const rowLr = Number(rec.loanReimbursement) || 0;
        const rowTotal = Number(rec.total) || rowOs + rowSs + rowIa + rowMca + rowLr;
        return {
          os: acc.os + rowOs,
          ss: acc.ss + rowSs,
          ia: acc.ia + rowIa,
          mca: acc.mca + rowMca,
          lr: acc.lr + rowLr,
          total: acc.total + rowTotal,
        };
      },
      { os: 0, ss: 0, ia: 0, mca: 0, lr: 0, total: 0 }
    );
  }, [filteredPassbook]);

  const formatCurrency = (val: number, maskable = false) => {
    if (maskable && isBalancesHidden) return '₦ ••••••';
    const num = Number(val || 0);
    return `${num < 0 ? '-' : ''}₦${Math.abs(num).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const handlePrintStatement = () => {
    window.print();
  };

  const statementPeriodLabel =
    selectedYear === 'all' ? 'All Recorded Years' : `Year ${selectedYear}`;
  const datePrintedLabel = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const memberFullName =
    memberData?.fullName || localStorage.getItem('zimco_name') || 'Cooperative Member';
  const memberCode =
    memberData?.id || localStorage.getItem('zimco_id') || 'ZIM-001';
  const memberDepartment = memberData?.department || 'Member Services';
  const statementRef = formatPrintRef('STMT', `${memberCode}-${selectedYear}`);
  const clearanceRef = formatPrintRef('CLR', `${memberCode}-${primarySettledLoan?.id || 'LOAN'}`);

  return (
    <div className="space-y-6 pb-12 print:pb-0">
      {/* Scoped Print Rules for Loan Clearance Certificate Modal */}
      <style>{`
        @media print {
          ${
            showClearanceModal && primarySettledLoan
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
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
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

          {hasSettledLoan && (
            <button
              type="button"
              onClick={() => setShowClearanceModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary-container text-on-secondary-container border border-secondary/30 text-xs font-bold hover:opacity-90 transition cursor-pointer"
            >
              <Award size={15} />
              <span>View Loan Clearance Certificate</span>
            </button>
          )}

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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] text-white text-xs font-bold hover:bg-[#047857] transition shadow-xs cursor-pointer"
          >
            <Printer size={15} />
            <span>Print Statement</span>
          </button>
        </div>
      </div>

      {/* Printable Statement of Account Sheet */}
      <section
        id="zimco-member-statement"
        className="zimco-print-sheet bg-white border border-[#E5E9E7] rounded-2xl p-6 sm:p-8 shadow-xs space-y-6 text-[#0F172A] print:border-none print:shadow-none print:p-0 print:rounded-none"
      >
        <PrintDocumentHeader
          documentTitle="Account Statement"
          period={statementPeriodLabel}
          primaryLabel="Member Name / ID"
          primaryValue={`${memberFullName} (${memberCode})`}
          primarySubValue={memberDepartment}
          dateGenerated={datePrintedLabel}
          generatedBy="ZIMCO Member Portal"
          referenceId={statementRef}
        />

        {/* Canonical 5 Accounts Summary Table */}
        <div className="space-y-2">
          <h3 className="font-headline font-bold text-[11px] uppercase tracking-wider text-[#062C22]">
            Account Balances Summary
          </h3>
          <div className="overflow-x-auto">
            <table className="zimco-print-table text-xs">
              <thead>
                <tr>
                  <th className="text-left">Account</th>
                  <th className="zimco-print-num">Current Balance (₦)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-medium text-[#0F172A]">Ordinary Savings</td>
                  <td className="zimco-print-num font-mono font-semibold text-[#0F172A]">
                    {formatCurrency(os, true)}
                  </td>
                </tr>
                <tr>
                  <td className="font-medium text-[#0F172A]">Special Savings</td>
                  <td className="zimco-print-num font-mono font-semibold text-[#0F172A]">
                    {formatCurrency(ss, true)}
                  </td>
                </tr>
                <tr>
                  <td className="font-medium text-[#0F172A]">Investment Account</td>
                  <td className="zimco-print-num font-mono font-semibold text-[#0F172A]">
                    {formatCurrency(ia, true)}
                  </td>
                </tr>
                <tr>
                  <td className="font-medium text-[#0F172A]">Muslim Community</td>
                  <td className="zimco-print-num font-mono font-semibold text-[#0F172A]">
                    {formatCurrency(mca, true)}
                  </td>
                </tr>
                <tr>
                  <td className="font-medium text-[#0F172A]">Loan Disbursement</td>
                  <td
                    className={`zimco-print-num font-mono font-semibold ${
                      loanBalance > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
                    }`}
                  >
                    {loanBalance > 0 ? `-${formatCurrency(loanBalance, true)}` : '₦0.00'}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td className="uppercase text-[11px] font-bold tracking-wider text-[#062C22]">
                    Net Portfolio Position
                  </td>
                  <td className="zimco-print-num font-mono font-bold text-sm text-[#062C22]">
                    {formatCurrency(netPortfolio, true)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Clean Passbook Deduction Ledger Table (Canonical 5 Accounts) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-headline font-bold text-[11px] uppercase tracking-wider text-[#062C22]">
              Monthly Deduction Ledger
            </h3>
            <span className="print:hidden text-[11px] text-[#64748B] font-mono">
              {filteredPassbook.length} cycle(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="zimco-print-table text-xs min-w-[640px]">
              <thead>
                <tr>
                  <th className="text-left">Period</th>
                  <th className="zimco-print-num">Ordinary Savings</th>
                  <th className="zimco-print-num">Special Savings</th>
                  <th className="zimco-print-num">Investment Account</th>
                  <th className="zimco-print-num">Muslim Community</th>
                  <th className="zimco-print-num">Loan Disbursement</th>
                  <th className="zimco-print-num">Total (₦)</th>
                </tr>
              </thead>
              <tbody>
                {filteredPassbook.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[#64748B]">
                      No payroll deduction cycles found for the selected period.
                    </td>
                  </tr>
                ) : (
                  filteredPassbook.map((rec) => (
                    <tr key={rec.id}>
                      <td className="font-medium text-[#0F172A] whitespace-nowrap">
                        {rec.month || rec.cycle}
                      </td>
                      <td className="zimco-print-num font-mono text-[#0F172A]">
                        {formatCurrency(Number(rec.ordinarySavings) || 0)}
                      </td>
                      <td className="zimco-print-num font-mono text-[#0F172A]">
                        {formatCurrency(Number(rec.specialSavings) || 0)}
                      </td>
                      <td className="zimco-print-num font-mono text-[#0F172A]">
                        {formatCurrency(Number(rec.investment) || 0)}
                      </td>
                      <td className="zimco-print-num font-mono text-[#0F172A]">
                        {formatCurrency(Number(rec.muslimCommunity) || 0)}
                      </td>
                      <td className="zimco-print-num font-mono text-[#0F172A]">
                        {formatCurrency(Number(rec.loanReimbursement) || 0)}
                      </td>
                      <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                        {formatCurrency(Number(rec.total) || 0)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {filteredPassbook.length > 0 && (
                <tfoot>
                  <tr>
                    <td className="uppercase text-[10px] font-bold tracking-wider text-[#062C22]">
                      Totals ({filteredPassbook.length})
                    </td>
                    <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                      {formatCurrency(passbookTotals.os)}
                    </td>
                    <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                      {formatCurrency(passbookTotals.ss)}
                    </td>
                    <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                      {formatCurrency(passbookTotals.ia)}
                    </td>
                    <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                      {formatCurrency(passbookTotals.mca)}
                    </td>
                    <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                      {formatCurrency(passbookTotals.lr)}
                    </td>
                    <td className="zimco-print-num font-mono font-bold text-[#062C22]">
                      {formatCurrency(passbookTotals.total)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Itemized Transactions Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-headline font-bold text-[11px] uppercase tracking-wider text-[#062C22]">
              Recent Ledger Transactions
            </h3>
            <span className="print:hidden text-[11px] text-[#64748B] font-mono">
              {filteredTransactions.length} entry(ies)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="zimco-print-table text-xs min-w-[520px]">
              <thead>
                <tr>
                  <th className="text-left">Date</th>
                  <th className="text-left">Description</th>
                  <th className="text-left">Account</th>
                  <th className="zimco-print-num">Amount (₦)</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-[#64748B]">
                      No itemized transactions recorded for this period.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx, idx) => (
                    <tr key={tx.id || idx}>
                      <td className="font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                        {tx.date || '—'}
                      </td>
                      <td className="font-medium text-[#0F172A]">{tx.description}</td>
                      <td className="text-[#64748B]">
                        {tx.account || 'Ordinary Savings'}
                      </td>
                      <td
                        className={`zimco-print-num font-mono font-semibold ${
                          tx.type === 'credit' ? 'text-[#059669]' : 'text-[#B91C1C]'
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

        <PrintDocumentFooter referenceId={statementRef} />
      </section>

      {/* Loan Clearance Certificate Modal */}
      {showClearanceModal && primarySettledLoan && (
        <div
          id="zimco-loan-clearance-backdrop"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            id="zimco-loan-clearance-certificate"
            className="zimco-print-sheet bg-white border border-[#E5E9E7] rounded-2xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-5 relative print:shadow-none"
          >
            <button
              type="button"
              onClick={() => {
                setShowClearanceModal(false);
                if (onCertificateClosed) onCertificateClosed();
              }}
              className="print:hidden absolute top-4 right-4 p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F4F6F5] cursor-pointer"
              aria-label="Close clearance certificate"
            >
              <X size={18} />
            </button>

            <PrintDocumentHeader
              documentTitle="Loan Clearance Certificate"
              period="Full Settlement"
              primaryLabel="Member Name / ID"
              primaryValue={`${memberFullName} (${memberCode})`}
              primarySubValue={memberDepartment}
              dateGenerated={datePrintedLabel}
              generatedBy="ZIMCO Treasury & Audit"
              referenceId={clearanceRef}
            />

            <div className="space-y-4 text-xs text-[#0F172A] leading-relaxed">
              <p>
                This certifies that <strong>{memberFullName}</strong> (Member ID:{' '}
                <span className="font-mono font-semibold">{memberCode}</span>) has fully repaid
                and liquidated the cooperative loan facility listed below with zero outstanding
                balance.
              </p>

              <table className="zimco-print-table text-xs">
                <tbody>
                  <tr>
                    <td className="font-semibold text-[#64748B] w-48">Department / Unit</td>
                    <td className="text-right font-medium text-[#0F172A]">{memberDepartment}</td>
                  </tr>
                  <tr>
                    <td className="font-semibold text-[#64748B]">Facility Purpose</td>
                    <td className="text-right font-medium text-[#0F172A]">
                      {primarySettledLoan.detailedNarration ||
                        primarySettledLoan.purpose ||
                        'Loan Disbursement'}
                    </td>
                  </tr>
                  <tr>
                    <td className="font-semibold text-[#64748B]">Principal Approved</td>
                    <td className="zimco-print-num font-mono font-semibold text-[#0F172A]">
                      {formatCurrency(
                        Number(
                          primarySettledLoan.amountApproved ||
                            primarySettledLoan.principalAmount ||
                            primarySettledLoan.principal ||
                            primarySettledLoan.amount ||
                            0
                        )
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="font-semibold text-[#64748B]">Outstanding Balance</td>
                    <td className="zimco-print-num font-mono font-bold text-[#059669]">
                      ₦0.00 (Cleared)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-8 pt-6 text-[10px] text-[#64748B]">
              <div className="border-t border-[#E5E9E7] pt-1.5">General Secretary</div>
              <div className="border-t border-[#E5E9E7] pt-1.5 text-right">
                Internal Audit / Treasury
              </div>
            </div>

            <PrintDocumentFooter referenceId={clearanceRef} />

            <div className="print:hidden flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowClearanceModal(false);
                  if (onCertificateClosed) onCertificateClosed();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#64748B] hover:bg-[#F4F6F5] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] text-white text-xs font-bold hover:bg-[#047857] cursor-pointer"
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
