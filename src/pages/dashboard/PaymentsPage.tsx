import { useState } from 'react';
import { Calendar, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import {
  createScheduledPayment,
  deleteScheduledPayment,
  submitPendingTransaction,
  toggleScheduledPaymentStatus,
} from '@/services/firebase/bankingService';
import { formatDateLocalized, formatUSD } from '@/utils/format';

export function PaymentsPage() {
  const userProfile = useAuthStore((s) => s.userProfile);
  const scheduledPayments = useBankingStore((s) => s.scheduledPayments);
  const transactions = useBankingStore((s) => s.transactions);
  const settings = useBankingStore((s) => s.platformSettings);
  const addToast = useUIStore((s) => s.addToast);

  const [modalOpen, setModalOpen] = useState(false);
  const [payeeName, setPayeeName] = useState('');
  const [payeeCategory, setPayeeCategory] = useState('Utilities & Overhead');
  const [accountRef, setAccountRef] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState<'once' | 'monthly' | 'quarterly'>('monthly');
  const [fromAccountId, setFromAccountId] = useState('');
  const [busy, setBusy] = useState(false);

  const accounts = userProfile?.accounts || [];
  const defaultAccount = accounts.find((a) => a.accountId === fromAccountId) || accounts[0];
  const billHistory = transactions.filter((t) => t.type === 'bill_payment');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !defaultAccount) return;
    const numeric = Number.parseFloat(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    setBusy(true);
    try {
      await createScheduledPayment({
        userId: userProfile.uid,
        fromAccountId: defaultAccount.accountId,
        payeeName,
        payeeCategory,
        accountRef: accountRef || `BILL-${Math.floor(1000 + Math.random() * 9000)}`,
        amount: numeric,
        dueDate,
        frequency,
      });
      addToast({ title: 'Payee Scheduled', description: `${payeeName} added to recurring schedule.`, variant: 'success' });
      setModalOpen(false);
      setPayeeName('');
      setAccountRef('');
      setAmount('');
    } catch (err) {
      addToast({ title: 'Unable to Schedule', description: err instanceof Error ? err.message : 'Check entries.', variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handlePayNow = async (payee: (typeof scheduledPayments)[number]) => {
    if (!userProfile) return;
    try {
      await submitPendingTransaction({
        user: userProfile,
        fromAccountId: payee.fromAccountId,
        recipientName: payee.payeeName,
        recipientAccount: payee.accountRef || 'BILL-PAY',
        amount: payee.amount,
        fee: 0,
        note: `Scheduled Bill Settlement (${payee.frequency})`,
        category: payee.payeeCategory || 'Utilities & Overhead',
        type: 'bill_payment',
        settings,
      });
      addToast({
        title: 'Bill Payment Submitted',
        description: `${formatUSD(payee.amount)} to ${payee.payeeName} queued for clearing.`,
        variant: 'info',
      });
    } catch (err) {
      addToast({ title: 'Payment Failed', description: err instanceof Error ? err.message : 'Error.', variant: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Bills &amp; Scheduled Payees</h1>
          <p className="text-xs text-slate-500 mt-1">Manage recurring USD obligations, saved payees, and instant settlements.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
        >
          <Plus className="w-4 h-4 text-[#D4AF37]" /> Add Payee / Schedule
        </button>
      </div>

      <div className="hct-liquid-glass rounded-2xl p-6">
        <h2 className="font-serif text-xl font-semibold text-slate-900 mb-4">Active Payees &amp; Schedules</h2>
        {scheduledPayments.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No scheduled bill payments yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {scheduledPayments.map((sp) => (
              <div key={sp.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#0A2A5E]/5 text-[#0A2A5E] flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{sp.payeeName}</p>
                    <p className="text-xs text-slate-500">
                      Ref {sp.accountRef || 'N/A'} · Due {sp.dueDate} · {sp.frequency} ·{' '}
                      <span className={sp.status === 'paused' ? 'text-amber-700 font-medium' : 'text-emerald-700 font-medium'}>
                        {sp.status}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {formatUSD(sp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handlePayNow(sp)}
                    className="px-3 py-1.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
                  >
                    Pay Now
                  </button>
                  <button
                    type="button"
                    aria-label={sp.status === 'paused' ? 'Resume schedule' : 'Pause schedule'}
                    onClick={() =>
                      void toggleScheduledPaymentStatus(sp.id, sp.status === 'paused' ? 'scheduled' : 'paused')
                    }
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    {sp.status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete payee"
                    onClick={() => void deleteScheduledPayment(sp.id)}
                    className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hct-liquid-glass rounded-2xl p-6">
        <h2 className="font-serif text-xl font-semibold text-slate-900 mb-4">Bill Payment History</h2>
        {billHistory.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No settled bill payments yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {billHistory.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{tx.recipientName}</p>
                  <p className="text-slate-500">{formatDateLocalized(tx.createdAt)}</p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatUSD(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full hct-liquid-modal rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="hct-hero-gradient px-5 sm:px-6 py-4 text-white flex items-center justify-between shrink-0">
              <h3 className="font-serif text-xl font-semibold">Schedule Bill Payment</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreate(e)} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Source Account</label>
                <select
                  value={defaultAccount?.accountId || ''}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {accounts.map((a) => (
                    <option key={a.accountId} value={a.accountId}>
                      {a.type} ({a.number}) — {formatUSD(a.balance)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payee Name</label>
                <input
                  type="text"
                  required
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  placeholder="Consolidated Edison NY"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Account Reference</label>
                  <input
                    type="text"
                    value={accountRef}
                    onChange={(e) => setAccountRef(e.target.value)}
                    placeholder="ACCT-9021"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="250.00"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as 'once' | 'monthly' | 'quarterly')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="once">One-Time</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
                >
                  {busy ? 'Saving...' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
