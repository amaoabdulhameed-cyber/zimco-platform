import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import zimcoLogoUrl from '@/assets/images/zimco_logo_1780347665840.png';

export interface MemberPDFData {
  id: string;
  fullName: string;
  email?: string;
  department?: string;
  ordinarySavings?: number;
  specialSavings?: number;
  investment?: number;
  investmentAmount?: number;
  commodityPurchase?: number;
  commoditySavings?: number;
  muslimCommunity?: number;
  muslimCommunitySavings?: number;
  muslimSavings?: number;
  outstandingLoans?: number;
  kycStatus?: string;
}

export interface TransactionPDFItem {
  id?: string;
  date: string;
  description: string;
  amount: string | number;
  account?: string;
  type?: 'credit' | 'debit' | string;
  createdAt?: string;
}

export interface GeneratePDFOptions {
  title?: string;
  subtitle?: string;
  accountFilter?: string;
  dateRange?: string;
}

let cachedLogoDataUrl: string | null | undefined = undefined;

function loadZimcoLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) {
    return Promise.resolve(cachedLogoDataUrl);
  }
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
      cachedLogoDataUrl = null;
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 160;
        canvas.height = img.naturalHeight || 160;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cachedLogoDataUrl = null;
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        cachedLogoDataUrl = canvas.toDataURL('image/png');
        resolve(cachedLogoDataUrl);
      } catch {
        cachedLogoDataUrl = null;
        resolve(null);
      }
    };
    img.onerror = () => {
      cachedLogoDataUrl = null;
      resolve(null);
    };
    img.src = zimcoLogoUrl;
  });
}

function drawHeaderLogo(
  doc: jsPDF,
  logoDataUrl: string | null,
  x: number,
  y: number,
  size: number
): void {
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, size, size, 2, 2, 'F');
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', x + 1, y + 1, size - 2, size - 2);
      return;
    } catch {
      // Fallback monogram if image insertion fails
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(6, 78, 59);
  doc.text('Z', x + size / 2, y + size / 2 + 3.5, { align: 'center' });
}

