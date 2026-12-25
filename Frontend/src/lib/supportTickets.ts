import type { SearchableSelectOption } from '../components/shared/SearchableSelect';

export type SupportTicketStatus =
  | 'Open'
  | 'In Progress'
  | 'Waiting for Member'
  | 'Resolved';

export type SupportTicketCategory =
  | 'Savings & Balances'
  | 'Monthly Deductions'
  | 'Loans'
  | 'Account Access'
  | 'Other';

export interface SupportMessage {
  id: string;
  author: string;
  authorRole: 'member' | 'visitor' | 'staff' | 'system';
  message: string;
  timestamp: string;
  isInternal?: boolean;
}

export interface SupportTicket {
  id: string;
  memberId: string;
  memberName: string;
  email?: string;
  source: 'public' | 'member';
  category: SupportTicketCategory;
  subject: string;
  description: string;
  status: SupportTicketStatus;
  assignee?: string;
  createdAt: string;
  updatedAt: string;
  replies: SupportMessage[];
}

export const SUPPORT_TICKETS_STORAGE_KEY = 'zimco_support_tickets';
export const SUPPORT_TICKETS_EVENT = 'zimco:support-updated';

export const SUPPORT_STATUSES: SupportTicketStatus[] = [
  'Open',
  'In Progress',
  'Waiting for Member',
  'Resolved',
];

export const SUPPORT_CATEGORIES: SupportTicketCategory[] = [
  'Savings & Balances',
  'Monthly Deductions',
  'Loans',
  'Account Access',
  'Other',
];

export const SUPPORT_CATEGORY_OPTIONS: SearchableSelectOption[] = SUPPORT_CATEGORIES.map(
  (category) => ({
    value: category,
    label: category,
  })
);

export const SUPPORT_FAQS = [
  {
    q: 'Why is my balance ₦0?',
    a: 'Accounts with no posted balance or deductions yet display ₦0 (and optional accounts stay hidden until funded). Once Bursary posts your monthly deduction sheet, your updated balance appears automatically.',
  },
  {
    q: 'How do I view monthly deduction slips?',
    a: 'Sign in to the Member Portal and open your Savings or Passbook view to browse each posted monthly payroll deduction breakdown, or export your statement as a PDF.',
  },
  {
    q: 'How do I reset my password?',
    a: 'If you are signed in, visit the Security tab in your Member Portal to set a new password. If you are locked out, submit a ticket below under Account Access and a support officer will assist you.',
  },
  {
    q: 'How long does a loan review take?',
    a: 'Most cooperative loan applications are reviewed within 2 to 5 business days after guarantor confirmation and eligibility checks by the Loan Officer.',
  },
];

export const STATUS_STYLES: Record<
  SupportTicketStatus,
  { bg: string; text: string; border: string; dot: string; label: string }
> = {
  Open: {
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#B45309]',
    border: 'border-[#FDE68A]',
    dot: 'bg-[#B45309]',
    label: 'Open',
  },
  'In Progress': {
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#047857]',
    border: 'border-[#A7F3D0]',
    dot: 'bg-[#059669]',
    label: 'In Progress',
  },
  'Waiting for Member': {
    bg: 'bg-[#E0F2FE]',
    text: 'text-[#0369A1]',
    border: 'border-[#BAE6FD]',
    dot: 'bg-[#0369A1]',
    label: 'Waiting for Member',
  },
  Resolved: {
    bg: 'bg-[#DCFCE7]',
    text: 'text-[#15803D]',
    border: 'border-[#BBF7D0]',
    dot: 'bg-[#15803D]',
    label: 'Resolved',
  },
};

