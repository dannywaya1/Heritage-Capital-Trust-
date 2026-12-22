import type { LinkedExternalBankRequest } from '@/types/banking';

export interface ExternalBankDocOptions {
  mode: 'blank' | 'filled';
  customerName?: string;
  customerEmail?: string;
  record?: Partial<LinkedExternalBankRequest>;
  /**
   * Optional raw digits for immediate local download prior to masking
   */
  rawRouting?: string;
  rawAccount?: string;
}

export interface EnablementNoticeOptions {
  customerName?: string;
  customerEmail?: string;
  targetAccountLabel?: string;
  externalBankName?: string;
  externalAccountLast4?: string;
  referenceId?: string;
  issueDate?: string;
  status?: 'micro_deposit_pending' | 'verified';
}

const CANVAS_WIDTH = 2000;
const CANVAS_HEIGHT = 2600;
const MARGIN_X = 140;
const CONTENT_WIDTH = CANVAS_WIDTH - MARGIN_X * 2;

const NAVY_DEEP = '#0a2a5e';
const NAVY_MID = '#1e4b8f';
const GOLD = '#d4af37';
const CHARCOAL = '#1e293b';
const MUTED = '#5b6472';
const PANEL_BG = '#f6f8fb';
const BORDER_SUBTLE = '#d7dee8';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawShieldEmblem(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h * 0.56);
  ctx.quadraticCurveTo(x + w, y + h * 0.85, x + w / 2, y + h);
  ctx.quadraticCurveTo(x, y + h * 0.85, x, y + h * 0.56);
  ctx.closePath();

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, NAVY_MID);
  grad.addColorStop(1, NAVY_DEEP);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  ctx.fillStyle = GOLD;
  ctx.font = '700 32px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HCT', x + w / 2, y + h * 0.48);
  ctx.restore();
}

function drawCheckbox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  checked: boolean,
) {
  ctx.save();
  ctx.strokeStyle = checked ? NAVY_DEEP : '#64748b';
  ctx.lineWidth = 3;
  ctx.fillStyle = checked ? NAVY_DEEP : '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 5);
  ctx.fill();
  ctx.stroke();

  if (checked) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + size * 0.22, y + size * 0.52);
    ctx.lineTo(x + size * 0.44, y + size * 0.74);
    ctx.lineTo(x + size * 0.78, y + size * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLetterhead(ctx: CanvasRenderingContext2D, subtitleRight: string): number {
  const y = 135;
  drawShieldEmblem(ctx, MARGIN_X, y, 92, 108);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = NAVY_DEEP;
  ctx.font = '700 46px Georgia, "Times New Roman", serif';
  ctx.fillText('Heritage Capital Trust', MARGIN_X + 120, y + 8);

  ctx.fillStyle = GOLD;
  ctx.font = '700 20px Inter, Arial, sans-serif';
  ctx.fillText('PRIVATE BANKING · SINCE 1987 · CLIENT OPERATIONS', MARGIN_X + 122, y + 66);

  ctx.textAlign = 'right';
  ctx.fillStyle = MUTED;
  ctx.font = '500 22px Inter, Arial, sans-serif';
  ctx.fillText('400 Heritage Tower', CANVAS_WIDTH - MARGIN_X, y + 14);
  ctx.fillText('Financial District, New York, NY 10005', CANVAS_WIDTH - MARGIN_X, y + 46);
  ctx.fillText(subtitleRight, CANVAS_WIDTH - MARGIN_X, y + 78);

  const ruleY = y + 136;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, ruleY);
  ctx.lineTo(CANVAS_WIDTH - MARGIN_X, ruleY);
  ctx.stroke();

  return ruleY;
}

function drawSectionHeading(ctx: CanvasRenderingContext2D, y: number, title: string): number {
  ctx.save();
  ctx.fillStyle = NAVY_DEEP;
  ctx.font = '700 25px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, MARGIN_X, y);

  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y + 38);
  ctx.lineTo(MARGIN_X + CONTENT_WIDTH, y + 38);
  ctx.stroke();
  ctx.restore();
  return y + 58;
}

