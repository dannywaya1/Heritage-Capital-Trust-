import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Wallet, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { submitPendingTransaction } from '@/services/firebase/bankingService';
import { formatUSD } from '@/utils/format';

export function DepositModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const closeModal = useUIStore((s) => s.closeModal);
  const addToast = useUIStore((s) => s.addToast);
  const userProfile = useAuthStore((s) => s.userProfile);
  const settings = useBankingStore((s) => s.platformSettings);

  const [accountId, setAccountId] = useState('');
  const [sourceInstitution, setSourceInstitution] = useState('External Treasury ACH Pull');
  const [sourceRef, setSourceRef] = useState('ACH-EXT-9021');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (activeModal !== 'deposit' || !userProfile) return null;

  const accounts = userProfile.accounts || [];
  const targetAccount = accounts.find((a) => a.accountId === accountId) || accounts[0];

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number.parseFloat(amount);
    if (!targetAccount || !Number.isFinite(numeric) || numeric <= 0) {
      setErrorMsg('Enter a valid USD deposit amount.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await submitPendingTransaction({
        user: userProfile,
        fromAccountId: targetAccount.accountId,
        recipientName: sourceInstitution,
        recipientAccount: sourceRef,
        amount: numeric,
        fee: 0,
        note: note || 'Inbound USD Capital Deposit',
        category: 'Inbound Deposit',
        type: 'credit',
        settings,
      });
      addToast({
        title: 'Deposit Request Submitted',
        description: `${formatUSD(numeric)} inbound credit queued for clearing approval.`,
        variant: 'success',
      });
      setAmount('');
      setNote('');
      closeModal();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit deposit.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={closeModal}
        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md hct-liquid-modal rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        >
          <div className="hct-hero-gradient px-5 sm:px-6 py-4 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-4 h-4 text-[#D4AF37]" />
              <h2 className="font-serif text-xl font-semibold">Deposit USD Funds</h2>
            </div>
            <button type="button" onClick={closeModal} className="p-1.5 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={(e) => void handleDeposit(e)} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Destination USD Account</label>
              <select
                value={targetAccount?.accountId || ''}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {accounts.map((a) => (
                  <option key={a.accountId} value={a.accountId}>
                    {a.type} ({a.number}) — {formatUSD(a.balance)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Funding Source</label>
              <input
                type="text"
                required
                value={sourceInstitution}
                onChange={(e) => setSourceInstitution(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="5000.00"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reference</label>
                <input
                  type="text"
                  required
                  value={sourceRef}
                  onChange={(e) => setSourceRef(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deposit Memo</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Treasury top-up"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{errorMsg}</div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={closeModal} className="px-4 py-2 text-xs font-semibold text-slate-600">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold disabled:opacity-60"
              >
                {busy ? 'Submitting...' : 'Submit Deposit Request'}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
