import { create } from 'zustand';
import type {
  AuditLog,
  ChatMessage,
  ChatSession,
  ContactRequest,
  LoanRecord,
  PendingLoan,
  PendingSignup,
  PendingTransaction,
  TransactionRecord,
  UserProfile,
  VirtualCard,
} from '@/types/banking';

interface AdminState {
  users: UserProfile[];
  pendingSignups: PendingSignup[];
  pendingTransactions: PendingTransaction[];
  pendingLoans: PendingLoan[];
  allTransactions: TransactionRecord[];
  allLoans: LoanRecord[];
  allCards: VirtualCard[];
  chatSessions: ChatSession[];
  chatMessagesByChatId: Record<string, ChatMessage[]>;
  auditLogs: AuditLog[];
  contactRequests: ContactRequest[];
  loading: boolean;
  setUsers: (users: UserProfile[]) => void;
  setPendingSignups: (pendingSignups: PendingSignup[]) => void;
  setPendingTransactions: (pendingTransactions: PendingTransaction[]) => void;
  setPendingLoans: (pendingLoans: PendingLoan[]) => void;
  setAllTransactions: (allTransactions: TransactionRecord[]) => void;
  setAllLoans: (allLoans: LoanRecord[]) => void;
  setAllCards: (allCards: VirtualCard[]) => void;
  setChatSessions: (chatSessions: ChatSession[]) => void;
  setChatMessagesByChatId: (map: Record<string, ChatMessage[]>) => void;
  setAuditLogs: (auditLogs: AuditLog[]) => void;
  setContactRequests: (contactRequests: ContactRequest[]) => void;
  setLoading: (loading: boolean) => void;
  resetAdmin: () => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  users: [],
  pendingSignups: [],
  pendingTransactions: [],
  pendingLoans: [],
  allTransactions: [],
  allLoans: [],
  allCards: [],
  chatSessions: [],
  chatMessagesByChatId: {},
  auditLogs: [],
  contactRequests: [],
  loading: false,
  setUsers: (users) => set({ users }),
  setPendingSignups: (pendingSignups) => set({ pendingSignups }),
  setPendingTransactions: (pendingTransactions) => set({ pendingTransactions }),
  setPendingLoans: (pendingLoans) => set({ pendingLoans }),
  setAllTransactions: (allTransactions) => set({ allTransactions }),
  setAllLoans: (allLoans) => set({ allLoans }),
  setAllCards: (allCards) => set({ allCards }),
  setChatSessions: (chatSessions) => set({ chatSessions }),
  setChatMessagesByChatId: (chatMessagesByChatId) => set({ chatMessagesByChatId }),
  setAuditLogs: (auditLogs) => set({ auditLogs }),
  setContactRequests: (contactRequests) => set({ contactRequests }),
  setLoading: (loading) => set({ loading }),
  resetAdmin: () =>
    set({
      users: [],
      pendingSignups: [],
      pendingTransactions: [],
      pendingLoans: [],
      allTransactions: [],
      allLoans: [],
      allCards: [],
      chatSessions: [],
      chatMessagesByChatId: {},
      auditLogs: [],
      contactRequests: [],
      loading: false,
    }),
}));

