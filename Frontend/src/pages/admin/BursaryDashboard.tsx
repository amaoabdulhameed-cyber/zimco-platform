import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import {
  FileSpreadsheet,
  FileEdit,
  Search,
  X,
  AlertTriangle,
  CheckCircle2,
  Info,
  ArrowRight,
  Database,
  AlertOctagon,
  Wand2,
  CheckCheck,
  UserCircle,
} from 'lucide-react';
import StaffProfile from './StaffProfile';
import { motion, AnimatePresence } from 'motion/react';
import { apiClient } from '../../lib/apiClient';
import {
  parseSpreadsheetBuffer,
  normalizeRawRows,
  extractFirstName,
  matchMemberForImport,
  deriveDefaultPassword,
  roundCurrency,
  ParsedRawSheet,
  NormalizedDeductionRecord,
  DataQualityFlag,
} from '../../lib/deductionNormalizer';
import { triggerDeductionNotification } from '../../lib/notificationService';
import NewMembersCredentialModal, { NewMemberCredential } from '../../components/NewMembersCredentialModal';
import PayrollImportStepper from '../../components/bursary/PayrollImportStepper';
import PushSummaryModal from '../../components/bursary/PushSummaryModal';
import DoublePushConfirmModal from '../../components/bursary/DoublePushConfirmModal';
import MemberDashboardView from '../../components/bursary/MemberDashboardView';
import EditDeductionsView from '../../components/bursary/EditDeductionsView';
import BursaryMemberRecordsView from '../../components/bursary/BursaryMemberRecordsView';
import { ImportBatchRecord, PushSummaryResult, UnmatchedMemberRecord } from '../../types/importBatch';

interface DeductionRecord {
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
  remark?: string;
  auditRemark?: string;
  reconciled?: boolean;
  isReconciled?: boolean;
}

