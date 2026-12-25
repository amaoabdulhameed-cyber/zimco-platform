import React, { useState } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  FileSpreadsheet, 
  Download, 
  Search, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Users, 
  FileText,
  HelpCircle,
  Eye,
  Trash2
} from 'lucide-react';
import { ImportBatchRecord, HistoricalMemberDeduction } from '../../types/importBatch';
import * as XLSX from 'xlsx';

interface ImportHistoryListProps {
  batches: ImportBatchRecord[];
  onLoadBatchIntoReview?: (batch: ImportBatchRecord) => void;
  onDeleteBatch?: (batchId: string, cycleMonth: string) => void;
  showToast?: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

export default function ImportHistoryList({
  batches,
  onLoadBatchIntoReview,
  onDeleteBatch,
  showToast
}: ImportHistoryListProps) {
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [memberSearchQueries, setMemberSearchQueries] = useState<Record<string, string>>({});

  const toggleBatch = (batchId: string) => {
    setExpandedBatchId(prev => prev === batchId ? null : batchId);
  };

  const handleSearchChange = (batchId: string, q: string) => {
    setMemberSearchQueries(prev => ({ ...prev, [batchId]: q }));
  };

  const handleExportBatch = (batch: ImportBatchRecord, format: 'xlsx' | 'csv' = 'xlsx') => {
    try {
      const data = batch.members.map((m, idx) => ({
        'S/N': m.sn || idx + 1,
        'Member ID': m.id,
        'Cooperator Name': m.name,
        'Ordinary Savings (NGN)': m.ordinarySavings,
        'Special Savings (NGN)': m.specialSavings,
        'Investment (NGN)': m.investment,
        'Loan Reimbursement (NGN)': m.loanReimbursement,
        'Muslim Community (NGN)': m.muslimCommunity,
        'Total Deductions (NGN)': m.total,
        'Status': m.isUnmatched ? 'Unmatched' : 'Matched'
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, batch.cycleMonth.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 31));
      
      const fileName = `ZIMCO_Import_Batch_${batch.cycleMonth.replace(/\s+/g, '_')}.${format}`;
      if (format === 'csv') {
        XLSX.writeFile(wb, fileName, { bookType: 'csv' });
      } else {
        XLSX.writeFile(wb, fileName);
      }

      showToast?.(`Exported historical records for ${batch.cycleMonth} (${format.toUpperCase()})`, 'success');
    } catch (err: any) {
      console.error('Batch export error:', err);
      showToast?.(`Failed to export batch: ${err.message}`, 'error');
    }
  };

  if (!batches || batches.length === 0) {
    return (
      <div className="bg-white border border-outline-variant rounded-2xl p-8 text-center shadow-xs space-y-2">
        <Clock className="w-10 h-10 text-on-surface-variant mx-auto opacity-50" />
        <h4 className="text-sm font-bold text-on-surface font-headline">No Completed Imports Yet</h4>
        <p className="text-xs text-on-surface-variant max-w-md mx-auto">
          Completed and pushed monthly payroll sheets will appear in this history log, allowing you to trace each member's monthly deductions.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-outline-variant rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-outline-variant">
        <div>
          <h3 className="text-base font-bold text-on-surface font-headline flex items-center gap-2">
            <Clock size={18} className="text-primary" />
            <span>Import History</span>
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Archive of completed monthly deduction batches with member-level category breakdowns.
          </p>
        </div>
        <span className="text-xs font-semibold text-on-surface-variant">
          {batches.length} {batches.length === 1 ? 'batch' : 'batches'} on record
        </span>
      </div>

      <div className="divide-y divide-outline-variant border border-outline-variant rounded-xl overflow-hidden">
        {batches.map((batch) => {
          const isExpanded = expandedBatchId === batch.batchId;
          const searchQuery = memberSearchQueries[batch.batchId] || '';
          
          const filteredMembers = (batch.members || []).filter(m => {
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase();
            return (
              m.name.toLowerCase().includes(q) ||
              m.id.toLowerCase().includes(q)
            );
          });

          const hasUnmatched = (batch.unmatchedCount || 0) > 0;

          return (
            <div key={batch.batchId} className="bg-white transition-colors">
              {/* Batch Item Header */}
              <div 
                onClick={() => toggleBatch(batch.batchId)}
                className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer select-none transition-colors ${
                  isExpanded ? 'bg-surface-container-low' : 'hover:bg-surface-container-lowest'
                }`}
              >
                <div className="flex items-start md:items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    hasUnmatched 
                      ? 'bg-amber-100 text-amber-800' 
                      : 'bg-primary-container text-primary'
                  }`}>
                    <Calendar size={18} />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-on-surface">
                        {batch.monthName || batch.cycleMonth}
                      </h4>
                      <span className="text-[10px] text-on-surface-variant font-mono bg-surface-container px-2 py-0.5 rounded border border-outline-variant">
                        {batch.dateFormatted || batch.dateImported?.substring(0, 10)}
                      </span>
                      {hasUnmatched ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          <AlertTriangle size={10} />
                          {batch.matchedCount}/{batch.totalRecords} matched • {batch.unmatchedCount} unmatched
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
                          <CheckCircle2 size={10} />
                          {batch.totalRecords} members (All matched)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      File: <span className="font-mono text-[11px]">{batch.fileName}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                  <div className="text-left md:text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Gross Deductions</span>
                    <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      ₦{Number(batch.totalDeductionsAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportBatch(batch, 'xlsx');
                      }}
                      className="p-2 text-slate-500 hover:text-[#059669] hover:bg-[#ECFDF5] rounded-xl transition cursor-pointer"
                      title="Download Excel Sheet"
                    >
                      <Download size={15} />
                    </button>
                    <div className="p-1.5 text-slate-500">
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </div>
                </div>
              </div>

              {/* Batch Expanded Details */}
              {isExpanded && (
                <div className="p-4 sm:p-5 bg-slate-50/70 border-t border-slate-200 space-y-4">
                  {/* Category Summary Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                    <div className="p-3 bg-white border border-slate-200/80 rounded-xl">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Ordinary Savings</span>
                      <p className="text-xs font-bold font-mono tabular-nums text-[#059669] mt-0.5">
                        ₦{Number(batch.ordinarySavingsTotal || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3 bg-white border border-slate-200/80 rounded-xl">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Special Savings</span>
                      <p className="text-xs font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                        ₦{Number(batch.specialSavingsTotal || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3 bg-white border border-slate-200/80 rounded-xl">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Investments</span>
                      <p className="text-xs font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                        ₦{Number(batch.investmentTotal || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3 bg-white border border-slate-200/80 rounded-xl">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Loan Repayments</span>
                      <p className="text-xs font-bold font-mono tabular-nums text-amber-700 mt-0.5">
                        ₦{Number(batch.loanTotal || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3 bg-white border border-slate-200/80 rounded-xl">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Muslim Community</span>
                      <p className="text-xs font-bold font-mono tabular-nums text-[#059669] mt-0.5">
                        ₦{Number(batch.muslimCommunityTotal || 0).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Unmatched Alert Banner if applicable */}
                  {hasUnmatched && batch.unmatchedMembers && batch.unmatchedMembers.length > 0 && (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-amber-900">
                        <AlertTriangle size={14} className="text-amber-700" />
                        <span>Unmatched Cooperator Rows ({batch.unmatchedMembers.length}):</span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {batch.unmatchedMembers.map((unm, uIdx) => (
                          <span key={uIdx} className="px-2 py-0.5 bg-white rounded-md border border-amber-200 text-[11px] font-semibold text-amber-900 font-mono tabular-nums">
                            {unm.name} ({unm.id || 'No ID'}) — ₦{Number(unm.total || 0).toLocaleString()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Search and Export Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="relative flex-1 max-w-sm">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search cooperator name or ZIM ID..."
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(batch.batchId, e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-all"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onLoadBatchIntoReview && (
                        <button
                          type="button"
                          onClick={() => onLoadBatchIntoReview(batch)}
                          className="px-3 py-2 bg-[#ECFDF5] hover:bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                          title="Load this batch's records into the Review & Verify table"
                        >
                          <Eye size={13} />
                          <span>Load into Review</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleExportBatch(batch, 'xlsx')}
                        className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                      >
                        <FileSpreadsheet size={13} className="text-[#059669]" />
                        <span>Export Excel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportBatch(batch, 'csv')}
                        className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                      >
                        <Download size={13} />
                        <span>Export CSV</span>
                      </button>
                      {onDeleteBatch && (
                        <button
                          type="button"
                          onClick={() => onDeleteBatch(batch.batchId, batch.cycleMonth)}
                          className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                          title="Delete this batch record from history"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Itemized Member Table */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                    <div className="overflow-x-auto max-h-96">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                          <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                            <th className="py-2.5 px-3 w-10">S/N</th>
                            <th className="py-2.5 px-3">Member ID</th>
                            <th className="py-2.5 px-3">Cooperator Name</th>
                            <th className="py-2.5 px-3 text-right">Ord. Savings</th>
                            <th className="py-2.5 px-3 text-right">Spec. Savings</th>
                            <th className="py-2.5 px-3 text-right">Investment</th>
                            <th className="py-2.5 px-3 text-right">Loan Repay</th>
                            <th className="py-2.5 px-3 text-right">MCA</th>
                            <th className="py-2.5 px-3 text-right font-bold">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                          {filteredMembers.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-6 text-center text-slate-500">
                                No cooperator records matching "{searchQuery}"
                              </td>
                            </tr>
                          ) : (
                            filteredMembers.map((m, mIdx) => (
                              <tr key={`${m.id}-${mIdx}`} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-2.5 px-3 text-slate-400 font-mono tabular-nums">{m.sn || mIdx + 1}</td>
                                <td className="py-2.5 px-3">
                                  <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] font-mono text-[11px] font-bold">
                                    {m.id}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-bold text-slate-900">
                                  {m.name}
                                  {m.isUnmatched && (
                                    <span className="ml-1.5 px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[9px] font-bold">
                                      Unmatched
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">₦{Number(m.ordinarySavings || 0).toLocaleString()}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">₦{Number(m.specialSavings || 0).toLocaleString()}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">₦{Number(m.investment || 0).toLocaleString()}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">₦{Number(m.loanReimbursement || 0).toLocaleString()}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">₦{Number(m.muslimCommunity || 0).toLocaleString()}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#059669]">
                                  ₦{Number(m.total || 0).toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
