export interface HistoricalMemberDeduction {
  sn: number;
  id: string;
  name: string;
  department?: string;
  ordinarySavings: number;
  specialSavings: number;
  investment: number;
  commodityPurchase: number;
  loanReimbursement: number;
  muslimCommunity: number;
  total: number;
  status?: string;
  isUnmatched?: boolean;
  matchNote?: string;
  remark?: string;
  reconciled?: boolean;
}

export interface UnmatchedMemberRecord {
  id: string;
  name: string;
  total: number;
  reason?: string;
  ordinarySavings?: number;
  specialSavings?: number;
  investment?: number;
  commodityPurchase?: number;
  loanReimbursement?: number;
  muslimCommunity?: number;
}

export interface ImportBatchRecord {
  batchId: string;
  month: number;
  year: number;
  monthName: string;
  cycleMonth: string; // kept for backwards-compatibility
  dateImported: string;
  dateFormatted: string;
  fileName: string;
  totalRecords: number;
  matchedCount: number;
  newProvisionedCount: number;
  unmatchedCount: number;
  totalDeductionsAmount: number;
  ordinarySavingsTotal: number;
  specialSavingsTotal: number;
  investmentTotal: number;
  commodityTotal: number;
  loanTotal: number;
  muslimCommunityTotal: number;
  members: HistoricalMemberDeduction[];
  unmatchedMembers?: UnmatchedMemberRecord[];
  createdAt: string;
  createdBy?: string;
}

export interface PushSummaryResult {
  totalProcessed: number;
  matchedCount: number;
  newProvisionedCount: number;
  unmatchedCount: number;
  month: number;
  year: number;
  monthName: string;
  cycleMonth: string;
  unmatchedRecords: UnmatchedMemberRecord[];
}