const SEEDED_SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: 'ZIM-TKT-101',
    memberId: 'ZIM-2026-001',
    memberName: 'ADEWALE, Johnson T.',
    email: 'johnson.adewale@zimco.org',
    source: 'member',
    category: 'Monthly Deductions',
    subject: 'Clarification on March 2026 deduction split',
    description:
      'I checked my March 2026 passbook entry and wanted to confirm the allocation between Ordinary Savings and Loan Reimbursement.',
    status: 'In Progress',
    assignee: 'Bursary Support Officer',
    createdAt: '2026-03-28T09:15:00.000Z',
    updatedAt: '2026-03-28T14:20:00.000Z',
    replies: [
      {
        id: 'MSG-101-1',
        author: 'ADEWALE, Johnson T.',
        authorRole: 'member',
        message:
          'I checked my March 2026 passbook entry and wanted to confirm the allocation between Ordinary Savings and Loan Reimbursement.',
        timestamp: '2026-03-28T09:15:00.000Z',
        isInternal: false,
      },
      {
        id: 'MSG-101-2',
        author: 'Support Desk',
        authorRole: 'staff',
        message: 'Cross-checked against the March payroll batch; awaiting Bursary supervisor sign-off before replying.',
        timestamp: '2026-03-28T11:45:00.000Z',
        isInternal: true,
      },
      {
        id: 'MSG-101-3',
        author: 'Support Desk',
        authorRole: 'staff',
        message:
          'Thank you for reaching out. We are currently reviewing the March 2026 deduction schedule with Bursary and will share the breakdown shortly.',
        timestamp: '2026-03-28T14:20:00.000Z',
        isInternal: false,
      },
    ],
  },
  {
    id: 'ZIM-TKT-102',
    memberId: 'ZIM-2026-002',
    memberName: 'BELLO, Fatima Amina',
    email: 'fatima.bello@zimco.org',
    source: 'member',
    category: 'Savings & Balances',
    subject: 'Request for confirmation of Special Savings balance',
    description:
      'Please confirm that my Special Savings contribution from February 2026 has been fully posted to my ledger.',
    status: 'Resolved',
    assignee: 'Bursary Support Officer',
    createdAt: '2026-03-20T10:00:00.000Z',
    updatedAt: '2026-03-21T16:10:00.000Z',
    replies: [
      {
        id: 'MSG-102-1',
        author: 'BELLO, Fatima Amina',
        authorRole: 'member',
        message:
          'Please confirm that my Special Savings contribution from February 2026 has been fully posted to my ledger.',
        timestamp: '2026-03-20T10:00:00.000Z',
        isInternal: false,
      },
      {
        id: 'MSG-102-2',
        author: 'Support Desk',
        authorRole: 'staff',
        message:
          'Confirmed. Your February 2026 Special Savings contribution is posted and reflected in your current balance.',
        timestamp: '2026-03-21T16:10:00.000Z',
        isInternal: false,
      },
    ],
  },
  {
    id: 'ZIM-TKT-103',
    memberId: 'ZIM-2026-003',
    memberName: 'CHEN, Marcus K.',
    email: 'marcus.chen@zimco.org',
    source: 'member',
    category: 'Loans',
    subject: 'Status update on zero-interest loan inquiry',
    description:
      'Could you let me know whether I need to submit updated guarantor details before my next loan review?',
    status: 'Open',
    createdAt: '2026-04-02T08:30:00.000Z',
    updatedAt: '2026-04-02T08:30:00.000Z',
    replies: [
      {
        id: 'MSG-103-1',
        author: 'CHEN, Marcus K.',
        authorRole: 'member',
        message:
          'Could you let me know whether I need to submit updated guarantor details before my next loan review?',
        timestamp: '2026-04-02T08:30:00.000Z',
        isInternal: false,
      },
    ],
  },
];

function normalizeStatus(raw: unknown): SupportTicketStatus {
  const value = String(raw || '').trim().toLowerCase();
  if (value === 'open' || value === 'pending') return 'Open';
  if (value === 'in progress' || value === 'assigned' || value === 'investigating') return 'In Progress';
  if (value === 'waiting for member' || value === 'waiting') return 'Waiting for Member';
  if (value === 'resolved' || value === 'closed') return 'Resolved';
  return 'Open';
}

function normalizeCategory(raw: unknown): SupportTicketCategory {
  const value = String(raw || '').trim().toLowerCase();
  if (value === 'savings & balances' || value === 'savings_discrepancy' || value === 'withdrawal_bottleneck') {
    return 'Savings & Balances';
  }
  if (value === 'monthly deductions' || value === 'deductions') {
    return 'Monthly Deductions';
  }
  if (value === 'loans' || value === 'loan_adjustment') {
    return 'Loans';
  }
  if (value === 'account access' || value === 'password' || value === 'login') {
    return 'Account Access';
  }
  return 'Other';
}

