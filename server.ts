import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.join(DATA_DIR, 'heritage-store.json');
const OWNER_ADMIN_EMAIL = 'de264917@gmail.com';
const JOAN_EMAIL = 'joancdy@gmail.com';
const JOAN_USERNAME = 'joanreeves';
const JOAN_UID = 'client_joanreeves';
const KEANU_EMAIL = 'keanu111400@gmail.com';
const KEANU_USERNAME = 'keanureeves';
const KEANU_UID = 'client_keanureeves';

type AccountTier = 'Personal' | 'Premium' | 'Private';
type UserRole = 'customer' | 'admin' | 'support';
type UserStatus = 'active' | 'frozen' | 'closed';

interface BankAccount {
  accountId: string;
  type: 'Checking' | 'Savings' | 'Treasury';
  number: string;
  routingNumber: string;
  iban: string;
  balance: number;
  apy?: number;
}

interface StoredLinkedExternalBank {
  id: string;
  referenceId: string;
  targetAccountId: string;
  targetAccountLabel: string;
  bankName: string;
  accountHolderName: string;
  accountType: 'Checking' | 'Savings' | 'Business Checking';
  accountLast4: string;
  routingLast4: string;
  country: string;
  swiftBic?: string;
  complianceConsented: boolean;
  achConsented: boolean;
  ownershipCertified: boolean;
  signerName: string;
  submittedAt: string;
  status: 'micro_deposit_pending' | 'verified';
}

interface StoredUser {
  uid: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  dob?: string;
  address?: string;
  employment?: string;
  tier?: AccountTier;
  role: UserRole;
  kycStatus: 'pending' | 'approved' | 'rejected';
  preferredLanguage: string;
  accounts: BankAccount[];
  preferences?: {
    language: string;
    balanceMasked: boolean;
    voiceEnabled: boolean;
    soundAlerts?: boolean;
    emailAlerts?: boolean;
    pushAlerts?: boolean;
    linkedExternalBanks?: StoredLinkedExternalBank[];
  };
  totpEnabled?: boolean;
  avatarUrl?: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
  lastLogin?: string;
}

interface StoredPendingSignup {
  id?: string;
  uid: string;
  username?: string;
  name: string;
  email: string;
  phone?: string;
  dob?: string;
  nationalIdMasked?: string;
  address?: string;
  employment?: string;
  tier: AccountTier;
  accountType: 'Checking' | 'Savings';
  preferredLanguage: string;
  kycDocs?: Array<{ name: string; type: string; sizeLabel: string }>;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: string;
  submittedAt: string;
  reviewedAt?: string;
}

