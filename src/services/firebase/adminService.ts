import {
  Timestamp,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './config';
import { handleFirestoreError, OperationType } from './errors';
import { apiRequest } from '@/services/api/portalApi';
import { useAuthStore } from '@/store/useAuthStore';
import {
  JOAN_CANONICAL_EMAIL,
  JOAN_PLACEHOLDER_UID,
  KEANU_CANONICAL_EMAIL,
  KEANU_PLACEHOLDER_UID,
  buildJoanCreditCardDoc,
  buildJoanTransactions,
  buildJoanUserDoc,
  buildKeanuCreditCardDoc,
  buildKeanuTransactions,
  buildKeanuUserDoc,
} from './bankingService';
import {
  buildAmortizationSchedule,
  calculateMonthlyLoanPayment,
  generateAccountNumber,
  generateIban,
} from '@/utils/format';
import type {
  AccountTier,
  BankAccount,
  KycStatus,
  LinkedExternalBankRequest,
  LoanRecord,
  PendingLoan,
  PendingSignup,
  PendingTransaction,
  PlatformSettings,
  TransactionRecord,
  TransactionType,
  UserProfile,
  UserRole,
  UserStatus,
  VirtualCard,
} from '@/types/banking';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function notifyAdminSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hct-admin-sync'));
  }
}

function hasAdminBackendToken(): boolean {
  return Boolean(useAuthStore.getState().adminSessionToken);
}

function hasFirebaseAuth(): boolean {
  return Boolean(auth.currentUser);
}

interface AdminActor {
  uid: string;
  email: string;
}

