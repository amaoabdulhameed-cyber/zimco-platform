import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  clearAuthSession,
  getCurrentSession,
} from '../lib/frontendStore';
import { apiClient } from '../lib/apiClient';
import { generateMemberTransactionsPDF } from '../lib/pdfGenerator';
import {
  getMemberNotifications,
  getNotificationPreferences,
  NotificationItem,
  NotificationPreferences,
  triggerWithdrawalNotification,
} from '../lib/notificationService';

// Extracted M3 Member Subcomponents
import { MemberTopNavbar } from '../components/member/MemberTopNavbar';
import { MemberSidebar, MemberViewType } from '../components/member/MemberSidebar';
import { MemberOverviewTab } from '../components/member/MemberOverviewTab';
import { MemberAccountDetailView } from '../components/member/MemberAccountDetailView';
import { MemberLoansTab } from '../components/member/MemberLoansTab';
import { MemberWithdrawalTab } from '../components/member/MemberWithdrawalTab';
import { MemberSecurityTab } from '../components/member/MemberSecurityTab';
import { MonthlyRecordsDedicatedView } from '../components/member/MonthlyRecordsDedicatedView';
import { MemberYearlyRecordView } from '../components/member/MemberYearlyRecordView';
import { MemberCommodityStoreView, CommodityCartItem } from '../components/member/MemberCommodityStoreView';
import { MemberStatementSecurityView } from '../components/member/MemberStatementSecurityView';

// Existing Platform Integration Components
import WealthPlanningTool from '../components/WealthPlanningTool';
import KYCOnboarding from '../components/KYCOnboarding';
import SessionTimeoutListener from '../components/SessionTimeoutListener';
import MemberHelpdesk from '../components/MemberHelpdesk';
import OnlineTopUpModal from '../components/OnlineTopUpModal';
import NotificationsModal from '../components/NotificationsModal';
import MemberProfile from '../components/MemberProfile';
import CIASecurityPrompt from '../components/CIASecurityPrompt';

