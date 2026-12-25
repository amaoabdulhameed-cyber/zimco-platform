import type { SearchableSelectOption } from '../components/shared/SearchableSelect';

export const STANDARD_LASUED_DEPARTMENTS: string[] = [
  'Administration',
  'Bursary',
  'College of Applied Sciences (COAS)',
  'College of Humanities Education (COHED)',
  'College of Information and Technology Education (COITED)',
  'College of Management and Social Sciences Education (COMSSED)',
  'College of Science Education (COSED)',
  'College of Specialized and Professional Education (COSPED)',
  'College of Vocational and Entrepreneurship Education (COVED)',
  'Computer Science',
  'Economics',
  'Education',
  'Engineering',
  'Finance',
  'Health Services',
  'Human Resources',
  'ICT Directorate',
  'Library Services',
  'Mathematics',
  'Operations',
  'Physical Planning & Works',
  'Registry',
  'Security Unit',
  'Student Affairs',
  'Vice-Chancellor Office',
];

export const ZIMCO_ACCOUNT_OPTIONS: SearchableSelectOption[] = [
  { value: 'Ordinary Savings', label: 'Ordinary Savings', sublabel: 'OS • Mandatory thrift account' },
  { value: 'Special Savings', label: 'Special Savings', sublabel: 'SS • Voluntary target savings' },
  { value: 'Investment Account', label: 'Investment Account', sublabel: 'IA • Capital growth fund' },
  { value: 'Muslim Community', label: 'Muslim Community', sublabel: 'MCA • Non-interest pool' },
  { value: 'Loan Disbursement', label: 'Loan Disbursement', sublabel: 'LR • Credit facility repayment' },
];

export const COOPERATIVE_LOAN_PURPOSES: SearchableSelectOption[] = [
  { value: 'Education / Tuition', label: 'Education / Tuition' },
  { value: 'Housing / Rent', label: 'Housing / Rent' },
  { value: 'Medical Emergency', label: 'Medical Emergency' },
  { value: 'Household / Welfare', label: 'Household / Welfare' },
  { value: 'Business / Investment', label: 'Business / Investment' },
  { value: 'Asset Purchase', label: 'Asset Purchase' },
  { value: 'Other', label: 'Other' },
];

export const LOAN_DURATION_OPTIONS: SearchableSelectOption[] = [
  { value: '3', label: '3 Months', sublabel: 'Short-term' },
  { value: '6', label: '6 Months', sublabel: 'Standard' },
  { value: '10', label: '10 Months', sublabel: 'Extended' },
  { value: '12', label: '12 Months', sublabel: '1 Year' },
  { value: '18', label: '18 Months', sublabel: 'Medium-term' },
  { value: '24', label: '24 Months', sublabel: '2 Years' },
];

/** Merge unique existing departments from records with standard LASUED departments. */
export function buildDepartmentOptions(existingDepartments: (string | undefined | null)[]): SearchableSelectOption[] {
  const seen = new Set<string>();
  const merged: string[] = [];

  const add = (raw?: string | null) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(clean);
  };

  existingDepartments.forEach(add);
  STANDARD_LASUED_DEPARTMENTS.forEach(add);

  return merged
    .sort((a, b) => a.localeCompare(b))
    .map((dept) => ({ value: dept, label: dept }));
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Generate recent and upcoming monthly payroll cycle labels (e.g. "December 2026"). */
export function buildCycleOptions(
  existingCycles: (string | undefined | null)[] = [],
  monthsBack = 12,
  monthsForward = 3
): SearchableSelectOption[] {
  const seen = new Set<string>();
  const list: SearchableSelectOption[] = [];

  const add = (raw?: string | null, badge?: string) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ value: clean, label: clean, ...(badge ? { badge } : {}) });
  };

  existingCycles.forEach((c) => add(c, 'Recorded'));

  const now = new Date();
  for (let offset = monthsForward; offset >= -monthsBack; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const label = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    add(label, offset === 0 ? 'Current' : undefined);
  }

  return list;
}

/** Build member lookup options from any array of member objects. */
export function buildMemberOptions(members: any[], valueField: 'id' | 'docId' | 'name' = 'id'): SearchableSelectOption[] {
  const seen = new Set<string>();
  const options: SearchableSelectOption[] = [];

  for (const m of members) {
    const id = String(m.id || m.memberId || m.docId || '').trim();
    const docId = String(m.docId || id).trim();
    const name = String(m.fullName || m.name || id || 'Member').trim();
    const dept = String(m.department || '').trim();
    const status = String(m.status || '').trim();
    const val = valueField === 'docId' ? docId : valueField === 'name' ? name : id;
    if (!val || seen.has(val)) continue;
    seen.add(val);
    options.push({
      value: val,
      label: name,
      sublabel: id || undefined,
      badge: dept || status || undefined,
    });
  }

  return options;
}
