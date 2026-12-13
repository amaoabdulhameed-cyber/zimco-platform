import React from 'react';
import {
  Upload,
  FileSpreadsheet,
  Download,
  RefreshCcw,
  Search,
  AlertTriangle,
  Sparkles,
  Edit3,
  Trash2,
  Wand2,
  ArrowRight,
  ArrowLeft,
  Check,
  XCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ParsedRawSheet, NormalizedDeductionRecord, DataQualityFlag } from '../../lib/deductionNormalizer';
import { NewMemberCredential } from '../NewMembersCredentialModal';
import { ImportBatchRecord } from '../../types/importBatch';

export interface DeductionRecord {
  id: string;
  name: string;
  date?: string;
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
  commodityPurchase: number;
  loanReimbursement: number;
  muslimCommunity?: number;
  total: number;
  status?: 'valid' | 'warning' | 'error';
  message?: string;
  isModified?: boolean;
  originalValues?: {
    ordinarySavings: number;
    specialSavings: number;
    investment: number;
    commodityPurchase: number;
    loanReimbursement: number;
    muslimCommunity?: number;
  };
  dataQualityFlags?: DataQualityFlag[];
}

interface PayrollImportStepperProps {
  currentStep: 1 | 2 | 3;
  setCurrentStep: (step: 1 | 2 | 3) => void;
  parsedRawSheet: ParsedRawSheet | null;
  importWorkflowStage: 'review' | 'normalization';
  setImportWorkflowStage: (stage: 'review' | 'normalization') => void;
  handleImportClick: () => void;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onFileDrop?: (file: File) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  isParsing: boolean;
  handleNormalizationComplete: (normalizedList: NormalizedDeductionRecord[], specifiedMonth?: string) => void;
  ceilings: { ordinarySavingsCeiling: number; specialSavingsCeiling: number };
  showToast: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
  importedRecords: DeductionRecord[];
  modifiedRecords: DeductionRecord[];
  errorCount: number;
  warnCount: number;
  validCount: number;
  totalPoolSum: number;
  ordSavingsSum: number;
  specSavingsSum: number;
  investSum: number;
  commoditySum: number;
  loanRepaySum: number;
  mcaSum: number;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  diagnosticFilter: 'all' | 'error' | 'warning' | 'valid';
  setDiagnosticFilter: (filter: 'all' | 'error' | 'warning' | 'valid') => void;
  isDeductionsTableExpanded: boolean;
  setIsDeductionsTableExpanded: (expanded: boolean) => void;
  editingRow: DeductionRecord | null;
  setEditingRow: React.Dispatch<React.SetStateAction<DeductionRecord | null>>;
  handleSaveEdit: (e: React.FormEvent) => void;
  handleBypassWarning: (id: string) => void;
  handleDeleteRow: (id: string, name: string) => void;
  handleAutoBalanceAllMismatches: () => void;
  newlyProvisionedMembers: NewMemberCredential[];
  setShowNewMembersModal: (show: boolean) => void;
  pushStatus: 'idle' | 'pushing' | 'success' | 'error';
  pushProgress: number;
  handlePushToMembers: (validOnly?: boolean) => void;
  importMonth: number;
  setImportMonth: (month: number) => void;
  importYear: number;
  setImportYear: (year: number) => void;
  isMonthConfirmed: boolean;
  setIsMonthConfirmed: (confirmed: boolean) => void;
  onNavigateToExport?: () => void;
  onSwitchSheet?: (sheetName: string) => void;
  onResetImportFile?: () => void;
  importBatches?: ImportBatchRecord[];
  onLoadBatchIntoReview?: (batch: ImportBatchRecord) => void;
  onDeleteBatch?: (batchId: string, cycleMonth: string) => void;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const YEARS = [2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

export default function PayrollImportStepper({
  currentStep,
  setCurrentStep,
  parsedRawSheet,
  handleImportClick,
  handleFileChange,
  onFileDrop,
  fileInputRef,
  isParsing,
  showToast,
  importedRecords,
  errorCount,
  totalPoolSum,
  ordSavingsSum,
  specSavingsSum,
  investSum,
  commoditySum,
  loanRepaySum,
  mcaSum,
  searchQuery,
  setSearchQuery,
  diagnosticFilter,
  setDiagnosticFilter,
  editingRow,
  setEditingRow,
  handleSaveEdit,
  handleDeleteRow,
  handleAutoBalanceAllMismatches,
  pushStatus,
  pushProgress,
  handlePushToMembers,
  importMonth,
  setImportMonth,
  importYear,
  setImportYear,
  isMonthConfirmed,
  setIsMonthConfirmed,
  onSwitchSheet,
  onResetImportFile,
}: PayrollImportStepperProps) {
  const currentMonthName = MONTHS[importMonth - 1] || 'January';
  const monthName = `${currentMonthName} ${importYear}`;

  const displayRows = importedRecords.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.id.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (diagnosticFilter === 'error') return r.status === 'error';
    return true;
  });

