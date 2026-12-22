import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, OWNER_ADMIN_EMAIL } from './config';
import { handleFirestoreError, OperationType } from './errors';
import { apiRequest, refreshBackendPortalSync } from '@/services/api/portalApi';
import { useAuthStore } from '@/store/useAuthStore';
import { generateAccountNumber, generateIban } from '@/utils/format';
import type {
  AccountTier,
  LoanProduct,
  PendingSignup,
  PlatformSettings,
  SupportedLanguage,
  UserPreferences,
  UserProfile,
} from '@/types/banking';

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const JOAN_CANONICAL_EMAIL = 'joancdy@gmail.com';
export const JOAN_CANONICAL_USERNAME = 'joanreeves';
export const JOAN_CANONICAL_NAME = 'Joan Luiser';
export const JOAN_PLACEHOLDER_UID = 'client_joanreeves';

export const KEANU_CANONICAL_EMAIL = 'keanu111400@gmail.com';
export const KEANU_CANONICAL_USERNAME = 'keanureeves';
export const KEANU_CANONICAL_NAME = 'Keanu Reeves';
export const KEANU_PLACEHOLDER_UID = 'client_keanureeves';

export function buildJoanUserDoc(uid: string, preferredLanguage: SupportedLanguage = 'en') {
  return {
    uid,
    username: JOAN_CANONICAL_USERNAME,
    name: JOAN_CANONICAL_NAME,
    email: JOAN_CANONICAL_EMAIL,
    phone: '+1 (212) 555-0188',
    address: '740 Park Avenue, New York, NY 10021',
    employment: 'Private Principal',
    tier: 'Private' as AccountTier,
    role: 'customer' as const,
    kycStatus: 'approved' as const,
    preferredLanguage,
    accounts: [
      {
        accountId: 'acct_chk_joan',
        type: 'Checking' as const,
        number: '884019264102',
        routingNumber: '021000021',
        iban: 'US84HCTB021000021884019264102',
        balance: 250000000.0,
        apy: 0.45,
      },
      {
        accountId: 'acct_sav_joan',
        type: 'Savings' as const,
        number: '884019264209',
        routingNumber: '021000021',
        iban: 'US84HCTB021000021884019264209',
        balance: 550050.0,
        apy: 4.65,
      },
    ],
    preferences: {
      language: preferredLanguage,
      balanceMasked: false,
      voiceEnabled: true,
      emailAlerts: true,
      pushAlerts: true,
    },
    totpEnabled: false,
    status: 'active' as const,
  };
}

export function buildJoanCreditCardDoc(uid: string, accountId = 'acct_chk_joan') {
  return {
    userId: uid,
    accountId,
    cardType: 'credit' as const,
    cardholderName: 'JOAN LUISER',
    last4: '8841',
    maskedPan: '4532 •••• •••• 8841',
    expiry: '07/30',
    tier: 'Private' as AccountTier,
    status: 'active' as const,
    dailyLimit: 50000,
    monthlyLimit: 200000,
    spentMonth: 0,
  };
}