function drawFieldPair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string,
  isBlank: boolean,
) {
  ctx.save();
  ctx.fillStyle = MUTED;
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label.toUpperCase(), x, y);

  const lineY = y + 66;
  ctx.strokeStyle = BORDER_SUBTLE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, lineY);
  ctx.lineTo(x + width, lineY);
  ctx.stroke();

  if (!isBlank && value) {
    ctx.fillStyle = CHARCOAL;
    ctx.font = '600 26px Inter, Arial, sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.fillText(value, x + 2, lineY - 8, width - 8);
  }
  ctx.restore();
}

function formatMaskDigits(digits: string | undefined, last4: string | undefined, totalMask = 5): string {
  const clean = (digits || '').replace(/\D/g, '');
  const tail = clean.length >= 4 ? clean.slice(-4) : (last4 || '').slice(-4);
  if (!tail) return '';
  return `${'•'.repeat(totalMask)}${tail}`;
}

export function renderExternalBankFormCanvas(options: ExternalBankDocOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to allocate 2D canvas context for document rendering.');
  }

  const isBlank = options.mode === 'blank';
  const rec = options.record || {};

  // Pure white US-Letter background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = '#e5e9f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(70, 70, CANVAS_WIDTH - 140, CANVAS_HEIGHT - 140);

  let y = drawLetterhead(ctx, 'External Clearing & Treasury Desk');

  // Document Title & Meta Strip
  y += 38;
  ctx.textAlign = 'left';
  ctx.fillStyle = NAVY_DEEP;
  ctx.font = '700 40px Georgia, "Times New Roman", serif';
  ctx.fillText('EXTERNAL BANK LINK & ACH AUTHORIZATION REQUEST', MARGIN_X, y);

  y += 54;
  ctx.fillStyle = MUTED;
  ctx.font = '400 24px Inter, Arial, sans-serif';
  ctx.fillText(
    'Customer Account Verification, External Institution Linking & Transaction Enablement Consent',
    MARGIN_X,
    y,
  );

  y += 54;
  ctx.fillStyle = PANEL_BG;
  ctx.strokeStyle = BORDER_SUBTLE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(MARGIN_X, y, CONTENT_WIDTH, 76, 8);
  ctx.fill();
  ctx.stroke();

  const refText = isBlank ? '________________________' : rec.referenceId || 'HCT-LINK-PENDING';
  const dateText = isBlank
    ? '____________________'
    : new Date(rec.submittedAt || Date.now()).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

  ctx.textBaseline = 'middle';
  ctx.fillStyle = MUTED;
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText('DOCUMENT REF:', MARGIN_X + 28, y + 38);
  ctx.fillStyle = CHARCOAL;
  ctx.font = '700 22px "Courier New", monospace';
  ctx.fillText(refText, MARGIN_X + 205, y + 38);

  ctx.fillStyle = MUTED;
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText('DATE:', MARGIN_X + 760, y + 38);
  ctx.fillStyle = CHARCOAL;
  ctx.font = '600 22px Inter, Arial, sans-serif';
  ctx.fillText(dateText, MARGIN_X + 840, y + 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = MUTED;
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText('STANDARD USD · PAGE 1 OF 1', CANVAS_WIDTH - MARGIN_X - 28, y + 38);

  // Section A — Heritage Capital Trust Client & Target Account
  y += 120;
  y = drawSectionHeading(ctx, y, 'SECTION A · HERITAGE CAPITAL TRUST CLIENT & TARGET ACCOUNT');

  const halfCol = (CONTENT_WIDTH - 60) / 2;
  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'Heritage Client Legal Name',
    options.customerName || rec.accountHolderName || '',
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'Client Email / Profile Contact',
    options.customerEmail || '',
    isBlank,
  );

  y += 105;
  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'Target Heritage Account to Link',
    rec.targetAccountLabel || '',
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'Account Enablement & Upgrade Window',
    '3–7 Business Days upon Verification',
    false,
  );

  // Section B — Customer's Desired External Financial Institution
  y += 122;
  y = drawSectionHeading(ctx, y, 'SECTION B · DESIGNATED EXTERNAL FINANCIAL INSTITUTION');

  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'External Bank / Institution Name',
    rec.bankName || '',
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'External Account Holder Full Name',
    rec.accountHolderName || '',
    isBlank,
  );

  y += 106;
  ctx.save();
  ctx.fillStyle = MUTED;
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('EXTERNAL ACCOUNT CLASSIFICATION', MARGIN_X, y);
  ctx.restore();

  const acctTypes: Array<'Checking' | 'Savings' | 'Business Checking'> = [
    'Checking',
    'Savings',
    'Business Checking',
  ];
  let typeX = MARGIN_X;
  const typeY = y + 42;
  acctTypes.forEach((label) => {
    const checked = !isBlank && rec.accountType === label;
    drawCheckbox(ctx, typeX, typeY, 28, checked);
    ctx.save();
    ctx.fillStyle = CHARCOAL;
    ctx.font = '500 25px Inter, Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, typeX + 42, typeY + 14);
    ctx.restore();
    typeX += label === 'Business Checking' ? 320 : 240;
  });

  y += 105;
  const maskedRouting = formatMaskDigits(options.rawRouting, rec.routingLast4, 5);
  const maskedAccount = formatMaskDigits(options.rawAccount, rec.accountLast4, 6);

  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'ABA Routing Number (9 Digits)',
    maskedRouting,
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'External Account Number (Masked on File)',
    maskedAccount,
    isBlank,
  );

  y += 105;
  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'Institution Country & Clearing Currency',
    rec.country ? `${rec.country} · USD` : 'United States · USD',
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'SWIFT / BIC (Optional International)',
    rec.swiftBic || (isBlank ? '' : 'Domestic ACH Clearing'),
    isBlank,
  );

  // Section C — Compliance, Ownership & Transaction Enablement Consent
  y += 126;
  y = drawSectionHeading(ctx, y, 'SECTION C · OWNERSHIP CERTIFICATION & COMPLIANCE CONSENT');

  const clauses: Array<{ title: string; body: string; checked: boolean }> = [
    {
      title: '1. Account Ownership & Authorized Signatory Certification',
      body: 'I certify that the external bank account identified above belongs to me or an entity for which I hold legal signing authority, and all submitted information matches official records at the external institution.',
      checked: !isBlank && Boolean(rec.ownershipCertified),
    },
    {
      title: '2. ACH Connectivity & Transaction Enablement Authorization',
      body: 'I authorize Heritage Capital Trust N.A. to verify connectivity via standard NACHA micro-deposit verification and complete transaction enablement and profile upgrade within 3–7 business days.',
      checked: !isBlank && Boolean(rec.achConsented),
    },
    {
      title: '3. BSA / AML & Regulatory Compliance Screening Consent',
      body: 'I consent to standard Bank Secrecy Act (BSA), Anti-Money Laundering (AML), and regulatory compliance checks required to activate seamless external ACH and wire transfers.',
      checked: !isBlank && Boolean(rec.complianceConsented),
    },
  ];

  clauses.forEach((clause) => {
    ctx.save();
    ctx.font = '400 22px Inter, Arial, sans-serif';
    const bodyLines = wrapTextLines(ctx, clause.body, CONTENT_WIDTH - 96);
    const boxHeight = 52 + bodyLines.length * 31 + 26;

    ctx.fillStyle = PANEL_BG;
    ctx.strokeStyle = BORDER_SUBTLE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(MARGIN_X, y, CONTENT_WIDTH, boxHeight, 10);
    ctx.fill();
    ctx.stroke();

    drawCheckbox(ctx, MARGIN_X + 26, y + 26, 30, clause.checked);

    ctx.fillStyle = NAVY_DEEP;
    ctx.font = '700 23px Inter, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(clause.title, MARGIN_X + 74, y + 24);

    ctx.fillStyle = CHARCOAL;
    ctx.font = '400 22px Inter, Arial, sans-serif';
    bodyLines.forEach((line, idx) => {
      ctx.fillText(line, MARGIN_X + 74, y + 60 + idx * 31);
    });

    ctx.restore();
    y += boxHeight + 22;
  });

  // Section D — Customer Signature & Attestation
  y += 26;
  y = drawSectionHeading(ctx, y, 'SECTION D · CUSTOMER SIGNATURE & RECORD ATTESTATION');

  const thirdCol = (CONTENT_WIDTH - 80) / 3;
  const sigDisplay = !isBlank && rec.signerName ? `/s/ ${rec.signerName}` : '';
  const statusDisplay = isBlank
    ? 'Awaiting Customer Completion'
    : rec.status === 'verified'
      ? 'Verified & Transactions Enabled'
      : 'Enablement in Progress (3–7 Days)';

  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    thirdCol * 1.3,
    'Customer Signature / Electronic Attestation',
    sigDisplay,
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + thirdCol * 1.3 + 40,
    y,
    thirdCol * 0.85,
    'Printed Signer Name',
    rec.signerName || '',
    isBlank,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + thirdCol * 2.15 + 80,
    y,
    thirdCol * 0.85,
    'Processing Status',
    statusDisplay,
    false,
  );

  // Institutional Footer
  const footerY = CANVAS_HEIGHT - 165;
  ctx.strokeStyle = BORDER_SUBTLE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerY);
  ctx.lineTo(CANVAS_WIDTH - MARGIN_X, footerY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = MUTED;
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.fillText(
    'Heritage Capital Trust N.A. · External Bank Linking & Account Upgrade Authorization · USD Clearing Standard',
    MARGIN_X,
    footerY + 20,
  );
  ctx.font = '400 19px Inter, Arial, sans-serif';
  ctx.fillText(
    'Security Notice: Account and routing identifiers are masked after submission. Standard verification completes within 3–7 business days.',
    MARGIN_X,
    footerY + 52,
  );

  ctx.textAlign = 'right';
  ctx.font = '600 20px "Courier New", monospace';
  ctx.fillText('FORM HCT-ACH-EXT-01', CANVAS_WIDTH - MARGIN_X, footerY + 20);

  return canvas;
}