interface CredentialRecord {
  uid: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface StoredTransaction {
  id: string;
  userId: string;
  userName?: string;
  fromAccountId: string;
  recipientName: string;
  recipientAccount?: string;
  amount: number;
  fee: number;
  note?: string;
  category?: string;
  type: string;
  status: 'completed' | 'declined' | 'failed';
  adminNote?: string;
  approvedBy?: string;
  fraudFlag?: boolean;
  relatedTxId?: string;
  receiptNumber?: string;
  createdAt: string;
  approvedAt?: string;
}

interface StoredPendingTransaction {
  id: string;
  userId: string;
  userName?: string;
  fromAccountId: string;
  recipientName: string;
  recipientAccount: string;
  amount: number;
  fee: number;
  note?: string;
  category?: string;
  type: 'credit' | 'debit' | 'transfer' | 'bill_payment';
  status: 'pending';
  fraudFlag: boolean;
  fraudReason?: string;
  createdAt: string;
}

interface StoredLoan {
  id: string;
  userId: string;
  userName?: string;
  product: string;
  amount: number;
  remainingBalance: number;
  termMonths: number;
  interestRate: number;
  monthlyPayment: number;
  purpose?: string;
  status: 'active' | 'paid' | 'defaulted';
  repaymentSchedule: Array<{
    installmentNumber: number;
    dueDate: string;
    amount: number;
    principal: number;
    interest: number;
    paid: boolean;
    paidAt?: string;
  }>;
  disbursedAt: string;
}

interface StoredPendingLoan {
  id: string;
  userId: string;
  userName?: string;
  product: string;
  amount: number;
  termMonths: number;
  interestRate?: number;
  purpose: string;
  annualIncome: number;
  employmentStatus?: string;
  docs?: string[];
  status: 'pending' | 'approved' | 'declined';
  adminNote?: string;
  reviewedBy?: string;
  createdAt: string;
  reviewedAt?: string;
}

interface StoredCard {
  id: string;
  userId: string;
  accountId: string;
  cardType?: 'debit' | 'credit';
  cardholderName: string;
  last4: string;
  maskedPan?: string;
  expiry: string;
  tier: AccountTier;
  status: 'active' | 'frozen';
  dailyLimit: number;
  monthlyLimit: number;
  spentMonth?: number;
  createdAt: string;
}

interface StoredScheduledPayment {
  id: string;
  userId: string;
  fromAccountId: string;
  payeeName: string;
  payeeCategory?: string;
  accountRef?: string;
  amount: number;
  dueDate: string;
  frequency: 'once' | 'monthly' | 'quarterly';
  status: 'scheduled' | 'paid' | 'paused';
  createdAt: string;
}

interface StoredNotification {
  id: string;
  userId: string;
  type: 'transaction' | 'loan' | 'kyc' | 'chat' | 'security' | 'system';
  title: string;
  body: string;
  read: boolean;
  link?: string;
  createdAt: string;
}

interface StoredChatSession {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  agentId?: string;
  status: 'open' | 'closed';
  lastMessage?: string;
  unreadForUser: number;
  unreadForAdmin: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredChatMessage {
  id: string;
  senderId: string;
  senderRole: 'customer' | 'admin' | 'support' | 'system';
  senderName?: string;
  text: string;
  createdAt: string;
}

interface StoredPlatformSettings {
  bankName: string;
  primaryColor?: string;
  accentColor?: string;
  wireFeeUsd: number;
  achFeeUsd: number;
  dailyTransferLimitUsd: number;
  fraudAlertThresholdUsd: number;
  maintenanceMode: boolean;
  announcement?: string;
  termsAndConditions?: string;
  updatedAt?: string;
  updatedBy?: string;
}

interface StoredAuditLog {
  id: string;
  adminId: string;
  adminEmail?: string;
  action: string;
  target: string;
  summary: string;
  beforeState?: string;
  afterState?: string;
  timestamp: string;
}

interface StoredContactRequest {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

interface ClaimedAdminPasscode {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface ClientSessionRecord {
  uid: string;
  email: string;
  expiresAt: number;
}

interface AdminSessionRecord {
  uid: string;
  email: string;
  expiresAt: number;
}

interface StoreData {
  signingKey: string;
  claimedPasscode: ClaimedAdminPasscode | null;
  users: Record<string, StoredUser>;
  pendingSignups: Record<string, StoredPendingSignup>;
  credentials: Record<string, CredentialRecord>;
  pendingTransactions: Record<string, StoredPendingTransaction>;
  transactions: Record<string, StoredTransaction>;
  pendingLoans: Record<string, StoredPendingLoan>;
  loans: Record<string, StoredLoan>;
  cards: Record<string, StoredCard>;
  scheduledPayments: Record<string, StoredScheduledPayment>;
  notifications: Record<string, StoredNotification[]>;
  chats: Record<string, StoredChatSession>;
  chatMessages: Record<string, StoredChatMessage[]>;
  auditLogs: StoredAuditLog[];
  contactRequests: StoredContactRequest[];
  platformSettings: StoredPlatformSettings;
  deletedUserEmails: string[];
  deletedTxIds: string[];
  deletedCardIds: string[];
  clientSessions: Record<string, ClientSessionRecord>;
  adminSessions: Record<string, AdminSessionRecord>;
}

const DEFAULT_SETTINGS: StoredPlatformSettings = {
  bankName: 'Heritage Capital Trust',
  primaryColor: '#0A2A5E',
  accentColor: '#D4AF37',
  wireFeeUsd: 15,
  achFeeUsd: 0,
  dailyTransferLimitUsd: 250000,
  fraudAlertThresholdUsd: 10000,
  maintenanceMode: false,
  announcement: '',
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function generateAccountNumber(): string {
  return `88${Math.floor(1000000000 + Math.random() * 8999999999)}`;
}

function generateIban(acctNum: string): string {
  return `US84HCTB021000021${acctNum}`;
}

function calculateMonthlyLoanPayment(principal: number, annualRatePct: number, termMonths: number): number {
  if (principal <= 0 || termMonths <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return Number((principal / termMonths).toFixed(2));
  const payment = (principal * r * Math.pow(1 + r, termMonths)) / (Math.pow(1 + r, termMonths) - 1);
  return Number(payment.toFixed(2));
}

function buildAmortizationSchedule(principal: number, annualRatePct: number, termMonths: number) {
  const monthly = calculateMonthlyLoanPayment(principal, annualRatePct, termMonths);
  const r = annualRatePct / 100 / 12;
  let balance = principal;
  const rows = [];
  const baseDate = new Date();
  for (let i = 1; i <= termMonths; i++) {
    const due = new Date(baseDate.getFullYear(), baseDate.getMonth() + i, baseDate.getDate());
    const interest = Number((balance * r).toFixed(2));
    const principalPart = i === termMonths ? Number(balance.toFixed(2)) : Number((monthly - interest).toFixed(2));
    balance = Math.max(0, Number((balance - principalPart).toFixed(2)));
    rows.push({
      installmentNumber: i,
      dueDate: due.toISOString().slice(0, 10),
      amount: i === termMonths ? Number((principalPart + interest).toFixed(2)) : monthly,
      principal: principalPart,
      interest,
      paid: false,
    });
  }
  return rows;
}

function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function verifySecretEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasswordAgainstRecord(password: string, rec: CredentialRecord | undefined): boolean {
  if (!rec) return false;
  const candidate = hashSecret(password, rec.salt);
  return verifySecretEquals(candidate, rec.hash);
}

function setPasswordForUid(store: StoreData, uid: string, plainPassword: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashSecret(plainPassword, salt);
  store.credentials[uid] = {
    uid,
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
}

function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const joanPassSalt = crypto.randomBytes(16).toString('hex');
  const joanInitialPassword = process.env.JOAN_INITIAL_PASSWORD || 'June111';
  const keanuPassSalt = crypto.randomBytes(16).toString('hex');
  const keanuInitialPassword = process.env.KEANU_INITIAL_PASSWORD || 'Admin111';

  return {
    signingKey: crypto.randomBytes(32).toString('hex'),
    claimedPasscode: null,
    users: {
      [JOAN_UID]: {
        uid: JOAN_UID,
        username: JOAN_USERNAME,
        name: 'Joan Luiser',
        email: JOAN_EMAIL,
        phone: '+1 (212) 555-0188',
        address: '740 Park Avenue, New York, NY 10021',
        employment: 'Private Principal',
        tier: 'Private',
        role: 'customer',
        kycStatus: 'approved',
        preferredLanguage: 'en',
        accounts: [
          {
            accountId: 'acct_chk_joan',
            type: 'Checking',
            number: '884019264102',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021884019264102',
            balance: 250000000.0,
            apy: 0.45,
          },
          {
            accountId: 'acct_sav_joan',
            type: 'Savings',
            number: '884019264209',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021884019264209',
            balance: 550050.0,
            apy: 4.65,
          },
        ],
        preferences: {
          language: 'en',
          balanceMasked: false,
          voiceEnabled: true,
          soundAlerts: true,
          emailAlerts: true,
          pushAlerts: true,
        },
        totpEnabled: false,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      [KEANU_UID]: {
        uid: KEANU_UID,
        username: KEANU_USERNAME,
        name: 'Keanu Reeves',
        email: KEANU_EMAIL,
        phone: '+1 (310) 555-0194',
        address: '100 Wilshire Boulevard, Suite 1800, Santa Monica, CA 90401',
        employment: 'Executive Managing Principal',
        tier: 'Private',
        role: 'admin',
        kycStatus: 'approved',
        preferredLanguage: 'en',
        accounts: [
          {
            accountId: 'acct_chk_keanu',
            type: 'Checking',
            number: '885124903104',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021885124903104',
            balance: 1850000.0,
            apy: 0.45,
          },
          {
            accountId: 'acct_sav_keanu',
            type: 'Savings',
            number: '885124903201',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021885124903201',
            balance: 4250000.0,
            apy: 4.65,
          },
          {
            accountId: 'acct_trs_keanu',
            type: 'Treasury',
            number: '885124903308',
            routingNumber: '021000021',
            iban: 'US84HCTB021000021885124903308',
            balance: 12500000.0,
            apy: 5.15,
          },
        ],
        preferences: {
          language: 'en',
          balanceMasked: false,
          voiceEnabled: true,
          soundAlerts: true,
          emailAlerts: true,
          pushAlerts: true,
        },
        totpEnabled: false,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    },
    pendingSignups: {},
    credentials: {
      [JOAN_UID]: {
        uid: JOAN_UID,
        salt: joanPassSalt,
        hash: hashSecret(joanInitialPassword, joanPassSalt),
        updatedAt: now,
      },
      [KEANU_UID]: {
        uid: KEANU_UID,
        salt: keanuPassSalt,
        hash: hashSecret(keanuInitialPassword, keanuPassSalt),
        updatedAt: now,
      },
    },
    pendingTransactions: {},
    transactions: {
      tx_joan_20260703_open: {
        id: 'tx_joan_20260703_open',
        userId: JOAN_UID,
        userName: 'Joan Luiser',
        fromAccountId: 'acct_chk_joan',
        recipientName: 'Heritage Capital Trust — Account Opening',
        recipientAccount: 'HCT-OPEN-2026',
        amount: 50.0,
        fee: 0,
        note: 'Initial checking account opening deposit (July 3, 2026)',
        category: 'Account Opening',
        type: 'credit',
        status: 'completed',
        receiptNumber: 'HCT-260703-01',
        fraudFlag: false,
        createdAt: '2026-07-03T10:15:00.000Z',
      },
      tx_joan_20260704_retire: {
        id: 'tx_joan_20260704_retire',
        userId: JOAN_UID,
        userName: 'Joan Luiser',
        fromAccountId: 'acct_chk_joan',
        recipientName: 'Institutional Retirement Buyout Settlement',
        recipientAccount: 'FEDWIRE-9940128',
        amount: 250000000.0,
        fee: 0,
        note: 'Retirement buyout payment settlement (July 4, 2026)',
        category: 'Retirement Buyout',
        type: 'credit',
        status: 'completed',
        receiptNumber: 'HCT-260704-02',
        fraudFlag: false,
        createdAt: '2026-07-04T14:30:00.000Z',
      },
      tx_joan_20260705_wf: {
        id: 'tx_joan_20260705_wf',
        userId: JOAN_UID,
        userName: 'Joan Luiser',
        fromAccountId: 'acct_chk_joan',
        recipientName: 'Wells Fargo Bank, N.A.',
        recipientAccount: 'WF-WIRE-882410',
        amount: 40000.0,
        fee: 15.0,
        note: 'Wire transfer to Wells Fargo — failed settlement (July 5, 2026)',
        category: 'External Wire',
        type: 'transfer',
        status: 'failed',
        adminNote: 'Wire transfer to Wells Fargo failed pending transfer enablement authorization.',
        receiptNumber: 'HCT-260705-03',
        fraudFlag: true,
        createdAt: '2026-07-05T11:20:00.000Z',
      },
      tx_joan_20260803_enable: {
        id: 'tx_joan_20260803_enable',
        userId: JOAN_UID,
        userName: 'Joan Luiser',
        fromAccountId: 'acct_chk_joan',
        recipientName: 'Heritage Clearing — Transfer Enablement',
        recipientAccount: 'HCT-ENABLE-803',
        amount: 1100.0,
        fee: 0,
        note: 'Transfer enablement payment — failed (August 3, 2026)',
        category: 'Compliance & Clearing',
        type: 'debit',
        status: 'failed',
        adminNote: 'Transfer enablement payment failed; awaiting re-authorization.',
        receiptNumber: 'HCT-260803-04',
        fraudFlag: false,
        createdAt: '2026-08-03T09:45:00.000Z',
      },
      tx_keanu_20260612_fund: {
        id: 'tx_keanu_20260612_fund',
        userId: KEANU_UID,
        userName: 'Keanu Reeves',
        fromAccountId: 'acct_chk_keanu',
        recipientName: 'Heritage Capital Trust — Private Capital Funding',
        recipientAccount: 'FEDWIRE-7710342',
        amount: 1850000.0,
        fee: 0,
        note: 'Operating checking initial institutional funding',
        category: 'Capital Funding',
        type: 'credit',
        status: 'completed',
        receiptNumber: 'HCT-260612-11',
        fraudFlag: false,
        createdAt: '2026-06-12T15:00:00.000Z',
      },
      tx_keanu_20260718_trs: {
        id: 'tx_keanu_20260718_trs',
        userId: KEANU_UID,
        userName: 'Keanu Reeves',
        fromAccountId: 'acct_trs_keanu',
        recipientName: 'US Treasury Liquidity Desk — Portfolio Settlement',
        recipientAccount: 'TRSY-2026-8840',
        amount: 12500000.0,
        fee: 0,
        note: 'T-Bill custody allocation settlement (5.15% APY)',
        category: 'Treasury Settlement',
        type: 'credit',
        status: 'completed',
        receiptNumber: 'HCT-260718-12',
        fraudFlag: false,
        createdAt: '2026-07-18T11:30:00.000Z',
      },
      tx_keanu_20260801_sav: {
        id: 'tx_keanu_20260801_sav',
        userId: KEANU_UID,
        userName: 'Keanu Reeves',
        fromAccountId: 'acct_sav_keanu',
        recipientName: 'Heritage Reserve — High-Yield Sweep',
        recipientAccount: 'HCT-HYSA-2026',
        amount: 4250000.0,
        fee: 0,
        note: 'High-yield savings reserve placement (4.65% APY)',
        category: 'Savings Reserve',
        type: 'credit',
        status: 'completed',
        receiptNumber: 'HCT-260801-13',
        fraudFlag: false,
        createdAt: '2026-08-01T09:10:00.000Z',
      },
      tx_keanu_20260814_div: {
        id: 'tx_keanu_20260814_div',
        userId: KEANU_UID,
        userName: 'Keanu Reeves',
        fromAccountId: 'acct_trs_keanu',
        recipientName: 'Quarterly Treasury Yield Distribution',
        recipientAccount: 'HCT-YIELD-Q3',
        amount: 160937.5,
        fee: 0,
        note: 'Monthly treasury coupon credited to custody reserve',
        category: 'Interest & Yield',
        type: 'credit',
        status: 'completed',
        receiptNumber: 'HCT-260814-14',
        fraudFlag: false,
        createdAt: '2026-08-14T16:45:00.000Z',
      },
    },
    pendingLoans: {},
    loans: {},
    cards: {
      card_cc_joanreeves: {
        id: 'card_cc_joanreeves',
        userId: JOAN_UID,
        accountId: 'acct_chk_joan',
        cardType: 'credit',
        cardholderName: 'JOAN LUISER',
        last4: '8841',
        maskedPan: '4532 •••• •••• 8841',
        expiry: '07/30',
        tier: 'Private',
        status: 'active',
        dailyLimit: 50000,
        monthlyLimit: 200000,
        spentMonth: 0,
        createdAt: now,
      },
      card_cc_keanureeves: {
        id: 'card_cc_keanureeves',
        userId: KEANU_UID,
        accountId: 'acct_chk_keanu',
        cardType: 'credit',
        cardholderName: 'KEANU REEVES',
        last4: '9104',
        maskedPan: '4532 •••• •••• 9104',
        expiry: '09/30',
        tier: 'Private',
        status: 'active',
        dailyLimit: 50000,
        monthlyLimit: 250000,
        spentMonth: 4280,
        createdAt: now,
      },
    },
    scheduledPayments: {},
    notifications: {
      [JOAN_UID]: [
        {
          id: 'notif_joan_welcome',
          userId: JOAN_UID,
          type: 'system',
          title: 'Private Portfolio Synchronized',
          body: 'Welcome Joan Luiser. Your USD Checking, High-Yield Savings, and $200,000 Private Credit Card are active.',
          read: false,
          link: '/dashboard/accounts',
          createdAt: now,
        },
      ],
      [KEANU_UID]: [
        {
          id: 'notif_keanu_welcome',
          userId: KEANU_UID,
          type: 'system',
          title: 'Executive Portfolio & Funds Active',
          body: 'Welcome Keanu Reeves. Your Checking ($1.85M), High-Yield Savings ($4.25M), Treasury Custody ($12.50M), and Executive Console access are synchronized.',
          read: false,
          link: '/dashboard/accounts',
          createdAt: now,
        },
      ],
    },
    chats: {},
    chatMessages: {},
    auditLogs: [],
    contactRequests: [],
    platformSettings: { ...DEFAULT_SETTINGS },
    deletedUserEmails: [],
    deletedTxIds: [],
    deletedCardIds: [],
    clientSessions: {},
    adminSessions: {},
  };
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const fresh = createInitialStore();
      saveStore(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData> & Record<string, unknown>;
    const defaults = createInitialStore();
    const merged: StoreData = {
      signingKey: typeof parsed.signingKey === 'string' && parsed.signingKey ? parsed.signingKey : defaults.signingKey,
      claimedPasscode: parsed.claimedPasscode ?? null,
      users: parsed.users || defaults.users,
      pendingSignups: parsed.pendingSignups || {},
      credentials: parsed.credentials || defaults.credentials,
      pendingTransactions: parsed.pendingTransactions || {},
      transactions: parsed.transactions || defaults.transactions,
      pendingLoans: parsed.pendingLoans || {},
      loans: parsed.loans || {},
      cards: parsed.cards || defaults.cards,
      scheduledPayments: parsed.scheduledPayments || {},
      notifications: parsed.notifications || defaults.notifications,
      chats: parsed.chats || {},
      chatMessages: parsed.chatMessages || {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      contactRequests: Array.isArray(parsed.contactRequests) ? parsed.contactRequests : [],
      platformSettings: { ...DEFAULT_SETTINGS, ...(parsed.platformSettings || {}) },
      deletedUserEmails: Array.isArray(parsed.deletedUserEmails) ? parsed.deletedUserEmails : [],
      deletedTxIds: Array.isArray(parsed.deletedTxIds) ? parsed.deletedTxIds : [],
      deletedCardIds: Array.isArray(parsed.deletedCardIds) ? parsed.deletedCardIds : [],
      clientSessions: parsed.clientSessions || {},
      adminSessions: parsed.adminSessions || {},
    };

    let reconciled = false;

    const ensureSeededClient = (opts: {
      uid: string;
      email: string;
      initialPwd: string;
      cardIds: string[];
      txPrefix: string;
    }) => {
      if (merged.deletedUserEmails.includes(opts.email)) return;
      const existing = Object.values(merged.users).find(
        (u) => u.email.toLowerCase() === opts.email
      );
      if (!existing) {
        merged.users[opts.uid] = defaults.users[opts.uid];
        merged.credentials[opts.uid] = defaults.credentials[opts.uid];
        opts.cardIds.forEach((cid) => {
          if (!merged.deletedCardIds.includes(cid) && !merged.cards[cid] && defaults.cards[cid]) {
            merged.cards[cid] = defaults.cards[cid];
          }
        });
        Object.entries(defaults.transactions).forEach(([k, v]) => {
          if (k.startsWith(opts.txPrefix) && !merged.deletedTxIds.includes(k) && !merged.transactions[k]) {
            merged.transactions[k] = v;
          }
        });
        if (!merged.notifications[opts.uid] && defaults.notifications[opts.uid]) {
          merged.notifications[opts.uid] = defaults.notifications[opts.uid];
        }
        reconciled = true;
      } else {
        if (!merged.credentials[existing.uid]) {
          setPasswordForUid(merged, existing.uid, opts.initialPwd);
          reconciled = true;
        }
        if (merged.users[existing.uid] && existing.uid === KEANU_UID) {
          // Ensure Keanu keeps full accounts array if somehow empty
          if (!Array.isArray(existing.accounts) || existing.accounts.length === 0) {
            existing.accounts = defaults.users[KEANU_UID].accounts;
            reconciled = true;
          }
        }
      }
    };

    ensureSeededClient({
      uid: JOAN_UID,
      email: JOAN_EMAIL,
      initialPwd: process.env.JOAN_INITIAL_PASSWORD || 'June111',
      cardIds: ['card_cc_joanreeves'],
      txPrefix: 'tx_joan_',
    });

    ensureSeededClient({
      uid: KEANU_UID,
      email: KEANU_EMAIL,
      initialPwd: process.env.KEANU_INITIAL_PASSWORD || 'Admin111',
      cardIds: ['card_cc_keanureeves'],
      txPrefix: 'tx_keanu_',
    });

    if (reconciled) {
      saveStore(merged);
    }

    return merged;
  } catch (err) {
    console.error('Failed to read persisted store, reinitializing cleanly:', err);
    const fresh = createInitialStore();
    saveStore(fresh);
    return fresh;
  }
}

function saveStore(store: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

const store = loadStore();
const SIGNING_SECRET = process.env.SESSION_SECRET || store.signingKey;

function createSignedClientToken(uid: string, email: string, persist = true): string {
  const tokenId = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(`cli:${tokenId}:${uid}:${email}`).digest('hex');
  const token = `${tokenId}.${sig}`;
  const ttlMs = persist ? 1000 * 60 * 60 * 24 * 7 : 1000 * 60 * 60 * 12;
  store.clientSessions[token] = {
    uid,
    email,
    expiresAt: Date.now() + ttlMs,
  };
  saveStore(store);
  return token;
}

function createSignedAdminToken(uid: string, email: string): string {
  const tokenId = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(`adm:${tokenId}:${uid}:${email}`).digest('hex');
  const token = `${tokenId}.${sig}`;
  store.adminSessions[token] = {
    uid,
    email,
    expiresAt: Date.now() + 1000 * 60 * 60 * 8,
  };
  saveStore(store);
  return token;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const map: Record<string, string> = {};
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        map[k] = decodeURIComponent(v);
      } catch {
        map[k] = v;
      }
    }
  });
  return map;
}

function setSessionCookie(req: Request, res: Response, token: string, persist: boolean): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `hct_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Partitioned',
  ];
  if (isHttps) parts.push('Secure');
  if (persist) parts.push(`Max-Age=${60 * 60 * 24 * 7}`);
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    'hct_session=',
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Partitioned',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractClientToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.hct_session) {
    return { token: cookies.hct_session, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function getValidClientSession(req: Request): ClientSessionRecord | null {
  const { token, viaCookie } = extractClientToken(req);
  if (!token) return null;
  if (viaCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.origin;
    const host = req.get('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return null;
        }
      } catch {
        return null;
      }
    }
  }
  const rec = store.clientSessions[token];
  if (!rec) return null;
  if (rec.expiresAt <= Date.now()) {
    delete store.clientSessions[token];
    saveStore(store);
    return null;
  }
  return rec;
}

function getValidAdminSession(req: Request): AdminSessionRecord | null {
  const xAdmin = req.headers['x-admin-token'];
  const headerToken = typeof xAdmin === 'string' && xAdmin.trim() ? xAdmin.trim() : null;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const token = headerToken || bearerToken;
  if (!token) return null;
  const rec = store.adminSessions[token];
  if (!rec) return null;
  if (rec.expiresAt <= Date.now()) {
    delete store.adminSessions[token];
    saveStore(store);
    return null;
  }
  return rec;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function findUserByIdentifier(identifier: string): StoredUser | undefined {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return undefined;
  return Object.values(store.users).find(
    (u) => u.email.toLowerCase() === clean || (u.username && u.username.toLowerCase() === clean)
  );
}

function sanitizeUser(user: StoredUser) {
  const cred = store.credentials[user.uid];
  return {
    ...user,
    hasPassword: Boolean(cred),
    passwordUpdatedAt: cred?.updatedAt || null,
    authProvider: cred ? 'Credentials + Portal' : 'Federated / Pending',
  };
}

function findPendingByIdentifier(identifier: string): StoredPendingSignup | undefined {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return undefined;
  return Object.values(store.pendingSignups).find(
    (p) => p.email.toLowerCase() === clean || (p.username && p.username.toLowerCase() === clean)
  );
}

function sortDescByDate<T extends { createdAt?: string; submittedAt?: string; disbursedAt?: string; timestamp?: string; updatedAt?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const da = Date.parse(a.createdAt || a.submittedAt || a.disbursedAt || a.timestamp || a.updatedAt || '') || 0;
    const db = Date.parse(b.createdAt || b.submittedAt || b.disbursedAt || b.timestamp || b.updatedAt || '') || 0;
    return db - da;
  });
}

function addNotification(
  uid: string,
  payload: Omit<StoredNotification, 'id' | 'userId' | 'read' | 'createdAt'>
): void {
  if (!store.notifications[uid]) store.notifications[uid] = [];
  store.notifications[uid].unshift({
    id: makeId('notif'),
    userId: uid,
    ...payload,
    read: false,
    createdAt: new Date().toISOString(),
  });
  store.notifications[uid] = store.notifications[uid].slice(0, 50);
}

function addAuditLog(
  adminId: string,
  adminEmail: string,
  action: string,
  target: string,
  summary: string,
  beforeState = '{}',
  afterState = '{}'
): void {
  store.auditLogs.unshift({
    id: makeId('audit'),
    adminId,
    adminEmail,
    action,
    target,
    summary: summary.slice(0, 390),
    beforeState,
    afterState,
    timestamp: new Date().toISOString(),
  });
  store.auditLogs = store.auditLogs.slice(0, 300);
}

function requireClientAuth(req: Request, res: Response, next: NextFunction): void {
  const session = getValidClientSession(req);
  if (!session) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  (req as Request & { clientSession: ClientSessionRecord }).clientSession = session;
  next();
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const adminSession = getValidAdminSession(req);
  if (!adminSession) {
    res.status(401).json({ error: 'Executive session required or expired. Please unlock the executive console.' });
    return;
  }
  (req as Request & { adminSession: AdminSessionRecord }).adminSession = adminSession;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'operational', institution: 'Heritage Capital Trust', currency: 'USD' });
  });

  app.get('/api/platform-settings', (_req, res) => {
    res.json({ settings: store.platformSettings });
  });

  app.post('/api/contact', (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide your name and a valid email address.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 5) {
      res.status(400).json({ error: 'Please include a brief description of your inquiry.' });
      return;
    }
    store.contactRequests.unshift({
      id: makeId('req'),
      name: name.trim().slice(0, 120),
      email: email.trim().slice(0, 180),
      subject: typeof subject === 'string' && subject.trim() ? subject.trim().slice(0, 160) : 'Private Client Inquiry',
      message: message.trim().slice(0, 2000),
      createdAt: new Date().toISOString(),
    });
    store.contactRequests = store.contactRequests.slice(0, 100);
    saveStore(store);
    res.json({ ok: true, message: 'Your inquiry has been dispatched to the Private Client Desk.' });
  });

  // =========================================================================
  // AUTHENTICATION ENDPOINTS
  // =========================================================================

  app.post('/api/auth/login', (req, res) => {
    const { identifier, email, password, rememberMe } = req.body ?? {};
    const rawId = typeof identifier === 'string' ? identifier : typeof email === 'string' ? email : '';
    if (!rawId.trim() || typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Please enter both your email/username and password.' });
      return;
    }

    const user = findUserByIdentifier(rawId);
    const pending = user ? undefined : findPendingByIdentifier(rawId);
    const targetUid = user?.uid || pending?.uid;

    if (!targetUid) {
      res.status(401).json({
        error: 'We could not find an account matching that email or username. Please check your entry or open a new account.',
      });
      return;
    }

    const cred = store.credentials[targetUid];
    if (!verifyPasswordAgainstRecord(password, cred)) {
      res.status(401).json({
        error: 'Incorrect password for this account. Please check your credentials and try again.',
      });
      return;
    }

    const targetEmail = user?.email || pending?.email || '';
    const persist = rememberMe !== false;
    const token = createSignedClientToken(targetUid, targetEmail, persist);
    setSessionCookie(req, res, token, persist);

    if (user) {
      user.lastLogin = new Date().toISOString();
      saveStore(store);
    }

    const isAdmin = Boolean(user && (user.role === 'admin' || user.email.toLowerCase() === OWNER_ADMIN_EMAIL));
    const isSupport = Boolean(user && (user.role === 'support' || isAdmin));

    res.json({
      token,
      uid: targetUid,
      userProfile: user ? sanitizeUser(user) : null,
      pendingSignup: pending || null,
      isAdmin,
      isSupport,
      message: user
        ? `Welcome back, ${user.name}. Your USD treasury session is active.`
        : pending?.status === 'rejected'
        ? 'Additional compliance verification is required for your application.'
        : 'Signed in. Your KYC verification application is currently under review.',
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const {
      name,
      email,
      username,
      password,
      phone,
      dob,
      nationalIdMasked,
      address,
      employment,
      tier,
      accountType,
      preferredLanguage,
      kycDocs,
    } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your full legal name.' });
      return;
    }
    if (typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const normEmail = normalizeEmail(email);
    const normUsername = typeof username === 'string' && username.trim().length >= 2
      ? normalizeUsername(username)
      : undefined;

    const existingUser = Object.values(store.users).find(
      (u) => u.email.toLowerCase() === normEmail || (normUsername && u.username?.toLowerCase() === normUsername)
    );
    const existingPending = Object.values(store.pendingSignups).find(
      (p) =>
        p.status !== 'rejected' &&
        (p.email.toLowerCase() === normEmail || (normUsername && p.username?.toLowerCase() === normUsername))
    );

    if (existingUser) {
      res.status(409).json({
        error: 'An active account with this email or username already exists. Please sign in instead.',
      });
      return;
    }
    if (existingPending) {
      res.status(409).json({
        error: 'An onboarding application for this email is already pending verification. Sign in to track its status.',
      });
      return;
    }

    const now = new Date().toISOString();
    const uid = makeId('client');
    const resolvedTier: AccountTier = ['Personal', 'Premium', 'Private'].includes(tier) ? tier : 'Premium';
    const resolvedAccountType: 'Checking' | 'Savings' = accountType === 'Savings' ? 'Savings' : 'Checking';

    const pendingRecord: StoredPendingSignup = {
      id: uid,
      uid,
      ...(normUsername ? { username: normUsername } : {}),
      name: name.trim().slice(0, 120),
      email: normEmail,
      phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
      dob: typeof dob === 'string' ? dob : '',
      nationalIdMasked: typeof nationalIdMasked === 'string' ? nationalIdMasked : '',
      address: typeof address === 'string' ? address.trim().slice(0, 300) : '',
      employment: typeof employment === 'string' ? employment.trim().slice(0, 160) : '',
      tier: resolvedTier,
      accountType: resolvedAccountType,
      preferredLanguage: typeof preferredLanguage === 'string' ? preferredLanguage : 'en',
      kycDocs: Array.isArray(kycDocs)
        ? kycDocs.slice(0, 6).map((d: { name?: string; type?: string; sizeLabel?: string }) => ({
            name: String(d?.name || 'Document').slice(0, 100),
            type: String(d?.type || 'application/pdf').slice(0, 50),
            sizeLabel: String(d?.sizeLabel || 'Uploaded').slice(0, 20),
          }))
        : [],
      status: 'pending',
      submittedAt: now,
    };

    store.pendingSignups[uid] = pendingRecord;
    setPasswordForUid(store, uid, password);
    const token = createSignedClientToken(uid, normEmail, true);
    setSessionCookie(req, res, token, true);
    saveStore(store);

    res.status(201).json({
      token,
      uid,
      pendingSignup: pendingRecord,
      message: 'Your KYC application has been submitted and is now awaiting compliance approval.',
    });
  });

  app.get('/api/auth/session', (req, res) => {
    const session = getValidClientSession(req);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    const user = store.users[session.uid] || null;
    const pending = store.pendingSignups[session.uid] || null;
    const isAdmin = Boolean(user && (user.role === 'admin' || user.email.toLowerCase() === OWNER_ADMIN_EMAIL));
    const isSupport = Boolean(user && (user.role === 'support' || isAdmin));

    res.json({
      authenticated: true,
      uid: session.uid,
      userProfile: user ? sanitizeUser(user) : null,
      pendingSignup: pending,
      isAdmin,
      isSupport,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const { token } = extractClientToken(req);
    if (token && store.clientSessions[token]) {
      delete store.clientSessions[token];
      saveStore(store);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true, message: 'You have been securely signed out.' });
  });

  app.post('/api/auth/change-password', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    const cred = store.credentials[clientSession.uid];
    if (!verifyPasswordAgainstRecord(currentPassword, cred)) {
      res.status(401).json({ error: 'Current password is incorrect. Please try again.' });
      return;
    }
    setPasswordForUid(store, clientSession.uid, newPassword);
    addNotification(clientSession.uid, {
      type: 'security',
      title: 'Account Password Updated',
      body: 'Your Heritage Capital Trust sign-in password was updated successfully.',
      link: '/dashboard/settings',
    });
    saveStore(store);
    res.json({ ok: true, message: 'Your password has been updated securely.' });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { identifier } = req.body ?? {};
    if (typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ error: 'Please enter your registered email address or username.' });
      return;
    }
    const user = findUserByIdentifier(identifier);
    if (user) {
      store.contactRequests.unshift({
        id: makeId('req'),
        name: user.name,
        email: user.email,
        subject: 'Password Recovery Verification Request',
        message: `Automated password recovery request submitted for ${user.email} (${user.uid}).`,
        createdAt: new Date().toISOString(),
      });
      saveStore(store);
    }
    res.json({
      ok: true,
      message:
        'If an account matches that email or username, our Private Client Desk has logged a verification recovery request. You may also contact support for immediate credential reset.',
    });
  });

  // =========================================================================
  // CUSTOMER PORTAL SYNC & BANKING ACTIONS
  // =========================================================================

  app.get('/api/portal/sync', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const uid = clientSession.uid;
    const userProfile = store.users[uid] || null;
    const pendingSignup = store.pendingSignups[uid] || null;
    const chatId = `chat_${uid}`;

    res.json({
      userProfile: userProfile ? sanitizeUser(userProfile) : null,
      pendingSignup,
      transactions: sortDescByDate(Object.values(store.transactions).filter((t) => t.userId === uid)),
      pendingTransactions: sortDescByDate(Object.values(store.pendingTransactions).filter((t) => t.userId === uid)),
      loans: sortDescByDate(Object.values(store.loans).filter((l) => l.userId === uid)),
      pendingLoans: sortDescByDate(Object.values(store.pendingLoans).filter((l) => l.userId === uid)),
      cards: sortDescByDate(Object.values(store.cards).filter((c) => c.userId === uid)),
      scheduledPayments: Object.values(store.scheduledPayments)
        .filter((s) => s.userId === uid)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      notifications: sortDescByDate(store.notifications[uid] || []),
      chatSession: store.chats[chatId] || null,
      chatMessages: store.chatMessages[chatId] || [],
      platformSettings: store.platformSettings,
    });
  });

  app.post('/api/portal/transactions', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const user = store.users[clientSession.uid];
    if (!user || user.kycStatus !== 'approved' || user.status !== 'active') {
      res.status(403).json({ error: 'Only active, KYC-approved accounts can initiate transfers.' });
      return;
    }

    const { fromAccountId, recipientName, recipientAccount, amount, fee, note, category, type } = req.body ?? {};
    const numAmount = Number(amount);
    const numFee = Number(fee) || 0;
    if (!fromAccountId || !recipientName || Number.isNaN(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Please specify a valid source account, recipient, and USD amount.' });
      return;
    }
    const acct = user.accounts.find((a) => a.accountId === fromAccountId);
    if (!acct) {
      res.status(400).json({ error: 'Selected source account was not found.' });
      return;
    }
    if (type !== 'credit' && acct.balance < numAmount + numFee) {
      res.status(400).json({ error: 'Insufficient USD balance for this transaction plus fees.' });
      return;
    }

    const txId = makeId('ptx');
    const fraudFlag = numAmount >= store.platformSettings.fraudAlertThresholdUsd;
    const ptx: StoredPendingTransaction = {
      id: txId,
      userId: user.uid,
      userName: user.name,
      fromAccountId,
      recipientName: String(recipientName).trim().slice(0, 140),
      recipientAccount: String(recipientAccount || '').trim().slice(0, 64),
      amount: Number(numAmount.toFixed(2)),
      fee: Number(numFee.toFixed(2)),
      note: String(note || '').trim().slice(0, 300),
      category: String(category || 'Transfer').slice(0, 60),
      type: ['credit', 'debit', 'transfer', 'bill_payment'].includes(type) ? type : 'transfer',
      status: 'pending',
      fraudFlag,
      ...(fraudFlag
        ? {
            fraudReason: `Amount ($${numAmount.toLocaleString('en-US')}) meets or exceeds automated threshold ($${store.platformSettings.fraudAlertThresholdUsd.toLocaleString('en-US')}).`,
          }
        : {}),
      createdAt: new Date().toISOString(),
    };
    store.pendingTransactions[txId] = ptx;
    saveStore(store);
    res.status(201).json({ id: txId, pendingTransaction: ptx, message: 'Transfer submitted for clearing authorization.' });
  });

  app.post('/api/portal/loans', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const user = store.users[clientSession.uid];
    if (!user || user.kycStatus !== 'approved') {
      res.status(403).json({ error: 'Account approval required before applying for credit facilities.' });
      return;
    }
    const { product, amount, termMonths, interestRate, purpose, annualIncome, employmentStatus, docs } = req.body ?? {};
    const numAmount = Number(amount);
    if (!product || Number.isNaN(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Enter a valid loan product and USD principal amount.' });
      return;
    }
    const loanId = makeId('ploan');
    const pendingLoan: StoredPendingLoan = {
      id: loanId,
      userId: user.uid,
      userName: user.name,
      product: String(product),
      amount: Number(numAmount.toFixed(2)),
      termMonths: Number(termMonths) || 36,
      interestRate: Number(interestRate) || 6.25,
      purpose: String(purpose || '').trim().slice(0, 400),
      annualIncome: Number(annualIncome) || 0,
      employmentStatus: String(employmentStatus || user.employment || '').trim().slice(0, 120),
      docs: Array.isArray(docs) ? docs.slice(0, 6).map(String) : [],
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    store.pendingLoans[loanId] = pendingLoan;
    saveStore(store);
    res.status(201).json({ id: loanId, pendingLoan, message: 'Loan application submitted for underwriting review.' });
  });

  app.post('/api/portal/cards', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const user = store.users[clientSession.uid];
    if (!user || user.kycStatus !== 'approved') {
      res.status(403).json({ error: 'Only verified clients may issue cards.' });
      return;
    }
    const { accountId, cardType, tier, dailyLimit, monthlyLimit } = req.body ?? {};
    const cardId = makeId('card');
    const last4 = String(Math.floor(1000 + Math.random() * 9000));
    const expYear = String(new Date().getFullYear() + 4).slice(-2);
    const card: StoredCard = {
      id: cardId,
      userId: user.uid,
      accountId: String(accountId || user.accounts[0]?.accountId || ''),
      cardType: cardType === 'credit' ? 'credit' : 'debit',
      cardholderName: user.name.toUpperCase(),
      last4,
      maskedPan: `4532 •••• •••• ${last4}`,
      expiry: `12/${expYear}`,
      tier: tier || user.tier || 'Private',
      status: 'active',
      dailyLimit: Number(dailyLimit) || 15000,
      monthlyLimit: Number(monthlyLimit) || 75000,
      spentMonth: 0,
      createdAt: new Date().toISOString(),
    };
    store.cards[cardId] = card;
    saveStore(store);
    res.status(201).json({ id: cardId, card, message: 'Card issued successfully.' });
  });

  app.patch('/api/portal/cards/:cardId', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const card = store.cards[req.params.cardId];
    if (!card || card.userId !== clientSession.uid) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const { status, dailyLimit, monthlyLimit } = req.body ?? {};
    if (status === 'active' || status === 'frozen') card.status = status;
    if (typeof dailyLimit === 'number' && !Number.isNaN(dailyLimit)) card.dailyLimit = dailyLimit;
    if (typeof monthlyLimit === 'number' && !Number.isNaN(monthlyLimit)) card.monthlyLimit = monthlyLimit;
    saveStore(store);
    res.json({ ok: true, card, message: 'Card controls updated.' });
  });

  app.post('/api/portal/scheduled-payments', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const { fromAccountId, payeeName, payeeCategory, accountRef, amount, dueDate, frequency } = req.body ?? {};
    const id = makeId('sched');
    const rec: StoredScheduledPayment = {
      id,
      userId: clientSession.uid,
      fromAccountId: String(fromAccountId || ''),
      payeeName: String(payeeName || '').trim(),
      payeeCategory: String(payeeCategory || 'General').trim(),
      accountRef: String(accountRef || '').trim(),
      amount: Number(Number(amount).toFixed(2)) || 0,
      dueDate: String(dueDate || new Date().toISOString().slice(0, 10)),
      frequency: ['once', 'monthly', 'quarterly'].includes(frequency) ? frequency : 'monthly',
      status: 'scheduled',
      createdAt: new Date().toISOString(),
    };
    store.scheduledPayments[id] = rec;
    saveStore(store);
    res.status(201).json({ id, scheduledPayment: rec });
  });

  app.patch('/api/portal/scheduled-payments/:id', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const item = store.scheduledPayments[req.params.id];
    if (!item || item.userId !== clientSession.uid) {
      res.status(404).json({ error: 'Scheduled payment not found.' });
      return;
    }
    const { status } = req.body ?? {};
    if (status === 'scheduled' || status === 'paused') {
      item.status = status;
      saveStore(store);
    }
    res.json({ ok: true, scheduledPayment: item });
  });

  app.delete('/api/portal/scheduled-payments/:id', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const item = store.scheduledPayments[req.params.id];
    if (!item || item.userId !== clientSession.uid) {
      res.status(404).json({ error: 'Scheduled payment not found.' });
      return;
    }
    delete store.scheduledPayments[req.params.id];
    saveStore(store);
    res.json({ ok: true });
  });

  app.patch('/api/portal/profile', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const user = store.users[clientSession.uid];
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const { username, name, phone, address, employment, preferredLanguage, preferences, totpEnabled } = req.body ?? {};
    if (typeof username === 'string' && username.trim().length >= 2) {
      const cleanU = normalizeUsername(username);
      const conflict = Object.values(store.users).find(
        (u) => u.uid !== user.uid && u.username?.toLowerCase() === cleanU
      );
      if (conflict) {
        res.status(409).json({ error: 'That username is already in use by another account.' });
        return;
      }
      user.username = cleanU.slice(0, 60);
    }
    if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim().slice(0, 120);
    if (typeof phone === 'string') user.phone = phone.trim().slice(0, 40);
    if (typeof address === 'string') user.address = address.trim().slice(0, 300);
    if (typeof employment === 'string') user.employment = employment.trim().slice(0, 160);
    if (typeof preferredLanguage === 'string') user.preferredLanguage = preferredLanguage;
    if (typeof totpEnabled === 'boolean') user.totpEnabled = totpEnabled;
    if (preferences && typeof preferences === 'object') {
      const incomingBanks: StoredLinkedExternalBank[] | undefined = Array.isArray(preferences.linkedExternalBanks)
        ? preferences.linkedExternalBanks
            .slice(0, 10)
            .filter((b: unknown): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
            .map((b: Record<string, unknown>): StoredLinkedExternalBank => ({
              id: String(b.id || `ext_${Date.now()}`).slice(0, 64),
              referenceId: String(b.referenceId || '').slice(0, 48),
              targetAccountId: String(b.targetAccountId || '').slice(0, 64),
              targetAccountLabel: String(b.targetAccountLabel || '').slice(0, 80),
              bankName: String(b.bankName || '').slice(0, 120),
              accountHolderName: String(b.accountHolderName || '').slice(0, 120),
              accountType:
                b.accountType === 'Savings' || b.accountType === 'Business Checking'
                  ? b.accountType
                  : 'Checking',
              accountLast4: String(b.accountLast4 || '').replace(/\D/g, '').slice(-4),
              routingLast4: String(b.routingLast4 || '').replace(/\D/g, '').slice(-4),
              country: String(b.country || 'United States').slice(0, 80),
              swiftBic: b.swiftBic ? String(b.swiftBic).slice(0, 24) : undefined,
              complianceConsented: Boolean(b.complianceConsented),
              achConsented: Boolean(b.achConsented),
              ownershipCertified: Boolean(b.ownershipCertified),
              signerName: String(b.signerName || '').slice(0, 120),
              submittedAt: String(b.submittedAt || new Date().toISOString()).slice(0, 40),
              status: b.status === 'verified' ? 'verified' : 'micro_deposit_pending',
            }))
        : user.preferences?.linkedExternalBanks;

      user.preferences = {
        language: preferences.language || user.preferredLanguage || 'en',
        balanceMasked: Boolean(preferences.balanceMasked),
        voiceEnabled: preferences.voiceEnabled ?? true,
        soundAlerts: preferences.soundAlerts ?? user.preferences?.soundAlerts ?? true,
        emailAlerts: preferences.emailAlerts ?? true,
        pushAlerts: preferences.pushAlerts ?? true,
        ...(incomingBanks ? { linkedExternalBanks: incomingBanks } : {}),
      };
    }
    user.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ok: true, userProfile: sanitizeUser(user), message: 'Profile and security preferences updated.' });
  });

  app.post('/api/portal/avatar', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const user = store.users[clientSession.uid];
    if (!user) {
      res.status(404).json({ error: 'Client profile not found.' });
      return;
    }
    const { avatarUrl } = req.body ?? {};
    if (avatarUrl !== '' && (typeof avatarUrl !== 'string' || (!avatarUrl.startsWith('https://') && !avatarUrl.startsWith('data:image/')))) {
      res.status(400).json({ error: 'Invalid avatar format.' });
      return;
    }
    user.avatarUrl = avatarUrl ? avatarUrl.slice(0, 600000) : '';
    user.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ ok: true, userProfile: sanitizeUser(user), message: avatarUrl ? 'Client portrait saved securely.' : 'Client portrait removed.' });
  });

  app.patch('/api/portal/notifications/:id/read', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const list = store.notifications[clientSession.uid] || [];
    const item = list.find((n) => n.id === req.params.id);
    if (item) {
      item.read = true;
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.post('/api/portal/notifications/read-all', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const list = store.notifications[clientSession.uid] || [];
    let changed = false;
    list.forEach((n) => {
      if (!n.read) {
        n.read = true;
        changed = true;
      }
    });
    if (changed) saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/portal/chat/open', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const user = store.users[clientSession.uid];
    const pending = store.pendingSignups[clientSession.uid];
    const chatId = `chat_${clientSession.uid}`;
    const greetingText =
      typeof req.body?.greetingText === 'string' && req.body.greetingText.trim()
        ? req.body.greetingText.trim()
        : 'A Heritage Capital Trust specialist will assist you shortly.';
    const now = new Date().toISOString();
    const existing = store.chats[chatId];
    if (!existing || existing.status === 'closed') {
      store.chats[chatId] = {
        id: chatId,
        userId: clientSession.uid,
        userName: user?.name || pending?.name || 'Private Client',
        userEmail: user?.email || pending?.email || clientSession.email,
        status: 'open',
        lastMessage: greetingText.slice(0, 480),
        unreadForUser: 1,
        unreadForAdmin: 1,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      if (!store.chatMessages[chatId]) store.chatMessages[chatId] = [];
      store.chatMessages[chatId].push({
        id: makeId('msg'),
        senderId: 'system',
        senderRole: 'system',
        senderName: 'Heritage Capital Trust Desk',
        text: greetingText,
        createdAt: now,
      });
      saveStore(store);
    }
    res.json({ chatId, session: store.chats[chatId], messages: store.chatMessages[chatId] || [] });
  });

  app.post('/api/portal/chat/message', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const chatId = `chat_${clientSession.uid}`;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    const user = store.users[clientSession.uid];
    const pending = store.pendingSignups[clientSession.uid];
    const now = new Date().toISOString();
    if (!store.chats[chatId]) {
      store.chats[chatId] = {
        id: chatId,
        userId: clientSession.uid,
        userName: user?.name || pending?.name || 'Private Client',
        userEmail: user?.email || pending?.email || clientSession.email,
        status: 'open',
        lastMessage: text.slice(0, 480),
        unreadForUser: 0,
        unreadForAdmin: 1,
        createdAt: now,
        updatedAt: now,
      };
    } else {
      store.chats[chatId].status = 'open';
      store.chats[chatId].lastMessage = text.slice(0, 480);
      store.chats[chatId].unreadForUser = 0;
      store.chats[chatId].unreadForAdmin = (store.chats[chatId].unreadForAdmin || 0) + 1;
      store.chats[chatId].updatedAt = now;
    }
    if (!store.chatMessages[chatId]) store.chatMessages[chatId] = [];
    const msg: StoredChatMessage = {
      id: makeId('msg'),
      senderId: clientSession.uid,
      senderRole: 'customer',
      senderName: user?.name || pending?.name || 'Client',
      text,
      createdAt: now,
    };
    store.chatMessages[chatId].push(msg);
    saveStore(store);
    res.json({ ok: true, message: msg, messages: store.chatMessages[chatId] });
  });

  app.post('/api/portal/chat/read', requireClientAuth, (req, res) => {
    const { clientSession } = req as Request & { clientSession: ClientSessionRecord };
    const chatId = `chat_${clientSession.uid}`;
    if (store.chats[chatId]) {
      store.chats[chatId].unreadForUser = 0;
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // EXECUTIVE CONTROL PLANE AUTH & ADMIN SYNC / CRUD
  // =========================================================================

  app.get('/api/admin/status', (req, res) => {
    const validSession = getValidAdminSession(req);
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const mode = envPasscode.length > 0 ? 'env' : store.claimedPasscode ? 'claimed' : 'unclaimed';

    res.json({
      mode,
      sessionActive: Boolean(validSession),
      sessionEmail: validSession?.email ?? null,
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(409).json({ error: 'Executive passcode is already managed via environment configuration.' });
      return;
    }
    if (store.claimedPasscode) {
      res.status(409).json({ error: 'Executive passcode has already been claimed for this runtime.' });
      return;
    }
    const { passcode, uid, email } = req.body ?? {};
    if (typeof passcode !== 'string' || passcode.trim().length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 6 and 128 characters.' });
      return;
    }
    if (typeof uid !== 'string' || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Authenticated executive identity is required.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashSecret(passcode.trim(), salt);
    store.claimedPasscode = { salt, hash, claimedAt: new Date().toISOString() };
    const token = createSignedAdminToken(uid, email);
    saveStore(store);
    res.json({ verified: true, token });
  });

  app.post('/api/admin/verify', (req, res) => {
    const { passcode, uid, email } = req.body ?? {};
    if (typeof passcode !== 'string' || typeof uid !== 'string' || typeof email !== 'string') {
      res.status(400).json({ error: 'Invalid verification payload.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      if (!verifySecretEquals(passcode.trim(), envPasscode)) {
        res.status(401).json({ error: 'Invalid executive passcode. Please verify and try again.' });
        return;
      }
      const token = createSignedAdminToken(uid, email);
      res.json({ verified: true, token });
      return;
    }

    if (!store.claimedPasscode) {
      res.status(412).json({ error: 'Executive passcode has not been initialized yet.' });
      return;
    }

    const candidateHash = hashSecret(passcode.trim(), store.claimedPasscode.salt);
    if (!verifySecretEquals(candidateHash, store.claimedPasscode.hash)) {
      res.status(401).json({ error: 'Invalid executive passcode. Please verify and try again.' });
      return;
    }

    const token = createSignedAdminToken(uid, email);
    res.json({ verified: true, token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const xAdmin = req.headers['x-admin-token'];
    const authHeader = req.headers.authorization;
    const token =
      (typeof xAdmin === 'string' && xAdmin) ||
      (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    if (token && store.adminSessions[token]) {
      delete store.adminSessions[token];
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/sync', requireAdminAuth, (_req, res) => {
    res.json({
      users: Object.values(store.users).map((u) => sanitizeUser(u)),
      pendingSignups: sortDescByDate(Object.values(store.pendingSignups)),
      pendingTransactions: sortDescByDate(Object.values(store.pendingTransactions)),
      pendingLoans: sortDescByDate(Object.values(store.pendingLoans)),
      transactions: sortDescByDate(Object.values(store.transactions)),
      loans: sortDescByDate(Object.values(store.loans)),
      cards: sortDescByDate(Object.values(store.cards)),
      chatSessions: sortDescByDate(Object.values(store.chats)),
      chatMessagesByChatId: store.chatMessages,
      auditLogs: store.auditLogs,
      contactRequests: store.contactRequests,
      platformSettings: store.platformSettings,
    });
  });

  // Merge Firestore-only records (e.g., Google-authenticated users) into backend store cleanly
  app.post('/api/admin/reconcile', requireAdminAuth, (req, res) => {
    const {
      users,
      pendingSignups,
      pendingTransactions,
      pendingLoans,
      transactions,
      loans,
      cards,
      chats,
    } = req.body ?? {};
    let changed = false;

    if (Array.isArray(users)) {
      for (const u of users as StoredUser[]) {
        if (!u?.uid || !u?.email) continue;
        if (store.deletedUserEmails.includes(u.email.toLowerCase())) continue;
        // Skip duplicate Joan placeholder if backend already holds Joan
        const existingJoan = Object.values(store.users).find(
          (ex) => ex.email.toLowerCase() === u.email.toLowerCase()
        );
        if (!store.users[u.uid] && !existingJoan) {
          store.users[u.uid] = u;
          changed = true;
        }
      }
    }
    if (Array.isArray(pendingSignups)) {
      for (const p of pendingSignups as StoredPendingSignup[]) {
        if (!p?.uid) continue;
        if (!store.pendingSignups[p.uid] && !store.users[p.uid]) {
          store.pendingSignups[p.uid] = p;
          changed = true;
        }
      }
    }
    if (Array.isArray(pendingTransactions)) {
      for (const pt of pendingTransactions as StoredPendingTransaction[]) {
        if (!pt?.id) continue;
        if (!store.pendingTransactions[pt.id] && !store.transactions[pt.id]) {
          store.pendingTransactions[pt.id] = pt;
          changed = true;
        }
      }
    }
    if (Array.isArray(pendingLoans)) {
      for (const pl of pendingLoans as StoredPendingLoan[]) {
        if (!pl?.id) continue;
        if (!store.pendingLoans[pl.id] && !store.loans[pl.id]) {
          store.pendingLoans[pl.id] = pl;
          changed = true;
        }
      }
    }
    if (Array.isArray(transactions)) {
      for (const tx of transactions as StoredTransaction[]) {
        if (!tx?.id || store.deletedTxIds.includes(tx.id)) continue;
        if (!store.transactions[tx.id]) {
          store.transactions[tx.id] = tx;
          changed = true;
        }
      }
    }
    if (Array.isArray(loans)) {
      for (const l of loans as StoredLoan[]) {
        if (!l?.id) continue;
        if (!store.loans[l.id]) {
          store.loans[l.id] = l;
          changed = true;
        }
      }
    }
    if (Array.isArray(cards)) {
      for (const c of cards as StoredCard[]) {
        if (!c?.id || store.deletedCardIds.includes(c.id)) continue;
        if (!store.cards[c.id]) {
          store.cards[c.id] = c;
          changed = true;
        }
      }
    }
    if (Array.isArray(chats)) {
      for (const ch of chats as StoredChatSession[]) {
        if (!ch?.id) continue;
        if (!store.chats[ch.id]) {
          store.chats[ch.id] = ch;
          changed = true;
        }
      }
    }

    if (changed) saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/users', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const {
      uid: providedUid,
      username,
      name,
      email,
      password,
      phone,
      address,
      employment,
      tier,
      role,
      status,
      checkingBalance,
      savingsBalance,
      issueCreditCard,
      cardType,
      cardLimit,
    } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Valid full name and email address are required.' });
      return;
    }

    const normEmail = normalizeEmail(email);
    const cleanUsername = typeof username === 'string' && username.trim().length >= 2
      ? normalizeUsername(username).slice(0, 60)
      : undefined;

    const conflict = Object.values(store.users).find(
      (u) => u.email.toLowerCase() === normEmail || (cleanUsername && u.username?.toLowerCase() === cleanUsername)
    );
    if (conflict) {
      res.status(409).json({ error: 'A client with this email or username already exists.' });
      return;
    }

    if (typeof password === 'string' && password.length > 0 && password.length < 6) {
      res.status(400).json({ error: 'Initial password must be at least 6 characters long.' });
      return;
    }

    const uid = typeof providedUid === 'string' && providedUid.trim() ? providedUid.trim() : makeId('client');
    const now = new Date().toISOString();
    const checkingNum = generateAccountNumber();
    const savingsNum = generateAccountNumber();
    const checkingId = `acct_chk_${uid.slice(-6)}`;
    const savingsId = `acct_sav_${uid.slice(-6)}`;
    const resolvedTier: AccountTier = ['Personal', 'Premium', 'Private'].includes(tier) ? tier : 'Private';
    const resolvedRole: UserRole = ['customer', 'support', 'admin'].includes(role) ? role : 'customer';
    const resolvedStatus: UserStatus = ['active', 'frozen', 'closed'].includes(status) ? status : 'active';

    const user: StoredUser = {
      uid,
      ...(cleanUsername ? { username: cleanUsername } : {}),
      name: name.trim().slice(0, 120),
      email: normEmail.slice(0, 180),
      phone: String(phone || '+1 (212) 555-0100').trim().slice(0, 40),
      address: String(address || 'New York, NY').trim().slice(0, 300),
      employment: String(employment || 'Private Client').trim().slice(0, 160),
      tier: resolvedTier,
      role: resolvedRole,
      kycStatus: 'approved',
      preferredLanguage: 'en',
      accounts: [
        {
          accountId: checkingId,
          type: 'Checking',
          number: checkingNum,
          routingNumber: '021000021',
          iban: generateIban(checkingNum),
          balance: Number((Number(checkingBalance) || 0).toFixed(2)),
          apy: 0.45,
        },
        {
          accountId: savingsId,
          type: 'Savings',
          number: savingsNum,
          routingNumber: '021000021',
          iban: generateIban(savingsNum),
          balance: Number((Number(savingsBalance) || 0).toFixed(2)),
          apy: 4.65,
        },
      ],
      preferences: {
        language: 'en',
        balanceMasked: false,
        voiceEnabled: true,
        soundAlerts: true,
        emailAlerts: true,
        pushAlerts: true,
      },
      totpEnabled: false,
      status: resolvedStatus,
      createdAt: now,
      updatedAt: now,
    };

    store.users[uid] = user;
    if (typeof password === 'string' && password.trim().length >= 6) {
      setPasswordForUid(store, uid, password.trim());
    }

    if (issueCreditCard !== false) {
      const last4 = String(Math.floor(1000 + Math.random() * 9000));
      const monthlyLimit = Math.min(5000000, Math.max(500, Number(cardLimit) || 50000));
      const cardId = makeId('card');
      store.cards[cardId] = {
        id: cardId,
        userId: uid,
        accountId: checkingId,
        cardType: cardType === 'debit' ? 'debit' : 'credit',
        cardholderName: user.name.toUpperCase().slice(0, 120),
        last4,
        maskedPan: `4532 •••• •••• ${last4}`,
        expiry: '08/30',
        tier: resolvedTier,
        status: 'active',
        dailyLimit: Math.min(1000000, Math.max(100, Math.round(monthlyLimit / 4))),
        monthlyLimit,
        spentMonth: 0,
        createdAt: now,
      };
    }

    store.deletedUserEmails = store.deletedUserEmails.filter((e) => e !== normEmail);
    addNotification(uid, {
      type: 'system',
      title: 'Private Portfolio Activated',
      body: `Welcome ${user.name}. Your Heritage Capital Trust portfolio is active and ready.`,
      link: '/dashboard',
    });
    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'create_user',
      uid,
      `Created client ${user.name} (${user.email}) with Checking $${(Number(checkingBalance) || 0).toFixed(2)} & Savings $${(Number(savingsBalance) || 0).toFixed(2)}`
    );
    saveStore(store);

    res.status(201).json({ uid, user: sanitizeUser(user), message: `${user.name} created and synced cleanly.` });
  });

  app.patch('/api/admin/users/:uid', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const targetUid = req.params.uid;
    const current = store.users[targetUid];
    if (!current) {
      res.status(404).json({ error: 'Client record not found.' });
      return;
    }

    const {
      username,
      name,
      email,
      newPassword,
      phone,
      address,
      employment,
      tier,
      status,
      role,
      kycStatus,
      accountBalances,
      newAccountToAdd,
      adjustmentNote,
      linkedExternalBanks,
      verifiedExternalBankNotice,
    } = req.body ?? {};

    if (typeof newPassword === 'string' && newPassword.trim().length > 0 && newPassword.trim().length < 6) {
      res.status(400).json({ error: 'Updated password must be at least 6 characters long.' });
      return;
    }

    const cleanUsername = typeof username === 'string' && username.trim().length >= 2
      ? normalizeUsername(username).slice(0, 60)
      : undefined;
    const normEmail = typeof email === 'string' && email.includes('@')
      ? normalizeEmail(email).slice(0, 180)
      : current.email;

    if (cleanUsername) {
      const conflict = Object.values(store.users).find(
        (u) => u.uid !== targetUid && u.username?.toLowerCase() === cleanUsername
      );
      if (conflict) {
        res.status(409).json({ error: 'That username is already assigned to another client.' });
        return;
      }
      current.username = cleanUsername;
    }

    const now = new Date().toISOString();
    const trimmedName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : current.name;
    let deltaTotal = 0;

    if (accountBalances && typeof accountBalances === 'object') {
      for (const [acctId, val] of Object.entries(accountBalances as Record<string, number>)) {
        const idx = current.accounts.findIndex((a) => a.accountId === acctId);
        if (idx >= 0 && typeof val === 'number' && !Number.isNaN(val)) {
          const prevBal = Number(current.accounts[idx].balance || 0);
          const nextBal = Number(val.toFixed(2));
          const delta = Number((nextBal - prevBal).toFixed(2));
          deltaTotal += delta;
          current.accounts[idx] = { ...current.accounts[idx], balance: nextBal };

          if (delta !== 0) {
            const txId = makeId('tx_adj');
            store.transactions[txId] = {
              id: txId,
              userId: current.uid,
              userName: trimmedName,
              fromAccountId: current.accounts[idx].accountId,
              recipientName: `Executive ${current.accounts[idx].type} Adjustment`,
              recipientAccount: current.accounts[idx].number,
              amount: Math.abs(delta),
              fee: 0,
              note: String(adjustmentNote || `Executive ${delta > 0 ? 'credit' : 'debit'} adjustment`).slice(0, 280),
              category: 'Executive Adjustment',
              type: 'admin_adjustment',
              status: 'completed',
              adminNote: String(adjustmentNote || 'Authorized adjustment').slice(0, 280),
              approvedBy: adminSession.email,
              receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
              createdAt: now,
              approvedAt: now,
            };
          }
        }
      }
    }

    if (newAccountToAdd && current.accounts.length < 10) {
      const acctNum = generateAccountNumber();
      const tType = ['Checking', 'Savings', 'Treasury'].includes(newAccountToAdd.type)
        ? newAccountToAdd.type
        : 'Treasury';
      const prefix = tType === 'Savings' ? 'sav' : tType === 'Treasury' ? 'trs' : 'chk';
      current.accounts.push({
        accountId: `acct_${prefix}_${Date.now().toString(36).slice(-4)}`,
        type: tType,
        number: acctNum,
        routingNumber: '021000021',
        iban: generateIban(acctNum),
        balance: Math.max(0, Number((Number(newAccountToAdd.initialBalance) || 0).toFixed(2))),
        apy: tType === 'Savings' ? 4.65 : tType === 'Treasury' ? 5.15 : 0.45,
      });
    }

    const oldName = current.name;
    const oldStatus = current.status;
    current.name = trimmedName;
    current.email = normEmail;
    if (typeof phone === 'string') current.phone = phone.trim().slice(0, 40);
    if (typeof address === 'string') current.address = address.trim().slice(0, 300);
    if (typeof employment === 'string') current.employment = employment.trim().slice(0, 160);
    if (['Personal', 'Premium', 'Private'].includes(tier)) current.tier = tier;
    if (['active', 'frozen', 'closed'].includes(status)) current.status = status;
    if (['customer', 'support', 'admin'].includes(role)) current.role = role;
    if (['pending', 'approved', 'rejected'].includes(kycStatus)) current.kycStatus = kycStatus;

    if (Array.isArray(linkedExternalBanks)) {
      const sanitizedBanks: StoredLinkedExternalBank[] = linkedExternalBanks
        .slice(0, 10)
        .filter((b: unknown): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
        .map((b: Record<string, unknown>): StoredLinkedExternalBank => ({
          id: String(b.id || `ext_${Date.now()}`).slice(0, 64),
          referenceId: String(b.referenceId || '').slice(0, 48),
          targetAccountId: String(b.targetAccountId || '').slice(0, 64),
          targetAccountLabel: String(b.targetAccountLabel || '').slice(0, 80),
          bankName: String(b.bankName || '').slice(0, 120),
          accountHolderName: String(b.accountHolderName || '').slice(0, 120),
          accountType:
            b.accountType === 'Savings' || b.accountType === 'Business Checking'
              ? b.accountType
              : 'Checking',
          accountLast4: String(b.accountLast4 || '').replace(/\D/g, '').slice(-4),
          routingLast4: String(b.routingLast4 || '').replace(/\D/g, '').slice(-4),
          country: String(b.country || 'United States').slice(0, 80),
          swiftBic: b.swiftBic ? String(b.swiftBic).slice(0, 24) : undefined,
          complianceConsented: Boolean(b.complianceConsented),
          achConsented: Boolean(b.achConsented),
          ownershipCertified: Boolean(b.ownershipCertified),
          signerName: String(b.signerName || '').slice(0, 120),
          submittedAt: String(b.submittedAt || now).slice(0, 40),
          status: b.status === 'verified' ? 'verified' : 'micro_deposit_pending',
        }));

      current.preferences = {
        language: current.preferences?.language || current.preferredLanguage || 'en',
        balanceMasked: current.preferences?.balanceMasked ?? false,
        voiceEnabled: current.preferences?.voiceEnabled ?? true,
        soundAlerts: current.preferences?.soundAlerts ?? true,
        emailAlerts: current.preferences?.emailAlerts ?? true,
        pushAlerts: current.preferences?.pushAlerts ?? true,
        linkedExternalBanks: sanitizedBanks,
      };
    }

    current.updatedAt = now;

    if (trimmedName !== oldName) {
      const upper = trimmedName.toUpperCase();
      Object.values(store.cards).forEach((c) => {
        if (c.userId === current.uid) c.cardholderName = upper;
      });
    }

    let passwordUpdated = false;
    if (typeof newPassword === 'string' && newPassword.trim().length >= 6) {
      setPasswordForUid(store, current.uid, newPassword.trim());
      passwordUpdated = true;
      addNotification(current.uid, {
        type: 'security',
        title: 'Account Password Reset',
        body: 'An executive administrator updated your sign-in password.',
        link: '/dashboard/settings',
      });
    }

    if (typeof verifiedExternalBankNotice === 'string' && verifiedExternalBankNotice.trim()) {
      addNotification(current.uid, {
        type: 'system',
        title: 'External Bank Verified & Transactions Enabled',
        body: verifiedExternalBankNotice.trim().slice(0, 400),
        link: '/dashboard/accounts',
      });
    }

    if (deltaTotal !== 0) {
      addNotification(current.uid, {
        type: 'transaction',
        title: deltaTotal > 0 ? 'Account Credited' : 'Account Balance Updated',
        body: `Your USD portfolio balance was adjusted by ${deltaTotal > 0 ? '+' : '-'}$${Math.abs(deltaTotal).toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
        link: '/dashboard/accounts',
      });
    }
    if (current.status !== oldStatus) {
      addNotification(current.uid, {
        type: 'security',
        title: `Account Status: ${current.status.toUpperCase()}`,
        body: `Your account status has been changed to ${current.status}.`,
        link: '/dashboard/settings',
      });
    }

    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'edit_user',
      current.uid,
      `Updated ${trimmedName} (status: ${current.status}, role: ${current.role}${deltaTotal !== 0 ? `, delta: $${deltaTotal.toFixed(2)}` : ''}${passwordUpdated ? ', password reset' : ''})`
    );
    saveStore(store);
    res.json({ ok: true, user: sanitizeUser(current), message: `${trimmedName} saved and synced.` });
  });

