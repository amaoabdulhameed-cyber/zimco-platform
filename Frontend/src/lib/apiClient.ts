import { frontendStore, MemberRecord } from './frontendStore';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function isBackendConfigured(): boolean {
  return Boolean(API_BASE_URL);
}

/** Converts a FastAPI MemberResponse or StaffResponse (snake_case) into the frontend's MemberRecord shape. */
export function mapBackendMemberToFrontend(raw: any): MemberRecord {
  const savings = raw.savings || {};
  const ordinary = Number(savings.ordinary_savings ?? raw.ordinarySavings ?? 0);
  const special = Number(savings.special_savings ?? raw.specialSavings ?? 0);
  const investment = Number(savings.investment_pool ?? raw.investment ?? 0);
  const commodity = Number(savings.commodity_purchase_balance ?? raw.commodityPurchase ?? 0);
  const muslim = Number(savings.muslim_community_balance ?? raw.muslimCommunity ?? 0);
  const loans = Number(savings.outstanding_loans ?? raw.outstandingLoans ?? 0);
  const normalizedRole = (raw.role || 'Member').toLowerCase();

  return {
    id: raw.id,
    memberId: raw.id,
    staffId: raw.id,
    fullName: raw.full_name || raw.fullName || raw.id,
    name: raw.full_name || raw.fullName || raw.id,
    email: raw.email,
    phone: raw.phone || '',
    altPhone: raw.alt_phone || raw.altPhone || '',
    address: raw.address || '',
    nextOfKinName: raw.next_of_kin_name || raw.nextOfKinName || '',
    nextOfKinRelationship: raw.next_of_kin_relationship || raw.nextOfKinRelationship || 'Spouse',
    nextOfKinPhone: raw.next_of_kin_phone || raw.nextOfKinPhone || '',
    nextOfKinEmail: raw.next_of_kin_email || raw.nextOfKinEmail || '',
    nextOfKinAddress: raw.next_of_kin_address || raw.nextOfKinAddress || '',
    notificationPreferences: (() => {
      try {
        return typeof raw.notification_preferences === 'string'
          ? JSON.parse(raw.notification_preferences)
          : (raw.notificationPreferences || { deductionAlerts: true, loanDecisions: true, orderUpdates: true, announcements: true });
      } catch {
        return { deductionAlerts: true, loanDecisions: true, orderUpdates: true, announcements: true };
      }
    })(),
    department: raw.department || '',
    role: normalizedRole,
    status: raw.is_active === false ? 'suspended' : 'active',
    isStaff:
      raw.account_type === 'staff' ||
      ['admin', 'dataadmin', 'bursary', 'bursaryofficer', 'loanofficer', 'stockmanager', 'auditor'].includes(
        normalizedRole
      ),
    ordinarySavings: ordinary,
    specialSavings: special,
    investment,
    investmentAmount: investment,
    commodityPurchase: commodity,
    commoditySavings: commodity,
    muslimCommunity: muslim,
    muslimCommunitySavings: muslim,
    muslimSavings: muslim,
    outstandingLoans: loans,
    loanBalance: loans,
    permissions: Array.isArray(raw.permissions) ? raw.permissions : undefined,
    createdAt: raw.created_at,
  };
}