export function renderEnablementNoticeCanvas(options: EnablementNoticeOptions): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to allocate 2D canvas context for enablement notice rendering.');
  }

  // Pure white US-Letter background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = '#e5e9f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(70, 70, CANVAS_WIDTH - 140, CANVAS_HEIGHT - 140);

  let y = drawLetterhead(ctx, 'Account Upgrade & Enablement Division');

  // Notice Title & Subtitle
  y += 46;
  ctx.textAlign = 'left';
  ctx.fillStyle = NAVY_DEEP;
  ctx.font = '700 42px Georgia, "Times New Roman", serif';
  ctx.fillText('ACCOUNT TRANSACTIONS ENABLEMENT & UPGRADE NOTICE', MARGIN_X, y);

  y += 58;
  ctx.fillStyle = MUTED;
  ctx.font = '400 25px Inter, Arial, sans-serif';
  ctx.fillText(
    'Official Client Notice · Outbound Transaction Activation & Full-Service Profile Upgrade',
    MARGIN_X,
    y,
  );

  // Meta Panel
  y += 56;
  ctx.fillStyle = PANEL_BG;
  ctx.strokeStyle = BORDER_SUBTLE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(MARGIN_X, y, CONTENT_WIDTH, 82, 8);
  ctx.fill();
  ctx.stroke();

  const noticeRef = options.referenceId || `HCT-ENBL-${new Date().getFullYear()}-01`;
  const formattedDate = new Date(options.issueDate || Date.now()).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const isVerified = options.status === 'verified';

  ctx.textBaseline = 'middle';
  ctx.fillStyle = MUTED;
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText('NOTICE REF:', MARGIN_X + 28, y + 41);
  ctx.fillStyle = CHARCOAL;
  ctx.font = '700 22px "Courier New", monospace';
  ctx.fillText(noticeRef, MARGIN_X + 180, y + 41);

  ctx.fillStyle = MUTED;
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText('ISSUE DATE:', MARGIN_X + 700, y + 41);
  ctx.fillStyle = CHARCOAL;
  ctx.font = '600 22px Inter, Arial, sans-serif';
  ctx.fillText(formattedDate, MARGIN_X + 855, y + 41);

  ctx.textAlign = 'right';
  ctx.fillStyle = isVerified ? '#047857' : NAVY_DEEP;
  ctx.font = '700 21px Inter, Arial, sans-serif';
  ctx.fillText(
    isVerified ? 'UPGRADE COMPLETE · ENABLED' : 'PROCESSING · 3–7 BUSINESS DAYS',
    CANVAS_WIDTH - MARGIN_X - 28,
    y + 41,
  );

  // Client & Account Summary Block
  y += 126;
  y = drawSectionHeading(ctx, y, 'CLIENT PROFILE & ACCOUNT ENABLEMENT SUMMARY');

  const halfCol = (CONTENT_WIDTH - 60) / 2;
  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'Client Legal Name',
    options.customerName || 'Valued Heritage Capital Trust Client',
    false,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'Registered Profile Email',
    options.customerEmail || 'Verified Client Profile',
    false,
  );

  y += 108;
  drawFieldPair(
    ctx,
    MARGIN_X,
    y,
    halfCol,
    'Heritage Account Covered',
    options.targetAccountLabel || 'Primary USD Deposit & Treasury Accounts',
    false,
  );
  drawFieldPair(
    ctx,
    MARGIN_X + halfCol + 60,
    y,
    halfCol,
    'Linked External Institution',
    options.externalBankName
      ? `${options.externalBankName}${options.externalAccountLast4 ? ` (••••${options.externalAccountLast4})` : ''}`
      : 'Submitted External Bank Profile',
    false,
  );

  // Formal Notice Body
  y += 126;
  y = drawSectionHeading(ctx, y, 'TRANSACTION ENABLEMENT & ACCOUNT UPGRADE DETAILS');

  const noticeParagraphs = [
    `Dear ${options.customerName || 'Client'},`,
    'This notice confirms that your Heritage Capital Trust profile is scheduled for full Account Transactions Enablement and capability upgrade. Upon verification of your submitted external banking details and compliance acknowledgments, your account transactions will be enabled within 3–7 business days to complete your account upgrade and unlock seamless access across all banking services.',
    'Once the 3–7 business day enablement cycle is finalized, you will receive an automated confirmation alert and full unrestricted access to outbound ACH transfers, external bank funding, domestic and international wire settlements, scheduled payments, and real-time account controls.',
  ];

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  noticeParagraphs.forEach((para, index) => {
    ctx.fillStyle = index === 0 ? NAVY_DEEP : CHARCOAL;
    ctx.font = index === 0 ? '700 26px Georgia, "Times New Roman", serif' : '400 25px Inter, Arial, sans-serif';
    const lines = wrapTextLines(ctx, para, CONTENT_WIDTH);
    lines.forEach((line) => {
      ctx.fillText(line, MARGIN_X, y);
      y += 37;
    });
    y += 22;
  });

  // 3-7 Business Day Milestones Panel
  y += 18;
  y = drawSectionHeading(ctx, y, 'PROCESSING TIMELINE · 3–7 BUSINESS DAYS');

  const milestones: Array<{ step: string; detail: string; done: boolean }> = [
    {
      step: 'Stage 1 · External Account & Profile Verification (Business Days 1–2)',
      detail: 'Submitted external bank coordinates and signatory records are validated against institutional clearing directories.',
      done: true,
    },
    {
      step: 'Stage 2 · NACHA Micro-Deposit & Compliance Review (Business Days 2–4)',
      detail: 'Two verification micro-deposits confirm external bank connectivity while standard BSA/AML checks conclude.',
      done: isVerified,
    },
    {
      step: 'Stage 3 · Full Transaction Enablement & Account Upgrade (Business Days 3–7)',
      detail: 'Outbound transfers, scheduled bill payments, and treasury rail capabilities are activated for seamless account use.',
      done: isVerified,
    },
  ];

  milestones.forEach((m) => {
    ctx.save();
    ctx.font = '400 22px Inter, Arial, sans-serif';
    const lines = wrapTextLines(ctx, m.detail, CONTENT_WIDTH - 96);
    const boxHeight = 52 + lines.length * 31 + 26;

    ctx.fillStyle = PANEL_BG;
    ctx.strokeStyle = BORDER_SUBTLE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(MARGIN_X, y, CONTENT_WIDTH, boxHeight, 10);
    ctx.fill();
    ctx.stroke();

    drawCheckbox(ctx, MARGIN_X + 26, y + 26, 30, m.done);

    ctx.fillStyle = NAVY_DEEP;
    ctx.font = '700 23px Inter, Arial, sans-serif';
    ctx.fillText(m.step, MARGIN_X + 74, y + 24);

    ctx.fillStyle = CHARCOAL;
    ctx.font = '400 22px Inter, Arial, sans-serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, MARGIN_X + 74, y + 60 + idx * 31);
    });
    ctx.restore();

    y += boxHeight + 22;
  });

  // Closing Advisory Box
  y += 18;
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(MARGIN_X, y, CONTENT_WIDTH, 150, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = NAVY_DEEP;
  ctx.font = '700 23px Georgia, "Times New Roman", serif';
  ctx.fillText('IMPORTANT CLIENT GUIDANCE', MARGIN_X + 32, y + 26);

  ctx.fillStyle = CHARCOAL;
  ctx.font = '400 22px Inter, Arial, sans-serif';
  const guidanceLines = wrapTextLines(
    ctx,
    'Please ensure all submitted external banking details match your official institution records so enablement completes smoothly within the 3–7 business day window. For assistance, contact Heritage Capital Trust Client Services through your authenticated portal.',
    CONTENT_WIDTH - 64,
  );
  guidanceLines.forEach((line, idx) => {
    ctx.fillText(line, MARGIN_X + 32, y + 64 + idx * 32);
  });

  // Footer
  const footerY = CANVAS_HEIGHT - 165;
  ctx.strokeStyle = BORDER_SUBTLE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerY);
  ctx.lineTo(CANVAS_WIDTH - MARGIN_X, footerY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = MUTED;
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.fillText(
    'Heritage Capital Trust N.A. · Account Transactions Enablement & Upgrade Notice · USD Standard',
    MARGIN_X,
    footerY + 20,
  );
  ctx.font = '400 19px Inter, Arial, sans-serif';
  ctx.fillText(
    'Issued electronically for Heritage Capital Trust clients. Enablement processing completes within 3–7 business days.',
    MARGIN_X,
    footerY + 52,
  );

  ctx.textAlign = 'right';
  ctx.font = '600 20px "Courier New", monospace';
  ctx.fillText('NOTICE HCT-ENBL-02', CANVAS_WIDTH - MARGIN_X, footerY + 20);

  return canvas;
}

export async function downloadExternalBankFormPng(options: ExternalBankDocOptions): Promise<void> {
  const canvas = renderExternalBankFormCanvas(options);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const refSlug =
    options.mode === 'blank'
      ? 'blank-request-form'
      : (options.record?.referenceId || 'external-bank-link').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  link.href = dataUrl;
  link.download = `heritage-capital-trust-${refSlug}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadEnablementNoticePng(options: EnablementNoticeOptions): Promise<void> {
  const canvas = renderEnablementNoticeCanvas(options);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const slug = (options.referenceId || 'transactions-enablement-notice')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  link.href = dataUrl;
  link.download = `heritage-capital-trust-${slug}-enablement-notice.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
