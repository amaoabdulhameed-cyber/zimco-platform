export type StoreCollectionName =
  | 'members'
  | 'transactions'
  | 'loginLogs'
  | 'staff'
  | 'loans'
  | 'auditLogs'
  | 'importBatches'
  | 'stockItems'
  | 'stockArrivals'
  | 'commoditySales'
  | 'commodityOrders'
  | 'itemRequests'
  | 'profilePhotos';

export const STORE_UPDATED_EVENT = 'zimco:store-updated';
export const AUTH_CHANGED_EVENT = 'zimco:auth-changed';

export const STORAGE_KEYS = {
  MEMBERS: 'zimco_store_members_v1',
  LEGACY_MEMBERS_REGISTER: 'zimco_all_members_register',
  TRANSACTIONS: 'zimco_store_transactions_v1',
  LOGIN_LOGS: 'zimco_store_login_logs_v1',
  STAFF: 'zimco_store_staff_v1',
  LOANS: 'zimco_store_loans_v1',
  AUDIT_LOGS: 'zimco_store_audit_logs_v1',
  IMPORT_BATCHES: 'zimco_import_batches_history',
  STOCK_ITEMS: 'zimco_stock_items_v2',
  STOCK_ARRIVALS: 'zimco_store_stock_arrivals_v1',
  COMMODITY_SALES: 'zimco_store_commodity_sales_v1',
  COMMODITY_ORDERS: 'zimco_store_commodity_orders_v1',
  ITEM_REQUESTS: 'zimco_store_item_requests_v1',
  PROFILE_PHOTOS: 'zimco_store_profile_photos_v1',
  PUSHED_DEDUCTIONS: 'zimco_pushed_deductions_registry',
} as const;

export interface MonthlySavingsRecord {
  month: string;
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
  commodityPurchase: number;
  loanReimbursement: number;
  muslimCommunity: number;
  totalDeduction: number;
  updatedAt?: string;
}

export interface MemberRecord {
  id: string;
  memberId: string;
  docId?: string;
  uid?: string;
  staffId?: string;
  payrollNo?: string;
  surname?: string;
  firstName?: string;
  otherNames?: string;
  fullName: string;
  name?: string;
  email: string;
  phone?: string;
  department?: string;
  bankName?: string;
  accountNumber?: string;
  role: string;
  status: 'active' | 'suspended' | 'inactive' | string;
  isStaff?: boolean;
  mustChangePassword?: boolean;
  password?: string;
  defaultPassword?: string;
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
  investmentAmount?: number;
  commodityPurchase: number;
  commoditySavings?: number;
  muslimCommunity: number;
  muslimCommunitySavings?: number;
  muslimSavings?: number;
  outstandingLoans: number;
  loanBalance?: number;
  monthlyDeduction?: number;
  monthlySavingsRecords?: MonthlySavingsRecord[];
  lastDeductionBreakdown?: Record<string, any>;
  lastDeductionMonth?: string;
  lastDeductionAmount?: number;
  lastDeductionDate?: string;
  photoUrl?: string;
  joinedDate?: string;
  createdAt?: string;
  updatedAt?: string;
  passwordChangedAt?: string;
  [key: string]: any;
}

