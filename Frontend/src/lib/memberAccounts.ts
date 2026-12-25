export type ZimcoAccountKey =
  | 'ordinary_savings'
  | 'special_savings'
  | 'investment_pool'
  | 'muslim_community_balance'
  | 'outstanding_loans';

export type ZimcoAccountViewKey = 'os' | 'ss' | 'ia' | 'mca' | 'loans';

export type ZimcoRecordFieldKey =
  | 'ordinarySavings'
  | 'specialSavings'
  | 'investment'
  | 'muslimCommunity'
  | 'loanReimbursement';

export interface ZimcoAccountDefinition {
  key: ZimcoAccountKey;
  label: string;
  shortLabel: string;
  code: string;
  glCode: string;
  viewKey: ZimcoAccountViewKey;
  recordField: ZimcoRecordFieldKey;
  description: string;
  color: string;
  aliases: string[];
}

export interface ActiveMemberAccount extends ZimcoAccountDefinition {
  balance: number;
}

export const ZIMCO_CANONICAL_ACCOUNTS: readonly ZimcoAccountDefinition[] = [
  {
    key: 'ordinary_savings',
    label: 'Ordinary Savings',
    shortLabel: 'Ordinary (OS)',
    code: 'OS',
    glCode: 'GL-101',
    viewKey: 'os',
    recordField: 'ordinarySavings',
    description: 'Mandatory monthly payroll thrift contribution that establishes borrowing power and dividend shares.',
    color: '#059669',
    aliases: ['ordinary_savings', 'ordinarySavings', 'ordinary'],
  },
  {
    key: 'special_savings',
    label: 'Special Savings',
    shortLabel: 'Special (SS)',
    code: 'SS',
    glCode: 'GL-102',
    viewKey: 'ss',
    recordField: 'specialSavings',
    description: 'Voluntary target savings pool for personal milestones and liquidity.',
    color: '#062C22',
    aliases: ['special_savings', 'specialSavings', 'special'],
  },
  {
    key: 'investment_pool',
    label: 'Investment Account',
    shortLabel: 'Investment (IA)',
    code: 'IA',
    glCode: 'GL-201',
    viewKey: 'ia',
    recordField: 'investment',
    description: 'Long-term cooperative capital accumulation and commercial share participation.',
    color: '#047857',
    aliases: ['investment_pool', 'investmentPool', 'investment', 'investmentAmount', 'investmentEquity'],
  },
  {
    key: 'muslim_community_balance',
    label: 'Muslim Community',
    shortLabel: 'MCA Pool',
    code: 'MCA',
    glCode: 'GL-401',
    viewKey: 'mca',
    recordField: 'muslimCommunity',
    description: 'Non-interest ethical pool governed by profit-sharing principles.',
    color: '#064E3B',
    aliases: [
      'muslim_community_balance',
      'muslimCommunity',
      'muslimCommunitySavings',
      'muslimSavings',
      'muslimCommunityAccount',
    ],
  },
  {
    key: 'outstanding_loans',
    label: 'Loan Disbursement',
    shortLabel: 'Loan Repay',
    code: 'LR',
    glCode: 'GL-501',
    viewKey: 'loans',
    recordField: 'loanReimbursement',
    description: 'Active cooperative loan facility and monthly repayment balance.',
    color: '#B91C1C',
    aliases: ['outstanding_loans', 'outstandingLoans', 'activeLoan', 'loanReimbursement'],
  },
] as const;

function toPositiveNumber(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') return 0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

/**
 * Resolve a single canonical account balance from either a `member.savings` map
 * or a full member record (supports snake_case and camelCase keys).
 */
export function getAccountBalance(
  source: Record<string, any> | null | undefined,
  key: ZimcoAccountKey
): number {
  if (!source || typeof source !== 'object') return 0;
  const def = ZIMCO_CANONICAL_ACCOUNTS.find((a) => a.key === key);
  if (!def) return 0;

  const nestedSavings =
    source.savings && typeof source.savings === 'object' ? source.savings : null;

  for (const alias of def.aliases) {
    if (nestedSavings && nestedSavings[alias] !== undefined && nestedSavings[alias] !== null) {
      return toPositiveNumber(nestedSavings[alias]);
    }
    if (source[alias] !== undefined && source[alias] !== null) {
      return toPositiveNumber(source[alias]);
    }
  }

  return 0;
}

/**
 * Single source of truth for the Member UI:
 * Returns ONLY canonical ZIMCO accounts whose balance is strictly > 0.
 */
export function getActiveMemberAccounts(
  savings: Record<string, any> | null | undefined
): ActiveMemberAccount[] {
  if (!savings || typeof savings !== 'object') return [];

  return ZIMCO_CANONICAL_ACCOUNTS.map((def) => ({
    ...def,
    balance: getAccountBalance(savings, def.key),
  })).filter((account) => Number(account.balance) > 0);
}

/**
 * Returns only the savings sub-accounts (excludes outstanding_loans) with balance > 0.
 */
export function getActiveMemberSavingsAccounts(
  savings: Record<string, any> | null | undefined
): ActiveMemberAccount[] {
  return getActiveMemberAccounts(savings).filter((a) => a.key !== 'outstanding_loans');
}

/**
 * Returns canonical accounts visible in historical tables/slips:
 * visible when either current member balance > 0 OR period total > 0.
 */
export function getVisibleMemberAccounts(
  savings: Record<string, any> | null | undefined,
  periodTotals?: Partial<Record<ZimcoRecordFieldKey, number>>
): ActiveMemberAccount[] {
  return ZIMCO_CANONICAL_ACCOUNTS.map((def) => {
    const balance = getAccountBalance(savings, def.key);
    const periodTotal = toPositiveNumber(periodTotals?.[def.recordField]);
    return {
      ...def,
      balance,
      _periodTotal: periodTotal,
    };
  })
    .filter((a) => a.balance > 0 || a._periodTotal > 0)
    .map(({ _periodTotal, ...rest }) => rest);
}

/**
 * Checks whether a specific Member UI account route/tab key has an active (> 0) balance.
 */
export function isAccountViewActive(
  viewKey: ZimcoAccountViewKey,
  savings: Record<string, any> | null | undefined
): boolean {
  const def = ZIMCO_CANONICAL_ACCOUNTS.find((a) => a.viewKey === viewKey);
  if (!def) return false;
  return getAccountBalance(savings, def.key) > 0;
}

/**
 * Return the total combined balance across active savings accounts (excluding loans).
 */
export function getTotalActiveSavingsBalance(
  savings: Record<string, any> | null | undefined
): number {
  return getActiveMemberSavingsAccounts(savings).reduce((sum, acc) => sum + acc.balance, 0);
}
