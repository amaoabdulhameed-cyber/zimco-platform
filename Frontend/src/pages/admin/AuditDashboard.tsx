
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import AdminLayout, { NavItem } from './AdminLayout';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';
import {
  ShieldCheck,
  FileText,
  Landmark,
  ClipboardCheck,
  Search,
  Calendar,
  Printer,
  X,
  Eye,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Activity,
  Banknote,
  Package,
  ShieldAlert,
  Info,
  RefreshCw,
  UserCircle,
} from 'lucide-react';
import StaffProfile from './StaffProfile';
import { apiClient } from '../../lib/apiClient';

export type AuditSection = 'overview' | 'logs' | 'financial' | 'reports' | 'profile';
export type AuditPortalScope = 'All' | 'Loans' | 'Bursary' | 'Stock' | 'Members' | 'Auth';
export type AuditSeverity = 'verified' | 'info' | 'warning' | 'critical';
export type AuditDatePreset = 'all' | 'today' | '7d' | 'month';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  dateISO: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  portal: Exclude<AuditPortalScope, 'All'>;
  category: 'financial' | 'loan' | 'stock' | 'security' | 'directory';
  action: string;
  targetEntity: string;
  targetId?: string;
  amount?: number;
  summary: string;
  severity: AuditSeverity;
  ipAddress?: string;
  metadata?: Record<string, string | number | boolean>;
}

const PORTAL_FILTER_PILLS: AuditPortalScope[] = [
  'All',
  'Loans',
  'Bursary',
  'Stock',
  'Members',
  'Auth',
];

function getSeverityBadgeStyle(severity: AuditSeverity): string {
  switch (severity) {
    case 'verified':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'warning':
      return 'bg-amber-50 text-[#9c711b] border-amber-200';
    case 'critical':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'info':
    default:
      return 'bg-sky-50 text-sky-800 border-sky-200';
  }
}

function getSeverityIcon(severity: AuditSeverity) {
  switch (severity) {
    case 'verified':
      return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
    case 'warning':
      return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
    case 'critical':
      return <ShieldAlert className="w-3.5 h-3.5 shrink-0" />;
    case 'info':
    default:
      return <Info className="w-3.5 h-3.5 shrink-0" />;
  }
}

