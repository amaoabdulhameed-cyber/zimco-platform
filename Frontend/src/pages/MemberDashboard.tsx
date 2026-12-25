import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { apiClient } from '../lib/apiClient';
import { generateMemberTransactionsPDF } from '../lib/pdfGenerator';
import { 
  getMemberNotifications, 
  getNotificationPreferences, 
  NotificationItem, 
  NotificationPreferences,
} from '../lib/notificationService';
import { isExactOrTokenNameMatch } from '../lib/deductionNormalizer';
import { getActiveMemberSavingsAccounts, isAccountViewActive } from '../lib/memberAccounts';

// Extracted M3 Member Subcomponents
import { MemberTopNavbar } from '../components/member/MemberTopNavbar';
import { MemberSidebar, MemberViewType } from '../components/member/MemberSidebar';
import { MemberOverviewTab } from '../components/member/MemberOverviewTab';
import { MemberAccountDetailView } from '../components/member/MemberAccountDetailView';
import { MemberLoansTab } from '../components/member/MemberLoansTab';
import { MemberSecurityTab } from '../components/member/MemberSecurityTab';
import { MonthlyRecordsDedicatedView } from '../components/member/MonthlyRecordsDedicatedView';
import { MemberYearlyRecordView } from '../components/member/MemberYearlyRecordView';
import { MemberStatementSecurityView } from '../components/member/MemberStatementSecurityView';

// Existing Platform Integration Components
import WealthPlanningTool from '../components/WealthPlanningTool';
import KYCOnboarding from '../components/KYCOnboarding';
import SessionTimeoutListener from '../components/SessionTimeoutListener';
import MemberSupportView from '../components/member/MemberSupportView';
import NotificationsModal from '../components/NotificationsModal';
import MemberProfile from '../components/MemberProfile';
import CIASecurityPrompt from '../components/CIASecurityPrompt';

interface MemberDashboardProps {
  initialView?: MemberViewType;
}

