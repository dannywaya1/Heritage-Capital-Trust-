import { signOut } from 'firebase/auth';
import { auth } from '@/services/firebase/config';
import { useAuthStore } from '@/store/useAuthStore';
import { useAdminStore } from '@/store/useAdminStore';
import { DEFAULT_PLATFORM_SETTINGS, useBankingStore } from '@/store/useBankingStore';
import {
  clearAllPersistentCaches,
  readPlatformSettingsCache,
  readPortalCache,
  savePortalCache,
} from '@/utils/persistentCache';
import {
  clearOfflineQueue,
  enqueueOfflineRequest,
  isQueueableEndpoint,
  readOfflineQueue,
  removeOfflineRequest,
} from '@/utils/offlineQueue';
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

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const m = err.message.toLowerCase();
    return (
      m.includes('failed to fetch') ||
      m.includes('networkerror') ||
      m.includes('network request failed') ||
      m.includes('load failed') ||
      m.includes('the internet connection appears to be offline')
    );
  }
  return false;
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
      return 'Network interruption detected. Cached portal data remains accessible while offline.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in via Firebase is unavailable; our institutional credential gateway handles sign-in seamlessly.';
    default:
      if (isNetworkFailure(err)) {
        return 'You appear to be offline. Connect to the internet to complete live verification.';
      }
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
    skipOfflineQueue?: boolean;
  } = {}
): Promise<T> {
  const method = options.method || 'GET';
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

  const handleOfflineFallback = (): T | null => {
    if (method === 'GET') {
      if (path === '/api/platform-settings') {
        const cached = readPlatformSettingsCache() || DEFAULT_PLATFORM_SETTINGS;
        return { settings: cached } as unknown as T;
      }
      if (path === '/api/portal/sync') {
        const cached = readPortalCache(useAuthStore.getState().userProfile?.uid || null);
        if (cached) {
          return {
            userProfile: cached.userProfile,
            pendingSignup: cached.pendingSignup,
            transactions: cached.transactions,
            pendingTransactions: cached.pendingTransactions,
            loans: cached.loans,
            pendingLoans: cached.pendingLoans,
            cards: cached.cards,
            scheduledPayments: cached.scheduledPayments,
            notifications: cached.notifications,
            chatSession: cached.chatSession,
            chatMessages: cached.chatMessages,
            platformSettings: cached.platformSettings || DEFAULT_PLATFORM_SETTINGS,
          } as unknown as T;
        }
      }
      return null;
    }

    if (!options.skipOfflineQueue && isQueueableEndpoint(path, method)) {
      const queued = enqueueOfflineRequest({
        path,
        method,
        body: options.body,
        includeAdminToken: options.includeAdminToken,
      });

      return {
        ok: true,
        queuedOffline: true,
        id: queued.id,
        message: `${queued.label} saved offline and will automatically sync when reconnected.`,
      } as unknown as T;
    }

    return null;
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const offlineResult = handleOfflineFallback();
    if (offlineResult !== null) return offlineResult;
    throw new Error('Offline mode active. Reconnect to complete this live verification request.');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(path, {
      method,
      headers,
      credentials: 'include',
      signal: controller.signal,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      if (res.status >= 502) {
        const offlineResult = handleOfflineFallback();
        if (offlineResult !== null) return offlineResult;
      }
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (err) {
    if (isNetworkFailure(err)) {
      const offlineResult = handleOfflineFallback();
      if (offlineResult !== null) return offlineResult;
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function flushOfflineQueue(): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const items = readOfflineQueue();
  if (items.length === 0) return 0;

  let flushed = 0;
  for (const item of items) {
    try {
      await apiRequest(item.path, {
        method: item.method,
        body: item.body,
        includeAdminToken: item.includeAdminToken,
        skipOfflineQueue: true,
      });
      removeOfflineRequest(item.id);
      flushed += 1;
    } catch (err) {
      if (isNetworkFailure(err)) {
        break;
      }
      // Drop permanently rejected 4xx validation items so they do not block newer queued actions
      removeOfflineRequest(item.id);
    }
  }

  if (flushed > 0) {
    await refreshBackendPortalSync().catch(() => {});
  }
  return flushed;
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

  const cacheUid = data.userProfile?.uid || data.pendingSignup?.uid;
  if (cacheUid) {
    savePortalCache(cacheUid, {
      userProfile: data.userProfile,
      pendingSignup: data.pendingSignup,
      transactions: data.transactions || [],
      pendingTransactions: data.pendingTransactions || [],
      loans: data.loans || [],
      pendingLoans: data.pendingLoans || [],
      cards: data.cards || [],
      scheduledPayments: data.scheduledPayments || [],
      notifications: data.notifications || [],
      chatSession: data.chatSession || null,
      chatMessages: data.chatMessages || [],
      platformSettings: data.platformSettings,
    });
  }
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
    await apiRequest('/api/auth/logout', { method: 'POST', skipOfflineQueue: true });
  } catch {
    // Proceed cleanly even if offline
  }
  try {
    if (useAuthStore.getState().adminSessionToken) {
      await apiRequest('/api/admin/logout', {
        method: 'POST',
        includeAdminToken: true,
        skipOfflineQueue: true,
      });
    }
  } catch {
    // Non-blocking
  }
  try {
    await signOut(auth);
  } catch {
    // Non-blocking
  }
  clearAllPersistentCaches();
  clearOfflineQueue();
  useAuthStore.getState().resetAuth();
  useAuthStore.getState().setAuthReady(true);
  useBankingStore.getState().resetBanking();
  useAdminStore.getState().resetAdmin();
}
