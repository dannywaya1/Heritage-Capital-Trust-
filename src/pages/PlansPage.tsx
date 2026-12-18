import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Scale, Sparkles, X } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { ACCOUNT_TIERS, type AccountTierPlan } from '@/data/publicCatalog';
import { formatUSD } from '@/utils/format';

export function PlansPage() {
  const navigate = useNavigate();
  const [depositAmount, setDepositAmount] = useState(100000);
  const [selectedTierModal, setSelectedTierModal] = useState<AccountTierPlan | null>(null);
  const [innerMatrixOpen, setInnerMatrixOpen] = useState(false);

  return (
    <PublicLayout>
      <section className="relative bg-[#06152D] text-white overflow-hidden">
        <img
          src="/src/assets/images/private_wealth_lounge_1797549190464.jpg"
          alt="Heritage Capital Trust Private Wealth Client Suite"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#040E21]/95 via-[#06152D]/82 to-[#06152D]/55"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#D4AF37] mb-3">
            Personal · Premium · Private Mandates
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            Account Tiers Built for Individual &amp; Institutional Liquidity
          </h1>
          <p className="mt-4 text-base text-slate-200 max-w-2xl leading-relaxed">
            Every mandate provides FDIC-eligible USD checking and savings, $0 ACH clearing, and live treasury visibility without hidden spreads.
          </p>
        </div>
      </section>

      {/* Interactive Annual Yield & Fee Estimator */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="hct-liquid-glass rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-md">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4B8F]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              Interactive Treasury Yield Estimator
            </p>
            <h2 className="font-serif text-2xl font-semibold text-slate-900">
              Project 12-Month USD Earnings
            </h2>
            <p className="text-xs text-slate-600">
              Slide to test your planned USD reserve and compare annual savings yield and fee waivers across tiers.
            </p>
          </div>
          <div className="flex-1 max-w-xl space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Planned USD Savings Balance</span>
              <span className="font-mono tabular-nums text-lg font-bold text-[#0A2A5E]">
                {formatUSD(depositAmount)}
              </span>
            </div>
            <input
              type="range"
              min={5000}
              max={2000000}
              step={5000}
              value={depositAmount}
              onChange={(e) => setDepositAmount(Number(e.target.value))}
              className="w-full accent-[#0A2A5E]"
            />
            <div className="grid grid-cols-3 gap-3 text-xs pt-1">
              {ACCOUNT_TIERS.map((t) => {
                const annualYield = (depositAmount * t.apyValue) / 100;
                const waived = depositAmount >= t.waiverBalance;
                return (
                  <div key={t.name} className="p-3 rounded-xl bg-white/75 border border-slate-200/80">
                    <p className="font-semibold text-slate-900">{t.name}</p>
                    <p className="font-mono tabular-nums font-bold text-[#0A2A5E] mt-0.5">
                      +{formatUSD(annualYield)}/yr
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t.name === 'Premium' ? (waived ? '$0 fee (waived)' : '$25/mo fee') : `${t.apyValue}% APY`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Tier Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ACCOUNT_TIERS.map((tier, idx) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className={`hct-card-interactive hct-liquid-sheen rounded-2xl p-6 sm:p-7 flex flex-col justify-between border ${
                tier.highlighted
                  ? 'hct-liquid-glass-dark text-white border-[#D4AF37]/40'
                  : 'hct-liquid-glass text-slate-900'
              }`}
            >
              <div>
                <p className={`text-xs font-medium ${tier.highlighted ? 'text-[#D4AF37]' : 'text-[#1E4B8F]'}`}>
                  {tier.audience}
                </p>
                <h2 className="font-serif text-3xl font-semibold mt-1">{tier.name}</h2>
                <p className={`text-sm font-mono tabular-nums mt-2 ${tier.highlighted ? 'text-slate-200' : 'text-slate-600'}`}>
                  {tier.monthlyFee}
                </p>

                <div
                  className={`my-6 py-4 border-y text-xs space-y-2 ${
                    tier.highlighted ? 'border-white/15 text-slate-200' : 'border-slate-200/70 text-slate-600'
                  }`}
                >
                  <div className="flex justify-between">
                    <span>Savings Yield</span>
                    <span className="font-mono font-semibold">{tier.apy}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Transfer Ceiling</span>
                    <span className="font-mono font-semibold">{tier.dailyLimit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Wire Settlement</span>
                    <span className="font-mono font-semibold">{tier.wireFee}</span>
                  </div>
                </div>

                <ul className="space-y-3 text-sm">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${tier.highlighted ? 'text-[#D4AF37]' : 'text-[#0A2A5E]'}`}
                      />
                      <span className={tier.highlighted ? 'text-slate-100' : 'text-slate-700'}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 space-y-2.5">
                <button
                  type="button"
                  onClick={() => navigate(`/auth/signup?plan=${tier.name}`)}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                    tier.highlighted
                      ? 'hct-gold-gradient text-[#06152D] hover:brightness-105'
                      : 'bg-[#0A2A5E] text-white hover:bg-[#1E4B8F]'
                  }`}
                >
                  Open {tier.name} Account
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTierModal(tier)}
                  className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tier.highlighted
                      ? 'text-slate-200 hover:bg-white/10'
                      : 'text-[#0A2A5E] hover:bg-slate-100/70'
                  }`}
                >
                  Inspect Eligibility &amp; Fee Comparison
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Tier Eligibility Modal + Inner Comparison Matrix Modal */}
      <AnimatePresence>
        {selectedTierModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setInnerMatrixOpen(false);
              setSelectedTierModal(null);
            }}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-lg w-full hct-liquid-modal rounded-2xl overflow-hidden"
            >
              <div className="hct-hero-gradient px-6 py-5 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-[#D4AF37]">{selectedTierModal.minimumDeposit}</p>
                  <h3 className="font-serif text-2xl font-semibold">{selectedTierModal.name} Mandate Eligibility</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close tier modal"
                  onClick={() => {
                    setInnerMatrixOpen(false);
                    setSelectedTierModal(null);
                  }}
                  className="p-1.5 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <ul className="space-y-2.5 text-xs text-slate-800">
                  {selectedTierModal.eligibilityChecklist.map((item) => (
                    <li key={item} className="p-3 rounded-xl hct-liquid-glass flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0A2A5E] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setInnerMatrixOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Compare All 3 Tiers Side-by-Side
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const plan = selectedTierModal.name;
                      setSelectedTierModal(null);
                      navigate(`/auth/signup?plan=${plan}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
                  >
                    Apply for {selectedTierModal.name} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {innerMatrixOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 }}
                    className="absolute inset-0 z-10 hct-liquid-modal p-6 flex flex-col justify-between"
                  >
                    <div className="space-y-4 overflow-y-auto">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h4 className="font-serif text-xl font-semibold text-slate-900">
                          Side-by-Side Fee &amp; Yield Matrix
                        </h4>
                        <button
                          type="button"
                          onClick={() => setInnerMatrixOpen(false)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <table className="w-full text-xs">
                        <thead className="text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="text-left py-2">Tier</th>
                            <th className="text-left py-2">Savings APY</th>
                            <th className="text-left py-2">Daily Wire</th>
                            <th className="text-right py-2">Fee</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ACCOUNT_TIERS.map((t) => (
                            <tr key={t.name}>
                              <td className="py-2.5 font-semibold text-[#0A2A5E]">{t.name}</td>
                              <td className="py-2.5 font-mono">{t.apyValue}%</td>
                              <td className="py-2.5 font-mono">{t.dailyLimit.replace(' USD / day', '')}</td>
                              <td className="py-2.5 text-right font-mono">{t.wireFee}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setInnerMatrixOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Back to Tier Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const plan = selectedTierModal.name;
                          setInnerMatrixOpen(false);
                          setSelectedTierModal(null);
                          navigate(`/auth/signup?plan=${plan}`);
                        }}
                        className="px-4 py-2 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold cursor-pointer"
                      >
                        Select {selectedTierModal.name}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PublicLayout>
  );
}