export function buildJoanTransactions(
  uid: string,
  checkingId = 'acct_chk_joan',
  userName = JOAN_CANONICAL_NAME
) {
  return [
    {
      id: 'tx_joan_20260703_open',
      userId: uid,
      userName,
      fromAccountId: checkingId,
      recipientName: 'Heritage Capital Trust — Account Opening',
      recipientAccount: 'HCT-OPEN-2026',
      amount: 50.0,
      fee: 0,
      note: 'Initial checking account opening deposit (July 3, 2026)',
      category: 'Account Opening',
      type: 'credit' as const,
      status: 'completed' as const,
      receiptNumber: 'HCT-260703-01',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-07-03T10:15:00Z')),
    },
    {
      id: 'tx_joan_20260704_retire',
      userId: uid,
      userName,
      fromAccountId: checkingId,
      recipientName: 'Institutional Retirement Buyout Settlement',
      recipientAccount: 'FEDWIRE-9940128',
      amount: 250000000.0,
      fee: 0,
      note: 'Retirement buyout payment settlement (July 4, 2026)',
      category: 'Retirement Buyout',
      type: 'credit' as const,
      status: 'completed' as const,
      receiptNumber: 'HCT-260704-02',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-07-04T14:30:00Z')),
    },
    {
      id: 'tx_joan_20260705_wf',
      userId: uid,
      userName,
      fromAccountId: checkingId,
      recipientName: 'Wells Fargo Bank, N.A.',
      recipientAccount: 'WF-WIRE-882410',
      amount: 40000.0,
      fee: 15.0,
      note: 'Wire transfer to Wells Fargo — failed settlement (July 5, 2026)',
      category: 'External Wire',
      type: 'transfer' as const,
      status: 'failed' as const,
      adminNote: 'Wire transfer to Wells Fargo failed pending transfer enablement authorization.',
      receiptNumber: 'HCT-260705-03',
      fraudFlag: true,
      createdAt: Timestamp.fromDate(new Date('2026-07-05T11:20:00Z')),
    },
    {
      id: 'tx_joan_20260803_enable',
      userId: uid,
      userName,
      fromAccountId: checkingId,
      recipientName: 'Heritage Clearing — Transfer Enablement',
      recipientAccount: 'HCT-ENABLE-803',
      amount: 1100.0,
      fee: 0,
      note: 'Transfer enablement payment — failed (August 3, 2026)',
      category: 'Compliance & Clearing',
      type: 'debit' as const,
      status: 'failed' as const,
      adminNote: 'Transfer enablement payment failed; awaiting re-authorization.',
      receiptNumber: 'HCT-260803-04',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-08-03T09:45:00Z')),
    },
  ];
}

export function buildKeanuUserDoc(uid: string, preferredLanguage: SupportedLanguage = 'en') {
  return {
    uid,
    username: KEANU_CANONICAL_USERNAME,
    name: KEANU_CANONICAL_NAME,
    email: KEANU_CANONICAL_EMAIL,
    phone: '+1 (310) 555-0194',
    address: '100 Wilshire Boulevard, Suite 1800, Santa Monica, CA 90401',
    employment: 'Executive Managing Principal',
    tier: 'Private' as AccountTier,
    role: 'admin' as const,
    kycStatus: 'approved' as const,
    preferredLanguage,
    accounts: [
      {
        accountId: 'acct_chk_keanu',
        type: 'Checking' as const,
        number: '885124903104',
        routingNumber: '021000021',
        iban: 'US84HCTB021000021885124903104',
        balance: 1850000.0,
        apy: 0.45,
      },
      {
        accountId: 'acct_sav_keanu',
        type: 'Savings' as const,
        number: '885124903201',
        routingNumber: '021000021',
        iban: 'US84HCTB021000021885124903201',
        balance: 4250000.0,
        apy: 4.65,
      },
      {
        accountId: 'acct_trs_keanu',
        type: 'Treasury' as const,
        number: '885124903308',
        routingNumber: '021000021',
        iban: 'US84HCTB021000021885124903308',
        balance: 12500000.0,
        apy: 5.15,
      },
    ],
    preferences: {
      language: preferredLanguage,
      balanceMasked: false,
      voiceEnabled: true,
      soundAlerts: true,
      emailAlerts: true,
      pushAlerts: true,
    },
    totpEnabled: false,
    status: 'active' as const,
  };
}

export function buildKeanuCreditCardDoc(uid: string, accountId = 'acct_chk_keanu') {
  return {
    userId: uid,
    accountId,
    cardType: 'credit' as const,
    cardholderName: 'KEANU REEVES',
    last4: '9104',
    maskedPan: '4532 •••• •••• 9104',
    expiry: '09/30',
    tier: 'Private' as AccountTier,
    status: 'active' as const,
    dailyLimit: 50000,
    monthlyLimit: 250000,
    spentMonth: 4280,
  };
}

