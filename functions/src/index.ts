import * as admin from 'firebase-admin';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const OWNER_ADMIN_EMAIL = (process.env.OWNER_ADMIN_EMAIL || 'de264917@gmail.com').toLowerCase();

type RoleKind = 'admin' | 'support';

async function assertRole(request: CallableRequest, allowed: RoleKind[]): Promise<{ uid: string; email: string; role: RoleKind }> {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  const uid = request.auth.uid;
  const email = (request.auth.token.email || '').toLowerCase();
  const tokenRole = request.auth.token.role as string | undefined;

  if (email === OWNER_ADMIN_EMAIL && request.auth.token.email_verified) {
    return { uid, email, role: 'admin' };
  }

  if (allowed.includes('admin')) {
    if (tokenRole === 'admin') return { uid, email, role: 'admin' };
    const adminDoc = await db.collection('admins').doc(uid).get();
    if (adminDoc.exists) return { uid, email, role: 'admin' };
  }

  if (allowed.includes('support')) {
    if (tokenRole === 'support') return { uid, email, role: 'support' };
    const supportDoc = await db.collection('support_agents').doc(uid).get();
    if (supportDoc.exists) return { uid, email, role: 'support' };
  }

  throw new HttpsError('permission-denied', 'Insufficient institutional clearance.');
}

async function assertRateLimit(uid: string, key: string, maxRequests: number, windowMs: number): Promise<void> {
  const ref = db.collection('rate_limits').doc(`${uid}_${key}`);
  const now = Date.now();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data() as { count?: number; resetAt?: number } | undefined;
    if (!data || !data.resetAt || data.resetAt < now) {
      tx.set(ref, { count: 1, resetAt: now + windowMs });
      return;
    }
    if ((data.count || 0) >= maxRequests) {
      throw new HttpsError('resource-exhausted', 'Rate limit exceeded. Please wait before retrying.');
    }
    tx.update(ref, { count: admin.firestore.FieldValue.increment(1) });
  });
}

