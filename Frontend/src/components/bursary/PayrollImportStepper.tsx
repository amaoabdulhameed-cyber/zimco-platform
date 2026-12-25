import React from 'react';
import { 
  Upload, 
  FileSpreadsheet, 
  DownloadCloud, 
  RefreshCcw, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  Info, 
  Sparkles, 
  Edit3, 
  Trash2, 
  UserCheck, 
  Wand2, 
  Maximize2, 
  Minimize2, 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Calendar,
  UserX
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ParsedRawSheet, NormalizedDeductionRecord, DataQualityFlag } from '../../lib/deductionNormalizer';
import DynamicNormalizationWorkbench from '../DynamicNormalizationWorkbench';
import { NewMemberCredential } from '../NewMembersCredentialModal';
import { ImportBatchRecord } from '../../types/importBatch';
import ImportHistoryList from './ImportHistoryList';
import { SearchableSelect } from '../shared/SearchableSelect';

export interface DeductionRecord {
  id: string;
  name: string;
  date?: string;
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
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
  onFileDrop?: (file: File) => void;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

export default function PayrollImportStepper({
  currentStep,
  setCurrentStep,
  parsedRawSheet,
  importWorkflowStage,
  setImportWorkflowStage,
  handleImportClick,
  handleFileChange,
  fileInputRef,
  isParsing,
  handleNormalizationComplete,
  ceilings,
  showToast,
  importedRecords,
  errorCount,
  warnCount,
  validCount,
  totalPoolSum,
  ordSavingsSum,
  specSavingsSum,
  investSum,
  loanRepaySum,
  mcaSum,
  searchQuery,
  setSearchQuery,
  diagnosticFilter,
  setDiagnosticFilter,
  isDeductionsTableExpanded,
  setIsDeductionsTableExpanded,
  editingRow,
  setEditingRow,
  handleSaveEdit,
  handleBypassWarning,
  handleDeleteRow,
  handleAutoBalanceAllMismatches,
  newlyProvisionedMembers,
  setShowNewMembersModal,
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
  importBatches = [],
  onLoadBatchIntoReview,
  onDeleteBatch,
  onFileDrop
}: PayrollImportStepperProps) {
  const [qualityFilter, setQualityFilter] = React.useState<'all' | 'unmatched' | 'unparsed' | 'dates' | 'totals' | 'zero' | 'flagged'>('all');
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);

  const currentMonthName = MONTHS[importMonth - 1] || 'January';
  const monthName = `${currentMonthName} ${importYear}`;

  // Compute Data Quality & Pre-Post Anomaly counts
  const unparsedRows = importedRecords.filter(r => r.dataQualityFlags?.some(f => f.type === 'unparsed_number'));
  const ambiguousDateRows = importedRecords.filter(r => r.dataQualityFlags?.some(f => f.type === 'ambiguous_date'));
  const suspectedTotalRows = importedRecords.filter(r => r.dataQualityFlags?.some(f => f.type === 'suspected_total_row'));
  const unmatchedRows = importedRecords.filter(r => r.dataQualityFlags?.some(f => f.type === 'unmatched_member') || r.message?.includes('Unmatched'));
  const zeroDeductionRows = importedRecords.filter(r => {
    const sum = (r.ordinarySavings || 0) + (r.specialSavings || 0) + (r.investment || 0) + (r.loanReimbursement || 0) + (r.muslimCommunity || 0);
    return sum === 0;
  });
  const flaggedRows = importedRecords.filter(r => (r.dataQualityFlags && r.dataQualityFlags.length > 0) || r.status === 'error' || r.status === 'warning');
  const varianceRows = importedRecords.filter(r => r.status === 'error' || r.status === 'warning' || r.dataQualityFlags?.some(f => f.type === 'unmatched_member'));
  const matchedMemberCount = Math.max(0, importedRecords.length - newlyProvisionedMembers.length);
  const duplicateHeaderCollisions = parsedRawSheet?.duplicateHeaderCollisions || [];