export async function generateMemberTransactionsPDF(
  member: MemberPDFData,
  transactions: TransactionPDFItem[],
  options?: GeneratePDFOptions
): Promise<void> {
  const logoDataUrl = await loadZimcoLogoDataUrl();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const now = new Date();
  const dateFormatted = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const referenceCode = `ZMC-STMT-${Math.floor(100000 + Math.random() * 900000)}`;

  // 1. Clean Brand Header with ZIMCO Logo
  doc.setFillColor(6, 78, 59); // Deep Emerald
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setFillColor(16, 185, 129); // Accent Emerald Strip
  doc.rect(0, 26, pageWidth, 1.5, 'F');

  const logoSize = 16;
  drawHeaderLogo(doc, logoDataUrl, margin, 5, logoSize);

  const textStartX = margin + logoSize + 4.5;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('ZIMCO COOPERATIVE SOCIETY', textStartX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(209, 250, 229);
  doc.text('Official Member Statement of Account', textStartX, 18);

  // Right-aligned Statement Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('STATEMENT OF ACCOUNT', pageWidth - margin, 11.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(209, 250, 229);
  doc.text(`Ref: ${referenceCode}`, pageWidth - margin, 16.5, { align: 'right' });
  doc.text(`Issued: ${dateFormatted}, ${timeFormatted}`, pageWidth - margin, 21, { align: 'right' });

  // 2. Scope Title (only when scoped or customized)
  let currentY = 34;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  const reportTitle =
    options?.title ||
    (options?.accountFilter
      ? `Statement of Account — ${options.accountFilter}`
      : 'Member Account & Ledger Statement');
  doc.text(reportTitle.toUpperCase(), margin, currentY);

  if (options?.dateRange) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Period: ${options.dateRange}`, pageWidth - margin, currentY, { align: 'right' });
  }

  // 3. Essential Member Particulars Card
  currentY += 4.5;
  const profileCardHeight = 24;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, currentY, contentWidth, profileCardHeight, 2, 2, 'FD');

  const col1X = margin + 4;
  const col2X = margin + contentWidth / 2 + 4;
  const row1Y = currentY + 5.5;
  const row2Y = currentY + 15.5;

  // Left Column: Member Name & Member ID
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('MEMBER NAME', col1X, row1Y);
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(member.fullName || 'Cooperative Member', col1X, row1Y + 4.5);

  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('MEMBER ID', col1X, row2Y);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(4, 120, 87);
  doc.text(member.id || 'ZIM-2026-000', col1X, row2Y + 4.5);

  // Right Column: Department & Email
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('DEPARTMENT / UNIT', col2X, row1Y);
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(member.department || 'Member Services', col2X, row1Y + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('EMAIL ADDRESS', col2X, row2Y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(member.email || '—', col2X, row2Y + 4.5);

  currentY += profileCardHeight + 5;

  // 4. Account Balances Snapshot
  const os = Number(member.ordinarySavings || 0);
  const ss = Number(member.specialSavings || 0);
  const ia = Number(member.investment || member.investmentAmount || 0);
  const cp = Number(member.commodityPurchase || member.commoditySavings || 0);
  const mca = Number(
    member.muslimCommunity || member.muslimCommunitySavings || member.muslimSavings || 0
  );
  const loans = Number(member.outstandingLoans || 0);
  const netBalance = os + ss + ia + cp + mca - loans;

  const fmtNaira = (val: number) =>
    `N${val.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    head: [[
      'Ordinary (OS)',
      'Special (SS)',
      'Investment (IA)',
      'Commodity (CP)',
      'Muslim Comm.',
      'Active Loan',
      'Net Balance',
    ]],
    body: [[
      fmtNaira(os),
      fmtNaira(ss),
      fmtNaira(ia),
      fmtNaira(cp),
      fmtNaira(mca),
      loans > 0 ? fmtNaira(loans) : 'N0.00',
      fmtNaira(netBalance),
    ]],
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [71, 85, 105],
      fontSize: 7,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2,
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
      textColor: [15, 23, 42],
      fontSize: 7.8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.5,
    },
    styles: {
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      font: 'helvetica',
    },
    columnStyles: {
      5: { textColor: loans > 0 ? [225, 29, 72] : [71, 85, 105] },
      6: { textColor: [4, 120, 87], fontStyle: 'bold' },
    },
  });

  currentY = (doc as any).lastAutoTable.finalY + 7;

  // 5. Streamlined Ledger Transactions Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TRANSACTION LEDGER', margin, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${transactions.length} entry(ies)`, pageWidth - margin, currentY, { align: 'right' });

  currentY += 2;

  let totalCredit = 0;
  let totalDebit = 0;

  const tableBody = transactions.map((tx) => {
    let rawAmount = 0;
    if (typeof tx.amount === 'number') {
      rawAmount = tx.amount;
    } else if (typeof tx.amount === 'string') {
      const cleanNum = tx.amount.replace(/[^0-9.-]+/g, '');
      rawAmount = parseFloat(cleanNum) || 0;
    }

    const isDebit =
      tx.type === 'debit' || (typeof tx.amount === 'string' && tx.amount.includes('-'));
    if (isDebit) {
      totalDebit += Math.abs(rawAmount);
    } else {
      totalCredit += Math.abs(rawAmount);
    }

    const amountStr = `${isDebit ? '-' : '+'}N${Math.abs(rawAmount).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

    return [
      tx.date || '—',
      tx.account || 'Cooperative Ledger',
      tx.description || 'Ledger Entry',
      amountStr,
    ];
  });

  if (tableBody.length === 0) {
    tableBody.push([dateFormatted, 'All Accounts', 'No transactions recorded for this period', 'N0.00']);
  }

  autoTable(doc, {
    startY: currentY + 1,
    margin: { left: margin, right: margin },
    head: [['Date', 'Account', 'Description', 'Amount (NGN)']],
    body: tableBody,
    theme: 'striped',
    headStyles: {
      fillColor: [6, 78, 59],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      cellPadding: 2.8,
    },
    bodyStyles: {
      fontSize: 7.8,
      textColor: [30, 41, 59],
      cellPadding: 2.5,
      font: 'helvetica',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 26, font: 'courier' },
      1: { cellWidth: 40, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 34, halign: 'right', font: 'courier', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 3) {
        const val = String(data.cell.raw);
        if (val.startsWith('+')) {
          data.cell.styles.textColor = [4, 120, 87];
        } else if (val.startsWith('-')) {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
  });

  // 6. Period Totals Summary Strip
  let summaryY = (doc as any).lastAutoTable.finalY + 5;
  if (summaryY > pageHeight - 36) {
    doc.addPage();
    summaryY = 20;
  }

  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, summaryY, contentWidth, 16, 2, 2, 'FD');

  const third = contentWidth / 3;
  const netMovement = totalCredit - totalDebit;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL CREDITS', margin + 4, summaryY + 5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(4, 120, 87);
  doc.text(`+${fmtNaira(totalCredit)}`, margin + 4, summaryY + 11.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL DEBITS', margin + third + 4, summaryY + 5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(225, 29, 72);
  doc.text(`-${fmtNaira(totalDebit)}`, margin + third + 4, summaryY + 11.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('NET MOVEMENT', margin + third * 2 + 4, summaryY + 5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(netMovement >= 0 ? 4 : 225, netMovement >= 0 ? 120 : 29, netMovement >= 0 ? 87 : 72);
  doc.text(`${netMovement >= 0 ? '+' : '-'}${fmtNaira(Math.abs(netMovement))}`, margin + third * 2 + 4, summaryY + 11.5);

  // 7. Clean Official Footer
  const totalPages = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `ZIMCO Cooperative Society • Official Statement (${referenceCode})`,
      margin,
      pageHeight - 7
    );
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 7,
      { align: 'right' }
    );
  }

  const cleanMemberName = (member.fullName || 'Member').replace(/\s+/g, '_');
  doc.save(`Zimco_Statement_${cleanMemberName}_${referenceCode}.pdf`);
}

export interface PaymentReceiptPDFData {
  reference: string;
  memberId: string;
  memberName: string;
  memberEmail?: string;
  memberPhone?: string;
  amount: number;
  accountName: string;
  paymentMethod?: string;
  channel?: string;
  channelReference?: string;
  dateFormatted?: string;
  timestamp?: string;
  status?: string;
  newBalance?: number;
}

export async function generatePaymentReceiptPDF(data: PaymentReceiptPDFData): Promise<void> {
  const logoDataUrl = await loadZimcoLogoDataUrl();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });

  const resolvedPaymentMethod = data.paymentMethod || data.channel || 'Paystack / Online Card';
  const resolvedDate =
    data.dateFormatted ||
    (data.timestamp ? new Date(data.timestamp).toLocaleString('en-GB') : new Date().toLocaleString('en-GB'));

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 24, pageWidth, 1.5, 'F');

  drawHeaderLogo(doc, logoDataUrl, margin, 4.5, 14);
  const textX = margin + 17.5;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('ZIMCO COOPERATIVE SOCIETY', textX, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(209, 250, 229);
  doc.text('Official Payment Receipt', textX, 16.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(52, 211, 153);
  doc.text('PAID', pageWidth - margin, 11, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(255, 255, 255);
  doc.text(`Ref: ${data.reference}`, pageWidth - margin, 15.5, { align: 'right' });
  doc.text(resolvedDate, pageWidth - margin, 19.5, { align: 'right' });

  let currentY = 31;
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin, currentY, contentWidth, 20, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(4, 120, 87);
  doc.text('AMOUNT RECEIVED', margin + 4, currentY + 6.5);

  doc.setFontSize(15);
  doc.setTextColor(6, 78, 59);
  doc.text(
    `NGN ${data.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    margin + 4,
    currentY + 15
  );

  currentY += 25;
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: {
      fontSize: 8,
      cellPadding: 2.4,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [100, 116, 139], cellWidth: 44 },
      1: { fontStyle: 'bold', textColor: [15, 23, 42], halign: 'right' },
    },
    body: [
      ['Member Name', data.memberName],
      ['Member ID', data.memberId],
      ['Account Credited', data.accountName],
      ['Payment Method', resolvedPaymentMethod],
      ['Reference', data.reference],
      ['Date & Time', resolvedDate],
      ['Status', data.status || 'Successful'],
      ...(data.newBalance !== undefined
        ? [[
            'Updated Balance',
            `NGN ${data.newBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          ]]
        : []),
    ],
  });

  const cleanName = data.memberName.replace(/\s+/g, '_');
  doc.save(`Zimco_Receipt_${cleanName}_${data.reference}.pdf`);
}

export interface MembershipCertificateData {
  memberId: string;
  fullName: string;
  email?: string;
  phone?: string;
  department?: string;
  joinDate?: string;
  membershipClass?: string;
  kycStatus?: string;
  totalPortfolio: number;
  ordinarySavings: number;
  specialSavings: number;
  investmentAmount: number;
  commoditySavings: number;
  muslimCommunitySavings: number;
  shareCapitalStatus: string;
  standingStatus: string;
  agmEligibility: string;
}

export async function generateMembershipCertificatePDF(
  data: MembershipCertificateData
): Promise<void> {
  const logoDataUrl = await loadZimcoLogoDataUrl();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const dateFormatted = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  doc.setDrawColor(4, 120, 87);
  doc.setLineWidth(1);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  doc.setFillColor(6, 78, 59);
  doc.rect(10, 10, pageWidth - 20, 28, 'F');

  drawHeaderLogo(doc, logoDataUrl, 15, 15, 18);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('ZIMCO COOPERATIVE SOCIETY', pageWidth / 2 + 6, 22, { align: 'center' });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(209, 250, 229);
  doc.text('Official Certificate of Membership & Financial Standing', pageWidth / 2 + 6, 29, {
    align: 'center',
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('CERTIFICATE OF MEMBERSHIP & GOOD STANDING', pageWidth / 2, 50, { align: 'center' });

  let currentY = 60;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, currentY, contentWidth, 30, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(6, 78, 59);
  doc.text(data.fullName.toUpperCase(), margin + 6, currentY + 9);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('MEMBER ID:', margin + 6, currentY + 17);
  doc.setTextColor(15, 23, 42);
  doc.text(data.memberId, margin + 32, currentY + 17);

  doc.setTextColor(100, 116, 139);
  doc.text('DEPARTMENT:', margin + 6, currentY + 24);
  doc.setTextColor(15, 23, 42);
  doc.text(data.department || 'Member Services', margin + 36, currentY + 24);

  doc.setTextColor(100, 116, 139);
  doc.text('STANDING:', pageWidth / 2 + 8, currentY + 17);
  doc.setTextColor(4, 120, 87);
  doc.text(data.standingStatus || 'ACTIVE • IN GOOD STANDING', pageWidth / 2 + 32, currentY + 17);

  doc.setTextColor(100, 116, 139);
  doc.text('DATE ISSUED:', pageWidth / 2 + 8, currentY + 24);
  doc.setTextColor(15, 23, 42);
  doc.text(dateFormatted, pageWidth / 2 + 36, currentY + 24);

  currentY += 38;
  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Cooperative Account', 'Current Verified Balance']],
    body: [
      ['Ordinary Savings (OS)', `NGN ${data.ordinarySavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['Special Savings (SS)', `NGN ${data.specialSavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['Investment Capital (IA)', `NGN ${data.investmentAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['Commodity Purchase (CP)', `NGN ${data.commoditySavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['Muslim Community Account (MCA)', `NGN ${data.muslimCommunitySavings.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
      ['TOTAL CUMULATIVE EQUITY', `NGN ${data.totalPortfolio.toLocaleString(undefined, { minimumFractionDigits: 2 })}`],
    ],
    headStyles: {
      fillColor: [6, 78, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { fontStyle: 'bold' },
      1: { fontStyle: 'bold', halign: 'right' },
    },
  });

  const finalTableY = (doc as any).lastAutoTable.finalY || currentY + 55;
  const sigY = Math.min(finalTableY + 22, pageHeight - 40);

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(margin + 10, sigY + 14, margin + 65, sigY + 14);
  doc.line(pageWidth - margin - 65, sigY + 14, pageWidth - margin - 10, sigY + 14);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('General Secretary', margin + 37.5, sigY + 19, { align: 'center' });
  doc.text('Treasury / Audit Seal', pageWidth - margin - 37.5, sigY + 19, { align: 'center' });

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Issued ${dateFormatted} • ZIMCO Cooperative Society`,
    pageWidth / 2,
    pageHeight - 14,
    { align: 'center' }
  );

  const cleanName = data.fullName.replace(/\s+/g, '_');
  doc.save(`Zimco_Certificate_${cleanName}_${data.memberId}.pdf`);
}