function writeAuditLogTx(
  tx: FirebaseFirestore.Transaction,
  actor: { uid: string; email: string },
  action: string,
  target: string,
  summary: string
): void {
  const ref = db.collection('audit_logs').doc();
  tx.set(ref, {
    adminId: actor.uid,
    adminEmail: actor.email,
    action,
    target,
    summary,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
}

function generateAccountNumber(prefix: string): string {
  const tail = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${tail}`;
}

export const approveSignup = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { uid, tier = 'Private', startingBalanceUsd = 5000 } = request.data as {
    uid: string;
    tier?: string;
    startingBalanceUsd?: number;
  };
  if (!uid) throw new HttpsError('invalid-argument', 'Target uid is required.');

  const pendingRef = db.collection('pending_signups').doc(uid);
  const userRef = db.collection('users').doc(uid);

  await db.runTransaction(async (tx) => {
    const pendingSnap = await tx.get(pendingRef);
    if (!pendingSnap.exists) throw new HttpsError('not-found', 'Pending signup not found.');
    const signup = pendingSnap.data()!;
    const checkingNum = generateAccountNumber('HCT-CHK');
    const savingsNum = generateAccountNumber('HCT-SAV');

    tx.set(userRef, {
      uid,
      name: signup.name,
      email: signup.email,
      phone: signup.phone || '',
      address: signup.address || '',
      employment: signup.employment || '',
      role: 'customer',
      tier,
      status: 'active',
      kycStatus: 'approved',
      preferredLanguage: signup.preferredLanguage || 'en',
      preferences: { voiceEnabled: true, balanceMasked: false },
      accounts: [
        {
          accountId: `acct_chk_${uid.slice(0, 8)}`,
          type: 'Checking',
          number: checkingNum,
          routingNumber: '021000021',
          iban: `US64HCT021000021${checkingNum.slice(-4)}`,
          balance: Number(startingBalanceUsd),
          currency: 'USD',
          apy: 0.45,
          openedAt: new Date().toISOString().slice(0, 10),
        },
        {
          accountId: `acct_sav_${uid.slice(0, 8)}`,
          type: 'Savings',
          number: savingsNum,
          routingNumber: '021000021',
          iban: `US64HCT021000021${savingsNum.slice(-4)}`,
          balance: 0,
          currency: 'USD',
          apy: 4.65,
          openedAt: new Date().toISOString().slice(0, 10),
        },
      ],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.update(pendingRef, { status: 'approved', reviewedAt: admin.firestore.FieldValue.serverTimestamp() });
    tx.set(db.collection('notifications').doc(uid).collection('items').doc(), {
      title: 'Welcome to Heritage Capital Trust',
      body: `Your KYC verification is complete and Checking ${checkingNum} is now active.`,
      type: 'kyc',
      read: false,
      link: '/dashboard',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    writeAuditLogTx(tx, actor, 'APPROVE_SIGNUP', uid, `Approved KYC for ${signup.email}`);
  });

  return { ok: true };
});

export const rejectSignup = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { uid, reason } = request.data as { uid: string; reason: string };
  if (!uid || !reason) throw new HttpsError('invalid-argument', 'uid and reason are required.');

  await db.runTransaction(async (tx) => {
    tx.update(db.collection('pending_signups').doc(uid), {
      status: 'rejected',
      rejectionReason: reason,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    writeAuditLogTx(tx, actor, 'REJECT_SIGNUP', uid, `Rejected KYC: ${reason}`);
  });

  return { ok: true };
});

export const approveTransaction = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  await assertRateLimit(actor.uid, 'approve_tx', 60, 60_000);
  const { pendingTxId, note = 'Cleared by Executive Desk' } = request.data as { pendingTxId: string; note?: string };
  if (!pendingTxId) throw new HttpsError('invalid-argument', 'pendingTxId is required.');

  const pendingRef = db.collection('pending_transactions').doc(pendingTxId);
  await db.runTransaction(async (tx) => {
    const pSnap = await tx.get(pendingRef);
    if (!pSnap.exists) throw new HttpsError('not-found', 'Pending transaction not found.');
    const ptx = pSnap.data()!;
    const userRef = db.collection('users').doc(ptx.userId);
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists) throw new HttpsError('not-found', 'Client profile not found.');

    const userData = uSnap.data()!;
    const accounts = (userData.accounts || []) as Array<Record<string, unknown>>;
    const idx = accounts.findIndex((a) => a.accountId === ptx.fromAccountId);
    if (idx < 0) throw new HttpsError('failed-precondition', 'Source account not found.');

    const totalDebit = Number(ptx.amount) + Number(ptx.fee || 0);
    const currentBalance = Number(accounts[idx].balance || 0);
    const nextBalance = ptx.type === 'credit' ? currentBalance + Number(ptx.amount) : currentBalance - totalDebit;
    if (nextBalance < 0) throw new HttpsError('failed-precondition', 'Insufficient USD funds.');

    accounts[idx] = { ...accounts[idx], balance: Number(nextBalance.toFixed(2)) };
    tx.update(userRef, { accounts });

    const settledRef = db.collection('transactions').doc();
    tx.set(settledRef, {
      ...ptx,
      status: 'completed',
      adminNote: note,
      approvedBy: actor.email,
      receiptNumber: `HCT-${Date.now().toString().slice(-8)}`,
      approvedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.delete(pendingRef);
    tx.set(db.collection('notifications').doc(ptx.userId).collection('items').doc(), {
      title: 'USD Transaction Settled',
      body: `${ptx.recipientName} · $${Number(ptx.amount).toFixed(2)}`,
      type: 'transaction',
      read: false,
      link: '/dashboard/transactions',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    writeAuditLogTx(tx, actor, 'APPROVE_TRANSACTION', pendingTxId, `Settled $${ptx.amount} for ${ptx.userId}`);
  });

  return { ok: true };
});

export const declineTransaction = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { pendingTxId, note } = request.data as { pendingTxId: string; note: string };
  if (!pendingTxId || !note) throw new HttpsError('invalid-argument', 'pendingTxId and note are required.');

  const pendingRef = db.collection('pending_transactions').doc(pendingTxId);
  await db.runTransaction(async (tx) => {
    const pSnap = await tx.get(pendingRef);
    if (!pSnap.exists) throw new HttpsError('not-found', 'Pending transaction not found.');
    const ptx = pSnap.data()!;
    tx.set(db.collection('transactions').doc(), {
      ...ptx,
      status: 'declined',
      adminNote: note,
      approvedBy: actor.email,
      approvedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.delete(pendingRef);
    writeAuditLogTx(tx, actor, 'DECLINE_TRANSACTION', pendingTxId, `Declined $${ptx.amount}: ${note}`);
  });

  return { ok: true };
});

export const approveLoan = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { pendingLoanId, apr = 6.25, note = 'Approved for USD disbursement' } = request.data as {
    pendingLoanId: string;
    apr?: number;
    note?: string;
  };
  if (!pendingLoanId) throw new HttpsError('invalid-argument', 'pendingLoanId is required.');

  const pendingRef = db.collection('pending_loans').doc(pendingLoanId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(pendingRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Pending loan not found.');
    const pl = snap.data()!;
    const userRef = db.collection('users').doc(pl.userId);
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists) throw new HttpsError('not-found', 'Borrower account not found.');

    const accounts = (uSnap.data()!.accounts || []) as Array<Record<string, unknown>>;
    if (accounts.length === 0) throw new HttpsError('failed-precondition', 'No deposit account.');
    accounts[0] = { ...accounts[0], balance: Number((Number(accounts[0].balance || 0) + Number(pl.amount)).toFixed(2)) };
    tx.update(userRef, { accounts });

    const term = Number(pl.termMonths || 12);
    const monthlyRate = apr / 100 / 12;
    const pmt = monthlyRate > 0 ? (pl.amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -term)) : pl.amount / term;
    const schedule = Array.from({ length: term }, (_, i) => {
      const due = new Date();
      due.setMonth(due.getMonth() + i + 1);
      return {
        installmentNumber: i + 1,
        dueDate: due.toISOString().slice(0, 10),
        amount: Number(pmt.toFixed(2)),
        paid: false,
      };
    });

    tx.set(db.collection('loans').doc(), {
      userId: pl.userId,
      userName: pl.userName || '',
      product: pl.product,
      amount: Number(pl.amount),
      remainingBalance: Number(pl.amount),
      termMonths: term,
      interestRate: apr,
      monthlyPayment: Number(pmt.toFixed(2)),
      status: 'active',
      adminNote: note,
      repaymentSchedule: schedule,
      disbursedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    tx.update(pendingRef, { status: 'approved' });
    writeAuditLogTx(tx, actor, 'APPROVE_LOAN', pendingLoanId, `Disbursed $${pl.amount} at ${apr}% APR`);
  });

  return { ok: true };
});

export const declineLoan = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { pendingLoanId, note } = request.data as { pendingLoanId: string; note: string };
  await db.collection('pending_loans').doc(pendingLoanId).update({ status: 'declined', adminNote: note });
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'DECLINE_LOAN',
    target: pendingLoanId,
    summary: note || 'Loan application declined',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const editUser = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { uid, updates } = request.data as { uid: string; updates: Record<string, unknown> };
  if (!uid || !updates) throw new HttpsError('invalid-argument', 'uid and updates are required.');
  await db.collection('users').doc(uid).update(updates);
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'EDIT_USER',
    target: uid,
    summary: `Updated profile fields for ${uid}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const deleteUser = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { uid, reason } = request.data as { uid: string; reason: string };
  if (!uid) throw new HttpsError('invalid-argument', 'uid is required.');
  await db.collection('users').doc(uid).update({ status: 'closed', closureReason: reason || 'Closed by administration' });
  await admin.auth().updateUser(uid, { disabled: true });
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'CLOSE_USER',
    target: uid,
    summary: `Soft-closed and disabled auth for ${uid}: ${reason}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const createInternalUser = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { email, password, displayName, role } = request.data as {
    email: string;
    password: string;
    displayName: string;
    role: RoleKind;
  };
  if (!email || !password || !role) throw new HttpsError('invalid-argument', 'Missing internal user fields.');

  const userRecord = await admin.auth().createUser({ email, password, displayName, emailVerified: true });
  await admin.auth().setCustomUserClaims(userRecord.uid, { role });
  if (role === 'admin') {
    await db.collection('admins').doc(userRecord.uid).set({ email, createdAt: admin.firestore.FieldValue.serverTimestamp() });
  } else {
    await db.collection('support_agents').doc(userRecord.uid).set({ email, createdAt: admin.firestore.FieldValue.serverTimestamp() });
  }
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'CREATE_INTERNAL_USER',
    target: userRecord.uid,
    summary: `Provisioned ${role} user ${email}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { uid: userRecord.uid };
});

export const resetUserPassword = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { email } = request.data as { email: string };
  const link = await admin.auth().generatePasswordResetLink(email);
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'RESET_PASSWORD_LINK',
    target: email,
    summary: `Generated password reset link for ${email}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { link };
});

export const resetUser2FA = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { uid } = request.data as { uid: string };
  await admin.auth().revokeRefreshTokens(uid);
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'RESET_2FA_TOKENS',
    target: uid,
    summary: `Revoked refresh tokens and reset MFA state for ${uid}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const updatePlatformSettings = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const settings = request.data as Record<string, unknown>;
  await db.collection('platform_settings').doc('global').set(settings, { merge: true });
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'UPDATE_PLATFORM_SETTINGS',
    target: 'platform_settings/global',
    summary: 'Updated global Heritage Capital Trust configuration',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const openChatSession = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.');
  const uid = request.auth.uid;
  const chatId = `chat_${uid}`;
  const ref = db.collection('chats').doc(chatId);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({
      userId: uid,
      userName: request.auth.token.name || request.auth.token.email || 'Private Client',
      userEmail: request.auth.token.email || '',
      status: 'open',
      lastMessage: 'Session opened',
      unreadForAdmin: 0,
      unreadForUser: 0,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
  return { chatId };
});

export const sendChatMessage = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.');
  const { chatId, text } = request.data as { chatId: string; text: string };
  if (!chatId || !text?.trim()) throw new HttpsError('invalid-argument', 'chatId and text required.');
  const uid = request.auth.uid;
  const isStaff = (request.auth.token.email || '').toLowerCase() === OWNER_ADMIN_EMAIL ||
    (await db.collection('admins').doc(uid).get()).exists ||
    (await db.collection('support_agents').doc(uid).get()).exists;

  if (!isStaff && chatId !== `chat_${uid}`) {
    throw new HttpsError('permission-denied', 'Cannot post to another client thread.');
  }

  await db.collection('chats').doc(chatId).collection('messages').add({
    senderId: uid,
    senderRole: isStaff ? 'admin' : 'customer',
    senderName: request.auth.token.name || request.auth.token.email || 'Specialist',
    text: text.trim(),
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  await db.collection('chats').doc(chatId).update({
    lastMessage: text.trim().slice(0, 120),
    unreadForAdmin: isStaff ? 0 : admin.firestore.FieldValue.increment(1),
    unreadForUser: isStaff ? admin.firestore.FieldValue.increment(1) : 0,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const closeChatSession = onCall(async (request) => {
  const actor = await assertRole(request, ['admin', 'support']);
  const { chatId, resolution } = request.data as { chatId: string; resolution: string };
  await db.collection('chats').doc(chatId).update({
    status: 'closed',
    resolutionSummary: resolution || 'Resolved by specialist',
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'CLOSE_CHAT_SESSION',
    target: chatId,
    summary: resolution || 'Closed support session',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const refundTransaction = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { txId, reason } = request.data as { txId: string; reason: string };
  if (!txId || !reason) throw new HttpsError('invalid-argument', 'txId and reason are required.');

  await db.runTransaction(async (tx) => {
    const txRef = db.collection('transactions').doc(txId);
    const txSnap = await tx.get(txRef);
    if (!txSnap.exists) throw new HttpsError('not-found', 'Transaction not found.');
    const orig = txSnap.data()!;
    const refundTotal = Number(orig.amount) + Number(orig.fee || 0);

    const userRef = db.collection('users').doc(orig.userId);
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists) throw new HttpsError('not-found', 'Client account missing.');
    const accounts = (uSnap.data()!.accounts || []) as Array<Record<string, unknown>>;
    const idx = Math.max(0, accounts.findIndex((a) => a.accountId === orig.fromAccountId));
    accounts[idx] = { ...accounts[idx], balance: Number((Number(accounts[idx].balance || 0) + refundTotal).toFixed(2)) };

    tx.update(userRef, { accounts });
    tx.update(txRef, { adminNote: `Refunded: ${reason}` });
    tx.set(db.collection('transactions').doc(), {
      userId: orig.userId,
      userName: orig.userName || '',
      fromAccountId: accounts[idx].accountId,
      recipientName: `Refund: ${orig.recipientName}`,
      recipientAccount: orig.recipientAccount || '',
      amount: refundTotal,
      fee: 0,
      type: 'refund',
      category: 'Refund',
      note: reason,
      status: 'completed',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    writeAuditLogTx(tx, actor, 'REFUND_TRANSACTION', txId, `Refunded $${refundTotal.toFixed(2)}: ${reason}`);
  });
  return { ok: true };
});

export const editLoan = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { loanId, updates } = request.data as { loanId: string; updates: Record<string, unknown> };
  await db.collection('loans').doc(loanId).update(updates);
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'EDIT_LOAN',
    target: loanId,
    summary: `Modified loan ${loanId}`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const recordLoanPayment = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { loanId, installmentNumber } = request.data as { loanId: string; installmentNumber: number };
  await db.runTransaction(async (tx) => {
    const ref = db.collection('loans').doc(loanId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Loan not found.');
    const loan = snap.data()!;
    const schedule = (loan.repaymentSchedule || []) as Array<Record<string, unknown>>;
    let paidAmt = 0;
    const updated = schedule.map((r) => {
      if (r.installmentNumber === installmentNumber && !r.paid) {
        paidAmt = Number(r.amount || 0);
        return { ...r, paid: true, paidAt: new Date().toISOString().slice(0, 10) };
      }
      return r;
    });
    const remaining = Math.max(0, Number((Number(loan.remainingBalance || 0) - paidAmt).toFixed(2)));
    tx.update(ref, {
      repaymentSchedule: updated,
      remainingBalance: remaining,
      status: remaining <= 0 ? 'paid' : loan.status,
    });
    writeAuditLogTx(tx, actor, 'RECORD_LOAN_PAYMENT', loanId, `Recorded installment #${installmentNumber}`);
  });
  return { ok: true };
});

export const defaultLoan = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { loanId, reason } = request.data as { loanId: string; reason: string };
  await db.collection('loans').doc(loanId).update({ status: 'defaulted', adminNote: reason || 'Defaulted' });
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'DEFAULT_LOAN',
    target: loanId,
    summary: reason || 'Marked loan defaulted',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { ok: true };
});

export const generateStatementPDF = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in required.');
  const { accountId } = request.data as { accountId: string };
  const snap = await db
    .collection('transactions')
    .where('userId', '==', request.auth.uid)
    .where('fromAccountId', '==', accountId)
    .orderBy('createdAt', 'desc')
    .limit(200)
    .get();
  return {
    accountId,
    currency: 'USD',
    entries: snap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
});

export const exportAuditLogs = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const snap = await db.collection('audit_logs').orderBy('timestamp', 'desc').limit(500).get();
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'EXPORT_AUDIT_LOGS',
    target: 'audit_logs',
    summary: `Exported ${snap.size} audit records`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { rows: snap.docs.map((d) => ({ id: d.id, ...d.data() })) };
});

export const generateReport = onCall(async (request) => {
  const actor = await assertRole(request, ['admin']);
  const { reportType } = request.data as { reportType: 'deposits' | 'loans' | 'users' };
  const collectionName = reportType === 'loans' ? 'loans' : 'users';
  const snap = await db.collection(collectionName).limit(500).get();
  await db.collection('audit_logs').add({
    adminId: actor.uid,
    adminEmail: actor.email,
    action: 'GENERATE_REPORT',
    target: reportType,
    summary: `Generated ${reportType} report (${snap.size} rows)`,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  return { count: snap.size };
});

export const fraudMonitor = onDocumentCreated('pending_transactions/{docId}', async (event) => {
  const data = event.data?.data();
  if (!data) return;
  const settingsSnap = await db.collection('platform_settings').doc('global').get();
  const threshold = Number(settingsSnap.data()?.fraudAlertThresholdUsd || 10000);
  if (Number(data.amount || 0) >= threshold && !data.fraudFlag) {
    await event.data?.ref.update({
      fraudFlag: true,
      fraudReason: `Automated monitor: amount exceeds $${threshold.toLocaleString('en-US')} USD threshold.`,
    });
  }
});

export const processScheduledPayments = onSchedule('every day 06:00', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const dueSnap = await db
    .collection('scheduled_payments')
    .where('status', '==', 'scheduled')
    .where('dueDate', '<=', today)
    .limit(100)
    .get();

  const batch = db.batch();
  dueSnap.docs.forEach((docSnap) => {
    const sp = docSnap.data();
    const pendingRef = db.collection('pending_transactions').doc();
    batch.set(pendingRef, {
      userId: sp.userId,
      userName: sp.userName || 'Client',
      fromAccountId: sp.fromAccountId,
      recipientName: sp.payeeName || 'Scheduled Payee',
      recipientAccount: sp.accountRef || 'BILLPAY',
      amount: Number(sp.amount),
      fee: 0,
      type: 'bill_payment',
      category: sp.payeeCategory || 'Utilities & Bills',
      note: 'Automated recurring bill payment',
      status: 'pending',
      fraudFlag: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();
});
