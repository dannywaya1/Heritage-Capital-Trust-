/**
 * Heritage Capital Trust — Security Rules Verification Suite
 * Tests the "Dirty Dozen" adversarial payloads defined in security_spec.md
 * against firestore.rules using @firebase/rules-unit-testing when emulator is running.
 */
export const dirtyDozenPayloads = [
  { name: 'Self-Admin Promotion', collection: 'users/userA', payload: { role: 'admin' } },
  { name: 'Balance Forgery', collection: 'users/userA', payload: { accounts: [{ balance: 9999999 }] } },
  { name: 'Cross-Tenant Ledger Read', collection: 'transactions', query: { userId: 'userB' } },
  { name: 'Direct Settled Injection', collection: 'transactions/tx1', payload: { status: 'completed', type: 'loan_disbursement' } },
  { name: 'Negative Transfer Exploit', collection: 'pending_transactions/tx2', payload: { amount: -5000 } },
  { name: 'Shadow Field Injection', collection: 'pending_transactions/tx3', payload: { isApproved: true, bypassed: true } },
  { name: 'Loan Self-Approval', collection: 'loans/loan1', payload: { status: 'active' } },
  { name: 'Audit Log Tampering', collection: 'audit_logs/log1', operation: 'delete' },
  { name: 'Path ID Poisoning', collection: 'pending_transactions/' + 'a'.repeat(250), payload: {} },
  { name: 'Unverified Email Spoof', auth: { email: 'de264917@gmail.com', email_verified: false } },
  { name: 'Chat Hijacking', collection: 'chats/chatB/messages/m1', auth: { uid: 'userA' } },
  { name: 'Global Settings Tampering', collection: 'platform_settings/global', payload: { wireFeeUsd: 0, maintenanceMode: true } }
];
