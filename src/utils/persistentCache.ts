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

const CACHE_VERSION = 'v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const SOUND_PREF_KEY = 'hct_sound_alerts_pref';
const LAST_PORTAL_UID_KEY = 'hct_cache_last_uid';
const SETTINGS_CACHE_KEY = `hct_cache_${CACHE_VERSION}_platform_settings`;
const ADMIN_CACHE_KEY = `hct_cache_${CACHE_VERSION}_admin_snapshot`;

function portalCacheKey(uid: string): string {
  return `hct_cache_${CACHE_VERSION}_portal_${uid}`;
}

const SENSITIVE_KEYS = new Set([
  'password',
  'newPassword',
  'currentPassword',
  'passcode',
  'hash',
  'salt',
  'sessionToken',
  'adminSessionToken',
  'token',
  'signingKey',
]);

function stripSensitiveDeep<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveDeep(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(k)) continue;
    out[k] = stripSensitiveDeep(v);
  }
  return out as T;
}

interface CacheEnvelope<T> {
  version: string;
  savedAt: number;
  data: T;
}

function writeEnvelope<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const sanitized = stripSensitiveDeep(data);
    const envelope: CacheEnvelope<T> = {
      version: CACHE_VERSION,
      savedAt: Date.now(),
      data: sanitized,
    };
    window.localStorage.setItem(key, JSON.stringify(envelope));
  } catch {
    // Handle storage quota limits or private browsing restrictions silently
  }
}

function readEnvelope<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CacheEnvelope<T>>;
    if (parsed.version !== CACHE_VERSION || typeof parsed.savedAt !== 'number') {
      window.localStorage.removeItem(key);
      return null;
    }
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed.data ?? null;
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}

export interface CachedPortalSnapshot {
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
  platformSettings?: PlatformSettings;
}

export interface CachedAdminSnapshot {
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
}

export function savePortalCache(uid: string, snapshot: CachedPortalSnapshot): void {
  if (!uid) return;
  try {
    window.localStorage.setItem(LAST_PORTAL_UID_KEY, uid);
  } catch {
    // Ignore restrictions
  }
  writeEnvelope<CachedPortalSnapshot>(portalCacheKey(uid), {
    ...snapshot,
    transactions: snapshot.transactions.slice(0, 150),
    pendingTransactions: snapshot.pendingTransactions.slice(0, 60),
    notifications: snapshot.notifications.slice(0, 50),
    chatMessages: snapshot.chatMessages.slice(-80),
  });
}

export function readPortalCache(uid?: string | null): CachedPortalSnapshot | null {
  if (typeof window === 'undefined') return null;
  let targetUid = uid || null;
  if (!targetUid) {
    try {
      targetUid = window.localStorage.getItem(LAST_PORTAL_UID_KEY);
    } catch {
      targetUid = null;
    }
  }
  if (!targetUid) return null;
  return readEnvelope<CachedPortalSnapshot>(portalCacheKey(targetUid));
}

export function saveAdminCache(snapshot: CachedAdminSnapshot): void {
  writeEnvelope<CachedAdminSnapshot>(ADMIN_CACHE_KEY, {
    ...snapshot,
    allTransactions: snapshot.allTransactions.slice(0, 200),
    auditLogs: snapshot.auditLogs.slice(0, 150),
    contactRequests: snapshot.contactRequests.slice(0, 60),
  });
}

export function readAdminCache(): CachedAdminSnapshot | null {
  return readEnvelope<CachedAdminSnapshot>(ADMIN_CACHE_KEY);
}

export function savePlatformSettingsCache(settings: PlatformSettings): void {
  writeEnvelope<PlatformSettings>(SETTINGS_CACHE_KEY, settings);
}

export function readPlatformSettingsCache(): PlatformSettings | null {
  return readEnvelope<PlatformSettings>(SETTINGS_CACHE_KEY);
}

export function readSoundAlertsPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeSoundAlertsPref(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage restrictions
  }
}

export function clearAllPersistentCaches(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith(`hct_cache_${CACHE_VERSION}_`) || k === LAST_PORTAL_UID_KEY)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore restrictions
  }
}
