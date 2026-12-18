import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRightLeft, CheckCircle2, Mic, ShieldAlert, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { submitPendingTransaction } from '@/services/firebase/bankingService';
import { formatUSD } from '@/utils/format';
import { speakText, startVoiceRecognition } from '@/utils/voice';

const SAVED_BENEFICIARIES = [
  { name: 'Vanguard Institutional Custody', account: 'WIRE-440192', category: 'Wealth & Investments' },
  { name: 'Meridian Legal LLP', account: 'ACH-9928140', category: 'Professional Services' },
  { name: 'Apex Commercial Leasing', account: 'ACH-7710294', category: 'Real Estate & Lease' },
];

export function TransferModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const closeModal = useUIStore((s) => s.closeModal);
  const addToast = useUIStore((s) => s.addToast);
  const userProfile = useAuthStore((s) => s.userProfile);
  const settings = useBankingStore((s) => s.platformSettings);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fromAccountId, setFromAccountId] = useState('');
  const [rail, setRail] = useState<'ACH' | 'WIRE'>('ACH');
  const [recipientName, setRecipientName] = useState('');
  const [recipientAccount, setRecipientAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Transfer');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceConfirmed, setVoiceConfirmed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const open = activeModal === 'transfer';
  if (!open || !userProfile) return null;

  const accounts = userProfile.accounts || [];
  const selectedAccount = accounts.find((a) => a.accountId === fromAccountId) || accounts[0];
  const numericAmount = Number.parseFloat(amount) || 0;
  const fee = rail === 'WIRE' ? (userProfile.tier === 'Private' ? 0 : settings.wireFeeUsd) : settings.achFeeUsd;
  const totalDebit = numericAmount + fee;
  const exceedsFraudThreshold = numericAmount >= settings.fraudAlertThresholdUsd;

  const resetAndClose = () => {
    setStep(1);
    setRecipientName('');
    setRecipientAccount('');
    setAmount('');
    setNote('');
    setVoiceConfirmed(false);
    setErrorMsg('');
    closeModal();
  };

  const handleNextToReview = () => {
    setErrorMsg('');
    if (!selectedAccount) {
      setErrorMsg('No active USD source account found.');
      return;
    }
    if (recipientName.trim().length < 2 || recipientAccount.trim().length < 3) {
      setErrorMsg('Provide the beneficiary name and account or routing reference.');
      return;
    }
    if (numericAmount <= 0) {
      setErrorMsg('Enter a valid USD amount greater than $0.00.');
      return;
    }
    if (numericAmount > settings.dailyTransferLimitUsd) {
      setErrorMsg(`Transfer exceeds the global daily limit of ${formatUSD(settings.dailyTransferLimitUsd)}.`);
      return;
    }
    if (selectedAccount.balance < totalDebit) {
      setErrorMsg('Insufficient USD balance in the selected source account.');
      return;
    }
    setStep(2);
  };

  const handleVoicePrompt = () => {
    const prompt = `Confirm ${rail} transfer of ${formatUSD(numericAmount)} to ${recipientName}. Say confirm to authorize.`;
    speakText(prompt, userProfile.preferredLanguage, true);
    setListening(true);
    startVoiceRecognition(
      userProfile.preferredLanguage,
      (transcript) => {
        setListening(false);
        if (transcript.toLowerCase().includes('confirm') || transcript.toLowerCase().includes('yes')) {
          setVoiceConfirmed(true);
          addToast({ title: 'Voice Authorization Captured', variant: 'success' });
        } else {
          addToast({ title: 'Voice Input', description: `Heard: "${transcript}". Say "confirm" to verify.`, variant: 'info' });
        }
      },
      () => setListening(false),
      () => setListening(false)
    );
  };

  const handleSubmit = async () => {
    if (!selectedAccount) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await submitPendingTransaction({
        user: userProfile,
        fromAccountId: selectedAccount.accountId,
        recipientName,
        recipientAccount,
        amount: numericAmount,
        fee,
        note: note || `${rail} Transfer`,
        category,
        type: 'transfer',
        settings,
      });
      addToast({
        title: 'Transfer Submitted for Settlement',
        description: `${formatUSD(numericAmount)} to ${recipientName} is pending compliance approval.`,
        variant: 'info',
      });
      resetAndClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit transfer.');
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
        onClick={resetAndClose}
        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg hct-liquid-modal rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        >
          <div className="hct-hero-gradient px-5 sm:px-6 py-4 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <ArrowRightLeft className="w-4 h-4 text-[#D4AF37]" />
              <h2 className="font-serif text-xl font-semibold">USD Funds Transfer</h2>
            </div>
            <button type="button" onClick={resetAndClose} className="p-1.5 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
            {step === 1 && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Source Account (USD)</label>
                  <select
                    value={selectedAccount?.accountId || ''}
                    onChange={(e) => setFromAccountId(e.target.value)}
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Settlement Rail</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['ACH', 'WIRE'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRail(r)}
                        className={`p-3 rounded-xl border text-left text-xs ${
                          rail === r ? 'border-[#0A2A5E] bg-[#0A2A5E]/5 font-semibold text-[#0A2A5E]' : 'border-slate-200'
                        }`}
                      >
                        <p>{r === 'ACH' ? 'Domestic ACH' : 'Federal Wire (Fedwire)'}</p>
                        <p className="text-[11px] text-slate-500 font-normal mt-0.5">
                          Fee: {r === 'ACH' ? formatUSD(settings.achFeeUsd) : formatUSD(userProfile.tier === 'Private' ? 0 : settings.wireFeeUsd)}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1.5">Saved Beneficiaries</p>
                  <div className="flex flex-wrap gap-2">
                    {SAVED_BENEFICIARIES.map((b) => (
                      <button
                        key={b.account}
                        type="button"
                        onClick={() => {
                          setRecipientName(b.name);
                          setRecipientAccount(b.account);
                          setCategory(b.category);
                        }}
                        className="px-2.5 py-1 rounded-md border border-slate-200 hover:border-[#0A2A5E] text-xs text-slate-700"
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Recipient Name</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Beneficiary name"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Account / Wire Reference</label>
                    <input
                      type="text"
                      value={recipientAccount}
                      onChange={(e) => setRecipientAccount(e.target.value)}
                      placeholder="Account or ABA/WIRE #"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (USD)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Memo / Note</label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Invoice or purpose"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <p className="text-xs font-semibold text-[#1E4B8F]">Review &amp; Authorize Settlement</p>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">From Account</span>
                    <span className="font-medium text-slate-900">
                      {selectedAccount?.type} ({selectedAccount?.number})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Recipient</span>
                    <span className="font-medium text-slate-900">{recipientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Transfer Amount</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">{formatUSD(numericAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{rail} Fee</span>
                    <span className="font-mono tabular-nums text-slate-700">{formatUSD(fee)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold">
                    <span>Total USD Debit</span>
                    <span className="font-mono tabular-nums text-[#0A2A5E]">{formatUSD(totalDebit)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Arrival Estimate</span>
                    <span>{rail === 'WIRE' ? 'Same business day (Fedwire)' : '1–2 business days (ACH)'}</span>
                  </div>
                </div>

                {exceedsFraudThreshold && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Transfers of {formatUSD(settings.fraudAlertThresholdUsd)} or more undergo priority executive compliance verification prior to debit.
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200">
                  <div className="text-xs">
                    <p className="font-semibold text-slate-800">Optional Voice Confirmation</p>
                    <p className="text-slate-500">Verify this transfer verbally via Web Speech.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleVoicePrompt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0A2A5E] hover:bg-slate-50"
                  >
                    {voiceConfirmed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Mic className="w-3.5 h-3.5" />}
                    {listening ? 'Listening...' : voiceConfirmed ? 'Confirmed' : 'Voice Confirm'}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{errorMsg}</div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              {step === 2 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSubmit()}
                    className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {busy ? 'Submitting...' : 'Authorize & Submit Transfer'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-4 py-2 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleNextToReview}
                    className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold"
                  >
                    Review Transfer
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