export async function adminApproveSignup(signup: PendingSignup, actor: AdminActor): Promise<string> {
  let backendAcctNum: string | null = null;
  if (hasAdminBackendToken()) {
    try {
      const res = await apiRequest<{ accountNumber?: string }>(
        `/api/admin/kyc/${encodeURIComponent(signup.uid)}/approve`,
        { method: 'POST', includeAdminToken: true }
      );
      backendAcctNum = res.accountNumber || null;
    } catch (err) {
      // Allow proceeding if the pending signup exists only in Firestore
      if (!(err instanceof Error && err.message.includes('not found'))) {
        throw err;
      }
    }
  }

  const acctNum = backendAcctNum || generateAccountNumber();
  const acctId = `acct_chk_${signup.uid.slice(0, 6)}`;

  if (hasFirebaseAuth()) {
    try {
      const signupSnap = await getDoc(doc(db, 'pending_signups', signup.uid));
      if (signupSnap.exists()) {
        await runTransaction(db, async (tx) => {
          const signupRef = doc(db, 'pending_signups', signup.uid);
          const innerSnap = await tx.get(signupRef);
          if (!innerSnap.exists()) return;

          const userRef = doc(db, 'users', signup.uid);
          tx.set(userRef, {
            uid: signup.uid,
            name: signup.name,
            email: signup.email,
            phone: signup.phone || '',
            dob: signup.dob || '',
            address: signup.address || '',
            employment: signup.employment || '',
            tier: signup.tier,
            role: 'customer',
            kycStatus: 'approved',
            preferredLanguage: signup.preferredLanguage,
            accounts: [
              {
                accountId: acctId,
                type: signup.accountType,
                number: acctNum,
                routingNumber: '021000021',
                iban: generateIban(acctNum),
                balance: 0,
                apy: signup.accountType === 'Savings' ? 4.65 : 0.45,
              },
            ],
            preferences: {
              language: signup.preferredLanguage,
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

          const last4 = String(Math.floor(1000 + Math.random() * 9000));
          tx.set(doc(db, 'cards', makeId('card')), {
            userId: signup.uid,
            accountId: acctId,
            cardholderName: signup.name.toUpperCase(),
            last4,
            maskedPan: `4532 •••• •••• ${last4}`,
            expiry: '08/29',
            tier: signup.tier,
            status: 'active',
            dailyLimit: signup.tier === 'Private' ? 50000 : signup.tier === 'Premium' ? 15000 : 5000,
            monthlyLimit: signup.tier === 'Private' ? 250000 : signup.tier === 'Premium' ? 75000 : 25000,
            spentMonth: 0,
            createdAt: serverTimestamp(),
          });

          tx.delete(signupRef);

          tx.set(doc(db, 'notifications', signup.uid, 'items', makeId('notif')), {
            type: 'kyc',
            title: 'KYC Verification Approved',
            body: `Your Heritage Capital Trust ${signup.tier} ${signup.accountType} account (${acctNum}) is now active.`,
            read: false,
            link: '/dashboard',
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'approve_signup',
            target: signup.uid,
            summary: `Approved KYC onboarding for ${signup.name} (${signup.email}) — Account ${acctNum}`,
            beforeState: JSON.stringify({ kycStatus: 'pending', tier: signup.tier }),
            afterState: JSON.stringify({ kycStatus: 'approved', accountNumber: acctNum }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!backendAcctNum) {
        handleFirestoreError(error, OperationType.WRITE, `pending_signups/${signup.uid}`);
      }
    }
  }

  notifyAdminSync();
  return acctNum;
}

export async function adminRejectSignup(
  signup: PendingSignup,
  reason: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/kyc/${encodeURIComponent(signup.uid)}/reject`, {
      method: 'POST',
      includeAdminToken: true,
      body: { reason },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'pending_signups', signup.uid));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const signupRef = doc(db, 'pending_signups', signup.uid);
          tx.update(signupRef, {
            status: 'rejected',
            rejectionReason: reason.trim(),
            reviewedBy: actor.email,
            reviewedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'reject_signup',
            target: signup.uid,
            summary: `Rejected KYC application for ${signup.name}: ${reason.trim()}`,
            beforeState: JSON.stringify({ status: 'pending' }),
            afterState: JSON.stringify({ status: 'rejected', reason: reason.trim() }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `pending_signups/${signup.uid}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminApproveTransaction(
  pendingTx: PendingTransaction,
  adminNote: string,
  actor: AdminActor
): Promise<void> {
  let handledByBackend = false;
  if (hasAdminBackendToken()) {
    try {
      await apiRequest(`/api/admin/pending-transactions/${encodeURIComponent(pendingTx.id)}/approve`, {
        method: 'POST',
        includeAdminToken: true,
        body: { adminNote },
      });
      handledByBackend = true;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('INSUFFICIENT_FUNDS')) {
        throw err;
      }
      if (!(err instanceof Error && err.message.includes('not found'))) {
        throw err;
      }
    }
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'pending_transactions', pendingTx.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const ptxRef = doc(db, 'pending_transactions', pendingTx.id);
          const userRef = doc(db, 'users', pendingTx.userId);
          const ptxSnap = await tx.get(ptxRef);
          const userSnap = await tx.get(userRef);

          if (!ptxSnap.exists() || !userSnap.exists()) return;

          const userData = userSnap.data() as UserProfile;
          const accounts = [...(userData.accounts || [])];
          const acctIdx = accounts.findIndex((a) => a.accountId === pendingTx.fromAccountId);
          if (acctIdx === -1) throw new Error('Source account not found on customer profile.');

          const isCredit = pendingTx.type === 'credit';
          const totalDebit = Number((pendingTx.amount + pendingTx.fee).toFixed(2));
          const currentBalance = Number(accounts[acctIdx].balance || 0);

          if (!isCredit && currentBalance < totalDebit) {
            throw new Error('INSUFFICIENT_FUNDS: Customer balance is below the required transfer + fee total.');
          }

          const newBalance = isCredit
            ? Number((currentBalance + pendingTx.amount).toFixed(2))
            : Number((currentBalance - totalDebit).toFixed(2));

          accounts[acctIdx] = { ...accounts[acctIdx], balance: newBalance };

          tx.update(userRef, {
            accounts,
            updatedAt: serverTimestamp(),
          });

          const receiptNumber = `HCT-${Math.floor(100000 + Math.random() * 900000)}`;
          tx.set(doc(db, 'transactions', pendingTx.id), {
            userId: pendingTx.userId,
            userName: pendingTx.userName || userData.name,
            fromAccountId: pendingTx.fromAccountId,
            recipientName: pendingTx.recipientName,
            recipientAccount: pendingTx.recipientAccount,
            amount: pendingTx.amount,
            fee: pendingTx.fee,
            note: pendingTx.note || '',
            category: pendingTx.category || 'Transfer',
            type: pendingTx.type,
            status: 'completed',
            adminNote: adminNote.trim() || 'Authorized by Executive Treasury',
            approvedBy: actor.email,
            fraudFlag: pendingTx.fraudFlag,
            receiptNumber,
            createdAt: pendingTx.createdAt || serverTimestamp(),
            approvedAt: serverTimestamp(),
          });

          tx.delete(ptxRef);

          tx.set(doc(db, 'notifications', pendingTx.userId, 'items', makeId('notif')), {
            type: 'transaction',
            title: isCredit ? 'USD Deposit Credited' : 'USD Transfer Completed',
            body: `${isCredit ? 'Deposit' : 'Transfer'} of $${pendingTx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${pendingTx.recipientName}) has been completed.`,
            read: false,
            link: '/dashboard/transactions',
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'approve_transaction',
            target: pendingTx.id,
            summary: `Approved ${pendingTx.type} of $${pendingTx.amount.toFixed(2)} for ${userData.name}`,
            beforeState: JSON.stringify({ balance: currentBalance, status: 'pending' }),
            afterState: JSON.stringify({ balance: newBalance, status: 'completed', receiptNumber }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('INSUFFICIENT_FUNDS')) {
        throw error;
      }
      if (!handledByBackend) {
        handleFirestoreError(error, OperationType.WRITE, `pending_transactions/${pendingTx.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminDeclineTransaction(
  pendingTx: PendingTransaction,
  adminNote: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/pending-transactions/${encodeURIComponent(pendingTx.id)}/decline`, {
      method: 'POST',
      includeAdminToken: true,
      body: { adminNote },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'pending_transactions', pendingTx.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const ptxRef = doc(db, 'pending_transactions', pendingTx.id);
          const ptxSnap = await tx.get(ptxRef);
          if (!ptxSnap.exists()) return;

          tx.set(doc(db, 'transactions', pendingTx.id), {
            userId: pendingTx.userId,
            userName: pendingTx.userName || '',
            fromAccountId: pendingTx.fromAccountId,
            recipientName: pendingTx.recipientName,
            recipientAccount: pendingTx.recipientAccount,
            amount: pendingTx.amount,
            fee: pendingTx.fee,
            note: pendingTx.note || '',
            category: pendingTx.category || 'Transfer',
            type: pendingTx.type,
            status: 'declined',
            adminNote: adminNote.trim(),
            approvedBy: actor.email,
            fraudFlag: pendingTx.fraudFlag,
            createdAt: pendingTx.createdAt || serverTimestamp(),
            approvedAt: serverTimestamp(),
          });

          tx.delete(ptxRef);

          tx.set(doc(db, 'notifications', pendingTx.userId, 'items', makeId('notif')), {
            type: 'transaction',
            title: 'Transaction Declined',
            body: `Your $${pendingTx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} transaction to ${pendingTx.recipientName} was declined: ${adminNote.trim()}`,
            read: false,
            link: '/dashboard/transactions',
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'decline_transaction',
            target: pendingTx.id,
            summary: `Declined ${pendingTx.type} ($${pendingTx.amount.toFixed(2)}): ${adminNote.trim()}`,
            beforeState: JSON.stringify({ status: 'pending' }),
            afterState: JSON.stringify({ status: 'declined', adminNote: adminNote.trim() }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.WRITE, `pending_transactions/${pendingTx.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminApproveLoan(
  pendingLoan: PendingLoan,
  interestRate: number,
  adminNote: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/pending-loans/${encodeURIComponent(pendingLoan.id)}/approve`, {
      method: 'POST',
      includeAdminToken: true,
      body: { interestRate, adminNote },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'pending_loans', pendingLoan.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const pLoanRef = doc(db, 'pending_loans', pendingLoan.id);
          const userRef = doc(db, 'users', pendingLoan.userId);
          const pLoanSnap = await tx.get(pLoanRef);
          const userSnap = await tx.get(userRef);

          if (!pLoanSnap.exists() || !userSnap.exists()) return;

          const userData = userSnap.data() as UserProfile;
          const accounts = [...(userData.accounts || [])];
          if (!accounts.length) throw new Error('Borrower has no active USD deposit account.');

          const previousBalance = Number(accounts[0].balance || 0);
          const newBalance = Number((previousBalance + pendingLoan.amount).toFixed(2));
          accounts[0] = { ...accounts[0], balance: newBalance };

          const monthlyPayment = calculateMonthlyLoanPayment(pendingLoan.amount, interestRate, pendingLoan.termMonths);
          const repaymentSchedule = buildAmortizationSchedule(pendingLoan.amount, interestRate, pendingLoan.termMonths);

          tx.update(userRef, {
            accounts,
            updatedAt: serverTimestamp(),
          });

          tx.update(pLoanRef, {
            status: 'approved',
            adminNote: adminNote.trim() || 'Underwriting approved and disbursed',
            reviewedBy: actor.email,
            reviewedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'loans', pendingLoan.id), {
            userId: pendingLoan.userId,
            userName: userData.name,
            product: pendingLoan.product,
            amount: pendingLoan.amount,
            remainingBalance: pendingLoan.amount,
            termMonths: pendingLoan.termMonths,
            interestRate,
            monthlyPayment,
            purpose: pendingLoan.purpose,
            status: 'active',
            repaymentSchedule,
            disbursedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'transactions', makeId('tx_loan')), {
            userId: pendingLoan.userId,
            userName: userData.name,
            fromAccountId: accounts[0].accountId,
            recipientName: `Heritage Capital Credit — ${pendingLoan.product}`,
            recipientAccount: pendingLoan.id,
            amount: pendingLoan.amount,
            fee: 0,
            note: `Disbursement at ${interestRate}% APR (${pendingLoan.termMonths} mos)`,
            category: 'Loan Disbursement',
            type: 'loan_disbursement',
            status: 'completed',
            approvedBy: actor.email,
            receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
            createdAt: serverTimestamp(),
            approvedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'notifications', pendingLoan.userId, 'items', makeId('notif')), {
            type: 'loan',
            title: 'Loan Approved & Disbursed',
            body: `Your ${pendingLoan.product} of $${pendingLoan.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been approved and credited.`,
            read: false,
            link: '/dashboard/loans',
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'approve_loan',
            target: pendingLoan.id,
            summary: `Approved ${pendingLoan.product} ($${pendingLoan.amount.toFixed(2)}) for ${userData.name}`,
            beforeState: JSON.stringify({ balance: previousBalance }),
            afterState: JSON.stringify({ balance: newBalance, interestRate, monthlyPayment }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.WRITE, `pending_loans/${pendingLoan.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminDeclineLoan(
  pendingLoan: PendingLoan,
  adminNote: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/pending-loans/${encodeURIComponent(pendingLoan.id)}/decline`, {
      method: 'POST',
      includeAdminToken: true,
      body: { adminNote },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'pending_loans', pendingLoan.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          tx.update(doc(db, 'pending_loans', pendingLoan.id), {
            status: 'declined',
            adminNote: adminNote.trim(),
            reviewedBy: actor.email,
            reviewedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'notifications', pendingLoan.userId, 'items', makeId('notif')), {
            type: 'loan',
            title: 'Loan Application Update',
            body: `Your ${pendingLoan.product} request was declined: ${adminNote.trim()}`,
            read: false,
            link: '/dashboard/loans',
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'decline_loan',
            target: pendingLoan.id,
            summary: `Declined ${pendingLoan.product} for ${pendingLoan.userName || pendingLoan.userId}: ${adminNote.trim()}`,
            beforeState: JSON.stringify({ status: 'pending' }),
            afterState: JSON.stringify({ status: 'declined' }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `pending_loans/${pendingLoan.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminEditUser(params: {
  targetUser: UserProfile;
  username?: string;
  name: string;
  email: string;
  newPassword?: string;
  phone?: string;
  address?: string;
  employment?: string;
  tier?: AccountTier;
  status: UserStatus;
  role: UserRole;
  kycStatus?: KycStatus;
  accountBalances?: Record<string, number>;
  accountIdToAdjust?: string;
  newAccountBalance?: number;
  newAccountToAdd?: { type: 'Checking' | 'Savings' | 'Treasury'; initialBalance: number };
  adjustmentNote?: string;
  actor: AdminActor;
}): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/users/${encodeURIComponent(params.targetUser.uid)}`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: {
        username: params.username,
        name: params.name,
        email: params.email,
        ...(params.newPassword && params.newPassword.trim() ? { newPassword: params.newPassword.trim() } : {}),
        phone: params.phone,
        address: params.address,
        employment: params.employment,
        tier: params.tier,
        status: params.status,
        role: params.role,
        ...(params.kycStatus ? { kycStatus: params.kycStatus } : {}),
        accountBalances: params.accountBalances,
        newAccountToAdd: params.newAccountToAdd,
        adjustmentNote: params.adjustmentNote,
      },
    });
  }

  if (hasFirebaseAuth()) {
    try {
      const existingSnap = await getDoc(doc(db, 'users', params.targetUser.uid));
      if (existingSnap.exists()) {
        const userCardsSnap = await getDocs(
          query(collection(db, 'cards'), where('userId', '==', params.targetUser.uid), limit(20))
        );

        await runTransaction(db, async (tx) => {
          const userRef = doc(db, 'users', params.targetUser.uid);
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists()) return;

          const current = userSnap.data() as UserProfile;
          const accounts: BankAccount[] = [...(current.accounts || [])];
          let balanceDeltaTotal = 0;

          const adjustments: Array<{ accountId: string; newBalance: number }> = [];
          if (params.accountBalances) {
            Object.entries(params.accountBalances).forEach(([accountId, val]) => {
              if (typeof val === 'number' && !Number.isNaN(val)) {
                adjustments.push({ accountId, newBalance: val });
              }
            });
          } else if (params.accountIdToAdjust && typeof params.newAccountBalance === 'number') {
            adjustments.push({ accountId: params.accountIdToAdjust, newBalance: params.newAccountBalance });
          }

          for (const adj of adjustments) {
            const idx = accounts.findIndex((a) => a.accountId === adj.accountId);
            if (idx >= 0) {
              const prevBal = Number(accounts[idx].balance || 0);
              const nextBal = Number(adj.newBalance.toFixed(2));
              const delta = Number((nextBal - prevBal).toFixed(2));
              balanceDeltaTotal += delta;
              accounts[idx] = { ...accounts[idx], balance: nextBal };

              if (delta !== 0) {
                tx.set(doc(db, 'transactions', makeId('tx_adj')), {
                  userId: current.uid,
                  userName: params.name.trim(),
                  fromAccountId: accounts[idx].accountId,
                  recipientName: `Executive ${accounts[idx].type} Adjustment`,
                  recipientAccount: accounts[idx].number,
                  amount: Math.abs(delta),
                  fee: 0,
                  note: (params.adjustmentNote?.trim() || `Executive ${delta > 0 ? 'credit' : 'debit'} adjustment`).slice(0, 280),
                  category: 'Executive Adjustment',
                  type: 'admin_adjustment',
                  status: 'completed',
                  adminNote: (params.adjustmentNote?.trim() || 'Authorized adjustment').slice(0, 280),
                  approvedBy: params.actor.email,
                  receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
                  createdAt: serverTimestamp(),
                  approvedAt: serverTimestamp(),
                });
              }
            }
          }

          if (params.newAccountToAdd && accounts.length < 10) {
            const acctNum = generateAccountNumber();
            const acctPrefix =
              params.newAccountToAdd.type === 'Savings'
                ? 'sav'
                : params.newAccountToAdd.type === 'Treasury'
                ? 'trs'
                : 'chk';
            const newAcctId = `acct_${acctPrefix}_${Date.now().toString(36).slice(-4)}`;
            const initBal = Math.max(0, Number((params.newAccountToAdd.initialBalance || 0).toFixed(2)));
            accounts.push({
              accountId: newAcctId,
              type: params.newAccountToAdd.type,
              number: acctNum,
              routingNumber: '021000021',
              iban: generateIban(acctNum),
              balance: initBal,
              apy: params.newAccountToAdd.type === 'Savings' ? 4.65 : params.newAccountToAdd.type === 'Treasury' ? 5.15 : 0.45,
            });
          }

          const trimmedName = params.name.trim().slice(0, 120);
          const cleanUsername = params.username?.trim().toLowerCase();
          const updatePayload: Record<string, unknown> = {
            name: trimmedName,
            email: params.email.trim().slice(0, 180),
            phone: (params.phone ?? current.phone ?? '').trim().slice(0, 40),
            address: (params.address ?? current.address ?? '').trim().slice(0, 300),
            employment: (params.employment ?? current.employment ?? '').trim().slice(0, 160),
            tier: params.tier || current.tier || 'Private',
            status: params.status,
            role: params.role,
            kycStatus: params.kycStatus || current.kycStatus || 'approved',
            accounts,
            updatedAt: serverTimestamp(),
          };
          if (cleanUsername && cleanUsername.length >= 2) {
            updatePayload.username = cleanUsername.slice(0, 60);
          }

          tx.update(userRef, updatePayload);

          if (trimmedName !== current.name) {
            const nextCardName = trimmedName.toUpperCase().slice(0, 120);
            userCardsSnap.docs.forEach((cDoc) => {
              tx.update(cDoc.ref, { cardholderName: nextCardName });
            });
          }

          if (params.role === 'admin') {
            tx.set(doc(db, 'admins', current.uid), {
              uid: current.uid,
              email: params.email.trim(),
              name: trimmedName,
              createdAt: serverTimestamp(),
            });
          } else if (params.role === 'support') {
            tx.set(doc(db, 'support_agents', current.uid), {
              uid: current.uid,
              email: params.email.trim(),
              name: trimmedName,
              createdAt: serverTimestamp(),
            });
          }

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: params.actor.uid,
            adminEmail: params.actor.email,
            action: 'edit_user',
            target: current.uid,
            summary: `Updated ${trimmedName} (status: ${params.status}, role: ${params.role}${balanceDeltaTotal !== 0 ? `, delta: $${balanceDeltaTotal.toFixed(2)}` : ''})`.slice(0, 390),
            beforeState: JSON.stringify({ status: current.status, role: current.role }),
            afterState: JSON.stringify({ status: params.status, role: params.role, balanceDeltaTotal }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUser.uid}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminUpdateUserLinkedExternalBanks(params: {
  targetUser: UserProfile;
  linkedExternalBanks: LinkedExternalBankRequest[];
  auditSummary: string;
  verifiedNotice?: string;
  actor: AdminActor;
}): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/users/${encodeURIComponent(params.targetUser.uid)}`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: {
        name: params.targetUser.name,
        email: params.targetUser.email,
        status: params.targetUser.status,
        role: params.targetUser.role,
        linkedExternalBanks: params.linkedExternalBanks,
        ...(params.verifiedNotice ? { verifiedExternalBankNotice: params.verifiedNotice } : {}),
      },
    });
  }

  if (hasFirebaseAuth()) {
    try {
      const existingSnap = await getDoc(doc(db, 'users', params.targetUser.uid));
      if (existingSnap.exists()) {
        await runTransaction(db, async (tx) => {
          const userRef = doc(db, 'users', params.targetUser.uid);
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists()) return;
          const current = userSnap.data() as UserProfile;

          const nextPreferences = {
            language: current.preferredLanguage || 'en',
            balanceMasked: current.preferences?.balanceMasked ?? false,
            voiceEnabled: current.preferences?.voiceEnabled ?? true,
            emailAlerts: current.preferences?.emailAlerts ?? true,
            pushAlerts: current.preferences?.pushAlerts ?? true,
            ...current.preferences,
            linkedExternalBanks: params.linkedExternalBanks.slice(0, 10),
          };

          tx.update(userRef, {
            preferences: nextPreferences,
            updatedAt: serverTimestamp(),
          });

          if (params.verifiedNotice) {
            tx.set(doc(db, 'notifications', current.uid, 'items', makeId('notif')), {
              type: 'system',
              title: 'External Bank Verified & Transactions Enabled',
              body: params.verifiedNotice.slice(0, 480),
              read: false,
              link: '/dashboard/accounts',
              createdAt: serverTimestamp(),
            });
          }

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: params.actor.uid,
            adminEmail: params.actor.email,
            action: 'manage_external_banks',
            target: current.uid,
            summary: params.auditSummary.slice(0, 390),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUser.uid}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminCreateUser(
  params: {
    username?: string;
    name: string;
    email: string;
    password?: string;
    phone?: string;
    address?: string;
    employment?: string;
    tier: AccountTier;
    role: UserRole;
    status: UserStatus;
    checkingBalance: number;
    savingsBalance: number;
    issueCreditCard?: boolean;
    cardType?: 'debit' | 'credit';
    cardLimit?: number;
  },
  actor: AdminActor
): Promise<string> {
  const uid = makeId('client');
  if (hasAdminBackendToken()) {
    await apiRequest('/api/admin/users', {
      method: 'POST',
      includeAdminToken: true,
      body: { ...params, uid },
    });
  }

  if (hasFirebaseAuth()) {
    const checkingNum = generateAccountNumber();
    const savingsNum = generateAccountNumber();
    const checkingId = `acct_chk_${uid.slice(-6)}`;
    const savingsId = `acct_sav_${uid.slice(-6)}`;
    const cleanUsername = params.username?.trim().toLowerCase();

    try {
      const batch = writeBatch(db);
      const userPayload: Record<string, unknown> = {
        uid,
        name: params.name.trim().slice(0, 120),
        email: params.email.trim().slice(0, 180),
        phone: (params.phone || '+1 (212) 555-0100').trim().slice(0, 40),
        address: (params.address || 'New York, NY').trim().slice(0, 300),
        employment: (params.employment || 'Private Client').trim().slice(0, 160),
        tier: params.tier,
        role: params.role,
        kycStatus: 'approved',
        preferredLanguage: 'en',
        accounts: [
          {
            accountId: checkingId,
            type: 'Checking',
            number: checkingNum,
            routingNumber: '021000021',
            iban: generateIban(checkingNum),
            balance: Number((params.checkingBalance || 0).toFixed(2)),
            apy: 0.45,
          },
          {
            accountId: savingsId,
            type: 'Savings',
            number: savingsNum,
            routingNumber: '021000021',
            iban: generateIban(savingsNum),
            balance: Number((params.savingsBalance || 0).toFixed(2)),
            apy: 4.65,
          },
        ],
        preferences: {
          language: 'en',
          balanceMasked: false,
          voiceEnabled: true,
          emailAlerts: true,
          pushAlerts: true,
        },
        totpEnabled: false,
        status: params.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanUsername && cleanUsername.length >= 2) {
        userPayload.username = cleanUsername.slice(0, 60);
      }

      batch.set(doc(db, 'users', uid), userPayload);

      if (params.issueCreditCard !== false) {
        const last4 = String(Math.floor(1000 + Math.random() * 9000));
        const monthlyLimit = Math.min(5000000, Math.max(500, Number(params.cardLimit) || 50000));
        batch.set(doc(db, 'cards', makeId('card')), {
          userId: uid,
          accountId: checkingId,
          cardType: params.cardType || 'credit',
          cardholderName: params.name.trim().toUpperCase().slice(0, 120),
          last4,
          maskedPan: `4532 •••• •••• ${last4}`,
          expiry: '08/30',
          tier: params.tier,
          status: 'active',
          dailyLimit: Math.min(1000000, Math.max(100, Math.round(monthlyLimit / 4))),
          monthlyLimit,
          spentMonth: 0,
          createdAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'audit_logs', makeId('audit')), {
        adminId: actor.uid,
        adminEmail: actor.email,
        action: 'create_user',
        target: uid,
        summary: `Created client ${params.name.trim()} (${params.email.trim()}) with Checking $${params.checkingBalance.toFixed(2)} & Savings $${params.savingsBalance.toFixed(2)}`.slice(0, 390),
        beforeState: '{}',
        afterState: JSON.stringify({ uid, email: params.email.trim(), tier: params.tier }),
        timestamp: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
      }
    }
  }

  notifyAdminSync();
  return uid;
}

export async function adminSoftCloseUser(
  targetUser: UserProfile,
  reason: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/users/${encodeURIComponent(targetUser.uid)}/close`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: { reason },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'users', targetUser.uid));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          tx.update(doc(db, 'users', targetUser.uid), {
            status: 'closed',
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'close_user_account',
            target: targetUser.uid,
            summary: `Closed customer account for ${targetUser.name}: ${reason.trim()}`.slice(0, 390),
            beforeState: JSON.stringify({ status: targetUser.status }),
            afterState: JSON.stringify({ status: 'closed', reason: reason.trim() }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminDeleteUser(
  targetUser: UserProfile,
  reason: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/users/${encodeURIComponent(targetUser.uid)}`, {
      method: 'DELETE',
      includeAdminToken: true,
      body: { reason },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const userSnap = await getDoc(doc(db, 'users', targetUser.uid));
      if (userSnap.exists()) {
        const cardsSnap = await getDocs(query(collection(db, 'cards'), where('userId', '==', targetUser.uid), limit(50)));
        const txSnap = await getDocs(query(collection(db, 'transactions'), where('userId', '==', targetUser.uid), limit(200)));

        const batch = writeBatch(db);
        cardsSnap.docs.forEach((d) => batch.delete(d.ref));
        txSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, 'users', targetUser.uid));
        batch.set(doc(db, 'audit_logs', makeId('audit')), {
          adminId: actor.uid,
          adminEmail: actor.email,
          action: 'delete_user',
          target: targetUser.email.slice(0, 175),
          summary: `Deleted client ${targetUser.name} (${targetUser.email}): ${(reason.trim() || 'Admin removal')}`.slice(0, 390),
          beforeState: JSON.stringify({ uid: targetUser.uid, email: targetUser.email }),
          afterState: JSON.stringify({ deleted: true }),
          timestamp: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.DELETE, `users/${targetUser.uid}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminCreateCard(
  params: {
    userId: string;
    accountId: string;
    cardType: 'debit' | 'credit';
    cardholderName: string;
    tier: AccountTier;
    dailyLimit: number;
    monthlyLimit: number;
    last4?: string;
  },
  actor: AdminActor
): Promise<string> {
  const cardId = makeId('card');
  const last4 = (params.last4 && /^[0-9]{4}$/.test(params.last4))
    ? params.last4
    : String(Math.floor(1000 + Math.random() * 9000));

  if (hasAdminBackendToken()) {
    await apiRequest('/api/admin/cards', {
      method: 'POST',
      includeAdminToken: true,
      body: { ...params, id: cardId, last4 },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'cards', cardId), {
        userId: params.userId,
        accountId: params.accountId,
        cardType: params.cardType,
        cardholderName: params.cardholderName.trim().toUpperCase().slice(0, 120),
        last4,
        maskedPan: `4532 •••• •••• ${last4}`,
        expiry: '08/30',
        tier: params.tier,
        status: 'active',
        dailyLimit: Math.min(1000000, Math.max(100, Number(params.dailyLimit))),
        monthlyLimit: Math.min(5000000, Math.max(500, Number(params.monthlyLimit))),
        spentMonth: 0,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'audit_logs', makeId('audit')), {
        adminId: actor.uid,
        adminEmail: actor.email,
        action: 'create_card',
        target: cardId,
        summary: `Issued ${params.cardType} card (*${last4}) for ${params.cardholderName} with $${params.monthlyLimit.toLocaleString('en-US')} monthly limit`.slice(0, 390),
        beforeState: '{}',
        afterState: JSON.stringify({ cardType: params.cardType, monthlyLimit: params.monthlyLimit }),
        timestamp: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.CREATE, `cards/${cardId}`);
      }
    }
  }

  notifyAdminSync();
  return cardId;
}

export async function adminUpdateCard(
  card: VirtualCard,
  updates: {
    cardType?: 'debit' | 'credit';
    cardholderName?: string;
    expiry?: string;
    tier?: AccountTier;
    status?: 'active' | 'frozen';
    dailyLimit?: number;
    monthlyLimit?: number;
  },
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/cards/${encodeURIComponent(card.id)}`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: updates,
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'cards', card.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const cardRef = doc(db, 'cards', card.id);
          tx.update(cardRef, {
            cardType: updates.cardType ?? card.cardType ?? 'debit',
            cardholderName: (updates.cardholderName ?? card.cardholderName).trim().toUpperCase().slice(0, 120),
            expiry: (updates.expiry ?? card.expiry).trim().slice(0, 10),
            tier: updates.tier ?? card.tier,
            status: updates.status ?? card.status,
            dailyLimit: Math.min(1000000, Math.max(100, Number(updates.dailyLimit ?? card.dailyLimit))),
            monthlyLimit: Math.min(5000000, Math.max(500, Number(updates.monthlyLimit ?? card.monthlyLimit))),
          });
          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'update_card',
            target: card.id,
            summary: `Updated card *${card.last4} (${updates.cardType ?? card.cardType ?? 'debit'}, limit $${(updates.monthlyLimit ?? card.monthlyLimit).toLocaleString('en-US')}, status ${updates.status ?? card.status})`.slice(0, 390),
            beforeState: JSON.stringify({ status: card.status, monthlyLimit: card.monthlyLimit }),
            afterState: JSON.stringify(updates),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `cards/${card.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminDeleteCard(card: VirtualCard, actor: AdminActor): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/cards/${encodeURIComponent(card.id)}`, {
      method: 'DELETE',
      includeAdminToken: true,
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'cards', card.id));
      if (snap.exists()) {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'cards', card.id));
        batch.set(doc(db, 'audit_logs', makeId('audit')), {
          adminId: actor.uid,
          adminEmail: actor.email,
          action: 'delete_card',
          target: card.id,
          summary: `Deleted card *${card.last4} belonging to ${card.cardholderName}`.slice(0, 390),
          beforeState: JSON.stringify({ last4: card.last4, cardType: card.cardType || 'debit' }),
          afterState: JSON.stringify({ deleted: true }),
          timestamp: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.DELETE, `cards/${card.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminCreateTransaction(
  params: {
    userId: string;
    userName: string;
    fromAccountId: string;
    recipientName: string;
    recipientAccount?: string;
    amount: number;
    fee?: number;
    type: TransactionType;
    status: 'completed' | 'declined' | 'failed';
    note?: string;
    category?: string;
    adminNote?: string;
    dateIso?: string;
    adjustBalance?: boolean;
  },
  actor: AdminActor
): Promise<string> {
  const txId = makeId('tx_adm');
  if (hasAdminBackendToken()) {
    await apiRequest('/api/admin/transactions', {
      method: 'POST',
      includeAdminToken: true,
      body: { ...params, id: txId },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const userCheck = await getDoc(doc(db, 'users', params.userId));
      if (userCheck.exists()) {
        await runTransaction(db, async (tx) => {
          const userRef = doc(db, 'users', params.userId);
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists()) return;

          const userData = userSnap.data() as UserProfile;
          const accounts = [...(userData.accounts || [])];
          const acctIdx = accounts.findIndex((a) => a.accountId === params.fromAccountId);

          if (params.adjustBalance && params.status === 'completed' && acctIdx >= 0) {
            const isCredit = params.type === 'credit' || params.type === 'refund' || params.type === 'loan_disbursement';
            const prev = Number(accounts[acctIdx].balance || 0);
            const next = isCredit
              ? Number((prev + params.amount).toFixed(2))
              : Number((prev - params.amount - (params.fee || 0)).toFixed(2));
            accounts[acctIdx] = { ...accounts[acctIdx], balance: next };
            tx.update(userRef, { accounts, updatedAt: serverTimestamp() });
          }

          const createdAt = params.dateIso ? Timestamp.fromDate(new Date(params.dateIso)) : serverTimestamp();
          tx.set(doc(db, 'transactions', txId), {
            userId: params.userId,
            userName: params.userName || userData.name,
            fromAccountId: params.fromAccountId,
            recipientName: params.recipientName.trim().slice(0, 140),
            recipientAccount: (params.recipientAccount || '').trim().slice(0, 64),
            amount: Number(params.amount.toFixed(2)),
            fee: Number((params.fee || 0).toFixed(2)),
            note: (params.note || '').trim().slice(0, 300),
            category: (params.category || 'Executive Entry').slice(0, 60),
            type: params.type,
            status: params.status,
            adminNote: (params.adminNote || 'Recorded by Executive Control Plane').slice(0, 280),
            approvedBy: actor.email,
            receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
            createdAt,
            approvedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'create_transaction',
            target: txId,
            summary: `Created ${params.status} ${params.type} ($${params.amount.toFixed(2)}) for ${userData.name}: ${params.recipientName}`.slice(0, 390),
            beforeState: '{}',
            afterState: JSON.stringify({ amount: params.amount, status: params.status, type: params.type }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.CREATE, `transactions/${txId}`);
      }
    }
  }

  notifyAdminSync();
  return txId;
}

export async function adminUpdateTransaction(
  existingTx: TransactionRecord,
  updates: {
    recipientName: string;
    recipientAccount?: string;
    category?: string;
    amount: number;
    fee?: number;
    type: TransactionType;
    status: 'completed' | 'declined' | 'failed';
    note?: string;
    adminNote?: string;
    reconcileBalance?: boolean;
  },
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/transactions/${encodeURIComponent(existingTx.id)}`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: updates,
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'transactions', existingTx.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const txRef = doc(db, 'transactions', existingTx.id);
          const nextAmount = Math.max(0, Number(updates.amount.toFixed(2)));
          const nextFee = Math.max(0, Number((updates.fee ?? existingTx.fee ?? 0).toFixed(2)));

          if (updates.reconcileBalance) {
            const userRef = doc(db, 'users', existingTx.userId);
            const userSnap = await tx.get(userRef);
            if (userSnap.exists()) {
              const userData = userSnap.data() as UserProfile;
              const accounts = [...(userData.accounts || [])];
              const acctIdx = accounts.findIndex((a) => a.accountId === existingTx.fromAccountId);
              if (acctIdx >= 0) {
                const getSignedImpact = (t: TransactionType, s: string, amt: number, f: number) => {
                  if (s !== 'completed') return 0;
                  const isCredit = t === 'credit' || t === 'loan_disbursement' || t === 'refund' || t === 'admin_adjustment';
                  return isCredit ? amt : -(amt + f);
                };
                const prevImpact = getSignedImpact(existingTx.type, existingTx.status, existingTx.amount, existingTx.fee || 0);
                const nextImpact = getSignedImpact(updates.type, updates.status, nextAmount, nextFee);
                const netDelta = Number((nextImpact - prevImpact).toFixed(2));
                if (netDelta !== 0) {
                  const curBal = Number(accounts[acctIdx].balance || 0);
                  accounts[acctIdx] = { ...accounts[acctIdx], balance: Number((curBal + netDelta).toFixed(2)) };
                  tx.update(userRef, { accounts, updatedAt: serverTimestamp() });
                }
              }
            }
          }

          tx.update(txRef, {
            recipientName: updates.recipientName.trim().slice(0, 140),
            recipientAccount: (updates.recipientAccount ?? existingTx.recipientAccount ?? '').trim().slice(0, 64),
            category: (updates.category ?? existingTx.category ?? 'Transfer').trim().slice(0, 60),
            amount: nextAmount,
            fee: nextFee,
            type: updates.type,
            status: updates.status,
            note: (updates.note || '').trim().slice(0, 300),
            adminNote: (updates.adminNote || existingTx.adminNote || '').trim().slice(0, 280),
            approvedBy: actor.email,
            approvedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'update_transaction',
            target: existingTx.id,
            summary: `Updated transaction ${existingTx.id}: ${updates.status} ${updates.type} $${nextAmount.toFixed(2)}`.slice(0, 390),
            beforeState: JSON.stringify({ status: existingTx.status, amount: existingTx.amount }),
            afterState: JSON.stringify({ status: updates.status, amount: nextAmount }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `transactions/${existingTx.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminDeleteTransaction(txRecord: TransactionRecord, actor: AdminActor): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/transactions/${encodeURIComponent(txRecord.id)}`, {
      method: 'DELETE',
      includeAdminToken: true,
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'transactions', txRecord.id));
      if (snap.exists()) {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'transactions', txRecord.id));
        batch.set(doc(db, 'audit_logs', makeId('audit')), {
          adminId: actor.uid,
          adminEmail: actor.email,
          action: 'delete_transaction',
          target: txRecord.id,
          summary: `Deleted ledger entry ${txRecord.id} (${txRecord.recipientName}, $${txRecord.amount.toFixed(2)})`.slice(0, 390),
          beforeState: JSON.stringify({ amount: txRecord.amount, status: txRecord.status }),
          afterState: JSON.stringify({ deleted: true }),
          timestamp: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.DELETE, `transactions/${txRecord.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminSeedJoanReevesIfMissing(
  actor: AdminActor,
  force = false
): Promise<boolean> {
  if (!hasFirebaseAuth()) return false;
  try {
    const existingByEmail = await getDocs(
      query(collection(db, 'users'), where('email', '==', JOAN_CANONICAL_EMAIL), limit(1))
    );
    if (!existingByEmail.empty) {
      const existingDoc = existingByEmail.docs[0];
      const existingData = existingDoc.data() as { name?: string; username?: string };
      if (existingData.name === 'Joan Reeves') {
        const syncBatch = writeBatch(db);
        syncBatch.update(existingDoc.ref, {
          name: 'Joan Luiser',
          username: existingData.username || 'joanreeves',
          updatedAt: serverTimestamp(),
        });
        const cardSnap = await getDocs(
          query(collection(db, 'cards'), where('userId', '==', existingDoc.id), limit(10))
        );
        cardSnap.docs.forEach((cDoc) => {
          if (cDoc.data()?.cardholderName === 'JOAN REEVES') {
            syncBatch.update(cDoc.ref, { cardholderName: 'JOAN LUISER' });
          }
        });
        await syncBatch.commit();
      }
      return false;
    }

    if (!force) {
      const deletionCheck = await getDocs(
        query(collection(db, 'audit_logs'), where('action', '==', 'delete_user'), limit(25))
      );
      const wasDeletedByAdmin = deletionCheck.docs.some((d) => d.data()?.target === JOAN_CANONICAL_EMAIL);
      if (wasDeletedByAdmin) {
        return false;
      }
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', JOAN_PLACEHOLDER_UID), {
      ...buildJoanUserDoc(JOAN_PLACEHOLDER_UID),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'cards', 'card_cc_joanreeves'), {
      ...buildJoanCreditCardDoc(JOAN_PLACEHOLDER_UID),
      createdAt: serverTimestamp(),
    });
    for (const txItem of buildJoanTransactions(JOAN_PLACEHOLDER_UID)) {
      const { id, ...rest } = txItem;
      batch.set(doc(db, 'transactions', id), rest);
    }
    batch.set(doc(db, 'audit_logs', makeId('audit')), {
      adminId: actor.uid,
      adminEmail: actor.email,
      action: 'seed_canonical_client',
      target: JOAN_PLACEHOLDER_UID,
      summary: 'Provisioned Joan Luiser (joanreeves / joancdy@gmail.com) portfolio, $200,000 credit limit card, and 2026 ledger history.',
      beforeState: '{}',
      afterState: JSON.stringify({ checking: 250000000, savings: 550050, creditLimit: 200000 }),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export async function adminSetUserPassword(
  uid: string,
  newPassword: string
): Promise<{ ok: boolean; user?: UserProfile; message?: string }> {
  if (!hasAdminBackendToken()) {
    throw new Error('Unlock the Executive Console to reset credential passwords.');
  }
  const res = await apiRequest<{ ok: boolean; user?: UserProfile; message?: string }>(
    `/api/admin/users/${encodeURIComponent(uid)}/password`,
    {
      method: 'POST',
      includeAdminToken: true,
      body: { newPassword },
    }
  );
  notifyAdminSync();
  return res;
}

export async function adminSeedKeanuReevesIfMissing(
  actor: AdminActor,
  force = false
): Promise<boolean> {
  if (!hasFirebaseAuth()) return false;
  try {
    const existingByEmail = await getDocs(
      query(collection(db, 'users'), where('email', '==', KEANU_CANONICAL_EMAIL), limit(1))
    );
    if (!existingByEmail.empty) {
      return false;
    }

    if (!force) {
      const deletionCheck = await getDocs(
        query(collection(db, 'audit_logs'), where('action', '==', 'delete_user'), limit(25))
      );
      const wasDeletedByAdmin = deletionCheck.docs.some((d) => d.data()?.target === KEANU_CANONICAL_EMAIL);
      if (wasDeletedByAdmin) {
        return false;
      }
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', KEANU_PLACEHOLDER_UID), {
      ...buildKeanuUserDoc(KEANU_PLACEHOLDER_UID),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'cards', 'card_cc_keanureeves'), {
      ...buildKeanuCreditCardDoc(KEANU_PLACEHOLDER_UID),
      createdAt: serverTimestamp(),
    });
    for (const txItem of buildKeanuTransactions(KEANU_PLACEHOLDER_UID)) {
      const { id, ...rest } = txItem;
      batch.set(doc(db, 'transactions', id), rest);
    }
    batch.set(doc(db, 'audit_logs', makeId('audit')), {
      adminId: actor.uid,
      adminEmail: actor.email,
      action: 'seed_canonical_client',
      target: KEANU_PLACEHOLDER_UID,
      summary: 'Provisioned Keanu Reeves (keanureeves / keanu111400@gmail.com) portfolio, Treasury funds, and Private Credit Card.',
      beforeState: '{}',
      afterState: JSON.stringify({ checking: 1850000, savings: 4250000, treasury: 12500000, creditLimit: 250000 }),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export async function adminRefundTransaction(
  originalTx: TransactionRecord,
  reason: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/transactions/${encodeURIComponent(originalTx.id)}/refund`, {
      method: 'POST',
      includeAdminToken: true,
      body: { reason },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const txSnap = await getDoc(doc(db, 'transactions', originalTx.id));
      if (txSnap.exists()) {
        await runTransaction(db, async (tx) => {
          const userRef = doc(db, 'users', originalTx.userId);
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists()) return;

          const userData = userSnap.data() as UserProfile;
          const accounts = [...(userData.accounts || [])];
          const idx = Math.max(0, accounts.findIndex((a) => a.accountId === originalTx.fromAccountId));
          const refundTotal = Number((originalTx.amount + (originalTx.fee || 0)).toFixed(2));
          const prevBal = Number(accounts[idx].balance || 0);
          const nextBal = Number((prevBal + refundTotal).toFixed(2));
          accounts[idx] = { ...accounts[idx], balance: nextBal };

          tx.update(userRef, { accounts, updatedAt: serverTimestamp() });

          const refundId = makeId('tx_ref');
          tx.set(doc(db, 'transactions', refundId), {
            userId: originalTx.userId,
            userName: userData.name,
            fromAccountId: accounts[idx].accountId,
            recipientName: `Reversal: ${originalTx.recipientName}`,
            recipientAccount: originalTx.recipientAccount || '',
            amount: refundTotal,
            fee: 0,
            note: `Refund for ${originalTx.receiptNumber || originalTx.id}: ${reason.trim()}`,
            category: 'Refund',
            type: 'refund',
            status: 'completed',
            adminNote: reason.trim(),
            approvedBy: actor.email,
            relatedTxId: originalTx.id,
            receiptNumber: `HCT-${Math.floor(100000 + Math.random() * 900000)}`,
            createdAt: serverTimestamp(),
            approvedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'notifications', originalTx.userId, 'items', makeId('notif')), {
            type: 'transaction',
            title: 'Transaction Refund Credited',
            body: `$${refundTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been refunded to your account.`,
            read: false,
            link: '/dashboard/transactions',
            createdAt: serverTimestamp(),
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'refund_transaction',
            target: originalTx.id,
            summary: `Issued $${refundTotal.toFixed(2)} refund to ${userData.name}: ${reason.trim()}`,
            beforeState: JSON.stringify({ balance: prevBal }),
            afterState: JSON.stringify({ balance: nextBal, refundTxId: refundId }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.WRITE, `transactions/${originalTx.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminRecordLoanInstallment(
  loan: LoanRecord,
  installmentNumber: number,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/loans/${encodeURIComponent(loan.id)}`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: { installmentNumber },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'loans', loan.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          const loanRef = doc(db, 'loans', loan.id);
          const loanSnap = await tx.get(loanRef);
          if (!loanSnap.exists()) return;

          const current = loanSnap.data() as LoanRecord;
          const schedule = current.repaymentSchedule.map((item) =>
            item.installmentNumber === installmentNumber
              ? { ...item, paid: true, paidAt: new Date().toISOString().slice(0, 10) }
              : item
          );
          const paidItem = current.repaymentSchedule.find((i) => i.installmentNumber === installmentNumber);
          const remaining = Math.max(
            0,
            Number((current.remainingBalance - (paidItem ? paidItem.principal : 0)).toFixed(2))
          );
          const allPaid = schedule.every((i) => i.paid);

          tx.update(loanRef, {
            repaymentSchedule: schedule,
            remainingBalance: allPaid ? 0 : remaining,
            status: allPaid ? 'paid' : 'active',
          });

          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'record_loan_payment',
            target: loan.id,
            summary: `Marked installment #${installmentNumber} paid for ${loan.product} (${loan.userName || loan.userId})`,
            beforeState: JSON.stringify({ remainingBalance: current.remainingBalance }),
            afterState: JSON.stringify({ remainingBalance: allPaid ? 0 : remaining }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `loans/${loan.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminUpdateLoanTerms(
  loan: LoanRecord,
  updates: { interestRate: number; status: 'active' | 'paid' | 'defaulted' },
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/loans/${encodeURIComponent(loan.id)}`, {
      method: 'PATCH',
      includeAdminToken: true,
      body: updates,
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'loans', loan.id));
      if (snap.exists()) {
        await runTransaction(db, async (tx) => {
          tx.update(doc(db, 'loans', loan.id), {
            interestRate: updates.interestRate,
            status: updates.status,
          });
          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'edit_loan',
            target: loan.id,
            summary: `Updated loan ${loan.id} rate to ${updates.interestRate}% and status to ${updates.status}`,
            beforeState: JSON.stringify({ interestRate: loan.interestRate, status: loan.status }),
            afterState: JSON.stringify(updates),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.UPDATE, `loans/${loan.id}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminCloseChatSession(
  chatId: string,
  userId: string,
  resolution: string,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest(`/api/admin/chats/${encodeURIComponent(chatId)}/close`, {
      method: 'POST',
      includeAdminToken: true,
      body: { resolution },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      const snap = await getDoc(doc(db, 'chats', chatId));
      if (snap.exists()) {
        const countSnap = await getCountFromServer(collection(db, 'chats', chatId, 'messages'));
        const messageCount = countSnap.data().count;

        await runTransaction(db, async (tx) => {
          tx.update(doc(db, 'chats', chatId), {
            status: 'closed',
            unreadForAdmin: 0,
            agentId: actor.uid,
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'chats', chatId, 'messages', makeId('msg')), {
            senderId: 'system',
            senderRole: 'system',
            senderName: 'Heritage Capital Trust Desk',
            text: `Support session closed by specialist. Resolution: ${resolution.trim()}`,
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'support_logs', makeId('slog')), {
            chatId,
            userId,
            agentId: actor.uid,
            messageCount,
            resolution: resolution.trim(),
            sessionEnd: serverTimestamp(),
          });
          tx.set(doc(db, 'audit_logs', makeId('audit')), {
            adminId: actor.uid,
            adminEmail: actor.email,
            action: 'close_chat_session',
            target: chatId,
            summary: `Closed support session ${chatId} (${messageCount} messages)`,
            beforeState: JSON.stringify({ status: 'open' }),
            afterState: JSON.stringify({ status: 'closed', resolution: resolution.trim() }),
            timestamp: serverTimestamp(),
          });
        });
      }
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}`);
      }
    }
  }

  notifyAdminSync();
}

export async function adminUpdatePlatformSettings(
  settings: PlatformSettings,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest('/api/admin/settings', {
      method: 'PUT',
      includeAdminToken: true,
      body: settings,
    });
  }

  if (hasFirebaseAuth()) {
    try {
      await runTransaction(db, async (tx) => {
        tx.set(doc(db, 'platform_settings', 'global'), {
          bankName: settings.bankName.trim(),
          primaryColor: settings.primaryColor || '#0A2A5E',
          accentColor: settings.accentColor || '#D4AF37',
          wireFeeUsd: Number(settings.wireFeeUsd),
          achFeeUsd: Number(settings.achFeeUsd),
          dailyTransferLimitUsd: Number(settings.dailyTransferLimitUsd),
          fraudAlertThresholdUsd: Number(settings.fraudAlertThresholdUsd),
          maintenanceMode: Boolean(settings.maintenanceMode),
          announcement: (settings.announcement || '').trim(),
          termsAndConditions: (settings.termsAndConditions || '').trim(),
          updatedBy: actor.email,
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'audit_logs', makeId('audit')), {
          adminId: actor.uid,
          adminEmail: actor.email,
          action: 'update_platform_settings',
          target: 'platform_settings/global',
          summary: `Updated global settings (wireFee: $${settings.wireFeeUsd}, dailyLimit: $${settings.dailyTransferLimitUsd}, maintenance: ${settings.maintenanceMode})`,
          beforeState: '{}',
          afterState: JSON.stringify({
            wireFeeUsd: settings.wireFeeUsd,
            dailyTransferLimitUsd: settings.dailyTransferLimitUsd,
            maintenanceMode: settings.maintenanceMode,
          }),
          timestamp: serverTimestamp(),
        });
      });
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.WRITE, 'platform_settings/global');
      }
    }
  }

  notifyAdminSync();
}

export async function adminLogReportExport(
  reportType: string,
  rowCount: number,
  actor: AdminActor
): Promise<void> {
  if (hasAdminBackendToken()) {
    await apiRequest('/api/admin/audit', {
      method: 'POST',
      includeAdminToken: true,
      body: {
        action: 'export_report',
        target: reportType,
        summary: `Generated and exported ${reportType} institutional report (${rowCount} records)`,
      },
    }).catch(() => {});
  }

  if (hasFirebaseAuth()) {
    try {
      await setDoc(doc(db, 'audit_logs', makeId('audit')), {
        adminId: actor.uid,
        adminEmail: actor.email,
        action: 'export_report',
        target: reportType,
        summary: `Generated and exported ${reportType} institutional report (${rowCount} records)`,
        beforeState: '{}',
        afterState: JSON.stringify({ reportType, rowCount }),
        timestamp: serverTimestamp(),
      });
    } catch (error) {
      if (!hasAdminBackendToken()) {
        handleFirestoreError(error, OperationType.CREATE, 'audit_logs');
      }
    }
  }

  notifyAdminSync();
}

export async function adminCheckRegistryMembership(uid: string): Promise<{ isAdmin: boolean; isSupport: boolean }> {
  try {
    const [adminDoc, supportDoc] = await Promise.all([
      getDoc(doc(db, 'admins', uid)),
      getDoc(doc(db, 'support_agents', uid)),
    ]);
    return {
      isAdmin: adminDoc.exists(),
      isSupport: supportDoc.exists(),
    };
  } catch {
    return { isAdmin: false, isSupport: false };
  }
}