export default function BursaryDashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  // Custom sidebar active tab state (search-first dashboard, edit-deductions, and profile)
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'edit-deductions' | 'import' | 'members' | 'settings' | 'profile'
  >('dashboard');

  useEffect(() => {
    const path = location.pathname.toLowerCase();
    if (path.includes('/import')) {
      setActiveTab('import');
    } else if (path.includes('/deductions')) {
      setActiveTab('edit-deductions');
    } else if (path.includes('/members') || path.includes('/records')) {
      setActiveTab('members');
    } else if (path.includes('/profile')) {
      setActiveTab('profile');
    } else {
      setActiveTab('dashboard');
    }
  }, [location.pathname]);

  const { title, subtitle } = useMemo(() => {
    switch (activeTab) {
      case 'import':
        return {
          title: 'Import',
          subtitle: 'Upload, map, and process monthly society payroll deduction workbooks',
        };
      case 'edit-deductions':
        return {
          title: 'Edit deductions',
          subtitle: 'Review, modify, and balance itemized cooperator deductions',
        };
      case 'members':
        return {
          title: 'Member Records',
          subtitle: 'Society cooperator roster, account totals, and itemized account ledgers',
        };
      case 'profile':
        return {
          title: 'My Profile',
          subtitle: 'Manage your staff identity, security credentials, and portal permissions',
        };
      case 'dashboard':
      default:
        return {
          title: 'Member account lookup',
          subtitle:
            'Search cooperator ledgers, inspect monthly savings passbooks, commodity purchases, and loan balances',
        };
    }
  }, [activeTab]);

  const customNavItems = useMemo(
    () => [
      {
        label: 'Member account lookup',
        icon: <Search className="w-5 h-5 shrink-0" />,
        active: activeTab === 'dashboard',
        onClick: () => {
          setActiveTab('dashboard');
          navigate('/admin/bursary');
        },
      },
      {
        label: 'Import',
        icon: <FileSpreadsheet className="w-5 h-5 shrink-0" />,
        active: activeTab === 'import',
        onClick: () => {
          setActiveTab('import');
          navigate('/admin/bursary/import');
        },
      },
      {
        label: 'Edit deductions',
        icon: <FileEdit className="w-5 h-5 shrink-0" />,
        active: activeTab === 'edit-deductions',
        onClick: () => {
          setActiveTab('edit-deductions');
          navigate('/admin/bursary/deductions');
        },
      },
      {
        label: 'Member Records',
        icon: <Database className="w-5 h-5 shrink-0" />,
        active: activeTab === 'members',
        onClick: () => {
          setActiveTab('members');
          navigate('/admin/bursary/members');
        },
      },
      {
        label: 'My Profile',
        icon: <UserCircle className="w-5 h-5 shrink-0" />,
        active: activeTab === 'profile',
        onClick: () => {
          setActiveTab('profile');
        },
      },
    ],
    [activeTab, navigate]
  );

  // Stepper state (1: Upload & Map, 2: Review & Verify, 3: Confirm & Push)
  const [payrollStep, setPayrollStep] = useState<1 | 2 | 3>(1);

  // Dynamic Ingestion & Normalization states
  const [importWorkflowStage, setImportWorkflowStage] = useState<'review' | 'normalization'>('review');
  const [parsedRawSheet, setParsedRawSheet] = useState<ParsedRawSheet | null>(null);

  // Cooperative ledger member states
  const [registeredMembers, setRegisteredMembers] = useState<any[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  // Month selection for import — explicit month and year chosen by staff
  const [importMonth, setImportMonth] = useState<number>(6);
  const [importYear, setImportYear] = useState<number>(2026);
  const [isMonthConfirmed, setIsMonthConfirmed] = useState<boolean>(false);

  const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const targetMonthName = `${MONTHS[importMonth - 1] || 'June'} ${importYear}`;

  // Core deduction sheets state
  const [importedRecords, setImportedRecords] = useState<DeductionRecord[]>([]);
  const [isImported, setIsImported] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [diagnosticFilter, setDiagnosticFilter] = useState<'all' | 'error' | 'warning' | 'valid'>('all');
  const [editingRow, setEditingRow] = useState<DeductionRecord | null>(null);
  const [isDeductionsTableExpanded, setIsDeductionsTableExpanded] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');

  // Tracked corrections (saved directly without auto-revert)
  const [modifiedRecords, setModifiedRecords] = useState<DeductionRecord[]>([]);

  // Push to members dashboards state
  const [pushStatus, setPushStatus] = useState<'idle' | 'pushing' | 'success' | 'error'>('idle');
  const [filePushStatusMap, setFilePushStatusMap] = useState<
    Record<string, 'idle' | 'pushing' | 'success' | 'error'>
  >({});
  const [pushProgress, setPushProgress] = useState(0);
  const [toastNotification, setToastNotification] = useState<{
    message: string;
    type: 'success' | 'warning' | 'error' | 'info';
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Import history and push breakdown modal states
  const [importBatches, setImportBatches] = useState<ImportBatchRecord[]>(() => {
    try {
      const cached = localStorage.getItem('zimco_import_batches_history');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  // Latest saved month derived directly from saved records
  const latestMonthSaved = useMemo(() => {
    if (importBatches && importBatches.length > 0) {
      const sortedBatches = [...importBatches].sort((a, b) => {
        const dateA = new Date(a.dateImported || 0).getTime();
        const dateB = new Date(b.dateImported || 0).getTime();
        return dateB - dateA;
      });
      if (sortedBatches[0].monthName) {
        return sortedBatches[0].monthName;
      }
    }
    for (const mem of registeredMembers) {
      if (Array.isArray(mem.monthlySavingsRecords) && mem.monthlySavingsRecords.length > 0) {
        const lastRec = mem.monthlySavingsRecords[mem.monthlySavingsRecords.length - 1];
        if (lastRec.monthName || lastRec.month) {
          return lastRec.monthName || lastRec.month;
        }
      }
      if (mem.lastDeductionBreakdown?.cycle) {
        return mem.lastDeductionBreakdown.cycle;
      }
    }
    return 'June 2026';
  }, [importBatches, registeredMembers]);

  const [pushSummaryResult, setPushSummaryResult] = useState<PushSummaryResult | null>(null);
  const [showPushSummaryModal, setShowPushSummaryModal] = useState(false);
  const [showDoublePushModal, setShowDoublePushModal] = useState(false);
  const [doublePushTarget, setDoublePushTarget] = useState<{
    month: string;
    previousBatch: ImportBatchRecord | null;
    forceAutoFix: boolean;
    validOnly: boolean;
  } | null>(null);

  // Newly Provisioned Members credentials state & follow-up interface
  const [newlyProvisionedMembers, setNewlyProvisionedMembers] = useState<NewMemberCredential[]>([]);
  const [showNewMembersModal, setShowNewMembersModal] = useState(false);
  const [showErrorResolutionModal, setShowErrorResolutionModal] = useState(false);

  // Settings state (thresholds and alerts only)
  const [ordinarySavingsCeiling, setOrdinarySavingsCeiling] = useState(250000);
  const [specialSavingsCeiling, setSpecialSavingsCeiling] = useState(150000);
  const [autoReconciliationTolerance, setAutoReconciliationTolerance] = useState(0);
  const [notificationSms, setNotificationSms] = useState(true);
  const [notificationEmail, setNotificationEmail] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load registered members and deduction history directly from PostgreSQL
  const reloadBursaryData = async () => {
    setIsLoadingMembers(true);
    try {
      const [apiMembers, apiDeductions] = await Promise.all([
        apiClient.members.list(),
        apiClient.deductions.list().catch(() => []),
      ]);

      const deductionsByMember = new Map<string, any[]>();
      const batchesByCycle = new Map<string, ImportBatchRecord>();

      (Array.isArray(apiDeductions) ? apiDeductions : []).forEach((d: any) => {
        const memId = String(d.member_id || '').trim().toUpperCase();
        const cycle = d.cycle_period || 'Current Cycle';
        const formattedRec = {
          id: String(d.id),
          month: cycle,
          monthName: cycle,
          cycle,
          date: d.created_at
            ? new Date(d.created_at).toLocaleDateString('en-US', {
                month: 'short',
                day: '2-digit',
                year: 'numeric',
              })
            : cycle,
          ordinarySavings: Number(d.ordinary_savings_allocated || 0),
          specialSavings: Number(d.special_savings_allocated || 0),
          investment: Number(d.investment_allocated || 0),
          commodityPurchase: Number(d.commodity_purchase_deduction || 0),
          muslimCommunity: Number(d.muslim_community_allocated || 0),
          loanReimbursement: Number(d.loan_repayment_deduction || 0),
          total: Number(d.calculated_total || 0),
          status: d.is_posted ? 'verified' : d.reconciliation_status || 'staged',
          createdAt: d.created_at,
        };

        if (memId) {
          const list = deductionsByMember.get(memId) || [];
          list.push(formattedRec);
          deductionsByMember.set(memId, list);
        }

        const existingBatch = batchesByCycle.get(cycle);
        if (!existingBatch) {
          batchesByCycle.set(cycle, {
            batchId: `BATCH-${cycle.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()}`,
            month: new Date(d.created_at || Date.now()).getMonth() + 1,
            year: new Date(d.created_at || Date.now()).getFullYear(),
            monthName: cycle,
            cycleMonth: cycle,
            dateImported: d.created_at || new Date().toISOString(),
            dateFormatted: formattedRec.date,
            fileName: `PostgreSQL_Ledger_${cycle.replace(/\s+/g, '_')}.xlsx`,
            totalRecords: 1,
            matchedCount: 1,
            newProvisionedCount: 0,
            unmatchedCount: 0,
            totalDeductionsAmount: formattedRec.total,
            ordinarySavingsTotal: formattedRec.ordinarySavings,
            specialSavingsTotal: formattedRec.specialSavings,
            investmentTotal: formattedRec.investment,
            commodityTotal: formattedRec.commodityPurchase,
            loanTotal: formattedRec.loanReimbursement,
            muslimCommunityTotal: formattedRec.muslimCommunity,
            members: [
              {
                sn: 1,
                id: memId,
                name: memId,
                ordinarySavings: formattedRec.ordinarySavings,
                specialSavings: formattedRec.specialSavings,
                investment: formattedRec.investment,
                commodityPurchase: formattedRec.commodityPurchase,
                loanReimbursement: formattedRec.loanReimbursement,
                muslimCommunity: formattedRec.muslimCommunity,
                total: formattedRec.total,
                status: 'valid',
                remark: '',
                reconciled: true,
                isUnmatched: false,
              },
            ],
            unmatchedMembers: [],
            createdAt: d.created_at || new Date().toISOString(),
          });
        } else {
          existingBatch.totalRecords += 1;
          existingBatch.matchedCount += 1;
          existingBatch.totalDeductionsAmount = roundCurrency(
            existingBatch.totalDeductionsAmount + formattedRec.total
          );
          existingBatch.ordinarySavingsTotal = roundCurrency(
            existingBatch.ordinarySavingsTotal + formattedRec.ordinarySavings
          );
          existingBatch.specialSavingsTotal = roundCurrency(
            existingBatch.specialSavingsTotal + formattedRec.specialSavings
          );
          existingBatch.investmentTotal = roundCurrency(
            existingBatch.investmentTotal + formattedRec.investment
          );
          existingBatch.commodityTotal = roundCurrency(
            existingBatch.commodityTotal + formattedRec.commodityPurchase
          );
          existingBatch.loanTotal = roundCurrency(
            existingBatch.loanTotal + formattedRec.loanReimbursement
          );
          existingBatch.muslimCommunityTotal = roundCurrency(
            existingBatch.muslimCommunityTotal + formattedRec.muslimCommunity
          );
          existingBatch.members?.push({
            sn: (existingBatch.members?.length || 0) + 1,
            id: memId,
            name: memId,
            ordinarySavings: formattedRec.ordinarySavings,
            specialSavings: formattedRec.specialSavings,
            investment: formattedRec.investment,
            commodityPurchase: formattedRec.commodityPurchase,
            loanReimbursement: formattedRec.loanReimbursement,
            muslimCommunity: formattedRec.muslimCommunity,
            total: formattedRec.total,
            status: 'valid',
            remark: '',
            reconciled: true,
            isUnmatched: false,
          });
        }
      });

      const nameLookup = new Map<string, string>();
      const normalizedMembers = (Array.isArray(apiMembers) ? apiMembers : [])
        .filter((m: any) => !m.isStaff && (m.role || 'member').toLowerCase() === 'member')
        .map((m: any) => {
          const canonicalId = String(m.id || m.memberId || '').trim().toUpperCase();
          nameLookup.set(canonicalId, m.fullName || m.name || canonicalId);
          const memberHistory = (deductionsByMember.get(canonicalId) || []).reverse();
          const latestRec = memberHistory[memberHistory.length - 1];
          return {
            ...m,
            docId: canonicalId,
            id: canonicalId,
            uid: canonicalId,
            memberId: canonicalId,
            monthlySavingsRecords: memberHistory,
            lastDeductionAmount: latestRec ? latestRec.total : 0,
            lastDeductionDate: latestRec ? latestRec.createdAt : m.createdAt,
            lastDeductionBreakdown: latestRec || undefined,
          };
        });

      const parseMemberSeq = (idStr: string): number => {
        const matches = String(idStr || '').match(/\d+/g);
        return matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : 999999;
      };
      normalizedMembers.sort((a: any, b: any) => {
        const numA = parseMemberSeq(a.id);
        const numB = parseMemberSeq(b.id);
        return numA !== numB ? numA - numB : (a.fullName || '').localeCompare(b.fullName || '');
      });

      setRegisteredMembers(normalizedMembers);

      const loadedBatches = Array.from(batchesByCycle.values()).map((batch) => ({
        ...batch,
        members: batch.members?.map((row) => ({
          ...row,
          name: nameLookup.get(row.id) || row.name,
        })),
      }));
      loadedBatches.sort(
        (a, b) =>
          new Date(b.dateImported || b.createdAt || 0).getTime() -
          new Date(a.dateImported || a.createdAt || 0).getTime()
      );
      if (loadedBatches.length > 0) {
        setImportBatches(loadedBatches);
      }
    } catch (err) {
      console.warn('Notice loading Bursary data from PostgreSQL:', err);
    } finally {
      setIsLoadingMembers(false);
    }
  };

  useEffect(() => {
    reloadBursaryData();

    const handleStoreUpdate = (e: Event) => {
      const ce = e as CustomEvent<{ collection?: string }>;
      if (!ce.detail?.collection || ce.detail.collection === 'members' || ce.detail.collection === 'deductions') {
        reloadBursaryData();
      }
    };
    window.addEventListener('zimco:store-updated', handleStoreUpdate);
    return () => {
      window.removeEventListener('zimco:store-updated', handleStoreUpdate);
    };
  }, []);

  const showToast = (message: string, type: 'success' | 'warning' | 'error' | 'info' = 'success') => {
    setToastNotification({ message, type });
    setTimeout(() => {
      setToastNotification(null);
    }, 4000);
  };

  // Drag and drop / file import trigger
  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  // Helper to detect month and year from filename or sheet name
  const detectMonthAndYearFromText = (text: string): { month: number; year: number } | null => {
    const MONTH_MAP: Record<string, number> = {
      jan: 1,
      january: 1,
      feb: 2,
      february: 2,
      mar: 3,
      march: 3,
      apr: 4,
      april: 4,
      may: 5,
      jun: 6,
      june: 6,
      jul: 7,
      july: 7,
      aug: 8,
      august: 8,
      sep: 9,
      september: 9,
      sept: 9,
      oct: 10,
      october: 10,
      nov: 11,
      november: 11,
      dec: 12,
      december: 12,
    };

    const yearMatch = text.match(/\b(20\d\d)\b/);
    const year = yearMatch ? parseInt(yearMatch[1], 10) : 2026;

    const words = text.toLowerCase().split(/[^a-z0-9]+/);
    let month: number | null = null;
    for (const w of words) {
      if (MONTH_MAP[w]) {
        month = MONTH_MAP[w];
        break;
      }
    }

    if (month !== null) {
      return { month, year };
    }
    return null;
  };

  // Unified file parser for Excel/CSV workbooks (one file, one month at a time)
  const parseFile = (file: File) => {
    setIsParsing(true);
    setPushStatus('idle');
    setPushProgress(0);
    setImportedRecords([]);
    setIsImported(false);
    setModifiedRecords([]);
    setEditingRow(null);
    showToast(`Processing "${file.name}"...`, 'info');

    const detected = detectMonthAndYearFromText(file.name);
    if (detected) {
      setImportMonth(detected.month);
      setImportYear(detected.year);
    }
    setIsMonthConfirmed(false);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        if (!buffer) {
          throw new Error('Empty file content');
        }

        const parsed = parseSpreadsheetBuffer(buffer, file.name);
        setParsedRawSheet(parsed);

        if (parsed.sheetName) {
          const sheetDetected = detectMonthAndYearFromText(parsed.sheetName);
          if (sheetDetected) {
            setImportMonth(sheetDetected.month);
            setImportYear(sheetDetected.year);
          }
        }

        const autoNormalized = normalizeRawRows(parsed.rawRows, parsed.columnMappings, {
          ordinarySavingsCeiling,
          specialSavingsCeiling,
        });
        handleNormalizationComplete(autoNormalized);
        setImportWorkflowStage('review');
        setPayrollStep(1);
        setIsParsing(false);
        showToast(`Loaded ${autoNormalized.length} member rows from ${parsed.fileName}.`, 'success');
      } catch (error: any) {
        console.error('Error parsing spreadsheet file:', error);
        setIsParsing(false);
        setPushStatus('idle');
        setPushProgress(0);
        showToast(`Error parsing file: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error');
      }
    };

    reader.onerror = () => {
      setIsParsing(false);
      setPushStatus('idle');
      setPushProgress(0);
      showToast('Error reading spreadsheet file', 'error');
    };

    reader.readAsArrayBuffer(file);
  };

  // Single-file Excel/CSV file selection handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setPushStatus('idle');
      setPushProgress(0);
      setPayrollStep(1);
      parseFile(file);
      e.target.value = '';
    }
  };

  // Switch sheet in multi-sheet workbook
  const handleSwitchSheet = (targetSheetName: string) => {
    if (!parsedRawSheet?.rawFileBuffer) {
      showToast('Original workbook buffer not available for sheet switching.', 'warning');
      return;
    }
    try {
      setIsParsing(true);
      const parsed = parseSpreadsheetBuffer(parsedRawSheet.rawFileBuffer, parsedRawSheet.fileName, targetSheetName);
      setParsedRawSheet(parsed);
      const detected = detectMonthAndYearFromText(targetSheetName) || detectMonthAndYearFromText(parsed.fileName);
      if (detected) {
        setImportMonth(detected.month);
        setImportYear(detected.year);
      }
      setIsMonthConfirmed(false);
      const autoNormalized = normalizeRawRows(parsed.rawRows, parsed.columnMappings, {
        ordinarySavingsCeiling,
        specialSavingsCeiling,
      });
      handleNormalizationComplete(autoNormalized);
      setImportWorkflowStage('review');
      setPayrollStep(1);
      setIsImported(false);
      setModifiedRecords([]);
      setEditingRow(null);
      setIsParsing(false);
      showToast(`Loaded ${autoNormalized.length} member rows from sheet "${targetSheetName}".`, 'success');
    } catch (error: any) {
      setIsParsing(false);
      showToast(`Error switching sheet: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error');
    }
  };

  // Helper to extract surname in lowercase from cooperator full name
  const extractSurname = (fullName: string): string => {
    if (!fullName) return 'member';
    const cleaned = fullName.trim();
    if (cleaned.includes(',')) {
      const partBeforeComma = cleaned.split(',')[0].trim();
      const cleanSurname = partBeforeComma.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      if (cleanSurname) return cleanSurname;
    }
    const parts = cleaned.split(/\s+/).filter(Boolean);
    const firstWord = parts[0]?.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return firstWord || 'member';
  };

  // Helper to identify newly introduced members from imported deduction records
  const identifyNewMembers = (records: DeductionRecord[], existingMembersList: any[]): NewMemberCredential[] => {
    const newItems: NewMemberCredential[] = [];

    records.forEach((record) => {
      const matchResult = matchMemberForImport(record.id, record.name, existingMembersList);

      if (matchResult.matchType === 'unmatched') {
        const surname = extractSurname(record.name);
        const firstName = extractFirstName(record.name);
        const assignedId =
          record.id && record.id.startsWith('ZIM-')
            ? record.id
            : `ZIM-2026-${String(existingMembersList.length + newItems.length + 1).padStart(3, '0')}`;
        const defaultPassword = deriveDefaultPassword(assignedId);

        newItems.push({
          id: assignedId,
          name: record.name,
          defaultPassword: defaultPassword,
          surname: surname,
          firstName: firstName,
          email: `member_${assignedId.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}@zimco.org`,
          initialDeduction: record.total || 0,
          ordinarySavings: record.ordinarySavings || 0,
          specialSavings: record.specialSavings || 0,
          investment: record.investment || 0,
          commodityPurchase: record.commodityPurchase || 0,
          loanReimbursement: record.loanReimbursement || 0,
          muslimCommunity: record.muslimCommunity || 0,
          dateImported: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
          status: 'Ready',
        });
      }
    });

    return newItems;
  };

  // Called when Dynamic Normalization Workbench successfully sanitizes and normalizes the spreadsheet
  const handleNormalizationComplete = (normalizedList: NormalizedDeductionRecord[], specifiedMonth?: string) => {
    if (specifiedMonth) {
      const detected = detectMonthAndYearFromText(specifiedMonth);
      if (detected) {
        setImportMonth(detected.month);
        setImportYear(detected.year);
      }
    }

    const monthNameToUse = specifiedMonth || targetMonthName;

    const auditedRecords: DeductionRecord[] = normalizedList.map((item) => {
      const matchResult = matchMemberForImport(item.id, item.name, registeredMembers);
      const isUnmatched = !matchResult.member;

      const flags = item.dataQualityFlags ? [...item.dataQualityFlags] : [];
      if (isUnmatched) {
        flags.push({
          type: 'unmatched_member',
          severity: 'warning',
          message: 'Unmatched — needs manual review',
          field: 'Member ID / Name',
          rawValue: `${item.id || ''} - ${item.name || ''}`,
        });
      }

      const baseRecord: DeductionRecord = {
        id: item.id,
        name: item.name,
        date: monthNameToUse,
        ordinarySavings: item.ordinarySavings,
        specialSavings: item.specialSavings,
        investment: item.investment,
        commodityPurchase: item.commodityPurchase,
        loanReimbursement: item.loanReimbursement,
        muslimCommunity: item.muslimCommunity,
        total: item.total,
        dataQualityFlags: flags,
      };
      return reAuditRecord(baseRecord);
    });

    setImportedRecords(auditedRecords);
    setIsImported(true);
    setImportWorkflowStage('review');

    setPushStatus('idle');
    setPushProgress(0);

    const newMembersFound = identifyNewMembers(auditedRecords, registeredMembers);
    setNewlyProvisionedMembers(newMembersFound);

    const errCount = auditedRecords.filter((r) => r.status === 'error').length;
    const warnCount = auditedRecords.filter((r) => r.status === 'warning').length;

    if (errCount > 0 || warnCount > 0) {
      showToast(
        `Ingested ${auditedRecords.length} records (${newMembersFound.length} new members identified). ${errCount} mathematical errors flagged.`,
        'warning'
      );
    } else {
      if (newMembersFound.length > 0) {
        showToast(
          `Normalized ${auditedRecords.length} records. Found ${newMembersFound.length} new members ready to be provisioned!`,
          'success'
        );
      } else {
        showToast(`Successfully normalized and verified ${auditedRecords.length} society records!`, 'success');
      }
    }
  };

  // Diagnostic rule evaluation code
  const reAuditRecord = (row: DeductionRecord): DeductionRecord => {
    const sum =
      Number(row.ordinarySavings || 0) +
      Number(row.specialSavings || 0) +
      Number(row.investment || 0) +
      Number(row.commodityPurchase || 0) +
      Number(row.loanReimbursement || 0) +
      Number(row.muslimCommunity || 0);
    const declaredTotal = Number(row.total !== undefined && row.total !== null ? row.total : sum);

    if (declaredTotal > 0 && Math.abs(sum - declaredTotal) > 1) {
      return {
        ...row,
        total: declaredTotal,
        status: 'error',
        message: `MATH MISMATCH: Row itemized allocations sum is ₦${sum.toLocaleString()} but spreadsheet total column says ₦${declaredTotal.toLocaleString()}.`,
      };
    }

    if (Number(row.ordinarySavings || 0) > ordinarySavingsCeiling) {
      return {
        ...row,
        total: declaredTotal > 0 ? declaredTotal : sum,
        status: 'warning',
        message: `THRESHOLD NOTICE: Ordinary Savings ₦${Number(
          row.ordinarySavings
        ).toLocaleString()} exceeds standard ceiling (₦${ordinarySavingsCeiling.toLocaleString()}).`,
      };
    }

    if (Number(row.specialSavings || 0) > specialSavingsCeiling) {
      return {
        ...row,
        total: declaredTotal > 0 ? declaredTotal : sum,
        status: 'warning',
        message: `THRESHOLD NOTICE: Special Savings ₦${Number(
          row.specialSavings
        ).toLocaleString()} exceeds standard ceiling (₦${specialSavingsCeiling.toLocaleString()}).`,
      };
    }

    if (sum > 250000) {
      return {
        ...row,
        total: declaredTotal > 0 ? declaredTotal : sum,
        status: 'warning',
        message: 'AUDIT NOTICE: High-value deduction requires standard bursary reconciliation review.',
      };
    }

    if (row.dataQualityFlags && row.dataQualityFlags.length > 0) {
      const errorFlag = row.dataQualityFlags.find((f) => f.severity === 'error');
      if (errorFlag) {
        return {
          ...row,
          total: declaredTotal > 0 ? declaredTotal : sum,
          status: 'error',
          message: errorFlag.message,
        };
      }
      const warnFlag = row.dataQualityFlags.find((f) => f.severity === 'warning');
      if (warnFlag) {
        return {
          ...row,
          total: declaredTotal > 0 ? declaredTotal : sum,
          status: 'warning',
          message: warnFlag.message,
        };
      }
    }

    return {
      ...row,
      total: declaredTotal > 0 ? declaredTotal : sum,
      status: 'valid',
      message: 'All fields cleared and matched against register.',
    };
  };

  // Save edits during spreadsheet review
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;

    const audited = reAuditRecord(editingRow);
    const original = importedRecords.find((r) => r.id === editingRow.id);
    const isModified = original
      ? original.ordinarySavings !== audited.ordinarySavings ||
        original.specialSavings !== audited.specialSavings ||
        original.investment !== audited.investment ||
        original.commodityPurchase !== audited.commodityPurchase ||
        original.loanReimbursement !== audited.loanReimbursement ||
        (original.muslimCommunity || 0) !== (audited.muslimCommunity || 0)
      : false;

    const finalRecord = {
      ...audited,
      isModified,
      originalValues:
        original && !original.isModified
          ? {
              ordinarySavings: original.ordinarySavings,
              specialSavings: original.specialSavings,
              investment: original.investment,
              commodityPurchase: original.commodityPurchase,
              loanReimbursement: original.loanReimbursement,
              muslimCommunity: original.muslimCommunity,
            }
          : original?.originalValues || {
              ordinarySavings: audited.ordinarySavings,
              specialSavings: audited.specialSavings,
              investment: audited.investment,
              commodityPurchase: audited.commodityPurchase,
              loanReimbursement: audited.loanReimbursement,
              muslimCommunity: audited.muslimCommunity,
            },
    };

    const updated = importedRecords.map((r) => (r.id === editingRow.id ? finalRecord : r));
    setImportedRecords(updated);

    if (isModified) {
      setModifiedRecords((prev) => {
        const filtered = prev.filter((p) => p.id !== finalRecord.id);
        return [...filtered, finalRecord];
      });
    } else {
      setModifiedRecords((prev) => prev.filter((p) => p.id !== finalRecord.id));
    }

    setEditingRow(null);
    showToast(`Successfully saved and re-audited record for ${finalRecord.name}.`, 'success');
  };

  // Reconcile alert bypasses
  const handleBypassWarning = (id: string) => {
    const updated = importedRecords.map((r) => {
      if (r.id === id) {
        return {
          ...r,
          status: 'valid' as const,
          message: 'Bypassed Audit warning flags manually.',
        };
      }
      return r;
    });
    setImportedRecords(updated);
    showToast('Bypassed high-value audit warning flag.', 'success');
  };

  // Delete row from workbook (in-UI confirmation modal)
  const handleDeleteRow = (id: string, name: string) => {
    setConfirmDialog({
      title: 'Remove Deduction Entry',
      message: `Are you sure you want to remove the deduction entry for ${name} from this active workbook?`,
      confirmLabel: 'Remove Row',
      onConfirm: () => {
        setImportedRecords((prev) => prev.filter((r) => r.id !== id));
        setModifiedRecords((prev) => prev.filter((r) => r.id !== id));
        showToast(`Removed row for ${name} from active workbook.`, 'warning');
      },
    });
  };

  // 1-Click Auto-Balance all mathematical mismatches
  const handleAutoBalanceAllMismatches = () => {
    if (importedRecords.length === 0) {
      showToast('No deduction workbook loaded to balance.', 'warning');
      return;
    }

    const balanced = importedRecords.map((r) => {
      const sum =
        Number(r.ordinarySavings || 0) +
        Number(r.specialSavings || 0) +
        Number(r.investment || 0) +
        Number(r.commodityPurchase || 0) +
        Number(r.loanReimbursement || 0) +
        Number(r.muslimCommunity || 0);
      return reAuditRecord({
        ...r,
        total: sum,
        isModified: true,
      });
    });

    setImportedRecords(balanced);
    setModifiedRecords(balanced.filter((r) => r.isModified));
    setShowErrorResolutionModal(false);
    showToast(`Successfully auto-balanced ${balanced.length} deduction records to match exact itemized splits!`, 'success');
  };

  // Load a historical deduction batch into the review workbench for inspection
  const handleLoadBatchIntoReview = (batch: ImportBatchRecord) => {
    if (!batch.members || batch.members.length === 0) {
      showToast('This batch has no itemized cooperator rows to review.', 'warning');
      return;
    }

    const deductionRows: DeductionRecord[] = batch.members.map((m, idx) => ({
      id: m.id || `ZIM-${idx + 1}`,
      name: m.name,
      date: batch.monthName || batch.cycleMonth,
      ordinarySavings: m.ordinarySavings || 0,
      specialSavings: m.specialSavings || 0,
      investment: m.investment || 0,
      commodityPurchase: m.commodityPurchase || 0,
      loanReimbursement: m.loanReimbursement || 0,
      muslimCommunity: m.muslimCommunity || 0,
      total: m.total || 0,
      status: (m.status as any) || 'valid',
      message: m.isUnmatched ? 'Historical batch: unmatched cooperator row' : undefined,
    }));

    setImportedRecords(deductionRows);
    setIsImported(true);
    if (batch.month) setImportMonth(batch.month);
    if (batch.year) setImportYear(batch.year);
    setIsMonthConfirmed(true);
    setPayrollStep(2);
    setActiveTab('import');
    setPushStatus('success');
    showToast(
      `Loaded ${deductionRows.length} cooperator records from ${batch.monthName || batch.cycleMonth} into review.`,
      'success'
    );
  };

  // Delete a historical import batch (in-UI confirmation modal)
  const handleDeleteBatch = (batchId: string, cycleMonth: string) => {
    setConfirmDialog({
      title: 'Delete Import Batch Archive',
      message: `Are you sure you want to remove the import history archive for "${cycleMonth}"? This removes the archived breakdown from history.`,
      confirmLabel: 'Delete Archive',
      onConfirm: () => {
        try {
          const updated = importBatches.filter((b) => b.batchId !== batchId);
          setImportBatches(updated);
          localStorage.setItem('zimco_import_batches_history', JSON.stringify(updated));
          localStorage.setItem('zimco_store_importBatches', JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent('zimco:store-updated', { detail: { collection: 'importBatches' } }));
          showToast(`Removed import history batch for ${cycleMonth}.`, 'info');
        } catch (err: any) {
          showToast(`Error deleting batch: ${err.message}`, 'error');
        }
      },
    });
  };

  // Push finalized balances to PostgreSQL & Member Dashboards
  const handlePushToMembers = async (
    forceAutoFix: boolean = false,
    validOnly: boolean = false,
    allowDuplicateCycle?: string
  ) => {
    if (pushStatus === 'pushing') return;

    if (importedRecords.length === 0) {
      showToast('No deduction records loaded yet. Please select an Excel/CSV file or test workbook.', 'warning');
      setActiveTab('import');
      setImportWorkflowStage('review');
      return;
    }

    let recordsToProcess = [...importedRecords];
    const errors = recordsToProcess.filter((r) => r.status === 'error');

    if (errors.length > 0 && !forceAutoFix && !validOnly) {
      setShowErrorResolutionModal(true);
      return;
    }

    setShowErrorResolutionModal(false);

    // Guard against pushing the same month twice
    const existingBatch = importBatches.find(
      (b) =>
        (b.month === importMonth && b.year === importYear) ||
        (b.cycleMonth && b.cycleMonth.trim().toLowerCase() === targetMonthName.trim().toLowerCase()) ||
        (b.monthName && b.monthName.trim().toLowerCase() === targetMonthName.trim().toLowerCase())
    );
    if (existingBatch && allowDuplicateCycle?.trim().toLowerCase() !== targetMonthName.trim().toLowerCase()) {
      setDoublePushTarget({
        month: targetMonthName,
        previousBatch: existingBatch,
        forceAutoFix,
        validOnly,
      });
      setShowDoublePushModal(true);
      return;
    }

    if (forceAutoFix) {
      recordsToProcess = recordsToProcess.map((r) => {
        const sum =
          Number(r.ordinarySavings || 0) +
          Number(r.specialSavings || 0) +
          Number(r.investment || 0) +
          Number(r.commodityPurchase || 0) +
          Number(r.loanReimbursement || 0) +
          Number(r.muslimCommunity || 0);
        return {
          ...r,
          total: sum,
          status: 'valid' as const,
          message: 'Auto-balanced declared total with itemized splits.',
        };
      });
      setImportedRecords(recordsToProcess);
      setModifiedRecords(recordsToProcess.filter((r) => r.isModified));
      showToast(`Auto-balanced ${errors.length} deduction total records to match itemized splits!`, 'success');
    } else if (validOnly) {
      recordsToProcess = recordsToProcess.filter((r) => r.status !== 'error');
      if (recordsToProcess.length === 0) {
        showToast('No valid records available to push. Please auto-balance or correct rows first.', 'error');
        return;
      }
    }

    setPushStatus('pushing');
    setPushProgress(10);

    try {
      const updateInterval = setInterval(() => {
        setPushProgress((prev) => {
          if (prev >= 90) {
            clearInterval(updateInterval);
            return 90;
          }
          return prev + 20;
        });
      }, 300);

      const bulkMembersToSave: Array<{ id: string; data: Record<string, any> }> = [];
      let matchedCount = 0;
      let newMembersCreatedCount = 0;
      const unmatchedList: UnmatchedMemberRecord[] = [];
      const loggedInMemberId = localStorage.getItem('zimco_id');
      const newlyCreatedList: NewMemberCredential[] = [];
      const updatedRegisteredMembers = [...registeredMembers];
      const pushedRegistry: any[] = [];

      const currentDateStr = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });
      const currentIsoStr = new Date().toISOString();

      for (let i = 0; i < recordsToProcess.length; i++) {
        const record = recordsToProcess[i];
        const matchResult = matchMemberForImport(record.id, record.name, registeredMembers);
        const dbUser = matchResult.member;

        const deductionBreakdown = {
          ordinarySavings: record.ordinarySavings || 0,
          specialSavings: record.specialSavings || 0,
          investment: record.investment || 0,
          loanReimbursement: record.loanReimbursement || 0,
          commodityPurchase: record.commodityPurchase || 0,
          muslimCommunity: record.muslimCommunity || 0,
          total: record.total || 0,
          cycle: targetMonthName,
          injectedAt: currentIsoStr,
          status: 'Disbursed / Pushed Directly',
        };

        if (dbUser) {
          matchedCount++;
          const targetDocId = dbUser.docId || dbUser.id || dbUser.memberId || dbUser.uid;

          const currentOrdinarySavings = Number(dbUser.ordinarySavings) || 0;
          const currentSpecialSavings = Number(dbUser.specialSavings) || 0;
          const currentInvestment = Number(dbUser.investment ?? dbUser.investmentAmount) || 0;
          const currentCommodity = Number(dbUser.commodityPurchase ?? dbUser.commoditySavings) || 0;
          const currentMuslimCommunity =
            Number(dbUser.muslimCommunity ?? dbUser.muslimCommunitySavings ?? dbUser.muslimSavings) || 0;
          const currentLoans = Number(dbUser.outstandingLoans) || 0;

          const newOrdinary = roundCurrency(currentOrdinarySavings + (Number(record.ordinarySavings) || 0));
          const newSpecial = roundCurrency(currentSpecialSavings + (Number(record.specialSavings) || 0));
          const newInvestment = roundCurrency(currentInvestment + (Number(record.investment) || 0));
          const newCommodity = roundCurrency(currentCommodity + (Number(record.commodityPurchase) || 0));
          const newMuslimCommunity = roundCurrency(currentMuslimCommunity + (Number(record.muslimCommunity) || 0));
          const newLoans = roundCurrency(Math.max(0, currentLoans - (Number(record.loanReimbursement) || 0)));

          const existingMonthlyRecords = Array.isArray(dbUser.monthlySavingsRecords)
            ? [...dbUser.monthlySavingsRecords]
            : [];
          const monthIdx = existingMonthlyRecords.findIndex(
            (mItem: any) => mItem.month === targetMonthName || mItem.cycle === targetMonthName
          );
          const monthlyPassbookEntry = {
            month: targetMonthName,
            cycle: targetMonthName,
            date: record.date || currentDateStr,
            ordinarySavings: roundCurrency(Number(record.ordinarySavings) || 0),
            specialSavings: roundCurrency(Number(record.specialSavings) || 0),
            investment: roundCurrency(Number(record.investment) || 0),
            commodityPurchase: roundCurrency(Number(record.commodityPurchase) || 0),
            muslimCommunity: roundCurrency(Number(record.muslimCommunity) || 0),
            loanReimbursement: roundCurrency(Number(record.loanReimbursement) || 0),
            total: roundCurrency(Number(record.total) || 0),
            status: 'verified',
            createdAt: currentIsoStr,
          };

          if (monthIdx >= 0) {
            existingMonthlyRecords[monthIdx] = monthlyPassbookEntry;
          } else {
            existingMonthlyRecords.push(monthlyPassbookEntry);
          }

          const MONTH_ORDER: Record<string, number> = {
            january: 1,
            february: 2,
            march: 3,
            april: 4,
            may: 5,
            june: 6,
            july: 7,
            august: 8,
            september: 9,
            october: 10,
            november: 11,
            december: 12,
          };
          existingMonthlyRecords.sort((a: any, b: any) => {
            const getMonthScore = (val: string) => {
              const lower = String(val || '').toLowerCase();
              const yearMatch = lower.match(/20\d\d/);
              const year = yearMatch ? parseInt(yearMatch[0], 10) : 2026;
              let monthScore = 99;
              for (const [mName, mNum] of Object.entries(MONTH_ORDER)) {
                if (lower.includes(mName)) {
                  monthScore = mNum;
                  break;
                }
              }
              return year * 100 + monthScore;
            };
            return getMonthScore(a.month) - getMonthScore(b.month);
          });

          const userBalancePayload = {
            ordinarySavings: newOrdinary,
            specialSavings: newSpecial,
            investment: newInvestment,
            investmentAmount: newInvestment,
            commodityPurchase: newCommodity,
            commoditySavings: newCommodity,
            muslimCommunity: newMuslimCommunity,
            muslimCommunitySavings: newMuslimCommunity,
            muslimSavings: newMuslimCommunity,
            outstandingLoans: newLoans,
            lastDeductionAmount: roundCurrency(Number(record.total) || 0),
            lastDeductionDate: currentIsoStr,
            lastDeductionBreakdown: deductionBreakdown,
            monthlySavingsRecords: existingMonthlyRecords,
          };

          try {
            triggerDeductionNotification({
              memberId: targetDocId,
              memberName: dbUser.fullName || dbUser.name || record.name,
              memberEmail:
                dbUser.email ||
                `member_${(dbUser.id || targetDocId).replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}@zimco.org`,
              month: targetMonthName,
              totalDeduction: roundCurrency(Number(record.total) || 0),
              breakdown: {
                ordinarySavings: roundCurrency(Number(record.ordinarySavings) || 0),
                specialSavings: roundCurrency(Number(record.specialSavings) || 0),
                investment: roundCurrency(Number(record.investment) || 0),
                commodityPurchase: roundCurrency(Number(record.commodityPurchase) || 0),
                loanReimbursement: roundCurrency(Number(record.loanReimbursement) || 0),
                muslimCommunity: roundCurrency(Number(record.muslimCommunity) || 0),
              },
            }).catch(() => {});
          } catch {
            // ignore notification warning
          }

          bulkMembersToSave.push({ id: targetDocId, data: userBalancePayload });

          const existingSurname = extractSurname(dbUser.fullName || dbUser.name || record.name);

          pushedRegistry.push({
            id: dbUser.id || targetDocId,
            docId: targetDocId,
            memberId: dbUser.memberId || dbUser.id || targetDocId,
            fullName: dbUser.fullName || dbUser.name || record.name,
            name: dbUser.fullName || dbUser.name || record.name,
            surname: existingSurname,
            email: dbUser.email,
            ...userBalancePayload,
          });

          if (loggedInMemberId === dbUser.id || loggedInMemberId === dbUser.uid || loggedInMemberId === targetDocId) {
            localStorage.setItem('zimco_last_deduction_sync', JSON.stringify(userBalancePayload));
          }

          const foundIdx = updatedRegisteredMembers.findIndex(
            (u) => (u.docId && u.docId === targetDocId) || u.id === dbUser.id || u.uid === dbUser.uid
          );
          if (foundIdx !== -1) {
            updatedRegisteredMembers[foundIdx] = {
              ...updatedRegisteredMembers[foundIdx],
              ...userBalancePayload,
            };
          }
        } else {
          // PROVISION NEW MEMBER RECORD IN POSTGRESQL
          newMembersCreatedCount++;
          const surname = extractSurname(record.name);
          const firstName = extractFirstName(record.name);
          const assignedId =
            record.id && String(record.id).startsWith('ZIM-')
              ? String(record.id)
              : `ZIM-2026-${String(registeredMembers.length + newMembersCreatedCount).padStart(3, '0')}`;
          const defaultPassword = deriveDefaultPassword(assignedId);

          const rawIdClean = assignedId.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
          const targetEmail = `member_${rawIdClean}@zimco.org`;
          const newUid = assignedId;

          const initialMonthlyPassbookEntry = {
            month: targetMonthName,
            cycle: targetMonthName,
            date: record.date || currentDateStr,
            ordinarySavings: roundCurrency(Number(record.ordinarySavings) || 0),
            specialSavings: roundCurrency(Number(record.specialSavings) || 0),
            investment: roundCurrency(Number(record.investment) || 0),
            commodityPurchase: roundCurrency(Number(record.commodityPurchase) || 0),
            muslimCommunity: roundCurrency(Number(record.muslimCommunity) || 0),
            loanReimbursement: roundCurrency(Number(record.loanReimbursement) || 0),
            total: roundCurrency(Number(record.total) || 0),
            status: 'verified',
            createdAt: currentIsoStr,
          };

          const newMemberData = {
            id: assignedId,
            uid: newUid,
            docId: newUid,
            memberId: assignedId,
            fullName: record.name,
            name: record.name,
            surname: surname,
            firstName: firstName,
            defaultPassword: defaultPassword,
            email: targetEmail,
            role: 'member',
            status: 'active',
            ordinarySavings: roundCurrency(Number(record.ordinarySavings) || 0),
            specialSavings: roundCurrency(Number(record.specialSavings) || 0),
            investment: roundCurrency(Number(record.investment) || 0),
            investmentAmount: roundCurrency(Number(record.investment) || 0),
            commodityPurchase: roundCurrency(Number(record.commodityPurchase) || 0),
            commoditySavings: roundCurrency(Number(record.commodityPurchase) || 0),
            muslimCommunity: roundCurrency(Number(record.muslimCommunity) || 0),
            muslimCommunitySavings: roundCurrency(Number(record.muslimCommunity) || 0),
            muslimSavings: roundCurrency(Number(record.muslimCommunity) || 0),
            outstandingLoans: 0,
            lastDeductionAmount: roundCurrency(Number(record.total) || 0),
            lastDeductionDate: currentIsoStr,
            lastDeductionBreakdown: deductionBreakdown,
            monthlySavingsRecords: [initialMonthlyPassbookEntry],
            createdAt: currentIsoStr,
            mustChangePassword: true,
          };

          try {
            triggerDeductionNotification({
              memberId: newUid,
              memberName: record.name,
              memberEmail: targetEmail,
              month: targetMonthName,
              totalDeduction: roundCurrency(Number(record.total) || 0),
              breakdown: {
                ordinarySavings: roundCurrency(Number(record.ordinarySavings) || 0),
                specialSavings: roundCurrency(Number(record.specialSavings) || 0),
                investment: roundCurrency(Number(record.investment) || 0),
                commodityPurchase: roundCurrency(Number(record.commodityPurchase) || 0),
                loanReimbursement: roundCurrency(Number(record.loanReimbursement) || 0),
                muslimCommunity: roundCurrency(Number(record.muslimCommunity) || 0),
              },
            }).catch(() => {});
          } catch {
            // ignore notification warning
          }

          bulkMembersToSave.push({ id: newUid, data: newMemberData });

          newlyCreatedList.push({
            id: assignedId,
            name: record.name,
            defaultPassword: defaultPassword,
            surname: surname,
            firstName: firstName,
            email: targetEmail,
            initialDeduction: record.total || 0,
            ordinarySavings: record.ordinarySavings || 0,
            specialSavings: record.specialSavings || 0,
            investment: record.investment || 0,
            commodityPurchase: record.commodityPurchase || 0,
            loanReimbursement: record.loanReimbursement || 0,
            muslimCommunity: record.muslimCommunity || 0,
            dateImported: currentDateStr,
            status: 'Provisioned',
          });

          unmatchedList.push({
            id: record.id,
            name: record.name,
            total: record.total || 0,
            ordinarySavings: record.ordinarySavings || 0,
            specialSavings: record.specialSavings || 0,
            investment: record.investment || 0,
            commodityPurchase: record.commodityPurchase || 0,
            loanReimbursement: record.loanReimbursement || 0,
            muslimCommunity: record.muslimCommunity || 0,
            reason: matchResult.reason || 'No existing registered member found matching ID or Full Name',
          });

          pushedRegistry.push(newMemberData);
          updatedRegisteredMembers.push(newMemberData);
        }
      }

      // 1. Provision any newly enrolled members on PostgreSQL first
      if (newlyCreatedList.length > 0) {
        await Promise.all(
          newlyCreatedList.map((newMem) =>
            apiClient.members
              .create({
                id: newMem.id,
                full_name: newMem.name,
                email: newMem.email,
                password: newMem.defaultPassword || 'Zimco@2026',
                role: 'Member',
              })
              .catch((createErr) => {
                console.warn(`Member ${newMem.id} provisioning notice:`, createErr);
              })
          )
        );
        setNewlyProvisionedMembers(newlyCreatedList);
      }

      // 2. Commit the entire batch atomically to PostgreSQL BEFORE updating local caches
      if (bulkMembersToSave.length > 0) {
        await apiClient.bursary.pushBulkDeductions(bulkMembersToSave, targetMonthName);
        await reloadBursaryData();
      }

      // 3. Sync confirmed balances into localStorage caches for cross-tab responsiveness
      try {
        const existingRegistry = JSON.parse(localStorage.getItem('zimco_pushed_deductions_registry') || '[]');
        const mergedRegistry = [...existingRegistry];
        pushedRegistry.forEach((newItem) => {
          const idx = mergedRegistry.findIndex(
            (e: any) => e.id === newItem.id || e.fullName === newItem.fullName || e.email === newItem.email
          );
          if (idx !== -1) {
            mergedRegistry[idx] = { ...mergedRegistry[idx], ...newItem };
          } else {
            mergedRegistry.push(newItem);
          }
        });
        localStorage.setItem('zimco_pushed_deductions_registry', JSON.stringify(mergedRegistry));
        localStorage.setItem('zimco_all_members_register', JSON.stringify(updatedRegisteredMembers));
        window.dispatchEvent(new CustomEvent('zimco_deductions_pushed', { detail: { count: recordsToProcess.length } }));
        window.dispatchEvent(new StorageEvent('storage', { key: 'zimco_pushed_deductions_registry' }));
      } catch (cacheErr) {
        console.warn('LocalStorage push registry error:', cacheErr);
      }

      await apiClient.audit
        .log({
          action: 'Bursary Monthly Deductions Commit',
          actor: localStorage.getItem('zimco_name') || 'Bursary Officer',
          month: targetMonthName,
          totalRecords: recordsToProcess.length,
          matchedCount,
          newProvisionedCount: newMembersCreatedCount,
          timestamp: new Date().toISOString(),
        })
        .catch(() => {});

      const batchId = `BATCH-${targetMonthName.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()}-${Date.now()}`;
      const batchDocData: ImportBatchRecord = {
        batchId,
        month: importMonth,
        year: importYear,
        monthName: targetMonthName,
        cycleMonth: targetMonthName,
        dateImported: currentIsoStr,
        dateFormatted: currentDateStr,
        fileName: parsedRawSheet?.fileName || `Deductions_${targetMonthName.replace(/\s+/g, '_')}.xlsx`,
        totalRecords: recordsToProcess.length,
        matchedCount,
        newProvisionedCount: newMembersCreatedCount,
        unmatchedCount: unmatchedList.length,
        totalDeductionsAmount: roundCurrency(recordsToProcess.reduce((sum, r) => sum + (Number(r.total) || 0), 0)),
        ordinarySavingsTotal: roundCurrency(
          recordsToProcess.reduce((sum, r) => sum + (Number(r.ordinarySavings) || 0), 0)
        ),
        specialSavingsTotal: roundCurrency(
          recordsToProcess.reduce((sum, r) => sum + (Number(r.specialSavings) || 0), 0)
        ),
        investmentTotal: roundCurrency(recordsToProcess.reduce((sum, r) => sum + (Number(r.investment) || 0), 0)),
        commodityTotal: roundCurrency(
          recordsToProcess.reduce((sum, r) => sum + (Number(r.commodityPurchase) || 0), 0)
        ),
        loanTotal: roundCurrency(recordsToProcess.reduce((sum, r) => sum + (Number(r.loanReimbursement) || 0), 0)),
        muslimCommunityTotal: roundCurrency(
          recordsToProcess.reduce((sum, r) => sum + (Number(r.muslimCommunity) || 0), 0)
        ),
        members: recordsToProcess.map((r, idx) => ({
          sn: idx + 1,
          id: r.id,
          name: r.name,
          ordinarySavings: roundCurrency(Number(r.ordinarySavings) || 0),
          specialSavings: roundCurrency(Number(r.specialSavings) || 0),
          investment: roundCurrency(Number(r.investment) || 0),
          commodityPurchase: roundCurrency(Number(r.commodityPurchase) || 0),
          loanReimbursement: roundCurrency(Number(r.loanReimbursement) || 0),
          muslimCommunity: roundCurrency(Number(r.muslimCommunity) || 0),
          total: roundCurrency(Number(r.total) || 0),
          status: r.status || 'valid',
          remark: r.remark || r.auditRemark || '',
          reconciled: Boolean(r.reconciled || r.isReconciled),
          isUnmatched: !matchMemberForImport(r.id, r.name, registeredMembers).member,
        })),
        unmatchedMembers: unmatchedList,
        createdAt: currentIsoStr,
      };

      const updatedBatches = [batchDocData, ...importBatches.filter((b) => b.batchId !== batchId)];
      setImportBatches(updatedBatches);
      try {
        localStorage.setItem('zimco_import_batches_history', JSON.stringify(updatedBatches));
        localStorage.setItem('zimco_store_importBatches', JSON.stringify(updatedBatches));
        window.dispatchEvent(new CustomEvent('zimco:store-updated', { detail: { collection: 'importBatches' } }));
      } catch (cacheErr) {
        console.warn('LocalStorage batch history write error:', cacheErr);
      }

      setPushSummaryResult({
        totalProcessed: recordsToProcess.length,
        matchedCount,
        newProvisionedCount: newMembersCreatedCount,
        unmatchedCount: unmatchedList.length,
        month: importMonth,
        year: importYear,
        monthName: targetMonthName,
        cycleMonth: targetMonthName,
        unmatchedRecords: unmatchedList,
      });
      setShowPushSummaryModal(true);

      setPushProgress(100);
      const currentFileKey = parsedRawSheet?.fileName
        ? `${parsedRawSheet.fileName}_${parsedRawSheet.sheetName || 'default'}`
        : `sheet_${targetMonthName}`;
      setFilePushStatusMap((prev) => ({
        ...prev,
        [currentFileKey]: 'success',
        ...(parsedRawSheet?.fileName ? { [parsedRawSheet.fileName]: 'success' } : {}),
      }));
      setTimeout(() => {
        setPushStatus('success');
        if (unmatchedList.length > 0) {
          showToast(
            `Pushed to ${matchedCount} of ${recordsToProcess.length} members — ${unmatchedList.length} need attention`,
            'warning'
          );
        } else {
          showToast(
            `Pushed to ${matchedCount} of ${recordsToProcess.length} members (All matched successfully)`,
            'success'
          );
        }
        setParsedRawSheet(null);
        setImportedRecords([]);
        setModifiedRecords([]);
        setIsImported(false);
        setIsMonthConfirmed(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }, 400);
    } catch (err) {
      console.error('Error writing deduction batch:', err);
      setPushStatus('error');
      showToast('Push encountered an issue. Local state remains preserved.', 'error');
    }
  };

  // Reset import file and worksheet data
  const handleResetImportFile = () => {
    setParsedRawSheet(null);
    setImportedRecords([]);
    setModifiedRecords([]);
    setIsImported(false);
    setPushStatus('idle');
    setPushProgress(0);
    setIsMonthConfirmed(false);
    setEditingRow(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setPayrollStep(1);
    setImportWorkflowStage('review');
  };

  // Aggregates for active view
  const errorCount = importedRecords.filter((r) => r.status === 'error').length;
  const warnCount = importedRecords.filter((r) => r.status === 'warning').length;
  const validCount = importedRecords.filter((r) => r.status === 'valid').length;

  const totalPoolSum = importedRecords.reduce(
    (sum, r) =>
      sum +
      (r.ordinarySavings +
        r.specialSavings +
        r.investment +
        r.commodityPurchase +
        r.loanReimbursement +
        (r.muslimCommunity || 0)),
    0
  );
  const ordSavingsSum = importedRecords.reduce((sum, r) => sum + r.ordinarySavings, 0);
  const specSavingsSum = importedRecords.reduce((sum, r) => sum + r.specialSavings, 0);
  const investSum = importedRecords.reduce((sum, r) => sum + r.investment, 0);
  const commoditySum = importedRecords.reduce((sum, r) => sum + r.commodityPurchase, 0);
  const loanRepaySum = importedRecords.reduce((sum, r) => sum + r.loanReimbursement, 0);
  const mcaSum = importedRecords.reduce((sum, r) => sum + (r.muslimCommunity || 0), 0);

  return (
    <AdminLayout portalName="Bursary" title={title} subtitle={subtitle} customNavItems={customNavItems}>
      {/* Broadcast Toast Notification system */}
      <AnimatePresence>
        {toastNotification && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -40, scale: 0.95 }}
            className={`fixed top-6 right-6 z-[200] max-w-sm rounded-2xl p-4 shadow-xl border flex items-start gap-3 ${
              toastNotification.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : toastNotification.type === 'warning'
                ? 'bg-amber-900 text-white border-amber-700'
                : 'bg-[#164e38] text-white border-[#164e38]'
            }`}
          >
            {toastNotification.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            ) : toastNotification.type === 'warning' ? (
              <Info className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold text-xs uppercase tracking-wider">Bursary Control Alert</p>
              <p className="text-xs font-medium mt-1 leading-relaxed">{toastNotification.message}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Inner Tab View Router */}
      <div className="space-y-6">
        <AnimatePresence mode="wait">
          {/* 1. SEARCH-FIRST DASHBOARD VIEW */}
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <MemberDashboardView
                members={registeredMembers}
                selectedMemberId={selectedMemberId}
                onSelectMember={setSelectedMemberId}
                latestMonthSaved={latestMonthSaved}
                isLoading={isLoadingMembers}
              />
            </motion.div>
          )}

          {/* 2. SEARCH-FIRST EDIT DEDUCTIONS VIEW */}
          {activeTab === 'edit-deductions' && (
            <motion.div
              key="edit-deductions"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <EditDeductionsView
                members={registeredMembers}
                selectedMemberId={selectedMemberId}
                onSelectMember={setSelectedMemberId}
                isLoading={isLoadingMembers}
                onMemberUpdated={(updated) => {
                  setRegisteredMembers((prev) =>
                    prev.map((m) => (m.id === updated.id || m.docId === updated.id ? updated : m))
                  );
                }}
              />
            </motion.div>
          )}

          {/* 3. IMPORT DEDUCTION FILE VIEW (3-Step Guided Stepper Workflow) */}
          {activeTab === 'import' && (
            <div className="space-y-8">
              <PayrollImportStepper
                currentStep={payrollStep}
                setCurrentStep={setPayrollStep}
                parsedRawSheet={parsedRawSheet}
                importWorkflowStage={importWorkflowStage}
                setImportWorkflowStage={setImportWorkflowStage}
                handleImportClick={handleImportClick}
                handleFileChange={handleFileChange}
                onFileDrop={parseFile}
                fileInputRef={fileInputRef}
                isParsing={isParsing}
                handleNormalizationComplete={handleNormalizationComplete}
                ceilings={{ ordinarySavingsCeiling, specialSavingsCeiling }}
                showToast={showToast}
                importedRecords={importedRecords}
                modifiedRecords={modifiedRecords}
                errorCount={errorCount}
                warnCount={warnCount}
                validCount={validCount}
                totalPoolSum={totalPoolSum}
                ordSavingsSum={ordSavingsSum}
                specSavingsSum={specSavingsSum}
                investSum={investSum}
                commoditySum={commoditySum}
                loanRepaySum={loanRepaySum}
                mcaSum={mcaSum}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                diagnosticFilter={diagnosticFilter}
                setDiagnosticFilter={setDiagnosticFilter}
                isDeductionsTableExpanded={isDeductionsTableExpanded}
                setIsDeductionsTableExpanded={setIsDeductionsTableExpanded}
                editingRow={editingRow}
                setEditingRow={setEditingRow}
                handleSaveEdit={handleSaveEdit}
                handleBypassWarning={handleBypassWarning}
                handleDeleteRow={handleDeleteRow}
                handleAutoBalanceAllMismatches={handleAutoBalanceAllMismatches}
                newlyProvisionedMembers={newlyProvisionedMembers}
                setShowNewMembersModal={setShowNewMembersModal}
                pushStatus={pushStatus}
                pushProgress={pushProgress}
                handlePushToMembers={handlePushToMembers}
                importMonth={importMonth}
                setImportMonth={setImportMonth}
                importYear={importYear}
                setImportYear={setImportYear}
                isMonthConfirmed={isMonthConfirmed}
                setIsMonthConfirmed={setIsMonthConfirmed}
                onSwitchSheet={handleSwitchSheet}
                onResetImportFile={handleResetImportFile}
                importBatches={importBatches}
                onLoadBatchIntoReview={handleLoadBatchIntoReview}
                onDeleteBatch={handleDeleteBatch}
              />
            </div>
          )}

          {/* 4. SETTINGS VIEW */}
          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="space-y-8"
            >
              <div>
                <h1 className="text-3xl font-black text-slate-900 tracking-tight font-headline">
                  Bursary Configuration Settings
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Configure monthly deduction thresholds, automatic alerting preference loops, and cycle scheduling
                  lockdates.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* General limits configuration card */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-8 shadow-sm space-y-6">
                  <h3 className="font-extrabold text-slate-900 text-sm tracking-wider uppercase">
                    Deduction Threshold Ceilings
                  </h3>

                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Ordinary Savings (OS) Limit / Month
                      </label>
                      <input
                        type="number"
                        value={ordinarySavingsCeiling}
                        onChange={(e) => setOrdinarySavingsCeiling(Number(e.target.value))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs outline-none focus:ring-1 focus:ring-emerald-600 font-mono text-slate-800"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Special Savings (SS) Limit / Month
                      </label>
                      <input
                        type="number"
                        value={specialSavingsCeiling}
                        onChange={(e) => setSpecialSavingsCeiling(Number(e.target.value))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs outline-none focus:ring-1 focus:ring-emerald-600 font-mono text-slate-800"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">
                        Auto Reconciliation Margin Tolerance (₦)
                      </label>
                      <input
                        type="number"
                        value={autoReconciliationTolerance}
                        onChange={(e) => setAutoReconciliationTolerance(Number(e.target.value))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs outline-none focus:ring-1 focus:ring-emerald-600 font-mono text-slate-800"
                      />
                    </div>
                  </div>
                </div>

                {/* System behavior settings card */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-8 shadow-sm space-y-6">
                  <h3 className="font-extrabold text-slate-900 text-sm tracking-wider uppercase">
                    Notification & Alerting Rules
                  </h3>

                  <div className="space-y-4">
                    <div className="pt-2 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">
                          Send SMS Notification to Members on Sync
                        </label>
                        <input
                          type="checkbox"
                          checked={notificationSms}
                          onChange={(e) => setNotificationSms(e.target.checked)}
                          className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500 accent-emerald-600"
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">
                          Send Email Notification to Members on Sync
                        </label>
                        <input
                          type="checkbox"
                          checked={notificationEmail}
                          onChange={(e) => setNotificationEmail(e.target.checked)}
                          className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500 accent-emerald-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Save parameters action bar */}
              <div className="bg-white border border-slate-100 rounded-[1.5rem] p-6 shadow-sm flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 leading-normal">
                  Modifying settings changes active compliance bounds for spreadsheet parsing algorithms in real-time.
                </span>
                <button
                  onClick={() => showToast('Bursary threshold settings saved successfully.', 'success')}
                  className="px-6 py-2.5 bg-primary hover:bg-emerald-800 text-on-primary rounded-xl text-xs font-black uppercase tracking-widest shadow transition-all"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          )}

          {/* 5. MEMBER RECORDS TAB */}
          {activeTab === 'members' && (
            <motion.div
              key="members"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <BursaryMemberRecordsView
                members={registeredMembers}
                isLoading={isLoadingMembers}
                showToast={showToast}
              />
            </motion.div>
          )}

          {/* 6. MY PROFILE TAB */}
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
            >
              <StaffProfile />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Follow-up Interface: Downloadable Credentials List for Newly Ingested Members */}
      <NewMembersCredentialModal
        isOpen={showNewMembersModal}
        onClose={() => setShowNewMembersModal(false)}
        newMembers={newlyProvisionedMembers}
        activeMonth={targetMonthName}
        showToast={showToast}
      />

      {/* Push to Members Breakdown & Unmatched Visibility Summary Modal */}
      <PushSummaryModal
        isOpen={showPushSummaryModal}
        onClose={() => setShowPushSummaryModal(false)}
        summary={pushSummaryResult}
        showToast={showToast}
      />

      {/* Double-Push Confirmation Safety Gate */}
      <DoublePushConfirmModal
        isOpen={showDoublePushModal}
        month={doublePushTarget?.month || targetMonthName}
        previousBatch={doublePushTarget?.previousBatch || null}
        onClose={() => {
          setShowDoublePushModal(false);
          setDoublePushTarget(null);
        }}
        onConfirm={async () => {
          const target = doublePushTarget;
          setShowDoublePushModal(false);
          setDoublePushTarget(null);
          if (target) {
            await handlePushToMembers(target.forceAutoFix, target.validOnly, target.month);
          }
        }}
      />

      {/* Pre-Push Math Discrepancy Resolution Modal */}
      {showErrorResolutionModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-[2rem] max-w-2xl w-full border border-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-amber-50 to-orange-50/50 border-b border-amber-100 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-900 flex items-center justify-center shrink-0">
                  <AlertOctagon size={22} className="text-amber-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900">Pre-Push Audit Discrepancy Review</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800">
                      {errorCount} Mismatches
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Some rows have declared totals that do not equal the sum of their itemized deductions.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowErrorResolutionModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Flagged Rows List */}
            <div className="p-6 overflow-y-auto space-y-4 max-h-[45vh] bg-slate-50/50">
              <div className="space-y-2">
                {importedRecords
                  .filter((r) => r.status === 'error')
                  .slice(0, 10)
                  .map((row, idx) => {
                    const sum =
                      Number(row.ordinarySavings || 0) +
                      Number(row.specialSavings || 0) +
                      Number(row.investment || 0) +
                      Number(row.commodityPurchase || 0) +
                      Number(row.loanReimbursement || 0) +
                      Number(row.muslimCommunity || 0);
                    const diff = Math.abs(sum - Number(row.total || 0));
                    return (
                      <div
                        key={`${row.id || 'err'}-${idx}`}
                        className="p-3 bg-white rounded-xl border border-rose-100 flex items-center justify-between gap-4 text-xs shadow-2xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-500 text-[10px]">{row.id}</span>
                            <span className="font-bold text-slate-900 truncate">{row.name}</span>
                          </div>
                          <p className="text-[10px] text-rose-700 mt-0.5 truncate">{row.message}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-[11px]">
                            <span className="text-slate-400">Total: </span>
                            <span className="font-bold text-slate-800">₦{Number(row.total).toLocaleString()}</span>
                            <span className="text-slate-400"> | Sum: </span>
                            <span className="font-bold text-emerald-700">₦{sum.toLocaleString()}</span>
                          </div>
                          <span className="text-[10px] text-amber-600 font-semibold">Diff: ₦{diff.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                {errorCount > 10 && (
                  <p className="text-center text-[10px] text-slate-500 font-medium pt-1">
                    ...and {errorCount - 10} additional mismatched records.
                  </p>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="p-6 bg-white border-t border-slate-100 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Auto-Balance & Push */}
                <button
                  id="btn-modal-autobalance-push"
                  onClick={() => handlePushToMembers(true)}
                  className="p-3 bg-primary hover:bg-emerald-800 text-on-primary rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <Wand2 size={16} />
                  <span>Auto-Balance & Push All ({importedRecords.length})</span>
                </button>

                {/* Push Valid Only */}
                <button
                  id="btn-modal-push-valid-only"
                  onClick={() => handlePushToMembers(false, true)}
                  disabled={importedRecords.length - errorCount <= 0}
                  className="p-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck size={16} />
                  <span>Push Valid Only ({importedRecords.length - errorCount})</span>
                </button>
              </div>

              {/* Review In Table */}
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => {
                    setShowErrorResolutionModal(false);
                    setDiagnosticFilter('error');
                    setActiveTab('import');
                    setImportWorkflowStage('review');
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 transition"
                >
                  <span>Filter table to error rows to edit manually</span>
                  <ArrowRight size={12} />
                </button>

                <button
                  onClick={() => setShowErrorResolutionModal(false)}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* In-UI Confirmation Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[120] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <h3 className="text-base font-bold text-slate-900 font-headline">{confirmDialog.title}</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{confirmDialog.message}</p>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  action();
                }}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AdminLayout>
  );
}