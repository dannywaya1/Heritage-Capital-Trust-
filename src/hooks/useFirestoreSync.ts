import { useEffect, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useTranslation } from 'react-i18next';
import { auth, db, OWNER_ADMIN_EMAIL } from '@/services/firebase/config';
import { handleFirestoreError, OperationType } from '@/services/firebase/errors';
import { initializeClientPortfolioIfNew, JOAN_CANONICAL_EMAIL, KEANU_CANONICAL_EMAIL } from '@/services/firebase/bankingService';
import {
  adminCheckRegistryMembership,
  adminSeedJoanReevesIfMissing,
  adminSeedKeanuReevesIfMissing,
} from '@/services/firebase/adminService';
import {
  apiRequest,
  flushOfflineQueue,
  refreshBackendAdminSync,
  refreshBackendPortalSync,
  type AdminSyncPayload,
} from '@/services/api/portalApi';
import { useAuthStore } from '@/store/useAuthStore';
import { DEFAULT_PLATFORM_SETTINGS, useBankingStore } from '@/store/useBankingStore';
import { useAdminStore } from '@/store/useAdminStore';
import { useUIStore } from '@/store/useUIStore';
import {
  readAdminCache,
  readPortalCache,
  saveAdminCache,
  savePortalCache,
} from '@/utils/persistentCache';
import {
  initAudioUnlock,
  playNotificationTone,
  setLocalSoundAlertsPreference,
  speakText,
  type NotificationToneKind,
} from '@/utils/voice';
import type {
  AuditLog,
  ChatSession,
  ContactRequest,
  LoanRecord,
  NotificationItem,
  PendingLoan,
  PendingSignup,
  PendingTransaction,
  PlatformSettings,
  ScheduledPayment,
  SupportedLanguage,
  TransactionRecord,
  UserProfile,
  VirtualCard,
} from '@/types/banking';

interface MergedAdminSnapshotCache {
  firestore: Partial<AdminSyncPayload>;
  backend: AdminSyncPayload | null;
}

function mergeByKey<T>(primary: T[], secondary: T[], getKey: (item: T) => string): T[] {
  const map = new Map<string, T>();
  secondary.forEach((item) => {
    const k = getKey(item);
    if (k) map.set(k, item);
  });
  primary.forEach((item) => {
    const k = getKey(item);
    if (k) map.set(k, item);
  });
  return Array.from(map.values());
}

function publishMergedAdminState(cache: MergedAdminSnapshotCache): void {
  const adm = useAdminStore.getState();
  const fs = cache.firestore;
  const be = cache.backend;

  const mergedUsers = mergeByKey(
    be?.users || [],
    fs.users || [],
    (u) => u.email?.toLowerCase() || u.uid
  );
  const mergedPendingSignups = mergeByKey(
    be?.pendingSignups || [],
    fs.pendingSignups || [],
    (p) => p.uid
  );
  const mergedPendingTx = mergeByKey(
    be?.pendingTransactions || [],
    fs.pendingTransactions || [],
    (t) => t.id
  );
  const mergedPendingLoans = mergeByKey(
    be?.pendingLoans || [],
    fs.pendingLoans || [],
    (l) => l.id
  );
  const mergedTx = mergeByKey(
    be?.transactions || [],
    fs.transactions || [],
    (t) => t.id
  );
  const mergedLoans = mergeByKey(
    be?.loans || [],
    fs.loans || [],
    (l) => l.id
  );
  const mergedCards = mergeByKey(
    be?.cards || [],
    fs.cards || [],
    (c) => c.id
  );
  const mergedChats = mergeByKey(
    be?.chatSessions || [],
    fs.chatSessions || [],
    (c) => c.id
  );
  const mergedAudit = mergeByKey(
    be?.auditLogs || [],
    fs.auditLogs || [],
    (a) => a.id
  );
  const mergedContacts = mergeByKey(
    be?.contactRequests || [],
    fs.contactRequests || [],
    (r) => r.id
  );

  adm.setUsers(mergedUsers);
  adm.setPendingSignups(mergedPendingSignups);
  adm.setPendingTransactions(mergedPendingTx);
  adm.setPendingLoans(mergedPendingLoans);
  adm.setAllTransactions(mergedTx);
  adm.setAllLoans(mergedLoans);
  adm.setAllCards(mergedCards);
  adm.setChatSessions(mergedChats);
  if (be?.chatMessagesByChatId) {
    adm.setChatMessagesByChatId(be.chatMessagesByChatId);
  }
  adm.setAuditLogs(mergedAudit);
  adm.setContactRequests(mergedContacts);
  if (be?.platformSettings) {
    useBankingStore.getState().setPlatformSettings({
      ...DEFAULT_PLATFORM_SETTINGS,
      ...be.platformSettings,
    });
  }
  adm.setLoading(false);

  saveAdminCache({
    users: mergedUsers,
    pendingSignups: mergedPendingSignups,
    pendingTransactions: mergedPendingTx,
    pendingLoans: mergedPendingLoans,
    allTransactions: mergedTx,
    allLoans: mergedLoans,
    allCards: mergedCards,
    chatSessions: mergedChats,
    chatMessagesByChatId: be?.chatMessagesByChatId || useAdminStore.getState().chatMessagesByChatId,
    auditLogs: mergedAudit,
    contactRequests: mergedContacts,
  });
}

