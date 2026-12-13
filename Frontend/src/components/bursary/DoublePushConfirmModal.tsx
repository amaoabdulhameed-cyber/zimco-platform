import React, { useState } from 'react';
import { 
  AlertTriangle, 
  X, 
  ShieldAlert, 
  Calendar, 
  CheckCircle2, 
  AlertCircle,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ImportBatchRecord } from '../../types/importBatch';

interface DoublePushConfirmModalProps {
  isOpen: boolean;
  month: string;
  previousBatch?: ImportBatchRecord | null;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
}

export default function DoublePushConfirmModal({
  isOpen,
  month,
  previousBatch,
  onConfirm,
  onCancel,
  onClose
}: DoublePushConfirmModalProps) {
  const [typedConfirmation, setTypedConfirmation] = useState('');

  const handleClose = () => {
    if (onClose) onClose();
    if (onCancel) onCancel();
  };

  if (!isOpen) return null;

  const targetMonthClean = month.trim();
  const isMatch = typedConfirmation.trim().toLowerCase() === targetMonthClean.toLowerCase();

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white rounded-2xl border border-red-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col"
        >
          {/* Danger Header */}
          <div className="p-6 bg-red-50/80 border-b border-red-200 text-red-950 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0 border border-red-200">
                <ShieldAlert size={26} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-200/90 text-red-800">
                  Double-Push Prevention Guard
                </span>
                <h3 className="text-xl font-headline font-bold text-slate-900 mt-1">
                  Month Already Pushed to Members
                </h3>
                <p className="text-xs text-red-800 font-medium mt-0.5">
                  Financial Integrity & Duplicate Ledger Entry Protection
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-red-100/60 rounded-lg transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-6 space-y-5 text-xs text-slate-700">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
              <AlertTriangle className="text-amber-700 shrink-0 mt-0.5" size={18} />
              <div>
                <p className="font-bold text-slate-900 text-sm">
                  <strong>{month}</strong> has already been pushed to members. Pushing again will add these amounts a second time.
                </p>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  Every deduction pushed directly credits savings, liquidates outstanding loans, and issues member passbook slips. An accidental second push will double-credit balances.
                </p>
              </div>
            </div>

            {previousBatch && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <p className="font-bold text-slate-900 text-[11px] uppercase tracking-wider text-slate-500">
                  Prior Completed Push Record
                </p>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500">Posting Month:</span>{' '}
                    <span className="font-semibold text-slate-800">{previousBatch.monthName || previousBatch.cycleMonth || month}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Date Processed:</span>{' '}
                    <span className="font-semibold text-slate-800">{previousBatch.dateFormatted || previousBatch.dateImported || 'Previous Batch'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Records Impacted:</span>{' '}
                    <span className="font-semibold text-slate-800">{previousBatch.totalRecords} members</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Total Deductions:</span>{' '}
                    <span className="font-semibold font-mono text-emerald-700">
                      ₦{(previousBatch.totalDeductionsAmount || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Explicit Confirmation Input */}
            <div className="space-y-2 pt-1 border-t border-slate-100">
              <label className="block text-slate-800 font-semibold text-xs leading-snug">
                If this is a deliberate correction, type <span className="font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded text-red-700 border border-slate-200 select-all">"{targetMonthClean}"</span> to unlock the re-push:
              </label>
              <input
                type="text"
                value={typedConfirmation}
                onChange={(e) => setTypedConfirmation(e.target.value)}
                placeholder={`Type "${targetMonthClean}" to confirm`}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none transition ${
                  isMatch 
                    ? 'border-red-500 ring-2 ring-red-200 bg-red-50/30 font-semibold' 
                    : 'border-slate-300 focus:border-slate-400 bg-white'
                }`}
                autoFocus
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Cancel & Keep Existing Ledgers
            </button>
            <button
              type="button"
              disabled={!isMatch}
              onClick={() => {
                if (isMatch) onConfirm();
              }}
              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
                isMatch
                  ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-200'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300'
              }`}
            >
              <AlertTriangle size={14} />
              <span>Confirm Re-Push for {month}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