export default function MemberDashboard() {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<MemberViewType>('dashboard');
  const [isSavingsOpen, setIsSavingsOpen] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    return localStorage.getItem('zimco_member_sidebar_collapsed') === 'true';
  });

  // Display text size scaling (Normal, Large, Extra large)
  const [textSize, setTextSize] = useState<'normal' | 'large' | 'xl'>(() => {
    const saved = localStorage.getItem('zimco_text_size');
    return saved === 'large' || saved === 'xl' ? saved : 'normal';
  });

  useEffect(() => {
    if (textSize === 'normal') {
      document.documentElement.removeAttribute('data-text-size');
    } else {
      document.documentElement.setAttribute('data-text-size', textSize);
    }
  }, [textSize]);

  // Financial Balance Privacy State
  const [isBalancesHidden, setIsBalancesHidden] = useState(() => {
    return localStorage.getItem('zimco_hide_balances') === 'true';
  });

  const toggleHideBalances = () => {
    setIsBalancesHidden((prev) => {
      const next = !prev;
      localStorage.setItem('zimco_hide_balances', next ? 'true' : 'false');
      return next;
    });
  };

  // Online Top-up & Notification States
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [topUpDefaultAccount, setTopUpDefaultAccount] = useState('ordinarySavings');
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(() => {
    const memberId = localStorage.getItem('zimco_id') || '';
    return getNotificationPreferences(memberId);
  });

  // CIA Triad 4-Checkpoint Security Prompt State
  const [showCIASecurityModal, setShowCIASecurityModal] = useState<boolean>(() => {
    const memberId = localStorage.getItem('zimco_id') || '';
    const isDefaultPass = localStorage.getItem('zimco_logged_in_with_default_password') === 'true';
    const isFirstLoginPrompt = localStorage.getItem('zimco_first_login_prompt_profile') === 'true';
    const dismissed = memberId
      ? localStorage.getItem(`zimco_cia_security_acknowledged_${memberId}`) === 'true'
      : true;
    return isDefaultPass || isFirstLoginPrompt || !dismissed;
  });

  useEffect(() => {
    localStorage.setItem('zimco_member_sidebar_collapsed', isSidebarCollapsed ? 'true' : 'false');
  }, [isSidebarCollapsed]);

  // Global Keyboard Shortcut: Cmd/Ctrl + B to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      } else if (e.key === 'Escape' && isSidebarOpen) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  // Helper for clean, respectful greeting names
  const formatGreetingName = (fullName?: string) => {
    let rawName = fullName;
    if (!rawName) {
      const savedName = localStorage.getItem('zimco_name');
      if (savedName && savedName !== 'Cooperative Member') {
        rawName = savedName;
      } else {
        const savedId = localStorage.getItem('zimco_id');
        return savedId || 'Member';
      }
    }

    let clean = rawName.trim();
    if (clean.includes(',')) {
      const commaParts = clean
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (commaParts.length >= 2 && commaParts[1].length > 0) {
        clean = commaParts[1];
      } else if (commaParts.length > 0) {
        clean = commaParts[0];
      }
    }

    const TITLES = new Set([
      'MR',
      'MR.',
      'MRS',
      'MRS.',
      'MS',
      'MS.',
      'MISS',
      'DR',
      'DR.',
      'PROF',
      'PROF.',
      'ENGR',
      'ENGR.',
      'ALHAJI',
      'ALHAJA',
      'HAJIA',
      'CHIEF',
      'PASTOR',
      'IMAM',
      'REV',
      'REV.',
    ]);
    const tokens = clean.split(/\s+/).filter(Boolean);
    const filteredTokens = tokens.filter((t) => !TITLES.has(t.toUpperCase().replace(/\./g, '')));

    let chosen = filteredTokens[0] || tokens[0] || 'Member';
    chosen = chosen.charAt(0).toUpperCase() + chosen.slice(1).toLowerCase();
    return chosen;
  };

  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loans, setLoans] = useState<any[]>([]);
  const [cart, setCart] = useState<CommodityCartItem[]>([]);
  const [openCertificateOnStatement, setOpenCertificateOnStatement] = useState<boolean>(false);

  // Cooperative Member Data State with cached fallback
  const [memberData, setMemberData] = useState<any>(() => {
    const currentMemberId = localStorage.getItem('zimco_id') || '';
    const currentMemberName = localStorage.getItem('zimco_name') || '';

    try {
      const cached = localStorage.getItem('zimco_cached_member_data');
      if (cached) {
        const parsed = JSON.parse(cached);
        const parsedId = (parsed.id || parsed.docId || parsed.memberId || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const currentClean = currentMemberId.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const parsedName = (parsed.fullName || parsed.name || '').toLowerCase();

        if (
          (currentClean &&
            (parsedId === currentClean || parsedId.includes(currentClean) || currentClean.includes(parsedId))) ||
          (currentMemberName &&
            parsedName &&
            (parsedName === currentMemberName.toLowerCase() || parsedName.includes(currentMemberName.toLowerCase())))
        ) {
          const inv = Number(parsed.investment ?? parsed.investmentAmount ?? 0);
          const cp = Number(parsed.commodityPurchase ?? parsed.commoditySavings ?? 0);
          const mc = Number(parsed.muslimCommunity ?? parsed.muslimCommunitySavings ?? parsed.muslimSavings ?? 0);
          return {
            ...parsed,
            ordinarySavings: Number(parsed.ordinarySavings || 0),
            specialSavings: Number(parsed.specialSavings || 0),
            investment: inv,
            investmentAmount: inv,
            commodityPurchase: cp,
            commoditySavings: cp,
            muslimCommunity: mc,
            muslimCommunitySavings: mc,
            muslimSavings: mc,
          };
        }
      }
    } catch (e) {
      console.warn('Error reading cached member data', e);
    }

    if (currentMemberId || currentMemberName) {
      return {
        id: currentMemberId || '',
        fullName:
          currentMemberName && currentMemberName !== 'Cooperative Member' ? currentMemberName : 'Cooperative Member',
        ordinarySavings: 0,
        specialSavings: 0,
        investment: 0,
        investmentAmount: 0,
        commodityPurchase: 0,
        commoditySavings: 0,
        muslimCommunity: 0,
        muslimCommunitySavings: 0,
        muslimSavings: 0,
        outstandingLoans: 0,
        role: 'member',
        status: 'active',
      };
    }

    return null;
  });

  const [transactions, setTransactions] = useState<any[]>([]);
  const loadProfileRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let isMounted = true;

    const loadProfileAndTransactions = async () => {
      const session = getCurrentSession();
      const localId = localStorage.getItem('zimco_id') || session.id || '';
      const localDocId = localStorage.getItem('zimco_doc_id') || session.docId || localId;
      const localEmail = localStorage.getItem('zimco_email') || session.email || '';
      const localName = localStorage.getItem('zimco_name') || session.name || '';

      if (localStorage.getItem('zimco_must_change_password') === 'true') {
        if (isMounted) {
          setIsLoadingProfile(false);
          navigate('/set-new-password');
        }
        return;
      }

      if (!localId && !localDocId && !localEmail) {
        if (isMounted) {
          setIsLoadingProfile(false);
          navigate('/login');
        }
        return;
      }

      if (isMounted) {
        setIsLoadingProfile(true);
        setProfileError(null);
      }

      try {
        const me = await apiClient.auth.me();
        if (!me) {
          throw new Error('Unable to fetch authenticated member profile.');
        }

        const actualDocId = me.id || localDocId || localId || '';
        const ordSavings = Number(me.ordinarySavings ?? me.savings?.ordinary_savings ?? 0);
        const spSavings = Number(me.specialSavings ?? me.savings?.special_savings ?? 0);
        const inv = Number(me.investmentAmount ?? me.investment ?? me.savings?.investment_pool ?? 0);
        const cp = Number(me.commoditySavings ?? me.commodityPurchase ?? me.savings?.commodity_purchase_balance ?? 0);
        const mc = Number(
          me.muslimCommunitySavings ?? me.muslimCommunity ?? me.savings?.muslim_community_balance ?? 0
        );
        const loansVal = Number(me.outstandingLoans ?? me.savings?.outstanding_loans ?? 0);

        let mappedMonthlyRecords: any[] = [];
        let mappedTransactions: any[] = [];

        try {
          const deductionRows = await apiClient.deductions.list();
          if (Array.isArray(deductionRows) && deductionRows.length > 0) {
            mappedMonthlyRecords = deductionRows.map((d: any) => ({
              id: String(d.id),
              month: d.cycle_period,
              cyclePeriod: d.cycle_period,
              ordinarySavings: Number(d.ordinary_savings_allocated || 0),
              specialSavings: Number(d.special_savings_allocated || 0),
              investment: Number(d.investment_allocated || 0),
              commodityPurchase: Number(d.commodity_purchase_deduction || 0),
              muslimCommunity: Number(d.muslim_community_allocated || 0),
              loanRepayment: Number(d.loan_repayment_deduction || 0),
              total: Number(d.calculated_total || 0),
              status: d.is_posted ? 'Posted' : d.reconciliation_status || 'Staged',
              createdAt: d.created_at,
            }));

            mappedTransactions = deductionRows.map((d: any) => ({
              id: `ded_${d.id}`,
              date: d.created_at
                ? new Date(d.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: '2-digit',
                    year: 'numeric',
                  })
                : d.cycle_period,
              description: `Payroll Deduction (${d.cycle_period})`,
              amount: `₦${Number(d.calculated_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
              account: 'Payroll Allocation',
              type: 'credit',
              category: 'savings',
              createdAt: d.created_at || new Date().toISOString(),
            }));
          }
        } catch (dedErr) {
          console.warn('Deductions fetch notice:', dedErr);
        }

        // Load member loans via apiClient
        try {
          const allLoans = await apiClient.loans.list();
          const cleanMemId = (actualDocId || localId || '').toUpperCase();
          const cleanEmail = (me.email || localEmail || '').toLowerCase();
          const memberLoans = (Array.isArray(allLoans) ? allLoans : []).filter(
            (l: any) =>
              (cleanMemId && (l.memberId || l.member_id || '').toUpperCase() === cleanMemId) ||
              (actualDocId && (l.uid === actualDocId || l.member_id === actualDocId)) ||
              (cleanEmail && (l.memberEmail || '').toLowerCase() === cleanEmail)
          );
          if (isMounted) {
            setLoans(memberLoans);
          }
        } catch (loanErr) {
          console.warn('Member loans load notice:', loanErr);
        }

        if (isMounted) {
          const loadedData = {
            ...me,
            docId: actualDocId,
            id: actualDocId,
            fullName: me.fullName || me.full_name || localName || 'Cooperative Member',
            email: me.email || localEmail || '',
            department: me.department || 'Member Services',
            phone: me.phone || '',
            altPhone: me.alt_phone || me.altPhone || '',
            address: me.address || '',
            nextOfKinName: me.next_of_kin_name || me.nextOfKinName || '',
            nextOfKinRelationship: me.next_of_kin_relationship || me.nextOfKinRelationship || 'Spouse',
            nextOfKinPhone: me.next_of_kin_phone || me.nextOfKinPhone || '',
            nextOfKinEmail: me.next_of_kin_email || me.nextOfKinEmail || '',
            nextOfKinAddress: me.next_of_kin_address || me.nextOfKinAddress || '',
            notificationPreferences:
              me.notificationPreferences ||
              (typeof me.notification_preferences === 'string'
                ? JSON.parse(me.notification_preferences)
                : { deductionAlerts: true, loanDecisions: true, orderUpdates: true, announcements: true }),
            role: me.role || 'Member',
            ordinarySavings: ordSavings,
            specialSavings: spSavings,
            investment: inv,
            investmentAmount: inv,
            commodityPurchase: cp,
            commoditySavings: cp,
            muslimCommunity: mc,
            muslimCommunitySavings: mc,
            muslimSavings: mc,
            outstandingLoans: loansVal,
            monthlySavingsRecords: mappedMonthlyRecords,
            kycStatus: 'verified',
          };

          setMemberData(loadedData);
          if (mappedTransactions.length > 0) {
            setTransactions(mappedTransactions);
          }

          try {
            localStorage.setItem('zimco_cached_member_data', JSON.stringify(loadedData));
            if (loadedData.docId) localStorage.setItem('zimco_doc_id', loadedData.docId);
            if (loadedData.id) localStorage.setItem('zimco_id', loadedData.id);
            if (loadedData.fullName) localStorage.setItem('zimco_name', loadedData.fullName);
            if (loadedData.email) localStorage.setItem('zimco_email', loadedData.email);
          } catch (cErr) {
            console.warn('Cache write notice:', cErr);
          }
        }
      } catch (err: any) {
        console.warn('Member profile load notice:', err);
        if (isMounted) {
          setProfileError(err?.message || 'Unable to synchronize your cooperative profile.');
        }
      } finally {
        if (isMounted) {
          setIsLoadingProfile(false);
        }
      }
    };

    loadProfileRef.current = loadProfileAndTransactions;
    loadProfileAndTransactions();

    const handleStoreUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail === 'members' || detail === 'transactions' || detail === 'loans' || detail === 'all') {
        loadProfileAndTransactions();
      }
    };
    window.addEventListener('zimco:store-updated', handleStoreUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('zimco:store-updated', handleStoreUpdate);
    };
  }, [navigate]);

  // Automated Notifications Synchronization
  useEffect(() => {
    const memberId = memberData?.id || localStorage.getItem('zimco_id');
    if (!memberId) return;
    const loadNotifs = async () => {
      try {
        const notifList = await getMemberNotifications(memberId);
        setNotifications(notifList);
      } catch (err) {
        console.warn('Error loading notifications:', err);
      }
    };
    loadNotifs();
  }, [memberData?.id]);

  // KYC State
  const [kycStatus, setKycStatus] = useState<'draft' | 'submitted' | 'failed' | 'verified'>('draft');

  useEffect(() => {
    const savedStatus = localStorage.getItem('zimco_kyc_status') || 'draft';
    setKycStatus(savedStatus as any);
  }, [activeView]);

  // Security States
  const [transactionPin, setTransactionPin] = useState('1234');
  const [pinCurrentInput, setPinCurrentInput] = useState('');
  const [pinNewInput, setPinNewInput] = useState('');
  const [pinConfirmInput, setPinConfirmInput] = useState('');
  const [pinMessage, setPinMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Session timeout state & handler
  const [sessionTimeoutDuration, setSessionTimeoutDuration] = useState<number>(() => {
    const saved = localStorage.getItem('zimco_session_timeout_duration');
    return saved ? parseInt(saved, 10) : 180;
  });

  const handleSessionTimeoutChange = (duration: number) => {
    setSessionTimeoutDuration(duration);
    localStorage.setItem('zimco_session_timeout_duration', duration.toString());
  };

  // Profile Avatar Menu State & Ref
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const getUserInitials = (name?: string) => {
    if (!name || !name.trim()) return 'MB';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // PDF Statement State & Generator
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  // Activity Table Filtering States
  const [activityTypeFilter, setActivityTypeFilter] = useState<
    'all' | 'savings' | 'loans' | 'fees' | 'commodities' | 'withdrawals'
  >('all');
  const [activityDatePreset, setActivityDatePreset] = useState<
    'all' | 'this_month' | 'last_30_days' | 'last_3_months' | 'this_year' | 'custom'
  >('all');
  const [activitySearchQuery, setActivitySearchQuery] = useState<string>('');

  // Monthly Savings Passbook: Month after month in ascending chronological order
  const [savingsSortAscending, setSavingsSortAscending] = useState<boolean>(true);
  const [expandedMonthKey, setExpandedMonthKey] = useState<string | null>(null);

  const monthlySavingsRecords = React.useMemo(() => {
    let records: Array<{
      id: string;
      month: string;
      cycle: string;
      date: string;
      ordinarySavings: number;
      specialSavings: number;
      investment: number;
      commodityPurchase: number;
      muslimCommunity: number;
      loanReimbursement: number;
      total: number;
      status: string;
    }> = [];

    if (Array.isArray(memberData?.monthlySavingsRecords) && memberData.monthlySavingsRecords.length > 0) {
      records = memberData.monthlySavingsRecords.map((m: any, idx: number) => {
        const os = Number(m.ordinarySavings) || 0;
        const ss = Number(m.specialSavings) || 0;
        const inv = Number(m.investment ?? m.investmentAmount) || 0;
        const cp = Number(m.commodityPurchase ?? m.commoditySavings) || 0;
        const mc = Number(m.muslimCommunity ?? m.muslimCommunitySavings ?? m.muslimSavings) || 0;
        const lr = Number(m.loanReimbursement ?? m.loanRepayment) || 0;
        const tot = Number(m.total) || os + ss + inv + cp + mc;

        return {
          id: `ms-${idx}-${m.month}`,
          month: m.month || `Month ${idx + 1}`,
          cycle: m.cycle || m.month || `Month ${idx + 1}`,
          date: m.date || 'Standard Payroll Deduction',
          ordinarySavings: os,
          specialSavings: ss,
          investment: inv,
          commodityPurchase: cp,
          muslimCommunity: mc,
          loanReimbursement: lr,
          total: tot,
          status: m.status || 'Verified',
        };
      });
    } else if (
      Number(memberData?.ordinarySavings || 0) > 0 ||
      Number(memberData?.specialSavings || 0) > 0 ||
      Number(memberData?.investment || memberData?.investmentAmount || 0) > 0 ||
      Number(memberData?.commodityPurchase || memberData?.commoditySavings || 0) > 0 ||
      Number(memberData?.muslimCommunity || memberData?.muslimCommunitySavings || 0) > 0
    ) {
      const os = Number(memberData?.ordinarySavings || 0);
      const ss = Number(memberData?.specialSavings || 0);
      const inv = Number(memberData?.investment ?? memberData?.investmentAmount ?? 0);
      const cp = Number(memberData?.commodityPurchase ?? memberData?.commoditySavings ?? 0);
      const mc = Number(memberData?.muslimCommunity ?? memberData?.muslimCommunitySavings ?? 0);
      const currentCycleLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      records.push({
        id: 'ms-active-ledger',
        month: currentCycleLabel,
        cycle: currentCycleLabel,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
        ordinarySavings: os,
        specialSavings: ss,
        investment: inv,
        commodityPurchase: cp,
        muslimCommunity: mc,
        loanReimbursement: 0,
        total: os + ss + inv + cp + mc,
        status: 'Verified',
      });
    } else if (memberData?.lastDeductionBreakdown) {
      const b = memberData.lastDeductionBreakdown;
      const os = Number(b.ordinarySavings) || Number(memberData.ordinarySavings) || 0;
      const ss = Number(b.specialSavings) || Number(memberData.specialSavings) || 0;
      const inv =
        Number(b.investment ?? b.investmentAmount ?? memberData.investment ?? memberData.investmentAmount) || 0;
      const cp =
        Number(
          b.commodityPurchase ?? b.commoditySavings ?? memberData.commodityPurchase ?? memberData.commoditySavings
        ) || 0;
      const mc =
        Number(
          b.muslimCommunity ??
            b.muslimCommunitySavings ??
            b.muslimSavings ??
            memberData.muslimCommunity ??
            memberData.muslimCommunitySavings ??
            memberData.muslimSavings
        ) || 0;
      const lr = Number(b.loanReimbursement) || 0;
      const tot = Number(b.total) || os + ss + inv + cp + mc;

      records.push({
        id: 'ms-last-breakdown',
        month: b.cycle || 'Current Cycle',
        cycle: b.cycle || 'Current Cycle',
        date: memberData.lastDeductionDate
          ? new Date(memberData.lastDeductionDate).toLocaleDateString()
          : 'Current Active Cycle',
        ordinarySavings: os,
        specialSavings: ss,
        investment: inv,
        commodityPurchase: cp,
        muslimCommunity: mc,
        loanReimbursement: lr,
        total: tot,
        status: 'Verified',
      });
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

    records.sort((a, b) => {
      const getScore = (item: any) => {
        const lower = String(item.month || item.cycle || '').toLowerCase();
        const yrMatch = lower.match(/20\d\d/);
        const yr = yrMatch ? parseInt(yrMatch[0], 10) : 2026;
        let mScore = 99;
        for (const [mName, mNum] of Object.entries(MONTH_ORDER)) {
          if (lower.includes(mName)) {
            mScore = mNum;
            break;
          }
        }
        return yr * 100 + mScore;
      };
      const diff = getScore(a) - getScore(b);
      return savingsSortAscending ? diff : -diff;
    });

    return records;
  }, [memberData, savingsSortAscending]);

  const filteredDashboardTransactions = transactions.filter((tx) => {
    if (activityTypeFilter !== 'all') {
      const desc = (tx.description || '').toLowerCase();
      const cat = (tx.category || '').toLowerCase();
      if (
        activityTypeFilter === 'savings' &&
        !cat.includes('saving') &&
        !desc.includes('saving') &&
        !desc.includes('allocation')
      )
        return false;
      if (activityTypeFilter === 'loans' && !cat.includes('loan') && !desc.includes('loan')) return false;
      if (activityTypeFilter === 'withdrawals' && tx.type !== 'debit') return false;
    }

    if (activitySearchQuery.trim()) {
      const q = activitySearchQuery.toLowerCase();
      const matchDesc = (tx.description || '').toLowerCase().includes(q);
      const matchAcc = (tx.account || '').toLowerCase().includes(q);
      const matchAmt = (tx.amount || '').toLowerCase().includes(q);
      if (!matchDesc && !matchAcc && !matchAmt) return false;
    }

    return true;
  });

  const handleDownloadTransactionsPDF = (scopeAccount?: string) => {
    setIsDownloadingPDF(true);
    try {
      let filteredTx = filteredDashboardTransactions || transactions;
      if (scopeAccount && scopeAccount !== 'all') {
        filteredTx = transactions.filter((t) =>
          (t.account || '').toLowerCase().includes(scopeAccount.toLowerCase())
        );
      }

      generateMemberTransactionsPDF(
        {
          id: memberData?.id || localStorage.getItem('zimco_id') || 'Member',
          fullName: memberData?.fullName || localStorage.getItem('zimco_name') || 'Cooperative Member',
          email: memberData?.email || localStorage.getItem('zimco_email') || 'member@zimco.org',
          department: memberData?.department || 'Member Services',
          ordinarySavings: Number(memberData?.ordinarySavings || 0),
          specialSavings: Number(memberData?.specialSavings || 0),
          investment: Number(memberData?.investment || memberData?.investmentAmount || 0),
          investmentAmount: Number(memberData?.investment || memberData?.investmentAmount || 0),
          commodityPurchase: Number(memberData?.commodityPurchase || memberData?.commoditySavings || 0),
          commoditySavings: Number(memberData?.commodityPurchase || memberData?.commoditySavings || 0),
          muslimCommunity: Number(
            memberData?.muslimCommunity || memberData?.muslimCommunitySavings || memberData?.muslimSavings || 0
          ),
          muslimCommunitySavings: Number(
            memberData?.muslimCommunity || memberData?.muslimCommunitySavings || memberData?.muslimSavings || 0
          ),
          muslimSavings: Number(
            memberData?.muslimCommunity || memberData?.muslimSavings || memberData?.muslimCommunitySavings || 0
          ),
          outstandingLoans: Number(memberData?.outstandingLoans || 0),
          kycStatus: kycStatus || memberData?.kycStatus || 'verified',
        },
        filteredTx,
        {
          title:
            scopeAccount && scopeAccount !== 'all'
              ? `${scopeAccount} Statement & Ledger Summary`
              : 'Member Account & Recent Transactions Summary',
          subtitle:
            scopeAccount && scopeAccount !== 'all'
              ? `Audited transaction excerpt for ${scopeAccount}`
              : `Official electronic ledger summary showing ${filteredTx.length} verified transactions.`,
          accountFilter: scopeAccount && scopeAccount !== 'all' ? scopeAccount : undefined,
        }
      );
    } catch (err: any) {
      console.error('Failed to generate PDF summary:', err);
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  // Sessions State (Live current browser session)
  const [sessions, setSessions] = useState(() => [
    {
      id: 'current-session',
      device:
        typeof navigator !== 'undefined' && /Mobile|Android|iPhone/i.test(navigator.userAgent)
          ? 'Mobile Device'
          : 'Desktop Workstation',
      os: typeof navigator !== 'undefined' ? navigator.platform || 'Linux / Web' : 'Web Session',
      browser:
        typeof navigator !== 'undefined' && navigator.userAgent.includes('Firefox')
          ? 'Mozilla Firefox'
          : navigator.userAgent.includes('Edg')
          ? 'Microsoft Edge'
          : 'Google Chrome / Chromium',
      ip: 'Active Session',
      location: typeof window !== 'undefined' ? window.location.host : 'ZIMCO Portal',
      timestamp: `Signed in ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      isCurrent: true,
      status: 'active' as 'active' | 'revoking' | 'revoked',
    },
  ]);

  const handleRevokeSession = (sessionId: string) => {
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, status: 'revoked' } : s)));
  };

  const handleRevokeAllOtherSessions = () => {
    setSessions((prev) => prev.map((s) => (!s.isCurrent ? { ...s, status: 'revoked' } : s)));
  };

  // Withdrawal States
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalAccount, setWithdrawalAccount] = useState('ss');
  const [withdrawalReason, setWithdrawalReason] = useState('');
  const [withdrawalPin, setWithdrawalPin] = useState('');
  const [withdrawalState, setWithdrawalState] = useState<{
    status: 'idle' | 'loading' | 'success' | 'error';
    message?: string;
  }>({ status: 'idle' });

  const handleLogout = async () => {
    clearAuthSession();
    navigate('/login');
  };

  const handlePinChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMessage(null);

    if (!/^\d{4,6}$/.test(pinNewInput)) {
      setPinMessage({ type: 'error', text: 'PIN must be between 4 and 6 numeric digits only.' });
      return;
    }

    if (pinNewInput !== pinConfirmInput) {
      setPinMessage({ type: 'error', text: 'New PIN and Confirm PIN fields do not match.' });
      return;
    }

    try {
      await apiClient.auth.setTransactionPin(memberData?.has_transaction_pin ? pinCurrentInput : null, pinNewInput);
      setTransactionPin(pinNewInput);
      setMemberData((prev: any) => ({ ...prev, has_transaction_pin: true }));
      setPinCurrentInput('');
      setPinNewInput('');
      setPinConfirmInput('');
      setPinMessage({ type: 'success', text: 'Your Transaction PIN has been saved securely in PostgreSQL.' });
    } catch (err: any) {
      setPinMessage({ type: 'error', text: err?.message || 'Failed to update Transaction PIN.' });
    }
  };

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawalState({ status: 'idle' });

    const amount = parseFloat(withdrawalAmount);
    if (isNaN(amount) || amount <= 0) {
      setWithdrawalState({ status: 'error', message: 'Please enter a valid positive withdrawal amount.' });
      return;
    }

    const userBalances = {
      os: memberData?.ordinarySavings || 0,
      ss: memberData?.specialSavings || 0,
      ia: memberData?.investment || memberData?.investmentAmount || 0,
      cp: memberData?.commodityPurchase || memberData?.commoditySavings || 0,
      mca: memberData?.muslimCommunity || memberData?.muslimCommunitySavings || memberData?.muslimSavings || 0,
    };
    const maxBalance = userBalances[withdrawalAccount as keyof typeof userBalances] || 0;
    if (amount > maxBalance) {
      setWithdrawalState({
        status: 'error',
        message: `Insufficient fund limit. Chosen category only contains ₦${maxBalance.toLocaleString()}.`,
      });
      return;
    }

    if (!/^\d{4,6}$/.test(withdrawalPin)) {
      setWithdrawalState({
        status: 'error',
        message: 'Please enter your 4-6 digit numeric Transaction PIN.',
      });
      return;
    }

    setWithdrawalState({ status: 'loading' });

    try {
      await apiClient.auth.verifyTransactionPin(withdrawalPin);
    } catch (pinErr: any) {
      setWithdrawalState({
        status: 'error',
        message: pinErr?.message || 'Transaction PIN verification failed.',
      });
      return;
    }

    try {
      const memberId = localStorage.getItem('zimco_id') || memberData?.id;
      if (!memberId) throw new Error('Authentication failed: No active session.');

      const updatedBalance = maxBalance - amount;
      const nowIso = new Date().toISOString();

      const newTx = {
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
        description: `Withdrawal (${withdrawalAccount.toUpperCase()})`,
        amount: `₦${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        account:
          withdrawalAccount === 'os'
            ? 'Ordinary Savings'
            : withdrawalAccount === 'ss'
            ? 'Special Savings'
            : withdrawalAccount === 'ia'
            ? 'Investment Account'
            : withdrawalAccount === 'cp'
            ? 'Commodity Account'
            : 'Muslim Community Account',
        type: 'debit',
        createdAt: nowIso,
        timestamp: nowIso,
      };

      const acctMap: Record<
        string,
        | 'ordinary_savings'
        | 'special_savings'
        | 'investment_pool'
        | 'commodity_purchase_balance'
        | 'muslim_community_balance'
      > = {
        os: 'ordinary_savings',
        ss: 'special_savings',
        ia: 'investment_pool',
        cp: 'commodity_purchase_balance',
        mca: 'muslim_community_balance',
      };
      const targetAcct = acctMap[withdrawalAccount];
      if (!targetAcct) {
        throw new Error('Unsupported withdrawal account selected.');
      }

      const updatedSavings = await apiClient.members.adjustSavings(
        memberId,
        targetAcct,
        amount,
        'withdrawal',
        withdrawalReason || `Member Withdrawal (${withdrawalAccount.toUpperCase()})`
      );

      const updatePayload: Record<string, number> = {
        ordinarySavings: Number(updatedSavings.ordinary_savings ?? 0),
        specialSavings: Number(updatedSavings.special_savings ?? 0),
        investment: Number(updatedSavings.investment_pool ?? 0),
        investmentAmount: Number(updatedSavings.investment_pool ?? 0),
        commodityPurchase: Number(updatedSavings.commodity_purchase_balance ?? 0),
        commoditySavings: Number(updatedSavings.commodity_purchase_balance ?? 0),
        muslimCommunity: Number(updatedSavings.muslim_community_balance ?? 0),
        muslimCommunitySavings: Number(updatedSavings.muslim_community_balance ?? 0),
        muslimSavings: Number(updatedSavings.muslim_community_balance ?? 0),
        outstandingLoans: Number(updatedSavings.outstanding_loans ?? 0),
      };

      setMemberData((prev: any) => ({
        ...prev,
        ...updatePayload,
      }));

      setTransactions((prev) => [newTx, ...prev].slice(0, 10));

      const refTracker = `ZMC-WD-${Math.floor(100000 + Math.random() * 900000)}`;

      try {
        await triggerWithdrawalNotification({
          memberId,
          memberName: memberData?.fullName || 'Valued Member',
          memberEmail: memberData?.email || 'member@zimco.org',
          memberPhone: memberData?.phone || '+234 803 123 4567',
          amount,
          accountName:
            withdrawalAccount === 'os'
              ? 'Ordinary Savings (OS)'
              : withdrawalAccount === 'ss'
              ? 'Special Savings (SS)'
              : withdrawalAccount === 'ia'
              ? 'Investment Account (IA)'
              : withdrawalAccount === 'cp'
              ? 'Commodity Account (CP)'
              : 'Muslim Community Account (MCA)',
          bankName: 'First Bank of Nigeria',
          accountNumber: '3098***412',
          reference: refTracker,
          remainingBalance: updatedBalance,
        });
        const updatedNotifs = await getMemberNotifications(memberId);
        setNotifications(updatedNotifs);
      } catch (notifErr) {
        console.warn('Withdrawal notification dispatch notice:', notifErr);
      }

      setWithdrawalState({
        status: 'success',
        message: `Secured Transaction Completed. ₦${amount.toLocaleString()} will be dispatched to your linked payout account. Reference: ${refTracker}. Automated SMS alert dispatched.`,
      });

      setWithdrawalAmount('');
      setWithdrawalReason('');
      setWithdrawalPin('');
    } catch (err: any) {
      setWithdrawalState({
        status: 'error',
        message: err.message || 'Transaction authorization failed.',
      });
    }
  };

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <MemberOverviewTab
            memberData={memberData}
            transactions={transactions}
            filteredTransactions={filteredDashboardTransactions}
            monthlySavingsRecords={monthlySavingsRecords}
            expandedMonthKey={expandedMonthKey}
            onToggleExpandMonth={(key) => setExpandedMonthKey((prev) => (prev === key ? null : key))}
            savingsSortAscending={savingsSortAscending}
            onToggleSavingsSort={() => setSavingsSortAscending((prev) => !prev)}
            kycStatus={kycStatus}
            onNavigateView={(v) => setActiveView(v)}
            onOpenTopUp={(defaultAcc) => {
              if (defaultAcc) setTopUpDefaultAccount(defaultAcc);
              setIsTopUpModalOpen(true);
            }}
            onDownloadPDF={handleDownloadTransactionsPDF}
            isDownloadingPDF={isDownloadingPDF}
            activitySearchQuery={activitySearchQuery}
            setActivitySearchQuery={setActivitySearchQuery}
            activityTypeFilter={activityTypeFilter}
            setActivityTypeFilter={setActivityTypeFilter}
            activityDatePreset={activityDatePreset}
            setActivityDatePreset={setActivityDatePreset}
            formatGreetingName={formatGreetingName}
            isLoadingProfile={isLoadingProfile}
            profileError={profileError}
            onRetryProfile={() => loadProfileRef.current()}
            isBalancesHidden={isBalancesHidden}
          />
        );

      case 'monthly':
        return (
          <MonthlyRecordsDedicatedView
            memberData={memberData}
            monthlySavingsRecords={monthlySavingsRecords}
            onBackToOverview={() => setActiveView('dashboard')}
            onNavigateView={(v) => setActiveView(v)}
            onDownloadPDF={handleDownloadTransactionsPDF}
            isDownloadingPDF={isDownloadingPDF}
          />
        );

      case 'yearly':
        return (
          <MemberYearlyRecordView
            memberData={memberData}
            transactions={transactions}
            monthlySavingsRecords={monthlySavingsRecords}
            onBackToOverview={() => setActiveView('dashboard')}
            onNavigateView={(v) => setActiveView(v)}
            onDownloadPDF={handleDownloadTransactionsPDF}
            isDownloadingPDF={isDownloadingPDF}
          />
        );

      case 'os':
      case 'ss':
      case 'ia':
      case 'cp':
      case 'mca':
        return (
          <MemberAccountDetailView
            viewKey={activeView}
            memberData={memberData}
            transactions={transactions}
            onBackToOverview={() => setActiveView('dashboard')}
            onOpenTopUp={(accKey) => {
              setTopUpDefaultAccount(accKey);
              setIsTopUpModalOpen(true);
            }}
            onNavigateView={(v) => setActiveView(v)}
            onDownloadPDF={handleDownloadTransactionsPDF}
            isDownloadingPDF={isDownloadingPDF}
          />
        );

      case 'loans':
        return (
          <MemberLoansTab
            memberData={memberData}
            onOpenHelpdesk={() => setActiveView('helpdesk')}
            onViewClearanceCertificate={() => {
              setOpenCertificateOnStatement(true);
              setActiveView('statement');
            }}
          />
        );

      case 'store':
        return (
          <MemberCommodityStoreView
            memberData={memberData}
            cart={cart}
            setCart={setCart}
            isBalancesHidden={isBalancesHidden}
            onBackToOverview={() => setActiveView('dashboard')}
          />
        );

      case 'statement':
        return (
          <MemberStatementSecurityView
            memberData={memberData}
            transactions={transactions}
            monthlySavingsRecords={monthlySavingsRecords}
            loans={loans}
            isBalancesHidden={isBalancesHidden}
            onDownloadPDF={handleDownloadTransactionsPDF}
            isDownloadingPDF={isDownloadingPDF}
            onBackToOverview={() => setActiveView('dashboard')}
            openCertificateInitially={openCertificateOnStatement}
            onCertificateClosed={() => setOpenCertificateOnStatement(false)}
          />
        );

      case 'withdrawal':
        return (
          <MemberWithdrawalTab
            memberData={memberData}
            withdrawalAmount={withdrawalAmount}
            setWithdrawalAmount={setWithdrawalAmount}
            withdrawalAccount={withdrawalAccount}
            setWithdrawalAccount={setWithdrawalAccount}
            withdrawalReason={withdrawalReason}
            setWithdrawalReason={setWithdrawalReason}
            withdrawalPin={withdrawalPin}
            setWithdrawalPin={setWithdrawalPin}
            withdrawalState={withdrawalState}
            onSubmitWithdrawal={handleWithdrawalSubmit}
            onBackToOverview={() => setActiveView('dashboard')}
          />
        );

      case 'planning':
        return (
          <div className="space-y-6 pb-12">
            <WealthPlanningTool />
          </div>
        );

      case 'kyc':
        return (
          <div className="space-y-6 pb-12">
            <KYCOnboarding />
          </div>
        );

      case 'helpdesk':
        return (
          <div className="space-y-6 pb-12">
            <MemberHelpdesk />
          </div>
        );

      case 'profile':
        return (
          <div className="space-y-6 pb-12">
            <MemberProfile
              memberData={memberData}
              transactions={transactions}
              onUpdateMemberData={(updated) => setMemberData((prev: any) => ({ ...prev, ...updated }))}
              onNavigateToKYC={() => setActiveView('profile')}
              onNavigateToTopUp={() => {
                setTopUpDefaultAccount('ordinarySavings');
                setIsTopUpModalOpen(true);
              }}
              onNavigateToWithdrawal={() => setActiveView('withdrawal')}
              onNavigateToYearly={() => setActiveView('profile')}
            />
          </div>
        );

      case 'settings':
        return (
          <MemberSecurityTab
            memberData={memberData}
            onUpdateMemberData={(updated) => setMemberData((prev: any) => ({ ...prev, ...updated }))}
            transactionPin={transactionPin}
            pinCurrentInput={pinCurrentInput}
            setPinCurrentInput={setPinCurrentInput}
            pinNewInput={pinNewInput}
            setPinNewInput={setPinNewInput}
            pinConfirmInput={pinConfirmInput}
            setPinConfirmInput={setPinConfirmInput}
            pinMessage={pinMessage}
            onPinChangeSubmit={handlePinChangeSubmit}
            sessionTimeoutDuration={sessionTimeoutDuration}
            onSessionTimeoutChange={handleSessionTimeoutChange}
            sessions={sessions}
            onRevokeSession={handleRevokeSession}
            onRevokeAllOtherSessions={handleRevokeAllOtherSessions}
            textSize={textSize}
            onTextSizeChange={(newSize) => setTextSize(newSize)}
          />
        );

      case 'payments':
        return (
          <MemberOverviewTab
            memberData={memberData}
            transactions={transactions}
            filteredTransactions={filteredDashboardTransactions}
            monthlySavingsRecords={monthlySavingsRecords}
            expandedMonthKey={expandedMonthKey}
            onToggleExpandMonth={(key) => setExpandedMonthKey((prev) => (prev === key ? null : key))}
            savingsSortAscending={savingsSortAscending}
            onToggleSavingsSort={() => setSavingsSortAscending((prev) => !prev)}
            kycStatus={kycStatus}
            onNavigateView={(v) => setActiveView(v)}
            onOpenTopUp={(defaultAcc) => {
              if (defaultAcc) setTopUpDefaultAccount(defaultAcc);
              setIsTopUpModalOpen(true);
            }}
            onDownloadPDF={handleDownloadTransactionsPDF}
            isDownloadingPDF={isDownloadingPDF}
            activitySearchQuery={activitySearchQuery}
            setActivitySearchQuery={setActivitySearchQuery}
            activityTypeFilter={activityTypeFilter}
            setActivityTypeFilter={setActivityTypeFilter}
            activityDatePreset={activityDatePreset}
            setActivityDatePreset={setActivityDatePreset}
            formatGreetingName={formatGreetingName}
            isLoadingProfile={isLoadingProfile}
            profileError={profileError}
            onRetryProfile={() => loadProfileRef.current()}
            isBalancesHidden={isBalancesHidden}
          />
        );

      default:
        return null;
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div
      className="min-h-screen bg-surface print:bg-white text-on-surface flex flex-col font-body antialiased"
      data-text-size={textSize === 'normal' ? undefined : textSize}
    >
      {/* 1. Global Session Timeout Security Listener */}
      <SessionTimeoutListener onLogout={handleLogout} />

      {/* 2. Top Header Navigation */}
      <MemberTopNavbar
        memberName={memberData?.fullName || 'Cooperative Member'}
        memberId={memberData?.id || localStorage.getItem('zimco_id') || ''}
        unreadNotificationsCount={unreadCount}
        onOpenNotifications={() => setIsNotificationsModalOpen(true)}
        onOpenProfile={() => setActiveView('profile')}
        onOpenSecurity={() => setActiveView('settings')}
        onLogout={handleLogout}
        onToggleMobileSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onToggleDesktopSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        isSidebarCollapsed={isSidebarCollapsed}
        isBalancesHidden={isBalancesHidden}
        onToggleHideBalances={toggleHideBalances}
        isProfileMenuOpen={isProfileMenuOpen}
        setIsProfileMenuOpen={setIsProfileMenuOpen}
        profileMenuRef={profileMenuRef}
        getUserInitials={getUserInitials}
      />

      {/* 3. Main Workspace Layout: Sidebar + Content Area */}
      <div className="flex-1 flex w-full">
        <MemberSidebar
          activeView={activeView}
          setActiveView={setActiveView}
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
          isSavingsOpen={isSavingsOpen}
          setIsSavingsOpen={setIsSavingsOpen}
          isSidebarCollapsed={isSidebarCollapsed}
          setIsSidebarCollapsed={setIsSidebarCollapsed}
          kycStatus={kycStatus}
          outstandingLoans={Number(memberData?.outstandingLoans || 0)}
          cartCount={cart.reduce((sum, entry) => sum + entry.quantity, 0)}
        />

        {/* Dynamic Subview Rendering */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 print:p-0 print:w-full">
          {renderActiveView()}
        </main>
      </div>

      {/* 4. Global Modals */}
      <OnlineTopUpModal
        isOpen={isTopUpModalOpen || activeView === 'payments'}
        onClose={() => {
          setIsTopUpModalOpen(false);
          if (activeView === 'payments') setActiveView('dashboard');
        }}
        defaultAccount={topUpDefaultAccount}
        memberData={memberData}
        onPaymentSuccess={(updatedData, newTx) => {
          setMemberData((prev: any) => ({ ...prev, ...updatedData }));
          if (newTx) {
            setTransactions((prev) => [newTx, ...prev].slice(0, 10));
          }
          setIsTopUpModalOpen(false);
          if (activeView === 'payments') setActiveView('dashboard');
        }}
      />

      <NotificationsModal
        isOpen={isNotificationsModalOpen}
        onClose={() => setIsNotificationsModalOpen(false)}
        notifications={notifications}
        memberData={memberData}
        onNotificationsUpdated={(updatedList) => setNotifications(updatedList)}
        preferences={notificationPreferences}
        onPreferencesUpdated={(newPrefs) => setNotificationPreferences(newPrefs)}
      />

      <CIASecurityPrompt
        isOpen={showCIASecurityModal}
        memberData={memberData}
        onClose={() => setShowCIASecurityModal(false)}
        onNavigateToSecurity={() => {
          setShowCIASecurityModal(false);
          setActiveView('settings');
        }}
        onNavigateToProfile={() => {
          setShowCIASecurityModal(false);
          setActiveView('profile');
        }}
      />
    </div>
  );
}