  const steps = [
    { number: 1 as const, title: '1. Upload File' },
    { number: 2 as const, title: '2. Review Table' },
    { number: 3 as const, title: '3. Post to Ledgers' },
  ];

  const availableSheets = parsedRawSheet?.availableSheets || [];

  const handleDownloadSampleTemplate = () => {
    const csvRows = [
      [
        'Member Name',
        'Ordinary Savings',
        'Special Savings',
        'Commodity Purchase',
        'Investment',
        'Muslim Community',
        'Loan Repayment',
        'Total Deducted',
      ].join(','),
      ['Amao Abdulhameed Oluwatosin', '10000', '5000', '8000', '5000', '2000', '15000', '45000'].join(','),
      ['Gbagidi Oluwaseyi', '12000', '4000', '6000', '3000', '0', '10000', '35000'].join(','),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ZIMCO_Bursary_Template_${currentMonthName}_${importYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded 8-column Bursary CSV template.', 'success');
  };

  return (
    <div className="space-y-5">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".csv, .xlsx, .xls"
        onChange={handleFileChange}
      />

      {/* Clean 3-Step Header */}
      <div className="bg-white border border-outline-variant rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-on-surface font-headline">
              Bursary Import Tunnel {isMonthConfirmed ? `— ${monthName}` : ''}
            </h2>
          </div>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Import monthly deduction splits, verify column totals, and sync member ledgers.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-surface-container-low p-1 rounded-xl border border-outline-variant self-start md:self-auto">
          {steps.map((s) => {
            const isActive = currentStep === s.number;
            const isDone = currentStep > s.number;
            const canClick =
              s.number === 1 ||
              (s.number === 2 && importedRecords.length > 0 && isMonthConfirmed) ||
              (s.number === 3 && importedRecords.length > 0 && isMonthConfirmed);

            return (
              <button
                key={s.number}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && setCurrentStep(s.number)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-xs cursor-pointer'
                    : isDone
                    ? 'bg-primary/10 text-primary cursor-pointer hover:bg-primary/15'
                    : 'text-on-surface-variant/60 cursor-not-allowed'
                }`}
              >
                {isDone && <Check size={12} className="stroke-[3]" />}
                <span>{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* STEP 1: FILE UPLOAD, REMOVE WRONG FILE, & CONFIRM MONTH */}
        {currentStep === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-4"
          >
            {parsedRawSheet ? (
              <div className="bg-white border border-outline-variant rounded-2xl p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
                      <FileSpreadsheet size={22} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-on-surface truncate">{parsedRawSheet.fileName}</h3>
                      <p className="text-xs text-on-surface-variant">
                        <strong className="text-on-surface">{importedRecords.length}</strong> member rows detected • Sheet:{' '}
                        <strong className="text-on-surface">{parsedRawSheet.sheetName}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleImportClick}
                      className="px-3.5 py-2 bg-surface-container-low hover:bg-surface-container border border-outline-variant text-on-surface rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      Replace File
                    </button>
                    {onResetImportFile && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetImportFile();
                          showToast('Imported file removed.', 'info');
                        }}
                        className="px-3.5 py-2 bg-error-container/40 hover:bg-error-container/70 border border-error/30 text-error rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle size={14} />
                        <span>Remove File</span>
                      </button>
                    )}
                  </div>
                </div>

                {availableSheets.length > 1 && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-on-surface">
                      Select Worksheet ({availableSheets.length} found):
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {availableSheets.map((sName, sIdx) => {
                        const isCurrent = parsedRawSheet.sheetName === sName;
                        return (
                          <button
                            key={sName}
                            type="button"
                            onClick={() => onSwitchSheet?.(sName)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              isCurrent
                                ? 'bg-primary text-on-primary shadow-xs'
                                : 'bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant'
                            }`}
                          >
                            {sIdx + 1}. {sName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="p-4 sm:p-5 bg-primary/5 border border-primary/20 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Accounting Period</span>
                    <h4 className="text-sm font-bold text-on-surface">
                      Confirm payroll month for {importedRecords.length} member records
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Payroll Month"
                      value={currentMonthName}
                      onChange={(e) => {
                        const mIdx = MONTHS.indexOf(e.target.value);
                        if (mIdx >= 0) setImportMonth(mIdx + 1);
                      }}
                      className="bg-white px-3 py-2 rounded-xl border border-outline-variant text-xs font-bold text-on-surface focus:outline-none cursor-pointer"
                    >
                      {MONTHS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Payroll Year"
                      value={importYear}
                      onChange={(e) => setImportYear(parseInt(e.target.value, 10))}
                      className="bg-white px-3 py-2 rounded-xl border border-outline-variant text-xs font-bold text-on-surface focus:outline-none cursor-pointer"
                    >
                      {YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={importedRecords.length === 0}
                      onClick={() => {
                        setDiagnosticFilter('all');
                        setIsMonthConfirmed(true);
                        setCurrentStep(2);
                      }}
                      className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-on-primary rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <span>Review {monthName} Table</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const droppedFile = e.dataTransfer.files?.[0];
                  if (droppedFile && onFileDrop) onFileDrop(droppedFile);
                }}
                className="bg-white border-2 border-dashed border-outline-variant hover:border-primary/60 rounded-2xl p-10 sm:p-14 text-center transition-all flex flex-col items-center justify-center space-y-4"
              >
                <div className="w-14 h-14 rounded-2xl bg-primary-container/70 text-primary flex items-center justify-center">
                  <Upload size={28} />
                </div>
                <div className="space-y-1.5 max-w-xl mx-auto">
                  <h3 className="text-lg font-bold text-on-surface font-headline">Upload Bursary Deduction Schedule</h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Upload an <code className="text-primary font-mono">.xlsx</code>, <code className="text-primary font-mono">.xls</code>, or{' '}
                    <code className="text-primary font-mono">.csv</code> file with columns in order:{' '}
                    <strong className="text-on-surface">
                      Member Name, Ordinary Savings, Special Savings, Commodity Purchase, Investment, Muslim Community, Loan Repayment, Total Deducted
                    </strong>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleImportClick}
                    disabled={isParsing}
                    className="px-6 py-3 bg-primary hover:bg-primary/90 text-on-primary rounded-xl text-xs font-bold uppercase tracking-wider transition flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Upload size={15} />
                    <span>{isParsing ? 'Reading File...' : 'Select Excel / CSV File'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSampleTemplate}
                    className="px-4 py-3 bg-surface-container-low hover:bg-surface-container border border-outline-variant text-on-surface rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Download Sample Template</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* STEP 2: CLEAN 8-COLUMN REVIEW TABLE WITH BOTTOM COLUMN TOTALS */}
        {currentStep === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-4"
          >
            <div className="bg-white border border-outline-variant rounded-2xl shadow-xs overflow-hidden">
              {/* Concise Top Toolbar */}
              <div className="p-4 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-3 py-1.5 rounded-xl bg-surface-container-low font-bold text-on-surface">
                    Members: <strong className="font-mono text-primary">{importedRecords.length}</strong>
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-surface-container-low font-bold text-on-surface">
                    Total Deducted: <strong className="font-mono text-primary">₦{totalPoolSum.toLocaleString()}</strong>
                  </span>
                  {errorCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setDiagnosticFilter(diagnosticFilter === 'error' ? 'all' : 'error')}
                      className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                        diagnosticFilter === 'error'
                          ? 'bg-error text-on-error'
                          : 'bg-error-container/40 text-error hover:bg-error-container/70'
                      }`}
                    >
                      Row Mismatches ({errorCount})
                    </button>
                  )}
                </div>

                <div className="relative sm:w-64">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                  <input
                    type="text"
                    placeholder="Search member name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-surface-container-low border border-outline-variant rounded-xl text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {/* 8-Column Review Table + Sticky Column Totals Footer */}
              <div className="overflow-x-auto custom-scrollbar max-h-[540px]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-surface-container-low border-b border-outline-variant text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                      <th className="px-3.5 py-3 min-w-[180px]">Member Name</th>
                      <th className="px-3 py-3 text-right">Ordinary Savings</th>
                      <th className="px-3 py-3 text-right">Special Savings</th>
                      <th className="px-3 py-3 text-right">Commodity Purchase</th>
                      <th className="px-3 py-3 text-right">Investment</th>
                      <th className="px-3 py-3 text-right">Muslim Community</th>
                      <th className="px-3 py-3 text-right">Loan Repayment</th>
                      <th className="px-3 py-3 text-right">Total Deducted (₦)</th>
                      <th className="px-3 py-3 text-right w-20">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant text-xs font-medium text-on-surface">
                    {displayRows.map((record, index) => {
                      const isEditing = editingRow?.id === record.id;
                      const calculatedSum =
                        record.ordinarySavings +
                        record.specialSavings +
                        (record.commodityPurchase || 0) +
                        (record.investment || 0) +
                        (record.muslimCommunity || 0) +
                        record.loanReimbursement;
                      const hasMismatch = Math.abs(calculatedSum - (record.total || 0)) > 1;

                      return (
                        <tr
                          key={`${record.id || 'rec'}-${index}`}
                          className={`hover:bg-surface-container-lowest transition-colors ${
                            hasMismatch ? 'bg-error-container/10' : ''
                          }`}
                        >
                          <td className="px-3.5 py-2.5">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editingRow?.name || ''}
                                onChange={(e) => setEditingRow((prev) => (prev ? { ...prev, name: e.target.value } : null))}
                                className="w-full bg-white border border-outline rounded p-1 text-xs font-bold"
                              />
                            ) : (
                              <div>
                                <p className="font-bold text-on-surface">{record.name}</p>
                                {hasMismatch && (
                                  <p className="text-[10px] text-error mt-0.5 flex items-center gap-1">
                                    <AlertTriangle size={10} className="shrink-0" />
                                    <span>Row split sum: ₦{calculatedSum.toLocaleString()}</span>
                                  </p>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.ordinarySavings ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, ordinarySavings: Number(e.target.value) } : null))
                                }
                                className="w-20 bg-white border border-primary rounded p-1 text-xs text-right font-mono"
                              />
                            ) : (
                              record.ordinarySavings.toLocaleString()
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.specialSavings ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, specialSavings: Number(e.target.value) } : null))
                                }
                                className="w-20 bg-white border border-primary rounded p-1 text-xs text-right font-mono"
                              />
                            ) : (
                              record.specialSavings.toLocaleString()
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.commodityPurchase ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, commodityPurchase: Number(e.target.value) } : null))
                                }
                                className="w-20 bg-white border border-primary rounded p-1 text-xs text-right font-mono"
                              />
                            ) : (
                              (record.commodityPurchase || 0).toLocaleString()
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.investment ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, investment: Number(e.target.value) } : null))
                                }
                                className="w-20 bg-white border border-primary rounded p-1 text-xs text-right font-mono"
                              />
                            ) : (
                              (record.investment || 0).toLocaleString()
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.muslimCommunity ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, muslimCommunity: Number(e.target.value) } : null))
                                }
                                className="w-20 bg-white border border-primary rounded p-1 text-xs text-right font-mono"
                              />
                            ) : (
                              (record.muslimCommunity || 0).toLocaleString()
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.loanReimbursement ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, loanReimbursement: Number(e.target.value) } : null))
                                }
                                className="w-20 bg-white border border-primary rounded p-1 text-xs text-right font-mono"
                              />
                            ) : (
                              record.loanReimbursement.toLocaleString()
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editingRow?.total ?? 0}
                                onChange={(e) =>
                                  setEditingRow((prev) => (prev ? { ...prev, total: Number(e.target.value) } : null))
                                }
                                className="w-24 bg-white border border-primary rounded p-1 text-xs text-right font-mono font-bold"
                              />
                            ) : (
                              <span className={`font-bold ${hasMismatch ? 'text-error' : 'text-on-surface'}`}>
                                {(record.total || calculatedSum).toLocaleString()}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={handleSaveEdit}
                                    className="px-2 py-1 bg-primary text-on-primary rounded text-[10px] font-bold uppercase cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingRow(null)}
                                    className="px-2 py-1 bg-surface-container text-on-surface-variant rounded text-[10px] font-bold uppercase cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setEditingRow({ ...record })}
                                    className="p-1 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded transition cursor-pointer"
                                    title="Edit row"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRow(record.id, record.name)}
                                    className="p-1 text-on-surface-variant hover:text-error hover:bg-error-container/20 rounded transition cursor-pointer"
                                    title="Remove row"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {displayRows.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-center py-10 text-on-surface-variant text-xs">
                          No member rows match your current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {importedRecords.length > 0 && (
                    <tfoot className="sticky bottom-0 z-10 bg-surface-container border-t-2 border-outline-variant text-xs font-extrabold text-on-surface">
                      <tr>
                        <td className="px-3.5 py-3 uppercase tracking-wider text-[11px] text-primary">
                          Column Totals ({importedRecords.length} Members)
                        </td>
                        <td className="px-3 py-3 text-right font-mono">₦{ordSavingsSum.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono">₦{specSavingsSum.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono">₦{commoditySum.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono">₦{investSum.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono">₦{mcaSum.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono">₦{loanRepaySum.toLocaleString()}</td>
                        <td className="px-3 py-3 text-right font-mono text-primary">₦{totalPoolSum.toLocaleString()}</td>
                        <td className="px-3 py-3" />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Footer Navigation */}
              <div className="p-4 bg-surface-container-low border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-4 py-2 bg-white border border-outline-variant hover:bg-surface-container rounded-xl text-xs font-bold text-on-surface transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back to Upload</span>
                </button>

                <div className="flex items-center gap-2">
                  {errorCount > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoBalanceAllMismatches}
                      className="px-4 py-2 bg-secondary-container hover:bg-secondary-container/80 text-on-secondary-container rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Wand2 size={14} />
                      <span>Fix Row Totals ({errorCount})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-on-primary rounded-xl text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>Proceed to Post</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 3: CONCISE LEDGER POSTING */}
        {currentStep === 3 && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white border border-outline-variant rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-outline-variant">
              <div>
                <span className="text-[10px] bg-primary-container text-on-primary-container font-bold px-2.5 py-0.5 rounded uppercase tracking-wider">
                  Final Sync Confirmation
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-on-surface font-headline mt-1">
                  Post {monthName} Deductions
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Credits member account balances and settles active CP overdrafts & loan repayments in PostgreSQL.
                </p>
              </div>

              <div className="md:text-right">
                <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold">Total Batch Pool</span>
                <p className="text-2xl sm:text-3xl font-bold text-primary font-headline">₦{totalPoolSum.toLocaleString()}</p>
                <p className="text-xs text-on-surface-variant font-medium">{importedRecords.length} members</p>
              </div>
            </div>

            {/* 6-Account Allocation Summary in Exact Spreadsheet Order */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Ordinary Savings</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{ordSavingsSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Special Savings</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{specSavingsSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Commodity Purchase</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{commoditySum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Investment</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{investSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Muslim Community</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{mcaSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Loan Repayment</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{loanRepaySum.toLocaleString()}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-outline-variant">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="px-4 py-2.5 bg-white border border-outline-variant hover:bg-surface-container rounded-xl text-xs font-bold text-on-surface transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back to Review Table</span>
              </button>

              {pushStatus === 'pushing' ? (
                <div className="flex items-center gap-3 px-6 py-3 bg-primary-container text-on-primary-container rounded-xl text-xs font-bold">
                  <RefreshCcw size={16} className="animate-spin text-primary" />
                  <span>Posting to Ledgers ({pushProgress}%)...</span>
                </div>
              ) : (
                <button
                  id="btn-confirm-and-push-stepper"
                  type="button"
                  onClick={() => handlePushToMembers(false)}
                  disabled={importedRecords.length === 0}
                  className={`px-7 py-3 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-xs ${
                    importedRecords.length === 0
                      ? 'bg-surface-container text-outline cursor-not-allowed'
                      : 'bg-primary hover:bg-primary/90 text-on-primary'
                  }`}
                >
                  <Sparkles size={15} />
                  <span>Approve & Post {monthName} to Ledgers</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