function mapNotificationTone(type: NotificationItem['type']): NotificationToneKind {
  switch (type) {
    case 'security':
      return 'warning';
    case 'chat':
      return 'message';
    case 'loan':
    case 'kyc':
    case 'transaction':
      return 'success';
    default:
      return 'info';
  }
}

export function useFirestoreSync() {
  const { t, i18n } = useTranslation();
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const adminSessionToken = useAuthStore((s) => s.adminSessionToken);
  const authReady = useAuthStore((s) => s.authReady);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isSupport = useAuthStore((s) => s.isSupport);
  const userProfile = useAuthStore((s) => s.userProfile);

  const prevTxCountRef = useRef<number | null>(null);
  const prevLoanCountRef = useRef<number | null>(null);
  const seenNotifIdsRef = useRef<Set<string> | null>(null);
  const seenTxIdsRef = useRef<Set<string> | null>(null);
  const seenLoanIdsRef = useRef<Set<string> | null>(null);
  const greetedSessionRef = useRef<string | null>(null);
  const seedCheckedRef = useRef<string | null>(null);
  const hydratedCacheRef = useRef(false);
  const adminCacheRef = useRef<MergedAdminSnapshotCache>({ firestore: {}, backend: null });

  // 0. Unlock Web Audio on first user gesture + hydrate cached snapshots instantly
  useEffect(() => {
    initAudioUnlock();
    if (hydratedCacheRef.current) return;
    hydratedCacheRef.current = true;

    const authStore = useAuthStore.getState();
    if (authStore.sessionToken) {
      const cached = readPortalCache();
      if (cached?.userProfile) {
        authStore.setUserProfile(cached.userProfile);
        authStore.setPendingSignup(cached.pendingSignup || null);
        const isAdm = cached.userProfile.role === 'admin';
        authStore.setRoles(isAdm, isAdm || cached.userProfile.role === 'support');
        if (cached.userProfile.preferences?.soundAlerts !== undefined) {
          setLocalSoundAlertsPreference(cached.userProfile.preferences.soundAlerts);
        }
        const banking = useBankingStore.getState();
        banking.setTransactions(cached.transactions || []);
        banking.setPendingTransactions(cached.pendingTransactions || []);
        banking.setLoans(cached.loans || []);
        banking.setPendingLoans(cached.pendingLoans || []);
        banking.setCards(cached.cards || []);
        banking.setScheduledPayments(cached.scheduledPayments || []);
        banking.setNotifications(cached.notifications || []);
        banking.setChatSession(cached.chatSession || null);
        banking.setChatMessages(cached.chatMessages || []);
        banking.setLoading(false);
      }
    }

    if (authStore.adminSessionToken) {
      const admCache = readAdminCache();
      if (admCache) {
        const adm = useAdminStore.getState();
        adm.setUsers(admCache.users || []);
        adm.setPendingSignups(admCache.pendingSignups || []);
        adm.setPendingTransactions(admCache.pendingTransactions || []);
        adm.setPendingLoans(admCache.pendingLoans || []);
        adm.setAllTransactions(admCache.allTransactions || []);
        adm.setAllLoans(admCache.allLoans || []);
        adm.setAllCards(admCache.allCards || []);
        adm.setChatSessions(admCache.chatSessions || []);
        adm.setChatMessagesByChatId(admCache.chatMessagesByChatId || {});
        adm.setAuditLogs(admCache.auditLogs || []);
        adm.setContactRequests(admCache.contactRequests || []);
      }
    }
  }, []);

  useEffect(() => {
    if (!firebaseUser && !sessionToken) {
      greetedSessionRef.current = null;
    }
  }, [firebaseUser, sessionToken]);

  // 1. Global Platform Settings (Backend + Firestore public read + Dynamic Brand CSS variables)
  const activeSettings = useBankingStore((s) => s.platformSettings);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (activeSettings.primaryColor && /^#[0-9A-Fa-f]{6}$/.test(activeSettings.primaryColor)) {
      root.style.setProperty('--hct-primary', activeSettings.primaryColor);
    }
    if (activeSettings.accentColor && /^#[0-9A-Fa-f]{6}$/.test(activeSettings.accentColor)) {
      root.style.setProperty('--hct-accent', activeSettings.accentColor);
    }
  }, [activeSettings.primaryColor, activeSettings.accentColor]);

  useEffect(() => {
    void apiRequest<{ settings: PlatformSettings }>('/api/platform-settings')
      .then((res) => {
        if (res?.settings) {
          useBankingStore.getState().setPlatformSettings({
            ...DEFAULT_PLATFORM_SETTINGS,
            ...res.settings,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const unsub = onSnapshot(
      doc(db, 'platform_settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          useBankingStore.getState().setPlatformSettings({
            ...DEFAULT_PLATFORM_SETTINGS,
            ...(snap.data() as PlatformSettings),
          });
        }
      },
      () => {}
    );
    return unsub;
  }, [authReady, firebaseUser?.uid]);

  // 2. Unified Auth Bootstrap (Backend Credential Session + Firebase Auth)
  useEffect(() => {
    let firebaseResolved = false;
    let backendResolved = false;

    const finalizeReady = () => {
      if (firebaseResolved && backendResolved) {
        useAuthStore.getState().setAuthReady(true);
      }
    };

    const handleOnlineReconnect = () => {
      void flushOfflineQueue().then((count) => {
        if (count > 0) {
          useUIStore.getState().addToast({
            title: 'Connection Restored',
            description: `Synced ${count} queued ${count === 1 ? 'operation' : 'operations'} to Heritage Capital Trust.`,
            variant: 'success',
          });
        }
        window.dispatchEvent(new CustomEvent('hct-admin-sync'));
      });
    };
    window.addEventListener('online', handleOnlineReconnect);

    // Bootstrap persisted backend credential session & verify stored admin token
    const initBackendSession = async () => {
      const store = useAuthStore.getState();
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          if (store.sessionToken && store.userProfile) {
            store.setProfileLoading(false);
          }
          return;
        }

        if (store.adminSessionToken) {
          const status = await apiRequest<{ sessionActive?: boolean }>('/api/admin/status', {
            includeAdminToken: true,
            skipOfflineQueue: true,
          }).catch(() => null);
          if (status && status.sessionActive === false) {
            store.setAdminSessionToken(null);
          }
        }

        const sessionData = await apiRequest<{
          authenticated: boolean;
          uid?: string;
          userProfile?: UserProfile | null;
          pendingSignup?: PendingSignup | null;
          isAdmin?: boolean;
          isSupport?: boolean;
        }>('/api/auth/session');

        if (sessionData.authenticated && sessionData.uid) {
          if (sessionData.userProfile) store.setUserProfile(sessionData.userProfile);
          if (sessionData.pendingSignup) store.setPendingSignup(sessionData.pendingSignup);
          store.setRoles(Boolean(sessionData.isAdmin), Boolean(sessionData.isSupport));
          await flushOfflineQueue().catch(() => 0);
          await refreshBackendPortalSync().catch(() => {});
          store.setProfileLoading(false);
        } else if (!auth.currentUser && store.sessionToken) {
          store.setSessionAuth(null);
          store.setProfileLoading(false);
        }
      } catch {
        // Proceed cleanly with cached offline snapshot or Firebase Auth if backend unavailable
        if (store.sessionToken && (store.userProfile || store.pendingSignup)) {
          store.setProfileLoading(false);
        }
      } finally {
        backendResolved = true;
        finalizeReady();
      }
    };

    void initBackendSession();

    const unsub = onAuthStateChanged(auth, async (user) => {
      const store = useAuthStore.getState();
      store.setFirebaseUser(user);
      firebaseResolved = true;

      if (!user) {
        if (!store.sessionToken) {
          store.setUserProfile(null);
          store.setPendingSignup(null);
          store.setRoles(false, false);
          store.setProfileLoading(false);
          useBankingStore.getState().resetBanking();
          useAdminStore.getState().resetAdmin();
          prevTxCountRef.current = null;
          prevLoanCountRef.current = null;
          seenNotifIdsRef.current = null;
          seenTxIdsRef.current = null;
          seenLoanIdsRef.current = null;
          greetedSessionRef.current = null;
        }
        finalizeReady();
        return;
      }

      store.setProfileLoading(true);
      const isOwnerEmail =
        (user.email || '').toLowerCase() === OWNER_ADMIN_EMAIL && user.emailVerified;
      const registry = await adminCheckRegistryMembership(user.uid);
      store.setRoles(isOwnerEmail || registry.isAdmin, isOwnerEmail || registry.isAdmin || registry.isSupport);

      const lowerEmail = (user.email || '').toLowerCase();
      const isProvisionedClient =
        lowerEmail === JOAN_CANONICAL_EMAIL || lowerEmail === KEANU_CANONICAL_EMAIL;
      if (user.emailVerified || isProvisionedClient) {
        const lang = (i18n.language?.slice(0, 2) || 'en') as SupportedLanguage;
        try {
          await initializeClientPortfolioIfNew(user, lang);
        } catch {
          // Handled cleanly if user is in pending_signups
        }
      }
      store.setProfileLoading(false);
      finalizeReady();
    });

    return () => {
      window.removeEventListener('online', handleOnlineReconnect);
      unsub();
    };
  }, [i18n.language]);

  // 3A. Backend Credential Client Real-Time Polling Sync
  useEffect(() => {
    if (!authReady || !sessionToken || firebaseUser) return;

    let cancelled = false;

    const runSync = async () => {
      try {
        const payload = await refreshBackendPortalSync();
        if (cancelled || !payload) return;
        const profile = payload.userProfile;

        if (profile) {
          if (profile.preferences?.balanceMasked !== undefined) {
            useUIStore.getState().setBalanceMasked(profile.preferences.balanceMasked);
          }
          if (profile.preferences?.soundAlerts !== undefined) {
            setLocalSoundAlertsPreference(profile.preferences.soundAlerts);
          }
          if (profile.preferredLanguage && i18n.language !== profile.preferredLanguage) {
            void i18n.changeLanguage(profile.preferredLanguage);
          }
          if (
            greetedSessionRef.current !== profile.uid &&
            authReady &&
            Boolean(sessionToken) &&
            profile.kycStatus === 'approved' &&
            profile.status === 'active'
          ) {
            greetedSessionRef.current = profile.uid;
            const voiceOn = profile.preferences?.voiceEnabled ?? true;
            if (voiceOn) {
              speakText(
                t('voice.welcomeBack', { name: profile.name }),
                profile.preferredLanguage,
                true
              );
            }
          }
        }

        // Real-time tone & toast detection for backend-session polling
        const notificationsList = payload.notifications || [];
        if (seenNotifIdsRef.current === null) {
          seenNotifIdsRef.current = new Set(notificationsList.map((n) => n.id));
        } else {
          const freshUnread = notificationsList.filter(
            (n) => !n.read && !seenNotifIdsRef.current?.has(n.id)
          );
          notificationsList.forEach((n) => seenNotifIdsRef.current?.add(n.id));
          if (freshUnread.length > 0) {
            const newest = freshUnread[0];
            const toneKind = mapNotificationTone(newest.type);
            playNotificationTone(toneKind);
            useUIStore.getState().addToast({
              title: newest.title,
              description: newest.body,
              variant: newest.type === 'security' ? 'info' : 'success',
              tone: false,
            });
            speakText(
              `${newest.title}. ${newest.body}`,
              profile?.preferredLanguage || 'en',
              profile?.preferences?.voiceEnabled ?? true
            );
          }
        }

        const txList = payload.transactions || [];
        if (seenTxIdsRef.current === null) {
          seenTxIdsRef.current = new Set(txList.map((tx) => tx.id));
        } else {
          const freshTx = txList.find((tx) => !seenTxIdsRef.current?.has(tx.id));
          txList.forEach((tx) => seenTxIdsRef.current?.add(tx.id));
          if (freshTx) {
            if (freshTx.status === 'completed' && freshTx.type !== 'loan_disbursement') {
              playNotificationTone('success');
              useUIStore.getState().addToast({
                title: 'Transaction Completed',
                description: `${freshTx.recipientName} · $${freshTx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                variant: 'success',
                tone: false,
              });
            } else if (freshTx.status === 'declined' || freshTx.status === 'failed') {
              playNotificationTone('error');
              useUIStore.getState().addToast({
                title: freshTx.status === 'failed' ? 'Transaction Failed' : 'Transaction Declined',
                description: freshTx.adminNote || freshTx.recipientName,
                variant: 'error',
                tone: false,
              });
            }
          }
        }

        const loanList = payload.loans || [];
        if (seenLoanIdsRef.current === null) {
          seenLoanIdsRef.current = new Set(loanList.map((l) => l.id));
        } else {
          const freshLoan = loanList.find((l) => !seenLoanIdsRef.current?.has(l.id));
          loanList.forEach((l) => seenLoanIdsRef.current?.add(l.id));
          if (freshLoan) {
            playNotificationTone('success');
            useUIStore.getState().addToast({
              title: 'Loan Approved & Disbursed',
              description: `$${freshLoan.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} credited to your account.`,
              variant: 'success',
              tone: false,
            });
          }
        }

        useAuthStore.getState().setProfileLoading(false);
      } catch (err) {
        if (err instanceof Error && err.message.toLowerCase().includes('expired')) {
          useAuthStore.getState().setSessionAuth(null);
        }
      }
    };

    void runSync();
    const timer = window.setInterval(() => void runSync(), 4000);
    const onFocus = () => void runSync();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [authReady, sessionToken, firebaseUser, i18n, t]);

  // 3B. Firebase Authenticated Customer Real-Time Subscriptions
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!authReady || !uid) return;

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const profile = snap.data() as UserProfile;
            useAuthStore.getState().setUserProfile(profile);
            if (profile.preferences?.balanceMasked !== undefined) {
              useUIStore.getState().setBalanceMasked(profile.preferences.balanceMasked);
            }
            if (profile.preferences?.soundAlerts !== undefined) {
              setLocalSoundAlertsPreference(profile.preferences.soundAlerts);
            }
            if (profile.preferredLanguage && i18n.language !== profile.preferredLanguage) {
              void i18n.changeLanguage(profile.preferredLanguage);
            }
            if (
              greetedSessionRef.current !== uid &&
              authReady &&
              Boolean(firebaseUser?.uid) &&
              profile.kycStatus === 'approved' &&
              profile.status === 'active'
            ) {
              greetedSessionRef.current = uid;
              const voiceOn = profile.preferences?.voiceEnabled ?? true;
              if (voiceOn) {
                speakText(
                  t('voice.welcomeBack', { name: profile.name }),
                  profile.preferredLanguage,
                  true
                );
              }
            }
          } else {
            useAuthStore.getState().setUserProfile(null);
          }
          useAuthStore.getState().setProfileLoading(false);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'pending_signups', uid),
        (snap) => {
          useAuthStore
            .getState()
            .setPendingSignup(snap.exists() ? (snap.data() as PendingSignup) : null);
        },
        () => {}
      )
    );

    const isApprovedOrProvisioned =
      firebaseUser.emailVerified ||
      (firebaseUser.email || '').toLowerCase() === JOAN_CANONICAL_EMAIL ||
      userProfile?.kycStatus === 'approved';

    if (!isApprovedOrProvisioned) {
      return () => unsubs.forEach((u) => u());
    }

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'transactions'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(100)
        ),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }));
          useBankingStore.getState().setTransactions(list);
          useBankingStore.getState().setLoading(false);

          if (prevTxCountRef.current !== null && list.length > prevTxCountRef.current && list[0]) {
            const latest = list[0];
            const profile = useAuthStore.getState().userProfile;
            if (latest.status === 'completed' && latest.type !== 'loan_disbursement') {
              useUIStore.getState().addToast({
                title: 'Transaction Completed',
                description: `${latest.recipientName} · $${latest.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                variant: 'success',
              });
              speakText(
                t('voice.transferCompleted', {
                  amount: `$${latest.amount.toFixed(2)}`,
                  recipient: latest.recipientName,
                }),
                profile?.preferredLanguage || 'en',
                profile?.preferences?.voiceEnabled ?? true
              );
            } else if (latest.status === 'declined') {
              useUIStore.getState().addToast({
                title: 'Transaction Declined',
                description: latest.adminNote || 'Contact support for details.',
                variant: 'error',
              });
              speakText(
                t('voice.transferDeclined'),
                profile?.preferredLanguage || 'en',
                profile?.preferences?.voiceEnabled ?? true
              );
            }
          }
          prevTxCountRef.current = list.length;
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'pending_transactions'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(50)
        ),
        (snap) => {
          useBankingStore.getState().setPendingTransactions(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PendingTransaction, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'pending_transactions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'pending_loans'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(25)
        ),
        (snap) => {
          useBankingStore.getState().setPendingLoans(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PendingLoan, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'pending_loans')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'loans'),
          where('userId', '==', uid),
          orderBy('disbursedAt', 'desc'),
          limit(25)
        ),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LoanRecord, 'id'>) }));
          useBankingStore.getState().setLoans(list);

          if (prevLoanCountRef.current !== null && list.length > prevLoanCountRef.current && list[0]) {
            const profile = useAuthStore.getState().userProfile;
            useUIStore.getState().addToast({
              title: 'Loan Approved & Disbursed',
              description: `$${list[0].amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} credited to your account.`,
              variant: 'success',
            });
            speakText(
              t('voice.loanApproved', { amount: `$${list[0].amount.toFixed(2)}` }),
              profile?.preferredLanguage || 'en',
              profile?.preferences?.voiceEnabled ?? true
            );
          }
          prevLoanCountRef.current = list.length;
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'loans')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'cards'), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          useBankingStore.getState().setCards(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VirtualCard, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'cards')
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'scheduled_payments'),
          where('userId', '==', uid),
          orderBy('dueDate', 'asc'),
          limit(30)
        ),
        (snap) => {
          useBankingStore.getState().setScheduledPayments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduledPayment, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'scheduled_payments')
      )
    );

    const persistCurrentPortal = () => {
      const banking = useBankingStore.getState();
      const authState = useAuthStore.getState();
      if (authState.userProfile) {
        savePortalCache(uid, {
          userProfile: authState.userProfile,
          pendingSignup: authState.pendingSignup,
          transactions: banking.transactions,
          pendingTransactions: banking.pendingTransactions,
          loans: banking.loans,
          pendingLoans: banking.pendingLoans,
          cards: banking.cards,
          scheduledPayments: banking.scheduledPayments,
          notifications: banking.notifications,
          chatSession: banking.chatSession,
          chatMessages: banking.chatMessages,
          platformSettings: banking.platformSettings,
        });
      }
    };

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications', uid, 'items'), orderBy('createdAt', 'desc'), limit(30)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));
          useBankingStore.getState().setNotifications(list);

          if (seenNotifIdsRef.current === null) {
            seenNotifIdsRef.current = new Set(list.map((n) => n.id));
          } else {
            const freshUnread = list.filter((n) => !n.read && !seenNotifIdsRef.current?.has(n.id));
            list.forEach((n) => seenNotifIdsRef.current?.add(n.id));
            if (freshUnread.length > 0) {
              const newest = freshUnread[0];
              const profile = useAuthStore.getState().userProfile;
              playNotificationTone(mapNotificationTone(newest.type));
              useUIStore.getState().addToast({
                title: newest.title,
                description: newest.body,
                variant: newest.type === 'security' ? 'info' : 'success',
                tone: false,
              });
              speakText(
                `${newest.title}. ${newest.body}`,
                profile?.preferredLanguage || 'en',
                profile?.preferences?.voiceEnabled ?? true
              );
            }
          }
          persistCurrentPortal();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `notifications/${uid}/items`)
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser?.uid, firebaseUser?.emailVerified, userProfile?.kycStatus, i18n, t]);

  // 4. Admin / Support Global Real-Time Sync (Backend + Firestore Merged)
  useEffect(() => {
    if (!authReady || (!isAdmin && !isSupport)) return;
    if (!firebaseUser?.uid && !adminSessionToken) return;

    const unsubs: Array<() => void> = [];
    useAdminStore.getState().setLoading(true);

    const runBackendAdminSync = async () => {
      if (!useAuthStore.getState().adminSessionToken) return;
      try {
        const be = await refreshBackendAdminSync();
        if (be) {
          adminCacheRef.current.backend = be;
          publishMergedAdminState(adminCacheRef.current);
        }
      } catch {
        // Non-blocking fallback to Firestore listeners
      }
    };

    const handleManualSync = () => void runBackendAdminSync();
    window.addEventListener('hct-admin-sync', handleManualSync);

    if (adminSessionToken) {
      void runBackendAdminSync();
      const pollId = window.setInterval(() => void runBackendAdminSync(), 4000);
      unsubs.push(() => window.clearInterval(pollId));
    }

    if (firebaseUser?.uid) {
      if (isAdmin && seedCheckedRef.current !== firebaseUser.uid) {
        seedCheckedRef.current = firebaseUser.uid;
        const actor = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || OWNER_ADMIN_EMAIL,
        };
        void adminSeedJoanReevesIfMissing(actor);
        void adminSeedKeanuReevesIfMissing(actor);
      }

      const pushReconcile = () => {
        if (!useAuthStore.getState().adminSessionToken) return;
        const fs = adminCacheRef.current.firestore;
        void apiRequest('/api/admin/reconcile', {
          method: 'POST',
          includeAdminToken: true,
          body: fs,
        }).catch(() => {});
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(200)),
          (snap) => {
            adminCacheRef.current.firestore.users = snap.docs.map((d) => d.data() as UserProfile);
            publishMergedAdminState(adminCacheRef.current);
            pushReconcile();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'pending_transactions'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            adminCacheRef.current.firestore.pendingTransactions = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PendingTransaction, 'id'>),
            }));
            publishMergedAdminState(adminCacheRef.current);
            pushReconcile();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'pending_transactions')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            adminCacheRef.current.firestore.transactions = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TransactionRecord, 'id'>),
            }));
            publishMergedAdminState(adminCacheRef.current);
            pushReconcile();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'loans'), orderBy('disbursedAt', 'desc'), limit(100)),
          (snap) => {
            adminCacheRef.current.firestore.loans = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<LoanRecord, 'id'>),
            }));
            publishMergedAdminState(adminCacheRef.current);
            pushReconcile();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'loans')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'cards'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            adminCacheRef.current.firestore.cards = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<VirtualCard, 'id'>),
            }));
            publishMergedAdminState(adminCacheRef.current);
            pushReconcile();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'cards')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'chats'), orderBy('updatedAt', 'desc'), limit(100)),
          (snap) => {
            adminCacheRef.current.firestore.chatSessions = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ChatSession, 'id'>),
            }));
            publishMergedAdminState(adminCacheRef.current);
            pushReconcile();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'chats')
        )
      );

      if (isAdmin) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'pending_signups'), orderBy('submittedAt', 'desc'), limit(100)),
            (snap) => {
              adminCacheRef.current.firestore.pendingSignups = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as PendingSignup),
              }));
              publishMergedAdminState(adminCacheRef.current);
              pushReconcile();
            },
            (error) => handleFirestoreError(error, OperationType.LIST, 'pending_signups')
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'pending_loans'), orderBy('createdAt', 'desc'), limit(100)),
            (snap) => {
              adminCacheRef.current.firestore.pendingLoans = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<PendingLoan, 'id'>),
              }));
              publishMergedAdminState(adminCacheRef.current);
              pushReconcile();
            },
            (error) => handleFirestoreError(error, OperationType.LIST, 'pending_loans')
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(200)),
            (snap) => {
              adminCacheRef.current.firestore.auditLogs = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AuditLog, 'id'>),
              }));
              publishMergedAdminState(adminCacheRef.current);
            },
            (error) => handleFirestoreError(error, OperationType.LIST, 'audit_logs')
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'contact_requests'), orderBy('createdAt', 'desc'), limit(50)),
            (snap) => {
              adminCacheRef.current.firestore.contactRequests = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ContactRequest, 'id'>),
              }));
              publishMergedAdminState(adminCacheRef.current);
            },
            (error) => handleFirestoreError(error, OperationType.LIST, 'contact_requests')
          )
        );
      }
    }

    return () => {
      window.removeEventListener('hct-admin-sync', handleManualSync);
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser?.uid, adminSessionToken, isAdmin, isSupport, userProfile?.role]);
}