export default function MemberDashboard({ initialView = 'dashboard' }: MemberDashboardProps) {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<MemberViewType>(initialView);

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);
  const [isSavingsOpen, setIsSavingsOpen] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    return localStorage.getItem('zimco_member_sidebar_collapsed') === 'true';
  });

  // Display text size scaling (Normal, Large, Extra large)
  const [textSize, setTextSize] = useState<'normal' | 'large' | 'xl'>(() => {
    const saved = localStorage.getItem('zimco_text_size');
    return (saved === 'large' || saved === 'xl') ? saved : 'normal';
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
    setIsBalancesHidden(prev => {
      const next = !prev;
      localStorage.setItem('zimco_hide_balances', next ? 'true' : 'false');
      return next;
    });
  };

  // Notification States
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
    const dismissed = memberId ? localStorage.getItem(`zimco_cia_security_acknowledged_${memberId}`) === 'true' : true;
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
        setIsSidebarCollapsed(prev => !prev);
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
      const commaParts = clean.split(',').map(s => s.trim()).filter(Boolean);
      if (commaParts.length >= 2 && commaParts[1].length > 0) {
        clean = commaParts[1];
      } else if (commaParts.length > 0) {
        clean = commaParts[0];
      }
    }

    const TITLES = new Set(['MR', 'MR.', 'MRS', 'MRS.', 'MS', 'MS.', 'MISS', 'DR', 'DR.', 'PROF', 'PROF.', 'ENGR', 'ENGR.', 'ALHAJI', 'ALHAJA', 'HAJIA', 'CHIEF', 'PASTOR', 'IMAM', 'REV', 'REV.']);
    const tokens = clean.split(/\s+/).filter(Boolean);
    const filteredTokens = tokens.filter(t => !TITLES.has(t.toUpperCase().replace(/\./g, '')));

    let chosen = filteredTokens[0] || tokens[0] || 'Member';
    chosen = chosen.charAt(0).toUpperCase() + chosen.slice(1).toLowerCase();
    return chosen;
  };

  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loans, setLoans] = useState<any[]>([]);
  const [openCertificateOnStatement, setOpenCertificateOnStatement] = useState<boolean>(false);

  // Cooperative Member Data State with cached fallback
  const [memberData, setMemberData] = useState<any>(() => {
    const currentMemberId = localStorage.getItem('zimco_id') || '';
    const currentMemberDocId = localStorage.getItem('zimco_doc_id') || currentMemberId;
    const currentMemberName = localStorage.getItem('zimco_name') || '';

    try {
      const cached = localStorage.getItem('zimco_cached_member_data');
      if (cached) {
        const parsed = JSON.parse(cached);
        const parsedId = (parsed.id || parsed.docId || parsed.memberId || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const currentClean = currentMemberId.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const parsedName = (parsed.fullName || parsed.name || '').toLowerCase();
        
        if (
          (currentClean && (parsedId === currentClean || parsedId.includes(currentClean) || currentClean.includes(parsedId))) ||
          (currentMemberName && parsedName && (parsedName === currentMemberName.toLowerCase() || parsedName.includes(currentMemberName.toLowerCase())))
        ) {
          const inv = Number(parsed.investment ?? parsed.investmentAmount ?? 0);
          const mc = Number(parsed.muslimCommunity ?? parsed.muslimCommunitySavings ?? parsed.muslimSavings ?? 0);
          return {
            ...parsed,
            ordinarySavings: Number(parsed.ordinarySavings || 0),
            specialSavings: Number(parsed.specialSavings || 0),
            investment: inv,
            investmentAmount: inv,
            muslimCommunity: mc,
            muslimCommunitySavings: mc,
            muslimSavings: mc,
          };
        }
      }
    } catch (e) {
      console.warn('Error reading cached member data', e);
    }

    // Fallback basic member placeholder if only ID or Name present

    if (currentMemberId || currentMemberName) {
      return {
        id: currentMemberId || '',
        fullName: currentMemberName && currentMemberName !== 'Cooperative Member' ? currentMemberName : 'Cooperative Member',
        ordinarySavings: 0,
        specialSavings: 0,
        investment: 0,
        investmentAmount: 0,
        muslimCommunity: 0,
        muslimCommunitySavings: 0,
        muslimSavings: 0,
        outstandingLoans: 0,
        role: 'member',
        status: 'active'
      };
    }

    return null;
  });

  const [transactions, setTransactions] = useState<any[]>([]);
  const loadProfileRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let isMounted = true;

    const loadProfileAndTransactions = async () => {
      const localId = localStorage.getItem('zimco_id') || '';
      const localDocId = localStorage.getItem('zimco_doc_id') || localId;
      const localEmail = localStorage.getItem('zimco_email') || '';
      const localName = localStorage.getItem('zimco_name') || '';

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
        let matchedMember: any = null;
        if (localId || localDocId || localEmail) {
          matchedMember = await apiClient.members.getById(localId || localDocId || localEmail);
        }

        if (!matchedMember) {
          const allMembers = await apiClient.members.list();
          const list = Array.isArray(allMembers) ? allMembers : [];

          matchedMember =
            list.find(
              (m: any) =>
                (localId && (m.id === localId || m.memberId === localId || m.docId === localId)) ||
                (localDocId && (m.docId === localDocId || m.id === localDocId)) ||
                (localEmail && (m.email || '').toLowerCase() === localEmail.toLowerCase())
            ) || null;

          if (!matchedMember && localName) {
            const cleanTargetName = localName.trim();
            const candidates = list
              .map((m: any) => {
                const mFullName = String(m.fullName || m.name || '').trim();
                const isNameMatch = Boolean(mFullName && isExactOrTokenNameMatch(cleanTargetName, mFullName));
                if (!isNameMatch) return null;
                let score = 5;
                if (Number(m.ordinarySavings || 0) > 0) score += 20;
                if (Array.isArray(m.monthlySavingsRecords) && m.monthlySavingsRecords.length > 0) score += 30;
                return { member: m, score };
              })
              .filter(Boolean) as Array<{ member: any; score: number }>;

            if (candidates.length > 0) {
              candidates.sort((a, b) => b.score - a.score);
              matchedMember = candidates[0].member;
            }
          }
        }

        const actualDocId = matchedMember?.docId || matchedMember?.id || localDocId || localId || '';

        if (matchedMember && isMounted) {
          const ordSavings = Number(matchedMember.ordinarySavings || 0);
          const spSavings = Number(matchedMember.specialSavings || 0);
          const inv = Number(matchedMember.investment ?? matchedMember.investmentAmount ?? 0);
          const mc = Number(matchedMember.muslimCommunity ?? matchedMember.muslimCommunitySavings ?? matchedMember.muslimSavings ?? 0);
          const outstandingLoansVal = Number(matchedMember.outstandingLoans || 0);

          const loadedData = {
            ...matchedMember,
            docId: actualDocId,
            id: matchedMember.id || matchedMember.memberId || actualDocId,
            fullName: matchedMember.fullName || matchedMember.name || localName || 'Cooperative Member',
            email: matchedMember.email || localEmail || '',
            department: matchedMember.department || 'Member Services',
            phone: matchedMember.phone || '',
            role: matchedMember.role || 'member',
            ordinarySavings: ordSavings,
            specialSavings: spSavings,
            investment: inv,
            investmentAmount: inv,
            muslimCommunity: mc,
            muslimCommunitySavings: mc,
            muslimSavings: mc,
            outstandingLoans: outstandingLoansVal,
            lastDeductionDate: matchedMember.lastDeductionDate || matchedMember.updatedAt || '',
            kycStatus: matchedMember.kycStatus || 'draft',
          };

          if (matchedMember.kycStatus) {
            setKycStatus(matchedMember.kycStatus as any);
          }

          if (matchedMember.textSize) {
            const sizeVal = (matchedMember.textSize === 'large' || matchedMember.textSize === 'xl') ? matchedMember.textSize : 'normal';
            setTextSize(sizeVal);
            localStorage.setItem('zimco_text_size', sizeVal);
          }

          if (matchedMember.mustChangePassword === true || (matchedMember as any).mustChangePassword === 'true') {
            localStorage.setItem('zimco_must_change_password', 'true');
            navigate('/set-new-password');
            return;
          }

          setMemberData(loadedData);
          try {
            localStorage.setItem('zimco_cached_member_data', JSON.stringify(loadedData));
            if (loadedData.docId) localStorage.setItem('zimco_doc_id', loadedData.docId);
            if (loadedData.id) localStorage.setItem('zimco_id', loadedData.id);
            if (loadedData.fullName || loadedData.name) localStorage.setItem('zimco_name', loadedData.fullName || loadedData.name);
            if (loadedData.email) localStorage.setItem('zimco_email', loadedData.email);
          } catch (cErr) {
            console.warn('Cache write notice:', cErr);
          }

          const storedTxs = Array.isArray(matchedMember.transactions) ? matchedMember.transactions : [];

          if (storedTxs.length > 0 && isMounted) {
            setTransactions(
              storedTxs.slice(0, 25).sort((a: any, b: any) =>
                new Date(b.createdAt || b.timestamp || 0).getTime() - new Date(a.createdAt || a.timestamp || 0).getTime()
              )
            );
          } else if (loadedData.lastDeductionBreakdown && isMounted) {
            const bk = loadedData.lastDeductionBreakdown;
            const dateStr = loadedData.lastDeductionDate
              ? new Date(loadedData.lastDeductionDate).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
              : new Date().toLocaleDateString();
            const synthTx: any[] = [
              {
                id: 'tx_push_total',
                date: dateStr,
                description: `Monthly Payroll Allocation (${bk.cycle || 'Current Cycle'})`,
                amount: `₦${Number(bk.total || loadedData.lastDeductionAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                account: 'Payroll Allocation',
                type: 'credit',
                category: 'savings',
                createdAt: loadedData.lastDeductionDate || new Date().toISOString()
              }
            ];
            if (bk.ordinarySavings > 0) {
              synthTx.push({
                id: 'tx_push_os',
                date: dateStr,
                description: `Ordinary Savings Allocation (${bk.cycle || 'Current Cycle'})`,
                amount: `₦${Number(bk.ordinarySavings).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                account: 'Ordinary Savings',
                type: 'credit',
                category: 'savings',
                createdAt: loadedData.lastDeductionDate || new Date().toISOString()
              });
            }
            if (bk.specialSavings > 0) {
              synthTx.push({
                id: 'tx_push_ss',
                date: dateStr,
                description: `Special Savings Allocation (${bk.cycle || 'Current Cycle'})`,
                amount: `₦${Number(bk.specialSavings).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
                account: 'Special Savings',
                type: 'credit',
                category: 'savings',
                createdAt: loadedData.lastDeductionDate || new Date().toISOString()
              });
            }
            setTransactions(synthTx);
          }
        }

        // Load member loans via apiClient
        try {
          const allLoans = await apiClient.loans.list();
          const cleanMemId = (matchedMember?.id || localId || '').toUpperCase();
          const cleanEmail = (matchedMember?.email || localEmail || '').toLowerCase();
          const memberLoans = (Array.isArray(allLoans) ? allLoans : []).filter(
            (l: any) =>
              (cleanMemId && (l.memberId || '').toUpperCase() === cleanMemId) ||
              (actualDocId && l.uid === actualDocId) ||
              (cleanEmail && (l.memberEmail || '').toLowerCase() === cleanEmail)
          );
          if (isMounted) {
            setLoans(memberLoans);
          }
        } catch (loanErr) {
          console.warn('Member loans load notice:', loanErr);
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

  // Redirect away from any savings sub-account view whose balance is zero
  useEffect(() => {
    if (isLoadingProfile) return;
    if (
      activeView === 'os' ||
      activeView === 'ss' ||
      activeView === 'ia' ||
      activeView === 'mca'
    ) {
      if (!isAccountViewActive(activeView, memberData)) {
        const activeSavings = getActiveMemberSavingsAccounts(memberData);
        if (activeSavings.length > 0) {
          setActiveView(activeSavings[0].viewKey as MemberViewType);
        } else {
          setActiveView('dashboard');
        }
      }
    }
  }, [activeView, memberData, isLoadingProfile]);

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
  const [activityTypeFilter, setActivityTypeFilter] = useState<'all' | 'savings' | 'loans' | 'fees' | 'withdrawals'>('all');
  const [activityDatePreset, setActivityDatePreset] = useState<'all' | 'this_month' | 'last_30_days' | 'last_3_months' | 'this_year' | 'custom'>('all');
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
        const mc = Number(m.muslimCommunity ?? m.muslimCommunitySavings ?? m.muslimSavings) || 0;
        const lr = Number(m.loanReimbursement) || 0;
        const tot = Number(m.total) || (os + ss + inv + mc);

        return {
          id: `ms-${idx}-${m.month}`,
          month: m.month || `Month ${idx + 1}`,
          cycle: m.cycle || m.month || `Month ${idx + 1}`,
          date: m.date || 'Standard Payroll Deduction',
          ordinarySavings: os,
          specialSavings: ss,
          investment: inv,
          muslimCommunity: mc,
          loanReimbursement: lr,
          total: tot,
          status: m.status || 'Verified'
        };
      });
    } else if (memberData?.lastDeductionBreakdown) {
      const b = memberData.lastDeductionBreakdown;
      const os = Number(b.ordinarySavings) || Number(memberData.ordinarySavings) || 0;
      const ss = Number(b.specialSavings) || Number(memberData.specialSavings) || 0;
      const inv = Number(b.investment ?? b.investmentAmount ?? memberData.investment ?? memberData.investmentAmount) || 0;
      const mc = Number(b.muslimCommunity ?? b.muslimCommunitySavings ?? b.muslimSavings ?? memberData.muslimCommunity ?? memberData.muslimCommunitySavings ?? memberData.muslimSavings) || 0;
      const lr = Number(b.loanReimbursement) || 0;
      const tot = Number(b.total) || (os + ss + inv + mc);

      records.push({
        id: 'ms-last-breakdown',
        month: b.cycle || 'Current Cycle',
        cycle: b.cycle || 'Current Cycle',
        date: memberData.lastDeductionDate ? new Date(memberData.lastDeductionDate).toLocaleDateString() : 'Current Active Cycle',
        ordinarySavings: os,
        specialSavings: ss,
        investment: inv,
        muslimCommunity: mc,
        loanReimbursement: lr,
        total: tot,
        status: 'Verified'
      });
    }

    const MONTH_ORDER: Record<string, number> = {
      'january': 1, 'february': 2, 'march': 3, 'april': 4, 'may': 5, 'june': 6,
      'july': 7, 'august': 8, 'september': 9, 'october': 10, 'november': 11, 'december': 12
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
      if (activityTypeFilter === 'savings' && !cat.includes('saving') && !desc.includes('saving') && !desc.includes('allocation')) return false;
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
        filteredTx = transactions.filter(t => (t.account || '').toLowerCase().includes(scopeAccount.toLowerCase()));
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
          muslimCommunity: Number(memberData?.muslimCommunity || memberData?.muslimCommunitySavings || memberData?.muslimSavings || 0),
          muslimCommunitySavings: Number(memberData?.muslimCommunity || memberData?.muslimCommunitySavings || memberData?.muslimSavings || 0),
          muslimSavings: Number(memberData?.muslimCommunity || memberData?.muslimSavings || memberData?.muslimCommunitySavings || 0),
          outstandingLoans: Number(memberData?.outstandingLoans || 0),
          kycStatus: kycStatus || memberData?.kycStatus || 'verified',
        },
        filteredTx,
        {
          title: scopeAccount && scopeAccount !== 'all' 
            ? `${scopeAccount} Statement & Ledger Summary` 
            : 'Member Account & Recent Transactions Summary',
          subtitle: scopeAccount && scopeAccount !== 'all' 
            ? `Audited transaction excerpt for ${scopeAccount}` 
            : `Official electronic ledger summary showing ${filteredTx.length} verified transactions.`,
          accountFilter: scopeAccount && scopeAccount !== 'all' ? scopeAccount : undefined
        }
      );
    } catch (err: any) {
      console.error('Failed to generate PDF summary:', err);
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  // Sessions State
  const [sessions, setSessions] = useState([
    {
      id: 'session-1',
      device: 'MacBook Pro 16"',
      os: 'macOS Sequoia 15.4',
      browser: 'Google Chrome',
      ip: '102.89.34.197',
      location: 'Lagos, Nigeria',
      timestamp: 'Active Now',
      isCurrent: true,
      status: 'active' as 'active' | 'revoking' | 'revoked'
    },
    {
      id: 'session-2',
      device: 'iPhone 15 Pro Max',
      os: 'iOS 18.2',
      browser: 'Safari Mobile',
      ip: '197.210.64.12',
      location: 'Abuja, Nigeria',
      timestamp: '2 hours ago',
      isCurrent: false,
      status: 'active' as 'active' | 'revoking' | 'revoked'
    },
    {
      id: 'session-3',
      device: 'Lenovo ThinkPad X1',
      os: 'Windows 11 Enterprise',
      browser: 'Microsoft Edge',
      ip: '105.112.180.45',
      location: 'Ibadan, Nigeria',
      timestamp: 'May 28, 2026 14:32',
      isCurrent: false,
      status: 'active' as 'active' | 'revoking' | 'revoked'
    }
  ]);

  const handleRevokeSession = (sessionId: string) => {
    setSessions(prev => prev.map(s => {
      if (s.id === sessionId) {
        return { ...s, status: 'revoked' };
      }
      return s;
    }));
  };

  const handleRevokeAllOtherSessions = () => {
    setSessions(prev => prev.map(s => {
      if (!s.isCurrent) {
        return { ...s, status: 'revoked' };
      }
      return s;
    }));
  };

  const handleLogout = async () => {
    const keys = [
      'zimco_token',
      'zimco_role',
      'zimco_id',
      'zimco_doc_id',
      'zimco_name',
      'zimco_email',
      'zimco_cached_member_data',
      'zimco_must_change_password',
      'zimco_logged_in_with_default_password',
    ];
    keys.forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new Event('zimco:auth-changed'));
    navigate('/login');
  };

  const renderOverview = () => (
    <MemberOverviewTab
      memberData={memberData}
      transactions={transactions}
      filteredTransactions={filteredDashboardTransactions}
      monthlySavingsRecords={monthlySavingsRecords}
      expandedMonthKey={expandedMonthKey}
      onToggleExpandMonth={(key) => setExpandedMonthKey(prev => prev === key ? null : key)}
      savingsSortAscending={savingsSortAscending}
      onToggleSavingsSort={() => setSavingsSortAscending(prev => !prev)}
      kycStatus={kycStatus}
      onNavigateView={(v) => setActiveView(v)}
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

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return renderOverview();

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
      case 'mca':
        return (
          <MemberAccountDetailView
            viewKey={activeView}
            memberData={memberData}
            transactions={transactions}
            monthlySavingsRecords={monthlySavingsRecords}
            onBackToOverview={() => setActiveView('dashboard')}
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
        return <MemberSupportView memberData={memberData} />;

      case 'profile':
        return (
          <div className="space-y-6 pb-12">
            <MemberProfile
              memberData={memberData}
              transactions={transactions}
              onUpdateMemberData={(updated) => setMemberData((prev: any) => ({ ...prev, ...updated }))}
              onNavigateToKYC={() => setActiveView('profile')}
              onNavigateToYearly={() => setActiveView('profile')}
            />
          </div>
        );

      case 'settings':
        return (
          <MemberSecurityTab
            memberData={memberData}
            onUpdateMemberData={(updated) => setMemberData((prev: any) => ({ ...prev, ...updated }))}
            sessionTimeoutDuration={sessionTimeoutDuration}
            onSessionTimeoutChange={handleSessionTimeoutChange}
            sessions={sessions}
            onRevokeSession={handleRevokeSession}
            onRevokeAllOtherSessions={handleRevokeAllOtherSessions}
            textSize={textSize}
            onTextSizeChange={(newSize) => setTextSize(newSize)}
          />
        );

      default:
        return renderOverview();
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div 
      className="min-h-screen bg-surface print:bg-white text-on-surface flex flex-col font-body antialiased"
      data-text-size={textSize === 'normal' ? undefined : textSize}
    >
      {/* 1. Global Session Timeout Security Listener */}
      <SessionTimeoutListener
        onLogout={handleLogout}
      />

      {/* 2. Top Header Navigation */}
      <MemberTopNavbar
        memberName={memberData?.fullName || 'Cooperative Member'}
        memberId={memberData?.id || localStorage.getItem('zimco_id') || ''}
        unreadNotificationsCount={unreadCount}
        onOpenNotifications={() => setIsNotificationsModalOpen(true)}
        onOpenProfile={() => setActiveView('profile')}
        onOpenSecurity={() => setActiveView('settings')}
        onLogout={handleLogout}
        onToggleMobileSidebar={() => setIsSidebarOpen(prev => !prev)}
        onToggleDesktopSidebar={() => setIsSidebarCollapsed(prev => !prev)}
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
          memberData={memberData}
        />

        {/* Dynamic Subview Rendering */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 print:p-0 print:w-full">
          {renderActiveView()}
        </main>
      </div>

      {/* 4. Global Modals */}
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
