import { create } from 'zustand';
import { readPlatformSettingsCache, savePlatformSettingsCache } from '@/utils/persistentCache';
import type {
  ChatMessage,
  ChatSession,
  LoanRecord,
  NotificationItem,
  PendingLoan,
  PendingTransaction,
  PlatformSettings,
  ScheduledPayment,
  TransactionRecord,
  VirtualCard,
} from '@/types/banking';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  bankName: 'Heritage Capital Trust',
  primaryColor: '#0A2A5E',
  accentColor: '#D4AF37',
  wireFeeUsd: 15,
  achFeeUsd: 0,
  dailyTransferLimitUsd: 100000,
  fraudAlertThresholdUsd: 10000,
  maintenanceMode: false,
  announcement: '',
  termsAndConditions:
    'All USD deposit accounts are held in accordance with Heritage Capital Trust institutional custody agreements, Reg E electronic transfer protections, and federal anti-money laundering controls.',
};

const cachedSettings = typeof window !== 'undefined' ? readPlatformSettingsCache() : null;

interface BankingState {
  transactions: TransactionRecord[];
  pendingTransactions: PendingTransaction[];
  loans: LoanRecord[];
  pendingLoans: PendingLoan[];
  cards: VirtualCard[];
  scheduledPayments: ScheduledPayment[];
  notifications: NotificationItem[];
  chatSession: ChatSession | null;
  chatMessages: ChatMessage[];
  platformSettings: PlatformSettings;
  loading: boolean;
  setTransactions: (transactions: TransactionRecord[]) => void;
  setPendingTransactions: (pendingTransactions: PendingTransaction[]) => void;
  setLoans: (loans: LoanRecord[]) => void;
  setPendingLoans: (pendingLoans: PendingLoan[]) => void;
  setCards: (cards: VirtualCard[]) => void;
  setScheduledPayments: (scheduledPayments: ScheduledPayment[]) => void;
  setNotifications: (notifications: NotificationItem[]) => void;
  setChatSession: (chatSession: ChatSession | null) => void;
  setChatMessages: (chatMessages: ChatMessage[]) => void;
  setPlatformSettings: (platformSettings: PlatformSettings) => void;
  setLoading: (loading: boolean) => void;
  resetBanking: () => void;
}

export const useBankingStore = create<BankingState>((set) => ({
  transactions: [],
  pendingTransactions: [],
  loans: [],
  pendingLoans: [],
  cards: [],
  scheduledPayments: [],
  notifications: [],
  chatSession: null,
  chatMessages: [],
  platformSettings: cachedSettings
    ? { ...DEFAULT_PLATFORM_SETTINGS, ...cachedSettings }
    : DEFAULT_PLATFORM_SETTINGS,
  loading: true,
  setTransactions: (transactions) => set({ transactions }),
  setPendingTransactions: (pendingTransactions) => set({ pendingTransactions }),
  setLoans: (loans) => set({ loans }),
  setPendingLoans: (pendingLoans) => set({ pendingLoans }),
  setCards: (cards) => set({ cards }),
  setScheduledPayments: (scheduledPayments) => set({ scheduledPayments }),
  setNotifications: (notifications) => set({ notifications }),
  setChatSession: (chatSession) => set({ chatSession }),
  setChatMessages: (chatMessages) => set({ chatMessages }),
  setPlatformSettings: (platformSettings) => {
    savePlatformSettingsCache(platformSettings);
    set({ platformSettings });
  },
  setLoading: (loading) => set({ loading }),
  resetBanking: () =>
    set({
      transactions: [],
      pendingTransactions: [],
      loans: [],
      pendingLoans: [],
      cards: [],
      scheduledPayments: [],
      notifications: [],
      chatSession: null,
      chatMessages: [],
      loading: false,
    }),
}));

