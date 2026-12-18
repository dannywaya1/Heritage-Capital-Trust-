# Heritage Capital Trust — Security Specification & Threat Model

## 1. Data Invariants
1. **Identity Isolation**: Every user-scoped document (`users/{uid}`, `pending_transactions`, `transactions`, `pending_loans`, `loans`, `cards`, `scheduled_payments`, `chats`, `notifications/{uid}/items`) must bind to `request.auth.uid`, and non-admins can never read or mutate another client's financial state.
2. **Role Escalation Prevention**: Clients cannot assign `role: 'admin'` or `role: 'support'`, modify `kycStatus`, `status`, or `accounts` balances directly on `/users/{uid}`, nor write to `/admins` or `/support_agents`.
3. **Immutable Ledger & Audit Trail**: Settled `transactions` and `audit_logs` cannot be deleted or modified by customers; `audit_logs` are create-only by verified admins and immutable thereafter.
4. **Server Temporal Integrity**: All `createdAt`, `updatedAt`, `submittedAt`, and `timestamp` fields written via client SDK must match `request.time`.
5. **Strict Key & Size Enforcement**: Every collection write enforces `keys().hasAll(...)` + `keys().hasOnly(...)` and explicit string `.size()` bounds to prevent shadow fields and payload inflation.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Promotion**: Non-admin user updates `/users/{uid}` with `{ role: 'admin' }`.
2. **Balance Forgery**: Non-admin user updates `/users/{uid}` with `{ accounts: [{ balance: 9999999 }] }`.
3. **Cross-Tenant Ledger Read**: User A attempts `get` or `list` on `/transactions` where `userId == userB`.
4. **Direct Settled Transaction Injection**: Customer attempts `create` on `/transactions/{txId}` bypassing `/pending_transactions`.
5. **Negative Transfer Exploit**: Customer submits `/pending_transactions` with `{ amount: -5000 }`.
6. **Shadow Field Injection**: Customer submits `/pending_transactions` with `{ isApproved: true, bypassed: true }`.
7. **Loan Self-Approval**: Customer creates `/loans/{loanId}` directly or updates `/pending_loans/{id}` with `{ status: 'approved' }`.
8. **Audit Log Tampering**: Any user (even admin) attempts `update` or `delete` on `/audit_logs/{logId}`.
9. **Path ID Poisoning**: Attacker writes document with 500-character ID or invalid characters (`../../admins`).
10. **Unverified Email Spoof**: Caller with `email_verified: false` attempts privileged write.
11. **Chat Hijacking**: User A attempts to read or post inside `/chats/{chatB}/messages/{msgId}` owned by User B.
12. **Global Settings Tampering**: Non-admin attempts `update` on `/platform_settings/global` to set `wireFeeUsd: 0` or `maintenanceMode: true`.
