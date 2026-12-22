import { useState } from 'react';
import { reauthenticateWithPopup } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import { CreditCard, KeyRound, Lock, Plus, ShieldCheck, Unlock, X } from 'lucide-react';
import { auth, googleProvider } from '@/services/firebase/config';
import { apiRequest } from '@/services/api/portalApi';
import { issueVirtualCard, updateCardSettings } from '@/services/firebase/bankingService';
import { BankCard3D } from '@/components/dashboard/BankCard3D';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { formatUSD } from '@/utils/format';

export function CardsPage() {
  const userProfile = useAuthStore((s) => s.userProfile);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const setSessionAuth = useAuthStore((s) => s.setSessionAuth);
  const cards = useBankingStore((s) => s.cards);
  const addToast = useUIStore((s) => s.addToast);

  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [reauthCardId, setReauthCardId] = useState<string | null>(null);
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthError, setReauthError] = useState('');
  const [reauthBusy, setReauthBusy] = useState(false);

  const [issueOpen, setIssueOpen] = useState(false);
  const [cardType, setCardType] = useState<'debit' | 'credit'>('credit');
  const [dailyLimit, setDailyLimit] = useState('25000');
  const [monthlyLimit, setMonthlyLimit] = useState('100000');
  const [busy, setBusy] = useState(false);

  const accounts = userProfile?.accounts || [];

  const unlockCardFor30s = (cardId: string) => {
    setRevealedCardId(cardId);
    addToast({
      title: 'Card Credentials Unlocked',
      description: 'Card number & CVV will mask automatically after 30 seconds.',
      variant: 'info',
    });
    window.setTimeout(() => {
      setRevealedCardId((cur) => (cur === cardId ? null : cur));
    }, 30000);
  };

  const handleRevealPan = async (cardId: string) => {
    if (revealedCardId === cardId) {
      setRevealedCardId(null);
      return;
    }
    const currentUser = auth.currentUser;
    if (currentUser && !sessionToken) {
      try {
        const usesGoogle = currentUser.providerData.some((p) => p.providerId === 'google.com');
        if (usesGoogle) {
          await reauthenticateWithPopup(currentUser, googleProvider);
          unlockCardFor30s(cardId);
          return;
        }
      } catch {
        addToast({
          title: 'Re-Authentication Required',
          description: 'Confirm your identity to reveal card PAN and CVV.',
          variant: 'error',
        });
        return;
      }
    }

    // For backend credential-authenticated accounts (and email sessions), prompt clean modal password verification
    setReauthPassword('');
    setReauthError('');
    setReauthCardId(cardId);
  };

  const handleVerifyPasswordForPan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !reauthCardId) return;
    setReauthBusy(true);
    setReauthError('');
    try {
      const res = await apiRequest<{ token?: string }>('/api/auth/login', {
        method: 'POST',
        body: {
          identifier: userProfile.email,
          password: reauthPassword,
          rememberMe: true,
        },
      });
      if (res.token) {
        setSessionAuth(res.token, true);
      }
      const targetId = reauthCardId;
      setReauthCardId(null);
      setReauthPassword('');
      unlockCardFor30s(targetId);
    } catch (err) {
      setReauthError(err instanceof Error ? err.message : 'Password verification failed.');
    } finally {
      setReauthBusy(false);
    }
  };

  const handleCopyPan = async (fullPan: string, last4: string) => {
    await navigator.clipboard.writeText(fullPan.replace(/\s+/g, ''));
    addToast({
      title: 'Card Number Copied',
      description: `Card ending in *${last4} copied to clipboard.`,
      variant: 'info',
    });
  };

  const handleIssueCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || !accounts[0]) return;
    setBusy(true);
    try {
      await issueVirtualCard({
        user: userProfile,
        accountId: accounts[0].accountId,
        cardType,
        tier: userProfile.tier || 'Private',
        dailyLimit: Number(dailyLimit) || 10000,
        monthlyLimit: Number(monthlyLimit) || 50000,
      });
      addToast({
        title: `${cardType === 'credit' ? 'Private Credit' : 'Virtual Debit'} Card Issued`,
        description: 'Ready for immediate USD commercial use.',
        variant: 'success',
      });
      setIssueOpen(false);
    } catch (err) {
      addToast({
        title: 'Issuance Failed',
        description: err instanceof Error ? err.message : 'Error.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">
            Virtual &amp; Private Client Cards
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Interactive 3D metallic cards with front/back security view, instant freeze controls, and PAN masking.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIssueOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#D4AF37]" /> Issue New Card
        </button>
      </div>

      {cards.length === 0 ? (
        <div className="hct-liquid-glass rounded-2xl p-10 text-center space-y-3">
          <CreditCard className="w-8 h-8 text-[#0A2A5E] mx-auto" />
          <p className="text-sm text-slate-600">No active cards issued yet.</p>
          <button
            type="button"
            onClick={() => setIssueOpen(true)}
            className="px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
          >
            Issue First Virtual Card
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {cards.map((card, idx) => {
            const isRevealed = revealedCardId === card.id;
            const isFrozen = card.status === 'frozen';
            const spent = Number(card.spentMonth || 0);
            const limit = Math.max(1, Number(card.monthlyLimit || 1));
            const utilPct = Math.min(100, Math.round((spent / limit) * 100));

            return (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className="hct-liquid-glass hct-card-interactive rounded-2xl p-5 sm:p-6 space-y-5 hover:border-[#1E4B8F]/40"
              >
                {/* Interactive 3D Card */}
                <BankCard3D
                  card={card}
                  revealed={isRevealed}
                  onToggleReveal={() => void handleRevealPan(card.id)}
                  onCopyPan={(fullPan) => void handleCopyPan(fullPan, card.last4)}
                  showTapSimulation
                />

                {/* Card Controls & Utilization */}
                <div className="pt-4 border-t border-slate-200/70 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        {card.cardType === 'credit' ? 'Credit Limit Utilization' : 'Monthly Spend Utilization'}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatUSD(spent)} / {formatUSD(card.monthlyLimit)} ({utilPct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200/75 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0A2A5E] to-[#D4AF37] transition-all duration-300"
                        style={{ width: `${Math.max(utilPct, spent > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-end">
                    <div>
                      <label className="block text-slate-600 mb-1">Daily USD Spend Ceiling</label>
                      <select
                        value={card.dailyLimit}
                        onChange={(e) => {
                          const nextLim = Number(e.target.value);
                          void updateCardSettings(card.id, { dailyLimit: nextLim });
                          addToast({
                            title: 'Spend Ceiling Updated',
                            description: `Daily USD limit for *${card.last4} set to ${formatUSD(nextLim)}.`,
                            variant: 'info',
                          });
                        }}
                        className="w-full px-3 py-2 min-h-[40px] border border-slate-300 rounded-lg font-mono bg-white/85"
                      >
                        {[2500, 5000, 10000, 15000, 25000, 50000, 100000, 250000].map((v) => (
                          <option key={v} value={v}>
                            {formatUSD(v)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const nextStatus = isFrozen ? 'active' : 'frozen';
                        void updateCardSettings(card.id, { status: nextStatus });
                        addToast({
                          title: nextStatus === 'frozen' ? 'Card Frozen' : 'Card Reactivated',
                          description: `Card ending in *${card.last4} is now ${nextStatus}.`,
                          variant: nextStatus === 'frozen' ? 'info' : 'success',
                        });
                      }}
                      className={`hct-tap-spring inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isFrozen
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'border border-rose-200 bg-white/80 text-rose-700 hover:bg-rose-50'
                      }`}
                    >
                      {isFrozen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {isFrozen ? 'Unfreeze Card' : 'Freeze Card'}
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Credential Re-Authentication Modal for PAN/CVV Reveal */}
      <AnimatePresence>
        {reauthCardId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReauthCardId(null)}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-sm w-full hct-liquid-modal rounded-2xl overflow-hidden"
            >
              <div className="hct-hero-gradient px-5 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif text-lg font-semibold">Verify Identity to Reveal PAN</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close security modal"
                  onClick={() => setReauthCardId(null)}
                  className="p-1 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleVerifyPasswordForPan(e)} className="p-5 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Enter your portal password for <span className="font-semibold text-slate-900">{userProfile?.email}</span> to unmask the 16-digit card number and CVV for 30 seconds.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Portal Password</label>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/85 rounded-lg"
                  />
                </div>
                {reauthError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                    {reauthError}
                  </p>
                )}
                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setReauthCardId(null)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reauthBusy}
                    className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] disabled:opacity-60 cursor-pointer"
                  >
                    {reauthBusy ? 'Verifying...' : 'Unlock for 30s'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Issue New Card Modal */}
      <AnimatePresence>
        {issueOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIssueOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-md w-full hct-liquid-modal rounded-2xl overflow-hidden"
            >
              <div className="hct-hero-gradient px-6 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-serif text-xl font-semibold">Issue New Private Card</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setIssueOpen(false)}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleIssueCard(e)} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Card Type</label>
                  <select
                    value={cardType}
                    onChange={(e) => setCardType(e.target.value as 'debit' | 'credit')}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white/85"
                  >
                    <option value="credit">Private Credit Card</option>
                    <option value="debit">USD Treasury Debit Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Daily Spend Ceiling (USD)
                  </label>
                  <input
                    type="number"
                    min="500"
                    max="1000000"
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/85 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {cardType === 'credit' ? 'Credit Limit (USD)' : 'Monthly Spend Ceiling (USD)'}
                  </label>
                  <input
                    type="number"
                    min="1000"
                    max="5000000"
                    value={monthlyLimit}
                    onChange={(e) => setMonthlyLimit(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/85 rounded-lg font-mono"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIssueOpen(false)}
                    className="px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2.5 min-h-[40px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer"
                  >
                    {busy ? 'Issuing...' : 'Issue Card Now'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