  app.post('/api/admin/users/:uid/password', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const current = store.users[req.params.uid];
    if (!current) {
      res.status(404).json({ error: 'Client record not found.' });
      return;
    }
    const { newPassword } = req.body ?? {};
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }
    setPasswordForUid(store, current.uid, newPassword.trim());
    current.updatedAt = new Date().toISOString();
    addNotification(current.uid, {
      type: 'security',
      title: 'Sign-In Password Updated',
      body: 'Your account sign-in password was securely reset by the Executive Desk.',
      link: '/dashboard/settings',
    });
    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'reset_user_password',
      current.uid,
      `Reset credential password for ${current.name} (${current.email})`
    );
    saveStore(store);
    res.json({
      ok: true,
      user: sanitizeUser(current),
      message: `Password updated securely for ${current.name}.`,
    });
  });

  app.patch('/api/admin/users/:uid/close', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const user = store.users[req.params.uid];
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const reason = String(req.body?.reason || 'Compliance closure').trim();
    user.status = 'closed';
    user.updatedAt = new Date().toISOString();
    addAuditLog(adminSession.uid, adminSession.email, 'close_user_account', user.uid, `Closed ${user.name}: ${reason}`);
    saveStore(store);
    res.json({ ok: true, user });
  });

  app.delete('/api/admin/users/:uid', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const user = store.users[req.params.uid];
    if (!user) {
      res.json({ ok: true });
      return;
    }
    const reason = String(req.body?.reason || 'Administrative deletion').trim();
    if (!store.deletedUserEmails.includes(user.email.toLowerCase())) {
      store.deletedUserEmails.push(user.email.toLowerCase());
    }
    Object.values(store.cards).forEach((c) => {
      if (c.userId === user.uid) {
        store.deletedCardIds.push(c.id);
        delete store.cards[c.id];
      }
    });
    Object.values(store.transactions).forEach((t) => {
      if (t.userId === user.uid) {
        store.deletedTxIds.push(t.id);
        delete store.transactions[t.id];
      }
    });
    delete store.credentials[user.uid];
    delete store.users[user.uid];
    addAuditLog(adminSession.uid, adminSession.email, 'delete_user', user.email, `Deleted ${user.name} (${user.email}): ${reason}`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/kyc/:uid/approve', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const uid = req.params.uid;
    const signup = store.pendingSignups[uid];
    if (!signup) {
      // Allow idempotent success if already moved to users
      if (store.users[uid]) {
        res.json({ ok: true, accountNumber: store.users[uid].accounts[0]?.number || '', user: store.users[uid] });
        return;
      }
      res.status(404).json({ error: 'Pending KYC application not found.' });
      return;
    }

    const now = new Date().toISOString();
    const acctNum = generateAccountNumber();
    const acctId = `acct_chk_${uid.slice(-6)}`;
    const newUser: StoredUser = {
      uid,
      ...(signup.username ? { username: signup.username } : {}),
      name: signup.name,
      email: signup.email,
      phone: signup.phone || '',
      dob: signup.dob || '',
      address: signup.address || '',
      employment: signup.employment || '',
      tier: signup.tier,
      role: 'customer',
      kycStatus: 'approved',
      preferredLanguage: signup.preferredLanguage || 'en',
      accounts: [
        {
          accountId: acctId,
          type: signup.accountType || 'Checking',
          number: acctNum,
          routingNumber: '021000021',
          iban: generateIban(acctNum),
          balance: 0,
          apy: signup.accountType === 'Savings' ? 4.65 : 0.45,
        },
      ],
      preferences: {
        language: signup.preferredLanguage || 'en',
        balanceMasked: false,
        voiceEnabled: true,
        emailAlerts: true,
        pushAlerts: true,
      },
      totpEnabled: false,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    store.users[uid] = newUser;
    delete store.pendingSignups[uid];

    const last4 = String(Math.floor(1000 + Math.random() * 9000));
    const cardId = makeId('card');
    store.cards[cardId] = {
      id: cardId,
      userId: uid,
      accountId: acctId,
      cardType: 'debit',
      cardholderName: signup.name.toUpperCase(),
      last4,
      maskedPan: `4532 •••• •••• ${last4}`,
      expiry: '08/29',
      tier: signup.tier,
      status: 'active',
      dailyLimit: signup.tier === 'Private' ? 50000 : signup.tier === 'Premium' ? 15000 : 5000,
      monthlyLimit: signup.tier === 'Private' ? 250000 : signup.tier === 'Premium' ? 75000 : 25000,
      spentMonth: 0,
      createdAt: now,
    };

    addNotification(uid, {
      type: 'kyc',
      title: 'KYC Verification Approved',
      body: `Your Heritage Capital Trust ${signup.tier} ${signup.accountType} account (${acctNum}) is now active.`,
      link: '/dashboard',
    });
    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'approve_signup',
      uid,
      `Approved KYC onboarding for ${signup.name} (${signup.email}) — Account ${acctNum}`
    );
    saveStore(store);

    res.json({ ok: true, accountNumber: acctNum, user: newUser });
  });

  app.post('/api/admin/kyc/:uid/reject', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const signup = store.pendingSignups[req.params.uid];
    if (!signup) {
      res.status(404).json({ error: 'Pending KYC application not found.' });
      return;
    }
    const reason = String(req.body?.reason || 'Documentation requires clarification.').trim();
    const now = new Date().toISOString();
    signup.status = 'rejected';
    signup.rejectionReason = reason;
    signup.reviewedBy = adminSession.email;
    signup.reviewedAt = now;
    addAuditLog(adminSession.uid, adminSession.email, 'reject_signup', signup.uid, `Rejected KYC for ${signup.name}: ${reason}`);
    saveStore(store);
    res.json({ ok: true, pendingSignup: signup });
  });

  app.post('/api/admin/pending-transactions/:id/approve', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const ptx = store.pendingTransactions[req.params.id];
    if (!ptx) {
      res.status(404).json({ error: 'Pending transaction already processed or not found.' });
      return;
    }
    const user = store.users[ptx.userId];
    if (!user) {
      res.status(404).json({ error: 'Target customer profile not found.' });
      return;
    }
    const acctIdx = user.accounts.findIndex((a) => a.accountId === ptx.fromAccountId);
    if (acctIdx === -1) {
      res.status(400).json({ error: 'Source account not found on customer profile.' });
      return;
    }
    const isCredit = ptx.type === 'credit';
    const totalDebit = Number((ptx.amount + ptx.fee).toFixed(2));
    const currentBalance = Number(user.accounts[acctIdx].balance || 0);
    if (!isCredit && currentBalance < totalDebit) {
      res.status(400).json({ error: 'INSUFFICIENT_FUNDS: Customer balance is below the required transfer + fee total.' });
      return;
    }
    const newBalance = isCredit
      ? Number((currentBalance + ptx.amount).toFixed(2))
      : Number((currentBalance - totalDebit).toFixed(2));
    user.accounts[acctIdx].balance = newBalance;
    user.updatedAt = new Date().toISOString();

    const receiptNumber = `HCT-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = new Date().toISOString();
    store.transactions[ptx.id] = {
      id: ptx.id,
      userId: ptx.userId,
      userName: ptx.userName || user.name,
      fromAccountId: ptx.fromAccountId,
      recipientName: ptx.recipientName,
      recipientAccount: ptx.recipientAccount,
      amount: ptx.amount,
      fee: ptx.fee,
      note: ptx.note || '',
      category: ptx.category || 'Transfer',
      type: ptx.type,
      status: 'completed',
      adminNote: String(req.body?.adminNote || 'Authorized by Executive Treasury').trim(),
      approvedBy: adminSession.email,
      fraudFlag: ptx.fraudFlag,
      receiptNumber,
      createdAt: ptx.createdAt,
      approvedAt: now,
    };
    delete store.pendingTransactions[ptx.id];

    addNotification(ptx.userId, {
      type: 'transaction',
      title: isCredit ? 'USD Deposit Credited' : 'USD Transfer Completed',
      body: `${isCredit ? 'Deposit' : 'Transfer'} of $${ptx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${ptx.recipientName}) has been completed.`,
      link: '/dashboard/transactions',
    });
    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'approve_transaction',
      ptx.id,
      `Approved ${ptx.type} of $${ptx.amount.toFixed(2)} for ${user.name}`
    );
    saveStore(store);
    res.json({ ok: true, transaction: store.transactions[ptx.id] });
  });

  app.post('/api/admin/pending-transactions/:id/decline', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const ptx = store.pendingTransactions[req.params.id];
    if (!ptx) {
      res.status(404).json({ error: 'Pending transaction already processed.' });
      return;
    }
    const adminNote = String(req.body?.adminNote || 'Declined by compliance desk').trim();
    const now = new Date().toISOString();
    store.transactions[ptx.id] = {
      id: ptx.id,
      userId: ptx.userId,
      userName: ptx.userName || '',
      fromAccountId: ptx.fromAccountId,
      recipientName: ptx.recipientName,
      recipientAccount: ptx.recipientAccount,
      amount: ptx.amount,
      fee: ptx.fee,
      note: ptx.note || '',
      category: ptx.category || 'Transfer',
      type: ptx.type,
      status: 'declined',
      adminNote,
      approvedBy: adminSession.email,
      fraudFlag: ptx.fraudFlag,
      createdAt: ptx.createdAt,
      approvedAt: now,
    };
    delete store.pendingTransactions[ptx.id];

    addNotification(ptx.userId, {
      type: 'transaction',
      title: 'Transaction Declined',
      body: `Your $${ptx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} transaction to ${ptx.recipientName} was declined: ${adminNote}`,
      link: '/dashboard/transactions',
    });
    addAuditLog(adminSession.uid, adminSession.email, 'decline_transaction', ptx.id, `Declined ${ptx.type}: ${adminNote}`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/pending-loans/:id/approve', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const pLoan = store.pendingLoans[req.params.id];
    if (!pLoan) {
      res.status(404).json({ error: 'Pending loan application not found.' });
      return;
    }
    const user = store.users[pLoan.userId];
    if (!user || !user.accounts.length) {
      res.status(400).json({ error: 'Borrower has no active USD deposit account.' });
      return;
    }
    const interestRate = Number(req.body?.interestRate) || pLoan.interestRate || 6.25;
    const adminNote = String(req.body?.adminNote || 'Underwriting approved and disbursed').trim();
    const now = new Date().toISOString();

    user.accounts[0].balance = Number((Number(user.accounts[0].balance || 0) + pLoan.amount).toFixed(2));
    user.updatedAt = now;

    pLoan.status = 'approved';
    pLoan.adminNote = adminNote;
    pLoan.reviewedBy = adminSession.email;
    pLoan.reviewedAt = now;

    const monthlyPayment = calculateMonthlyLoanPayment(pLoan.amount, interestRate, pLoan.termMonths);
    const repaymentSchedule = buildAmortizationSchedule(pLoan.amount, interestRate, pLoan.termMonths);

    store.loans[pLoan.id] = {
      id: pLoan.id,
      userId: pLoan.userId,
      userName: user.name,
      product: pLoan.product,
      amount: pLoan.amount,
      remainingBalance: pLoan.amount,
      termMonths: pLoan.termMonths,
      interestRate,
      monthlyPayment,
      purpose: pLoan.purpose,
      status: 'active',
      repaymentSchedule,
      disbursedAt: now,
    };

    const txId = makeId('tx_loan');
    store.transactions[txId] = {
      id: txId,
      userId: pLoan.userId,
      userName: user.name,
      fromAccountId: user.accounts[0].accountId,
      recipientName: `Heritage Capital Credit — ${pLoan.product}`,
      recipientAccount: pLoan.id,
      amount: pLoan.amount,
      fee: 0,
      note: `Disbursement at ${interestRate}% APR (${pLoan.termMonths} mos)`,
      category: 'Loan Disbursement',
      type: 'loan_disbursement',
      status: 'completed',
      approvedBy: adminSession.email,
      receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      createdAt: now,
      approvedAt: now,
    };

    addNotification(pLoan.userId, {
      type: 'loan',
      title: 'Loan Approved & Disbursed',
      body: `Your ${pLoan.product} of $${pLoan.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been approved and credited.`,
      link: '/dashboard/loans',
    });
    addAuditLog(adminSession.uid, adminSession.email, 'approve_loan', pLoan.id, `Approved ${pLoan.product} ($${pLoan.amount.toFixed(2)}) for ${user.name}`);
    saveStore(store);
    res.json({ ok: true, loan: store.loans[pLoan.id] });
  });

  app.post('/api/admin/pending-loans/:id/decline', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const pLoan = store.pendingLoans[req.params.id];
    if (!pLoan) {
      res.status(404).json({ error: 'Pending loan application not found.' });
      return;
    }
    const adminNote = String(req.body?.adminNote || 'Underwriting criteria not met').trim();
    pLoan.status = 'declined';
    pLoan.adminNote = adminNote;
    pLoan.reviewedBy = adminSession.email;
    pLoan.reviewedAt = new Date().toISOString();
    addNotification(pLoan.userId, {
      type: 'loan',
      title: 'Loan Application Update',
      body: `Your ${pLoan.product} request was declined: ${adminNote}`,
      link: '/dashboard/loans',
    });
    addAuditLog(adminSession.uid, adminSession.email, 'decline_loan', pLoan.id, `Declined ${pLoan.product}: ${adminNote}`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/admin/cards', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const { id: providedId, userId, accountId, cardType, cardholderName, tier, dailyLimit, monthlyLimit, last4: pLast4 } = req.body ?? {};
    const cardId = typeof providedId === 'string' && providedId.trim() ? providedId.trim() : makeId('card');
    const last4 = pLast4 && /^[0-9]{4}$/.test(String(pLast4))
      ? String(pLast4)
      : String(Math.floor(1000 + Math.random() * 9000));
    const now = new Date().toISOString();
    const card: StoredCard = {
      id: cardId,
      userId: String(userId),
      accountId: String(accountId || ''),
      cardType: cardType === 'debit' ? 'debit' : 'credit',
      cardholderName: String(cardholderName || 'PRIVATE CLIENT').trim().toUpperCase().slice(0, 120),
      last4,
      maskedPan: `4532 •••• •••• ${last4}`,
      expiry: '08/30',
      tier: ['Personal', 'Premium', 'Private'].includes(tier) ? tier : 'Private',
      status: 'active',
      dailyLimit: Math.min(1000000, Math.max(100, Number(dailyLimit) || 25000)),
      monthlyLimit: Math.min(5000000, Math.max(500, Number(monthlyLimit) || 200000)),
      spentMonth: 0,
      createdAt: now,
    };
    store.cards[cardId] = card;
    addAuditLog(adminSession.uid, adminSession.email, 'create_card', cardId, `Issued ${card.cardType} card (*${last4})`);
    saveStore(store);
    res.status(201).json({ id: cardId, card });
  });

  app.patch('/api/admin/cards/:id', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const card = store.cards[req.params.id];
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const { cardType, cardholderName, expiry, tier, status, dailyLimit, monthlyLimit } = req.body ?? {};
    if (cardType === 'debit' || cardType === 'credit') card.cardType = cardType;
    if (typeof cardholderName === 'string' && cardholderName.trim()) card.cardholderName = cardholderName.trim().toUpperCase().slice(0, 120);
    if (typeof expiry === 'string' && expiry.trim()) card.expiry = expiry.trim().slice(0, 10);
    if (['Personal', 'Premium', 'Private'].includes(tier)) card.tier = tier;
    if (status === 'active' || status === 'frozen') card.status = status;
    if (typeof dailyLimit === 'number' && !Number.isNaN(dailyLimit)) card.dailyLimit = Math.min(1000000, Math.max(100, dailyLimit));
    if (typeof monthlyLimit === 'number' && !Number.isNaN(monthlyLimit)) card.monthlyLimit = Math.min(5000000, Math.max(500, monthlyLimit));
    addAuditLog(adminSession.uid, adminSession.email, 'update_card', card.id, `Updated card *${card.last4}`);
    saveStore(store);
    res.json({ ok: true, card });
  });

  app.delete('/api/admin/cards/:id', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const card = store.cards[req.params.id];
    if (card) {
      store.deletedCardIds.push(card.id);
      delete store.cards[card.id];
      addAuditLog(adminSession.uid, adminSession.email, 'delete_card', req.params.id, `Deleted card *${card.last4}`);
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/transactions', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const {
      id: providedId,
      userId,
      userName,
      fromAccountId,
      recipientName,
      recipientAccount,
      amount,
      fee,
      type,
      status,
      note,
      category,
      adminNote,
      dateIso,
      adjustBalance,
    } = req.body ?? {};
    const user = store.users[String(userId)];
    if (!user) {
      res.status(404).json({ error: 'Customer record not found.' });
      return;
    }
    const txId = typeof providedId === 'string' && providedId.trim() ? providedId.trim() : makeId('tx_adm');
    const numAmount = Number((Number(amount) || 0).toFixed(2));
    const numFee = Number((Number(fee) || 0).toFixed(2));
    const acctIdx = user.accounts.findIndex((a) => a.accountId === fromAccountId);
    if (adjustBalance && status === 'completed' && acctIdx >= 0) {
      const isCredit = type === 'credit' || type === 'refund' || type === 'loan_disbursement';
      const prev = Number(user.accounts[acctIdx].balance || 0);
      user.accounts[acctIdx].balance = isCredit
        ? Number((prev + numAmount).toFixed(2))
        : Number((prev - numAmount - numFee).toFixed(2));
      user.updatedAt = new Date().toISOString();
    }
    const now = new Date().toISOString();
    const txRec: StoredTransaction = {
      id: txId,
      userId: user.uid,
      userName: String(userName || user.name),
      fromAccountId: String(fromAccountId || user.accounts[0]?.accountId || ''),
      recipientName: String(recipientName || 'Adjustment').trim().slice(0, 140),
      recipientAccount: String(recipientAccount || '').trim().slice(0, 64),
      amount: numAmount,
      fee: numFee,
      note: String(note || '').trim().slice(0, 300),
      category: String(category || 'Executive Entry').slice(0, 60),
      type: String(type || 'credit'),
      status: ['completed', 'declined', 'failed'].includes(status) ? status : 'completed',
      adminNote: String(adminNote || 'Recorded by Executive Control Plane').slice(0, 280),
      approvedBy: adminSession.email,
      receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      createdAt: dateIso ? new Date(dateIso).toISOString() : now,
      approvedAt: now,
    };
    store.transactions[txId] = txRec;
    addNotification(user.uid, {
      type: 'transaction',
      title: txRec.status === 'completed' ? 'New Ledger Transaction' : `Transaction ${txRec.status.toUpperCase()}`,
      body: `${txRec.recipientName} · $${numAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${txRec.status}).`,
      link: '/dashboard/transactions',
    });
    addAuditLog(adminSession.uid, adminSession.email, 'create_transaction', txId, `Created ${txRec.status} ${txRec.type} ($${numAmount.toFixed(2)})`);
    saveStore(store);
    res.status(201).json({ id: txId, transaction: txRec });
  });

  app.patch('/api/admin/transactions/:id', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const existing = store.transactions[req.params.id];
    if (!existing) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const { recipientName, recipientAccount, category, amount, fee, type, status, note, adminNote, reconcileBalance } = req.body ?? {};
    const nextAmount = Math.max(0, Number((Number(amount) || 0).toFixed(2)));
    const nextFee = Math.max(0, Number((Number(fee ?? existing.fee ?? 0) || 0).toFixed(2)));

    if (reconcileBalance) {
      const user = store.users[existing.userId];
      if (user) {
        const acctIdx = user.accounts.findIndex((a) => a.accountId === existing.fromAccountId);
        if (acctIdx >= 0) {
          const signedImpact = (t: string, s: string, amt: number, f: number) => {
            if (s !== 'completed') return 0;
            const isCredit = t === 'credit' || t === 'loan_disbursement' || t === 'refund' || t === 'admin_adjustment';
            return isCredit ? amt : -(amt + f);
          };
          const prevImpact = signedImpact(existing.type, existing.status, existing.amount, existing.fee || 0);
          const nextImpact = signedImpact(String(type || existing.type), String(status || existing.status), nextAmount, nextFee);
          const delta = Number((nextImpact - prevImpact).toFixed(2));
          if (delta !== 0) {
            user.accounts[acctIdx].balance = Number((Number(user.accounts[acctIdx].balance || 0) + delta).toFixed(2));
            user.updatedAt = new Date().toISOString();
          }
        }
      }
    }

    if (typeof recipientName === 'string' && recipientName.trim()) existing.recipientName = recipientName.trim().slice(0, 140);
    if (typeof recipientAccount === 'string') existing.recipientAccount = recipientAccount.trim().slice(0, 64);
    if (typeof category === 'string') existing.category = category.trim().slice(0, 60);
    existing.amount = nextAmount;
    existing.fee = nextFee;
    if (typeof type === 'string') existing.type = type;
    if (['completed', 'declined', 'failed'].includes(status)) existing.status = status;
    if (typeof note === 'string') existing.note = note.trim().slice(0, 300);
    if (typeof adminNote === 'string') existing.adminNote = adminNote.trim().slice(0, 280);
    existing.approvedBy = adminSession.email;
    existing.approvedAt = new Date().toISOString();

    addNotification(existing.userId, {
      type: 'transaction',
      title: 'Transaction Record Updated',
      body: `${existing.recipientName} ($${existing.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}) is now ${existing.status}.`,
      link: '/dashboard/transactions',
    });
    addAuditLog(adminSession.uid, adminSession.email, 'update_transaction', existing.id, `Updated transaction ${existing.id}`);
    saveStore(store);
    res.json({ ok: true, transaction: existing });
  });

  app.delete('/api/admin/transactions/:id', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const tx = store.transactions[req.params.id];
    if (tx) {
      store.deletedTxIds.push(tx.id);
      delete store.transactions[tx.id];
      addAuditLog(adminSession.uid, adminSession.email, 'delete_transaction', tx.id, `Deleted ledger entry ${tx.id}`);
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/transactions/:id/refund', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const orig = store.transactions[req.params.id];
    if (!orig) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const user = store.users[orig.userId];
    if (!user || !user.accounts.length) {
      res.status(404).json({ error: 'Customer record not found.' });
      return;
    }
    const reason = String(req.body?.reason || 'Executive reversal').trim();
    const idx = Math.max(0, user.accounts.findIndex((a) => a.accountId === orig.fromAccountId));
    const refundTotal = Number((orig.amount + (orig.fee || 0)).toFixed(2));
    user.accounts[idx].balance = Number((Number(user.accounts[idx].balance || 0) + refundTotal).toFixed(2));
    const now = new Date().toISOString();
    user.updatedAt = now;

    const refundId = makeId('tx_ref');
    store.transactions[refundId] = {
      id: refundId,
      userId: orig.userId,
      userName: user.name,
      fromAccountId: user.accounts[idx].accountId,
      recipientName: `Reversal: ${orig.recipientName}`,
      recipientAccount: orig.recipientAccount || '',
      amount: refundTotal,
      fee: 0,
      note: `Refund for ${orig.receiptNumber || orig.id}: ${reason}`,
      category: 'Refund',
      type: 'refund',
      status: 'completed',
      adminNote: reason,
      approvedBy: adminSession.email,
      relatedTxId: orig.id,
      receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      createdAt: now,
      approvedAt: now,
    };
    addNotification(orig.userId, {
      type: 'transaction',
      title: 'Transaction Refund Credited',
      body: `$${refundTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been refunded to your account.`,
      link: '/dashboard/transactions',
    });
    addAuditLog(adminSession.uid, adminSession.email, 'refund_transaction', orig.id, `Issued $${refundTotal.toFixed(2)} refund`);
    saveStore(store);
    res.json({ ok: true, refund: store.transactions[refundId] });
  });

  app.patch('/api/admin/loans/:id', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const loan = store.loans[req.params.id];
    if (!loan) {
      res.status(404).json({ error: 'Loan record not found.' });
      return;
    }
    const { installmentNumber, interestRate, status } = req.body ?? {};
    if (typeof installmentNumber === 'number') {
      const today = new Date().toISOString().slice(0, 10);
      loan.repaymentSchedule = loan.repaymentSchedule.map((row) =>
        row.installmentNumber === installmentNumber ? { ...row, paid: true, paidAt: today } : row
      );
      const paidItem = loan.repaymentSchedule.find((i) => i.installmentNumber === installmentNumber);
      const remaining = Math.max(0, Number((loan.remainingBalance - (paidItem ? paidItem.principal : 0)).toFixed(2)));
      const allPaid = loan.repaymentSchedule.every((i) => i.paid);
      loan.remainingBalance = allPaid ? 0 : remaining;
      loan.status = allPaid ? 'paid' : 'active';
      addAuditLog(adminSession.uid, adminSession.email, 'record_loan_payment', loan.id, `Recorded installment #${installmentNumber}`);
    } else {
      if (typeof interestRate === 'number' && !Number.isNaN(interestRate)) loan.interestRate = interestRate;
      if (['active', 'paid', 'defaulted'].includes(status)) loan.status = status;
      addAuditLog(adminSession.uid, adminSession.email, 'edit_loan', loan.id, `Updated loan ${loan.id} terms`);
    }
    saveStore(store);
    res.json({ ok: true, loan });
  });

  app.post('/api/admin/chats/:chatId/reply', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const chatId = req.params.chatId;
    const chat = store.chats[chatId];
    if (!chat) {
      res.status(404).json({ error: 'Support session not found.' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Reply text cannot be empty.' });
      return;
    }
    const now = new Date().toISOString();
    const senderRole = req.body?.senderRole === 'support' ? 'support' : 'admin';
    const msg: StoredChatMessage = {
      id: makeId('msg'),
      senderId: adminSession.uid,
      senderRole,
      senderName: String(req.body?.senderName || 'Executive Concierge'),
      text,
      createdAt: now,
    };
    if (!store.chatMessages[chatId]) store.chatMessages[chatId] = [];
    store.chatMessages[chatId].push(msg);
    chat.lastMessage = text.slice(0, 480);
    chat.unreadForUser = (chat.unreadForUser || 0) + 1;
    chat.unreadForAdmin = 0;
    chat.updatedAt = now;
    saveStore(store);
    res.json({ ok: true, message: msg });
  });

  app.post('/api/admin/chats/:chatId/close', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const chatId = req.params.chatId;
    const chat = store.chats[chatId];
    if (!chat) {
      res.status(404).json({ error: 'Support session not found.' });
      return;
    }
    const resolution = String(req.body?.resolution || 'Resolved by executive support').trim();
    const now = new Date().toISOString();
    chat.status = 'closed';
    chat.unreadForAdmin = 0;
    chat.agentId = adminSession.uid;
    chat.updatedAt = now;
    if (!store.chatMessages[chatId]) store.chatMessages[chatId] = [];
    store.chatMessages[chatId].push({
      id: makeId('msg'),
      senderId: 'system',
      senderRole: 'system',
      senderName: 'Heritage Capital Trust Desk',
      text: `Support session closed by specialist. Resolution: ${resolution}`,
      createdAt: now,
    });
    addAuditLog(adminSession.uid, adminSession.email, 'close_chat_session', chatId, `Closed support session ${chatId}`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const s = req.body ?? {};
    store.platformSettings = {
      bankName: typeof s.bankName === 'string' && s.bankName.trim() ? s.bankName.trim() : store.platformSettings.bankName,
      primaryColor: typeof s.primaryColor === 'string' ? s.primaryColor : '#0A2A5E',
      accentColor: typeof s.accentColor === 'string' ? s.accentColor : '#D4AF37',
      wireFeeUsd: Number(s.wireFeeUsd ?? store.platformSettings.wireFeeUsd),
      achFeeUsd: Number(s.achFeeUsd ?? store.platformSettings.achFeeUsd),
      dailyTransferLimitUsd: Number(s.dailyTransferLimitUsd ?? store.platformSettings.dailyTransferLimitUsd),
      fraudAlertThresholdUsd: Number(s.fraudAlertThresholdUsd ?? store.platformSettings.fraudAlertThresholdUsd),
      maintenanceMode: Boolean(s.maintenanceMode),
      announcement: typeof s.announcement === 'string' ? s.announcement.trim() : '',
      termsAndConditions: typeof s.termsAndConditions === 'string' ? s.termsAndConditions.trim() : '',
      updatedBy: adminSession.email,
      updatedAt: new Date().toISOString(),
    };
    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'update_platform_settings',
      'platform_settings/global',
      `Updated global settings (wireFee: $${store.platformSettings.wireFeeUsd}, dailyLimit: $${store.platformSettings.dailyTransferLimitUsd}, maintenance: ${store.platformSettings.maintenanceMode})`
    );
    saveStore(store);
    res.json({ ok: true, settings: store.platformSettings, message: 'Platform settings updated across all portals.' });
  });

  app.get('/api/admin/database/export', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const exportedAt = new Date().toISOString();
    const counts = {
      users: Object.keys(store.users).length,
      pendingSignups: Object.keys(store.pendingSignups).length,
      transactions: Object.keys(store.transactions).length,
      pendingTransactions: Object.keys(store.pendingTransactions).length,
      loans: Object.keys(store.loans).length,
      pendingLoans: Object.keys(store.pendingLoans).length,
      cards: Object.keys(store.cards).length,
      scheduledPayments: Object.keys(store.scheduledPayments).length,
      chats: Object.keys(store.chats).length,
      auditLogs: store.auditLogs.length,
      contactRequests: store.contactRequests.length,
    };

    addAuditLog(
      adminSession.uid,
      adminSession.email,
      'export_database_snapshot',
      'system_store',
      `Exported full sanitized database snapshot (${counts.users} users, ${counts.transactions} ledger entries, ${counts.loans} loans)`
    );
    saveStore(store);

    res.json({
      exportedAt,
      exportedBy: adminSession.email,
      institution: store.platformSettings.bankName,
      counts,
      data: {
        users: Object.values(store.users).map((u) => sanitizeUser(u)),
        pendingSignups: sortDescByDate(Object.values(store.pendingSignups)),
        transactions: sortDescByDate(Object.values(store.transactions)),
        pendingTransactions: sortDescByDate(Object.values(store.pendingTransactions)),
        loans: sortDescByDate(Object.values(store.loans)),
        pendingLoans: sortDescByDate(Object.values(store.pendingLoans)),
        cards: sortDescByDate(Object.values(store.cards)),
        scheduledPayments: Object.values(store.scheduledPayments),
        notifications: store.notifications,
        chats: sortDescByDate(Object.values(store.chats)),
        chatMessages: store.chatMessages,
        auditLogs: store.auditLogs,
        contactRequests: store.contactRequests,
        platformSettings: store.platformSettings,
      },
    });
  });

  app.post('/api/admin/audit', requireAdminAuth, (req, res) => {
    const { adminSession } = req as Request & { adminSession: AdminSessionRecord };
    const { action, target, summary } = req.body ?? {};
    addAuditLog(
      adminSession.uid,
      adminSession.email,
      String(action || 'export_report'),
      String(target || 'report'),
      String(summary || 'Executive report exported')
    );
    saveStore(store);
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({ error: 'Malformed JSON payload.' });
      return;
    }
    next(err);
  });

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
      plugins: [
        {
          name: 'hct-disable-hmr-ws-client',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return {
                code: code
                  .replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR WebSocket disabled in preview runtime */'
                  )
                  .replace(
                    'else throw new SendBeforeConnectError("send was called before connect");',
                    'else return;'
                  )
                  .replace(
                    'else throw new SendBeforeConnectError("invoke was called before connect");',
                    'else return void 0;'
                  ),
                map: null,
              };
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Heritage Capital Trust server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
