import { signOut } from 'firebase/auth';
import { auth } from '@/services/firebase/config';
import { useAuthStore } from '@/store/useAuthStore';
import { useAdminStore } from '@/store/useAdminStore';
import { useBankingStore } from '@/store/useBankingStore';
import type {
  AuditLog,
  ChatMessage,
  ChatSession,
  ContactRequest,
  LoanRecord,
  NotificationItem,
  PendingLoan,
  PendingSignup,
  PendingTransaction,
  PlatformSettings,
  ScheduledPayment,
  TransactionRecord,
  UserProfile,
  VirtualCard,
} from '@/types/banking';

export interface PortalSyncPayload {
  userProfile: UserProfile | null;
  pendingSignup: PendingSignup | null;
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
}

export interface AdminSyncPayload {
  users: UserProfile[];
  pendingSignups: PendingSignup[];
  pendingTransactions: PendingTransaction[];
  pendingLoans: PendingLoan[];
  transactions: TransactionRecord[];
  loans: LoanRecord[];
  cards: VirtualCard[];
  chatSessions: ChatSession[];
  chatMessagesByChatId: Record<string, ChatMessage[]>;
  auditLogs: AuditLog[];
  contactRequests: ContactRequest[];
  platformSettings: PlatformSettings;
}

export function formatAuthErrorMessage(err: unknown, fallback = 'An unexpected authentication error occurred.'): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email/username or password. Please verify your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in or reset your password instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 8 characters).';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window was closed before completing verification.';
    case 'auth/too-many-requests':
      return 'Too many consecutive attempts detected. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network interruption detected. Please check your connection and retry.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in via Firebase is unavailable; our institutional credential gateway handles sign-in seamlessly.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return fallback;
  }
}

export async function apiRequest<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    includeAdminToken?: boolean;
  } = {}
): Promise<T> {
  const { sessionToken, adminSessionToken } = useAuthStore.getState();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  if (options.includeAdminToken !== false && adminSessionToken) {
    headers['X-Admin-Token'] = adminSessionToken;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function applyPortalSyncToStores(data: PortalSyncPayload): void {
  const authStore = useAuthStore.getState();
  const bankingStore = useBankingStore.getState();

  if (data.userProfile) {
    authStore.setUserProfile(data.userProfile);
  } else if (!authStore.firebaseUser) {
    authStore.setUserProfile(null);
  }
  authStore.setPendingSignup(data.pendingSignup || null);

  if (data.userProfile) {
    const isAdm = data.userProfile.role === 'admin';
    const isSup = isAdm || data.userProfile.role === 'support';
    authStore.setRoles(isAdm, isSup);
  }

  bankingStore.setTransactions(data.transactions || []);
  bankingStore.setPendingTransactions(data.pendingTransactions || []);
  bankingStore.setLoans(data.loans || []);
  bankingStore.setPendingLoans(data.pendingLoans || []);
  bankingStore.setCards(data.cards || []);
  bankingStore.setScheduledPayments(data.scheduledPayments || []);
  bankingStore.setNotifications(data.notifications || []);
  bankingStore.setChatSession(data.chatSession || null);
  bankingStore.setChatMessages(data.chatMessages || []);
  if (data.platformSettings) {
    bankingStore.setPlatformSettings(data.platformSettings);
  }
  bankingStore.setLoading(false);
}

export async function refreshBackendPortalSync(): Promise<PortalSyncPayload | null> {
  const { sessionToken } = useAuthStore.getState();
  if (!sessionToken) return null;
  const payload = await apiRequest<PortalSyncPayload>('/api/portal/sync');
  applyPortalSyncToStores(payload);
  return payload;
}

export async function refreshBackendAdminSync(): Promise<AdminSyncPayload | null> {
  const { adminSessionToken } = useAuthStore.getState();
  if (!adminSessionToken) return null;
  const payload = await apiRequest<AdminSyncPayload>('/api/admin/sync', { includeAdminToken: true });
  return payload;
}

export async function logoutAllSessions(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // Proceed cleanly even if offline
  }
  try {
    if (useAuthStore.getState().adminSessionToken) {
      await apiRequest('/api/admin/logout', { method: 'POST', includeAdminToken: true });
    }
  } catch {
    // Non-blocking
  }
  try {
    await signOut(auth);
  } catch {
    // Non-blocking
  }
  useAuthStore.getState().resetAuth();
  useAuthStore.getState().setAuthReady(true);
  useBankingStore.getState().resetBanking();
  useAdminStore.getState().resetAdmin();
}