export function buildKeanuTransactions(uid: string, userName = KEANU_CANONICAL_NAME) {
  return [
    {
      id: 'tx_keanu_20260612_fund',
      userId: uid,
      userName,
      fromAccountId: 'acct_chk_keanu',
      recipientName: 'Heritage Capital Trust — Private Capital Funding',
      recipientAccount: 'FEDWIRE-7710342',
      amount: 1850000.0,
      fee: 0,
      note: 'Operating checking initial institutional funding',
      category: 'Capital Funding',
      type: 'credit' as const,
      status: 'completed' as const,
      receiptNumber: 'HCT-260612-11',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-06-12T15:00:00Z')),
    },
    {
      id: 'tx_keanu_20260718_trs',
      userId: uid,
      userName,
      fromAccountId: 'acct_trs_keanu',
      recipientName: 'US Treasury Liquidity Desk — Portfolio Settlement',
      recipientAccount: 'TRSY-2026-8840',
      amount: 12500000.0,
      fee: 0,
      note: 'T-Bill custody allocation settlement (5.15% APY)',
      category: 'Treasury Settlement',
      type: 'credit' as const,
      status: 'completed' as const,
      receiptNumber: 'HCT-260718-12',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-07-18T11:30:00Z')),
    },
    {
      id: 'tx_keanu_20260801_sav',
      userId: uid,
      userName,
      fromAccountId: 'acct_sav_keanu',
      recipientName: 'Heritage Reserve — High-Yield Sweep',
      recipientAccount: 'HCT-HYSA-2026',
      amount: 4250000.0,
      fee: 0,
      note: 'High-yield savings reserve placement (4.65% APY)',
      category: 'Savings Reserve',
      type: 'credit' as const,
      status: 'completed' as const,
      receiptNumber: 'HCT-260801-13',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-08-01T09:10:00Z')),
    },
    {
      id: 'tx_keanu_20260814_div',
      userId: uid,
      userName,
      fromAccountId: 'acct_trs_keanu',
      recipientName: 'Quarterly Treasury Yield Distribution',
      recipientAccount: 'HCT-YIELD-Q3',
      amount: 160937.5,
      fee: 0,
      note: 'Monthly treasury coupon credited to custody reserve',
      category: 'Interest & Yield',
      type: 'credit' as const,
      status: 'completed' as const,
      receiptNumber: 'HCT-260814-14',
      fraudFlag: false,
      createdAt: Timestamp.fromDate(new Date('2026-08-14T16:45:00Z')),
    },
  ];
}

