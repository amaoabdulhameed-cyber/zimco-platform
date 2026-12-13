import React from 'react';
import { 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  UserX, 
  Download, 
  ArrowRight, 
  ShieldAlert, 
  FileSpreadsheet,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PushSummaryResult } from '../../types/importBatch';
import * as XLSX from 'xlsx';

interface PushSummaryModalProps {
  isOpen: boolean;
  summary: PushSummaryResult | null;
  onClose: () => void;
  onNavigateToReview?: () => void;
  showToast?: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

export default function PushSummaryModal({
  isOpen,
  summary,
  onClose,
  onNavigateToReview,
  showToast
}: PushSummaryModalProps) {
  if (!isOpen || !summary) return null;

  const hasUnmatched = summary.unmatchedCount > 0;

  const handleExportUnmatched = () => {
    if (!summary.unmatchedRecords || summary.unmatchedRecords.length === 0) return;

    const data = summary.unmatchedRecords.map((item, idx) => ({
      'S/N': idx + 1,
      'Sheet ID': item.id,
      'Cooperator Name in Sheet': item.name,
      'Total Deduction (NGN)': item.total,
      'Unmatched Reason': item.reason || 'No matching registered member record found in ledger database'
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Unmatched_Members');
    XLSX.writeFile(wb, `ZIMCO_Unmatched_Push_${summary.cycleMonth.replace(/\s+/g, '_')}.xlsx`);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className={`p-6 border-b flex items-start justify-between gap-4 ${
            hasUnmatched 
              ? 'bg-amber-50/70 border-amber-200/80 text-amber-950' 
              : 'bg-emerald-50/70 border-emerald-200/80 text-emerald-950'
          }`}>
            <div className="flex items-start gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                hasUnmatched ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
              }`}>
                {hasUnmatched ? <AlertTriangle size={24} /> : <CheckCircle2 size={24} />}
              </div>
              <div>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  hasUnmatched ? 'bg-amber-200/80 text-amber-800' : 'bg-emerald-200/80 text-emerald-800'
                }`}>
                  Month: {summary.monthName || summary.cycleMonth}
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  {hasUnmatched 
                    ? `Pushed to ${summary.matchedCount} of ${summary.totalProcessed} members — ${summary.unmatchedCount} need attention`
                    : `Pushed to ${summary.matchedCount} of ${summary.totalProcessed} members (All matched)`}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {hasUnmatched
                    ? `Allocations were applied for matched accounts. The ${summary.unmatchedCount} unmatched row${summary.unmatchedCount === 1 ? '' : 's'} listed below require manual verification.`
                    : `All rows from this spreadsheet matched valid cooperator ledger records and have been pushed directly to member passbooks.`}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition cursor-pointer"
              title="Close modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Processed</span>
                <p className="text-lg font-bold text-slate-900 mt-0.5">{summary.totalProcessed}</p>
              </div>
              <div className="p-3 bg-emerald-50/60 border border-emerald-200/60 rounded-xl text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Matched & Pushed</span>
                <p className="text-lg font-bold text-emerald-800 mt-0.5">{summary.matchedCount}</p>
              </div>
              <div className={`p-3 rounded-xl text-center border ${
                hasUnmatched 
                  ? 'bg-amber-50/80 border-amber-200 text-amber-800' 
                  : 'bg-slate-50 border-slate-200/80 text-slate-500'
              }`}>
                <span className="text-[10px] font-bold uppercase tracking-wider">Unmatched Rows</span>
                <p className="text-lg font-bold mt-0.5">{summary.unmatchedCount}</p>
              </div>
            </div>

            {/* Unmatched List Section */}
            {hasUnmatched && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserX size={16} className="text-amber-600" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Unmatched Members ({summary.unmatchedCount})
                    </h4>
                  </div>
                  <button
                    onClick={handleExportUnmatched}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer"
                  >
                    <Download size={13} />
                    Export List (.xlsx)
                  </button>
                </div>

                <div className="border border-amber-200/80 rounded-xl overflow-hidden bg-amber-50/30">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-amber-100/60 text-[10px] font-bold uppercase tracking-wider text-amber-900 border-b border-amber-200">
                        <th className="py-2.5 px-3 w-10">S/N</th>
                        <th className="py-2.5 px-3">Sheet Name</th>
                        <th className="py-2.5 px-3">Sheet ID</th>
                        <th className="py-2.5 px-3 text-right">Deduction (₦)</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-200/50">
                      {summary.unmatchedRecords.map((item, idx) => (
                        <tr key={`${item.id}-${idx}`} className="hover:bg-amber-100/40">
                          <td className="py-2.5 px-3 text-slate-500 font-medium">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-800">{item.name}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{item.id || '—'}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-800">
                            ₦{Number(item.total || 0).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-200 rounded text-[10px] font-bold">
                              <HelpCircle size={10} />
                              Unmatched — needs review
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-2 text-[11px] text-slate-600">
                  <ShieldAlert size={15} className="text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    To resolve unmatched rows, open the <strong>Review Worksheet</strong> to verify that the cooperator's ID or Full Name matches their registered profile in Member Management.
                  </span>
                </div>
              </div>
            )}

            {!hasUnmatched && (
              <div className="p-6 text-center space-y-2 bg-emerald-50/40 border border-emerald-100 rounded-xl">
                <CheckCircle2 size={36} className="text-emerald-600 mx-auto" />
                <p className="text-sm font-bold text-emerald-950">Clean Ingestion & Reconciliation</p>
                <p className="text-xs text-emerald-800 max-w-md mx-auto">
                  Every cooperator row was matched to an active registered profile. Member passbooks and monthly ledger statements are fully up-to-date.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="text-[11px] text-slate-500">
              Batch archived in <strong>Import History</strong>
            </div>

            <div className="flex items-center gap-2">
              {hasUnmatched && onNavigateToReview && (
                <button
                  onClick={() => {
                    onClose();
                    onNavigateToReview();
                  }}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>Review in Workbench</span>
                  <ArrowRight size={13} />
                </button>
              )}
              <button
                onClick={onClose}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
              >
                Close Summary
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
