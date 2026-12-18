import { format } from 'date-fns';
import { ar, de, enUS, es, fr, hi, ptBR, zhCN } from 'date-fns/locale';
import type { RepaymentInstallment, SupportedLanguage } from '@/types/banking';

const DATE_FNS_LOCALES = {
  en: enUS,
  es,
  fr,
  de,
  ar,
  zh: zhCN,
  pt: ptBR,
  hi,
};

export function formatUSD(amount: number, masked = false): string {
  if (masked) return '$••••••••';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function maskAccountNumber(accountNumber: string, masked = false): string {
  if (!masked) return accountNumber;
  const clean = (accountNumber || '').trim();
  if (clean.length <= 4) return '••••';
  return `••••••${clean.slice(-4)}`;
}

export function maskRoutingNumber(routingNumber: string, masked = false): string {
  if (!masked) return routingNumber;
  const clean = (routingNumber || '').trim();
  if (clean.length <= 4) return '•••••';
  return `•••••${clean.slice(-4)}`;
}

export function maskIban(iban: string, masked = false): string {
  if (!masked) return iban;
  const clean = (iban || '').trim();
  if (clean.length <= 8) return '•••• •••• ••••';
  return `${clean.slice(0, 4)} •••• •••• ${clean.slice(-4)}`;
}

export function buildFullPan(last4: string, cardType: 'debit' | 'credit' = 'debit'): string {
  const prefix = cardType === 'credit' ? '4532 8940 7102' : '4532 8914 2044';
  const safeLast4 = /^\d{4}$/.test(last4) ? last4 : '0000';
  return `${prefix} ${safeLast4}`;
}

export function maskCardPan(last4: string, cardType: 'debit' | 'credit' = 'debit', masked = true): string {
  const safeLast4 = /^\d{4}$/.test(last4) ? last4 : '0000';
  if (!masked) return buildFullPan(safeLast4, cardType);
  return `4532 •••• •••• ${safeLast4}`;
}

export function deriveCardCvv(cardId: string, last4: string): string {
  let hash = 17;
  const seed = `${cardId}:${last4}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 900;
  }
  return String(hash + 100);
}

export function formatCompactUSD(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(num) >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(1)}B`;
  if (Math.abs(num) >= 1_000_000) return `$${(num / 1_000_000).toFixed(num >= 10_000_000 ? 0 : 1)}M`;
  if (Math.abs(num) >= 1_000) return `$${Math.round(num / 1_000)}k`;
  return `$${Math.round(num)}`;
}

export function formatDateLocalized(
  value: unknown,
  lang: SupportedLanguage = 'en',
  pattern = 'MMM d, yyyy · h:mm a'
): string {
  const date = toDate(value);
  if (!date) return '—';
  try {
    return format(date, pattern, { locale: DATE_FNS_LOCALES[lang] || enUS });
  } catch {
    return date.toLocaleDateString('en-US');
  }
}

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    return new Date(((value as { seconds: number }).seconds ?? 0) * 1000);
  }
  return null;
}

export function generateAccountNumber(): string {
  const digits = Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).join('');
  return `HCT${digits}`;
}

export function generateIban(accountNumber: string): string {
  const clean = accountNumber.replace(/[^A-Z0-9]/gi, '').padStart(11, '0');
  return `US82HCTB0210${clean}`;
}

export function calculateMonthlyLoanPayment(principal: number, annualRatePct: number, termMonths: number): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate === 0) return Number((principal / termMonths).toFixed(2));
  const factor = Math.pow(1 + monthlyRate, termMonths);
  return Number(((principal * monthlyRate * factor) / (factor - 1)).toFixed(2));
}

export function buildAmortizationSchedule(
  principal: number,
  annualRatePct: number,
  termMonths: number,
  startDate = new Date()
): RepaymentInstallment[] {
  const monthlyPayment = calculateMonthlyLoanPayment(principal, annualRatePct, termMonths);
  const monthlyRate = annualRatePct / 100 / 12;
  let balance = principal;
  const schedule: RepaymentInstallment[] = [];
  const boundedMonths = Math.min(Math.max(termMonths, 1), 60);

  for (let i = 1; i <= boundedMonths; i++) {
    const interest = Number((balance * monthlyRate).toFixed(2));
    const principalPart = i === boundedMonths ? Number(balance.toFixed(2)) : Number((monthlyPayment - interest).toFixed(2));
    const total = Number((principalPart + interest).toFixed(2));
    balance = Math.max(0, Number((balance - principalPart).toFixed(2)));
    const due = new Date(startDate.getFullYear(), startDate.getMonth() + i, 15);
    schedule.push({
      installmentNumber: i,
      dueDate: due.toISOString().slice(0, 10),
      amount: total,
      principal: principalPart,
      interest,
      paid: false,
    });
  }
  return schedule;
}

export function downloadCSV(filename: string, rows: Array<Record<string, unknown>>): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const str = String(val).replace(/"/g, '""');
          return `"${str}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