  const handleDropzoneDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDropzoneDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDropzoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      showToast('Unsupported file type. Please drop an .xlsx, .xls, or .csv spreadsheet.', 'error');
      return;
    }
    if (onFileDrop) {
      onFileDrop(file);
    } else {
      handleImportClick();
    }
  };

  const displayRows = importedRecords.filter(r => {
    const matchesSearch = r.name.toLowerCase().includes(searchQuery.toLowerCase()) || r.id.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    // Quality filter
    if (qualityFilter === 'unmatched') {
      return r.dataQualityFlags?.some(f => f.type === 'unmatched_member') || r.message?.includes('Unmatched');
    }
    if (qualityFilter === 'unparsed') {
      return r.dataQualityFlags?.some(f => f.type === 'unparsed_number');
    }
    if (qualityFilter === 'dates') {
      return r.dataQualityFlags?.some(f => f.type === 'ambiguous_date');
    }
    if (qualityFilter === 'totals') {
      return r.dataQualityFlags?.some(f => f.type === 'suspected_total_row');
    }
    if (qualityFilter === 'zero') {
      const sum = (r.ordinarySavings || 0) + (r.specialSavings || 0) + (r.investment || 0) + (r.loanReimbursement || 0) + (r.muslimCommunity || 0);
      return sum === 0;
    }
    if (qualityFilter === 'flagged') {
      return (r.dataQualityFlags && r.dataQualityFlags.length > 0) || r.status === 'error' || r.status === 'warning';
    }

    // Standard diagnostic filter
    if (diagnosticFilter === 'all') return true;
    return r.status === diagnosticFilter;
  });

  const steps = [
    { number: 1, title: 'Upload & Month', desc: 'Select one file, pick sheet & confirm month' },
    { number: 2, title: 'Review & Verify', desc: 'Audit math, fix rows & inspect allocations' },
    { number: 3, title: 'Confirm & Save', desc: 'Summary certification & live ledger commit' }
  ];

  const availableSheets = parsedRawSheet?.availableSheets || [];

  return (
    <div className="space-y-6">
      {/* Hidden file input — single file only, NO multiple */}
      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        accept=".csv, .xlsx, .xls"
        onChange={handleFileChange}
      />

      {/* Stepper Header Bar */}
      <div className="bg-white border border-outline-variant rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 bg-primary-container text-on-primary-container text-[10px] font-black uppercase tracking-wider rounded-md font-label">
                Payroll Deduction Ingestion
              </span>
              {isMonthConfirmed && (
                <span className="px-2.5 py-0.5 bg-primary/10 text-primary text-[10px] font-bold rounded-md flex items-center gap-1 border border-primary/20">
                  <Calendar size={11} />
                  <span>{monthName}</span>
                </span>
              )}
            </div>
            
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-on-surface tracking-tight font-headline">
                Monthly Payroll Deductions {isMonthConfirmed ? `(${monthName})` : ''}
              </h1>
              <p className="text-xs text-on-surface-variant font-medium mt-0.5">
                Import one monthly spreadsheet at a time, confirm the month, verify cooperator allocations, and commit to the cooperative ledger.
              </p>
            </div>
          </div>

          {/* Stepper navigation indicators */}
          <div className="flex items-center gap-2 sm:gap-3 bg-surface-container-low p-1.5 rounded-xl border border-outline-variant shrink-0">
            {steps.map((s, idx) => {
              const isActive = currentStep === s.number;
              const isCompleted = currentStep > s.number;
              const isAccessible = s.number === 1 || (s.number === 2 && (importedRecords.length > 0 || parsedRawSheet)) || (s.number === 3 && importedRecords.length > 0);

              return (
                <React.Fragment key={s.number}>
                  <button
                    onClick={() => {
                      if (isAccessible) {
                        setCurrentStep(s.number as 1 | 2 | 3);
                      }
                    }}
                    disabled={!isAccessible}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      isActive 
                        ? 'bg-primary text-on-primary shadow-xs font-bold' 
                        : isCompleted
                        ? 'text-primary hover:bg-primary-container/40'
                        : isAccessible
                        ? 'text-on-surface-variant hover:text-on-surface'
                        : 'text-outline cursor-not-allowed opacity-60'
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      isActive
                        ? 'bg-white text-primary'
                        : isCompleted
                        ? 'bg-primary text-white'
                        : 'bg-surface-container-highest text-on-surface-variant'
                    }`}>
                      {isCompleted ? <Check size={11} strokeWidth={3} /> : s.number}
                    </span>
                    <span className="hidden sm:inline whitespace-nowrap">{s.title}</span>
                  </button>
                  {idx < steps.length - 1 && (
                    <div className="w-3 h-px bg-outline-variant shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* STEP 1: UPLOAD, SHEET SELECTION & MONTH CONFIRMATION */}
      {currentStep === 1 && (
        <motion.div
          key="step-1"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="space-y-6"
        >
          {isParsing ? (
            <div className="bg-white border border-outline-variant rounded-2xl p-16 text-center shadow-xs space-y-4">
              <RefreshCcw className="w-12 h-12 text-primary animate-spin mx-auto" />
              <div>
                <p className="font-bold text-base text-on-surface font-headline">Parsing Spreadsheet Cells & Columns</p>
                <p className="text-xs text-on-surface-variant mt-1">Extracting worksheet headers and running auto-normalization...</p>
              </div>
            </div>
          ) : importWorkflowStage === 'normalization' && parsedRawSheet ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-primary-container/40 border border-primary-container p-3.5 rounded-xl">
                <div className="flex items-center gap-2 text-xs text-on-primary-container font-medium">
                  <Info size={16} className="text-primary shrink-0" />
                  <span>Map columns to canonical accounts and review sanitized rows before proceeding.</span>
                </div>
                <button
                  onClick={() => {
                    setImportWorkflowStage('review');
                    setIsMonthConfirmed(true);
                    setCurrentStep(2);
                  }}
                  className="px-3.5 py-1.5 bg-primary text-on-primary rounded-lg text-xs font-bold hover:bg-primary/90 transition cursor-pointer"
                >
                  Skip to Review →
                </button>
              </div>

              <DynamicNormalizationWorkbench
                parsedSheet={parsedRawSheet}
                ceilings={ceilings}
                onNormalizedComplete={(normalizedList, specifiedMonth) => {
                  handleNormalizationComplete(normalizedList, specifiedMonth || monthName);
                  setIsMonthConfirmed(true);
                  setCurrentStep(2);
                }}
                onCancel={() => setImportWorkflowStage('review')}
                showToast={showToast}
              />
            </div>
          ) : parsedRawSheet ? (
            /* Selected File Configuration & Month Confirmation */
            <div className="bg-white border border-outline-variant rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <FileSpreadsheet size={24} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Selected Workbook</span>
                    <h3 className="text-lg font-bold text-on-surface truncate">{parsedRawSheet.fileName}</h3>
                    <p className="text-xs text-on-surface-variant">
                      {parsedRawSheet.rawRows.length} rows detected • Sheet: <strong className="text-on-surface">{parsedRawSheet.sheetName}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onResetImportFile || handleImportClick}
                    className="px-3 py-1.5 bg-surface-container hover:bg-surface-container-high border border-outline-variant text-on-surface rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Change File
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportWorkflowStage('normalization')}
                    className="px-3.5 py-1.5 bg-secondary text-on-secondary rounded-xl text-xs font-bold hover:bg-secondary/90 transition cursor-pointer"
                  >
                    Column Mappings
                  </button>
                </div>
              </div>

              {/* Multi-Sheet Selection if workbook has multiple sheets */}
              {availableSheets.length > 1 && (
                <div className="space-y-2 p-4 bg-surface-container-low rounded-xl border border-outline-variant">
                  <label className="block text-xs font-bold text-on-surface">
                    Workbook Sheets ({availableSheets.length}) — Pick sheet to import:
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
                              : 'bg-white hover:bg-surface-container text-on-surface border border-outline-variant'
                          }`}
                        >
                          {sIdx + 1}. {sName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Month and Year confirmation */}
              <div className="p-5 bg-primary/5 border border-primary/20 rounded-2xl space-y-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Required Confirmation</span>
                  <h4 className="text-base font-bold text-on-surface">
                    Confirm Month and Year for this Import
                  </h4>
                  <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                    Choose the exact month and year this deduction file belongs to. Pre-filled from the sheet name if detected, but you must confirm before proceeding.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-on-surface-variant whitespace-nowrap">Month:</span>
                    <SearchableSelect
                      options={MONTHS.map((m) => ({ value: m, label: m }))}
                      value={currentMonthName}
                      onChange={(val) => {
                        const mIdx = MONTHS.indexOf(val);
                        if (mIdx >= 0) setImportMonth(mIdx + 1);
                      }}
                      placeholder="Select month..."
                      clearable={false}
                      className="w-40"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-on-surface-variant whitespace-nowrap">Year:</span>
                    <SearchableSelect
                      options={YEARS.map((y) => ({ value: String(y), label: String(y) }))}
                      value={String(importYear)}
                      onChange={(val) => {
                        const parsed = parseInt(val, 10);
                        if (!Number.isNaN(parsed)) setImportYear(parsed);
                      }}
                      placeholder="Select year..."
                      clearable={false}
                      allowCustomValue
                      className="w-28"
                    />
                  </div>

                  <div className="px-3.5 py-2 bg-slate-900 text-[#6EE7B7] rounded-xl text-xs font-bold flex items-center gap-1.5">
                    <Check size={14} className="text-[#6EE7B7] stroke-[3]" />
                    <span>Target Month:</span>
                    <span className="font-mono font-black">{monthName}</span>
                  </div>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-primary/10">
                  <p className="text-[11px] text-on-surface-variant">
                    All deduction records in this file will be saved under <strong>{monthName}</strong> (Month {importMonth}, {importYear}).
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMonthConfirmed(true);
                      setCurrentStep(2);
                    }}
                    className="w-full sm:w-auto px-6 py-2.5 bg-primary hover:bg-primary/90 text-on-primary rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Confirm Month & Proceed to Review</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Upload drop zone when no file is chosen */
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div
                onDragOver={handleDropzoneDragOver}
                onDragLeave={handleDropzoneDragLeave}
                onDrop={handleDropzoneDrop}
                onClick={handleImportClick}
                className={`lg:col-span-2 rounded-2xl p-8 sm:p-12 text-center transition-all flex flex-col items-center justify-center space-y-4 group cursor-pointer border-2 border-dashed ${
                  isDraggingFile
                    ? 'bg-[#ECFDF5] border-[#059669] shadow-sm scale-[1.005]'
                    : 'bg-white border-slate-300 hover:border-[#A7F3D0]/70 hover:bg-slate-50/50'
                }`}
              >
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform shadow-xs ${
                  isDraggingFile
                    ? 'bg-[#059669] text-white scale-110'
                    : 'bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] group-hover:scale-105'
                }`}>
                  <Upload size={30} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 font-headline">
                    {isDraggingFile ? 'Drop Payroll Workbook Here' : 'Upload Deduction Spreadsheet'}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mt-1 leading-relaxed">
                    Drag & drop or browse your Excel (<code className="text-[#059669] font-mono font-semibold">.xlsx</code>, <code className="text-[#059669] font-mono font-semibold">.xls</code>) or <code className="text-[#059669] font-mono font-semibold">.csv</code> file. You will confirm the target month and sheet next.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono">.XLSX</span>
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono">.XLS</span>
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono">.CSV</span>
                  <span className="px-2.5 py-1 rounded-md bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669]">Single Cycle / Upload</span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleImportClick();
                    }}
                    className="px-6 py-3 bg-[#059669] hover:bg-[#047857] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Upload size={15} />
                    Choose Excel / CSV File
                  </button>
                </div>
              </div>

              {/* Sidebar Quick Actions & Guidelines */}
              <div className="space-y-4">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4 h-full">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center">
                      <FileSpreadsheet size={16} />
                    </div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">Spreadsheet Guidelines</h4>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Ensure your payroll deduction sheet includes clear header columns so our auto-mapper can align balances cleanly:
                  </p>
                  <ul className="space-y-2.5 text-xs text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-[#15803D] shrink-0 mt-0.5" />
                      <span><strong>Member Identity:</strong> ZIM ID, Staff No, or Cooperator Full Name.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-[#15803D] shrink-0 mt-0.5" />
                      <span><strong>Ledger Splits:</strong> Ordinary Savings, Special Savings, Investment, Loan Repay, MCA.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="text-[#15803D] shrink-0 mt-0.5" />
                      <span><strong>Declared Total:</strong> Audited automatically against row sums before ledger posting.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Persistent Import History List */}
          {importWorkflowStage !== 'normalization' && (
            <div className="pt-2">
              <ImportHistoryList 
                batches={importBatches} 
                onLoadBatchIntoReview={onLoadBatchIntoReview}
                onDeleteBatch={onDeleteBatch}
                showToast={showToast} 
              />
            </div>
          )}
        </motion.div>
      )}

      {/* STEP 2: REVIEW & VERIFY */}
      {currentStep === 2 && (
        <motion.div
          key="step-2"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="space-y-6"
        >
          {/* Diagnostic Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-white border border-outline-variant rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Total Rows</span>
              <p className="text-xl font-bold text-on-surface font-headline mt-0.5">{importedRecords.length}</p>
            </div>
            <div className={`rounded-2xl p-4 shadow-xs border ${errorCount > 0 ? 'bg-error-container/20 border-error/30' : 'bg-white border-outline-variant'}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-error">Mathematical Discrepancies</span>
              <p className="text-xl font-bold text-error font-headline mt-0.5">{errorCount}</p>
            </div>
            <div className="bg-white border border-outline-variant rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">Warnings / Ceilings</span>
              <p className="text-xl font-bold text-secondary font-headline mt-0.5">{warnCount}</p>
            </div>
            <div className="bg-white border border-outline-variant rounded-2xl p-4 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-tertiary">Verified Rows</span>
              <p className="text-xl font-bold text-tertiary font-headline mt-0.5">{validCount}</p>
            </div>
          </div>

          {/* Newly Identified Members Alert Banner */}
          {newlyProvisionedMembers.length > 0 && (
            <div className="bg-secondary-container/40 border border-secondary-container rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-secondary text-white flex items-center justify-center shrink-0 font-bold shadow-xs">
                  <UserCheck size={20} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-secondary-container bg-secondary-container px-2.5 py-0.5 rounded-md">
                      {newlyProvisionedMembers.length} New Member Accounts Detected
                    </span>
                    <span className="text-[11px] font-semibold text-primary bg-primary-container px-2 py-0.5 rounded-md">
                      Default Password: Surname (lowercase)
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    These members will be automatically enrolled when this workbook is saved to ledgers.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowNewMembersModal(true)}
                className="px-4 py-2 bg-on-surface text-surface rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-on-surface/90 transition flex items-center gap-2 shrink-0 cursor-pointer shadow-xs"
              >
                <DownloadCloud size={14} className="text-secondary" />
                <span>Download Credentials</span>
              </button>
            </div>
          )}

          {/* Duplicate Header Collision Banner */}
          {duplicateHeaderCollisions.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 text-xs text-on-surface shadow-xs">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0 font-bold">
                <AlertTriangle size={17} />
              </div>
              <div className="space-y-1.5">
                <p className="font-bold text-sm text-on-surface">Duplicate Column Header Detection</p>
                {duplicateHeaderCollisions.map((col, idx) => (
                  <p key={idx} className="text-xs text-on-surface-variant leading-relaxed">
                    Two columns matched <strong>{col.fieldLabel}</strong>: "<span className="font-mono font-semibold text-on-surface bg-surface-container px-1.5 py-0.5 rounded">{col.keptHeader}</span>" and "<span className="font-mono font-semibold text-on-surface bg-surface-container px-1.5 py-0.5 rounded">{col.droppedHeader}</span>". The first was linked and the second was unmapped. You can switch or adjust mappings in Step 1 if needed.
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Pre-Post Anomaly Summary Strip */}
          {/* // TODO: Connect server-side variance validation */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5]">
                  <Sparkles size={11} />
                  Pre-Post Anomaly Summary
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  Cycle readiness &amp; variance audit for <strong className="text-slate-900">{monthName}</strong>
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Click anomaly counters to isolate rows below
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Total Batch Volume */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                  Total Batch Volume
                </span>
                <p className="text-lg font-black font-mono tabular-nums text-[#0F172A] mt-1">
                  ₦{totalPoolSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                  Across 5 cooperative accounts
                </span>
              </div>

              {/* Active Member Count */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                  Active Member Count
                </span>
                <p className="text-lg font-black font-mono tabular-nums text-slate-900 mt-1">
                  {importedRecords.length}
                </p>
                <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                  {matchedMemberCount} matched · {newlyProvisionedMembers.length} newly detected
                </span>
              </div>

              {/* Zero-Deduction Rows */}
              <button
                type="button"
                onClick={() => setQualityFilter(qualityFilter === 'zero' ? 'all' : 'zero')}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  qualityFilter === 'zero'
                    ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-500/20'
                    : zeroDeductionRows.length > 0
                    ? 'bg-amber-50/50 border-amber-200 hover:bg-amber-50'
                    : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 block">
                    Zero-Deduction Rows
                  </span>
                  {qualityFilter === 'zero' && (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-700 text-white">Filtered</span>
                  )}
                </div>
                <p className={`text-lg font-black font-mono tabular-nums mt-1 ${zeroDeductionRows.length > 0 ? 'text-amber-800' : 'text-slate-900'}`}>
                  {zeroDeductionRows.length}
                </p>
                <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                  {zeroDeductionRows.length > 0 ? 'Rows with ₦0.00 total split' : 'No zero-amount rows'}
                </span>
              </button>

              {/* Variance / Discrepancy Rows */}
              <button
                type="button"
                onClick={() => setQualityFilter(qualityFilter === 'flagged' ? 'all' : 'flagged')}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  qualityFilter === 'flagged'
                    ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-500/20'
                    : varianceRows.length > 0
                    ? 'bg-rose-50/50 border-rose-200 hover:bg-rose-50'
                    : 'bg-[#ECFDF5] border-[#D1FAE5] hover:bg-[#ECFDF5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${varianceRows.length > 0 ? 'text-rose-800' : 'text-[#059669]'}`}>
                    Variance / Anomaly Rows
                  </span>
                  {qualityFilter === 'flagged' && (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-rose-700 text-white">Filtered</span>
                  )}
                </div>
                <p className={`text-lg font-black font-mono tabular-nums mt-1 ${varianceRows.length > 0 ? 'text-rose-700' : 'text-[#059669]'}`}>
                  {varianceRows.length}
                </p>
                <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                  {errorCount} math · {warnCount} warnings · {unmatchedRows.length} unmatched
                </span>
              </button>
            </div>
          </div>

          {/* Data Quality Scope Summary Strip */}
          {(flaggedRows.length > 0 || qualityFilter !== 'all') && (
            <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-900 border border-amber-500/20">
                    <Info size={12} className="text-amber-700" />
                    Row Quality Signals
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {flaggedRows.length > 0 ? `${flaggedRows.length} rows flagged for audit` : 'All rows clean & verified'}
                  </span>
                </div>

                {/* Quick filter chips */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {unmatchedRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQualityFilter(qualityFilter === 'unmatched' ? 'all' : 'unmatched')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        qualityFilter === 'unmatched'
                          ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                          : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      <UserX size={12} />
                      <span className="font-mono font-bold tabular-nums">{unmatchedRows.length}</span>
                      <span>Unmatched — needs manual review</span>
                    </button>
                  )}

                  {unparsedRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQualityFilter(qualityFilter === 'unparsed' ? 'all' : 'unparsed')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        qualityFilter === 'unparsed'
                          ? 'bg-amber-700 text-white border-amber-800 shadow-xs'
                          : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      <span className="font-mono font-bold tabular-nums">{unparsedRows.length}</span>
                      <span>non-number cell{unparsedRows.length > 1 ? 's' : ''} (defaulted to 0)</span>
                    </button>
                  )}

                  {ambiguousDateRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQualityFilter(qualityFilter === 'dates' ? 'all' : 'dates')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        qualityFilter === 'dates'
                          ? 'bg-amber-700 text-white border-amber-800 shadow-xs'
                          : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      <span className="font-mono font-bold tabular-nums">{ambiguousDateRows.length}</span>
                      <span>ambiguous date{ambiguousDateRows.length > 1 ? 's' : ''}</span>
                    </button>
                  )}

                  {suspectedTotalRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQualityFilter(qualityFilter === 'totals' ? 'all' : 'totals')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        qualityFilter === 'totals'
                          ? 'bg-amber-700 text-white border-amber-800 shadow-xs'
                          : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      <span className="font-mono font-bold tabular-nums">{suspectedTotalRows.length}</span>
                      <span>suspected summary row{suspectedTotalRows.length > 1 ? 's' : ''}</span>
                    </button>
                  )}

                  {qualityFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setQualityFilter('all')}
                      className="text-xs font-bold text-[#15803D] hover:text-[#059669] underline ml-1 cursor-pointer"
                    >
                      Clear active filter
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-slate-500 font-medium">
                  Showing <strong className="text-slate-900 font-mono tabular-nums">{displayRows.length}</strong> of <strong className="text-slate-900 font-mono tabular-nums">{importedRecords.length}</strong> rows
                </span>
              </div>
            </div>
          )}

          {/* Deductions Review Table Card */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden flex flex-col">
            <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 font-headline">Review &amp; Verify Deduction Rows</h3>
                <p className="text-xs text-slate-500">
                  Verify individual deductions before committing to member ledgers. Correct any amounts directly in this table.
                </p>
              </div>

              {/* Table search & filter controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search name or ZIM ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-all"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px] font-bold">
                  {(['all', 'error', 'warning', 'valid'] as const).map(f => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setDiagnosticFilter(f)}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer tabular-nums ${
                        diagnosticFilter === f
                          ? 'bg-[#059669] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f === 'all' && `All (${importedRecords.length})`}
                      {f === 'error' && `Discrepancies (${errorCount})`}
                      {f === 'warning' && `Warnings (${warnCount})`}
                      {f === 'valid' && `Verified (${validCount})`}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsDeductionsTableExpanded(!isDeductionsTableExpanded)}
                  className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-600 cursor-pointer transition"
                  title={isDeductionsTableExpanded ? "Restore view" : "Expand table"}
                >
                  {isDeductionsTableExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <th className="px-3.5 py-3 w-28">Member ID</th>
                    <th className="px-3.5 py-3 w-28">Status</th>
                    <th className="px-3.5 py-3 min-w-[160px]">Full Name</th>
                    <th className="px-3.5 py-3 text-right">Ordinary (₦)</th>
                    <th className="px-3.5 py-3 text-right">Special (₦)</th>
                    <th className="px-3.5 py-3 text-right">Invest (₦)</th>
                    <th className="px-3.5 py-3 text-right">Loan (₦)</th>
                    <th className="px-3.5 py-3 text-right">MCA (₦)</th>
                    <th className="px-3.5 py-3 text-right">Row Sum (₦)</th>
                    <th className="px-3.5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-800">
                  {displayRows.map((record, index) => {
                    const isEditing = editingRow?.id === record.id;
                    const calculatedSum = record.ordinarySavings + record.specialSavings + (record.investment || 0) + record.loanReimbursement + (record.muslimCommunity || 0);
                    
                    return (
                      <tr 
                        key={`${record.id || 'rec'}-${index}`}
                        className={`hover:bg-surface-container-lowest transition-colors ${
                          record.status === 'error' ? 'bg-error-container/10' : record.status === 'warning' ? 'bg-secondary-container/10' : ''
                        }`}
                      >
                        <td className="px-3.5 py-3 font-mono font-bold text-xs whitespace-nowrap">
                          {isEditing ? (
                            <input 
                              type="text"
                              value={editingRow?.id || ''}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, id: e.target.value } : null)}
                              className="w-full bg-white border border-[#A7F3D0] rounded-lg p-1.5 text-xs font-mono font-bold"
                            />
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] font-mono text-[11px] font-bold">
                              {record.id || 'UNASSIGNED'}
                            </span>
                          )}
                        </td>

                        <td className="px-3.5 py-3 whitespace-nowrap">
                          {record.status === 'error' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 font-bold text-[10px]">
                              <AlertTriangle size={11} />
                              Discrepancy
                            </span>
                          ) : record.status === 'warning' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">
                              <Info size={11} />
                              Warning
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] font-bold text-[10px]">
                              <CheckCircle2 size={11} />
                              Verified
                            </span>
                          )}
                        </td>

                        <td className="px-3.5 py-3">
                          {isEditing ? (
                            <input 
                              type="text"
                              value={editingRow?.name || ''}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, name: e.target.value } : null)}
                              className="w-full bg-white border border-[#A7F3D0] rounded-lg p-1.5 text-xs font-bold"
                            />
                          ) : (
                            <div>
                              <p className="font-bold text-slate-900 flex items-center gap-1.5">
                                {record.name}
                                {record.isModified && (
                                  <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 text-[9px] rounded font-bold uppercase">Corrected</span>
                                )}
                              </p>
                              {record.message && (
                                <p className={`text-[10px] font-medium mt-0.5 flex items-center gap-1 ${
                                  record.status === 'error' ? 'text-rose-700' : record.status === 'warning' ? 'text-amber-700' : 'text-slate-500'
                                }`}>
                                  {record.message}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Ordinary Savings */}
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input 
                              type="number"
                              value={editingRow?.ordinarySavings ?? 0}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, ordinarySavings: Number(e.target.value) } : null)}
                              className="w-20 bg-white border border-[#059669] rounded-lg p-1 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            <span>₦{record.ordinarySavings.toLocaleString()}</span>
                          )}
                        </td>

                        {/* Special Savings */}
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input 
                              type="number"
                              value={editingRow?.specialSavings ?? 0}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, specialSavings: Number(e.target.value) } : null)}
                              className="w-20 bg-white border border-[#059669] rounded-lg p-1 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            <span>₦{record.specialSavings.toLocaleString()}</span>
                          )}
                        </td>

                        {/* Investment */}
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input 
                              type="number"
                              value={editingRow?.investment ?? 0}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, investment: Number(e.target.value) } : null)}
                              className="w-20 bg-white border border-[#059669] rounded-lg p-1 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            <span>₦{(record.investment || 0).toLocaleString()}</span>
                          )}
                        </td>

                        {/* Loan Reimbursement */}
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input 
                              type="number"
                              value={editingRow?.loanReimbursement ?? 0}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, loanReimbursement: Number(e.target.value) } : null)}
                              className="w-20 bg-white border border-[#059669] rounded-lg p-1 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            <span>₦{record.loanReimbursement.toLocaleString()}</span>
                          )}
                        </td>

                        {/* MCA */}
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input 
                              type="number"
                              value={editingRow?.muslimCommunity ?? 0}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, muslimCommunity: Number(e.target.value) } : null)}
                              className="w-20 bg-white border border-[#059669] rounded-lg p-1 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            <span>₦{(record.muslimCommunity || 0).toLocaleString()}</span>
                          )}
                        </td>

                        {/* Total Sum */}
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          {isEditing ? (
                            <input 
                              type="number"
                              value={editingRow?.total ?? 0}
                              onChange={(e) => setEditingRow(prev => prev ? { ...prev, total: Number(e.target.value) } : null)}
                              className="w-24 bg-white border border-[#059669] rounded-lg p-1 text-xs text-right font-mono font-bold"
                            />
                          ) : (
                            <span className="font-bold text-slate-900">₦{calculatedSum.toLocaleString()}</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-3.5 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isEditing ? (
                              <>
                                <button 
                                  onClick={handleSaveEdit}
                                  className="px-2.5 py-1 bg-[#059669] text-white rounded-lg text-[10px] font-bold uppercase hover:bg-[#047857] transition cursor-pointer"
                                >
                                  Save
                                </button>
                                <button 
                                  onClick={() => setEditingRow(null)}
                                  className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold uppercase hover:bg-slate-200 transition cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button 
                                  onClick={() => setEditingRow({ ...record })}
                                  className="p-1.5 text-slate-500 hover:text-[#059669] hover:bg-[#ECFDF5] rounded-lg transition cursor-pointer"
                                  title="Edit row"
                                >
                                  <Edit3 size={13} />
                                </button>
                                {record.status === 'warning' && (
                                  <button 
                                    onClick={() => handleBypassWarning(record.id)}
                                    className="px-2 py-0.5 bg-amber-100 text-amber-900 text-[9px] font-bold rounded-md uppercase hover:bg-amber-200 transition cursor-pointer"
                                  >
                                    Bypass
                                  </button>
                                )}
                                <button 
                                  onClick={() => handleDeleteRow(record.id, record.name)}
                                  className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                  title="Delete row"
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
                      <td colSpan={10} className="text-center py-12 text-on-surface-variant">
                        No records match the current filter or search query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Stepper Footer Controls */}
            <div className="p-4 sm:p-5 bg-surface-container-low border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                onClick={() => setCurrentStep(1)}
                className="px-4 py-2.5 bg-white border border-outline-variant hover:bg-surface-container rounded-xl text-xs font-bold text-on-surface transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>← Back to Step 1: Upload</span>
              </button>

              <div className="flex items-center gap-2">
                {errorCount > 0 && (
                  <button
                    onClick={handleAutoBalanceAllMismatches}
                    className="px-4 py-2.5 bg-secondary-container hover:bg-secondary-container/80 text-on-secondary-container border border-secondary/30 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Wand2 size={14} className="text-secondary" />
                    <span>Auto-Balance ({errorCount})</span>
                  </button>
                )}
                <button
                  onClick={() => setCurrentStep(3)}
                  className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-on-primary rounded-xl text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>Proceed to Step 3: Confirm & Save</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* STEP 3: CONFIRM & SAVE */}
      {currentStep === 3 && (
        <motion.div
          key="step-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="space-y-6"
        >
          {/* Preflight Summary Banner */}
          <div className="bg-white border border-outline-variant rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-outline-variant">
              <div>
                <span className="text-[10px] bg-primary-container text-on-primary-container font-bold px-2.5 py-0.5 rounded uppercase tracking-wider font-label">
                  Step 3 Certification
                </span>
                <h3 className="text-2xl font-bold text-on-surface font-headline mt-1">Pre-Save Ledger Certification</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Review finalized deduction distribution across accounts before directly committing to member passbooks.
                </p>
              </div>

              <div className="text-right">
                <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold">Total Ingestion Pool</span>
                <p className="text-3xl font-bold text-primary font-headline">₦{totalPoolSum.toLocaleString()}</p>
                <p className="text-xs text-on-surface-variant font-medium">{importedRecords.length} member accounts affected</p>
              </div>
            </div>

            {/* Target Month Posting Notice */}
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Calendar size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-on-surface">
                  Posting to Month: <span className="text-primary font-extrabold">{monthName}</span>
                </p>
                <p className="text-[11px] text-on-surface-variant mt-0.5">
                  After saving, every member will see their respective breakdown for <strong>{monthName}</strong> in their personal user interface under "Monthly Passbook" and can view/print their official deduction advice slip.
                </p>
              </div>
            </div>

            {/* Allocation breakdown grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Ordinary Savings</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{ordSavingsSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Special Savings</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{specSavingsSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Investment Capital</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{investSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Muslim Community</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{mcaSum.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant">
                <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Loan Reimbursement</span>
                <p className="text-sm font-bold text-on-surface font-mono mt-0.5">₦{loanRepaySum.toLocaleString()}</p>
              </div>
            </div>

            {/* Checklist Verification */}
            <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant space-y-2">
              <h4 className="text-xs font-bold text-on-surface uppercase tracking-wider font-label">Pre-Deployment Audit Checklist</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                <div className="flex items-center gap-2 text-tertiary">
                  <CheckCircle2 size={16} />
                  <span>Column Aliases & Headers Normalized</span>
                </div>
                <div className={`flex items-center gap-2 ${errorCount === 0 ? 'text-tertiary' : 'text-error'}`}>
                  {errorCount === 0 ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                  <span>{errorCount === 0 ? 'Mathematical Splits Balanced' : `${errorCount} Discrepancies Flagged`}</span>
                </div>
                <div className="flex items-center gap-2 text-tertiary">
                  <CheckCircle2 size={16} />
                  <span>Audit Trail Logs Prepared</span>
                </div>
              </div>
            </div>

            {/* Execution Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-outline-variant">
              <button
                onClick={() => setCurrentStep(2)}
                className="px-4 py-2.5 bg-white border border-outline-variant hover:bg-surface-container rounded-xl text-xs font-bold text-on-surface transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>← Back to Step 2: Review</span>
              </button>

              <div className="flex items-center gap-3">
                {pushStatus === 'pushing' ? (
                  <div className="flex items-center gap-3 px-6 py-3 bg-primary-container text-on-primary-container rounded-xl text-xs font-bold">
                    <RefreshCcw size={16} className="animate-spin text-primary" />
                    <span>Committing Allocations ({pushProgress}%)...</span>
                  </div>
                ) : (
                  <button
                    id="btn-confirm-and-push-stepper"
                    onClick={() => handlePushToMembers(false)}
                    disabled={importedRecords.length === 0}
                    className={`px-8 py-3.5 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
                      importedRecords.length === 0
                        ? 'bg-surface-container text-outline cursor-not-allowed'
                        : errorCount > 0
                        ? 'bg-secondary hover:bg-secondary/90 text-on-secondary shadow-secondary/20'
                        : 'bg-primary hover:bg-primary/90 text-on-primary shadow-primary/20'
                    }`}
                  >
                    <Sparkles size={16} />
                    <span>Approve & Save Month Directly to Member Ledgers</span>
                    {errorCount > 0 && (
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                        Auto-Balance & Save
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
