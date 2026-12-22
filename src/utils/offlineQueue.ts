export interface QueuedOfflineRequest {
  id: string;
  path: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  includeAdminToken?: boolean;
  label: string;
  createdAt: string;
}

const OFFLINE_QUEUE_KEY = 'hct_offline_mutation_queue_v1';
const QUEUE_EVENT = 'hct-offline-queue-changed';
const MAX_QUEUE_LENGTH = 50;

const QUEUEABLE_PREFIXES = [
  '/api/contact',
  '/api/portal/transactions',
  '/api/portal/loans',
  '/api/portal/cards',
  '/api/portal/scheduled-payments',
  '/api/portal/profile',
  '/api/portal/notifications',
  '/api/portal/chat',
];

export function isQueueableEndpoint(path: string, method: string): boolean {
  if (method === 'GET') return false;
  return QUEUEABLE_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function describeQueuedAction(path: string): string {
  if (path.startsWith('/api/portal/transactions')) return 'USD Transfer Request';
  if (path.startsWith('/api/portal/loans')) return 'Credit Application';
  if (path.startsWith('/api/portal/cards')) return 'Card Control Update';
  if (path.startsWith('/api/portal/scheduled-payments')) return 'Scheduled Bill Update';
  if (path.startsWith('/api/portal/profile')) return 'Profile Settings Update';
  if (path.startsWith('/api/portal/notifications')) return 'Notification State Sync';
  if (path.startsWith('/api/portal/chat')) return 'Client Desk Message';
  if (path.startsWith('/api/contact')) return 'Private Client Inquiry';
  return 'Pending Operation';
}

function notifyQueueListeners(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(QUEUE_EVENT));
  }
}

export function readOfflineQueue(): QueuedOfflineRequest[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedOfflineRequest[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: QueuedOfflineRequest[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(-MAX_QUEUE_LENGTH)));
    notifyQueueListeners();
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function enqueueOfflineRequest(req: Omit<QueuedOfflineRequest, 'id' | 'createdAt' | 'label'>): QueuedOfflineRequest {
  const entry: QueuedOfflineRequest = {
    ...req,
    id: `oq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: describeQueuedAction(req.path),
    createdAt: new Date().toISOString(),
  };
  const current = readOfflineQueue();
  writeOfflineQueue([...current, entry]);
  return entry;
}

export function removeOfflineRequest(id: string): void {
  const next = readOfflineQueue().filter((item) => item.id !== id);
  writeOfflineQueue(next);
}

export function clearOfflineQueue(): void {
  writeOfflineQueue([]);
}

export function subscribeOfflineQueue(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(QUEUE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(QUEUE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}
