export type SupportedLanguage = 'en' | 'es' | 'fr' | 'de' | 'ar' | 'zh' | 'pt' | 'hi';

export type AccountTier = 'Personal' | 'Premium' | 'Private';
export type UserRole = 'customer' | 'admin' | 'support';
export type KycStatus = 'pending' | 'approved' | 'rejected';
export type UserStatus = 'active' | 'frozen' | 'closed';

export interface BankAccount {
  accountId: string;
  type: 'Checking' | 'Savings' | 'Treasury';
  number: string;
  routingNumber: string;
  iban: string;
  balance: number;
  apy?: number;
}

export interface LinkedExternalBankRequest {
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

export interface UserPreferences {
  language: SupportedLanguage;
  balanceMasked: boolean;
  voiceEnabled: boolean;
  soundAlerts?: boolean;
  emailAlerts?: boolean;
  pushAlerts?: boolean;
  linkedExternalBanks?: LinkedExternalBankRequest[];
}

export interface UserProfile {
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
  kycStatus: KycStatus;
  preferredLanguage: SupportedLanguage;
  accounts: BankAccount[];
  preferences?: UserPreferences;
  totpEnabled?: boolean;
  avatarUrl?: string;
  status: UserStatus;
  hasPassword?: boolean;
  passwordUpdatedAt?: string | null;
  authProvider?: string;
  createdAt: unknown;
  updatedAt: unknown;
  lastLogin?: unknown;
}

export interface PendingSignup {
  id?: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  dob?: string;
  nationalIdMasked?: string;
  address?: string;
  employment?: string;
  tier: AccountTier;
  accountType: 'Checking' | 'Savings';
  preferredLanguage: SupportedLanguage;
  kycDocs?: Array<{ name: string; type: string; sizeLabel: string; previewDataUrl?: string }>;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: string;
  submittedAt: unknown;
  reviewedAt?: unknown;
}

export type TransactionType =
  | 'credit'
  | 'debit'
  | 'transfer'
  | 'loan_disbursement'
  | 'bill_payment'
  | 'admin_adjustment'
  | 'refund';

export type TransactionStatus = 'pending' | 'completed' | 'declined' | 'failed';

export interface PendingTransaction {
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
  createdAt: unknown;
}

export interface TransactionRecord {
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
  type: TransactionType;
  status: 'completed' | 'declined' | 'failed';
  adminNote?: string;
  approvedBy?: string;
  fraudFlag?: boolean;
  relatedTxId?: string;
  receiptNumber?: string;
  createdAt: unknown;
  approvedAt?: unknown;
}

export type LoanProduct =
  | 'Personal Term Loan'
  | 'Private Credit Line'
  | 'Commercial Bridge Facility'
  | 'Mortgage Refinance';

export interface PendingLoan {
  id: string;
  userId: string;
  userName?: string;
  product: LoanProduct;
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
  createdAt: unknown;
  reviewedAt?: unknown;
}

export interface RepaymentInstallment {
  installmentNumber: number;
  dueDate: string;
  amount: number;
  principal: number;
  interest: number;
  paid: boolean;
  paidAt?: string;
}

export interface LoanRecord {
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
  repaymentSchedule: RepaymentInstallment[];
  disbursedAt: unknown;
}

export interface VirtualCard {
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
  createdAt: unknown;
}

export interface ScheduledPayment {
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
  createdAt: unknown;
}

export interface ChatSession {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  agentId?: string;
  status: 'open' | 'closed';
  lastMessage?: string;
  unreadForUser: number;
  unreadForAdmin: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderRole: 'customer' | 'admin' | 'support' | 'system';
  senderName?: string;
  text: string;
  createdAt: unknown;
}

export interface NotificationItem {
  id: string;
  type: 'transaction' | 'loan' | 'kyc' | 'chat' | 'security' | 'system';
  title: string;
  body: string;
  read: boolean;
  link?: string;
  createdAt: unknown;
}

export interface ContactRequest {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: unknown;
}

export interface PlatformSettings {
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
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminEmail?: string;
  action: string;
  target: string;
  summary: string;
  beforeState?: string;
  afterState?: string;
  timestamp: unknown;
}