export interface StaffRecord {
  id: string;
  staffId: string;
  uid?: string;
  fullName: string;
  name?: string;
  email: string;
  phone?: string;
  department?: string;
  role: string;
  status: 'active' | 'suspended' | string;
  password?: string;
  isStaff?: boolean;
  photoUrl?: string;
  lastLogin?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

export interface MemberTransactionRecord {
  id: string;
  type: string;
  category?: string;
  amount: number | string;
  description?: string;
  account?: string;
  targetAccount?: string;
  paymentMethod?: string;
  reference?: string;
  status?: string;
  date?: string;
  timestamp: string;
  month?: string;
  cycle?: string;
  breakdown?: Record<string, any>;
  [key: string]: any;
}

export interface LoanRecord {
  id: string;
  memberId: string;
  memberName: string;
  memberEmail?: string;
  department?: string;
  loanType: string;
  amount: number;
  principal?: number;
  approvedAmount?: number;
  tenureMonths: number;
  interestRate?: number;
  monthlyRepayment: number;
  totalRepayable?: number;
  amountRepaid?: number;
  outstandingBalance?: number;
  purpose?: string;
  guarantor1?: string;
  guarantor2?: string;
  status: string;
  stage?: string;
  appliedDate?: string;
  createdAt: string;
  updatedAt?: string;
  disbursedDate?: string;
  reviewedBy?: string;
  reviewNotes?: string;
  [key: string]: any;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  actor?: string;
  performedBy?: string;
  userName?: string;
  staffId?: string;
  memberId?: string;
  role?: string;
  status?: string;
  details?: string;
  timestamp: string;
  userAgent?: string;
  meta?: Record<string, any>;
  [key: string]: any;
}

export interface ProfilePhotoRecord {
  dataUrl: string;
  updatedAt: string;
  updatedBy?: string;
}

export const normalizeClean = (str: string): string =>
  (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const SEEDED_STAFF: StaffRecord[] = [];

const SEEDED_MEMBERS: MemberRecord[] = [];

const SEEDED_TRANSACTIONS: Record<string, MemberTransactionRecord[]> = {};

const SEEDED_LOANS: LoanRecord[] = [];

const SEEDED_AUDIT_LOGS: AuditLogRecord[] = [];

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[frontendStore] Failed to persist ${key}:`, err);
  }
}

export function notifyStoreUpdated(collection: StoreCollectionName): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT, { detail: { collection } }));
}

export function notifyAuthChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_CHANGED_EVENT));
}

export function subscribeStore(
  collections: StoreCollectionName | StoreCollectionName[],
  callback: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const list = Array.isArray(collections) ? collections : [collections];

  const handleStoreEvent = (e: Event) => {
    const ce = e as CustomEvent<{ collection?: StoreCollectionName }>;
    if (!ce.detail?.collection || list.includes(ce.detail.collection)) {
      callback();
    }
  };

  const handleStorageEvent = () => {
    callback();
  };

  window.addEventListener(STORE_UPDATED_EVENT, handleStoreEvent);
  window.addEventListener('storage', handleStorageEvent);
  return () => {
    window.removeEventListener(STORE_UPDATED_EVENT, handleStoreEvent);
    window.removeEventListener('storage', handleStorageEvent);
  };
}

export function subscribeAuth(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener(AUTH_CHANGED_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(AUTH_CHANGED_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  const keysToClear = [
    'zimco_token',
    'zimco_role',
    'zimco_id',
    'zimco_doc_id',
    'zimco_name',
    'zimco_email',
    'zimco_admin_auth',
    'zimco_officer_role',
    'zimco_cached_member_data',
    'zimco_cached_admin_data',
    'zimco_must_change_password',
    'zimco_logged_in_with_default_password',
    'zimco_first_login_prompt_profile',
  ];
  keysToClear.forEach((k) => localStorage.removeItem(k));
  notifyAuthChanged();
}

export function getCurrentSession() {
  if (typeof window === 'undefined') {
    return {
      token: null,
      role: null,
      id: null,
      docId: null,
      name: null,
      email: null,
      isAuthenticated: false,
      isStaff: false,
      isMember: false,
    };
  }
  const token = localStorage.getItem('zimco_token');
  const role = localStorage.getItem('zimco_role') || localStorage.getItem('zimco_officer_role');
  const id = localStorage.getItem('zimco_id');
  const docId = localStorage.getItem('zimco_doc_id') || id;
  const name = localStorage.getItem('zimco_name');
  const email = localStorage.getItem('zimco_email');
  const roleLower = (role || '').toLowerCase().trim();
  const isAuthenticated = Boolean(token && id);
  const isMember = isAuthenticated && roleLower === 'member';
  const isStaff = isAuthenticated && Boolean(roleLower) && roleLower !== 'member';

  return {
    token,
    role,
    id,
    docId,
    name,
    email,
    isAuthenticated,
    isStaff,
    isMember,
  };
}

function normalizeMember(raw: any): MemberRecord {
  const id = String(raw.id || raw.memberId || raw.docId || '').trim();
  const inv = Number(raw.investment ?? raw.investmentAmount ?? 0);
  const cp = Number(raw.commodityPurchase ?? raw.commoditySavings ?? 0);
  const mc = Number(raw.muslimCommunity ?? raw.muslimCommunitySavings ?? raw.muslimSavings ?? 0);
  const loans = Number(raw.outstandingLoans ?? raw.loanBalance ?? 0);
  return {
    ...raw,
    id,
    memberId: String(raw.memberId || id),
    docId: String(raw.docId || id),
    fullName: String(raw.fullName || raw.name || `Member ${id}`),
    email: String(raw.email || `member_${normalizeClean(id)}@zimco.org`).toLowerCase(),
    role: String(raw.role || 'member'),
    status: String(raw.status || 'active'),
    ordinarySavings: Number(raw.ordinarySavings || 0),
    specialSavings: Number(raw.specialSavings || 0),
    investment: inv,
    investmentAmount: inv,
    commodityPurchase: cp,
    commoditySavings: cp,
    muslimCommunity: mc,
    muslimCommunitySavings: mc,
    muslimSavings: mc,
    outstandingLoans: loans,
    loanBalance: loans,
  };
}

function ensureMembersInitialized(): MemberRecord[] {
  const existing = readJson<MemberRecord[] | null>(STORAGE_KEYS.MEMBERS, null);
  if (Array.isArray(existing) && existing.length > 0) {
    return existing.map(normalizeMember);
  }
  // Check legacy register if available
  const legacy = readJson<MemberRecord[] | null>(STORAGE_KEYS.LEGACY_MEMBERS_REGISTER, null);
  const seed = Array.isArray(legacy) && legacy.length > 0
    ? legacy.filter(m => !m.isStaff && (!m.role || m.role === 'member')).map(normalizeMember)
    : SEEDED_MEMBERS.map(normalizeMember);

  writeJson(STORAGE_KEYS.MEMBERS, seed);
  writeJson(STORAGE_KEYS.LEGACY_MEMBERS_REGISTER, seed);
  return seed;
}

function ensureStaffInitialized(): StaffRecord[] {
  const existing = readJson<StaffRecord[] | null>(STORAGE_KEYS.STAFF, null);
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  writeJson(STORAGE_KEYS.STAFF, SEEDED_STAFF);
  return SEEDED_STAFF;
}

function ensureLoansInitialized(): LoanRecord[] {
  const existing = readJson<LoanRecord[] | null>(STORAGE_KEYS.LOANS, null);
  if (Array.isArray(existing)) {
    return existing;
  }
  writeJson(STORAGE_KEYS.LOANS, SEEDED_LOANS);
  return SEEDED_LOANS;
}

function ensureAuditLogsInitialized(): AuditLogRecord[] {
  const existing = readJson<AuditLogRecord[] | null>(STORAGE_KEYS.AUDIT_LOGS, null);
  if (Array.isArray(existing)) {
    return existing;
  }
  writeJson(STORAGE_KEYS.AUDIT_LOGS, SEEDED_AUDIT_LOGS);
  return SEEDED_AUDIT_LOGS;
}

export const frontendStore = {
  // ---------------- MEMBERS ----------------
  getMembers(): MemberRecord[] {
    return ensureMembersInitialized().filter((m) => !m.isStaff && (m.role || 'member').toLowerCase() === 'member');
  },

  findMember(identifier: string): MemberRecord | null {
    const clean = (identifier || '').trim();
    if (!clean) return null;
    const upper = clean.toUpperCase();
    const lower = clean.toLowerCase();
    const alpha = normalizeClean(clean);

    const list = ensureMembersInitialized();
    const candidates: Array<{ member: MemberRecord; score: number }> = [];

    for (const m of list) {
      if (m.isStaff || (m.role && m.role.toLowerCase() !== 'member')) continue;
      const mId = (m.id || '').toUpperCase();
      const mMemberId = (m.memberId || '').toUpperCase();
      const mDocId = (m.docId || '').toUpperCase();
      const mStaff = (m.staffId || m.payrollNo || '').toUpperCase();
      const mEmail = (m.email || '').toLowerCase();
      const mName = (m.fullName || m.name || '').trim();
      const mAlphaId = normalizeClean(mId || mMemberId);
      const mAlphaName = normalizeClean(mName);

      const exactIdMatch =
        mId === upper ||
        mMemberId === upper ||
        mDocId === upper ||
        (mStaff && mStaff === upper) ||
        (alpha && (mAlphaId === alpha || normalizeClean(mStaff) === alpha));

      const exactEmailMatch = lower.includes('@') && mEmail === lower;

      const nameMatch =
        Boolean(mName) &&
        (mName.toLowerCase() === lower ||
          (alpha.length >= 6 && mAlphaName && (mAlphaName === alpha || mAlphaName.includes(alpha))));

      if (exactIdMatch || exactEmailMatch || nameMatch) {
        let score = 0;
        if (exactIdMatch) score += 50;
        if (exactEmailMatch) score += 45;
        if (Number(m.ordinarySavings || 0) > 0) score += 15;
        if (Array.isArray(m.monthlySavingsRecords) && m.monthlySavingsRecords.length > 0) score += 20;
        candidates.push({ member: m, score });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].member;
  },

  upsertMember(idOrPartial: string, partial: Partial<MemberRecord>): MemberRecord {
    const cleanId = String(idOrPartial || partial.id || partial.memberId || partial.docId || '').trim();
    const list = ensureMembersInitialized();
    const alpha = normalizeClean(cleanId);
    const idx = list.findIndex(
      (m) =>
        m.id.toUpperCase() === cleanId.toUpperCase() ||
        m.memberId.toUpperCase() === cleanId.toUpperCase() ||
        (m.docId && m.docId.toUpperCase() === cleanId.toUpperCase()) ||
        (alpha && normalizeClean(m.id) === alpha)
    );

    const now = new Date().toISOString();
    let updated: MemberRecord;

    if (idx >= 0) {
      updated = normalizeMember({
        ...list[idx],
        ...partial,
        id: list[idx].id || cleanId,
        updatedAt: now,
      });
      list[idx] = updated;
    } else {
      updated = normalizeMember({
        id: cleanId,
        memberId: cleanId,
        docId: cleanId,
        role: 'member',
        status: 'active',
        createdAt: now,
        updatedAt: now,
        ...partial,
      });
      list.unshift(updated);
    }

    writeJson(STORAGE_KEYS.MEMBERS, list);
    writeJson(STORAGE_KEYS.LEGACY_MEMBERS_REGISTER, list);
    notifyStoreUpdated('members');
    return updated;
  },

  upsertMembersBulk(items: Array<{ id: string; data: Partial<MemberRecord> }>): MemberRecord[] {
    const list = ensureMembersInitialized();
    const now = new Date().toISOString();
    const updatedRecords: MemberRecord[] = [];

    for (const item of items) {
      const cleanId = String(item.id || item.data.id || item.data.memberId || '').trim();
      if (!cleanId) continue;
      const alpha = normalizeClean(cleanId);
      const idx = list.findIndex(
        (m) =>
          m.id.toUpperCase() === cleanId.toUpperCase() ||
          m.memberId.toUpperCase() === cleanId.toUpperCase() ||
          (alpha && normalizeClean(m.id) === alpha)
      );

      if (idx >= 0) {
        const merged = normalizeMember({
          ...list[idx],
          ...item.data,
          id: list[idx].id || cleanId,
          updatedAt: now,
        });
        list[idx] = merged;
        updatedRecords.push(merged);
      } else {
        const created = normalizeMember({
          id: cleanId,
          memberId: cleanId,
          docId: cleanId,
          role: 'member',
          status: 'active',
          createdAt: now,
          updatedAt: now,
          ...item.data,
        });
        list.push(created);
        updatedRecords.push(created);
      }
    }

    writeJson(STORAGE_KEYS.MEMBERS, list);
    writeJson(STORAGE_KEYS.LEGACY_MEMBERS_REGISTER, list);
    notifyStoreUpdated('members');
    return updatedRecords;
  },

  deleteMember(id: string): void {
    const upper = (id || '').trim().toUpperCase();
    const list = ensureMembersInitialized().filter(
      (m) =>
        m.id.toUpperCase() !== upper &&
        m.memberId.toUpperCase() !== upper &&
        (m.docId || '').toUpperCase() !== upper
    );
    writeJson(STORAGE_KEYS.MEMBERS, list);
    writeJson(STORAGE_KEYS.LEGACY_MEMBERS_REGISTER, list);
    notifyStoreUpdated('members');
  },

  // ---------------- MEMBER TRANSACTIONS ----------------
  getMemberTransactions(memberId: string): MemberTransactionRecord[] {
    const cleanId = (memberId || '').trim().toUpperCase();
    if (!cleanId) return [];
    const stored = readJson<Record<string, MemberTransactionRecord[]> | null>(STORAGE_KEYS.TRANSACTIONS, null);
    const map = stored ?? SEEDED_TRANSACTIONS;
    if (!stored) writeJson(STORAGE_KEYS.TRANSACTIONS, map);

    const direct = map[cleanId] || map[memberId] || [];
    return [...direct].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },

  addMemberTransaction(memberId: string, tx: Partial<MemberTransactionRecord> & Record<string, any>): MemberTransactionRecord {
    const cleanId = (memberId || '').trim().toUpperCase();
    const stored = readJson<Record<string, MemberTransactionRecord[]>>(STORAGE_KEYS.TRANSACTIONS, { ...SEEDED_TRANSACTIONS });
    const list = stored[cleanId] || stored[memberId] || [];
    const newTx: MemberTransactionRecord = {
      ...tx,
      id: tx.id || `TX-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      type: String(tx.type || 'credit'),
      amount: tx.amount ?? 0,
      timestamp: tx.timestamp || new Date().toISOString(),
    };
    stored[cleanId] = [newTx, ...list].slice(0, 200);
    writeJson(STORAGE_KEYS.TRANSACTIONS, stored);
    notifyStoreUpdated('transactions');
    return newTx;
  },

  // ---------------- MEMBER LOGIN LOGS ----------------
  getMemberLoginLogs(memberId: string): any[] {
    const cleanId = (memberId || '').trim().toUpperCase();
    const map = readJson<Record<string, any[]>>(STORAGE_KEYS.LOGIN_LOGS, {});
    return map[cleanId] || map[memberId] || [];
  },

  addMemberLoginLog(memberId: string, log: Record<string, any>): void {
    const cleanId = (memberId || '').trim().toUpperCase();
    if (!cleanId) return;
    const map = readJson<Record<string, any[]>>(STORAGE_KEYS.LOGIN_LOGS, {});
    const existing = map[cleanId] || [];
    map[cleanId] = [
      {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toISOString(),
        ...log,
      },
      ...existing,
    ].slice(0, 50);
    writeJson(STORAGE_KEYS.LOGIN_LOGS, map);
    notifyStoreUpdated('loginLogs');
  },

  // ---------------- STAFF ----------------
  getStaffList(): StaffRecord[] {
    return ensureStaffInitialized();
  },

  findStaff(identifier: string): StaffRecord | null {
    const clean = (identifier || '').trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();
    const upper = clean.toUpperCase();
    const list = ensureStaffInitialized();

    for (const s of list) {
      const sId = (s.staffId || s.id || '').toUpperCase();
      const sUid = (s.uid || '').toLowerCase();
      const sEmail = (s.email || '').toLowerCase();
      const sName = (s.fullName || s.name || '').toLowerCase();
      if (
        sId === upper ||
        sUid === lower ||
        sEmail === lower ||
        (lower.length >= 3 && (sName === lower || sName.includes(lower))) ||
        (lower === 'admin' && sId === 'ADMIN') ||
        (lower === 'bursary' && (sId === 'BUR-2026-571' || sId === 'BUR-001')) ||
        ((lower === 'loan' || lower === 'loans') && (sId === 'LOAN_01' || sId === 'LOA-001')) ||
        (lower === 'stock' && sId === 'STK-001') ||
        (lower === 'staff' && (sId === 'STF-649' || sId === 'STF-001')) ||
        (lower === 'audit' && sId === 'AUD-001')
      ) {
        return s;
      }
    }
    return null;
  },

  upsertStaff(id: string, data: Partial<StaffRecord>): StaffRecord {
    const cleanId = (id || data.staffId || data.id || '').trim().toUpperCase();
    const list = ensureStaffInitialized();
    const emailLower = (data.email || '').toLowerCase().trim();
    const idx = list.findIndex(
      (s) =>
        s.staffId.toUpperCase() === cleanId ||
        s.id.toUpperCase() === cleanId ||
        (emailLower && s.email.toLowerCase() === emailLower)
    );
    const now = new Date().toISOString();
    let result: StaffRecord;
    if (idx >= 0) {
      result = {
        ...list[idx],
        ...data,
        id: list[idx].id || cleanId,
        staffId: list[idx].staffId || cleanId,
        updatedAt: now,
      };
      list[idx] = result;
    } else {
      result = {
        id: cleanId,
        staffId: cleanId,
        fullName: data.fullName || data.name || `Staff Officer (${cleanId})`,
        email: emailLower || `${cleanId.toLowerCase()}@zimco.org`,
        role: data.role || 'Staff',
        status: data.status || 'active',
        isStaff: true,
        createdAt: now,
        updatedAt: now,
        ...data,
      };
      list.unshift(result);
    }
    writeJson(STORAGE_KEYS.STAFF, list);
    notifyStoreUpdated('staff');
    return result;
  },

  deleteStaff(id: string): void {
    const clean = (id || '').trim().toUpperCase();
    const list = ensureStaffInitialized().filter(
      (s) => s.staffId.toUpperCase() !== clean && s.id.toUpperCase() !== clean && s.email.toUpperCase() !== clean
    );
    writeJson(STORAGE_KEYS.STAFF, list);
    notifyStoreUpdated('staff');
  },

  // ---------------- LOANS ----------------
  getLoans(): LoanRecord[] {
    return [...ensureLoansInitialized()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  addLoan(loan: Partial<LoanRecord> & Record<string, any>): LoanRecord {
    const list = ensureLoansInitialized();
    const now = new Date().toISOString();
    const record: LoanRecord = {
      ...loan,
      id: loan.id || `LN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      memberId: String(loan.memberId || ''),
      memberName: String(loan.memberName || 'Cooperative Member'),
      loanType: String(loan.loanType || 'Regular Loan'),
      amount: Number(loan.amount ?? loan.amountApproved ?? loan.principal ?? 0),
      tenureMonths: Number(loan.tenureMonths ?? loan.validityPeriod ?? 12),
      monthlyRepayment: Number(loan.monthlyRepayment ?? loan.monthlyRemittance ?? 0),
      status: String(loan.status || 'pending'),
      createdAt: loan.createdAt || now,
      updatedAt: now,
    };
    const next = [record, ...list];
    writeJson(STORAGE_KEYS.LOANS, next);
    notifyStoreUpdated('loans');
    return record;
  },

  updateLoan(id: string, partial: Partial<LoanRecord>): LoanRecord | null {
    const list = ensureLoansInitialized();
    const idx = list.findIndex((l) => l.id === id);
    if (idx < 0) return null;
    const updated: LoanRecord = {
      ...list[idx],
      ...partial,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    writeJson(STORAGE_KEYS.LOANS, list);
    notifyStoreUpdated('loans');
    return updated;
  },

  deleteLoan(id: string): void {
    const next = ensureLoansInitialized().filter((l) => l.id !== id);
    writeJson(STORAGE_KEYS.LOANS, next);
    notifyStoreUpdated('loans');
  },

  // ---------------- AUDIT LOGS ----------------
  getAuditLogs(): AuditLogRecord[] {
    return [...ensureAuditLogsInitialized()].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  },

  addAuditLog(entry: Partial<AuditLogRecord> & Record<string, any>): AuditLogRecord {
    const list = ensureAuditLogsInitialized();
    const newEntry: AuditLogRecord = {
      ...entry,
      id: entry.id || `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      action: String(entry.action || 'SYSTEM_EVENT'),
      timestamp: entry.timestamp || new Date().toISOString(),
    };
    const next = [newEntry, ...list].slice(0, 500);
    writeJson(STORAGE_KEYS.AUDIT_LOGS, next);
    notifyStoreUpdated('auditLogs');
    return newEntry;
  },

  // ---------------- IMPORT BATCHES ----------------
  getImportBatches(): any[] {
    return readJson<any[]>(STORAGE_KEYS.IMPORT_BATCHES, []);
  },

  saveImportBatch(batch: any): void {
    const list = this.getImportBatches();
    const filtered = list.filter((b: any) => b.id !== batch.id && b.batchId !== batch.id);
    writeJson(STORAGE_KEYS.IMPORT_BATCHES, [batch, ...filtered]);
    notifyStoreUpdated('importBatches');
  },

  deleteImportBatch(batchId: string): void {
    const list = this.getImportBatches().filter((b: any) => b.id !== batchId && b.batchId !== batchId);
    writeJson(STORAGE_KEYS.IMPORT_BATCHES, list);
    notifyStoreUpdated('importBatches');
  },

  // ---------------- STOCK & COMMODITIES ----------------
  getStockArrivals(): any[] {
    return readJson<any[]>(STORAGE_KEYS.STOCK_ARRIVALS, []);
  },

  addStockArrival(arrival: any): any {
    const list = this.getStockArrivals();
    const entry = {
      id: arrival.id || `ARR-${Date.now()}`,
      timestamp: arrival.timestamp || new Date().toISOString(),
      ...arrival,
    };
    writeJson(STORAGE_KEYS.STOCK_ARRIVALS, [entry, ...list]);
    notifyStoreUpdated('stockArrivals');
    return entry;
  },

  getCommoditySales(): any[] {
    return readJson<any[]>(STORAGE_KEYS.COMMODITY_SALES, []);
  },

  addCommoditySale(sale: any): any {
    const list = this.getCommoditySales();
    const entry = {
      id: sale.id || `SAL-${Date.now()}`,
      timestamp: sale.timestamp || new Date().toISOString(),
      ...sale,
    };
    writeJson(STORAGE_KEYS.COMMODITY_SALES, [entry, ...list]);
    notifyStoreUpdated('commoditySales');
    return entry;
  },

  getCommodityOrders(): any[] {
    return readJson<any[]>(STORAGE_KEYS.COMMODITY_ORDERS, []);
  },

  addCommodityOrder(order: any): any {
    const list = this.getCommodityOrders();
    const entry = {
      id: order.id || `ORD-${Date.now()}`,
      createdAt: order.createdAt || new Date().toISOString(),
      ...order,
    };
    writeJson(STORAGE_KEYS.COMMODITY_ORDERS, [entry, ...list]);
    notifyStoreUpdated('commodityOrders');
    return entry;
  },

  updateCommodityOrder(id: string, partial: any): void {
    const list = this.getCommodityOrders().map((o: any) =>
      o.id === id ? { ...o, ...partial, updatedAt: new Date().toISOString() } : o
    );
    writeJson(STORAGE_KEYS.COMMODITY_ORDERS, list);
    notifyStoreUpdated('commodityOrders');
  },

  getItemRequests(): any[] {
    return readJson<any[]>(STORAGE_KEYS.ITEM_REQUESTS, []);
  },

  addItemRequest(req: any): any {
    const list = this.getItemRequests();
    const entry = {
      id: req.id || `REQ-${Date.now()}`,
      createdAt: req.createdAt || new Date().toISOString(),
      ...req,
    };
    writeJson(STORAGE_KEYS.ITEM_REQUESTS, [entry, ...list]);
    notifyStoreUpdated('itemRequests');
    return entry;
  },

  updateItemRequest(id: string, partial: any): void {
    const list = this.getItemRequests().map((r: any) =>
      r.id === id ? { ...r, ...partial, updatedAt: new Date().toISOString() } : r
    );
    writeJson(STORAGE_KEYS.ITEM_REQUESTS, list);
    notifyStoreUpdated('itemRequests');
  },

  // ---------------- PROFILE PHOTOS ----------------
  getProfilePhotoRecord(personId: string): ProfilePhotoRecord | null {
    const cleanId = (personId || '').trim();
    if (!cleanId) return null;
    const map = readJson<Record<string, ProfilePhotoRecord>>(STORAGE_KEYS.PROFILE_PHOTOS, {});
    return map[cleanId] || map[cleanId.toUpperCase()] || null;
  },

  saveProfilePhotoRecord(personId: string, dataUrl: string, updatedBy?: string): void {
    const cleanId = (personId || '').trim();
    if (!cleanId) return;
    const map = readJson<Record<string, ProfilePhotoRecord>>(STORAGE_KEYS.PROFILE_PHOTOS, {});
    map[cleanId] = {
      dataUrl,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy || cleanId,
    };
    writeJson(STORAGE_KEYS.PROFILE_PHOTOS, map);
    notifyStoreUpdated('profilePhotos');
  },

  deleteProfilePhotoRecord(personId: string): void {
    const cleanId = (personId || '').trim();
    if (!cleanId) return;
    const map = readJson<Record<string, ProfilePhotoRecord>>(STORAGE_KEYS.PROFILE_PHOTOS, {});
    delete map[cleanId];
    delete map[cleanId.toUpperCase()];
    writeJson(STORAGE_KEYS.PROFILE_PHOTOS, map);
    notifyStoreUpdated('profilePhotos');
  },
};
