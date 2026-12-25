import type { SupportTicketCategory, SupportTicketStatus } from '../lib/supportTickets';

export type PlaybookCategory =
  | 'Savings & Balances'
  | 'Monthly Deductions'
  | 'Loans'
  | 'Account Access'
  | 'Profile & Other';

export interface SupportPlaybook {
  id: string;
  title: string;
  category: PlaybookCategory;
  steps: string[];
  quickReply: string;
  suggestedStatus: Exclude<SupportTicketStatus, 'Open'>;
}

export const SUPPORT_PLAYBOOKS: SupportPlaybook[] = [
  // Savings & Balances
  {
    id: 'pb-zero-balance',
    title: 'Account balance shows ₦0 or missing account tile',
    category: 'Savings & Balances',
    steps: [
      'Confirm the member record exists and check whether any Bursary deduction batch has been posted for their Member ID.',
      'Check if the optional account (Special Savings, Investment, or Muslim Community) currently has a ₦0 balance (zero-balance accounts stay hidden until funded).',
      'Compare the last posted month in Member Database against the latest approved payroll import.',
      'If a posting is pending, note the expected payroll cycle before replying.',
    ],
    quickReply:
      'Hello {{member_name}}, thank you for contacting ZIMCO Support (Ref: {{ticket_id}}). Accounts show ₦0 until a Bursary deduction batch is posted, and optional accounts remain hidden while their balance is ₦0. We have reviewed your account status and will keep you updated as soon as the next monthly posting is completed.',
    suggestedStatus: 'Waiting for Member',
  },
  {
    id: 'pb-balance-discrepancy',
    title: 'Balance discrepancy after recent contribution',
    category: 'Savings & Balances',
    steps: [
      'Ask the member for the exact month and expected amount in question.',
      'Cross-check the Ordinary Savings, Special Savings, Investment, and Muslim Community totals in the member ledger.',
      'Verify whether any part of the monthly deduction was allocated toward Loan Reimbursement.',
      'Escalate verified variances to the Bursary Officer with an internal note before sending the final update.',
    ],
    quickReply:
      'Hello {{member_name}}, thank you for flagging this regarding your balance (Ref: {{ticket_id}}). We are currently cross-checking your posted contributions and allocations with the Bursary desk. Please let us know if you have a specific payroll month or payment receipt you would like us to verify alongside our review.',
    suggestedStatus: 'In Progress',
  },

  // Monthly Deductions
  {
    id: 'pb-missing-deduction-slip',
    title: 'Cannot locate monthly deduction slip or breakdown',
    category: 'Monthly Deductions',
    steps: [
      'Verify the requested month has been finalized and imported under Bursary Records.',
      'Confirm the member ID matches the payroll identifier used in the imported spreadsheet.',
      'Guide the member to Overview / Passbook in the Member Portal to view and export monthly statements.',
    ],
    quickReply:
      'Hello {{member_name}}, regarding your monthly deduction slip request (Ref: {{ticket_id}}), you can view each posted breakdown inside the Member Portal under your Passbook / Savings view and export it as a PDF. If a specific month is missing from your list, please reply with the month and year so we can verify it with Bursary.',
    suggestedStatus: 'Resolved',
  },
  {
    id: 'pb-deduction-split',
    title: 'Question about monthly deduction split or amount',
    category: 'Monthly Deductions',
    steps: [
      'Open the latest monthly deduction batch for the member and inspect Ordinary, Special, Investment, Loan Reimbursement, and Muslim Community amounts.',
      'Check whether the sum equals the total deducted amount on the payroll sheet.',
      'Record any mismatch as an internal note for Bursary review before issuing a public reply.',
    ],
    quickReply:
      'Hello {{member_name}}, thank you for writing about your monthly deduction allocation (Ref: {{ticket_id}}). We have pulled your latest posted deduction record and are confirming the line-by-line split with our Bursary team. We will share the confirmed breakdown here once verified.',
    suggestedStatus: 'In Progress',
  },

  // Loans
  {
    id: 'pb-loan-review-timeline',
    title: 'Inquiry about loan review status or timeline',
    category: 'Loans',
    steps: [
      'Check the Loans dashboard for the member’s current application stage (Submitted, Guarantor Check, Review, Approved, or Active).',
      'Confirm whether both guarantors have been verified and eligibility checks are complete.',
      'Avoid promising approval dates; communicate the standard 2–5 business day review window after guarantor confirmation.',
    ],
    quickReply:
      'Hello {{member_name}}, thank you for checking on your cooperative loan inquiry (Ref: {{ticket_id}}). Standard loan reviews take 2 to 5 business days after guarantor confirmation and eligibility checks are completed. Your request is currently under review, and we will update this ticket as soon as the Loan Officer records the next step.',
    suggestedStatus: 'In Progress',
  },
  {
    id: 'pb-loan-balance-update',
    title: 'Loan repayment not yet reflected in balance',
    category: 'Loans',
    steps: [
      'Verify the member’s active loan principal and total repayments posted in Loan Management.',
      'Check whether the most recent monthly deduction batch containing Loan Reimbursement has been published.',
      'If paid directly via bank transfer, request the transaction date and payment reference from the member.',
    ],
    quickReply:
      'Hello {{member_name}}, thank you for reaching out about your loan balance (Ref: {{ticket_id}}). To help us trace the repayment accurately, could you please share the payment date and bank transfer reference (if it was outside payroll deduction)? Once received, we will reconcile it with the Loan Officer.',
    suggestedStatus: 'Waiting for Member',
  },

  // Account Access
  {
    id: 'pb-locked-out-password',
    title: 'Member locked out or needs a password reset',
    category: 'Account Access',
    steps: [
      'Confirm the ticket sender’s identity using their Member ID, official name, and email address.',
      'Verify the member account is Active (not suspended) inside the Member Database.',
      'Direct the officer or admin to issue a temporary reset and ensure the member sets a new private password on next sign-in.',
      'Never ask for or repeat any existing password inside the ticket thread.',
    ],
    quickReply:
      'Hello {{member_name}}, we received your account access request (Ref: {{ticket_id}}). For your security, we will verify your Member ID details and arrange a temporary password reset. Once completed, you will be prompted to set a new private password immediately when you sign in. Please never share your password in replies.',
    suggestedStatus: 'In Progress',
  },
  {
    id: 'pb-member-id-login',
    title: 'Login error using Member ID or email',
    category: 'Account Access',
    steps: [
      'Check that the Member ID format matches the database record (e.g., ZIM-2026-001).',
      'Confirm there are no typos in the email address registered on the member profile.',
      'Ask the member to try pasting their credential carefully or clearing any browser autofill mismatch.',
    ],
    quickReply:
      'Hello {{member_name}}, thanks for letting us know about the sign-in issue (Ref: {{ticket_id}}). Please double-check that you are signing in through the Member Portal using your exact Member ID (for example, ZIM-2026-001) or registered email address. If the issue persists, reply here and we will verify your account record right away.',
    suggestedStatus: 'Waiting for Member',
  },

  // Profile & Other
  {
    id: 'pb-profile-update',
    title: 'Request to update name, phone, bank, or department',
    category: 'Profile & Other',
    steps: [
      'Verify which exact profile fields need correction (phone number, email, department, or bank details).',
      'Confirm the request comes from the verified Member ID or registered email address.',
      'Forward bank or legal name changes to Admin/Bursary with an internal note before closing the ticket.',
    ],
    quickReply:
      'Hello {{member_name}}, thank you for contacting us regarding your profile details (Ref: {{ticket_id}}). Please confirm the exact field(s) you would like updated and any supporting details. Once confirmed, our admin team will review and apply the update safely.',
    suggestedStatus: 'Waiting for Member',
  },
  {
    id: 'pb-general-resolved',
    title: 'General cooperative inquiry answered and closed',
    category: 'Profile & Other',
    steps: [
      'Confirm all questions in the member’s message have been addressed clearly and politely.',
      'Double-check that no internal staff notes or sensitive audit details were copied into the public reply.',
      'Set the ticket status to Resolved once the member has everything they need.',
    ],
    quickReply:
      'Hello {{member_name}}, we have reviewed and addressed your inquiry (Ref: {{ticket_id}}). If you have any further questions or need additional assistance, please feel free to open a new support ticket anytime from your Member Portal.',
    suggestedStatus: 'Resolved',
  },
];

export function playbookMatchesCategory(
  playbookCategory: PlaybookCategory,
  ticketCategory: SupportTicketCategory
): boolean {
  if (ticketCategory === 'Other') {
    return playbookCategory === 'Profile & Other';
  }
  return playbookCategory === ticketCategory;
}

export function fillPlaybookReply(
  template: string,
  context: { memberName: string; ticketId: string }
): string {
  const safeName = context.memberName?.trim() || 'Member';
  const safeId = context.ticketId?.trim() || 'ZIM-TKT';
  return template
    .replace(/\{\{member_name\}\}/g, safeName)
    .replace(/\{\{ticket_id\}\}/g, safeId);
}