function getPortalBadgeStyle(portal: Exclude<AuditPortalScope, 'All'>): string {
  switch (portal) {
    case 'Loans':
      return 'bg-amber-50 text-[#9c711b] border-amber-200';
    case 'Bursary':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Stock':
      return 'bg-violet-50 text-violet-800 border-violet-200';
    case 'Members':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Auth':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function formatNaira(amount?: number): string {
  if (typeof amount !== 'number' || isNaN(amount)) return '—';
  return `₦${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AuditDashboard() {
  const [activeSection, setActiveSection] = useState<AuditSection>('overview');

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAuditLogs = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await apiClient.audit.list(250);
      setAuditLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  // Filters for Logs & Financial Trail
  const [searchQuery, setSearchQuery] = useState('');
  const [portalFilter, setPortalFilter] = useState<AuditPortalScope>('All');
  const [datePreset, setDatePreset] = useState<AuditDatePreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Slide-Over Event Inspection Drawer
  const [inspectedEvent, setInspectedEvent] = useState<AuditLogEntry | null>(null);

  // Printable Audit Report Modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const auditorName = localStorage.getItem('zimco_name') || 'Chief Internal Auditor';
  const auditorId = localStorage.getItem('zimco_id') || 'AUD-2026-001';

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectedEvent) setInspectedEvent(null);
        if (isPrintModalOpen) setIsPrintModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [inspectedEvent, isPrintModalOpen]);



  // KPI & Section Derived Collections
  const financialLogs = useMemo(() => {
    return auditLogs.filter(
      (entry) =>
        entry.category === 'financial' ||
        entry.portal === 'Bursary' ||
        typeof entry.amount === 'number'
    );
  }, [auditLogs]);

  const loanLogs = useMemo(() => {
    return auditLogs.filter(
      (entry) => entry.category === 'loan' || entry.portal === 'Loans'
    );
  }, [auditLogs]);

  const stockLogs = useMemo(() => {
    return auditLogs.filter(
      (entry) => entry.category === 'stock' || entry.portal === 'Stock'
    );
  }, [auditLogs]);

  const securityEvents = useMemo(() => {
    return auditLogs
      .filter(
        (entry) =>
          entry.category === 'security' ||
          entry.portal === 'Auth' ||
          entry.severity === 'critical' ||
          entry.severity === 'warning'
      )
      .slice(0, 8);
  }, [auditLogs]);

  // Apply Search, Portal Pill, and Date Filters
  const filteredEntries = useMemo(() => {
    const baseList =
      activeSection === 'financial' ? financialLogs : auditLogs;

    const q = searchQuery.toLowerCase().trim();
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    const monthPrefix = todayKey.slice(0, 7);

    return baseList.filter((entry) => {
      if (portalFilter !== 'All' && entry.portal !== portalFilter) {
        return false;
      }

      if (q) {
        const haystack = [
          entry.id,
          entry.actorId,
          entry.actorName,
          entry.actorRole,
          entry.action,
          entry.targetEntity,
          entry.targetId || '',
          entry.summary,
          entry.portal,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      const entryDateKey = (entry.dateISO || '').slice(0, 10);

      if (datePreset === 'today' && entryDateKey !== todayKey) {
        return false;
      }
      if (datePreset === '7d' && entryDateKey) {
        const parsed = new Date(entryDateKey);
        if (!isNaN(parsed.getTime()) && parsed < sevenDaysAgo) return false;
      }
      if (datePreset === 'month' && !entryDateKey.startsWith(monthPrefix)) {
        return false;
      }

      if (dateFrom && entryDateKey && entryDateKey < dateFrom) {
        return false;
      }
      if (dateTo && entryDateKey && entryDateKey > dateTo) {
        return false;
      }

      return true;
    });
  }, [
    activeSection,
    auditLogs,
    financialLogs,
    portalFilter,
    searchQuery,
    datePreset,
    dateFrom,
    dateTo,
  ]);

  const clearFilters = () => {
    setSearchQuery('');
    setPortalFilter('All');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
  };

  // Left-side Navigation Items (Exact 4 Portal Tabs for AdminLayout)
  const auditNavItems: NavItem[] = useMemo(
    () => [
      {
        label: 'Audit Overview',
        icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
        active: activeSection === 'overview',
        onClick: () => setActiveSection('overview'),
      },
      {
        label: 'System Audit Logs',
        icon: <FileText className="w-4 h-4 shrink-0" />,
        active: activeSection === 'logs',
        onClick: () => setActiveSection('logs'),
        badge: auditLogs.length > 0 ? auditLogs.length : undefined,
      },
      {
        label: 'Financial & Ledger Trail',
        icon: <Landmark className="w-4 h-4 shrink-0" />,
        active: activeSection === 'financial',
        onClick: () => setActiveSection('financial'),
        badge: financialLogs.length > 0 ? financialLogs.length : undefined,
      },
      {
        label: 'Compliance & Reports',
        icon: <ClipboardCheck className="w-4 h-4 shrink-0" />,
        active: activeSection === 'reports',
        onClick: () => setActiveSection('reports'),
      },
      {
        label: 'My Profile',
        icon: <UserCircle className="w-4 h-4 shrink-0" />,
        active: activeSection === 'profile',
        onClick: () => setActiveSection('profile'),
      },
    ],
    [activeSection, auditLogs.length, financialLogs.length]
  );

  const headerMeta = useMemo(() => {
    switch (activeSection) {
      case 'logs':
        return {
          title: 'System Audit Logs',
          subtitle: 'Chronological record of cooperative portal operations and access events',
        };
      case 'financial':
        return {
          title: 'Financial & Ledger Trail',
          subtitle: 'Bursary postings, payroll batches, loan disbursements, and store settlements',
        };
      case 'reports':
        return {
          title: 'Compliance & Reports',
          subtitle: 'Generate and print official ZIMCO Cooperative audit reports',
        };
      case 'profile':
        return {
          title: 'My Profile',
          subtitle: 'Manage your staff identity, security credentials, and portal permissions',
        };
      case 'overview':
      default:
        return {
          title: 'Audit Overview',
          subtitle: 'Internal audit telemetry, security alerts, and statutory ledger verification',
        };
    }
  }, [activeSection]);

  const printedDateLabel = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const printedDateTimeLabel = new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const renderPrintableAuditSheet = (rows: AuditLogEntry[], scopeLabel: string) => (
    <div
      id="zimco-audit-report-sheet"
      className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 text-slate-900 shadow-xs print:border-none print:shadow-none print:p-0 print:rounded-none"
    >
      {/* Official ZIMCO Cooperative Letterhead */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-emerald-900/20 pb-5">
        <div className="flex items-center gap-4">
          <img
            src={zimcoLogo}
            alt="ZIMCO Cooperative Society Logo"
            referrerPolicy="no-referrer"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
            className="w-16 h-16 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
              ZIMCO Cooperative Society
            </p>
            <h2 className="font-headline font-extrabold text-xl sm:text-2xl text-slate-900 leading-tight">
              Internal Audit &amp; Compliance Report
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Scope: <strong className="text-slate-800">{scopeLabel}</strong>
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs space-y-1 min-w-[230px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Auditor Name:</span>
            <span className="font-bold text-slate-900 text-right">{auditorName}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Auditor ID:</span>
            <span className="font-mono font-bold text-emerald-900">{auditorId}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Total Records:</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">{rows.length}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Date Printed:</span>
            <span className="font-semibold text-slate-800 tabular-nums">{printedDateLabel}</span>
          </div>
        </div>
      </div>

      {/* Essential Audit Columns Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <th className="py-2.5 px-3 font-bold">Timestamp</th>
              <th className="py-2.5 px-3 font-bold">Actor (ID)</th>
              <th className="py-2.5 px-3 font-bold">Portal</th>
              <th className="py-2.5 px-3 font-bold">Action</th>
              <th className="py-2.5 px-3 font-bold">Target / Summary</th>
              <th className="py-2.5 px-3 font-bold text-right">Amount (₦)</th>
              <th className="py-2.5 px-3 font-bold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 px-4 text-center text-xs text-slate-500">
                  No audit events available for the selected filter criteria. Connect{' '}
                  <span className="font-mono font-semibold text-slate-700">GET /api/audit-logs</span>{' '}
                  to populate live cooperative audit trails.
                </td>
              </tr>
            ) : (
              rows.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap tabular-nums">
                    {entry.timestamp}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="font-semibold text-slate-900 block">{entry.actorName}</span>
                    <span className="font-mono text-[10px] text-slate-500">{entry.actorId}</span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                    {entry.portal}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                    {entry.action}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    <span className="font-semibold text-slate-900">{entry.targetEntity}</span>
                    {entry.summary ? ` — ${entry.summary}` : ''}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {formatNaira(entry.amount)}
                  </td>
                  <td className="py-2.5 px-3 uppercase text-[10px] font-bold text-slate-700 whitespace-nowrap">
                    {entry.severity}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Audit Sign-Off Footer */}
      <div className="pt-4 border-t border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Official Audit Record — ZIMCO Cooperative Multipurpose Society
          </span>
          <span className="font-mono">Generated {printedDateTimeLabel}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs text-slate-600">
          <div className="space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Prepared By (Internal Auditor)
            </p>
            <div className="border-b border-slate-400 h-6" />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{auditorName} ({auditorId})</span>
              <span>Date: _______________</span>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Reviewed By (Audit &amp; Compliance Committee)
            </p>
            <div className="border-b border-slate-400 h-6" />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Name &amp; Signature</span>
              <span>Date: _______________</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <AdminLayout
      portalName="Audit"
      title={headerMeta.title}
      subtitle={headerMeta.subtitle}
      customNavItems={auditNavItems}
    >
      {/* Scoped Print Rules: Hides AdminLayout sidebar/header & UI controls, prints clean audit sheet */}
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
          aside,
          header,
          nav,
          .print\\:hidden {
            display: none !important;
          }
          body * {
            visibility: hidden !important;
          }
          ${
            isPrintModalOpen
              ? `
          #zimco-audit-report-backdrop {
            position: static !important;
            background: #ffffff !important;
            padding: 0 !important;
          }
          #zimco-audit-report-modal,
          #zimco-audit-report-modal * {
            visibility: visible !important;
          }
          #zimco-audit-report-modal {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          `
              : `
          #zimco-audit-report-sheet,
          #zimco-audit-report-sheet * {
            visibility: visible !important;
          }
          #zimco-audit-report-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          `
          }
          #zimco-audit-report-sheet table tr {
            break-inside: avoid;
          }
        }
      `}</style>

      <div className="space-y-6 pb-12 print:pb-0">
        {/* ====================================================================
            SECTION 1: AUDIT OVERVIEW
           ==================================================================== */}
        {activeSection === 'overview' && (
          <div className="space-y-6">
            {/* Top Toolbar */}
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/60 font-mono font-semibold text-on-surface">
                  Auditor: {auditorId}
                </span>
                <span className="hidden sm:inline">•</span>
                <span className="hidden sm:inline">Live cooperative oversight</span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={loadAuditLogs}
                  disabled={isRefreshing}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/70 hover:bg-surface-container-low text-xs font-bold text-on-surface transition inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>Sync Logs</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-on-primary text-xs font-bold transition inline-flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Audit Report</span>
                </button>
              </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* KPI 1: Total Events */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-primary/30 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Total Events
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-black text-on-surface font-mono tabular-nums tracking-tight mt-2">
                  {auditLogs.length.toLocaleString()}
                </p>
                <p className="text-xs text-on-surface-variant mt-1.5">
                  Recorded cooperative actions
                </p>
              </div>

              {/* KPI 2: Financial Postings */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-primary/30 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Financial Postings
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/70 flex items-center justify-center shrink-0">
                    <Banknote className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-black text-emerald-800 font-mono tabular-nums tracking-tight mt-2">
                  {financialLogs.length.toLocaleString()}
                </p>
                <p className="text-xs text-on-surface-variant mt-1.5">
                  Bursary &amp; ledger transactions
                </p>
              </div>

              {/* KPI 3: Loan Actions */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-amber-600/30 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Loan Actions
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#b98928] border border-amber-200/70 flex items-center justify-center shrink-0">
                    <Landmark className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-black text-[#b98928] font-mono tabular-nums tracking-tight mt-2">
                  {loanLogs.length.toLocaleString()}
                </p>
                <p className="text-xs text-on-surface-variant mt-1.5">
                  Approvals, rejections &amp; payouts
                </p>
              </div>

              {/* KPI 4: Stock Adjustments */}
              <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs hover:border-primary/30 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    Stock Adjustments
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-800 border border-violet-200/70 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-black text-violet-900 font-mono tabular-nums tracking-tight mt-2">
                  {stockLogs.length.toLocaleString()}
                </p>
                <p className="text-xs text-on-surface-variant mt-1.5">
                  Inventory arrivals &amp; POS sales
                </p>
              </div>
            </div>

            {/* Recent Security & Compliance Events List */}
            <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-6 py-4 border-b border-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
                    Recent Security &amp; Integrity Events
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Authentication activity, role changes, and flagged overrides across ZIMCO portals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('logs')}
                  className="text-xs font-bold text-primary hover:underline self-start sm:self-center cursor-pointer"
                >
                  Open full audit log &rarr;
                </button>
              </div>

              {securityEvents.length === 0 ? (
                <div className="p-12 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-primary-container/60 text-primary border border-primary/15 flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-on-surface">
                    No security or audit events loaded yet
                  </p>
                  <p className="text-xs text-on-surface-variant max-w-md mx-auto leading-relaxed">
                    Security alerts, staff sign-ins, password resets, and high-value approval events will stream here once connected to the PostgreSQL audit endpoint.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/30">
                  {securityEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => setInspectedEvent(ev)}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container-low/60 transition cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${getSeverityBadgeStyle(
                              ev.severity
                            )}`}
                          >
                            {getSeverityIcon(ev.severity)}
                            <span className="capitalize">{ev.severity}</span>
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${getPortalBadgeStyle(
                              ev.portal
                            )}`}
                          >
                            {ev.portal}
                          </span>
                          <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                            {ev.timestamp}
                          </span>
                        </div>
                        <p className="font-bold text-sm text-on-surface">
                          {ev.action} — {ev.targetEntity}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">{ev.summary}</p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <span className="text-xs font-semibold text-on-surface block">
                            {ev.actorName}
                          </span>
                          <span className="text-[11px] font-mono text-on-surface-variant">
                            {ev.actorId}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedEvent(ev);
                          }}
                          className="p-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-primary transition cursor-pointer"
                          aria-label={`Inspect event ${ev.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================
            SECTION 2 & 3: SYSTEM AUDIT LOGS & FINANCIAL / LEDGER TRAIL
           ==================================================================== */}
        {(activeSection === 'logs' || activeSection === 'financial') && (
          <div className="space-y-5">
            {/* Search, Portal Pills & Date Filters Bar */}
            <div className="print:hidden bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Search Input */}
                <div className="relative flex-1 max-w-xl">
                  <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by actor, staff ID, action, target, or summary..."
                    className="w-full min-h-[42px] pl-10 pr-4 py-2 bg-surface-container-low border border-outline-variant/60 rounded-xl text-xs sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 outline-none focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
                  />
                </div>

                {/* Action Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(true)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-on-primary text-xs font-bold transition inline-flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Audit Report</span>
                  </button>
                </div>
              </div>

              {/* Portal Filter Pills & Date Filters */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-2 border-t border-outline-variant/40">
                {/* Portal Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {PORTAL_FILTER_PILLS.map((pill) => {
                    const isActive = portalFilter === pill;
                    return (
                      <button
                        key={pill}
                        type="button"
                        onClick={() => setPortalFilter(pill)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          isActive
                            ? 'bg-primary text-on-primary shadow-2xs'
                            : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/50'
                        }`}
                      >
                        {pill}
                      </button>
                    );
                  })}
                </div>

                {/* Date Preset & Custom Range */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-surface-container-low border border-outline-variant/60 rounded-xl px-2.5 py-1.5">
                    <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                    <select
                      value={datePreset}
                      onChange={(e) => setDatePreset(e.target.value as AuditDatePreset)}
                      aria-label="Date preset filter"
                      className="bg-transparent text-xs font-bold text-on-surface outline-none cursor-pointer"
                    >
                      <option value="all">All Dates</option>
                      <option value="today">Today</option>
                      <option value="7d">Last 7 Days</option>
                      <option value="month">This Month</option>
                    </select>
                  </div>

                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    aria-label="Filter from date"
                    className="min-h-[34px] px-2.5 py-1 bg-surface-container-low border border-outline-variant/60 rounded-xl text-xs text-on-surface outline-none focus:border-primary"
                  />
                  <span className="text-xs text-on-surface-variant">to</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    aria-label="Filter to date"
                    className="min-h-[34px] px-2.5 py-1 bg-surface-container-low border border-outline-variant/60 rounded-xl text-xs text-on-surface outline-none focus:border-primary"
                  />

                  {(searchQuery || portalFilter !== 'All' || datePreset !== 'all' || dateFrom || dateTo) && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Audit Log Table */}
            <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-6 py-3.5 border-b border-outline-variant/40 flex items-center justify-between bg-surface-container-low/60">
                <span className="text-xs font-bold text-on-surface">
                  {activeSection === 'financial'
                    ? 'Financial & Ledger Audit Entries'
                    : 'System-Wide Audit Entries'}
                </span>
                <span className="text-xs font-mono font-semibold text-on-surface-variant tabular-nums">
                  {filteredEntries.length} record{filteredEntries.length === 1 ? '' : 's'}
                </span>
              </div>

              {filteredEntries.length === 0 ? (
                <div className="p-12 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-surface-container-low border border-outline-variant/60 flex items-center justify-center mx-auto text-on-surface-variant">
                    <FileText className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-on-surface">
                    {auditLogs.length === 0
                      ? 'No audit log entries recorded yet'
                      : 'No audit entries match your current filters'}
                  </p>
                  <p className="text-xs text-on-surface-variant max-w-md mx-auto leading-relaxed">
                    {auditLogs.length === 0
                      ? 'This view is ready for PostgreSQL audit stream integration via GET /api/audit-logs.'
                      : 'Try clearing your search query, portal filter pill, or date range to inspect all recorded events.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[820px] border-collapse">
                    <thead className="bg-surface-container-low border-b border-outline-variant/50 text-[10px] uppercase tracking-wider text-on-surface-variant">
                      <tr>
                        <th className="py-3 px-4 font-bold">Timestamp</th>
                        <th className="py-3 px-4 font-bold">Actor</th>
                        <th className="py-3 px-4 font-bold">Portal</th>
                        <th className="py-3 px-4 font-bold">Action &amp; Target</th>
                        {activeSection === 'financial' && (
                          <th className="py-3 px-4 font-bold text-right">Amount (₦)</th>
                        )}
                        <th className="py-3 px-4 font-bold">Status</th>
                        <th className="py-3 px-4 font-bold text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/30">
                      {filteredEntries.map((entry) => (
                        <tr
                          key={entry.id}
                          onClick={() => setInspectedEvent(entry)}
                          className="hover:bg-surface-container-low/60 transition cursor-pointer"
                        >
                          <td className="py-3.5 px-4 font-mono text-[11px] text-on-surface-variant whitespace-nowrap tabular-nums">
                            {entry.timestamp}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-bold text-on-surface">{entry.actorName}</p>
                            <p className="font-mono text-[11px] text-on-surface-variant">
                              {entry.actorId} • {entry.actorRole}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${getPortalBadgeStyle(
                                entry.portal
                              )}`}
                            >
                              {entry.portal}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 max-w-md">
                            <p className="font-bold text-on-surface">{entry.action}</p>
                            <p className="text-[11px] text-on-surface-variant truncate">
                              {entry.targetEntity} — {entry.summary}
                            </p>
                          </td>
                          {activeSection === 'financial' && (
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-on-surface whitespace-nowrap tabular-nums">
                              {formatNaira(entry.amount)}
                            </td>
                          )}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${getSeverityBadgeStyle(
                                entry.severity
                              )}`}
                            >
                              {getSeverityIcon(entry.severity)}
                              <span className="capitalize">{entry.severity}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectedEvent(entry);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-low hover:bg-primary/10 text-on-surface hover:text-primary text-[11px] font-bold transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Inspect</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================
            SECTION 4: COMPLIANCE & REPORTS (LIVE PRINTABLE REPORT SHEET)
           ==================================================================== */}
        {activeSection === 'reports' && (
          <div className="space-y-5">
            {/* Report Controls Bar (hidden on print) */}
            <div className="print:hidden bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1">
                <h2 className="font-headline font-bold text-base sm:text-lg text-on-surface">
                  Printable Compliance &amp; Audit Report
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Filter by cooperative portal or date window and print an official ZIMCO audit sheet.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={portalFilter}
                  onChange={(e) => setPortalFilter(e.target.value as AuditPortalScope)}
                  aria-label="Report portal scope"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/60 text-xs font-bold text-on-surface outline-none cursor-pointer"
                >
                  {PORTAL_FILTER_PILLS.map((pill) => (
                    <option key={pill} value={pill}>
                      {pill === 'All' ? 'All Portals' : `${pill} Portal`}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-on-primary text-xs font-bold transition inline-flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Audit Report</span>
                </button>
              </div>
            </div>

            {renderPrintableAuditSheet(
              filteredEntries,
              portalFilter === 'All' ? 'All Cooperative Portals' : `${portalFilter} Portal`
            )}
          </div>
        )}

        {/* ====================================================================
            SECTION 5: MY PROFILE
           ==================================================================== */}
        {activeSection === 'profile' && <StaffProfile />}

        {/* ====================================================================
            SLIDE-OVER INSPECT EVENT DRAWER
           ==================================================================== */}
        {inspectedEvent && (
          <div
            className="print:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-label="Inspect audit event"
            onClick={() => setInspectedEvent(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-y-auto animate-in slide-in-from-right duration-200"
            >
              <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between shrink-0">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-800 block">
                    Audit Event Inspection
                  </span>
                  <h2 className="font-headline font-bold text-lg text-slate-900 mt-0.5">
                    {inspectedEvent.action}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedEvent(null)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  aria-label="Close inspection drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 p-6 space-y-5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border ${getSeverityBadgeStyle(
                      inspectedEvent.severity
                    )}`}
                  >
                    {getSeverityIcon(inspectedEvent.severity)}
                    <span className="capitalize">{inspectedEvent.severity}</span>
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-lg font-bold border ${getPortalBadgeStyle(
                      inspectedEvent.portal
                    )}`}
                  >
                    {inspectedEvent.portal} Portal
                  </span>
                  <span className="font-mono text-slate-500 ml-auto">{inspectedEvent.id}</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Event Summary
                  </span>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                    {inspectedEvent.summary}
                  </p>
                </div>

                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Timestamp</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {inspectedEvent.timestamp}
                    </span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Actor</span>
                    <span className="font-bold text-slate-900 text-right">
                      {inspectedEvent.actorName}{' '}
                      <span className="font-mono font-normal text-slate-500">
                        ({inspectedEvent.actorId})
                      </span>
                    </span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Role</span>
                    <span className="font-semibold text-slate-800">{inspectedEvent.actorRole}</span>
                  </div>
                  <div className="p-3.5 flex justify-between gap-4">
                    <span className="text-slate-500">Target Entity</span>
                    <span className="font-semibold text-slate-900 text-right">
                      {inspectedEvent.targetEntity}
                      {inspectedEvent.targetId ? ` (${inspectedEvent.targetId})` : ''}
                    </span>
                  </div>
                  {typeof inspectedEvent.amount === 'number' && (
                    <div className="p-3.5 flex justify-between gap-4">
                      <span className="text-slate-500">Amount</span>
                      <span className="font-mono font-bold text-emerald-900 tabular-nums">
                        {formatNaira(inspectedEvent.amount)}
                      </span>
                    </div>
                  )}
                  {inspectedEvent.ipAddress && (
                    <div className="p-3.5 flex justify-between gap-4">
                      <span className="text-slate-500">Source IP</span>
                      <span className="font-mono text-slate-700">{inspectedEvent.ipAddress}</span>
                    </div>
                  )}
                </div>

                {inspectedEvent.metadata && Object.keys(inspectedEvent.metadata).length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Captured Event Metadata
                    </h3>
                    <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {Object.entries(inspectedEvent.metadata).map(([k, v]) => (
                        <div key={k} className="p-3 flex justify-between gap-4">
                          <span className="font-mono text-slate-500">{k}</span>
                          <span className="font-mono font-semibold text-slate-900 text-right">
                            {String(v)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectedEvent(null)}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                >
                  Close Drawer
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PRINTABLE AUDIT REPORT MODAL (QUICK ACCESS FROM ANY SECTION)
           ==================================================================== */}
        {isPrintModalOpen && (
          <div
            id="zimco-audit-report-backdrop"
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            onClick={() => setIsPrintModalOpen(false)}
          >
            <div
              id="zimco-audit-report-modal"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-2xl"
            >
              <div className="print:hidden sticky top-0 z-10 px-5 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
                  <Printer className="w-4 h-4 text-emerald-700" />
                  <span>ZIMCO Printable Audit Report</span>
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print / Save PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                    aria-label="Close audit report preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8 print:p-0">
                {renderPrintableAuditSheet(
                  activeSection === 'logs' || activeSection === 'financial' || activeSection === 'reports'
                    ? filteredEntries
                    : auditLogs,
                  portalFilter === 'All'
                    ? activeSection === 'financial'
                      ? 'Financial & Ledger Trail'
                      : 'All Cooperative Portals'
                    : `${portalFilter} Portal`
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