function normalizeTicket(raw: any, index: number): SupportTicket {
  const createdAt = typeof raw?.createdAt === 'string' ? raw.createdAt : new Date().toISOString();
  const updatedAt = typeof raw?.updatedAt === 'string' ? raw.updatedAt : createdAt;
  const memberName = String(raw?.memberName || 'Cooperative Member').trim();
  const memberId = String(raw?.memberId || 'VISITOR').trim();
  const description = String(raw?.description || '').trim();
  const rawReplies = Array.isArray(raw?.replies) ? raw.replies : [];

  const replies: SupportMessage[] = rawReplies.map((reply: any, rIdx: number) => {
    const author = String(reply?.author || 'Support Desk');
    const lowerAuthor = author.toLowerCase();
    let authorRole: SupportMessage['authorRole'] = reply?.authorRole;
    if (!authorRole) {
      if (lowerAuthor.includes('system')) authorRole = 'system';
      else if (lowerAuthor.includes('member') || lowerAuthor === memberName.toLowerCase()) authorRole = 'member';
      else if (lowerAuthor.includes('visitor')) authorRole = 'visitor';
      else authorRole = 'staff';
    }
    const isInternal =
      typeof reply?.isInternal === 'boolean'
        ? reply.isInternal
        : lowerAuthor.includes('auditor') || String(reply?.message || '').toLowerCase().startsWith('audit note recorded:');
    return {
      id: String(reply?.id || `MSG-${index}-${rIdx}`),
      author,
      authorRole,
      message: String(reply?.message || '').trim(),
      timestamp: typeof reply?.timestamp === 'string' ? reply.timestamp : createdAt,
      isInternal,
    };
  });

  if (replies.length === 0 && description) {
    replies.push({
      id: `MSG-${index}-init`,
      author: memberName,
      authorRole: raw?.source === 'public' ? 'visitor' : 'member',
      message: description,
      timestamp: createdAt,
      isInternal: false,
    });
  }

  if (raw?.notation && !replies.some((m) => m.isInternal && m.message.includes(String(raw.notation)))) {
    replies.push({
      id: `MSG-${index}-note`,
      author: 'Support Officer',
      authorRole: 'staff',
      message: String(raw.notation),
      timestamp: updatedAt,
      isInternal: true,
    });
  }

  return {
    id: String(raw?.id || `ZIM-TKT-${101 + index}`),
    memberId,
    memberName,
    email: raw?.email ? String(raw.email) : undefined,
    source: raw?.source === 'public' ? 'public' : 'member',
    category: normalizeCategory(raw?.category),
    subject: String(raw?.subject || 'Support Inquiry').trim(),
    description,
    status: normalizeStatus(raw?.status),
    assignee: raw?.assignee ? String(raw.assignee) : undefined,
    createdAt,
    updatedAt,
    replies,
  };
}

function generateNextTicketId(existing: SupportTicket[]): string {
  let maxNum = 103;
  for (const t of existing) {
    const match = t.id.match(/ZIM-TKT-(\d+)/i);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `ZIM-TKT-${maxNum + 1}`;
}

export function loadSupportTickets(): SupportTicket[] {
  try {
    const raw = localStorage.getItem(SUPPORT_TICKETS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(SUPPORT_TICKETS_STORAGE_KEY, JSON.stringify(SEEDED_SUPPORT_TICKETS));
      return [...SEEDED_SUPPORT_TICKETS];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(SUPPORT_TICKETS_STORAGE_KEY, JSON.stringify(SEEDED_SUPPORT_TICKETS));
      return [...SEEDED_SUPPORT_TICKETS];
    }
    const normalized = parsed.map((item, idx) => normalizeTicket(item, idx));
    return normalized.sort(
      (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
  } catch {
    return [...SEEDED_SUPPORT_TICKETS];
  }
}

export function saveSupportTickets(tickets: SupportTicket[]): void {
  localStorage.setItem(SUPPORT_TICKETS_STORAGE_KEY, JSON.stringify(tickets));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUPPORT_TICKETS_EVENT));
  }
}

