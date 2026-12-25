import React from 'react';
import { X, Printer, FileText } from 'lucide-react';
import { MonthlySavingsRecordItem } from '../MonthlySavingsPassbookTable';
import { getVisibleMemberAccounts, ZimcoRecordFieldKey } from '../../lib/memberAccounts';
import {
  PrintDocumentHeader,
  PrintDocumentFooter,
  formatPrintRef,
} from '../shared/PrintDocumentLayout';

interface MonthlyDeductionSlipModalProps {
  record: MonthlySavingsRecordItem | null;
  memberData: any;
  onClose: () => void;
}

export const MonthlyDeductionSlipModal: React.FC<MonthlyDeductionSlipModalProps> = ({
  record,
  memberData,
  onClose,
}) => {
  if (!record) return null;

  const formatCurrency = (val?: number) => {
    return `₦${Number(val || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const handlePrint = () => {
    window.print();
  };

  const os = Number(record.ordinarySavings || 0);
  const ss = Number(record.specialSavings || 0);
  const ia = Number(record.investment || 0);
  const mc = Number(record.muslimCommunity || 0);
  const lr = Number(record.loanReimbursement || 0);
  const total = Number(record.total || os + ss + ia + mc + lr);

  const cycleAmounts: Record<ZimcoRecordFieldKey, number> = {
    ordinarySavings: os,
    specialSavings: ss,
    investment: ia,
    muslimCommunity: mc,
    loanReimbursement: lr,
  };

  const visibleAccounts = getVisibleMemberAccounts(memberData, cycleAmounts);
  const memberName = memberData?.fullName || memberData?.name || 'Cooperative Member';
  const memberId = memberData?.id || 'ZIM-001';
  const dateGenerated = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const referenceId = formatPrintRef('SLIP', `${memberId}-${record.month || record.cycle || ''}`);

  return (
    <div
      id="zimco-deduction-slip-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #zimco-deduction-slip-backdrop {
            position: static !important;
            background: #ffffff !important;
            padding: 0 !important;
          }
          #zimco-deduction-slip-card,
          #zimco-deduction-slip-card * {
            visibility: visible !important;
          }
          #zimco-deduction-slip-card {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
          }
        }
      `}</style>
      <div
        id="zimco-deduction-slip-card"
        className="bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 relative my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen-Only Action Bar */}
        <div className="print:hidden flex items-center justify-between border-b border-outline-variant/40 pb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#059669] flex items-center justify-center font-bold">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="font-headline font-bold text-base text-on-surface">
                Monthly Deduction Slip
              </h3>
              <p className="text-xs text-on-surface-variant font-mono">
                Cycle: {record.month}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold transition cursor-pointer"
            >
              <Printer size={14} />
              <span>Print Slip</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition cursor-pointer"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Clean Formal Printable Slip */}
        <div className="zimco-print-sheet space-y-5 bg-white p-6 rounded-lg border border-[#E5E9E7] text-[#0F172A] print:border-none print:p-0">
          <PrintDocumentHeader
            documentTitle="Monthly Deduction Slip"
            period={record.month || record.cycle || 'Payroll Cycle'}
            primaryLabel="Member Name / ID"
            primaryValue={`${memberName} (${memberId})`}
            primarySubValue={memberData?.department || undefined}
            dateGenerated={dateGenerated}
            generatedBy="ZIMCO Member Portal"
            referenceId={referenceId}
          />

          <div className="space-y-2">
            <h4 className="font-headline font-bold text-[11px] uppercase tracking-wider text-[#062C22]">
              Itemized Monthly Account Allocations
            </h4>
            <table className="zimco-print-table text-xs">
              <thead>
                <tr>
                  <th className="text-left">Account</th>
                  <th className="text-left">Ledger Code</th>
                  <th className="zimco-print-num">Deduction (₦)</th>
                </tr>
              </thead>
              <tbody>
                {visibleAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-[#64748B] text-xs">
                      No account allocations recorded for this cycle.
                    </td>
                  </tr>
                ) : (
                  visibleAccounts.map((acc) => {
                    const amount = cycleAmounts[acc.recordField];
                    return (
                      <tr key={acc.key}>
                        <td className="font-semibold text-[#0F172A]">{acc.label}</td>
                        <td className="font-mono text-[11px] text-[#64748B]">{acc.glCode}</td>
                        <td className="zimco-print-num font-mono font-semibold text-[#0F172A]">
                          {formatCurrency(amount)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="uppercase text-[11px] font-bold tracking-wider text-[#062C22]">
                    Total Monthly Deductions
                  </td>
                  <td className="zimco-print-num font-mono font-bold text-sm text-[#062C22]">
                    {formatCurrency(total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <PrintDocumentFooter referenceId={referenceId} />
        </div>

        {/* Screen-Only Footer Button */}
        <div className="print:hidden flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-bold transition cursor-pointer"
          >
            Close Slip
          </button>
        </div>
      </div>
    </div>
  );
};