export async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('Backend API URL is not configured (VITE_API_URL).');
  }

  const token = typeof window !== 'undefined' ? localStorage.getItem('zimco_token') : null;
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined' && localStorage.getItem('zimco_token')) {
      localStorage.removeItem('zimco_token');
      window.dispatchEvent(new Event('zimco:session-expired'));
    }
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const payload = await response.json();
      if (Array.isArray(payload?.detail)) {
        errorMessage = payload.detail.map((e: any) => e.msg || JSON.stringify(e)).join(', ');
      } else {
        errorMessage = payload?.detail || payload?.message || errorMessage;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function tryRemoteOrFallback<T>(
  remoteFn: () => Promise<T>,
  localFn: () => T
): Promise<T> {
  if (isBackendConfigured()) {
    return await remoteFn();
  }
  return localFn();
}

export const apiClient = {
  auth: {
    async setTransactionPin(currentPin: string | null, newPin: string) {
      return apiRequest<{ detail: string; has_transaction_pin: boolean }>('/api/auth/transaction-pin', {
        method: 'POST',
        body: JSON.stringify({
          current_pin: currentPin || null,
          new_pin: newPin,
        }),
      });
    },
    async verifyTransactionPin(pin: string) {
      return apiRequest<{ verified: boolean }>('/api/auth/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin }),
      });
    },
    async changePassword(currentPassword: string, newPassword: string) {
      return apiRequest<{ detail: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
    },
    /** Authenticates Members via /api/auth/login (accepts Member ID OR Email + Password). */
    async login(identifier: string, password: string): Promise<MemberRecord> {
      const tokenData = await apiRequest<{ access_token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      localStorage.setItem('zimco_token', tokenData.access_token);

      const profileRaw = await apiRequest('/api/auth/me');
      const mapped = mapBackendMemberToFrontend(profileRaw);
      frontendStore.upsertMember(mapped.id, mapped);
      return mapped;
    },

    /** Authenticates Staff via /api/auth/staff-login (accepts Role-Prefixed Staff ID OR Email + Password). */
    async staffLogin(identifier: string, password: string): Promise<MemberRecord> {
      const tokenData = await apiRequest<{ access_token: string }>('/api/auth/staff-login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      localStorage.setItem('zimco_token', tokenData.access_token);

      const profileRaw = await apiRequest('/api/auth/me');
      const mapped = mapBackendMemberToFrontend({ ...profileRaw, account_type: 'staff' });
      frontendStore.upsertStaff(mapped.id, {
        ...mapped,
        staffId: mapped.id,
        role: profileRaw.role,
      });
      return mapped;
    },

    async me(): Promise<MemberRecord> {
      const profileRaw = await apiRequest('/api/auth/me');
      const mapped = mapBackendMemberToFrontend(profileRaw);
      if (mapped.isStaff) {
        frontendStore.upsertStaff(mapped.id, {
          ...mapped,
          staffId: mapped.id,
          role: profileRaw.role,
        });
      } else {
        frontendStore.upsertMember(mapped.id, mapped);
      }
      return mapped;
    },

    async requestPasswordReset(identifier: string): Promise<{ email: string }> {
      const clean = identifier.trim();
      const member = frontendStore.findMember(clean);
      const staff = !member ? frontendStore.findStaff(clean) : null;
      const resolvedEmail =
        member?.email ||
        staff?.email ||
        (clean.includes('@') ? clean.toLowerCase() : `${clean.toLowerCase()}@zimco.org`);
      return { email: resolvedEmail };
    },
  },

  members: {
    async list(): Promise<MemberRecord[]> {
      const rawList = await apiRequest<any[]>('/api/members/');
      return rawList.map(mapBackendMemberToFrontend);
    },
    async getById(id: string): Promise<MemberRecord | null> {
      const raw = await apiRequest(`/api/members/${encodeURIComponent(id)}`);
      return mapBackendMemberToFrontend(raw);
    },
    async create(data: Record<string, any>): Promise<MemberRecord> {
      const created = await apiRequest('/api/members/', {
        method: 'POST',
        body: JSON.stringify({
          id: data.id || undefined,
          full_name: data.fullName,
          email: data.email || undefined,
          phone: data.phone || undefined,
          department: data.department || undefined,
          password: data.password || 'Password123',
          is_active: data.status !== 'suspended',
          ordinary_savings: Number(data.ordinarySavings || 0),
          special_savings: Number(data.specialSavings || 0),
          investment_pool: Number(data.investmentEquity || 0),
          commodity_purchase_balance: Number(data.commoditySavings || 0),
          muslim_community_balance: Number(data.muslimCommunityAccount || 0),
        }),
      });
      return mapBackendMemberToFrontend(created);
    },
    async upsert(id: string, data: Record<string, any>) {
      const payload: Record<string, any> = {};
      if (data.fullName !== undefined) payload.full_name = data.fullName;
      if (data.email !== undefined) payload.email = data.email;
      if (data.phone !== undefined) payload.phone = data.phone;
      if (data.altPhone !== undefined) payload.alt_phone = data.altPhone || null;
      if (data.alt_phone !== undefined) payload.alt_phone = data.alt_phone || null;
      if (data.address !== undefined) payload.address = data.address || null;
      if (data.nextOfKinName !== undefined) payload.next_of_kin_name = data.nextOfKinName || null;
      if (data.next_of_kin_name !== undefined) payload.next_of_kin_name = data.next_of_kin_name || null;
      if (data.nextOfKinRelationship !== undefined) payload.next_of_kin_relationship = data.nextOfKinRelationship || null;
      if (data.next_of_kin_relationship !== undefined) payload.next_of_kin_relationship = data.next_of_kin_relationship || null;
      if (data.nextOfKinPhone !== undefined) payload.next_of_kin_phone = data.nextOfKinPhone || null;
      if (data.next_of_kin_phone !== undefined) payload.next_of_kin_phone = data.next_of_kin_phone || null;
      if (data.nextOfKinEmail !== undefined) payload.next_of_kin_email = data.nextOfKinEmail || null;
      if (data.next_of_kin_email !== undefined) payload.next_of_kin_email = data.next_of_kin_email || null;
      if (data.nextOfKinAddress !== undefined) payload.next_of_kin_address = data.nextOfKinAddress || null;
      if (data.next_of_kin_address !== undefined) payload.next_of_kin_address = data.next_of_kin_address || null;
      if (data.notificationPreferences !== undefined) {
        payload.notification_preferences = typeof data.notificationPreferences === 'string'
          ? data.notificationPreferences
          : JSON.stringify(data.notificationPreferences);
      }
      if (data.department !== undefined) payload.department = data.department;
      if (data.status !== undefined) payload.is_active = data.status !== 'suspended';
      const updated = await apiRequest(`/api/members/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return mapBackendMemberToFrontend(updated);
    },
    async adjustSavings(
      id: string,
      accountType: 'ordinary_savings' | 'special_savings' | 'investment_pool' | 'commodity_purchase_balance' | 'muslim_community_balance',
      amount: number,
      transactionType: 'deposit' | 'withdrawal',
      narration?: string
    ) {
      return apiRequest<any>(`/api/members/${encodeURIComponent(id)}/savings/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          account_type: accountType,
          amount: Number(amount),
          transaction_type: transactionType,
          narration: narration || undefined,
        }),
      });
    },
  },

  loans: {
    async list() {
      return apiRequest<any[]>('/api/loans/');
    },
    async listMine() {
      return apiRequest<any[]>('/api/loans/my');
    },
    async create(payload: Record<string, any>) {
      return apiRequest<any>('/api/loans/apply', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payload.amount),
          duration_months: Number(payload.duration_months || payload.durationMonths || 12),
          purpose: payload.purpose || 'Cooperative Loan Request',
        }),
      });
    },
    async update(id: string | number, payload: Record<string, any>) {
      return apiRequest<any>(`/api/loans/${encodeURIComponent(String(id))}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: payload.status,
          review_comments: payload.review_comments || payload.reviewComments || '',
        }),
      });
    },
  },

  deductions: {
    async list(cyclePeriod?: string) {
      const qs = cyclePeriod ? `?cycle_period=${encodeURIComponent(cyclePeriod)}` : '';
      return apiRequest<any[]>(`/api/bursary/deductions${qs}`);
    },
  },

  bursary: {
    async pushBulkDeductions(items: Array<{ id: string; data: Record<string, any> }>, cyclePeriod = 'Current Cycle') {
      const records = items.map((item) => ({
        member_id: item.id.toUpperCase(),
        ordinary_savings_allocated: Number(item.data.ordinarySavings || 0),
        special_savings_allocated: Number(item.data.specialSavings || 0),
        investment_allocated: Number(item.data.investment || 0),
        commodity_purchase_deduction: Number(item.data.commodityPurchase || 0),
        muslim_community_allocated: Number(item.data.muslimCommunity || 0),
        loan_repayment_deduction: Number(item.data.loanReimbursement || 0),
      }));
      await apiRequest('/api/bursary/deductions/stage', {
        method: 'POST',
        body: JSON.stringify({ cycle_period: cyclePeriod, records }),
      });
      return apiRequest(`/api/bursary/deductions/post/${encodeURIComponent(cyclePeriod)}`, {
        method: 'POST',
      });
    },

    async editDeductionRecord(recordId: number, updates: Record<string, any>) {
      return apiRequest(`/api/bursary/deductions/${recordId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    },

    async uploadExcel(file: File) {
      const formData = new FormData();
      formData.append('file', file);
      return apiRequest('/api/bursary/import-excel', {
        method: 'POST',
        body: formData,
      });
    },
  },

  staff: {
    async list() {
      const rawList = await apiRequest<any[]>('/api/staff/');
      const toUiRole = (r: string) =>
        r === 'DataAdmin' ? 'Data Admin' :
        r === 'LoanOfficer' ? 'Loan Officer' :
        r === 'StockManager' ? 'Stock Manager' : r;
      return rawList.map((s) => ({
        id: s.id,
        staffId: s.id,
        fullName: s.full_name,
        email: s.email,
        phone: s.phone || '',
        department: s.department || '',
        role: toUiRole(s.role),
        status: s.is_active ? 'active' : 'suspended',
        createdAt: s.created_at,
        lastLogin: s.last_login,
        isStaff: true,
      }));
    },
    async create(payload: {
      id?: string;
      fullName: string;
      email: string;
      phone?: string;
      department?: string;
      role: string;
      password: string;
    }) {
      const toBackendRole = (r: string) => r.replace(/\s+/g, '');
      return apiRequest<any>('/api/staff/', {
        method: 'POST',
        body: JSON.stringify({
          id: payload.id?.trim() || undefined,
          full_name: payload.fullName,
          email: payload.email,
          phone: payload.phone || null,
          department: payload.department || null,
          role: toBackendRole(payload.role),
          password: payload.password,
        }),
      });
    },
    async upsert(id: string, data: Record<string, any>) {
      const toBackendRole = (r: string) => r.replace(/\s+/g, '');
      const payload: Record<string, any> = {};
      if (data.fullName !== undefined) payload.full_name = data.fullName;
      if (data.phone !== undefined) payload.phone = data.phone;
      if (data.department !== undefined) payload.department = data.department;
      if (data.role !== undefined) payload.role = toBackendRole(data.role);
      if (data.status !== undefined) payload.is_active = data.status !== 'suspended';
      if (data.newPassword) payload.new_password = data.newPassword;
      return apiRequest<any>(`/api/staff/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
  },


  
  audit: {
    async list(limit = 250) {
      return tryRemoteOrFallback(
        () => apiRequest(`/api/bursary/audit-logs?limit=${limit}`),
        () => frontendStore.getAuditLogs()
      );
    },
    async log(entry: Record<string, any>) {
      frontendStore.addAuditLog(entry as any);
      if (isBackendConfigured()) {
        try {
          await apiRequest('/api/bursary/audit-logs', {
            method: 'POST',
            body: JSON.stringify(entry),
          });
        } catch (err) {
          console.warn('[apiClient] Failed to persist remote audit log:', err);
        }
      }
    },
  },
};