export function subscribeSupportTickets(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onCustom = () => callback();
  const onStorage = (e: StorageEvent) => {
    if (e.key === SUPPORT_TICKETS_STORAGE_KEY) callback();
  };
  window.addEventListener(SUPPORT_TICKETS_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SUPPORT_TICKETS_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function createSupportTicket(input: {
  memberId: string;
  memberName: string;
  email?: string;
  source: 'public' | 'member';
  category: SupportTicketCategory;
  subject: string;
  message: string;
}): SupportTicket {
  const existing = loadSupportTickets();
  const now = new Date().toISOString();
  const newTicket: SupportTicket = {
    id: generateNextTicketId(existing),
    memberId: input.memberId.trim() || 'VISITOR',
    memberName: input.memberName.trim() || 'Visitor',
    email: input.email?.trim() || undefined,
    source: input.source,
    category: input.category,
    subject: input.subject.trim(),
    description: input.message.trim(),
    status: 'Open',
    createdAt: now,
    updatedAt: now,
    replies: [
      {
        id: `MSG-${Date.now()}`,
        author: input.memberName.trim() || (input.source === 'public' ? 'Visitor' : 'Member'),
        authorRole: input.source === 'public' ? 'visitor' : 'member',
        message: input.message.trim(),
        timestamp: now,
        isInternal: false,
      },
    ],
  };

  saveSupportTickets([newTicket, ...existing]);
  return newTicket;
}

export function appendTicketMessage(
  ticketId: string,
  payload: {
    author: string;
    authorRole: SupportMessage['authorRole'];
    message: string;
    isInternal?: boolean;
  }
): SupportTicket | null {
  const existing = loadSupportTickets();
  const now = new Date().toISOString();
  let updatedTarget: SupportTicket | null = null;

  const next = existing.map((ticket) => {
    if (ticket.id !== ticketId) return ticket;
    const msg: SupportMessage = {
      id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      author: payload.author,
      authorRole: payload.authorRole,
      message: payload.message.trim(),
      timestamp: now,
      isInternal: Boolean(payload.isInternal),
    };
    updatedTarget = {
      ...ticket,
      updatedAt: now,
      replies: [...ticket.replies, msg],
    };
    return updatedTarget;
  });

  if (updatedTarget) {
    saveSupportTickets(next);
  }
  return updatedTarget;
}

export function updateTicketStatus(
  ticketId: string,
  newStatus: SupportTicketStatus
): { previousStatus: SupportTicketStatus | null; ticket: SupportTicket | null } {
  const existing = loadSupportTickets();
  const now = new Date().toISOString();
  let previousStatus: SupportTicketStatus | null = null;
  let updatedTarget: SupportTicket | null = null;

  const next = existing.map((ticket) => {
    if (ticket.id !== ticketId) return ticket;
    previousStatus = ticket.status;
    updatedTarget = {
      ...ticket,
      status: newStatus,
      updatedAt: now,
    };
    return updatedTarget;
  });

  if (updatedTarget) {
    saveSupportTickets(next);
  }
  return { previousStatus, ticket: updatedTarget };
}

export function getPublicMessages(ticket: SupportTicket): SupportMessage[] {
  return ticket.replies.filter((msg) => !msg.isInternal);
}

export function getLoggedInMemberContext(): {
  isLoggedIn: boolean;
  memberId: string;
  memberName: string;
  email?: string;
} {
  if (typeof window === 'undefined') {
    return { isLoggedIn: false, memberId: '', memberName: '' };
  }
  const token = localStorage.getItem('zimco_token');
  const role = (localStorage.getItem('zimco_role') || '').toLowerCase();
  const memberId = (localStorage.getItem('zimco_id') || '').trim();
  const memberName = (localStorage.getItem('zimco_name') || '').trim();
  const email = (localStorage.getItem('zimco_email') || '').trim() || undefined;
  const isLoggedIn = Boolean(token && role === 'member' && memberId);
  return {
    isLoggedIn,
    memberId,
    memberName: memberName || memberId || 'Cooperative Member',
    email,
  };
}

export function getMemberTickets(memberId: string): SupportTicket[] {
  const cleanId = memberId.trim().toLowerCase();
  if (!cleanId) return [];
  return loadSupportTickets().filter((t) => {
    const tId = (t.memberId || '').trim().toLowerCase();
    const tEmail = (t.email || '').trim().toLowerCase();
    return tId === cleanId || (Boolean(tEmail) && tEmail === cleanId);
  });
}

export function formatTicketDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatTicketDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
