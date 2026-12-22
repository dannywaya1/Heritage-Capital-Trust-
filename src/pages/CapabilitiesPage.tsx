import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calculator, Check, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { CAPABILITIES } from '@/data/publicCatalog';
import { useUIStore } from '@/store/useUIStore';
import { calculateMonthlyLoanPayment, formatUSD } from '@/utils/format';

const FILTERS = [
  { id: 'all', label: 'All Capabilities' },
  { id: 'settlement', label: 'USD Settlement & Yield' },
  { id: 'credit', label: 'Credit & Lending' },
  { id: 'cards', label: 'Metallic Cards' },
  { id: 'concierge', label: 'Voice & Client Desk' },
] as const;

export function CapabilitiesPage() {
  const navigate = useNavigate();
  const openFeatureDetail = useUIStore((s) => s.openFeatureDetail);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [principal, setPrincipal] = useState(250000);
  const [termMonths, setTermMonths] = useState(36);
  const [apr, setApr] = useState(5.45);

  const visibleCaps =
    filter === 'all' ? CAPABILITIES : CAPABILITIES.filter((c) => c.category === filter);

  const estMonthly = calculateMonthlyLoanPayment(principal, apr, termMonths);

  return (
    <PublicLayout>
      {/* Architectural Treasury Header Banner */}
      <section className="relative bg-[#06152D] text-white overflow-hidden">
        <img
          src="/src/assets/images/enterprise_wealth_pavilion_1797748453810.jpg"
          alt="Heritage Capital Trust Institutional Treasury Clearing Operations"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#040E21]/95 via-[#06152D]/82 to-[#06152D]/55"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#D4AF37] mb-3">
            Institutional Infrastructure · USD Only
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            Banking Capabilities Engineered for Capital Precision
          </h1>
          <p className="mt-4 text-base text-slate-200 max-w-2xl leading-relaxed">
            Explore our synchronized Fedwire clearing rails, fixed-rate credit facilities, tokenized metallic cards, and 24/7 private client desk.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/auth/signup"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg hct-gold-gradient text-[#06152D] text-sm font-semibold hover:brightness-105 transition-all"
            >
              Open Account <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/plans"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg hct-liquid-glass-dark text-white text-sm font-medium hover:bg-white/15 transition-colors"
            >
              Compare Account Tiers
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive Filter Tabs + Liquid Glass Capability Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter banking capabilities">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0A2A5E] text-white shadow-sm'
                      : 'hct-liquid-glass text-slate-700 hover:text-[#0A2A5E]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-mono text-slate-500">
            Showing {visibleCaps.length} of {CAPABILITIES.length} modules
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleCaps.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <motion.div
                key={cap.num}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="group hct-liquid-glass hct-liquid-sheen hct-card-interactive rounded-2xl p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-xs text-[#1E4B8F] font-semibold">
                      {cap.num}. {cap.sla.split('·')[0].trim()}
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-[#0A2A5E]/10 group-hover:bg-[#0A2A5E] text-[#0A2A5E] group-hover:text-[#D4AF37] transition-colors flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900 mb-2">{cap.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">{cap.summary}</p>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {cap.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#0A2A5E] shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/70 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => openFeatureDetail(cap)}
                    className="text-xs font-semibold text-[#0A2A5E] hover:text-[#1E4B8F] inline-flex items-center gap-1 cursor-pointer"
                  >
                    Inspect SLA &amp; Fees <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(cap.ctaPath)}
                    className="text-xs font-semibold text-[#1E4B8F] hover:underline cursor-pointer"
                  >
                    {cap.ctaLabel}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Interactive Credit & Amortization Modeling Bench */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="hct-liquid-glass-dark rounded-3xl p-6 sm:p-10 text-white grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              <Calculator className="w-4 h-4" />
              <span>Interactive Credit Modeler</span>
            </div>
            <h2 className="font-serif text-3xl font-semibold">Estimate Your Fixed-Rate USD Facility</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Model monthly principal and interest obligations prior to submitting your underwriting package inside your client portal.
            </p>
            <div className="pt-2 flex items-center gap-2 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>Zero prepayment penalties · Atomic USD checking disbursement</span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Facility Principal</span>
                  <span className="font-mono font-semibold text-[#D4AF37]">{formatUSD(principal)}</span>
                </div>
                <input
                  type="range"
                  min={10000}
                  max={2500000}
                  step={10000}
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  className="w-full accent-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Repayment Term</label>
                <div className="grid grid-cols-4 gap-2">
                  {[12, 24, 36, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTermMonths(m)}
                      className={`py-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                        termMonths === m
                          ? 'bg-[#D4AF37] text-[#06152D]'
                          : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Facility Program</label>
                <select
                  value={apr}
                  onChange={(e) => setApr(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#06152D] border border-white/20 text-xs text-white"
                >
                  <option value={5.45}>Private Credit Line (5.45% APR)</option>
                  <option value={5.85}>Mortgage Refinance (5.85% APR)</option>
                  <option value={6.75}>Personal Term Loan (6.75% APR)</option>
                  <option value={7.25}>Commercial Bridge Facility (7.25% APR)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col justify-between bg-[#040E21]/80 border border-white/15 rounded-xl p-5">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Estimated Monthly Payment</p>
                <p className="font-mono tabular-nums text-3xl font-bold text-[#F3D878] mt-1">
                  {formatUSD(estMonthly)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {termMonths} monthly installments at {apr.toFixed(2)}% fixed APR
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/auth/signup?plan=Private')}
                className="mt-6 w-full py-2.5 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold hover:brightness-105 cursor-pointer"
              >
                Begin Credit Underwriting
              </button>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