export async function initializeClientPortfolioIfNew(
  firebaseUser: User,
  preferredLanguage: SupportedLanguage = 'en'
): Promise<'initialized' | 'existing' | 'pending_kyc'> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);

  try {
    const existingUser = await getDoc(userRef);
    if (existingUser.exists()) {
      return 'existing';
    }

    const isJoan = (firebaseUser.email || '').toLowerCase() === JOAN_CANONICAL_EMAIL;
    if (isJoan) {
      const placeholderRef = doc(db, 'users', JOAN_PLACEHOLDER_UID);
      const placeholderSnap = await getDoc(placeholderRef);
      const batch = writeBatch(db);

      if (placeholderSnap.exists()) {
        const placeholderData = placeholderSnap.data() as UserProfile;
        const resolvedName =
          !placeholderData.name || placeholderData.name === 'Joan Reeves'
            ? JOAN_CANONICAL_NAME
            : placeholderData.name;
        const checkingAcct = placeholderData.accounts?.find((a) => a.type === 'Checking') || placeholderData.accounts?.[0];

        batch.set(userRef, {
          ...placeholderData,
          uid,
          name: resolvedName,
          username: placeholderData.username || JOAN_CANONICAL_USERNAME,
          role: 'customer',
          kycStatus: 'approved',
          status: 'active',
          preferredLanguage: placeholderData.preferredLanguage || preferredLanguage,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const oldCardsSnap = await getDocs(
          query(collection(db, 'cards'), where('userId', '==', JOAN_PLACEHOLDER_UID), limit(20))
        );
        if (!oldCardsSnap.empty) {
          oldCardsSnap.docs.forEach((cardDoc) => {
            const c = cardDoc.data();
            batch.set(doc(db, 'cards', makeDocId('card')), {
              ...c,
              cardholderName:
                !c.cardholderName || c.cardholderName === 'JOAN REEVES'
                  ? 'JOAN LUISER'
                  : c.cardholderName,
              userId: uid,
              createdAt: serverTimestamp(),
            });
            batch.delete(cardDoc.ref);
          });
        } else {
          batch.set(doc(db, 'cards', makeDocId('card')), {
            ...buildJoanCreditCardDoc(uid, checkingAcct?.accountId || 'acct_chk_joan'),
            createdAt: serverTimestamp(),
          });
        }

        const oldTxSnap = await getDocs(
          query(collection(db, 'transactions'), where('userId', '==', JOAN_PLACEHOLDER_UID), limit(50))
        );
        if (!oldTxSnap.empty) {
          oldTxSnap.docs.forEach((txDoc) => {
            const txData = txDoc.data();
            batch.set(doc(db, 'transactions', makeDocId('tx')), {
              ...txData,
              userId: uid,
              userName: resolvedName,
            });
            batch.delete(txDoc.ref);
          });
        } else {
          for (const txItem of buildJoanTransactions(uid, checkingAcct?.accountId || 'acct_chk_joan', resolvedName)) {
            const { id, ...rest } = txItem;
            batch.set(doc(db, 'transactions', `${id}_${uid.slice(0, 5)}`), rest);
          }
        }

        batch.delete(placeholderRef);
      } else {
        const joanDoc = buildJoanUserDoc(uid, preferredLanguage);
        batch.set(userRef, {
          ...joanDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'cards', `card_cc_joan_${uid.slice(0, 6)}`), {
          ...buildJoanCreditCardDoc(uid),
          createdAt: serverTimestamp(),
        });
        for (const txItem of buildJoanTransactions(uid)) {
          const { id, ...rest } = txItem;
          batch.set(doc(db, 'transactions', `${id}_${uid.slice(0, 5)}`), rest);
        }
      }

      batch.set(doc(db, 'notifications', uid, 'items', makeDocId('notif')), {
        type: 'system',
        title: 'Private Portfolio Synchronized',
        body: `Welcome ${JOAN_CANONICAL_NAME}. Your Checking, High-Yield Savings, and $200,000 Private Credit Card are active.`,
        read: false,
        link: '/dashboard/accounts',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      return 'initialized';
    }

    const pendingRef = doc(db, 'pending_signups', uid);
    const pendingSnap = await getDoc(pendingRef);
    if (pendingSnap.exists()) {
      return 'pending_kyc';
    }

    const checkingNum = generateAccountNumber();
    const savingsNum = generateAccountNumber();
    const checkingId = `acct_chk_${uid.slice(0, 6)}`;
    const savingsId = `acct_sav_${uid.slice(0, 6)}`;
    const isOwner = (firebaseUser.email || '').toLowerCase() === OWNER_ADMIN_EMAIL;
    const displayName = firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Private Client');

    const batch = writeBatch(db);

    batch.set(userRef, {
      uid,
      name: displayName,
      email: firebaseUser.email || '',
      phone: firebaseUser.phoneNumber || '+1 (212) 555-0194',
      address: '450 Lexington Avenue, New York, NY 10017',
      employment: 'Institutional Executive',
      tier: isOwner ? 'Private' : 'Premium',
      role: isOwner ? 'admin' : 'customer',
      kycStatus: 'approved',
      preferredLanguage,
      accounts: [
        {
          accountId: checkingId,
          type: 'Checking',
          number: checkingNum,
          routingNumber: '021000021',
          iban: generateIban(checkingNum),
          balance: 28450.8,
          apy: 0.45,
        },
        {
          accountId: savingsId,
          type: 'Savings',
          number: savingsNum,
          routingNumber: '021000021',
          iban: generateIban(savingsNum),
          balance: 142500.0,
          apy: 4.65,
        },
      ],
      preferences: {
        language: preferredLanguage,
        balanceMasked: false,
        voiceEnabled: true,
        emailAlerts: true,
        pushAlerts: true,
      },
      totpEnabled: false,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const initialLedger = [
      {
        id: makeDocId('tx'),
        fromAccountId: checkingId,
        recipientName: 'Meridian Treasury Clearing',
        recipientAccount: 'ACH-8842019',
        amount: 18500.0,
        fee: 0,
        note: 'Quarterly Executive Retainer Credit',
        category: 'Income & Dividends',
        type: 'credit',
        status: 'completed',
        receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      },
      {
        id: makeDocId('tx'),
        fromAccountId: checkingId,
        recipientName: 'Vanguard Institutional Custody',
        recipientAccount: 'WIRE-440192',
        amount: 4250.0,
        fee: 15,
        note: 'Portfolio Liquidity Allocation',
        category: 'Wealth & Investments',
        type: 'transfer',
        status: 'completed',
        receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      },
      {
        id: makeDocId('tx'),
        fromAccountId: checkingId,
        recipientName: 'Consolidated Edison NY',
        recipientAccount: 'UTIL-90412',
        amount: 342.4,
        fee: 0,
        note: 'Monthly Commercial Utilities',
        category: 'Utilities & Overhead',
        type: 'bill_payment',
        status: 'completed',
        receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      },
      {
        id: makeDocId('tx'),
        fromAccountId: savingsId,
        recipientName: 'Heritage High-Yield Treasury Interest',
        recipientAccount: 'HCT-YIELD-POOL',
        amount: 552.18,
        fee: 0,
        note: 'Monthly 4.65% APY Dividend',
        category: 'Interest Credit',
        type: 'credit',
        status: 'completed',
        receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
      },
    ];

    for (const item of initialLedger) {
      batch.set(doc(db, 'transactions', item.id), {
        userId: uid,
        userName: displayName,
        fromAccountId: item.fromAccountId,
        recipientName: item.recipientName,
        recipientAccount: item.recipientAccount,
        amount: item.amount,
        fee: item.fee,
        note: item.note,
        category: item.category,
        type: item.type,
        status: item.status,
        receiptNumber: item.receiptNumber,
        fraudFlag: false,
        createdAt: serverTimestamp(),
      });
    }

    const last4 = String(Math.floor(1000 + Math.random() * 9000));
    batch.set(doc(db, 'cards', makeDocId('card')), {
      userId: uid,
      accountId: checkingId,
      cardholderName: displayName.toUpperCase(),
      last4,
      maskedPan: `4532 •••• •••• ${last4}`,
      expiry: '08/29',
      tier: isOwner ? 'Private' : 'Premium',
      status: 'active',
      dailyLimit: 15000,
      monthlyLimit: 75000,
      spentMonth: 4592.4,
      createdAt: serverTimestamp(),
    });

    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 9);
    batch.set(doc(db, 'scheduled_payments', makeDocId('sched')), {
      userId: uid,
      fromAccountId: checkingId,
      payeeName: 'Lexington Private Property Management',
      payeeCategory: 'Real Estate & Lease',
      accountRef: 'LPM-88201',
      amount: 3850.0,
      dueDate: nextMonth.toISOString().slice(0, 10),
      frequency: 'monthly',
      status: 'scheduled',
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', uid, 'items', makeDocId('notif')), {
      type: 'system',
      title: 'Private Banking Portfolio Ready',
      body: 'Your Heritage Capital Trust USD Checking & High-Yield Savings accounts are active.',
      read: false,
      link: '/dashboard/accounts',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return 'initialized';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function submitKycSignupApplication(
  uid: string,
  payload: Omit<PendingSignup, 'uid' | 'status' | 'submittedAt'>
): Promise<void> {
  const path = `pending_signups/${uid}`;
  try {
    await setDoc(doc(db, 'pending_signups', uid), {
      uid,
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone?.trim() || '',
      dob: payload.dob || '',
      nationalIdMasked: payload.nationalIdMasked || '',
      address: payload.address?.trim() || '',
      employment: payload.employment?.trim() || '',
      tier: payload.tier,
      accountType: payload.accountType,
      preferredLanguage: payload.preferredLanguage,
      kycDocs: (payload.kycDocs || []).slice(0, 6).map((d) => ({
        name: d.name.slice(0, 100),
        type: d.type.slice(0, 50),
        sizeLabel: d.sizeLabel.slice(0, 20),
      })),
      status: 'pending',
      submittedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function hasBackendSession(): boolean {
  return Boolean(useAuthStore.getState().sessionToken);
}

function hasFirebaseAuth(): boolean {
  return Boolean(auth.currentUser);
}

export async function submitPendingTransaction(params: {
  user: UserProfile;
  fromAccountId: string;
  recipientName: string;
  recipientAccount: string;
  amount: number;
  fee: number;
  note: string;
  category: string;
  type: 'credit' | 'debit' | 'transfer' | 'bill_payment';
  settings: PlatformSettings;
}): Promise<string> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    const res = await apiRequest<{ id: string }>('/api/portal/transactions', {
      method: 'POST',
      body: {
        fromAccountId: params.fromAccountId,
        recipientName: params.recipientName,
        recipientAccount: params.recipientAccount,
        amount: params.amount,
        fee: params.fee,
        note: params.note,
        category: params.category,
        type: params.type,
      },
    });
    await refreshBackendPortalSync();
    return res.id;
  }

  const txId = makeDocId('ptx');
  const path = `pending_transactions/${txId}`;
  const isFraudFlagged = params.amount >= params.settings.fraudAlertThresholdUsd;
  const fraudReason = isFraudFlagged
    ? `Amount ($${params.amount.toLocaleString('en-US')}) meets or exceeds automated threshold ($${params.settings.fraudAlertThresholdUsd.toLocaleString('en-US')}).`
    : '';

  try {
    await setDoc(doc(db, 'pending_transactions', txId), {
      userId: params.user.uid,
      userName: params.user.name,
      fromAccountId: params.fromAccountId,
      recipientName: params.recipientName.trim(),
      recipientAccount: params.recipientAccount.trim(),
      amount: Number(params.amount.toFixed(2)),
      fee: Number(params.fee.toFixed(2)),
      note: params.note.trim(),
      category: params.category,
      type: params.type,
      status: 'pending',
      fraudFlag: isFraudFlagged,
      ...(fraudReason ? { fraudReason } : {}),
      createdAt: serverTimestamp(),
    });
    return txId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitLoanApplication(params: {
  user: UserProfile;
  product: LoanProduct;
  amount: number;
  termMonths: number;
  interestRate: number;
  purpose: string;
  annualIncome: number;
  employmentStatus: string;
  docs: string[];
}): Promise<string> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    const res = await apiRequest<{ id: string }>('/api/portal/loans', {
      method: 'POST',
      body: {
        product: params.product,
        amount: params.amount,
        termMonths: params.termMonths,
        interestRate: params.interestRate,
        purpose: params.purpose,
        annualIncome: params.annualIncome,
        employmentStatus: params.employmentStatus,
        docs: params.docs,
      },
    });
    await refreshBackendPortalSync();
    return res.id;
  }

  const loanId = makeDocId('ploan');
  try {
    await setDoc(doc(db, 'pending_loans', loanId), {
      userId: params.user.uid,
      userName: params.user.name,
      product: params.product,
      amount: Number(params.amount.toFixed(2)),
      termMonths: params.termMonths,
      interestRate: params.interestRate,
      purpose: params.purpose.trim(),
      annualIncome: Number(params.annualIncome.toFixed(2)),
      employmentStatus: params.employmentStatus.trim(),
      docs: params.docs.slice(0, 6),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return loanId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pending_loans/${loanId}`);
  }
}

export async function issueVirtualCard(params: {
  user: UserProfile;
  accountId: string;
  cardType?: 'debit' | 'credit';
  tier: AccountTier;
  dailyLimit: number;
  monthlyLimit: number;
}): Promise<string> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    const res = await apiRequest<{ id: string }>('/api/portal/cards', {
      method: 'POST',
      body: {
        accountId: params.accountId,
        cardType: params.cardType || 'debit',
        tier: params.tier,
        dailyLimit: params.dailyLimit,
        monthlyLimit: params.monthlyLimit,
      },
    });
    await refreshBackendPortalSync();
    return res.id;
  }

  const cardId = makeDocId('card');
  const last4 = String(Math.floor(1000 + Math.random() * 9000));
  const expYear = String(new Date().getFullYear() + 4).slice(-2);
  const resolvedType = params.cardType || 'debit';
  try {
    await setDoc(doc(db, 'cards', cardId), {
      userId: params.user.uid,
      accountId: params.accountId,
      cardType: resolvedType,
      cardholderName: params.user.name.toUpperCase(),
      last4,
      maskedPan: `4532 •••• •••• ${last4}`,
      expiry: `12/${expYear}`,
      tier: params.tier,
      status: 'active',
      dailyLimit: params.dailyLimit,
      monthlyLimit: params.monthlyLimit,
      spentMonth: 0,
      createdAt: serverTimestamp(),
    });
    return cardId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cards/${cardId}`);
  }
}

export async function updateCardSettings(
  cardId: string,
  updates: { status?: 'active' | 'frozen'; dailyLimit?: number; monthlyLimit?: number }
): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest(`/api/portal/cards/${encodeURIComponent(cardId)}`, {
      method: 'PATCH',
      body: updates,
    });
    await refreshBackendPortalSync();
    return;
  }

  try {
    await updateDoc(doc(db, 'cards', cardId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cards/${cardId}`);
  }
}

export async function createScheduledPayment(params: {
  userId: string;
  fromAccountId: string;
  payeeName: string;
  payeeCategory: string;
  accountRef: string;
  amount: number;
  dueDate: string;
  frequency: 'once' | 'monthly' | 'quarterly';
}): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest('/api/portal/scheduled-payments', {
      method: 'POST',
      body: params,
    });
    await refreshBackendPortalSync();
    return;
  }

  const paymentId = makeDocId('sched');
  try {
    await setDoc(doc(db, 'scheduled_payments', paymentId), {
      userId: params.userId,
      fromAccountId: params.fromAccountId,
      payeeName: params.payeeName.trim(),
      payeeCategory: params.payeeCategory.trim(),
      accountRef: params.accountRef.trim(),
      amount: Number(params.amount.toFixed(2)),
      dueDate: params.dueDate,
      frequency: params.frequency,
      status: 'scheduled',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `scheduled_payments/${paymentId}`);
  }
}

export async function toggleScheduledPaymentStatus(
  paymentId: string,
  status: 'scheduled' | 'paused'
): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest(`/api/portal/scheduled-payments/${encodeURIComponent(paymentId)}`, {
      method: 'PATCH',
      body: { status },
    });
    await refreshBackendPortalSync();
    return;
  }

  try {
    await updateDoc(doc(db, 'scheduled_payments', paymentId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `scheduled_payments/${paymentId}`);
  }
}

export async function deleteScheduledPayment(paymentId: string): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest(`/api/portal/scheduled-payments/${encodeURIComponent(paymentId)}`, {
      method: 'DELETE',
    });
    await refreshBackendPortalSync();
    return;
  }

  try {
    await deleteDoc(doc(db, 'scheduled_payments', paymentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `scheduled_payments/${paymentId}`);
  }
}

export async function updateCustomerProfileSettings(
  uid: string,
  updates: {
    username?: string;
    name?: string;
    phone?: string;
    address?: string;
    employment?: string;
    preferredLanguage?: SupportedLanguage;
    preferences?: UserPreferences;
    totpEnabled?: boolean;
    avatarUrl?: string;
  }
): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest('/api/portal/profile', {
      method: 'PATCH',
      body: updates,
    });
    await refreshBackendPortalSync();
    return;
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function markNotificationRead(uid: string, itemId: string): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest(`/api/portal/notifications/${encodeURIComponent(itemId)}/read`, {
      method: 'PATCH',
    });
    await refreshBackendPortalSync();
    return;
  }

  try {
    await updateDoc(doc(db, 'notifications', uid, 'items', itemId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${uid}/items/${itemId}`);
  }
}

export async function markAllNotificationsRead(uid: string, unreadIds: string[]): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest('/api/portal/notifications/read-all', {
      method: 'POST',
    });
    await refreshBackendPortalSync();
    return;
  }

  if (unreadIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    unreadIds.slice(0, 40).forEach((id) => {
      batch.update(doc(db, 'notifications', uid, 'items', id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${uid}/items`);
  }
}

export async function openOrGetSupportChat(user: UserProfile, greetingText: string): Promise<string> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    const res = await apiRequest<{ chatId: string }>('/api/portal/chat/open', {
      method: 'POST',
      body: { greetingText },
    });
    await refreshBackendPortalSync();
    return res.chatId;
  }

  const chatId = `chat_${user.uid}`;
  const chatRef = doc(db, 'chats', chatId);
  try {
    const existing = await getDoc(chatRef);
    if (!existing.exists() || existing.data()?.status === 'closed') {
      await runTransaction(db, async (tx) => {
        tx.set(chatRef, {
          userId: user.uid,
          userName: user.name,
          userEmail: user.email,
          status: 'open',
          lastMessage: greetingText.slice(0, 480),
          unreadForUser: 1,
          unreadForAdmin: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const msgId = makeDocId('msg');
        tx.set(doc(db, 'chats', chatId, 'messages', msgId), {
          senderId: 'system',
          senderRole: 'system',
          senderName: 'Heritage Capital Trust Desk',
          text: greetingText,
          createdAt: serverTimestamp(),
        });
      });
    }
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
  }
}

export async function sendSupportMessage(params: {
  chatId: string;
  senderId: string;
  senderRole: 'customer' | 'admin' | 'support';
  senderName: string;
  text: string;
}): Promise<void> {
  if (params.senderRole === 'customer' && (hasBackendSession() || !hasFirebaseAuth())) {
    await apiRequest('/api/portal/chat/message', {
      method: 'POST',
      body: { text: params.text },
    });
    await refreshBackendPortalSync();
    return;
  }

  if ((params.senderRole === 'admin' || params.senderRole === 'support') && useAuthStore.getState().adminSessionToken) {
    await apiRequest(`/api/admin/chats/${encodeURIComponent(params.chatId)}/reply`, {
      method: 'POST',
      includeAdminToken: true,
      body: {
        text: params.text,
        senderRole: params.senderRole,
        senderName: params.senderName,
      },
    }).catch(() => {});
  }

  if (!hasFirebaseAuth()) return;

  const msgId = makeDocId('msg');
  const chatRef = doc(db, 'chats', params.chatId);
  try {
    const snap = await getDoc(chatRef);
    if (!snap.exists()) {
      return;
    }
    await runTransaction(db, async (tx) => {
      const chatSnap = await tx.get(chatRef);
      if (!chatSnap.exists()) {
        throw new Error('Support session does not exist.');
      }
      const chatData = chatSnap.data();
      tx.set(doc(db, 'chats', params.chatId, 'messages', msgId), {
        senderId: params.senderId,
        senderRole: params.senderRole,
        senderName: params.senderName,
        text: params.text.trim(),
        createdAt: serverTimestamp(),
      });
      tx.update(chatRef, {
        lastMessage: params.text.trim().slice(0, 480),
        unreadForUser: params.senderRole === 'customer' ? 0 : (chatData.unreadForUser || 0) + 1,
        unreadForAdmin: params.senderRole === 'customer' ? (chatData.unreadForAdmin || 0) + 1 : 0,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chats/${params.chatId}/messages/${msgId}`);
  }
}

export async function clearChatUnreadForCustomer(chatId: string): Promise<void> {
  if (hasBackendSession() || !hasFirebaseAuth()) {
    await apiRequest('/api/portal/chat/read', { method: 'POST' }).catch(() => {});
    return;
  }

  try {
    await updateDoc(doc(db, 'chats', chatId), {
      unreadForUser: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `chats/${chatId}`);
  }
}

export async function submitContactRequest(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  // Always persist on backend so public contact forms work even before sign-in
  await apiRequest('/api/contact', {
    method: 'POST',
    body: payload,
  });

  if (hasFirebaseAuth()) {
    const reqId = makeDocId('req');
    try {
      await setDoc(doc(db, 'contact_requests', reqId), {
        name: payload.name.trim(),
        email: payload.email.trim(),
        subject: payload.subject.trim(),
        message: payload.message.trim(),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Backend already recorded the inquiry safely
    }
  }
}

export async function createSelfNotification(
  uid: string,
  payload: { type: 'transaction' | 'loan' | 'kyc' | 'chat' | 'security' | 'system'; title: string; body: string; link?: string }
): Promise<void> {
  if (!hasFirebaseAuth()) return;
  try {
    await addDoc(collection(db, 'notifications', uid, 'items'), {
      ...payload,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking notification helper
  }
}

