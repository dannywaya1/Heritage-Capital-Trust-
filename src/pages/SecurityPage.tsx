import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, FileText, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { useUIStore } from '@/store/useUIStore';

const KYC_CHECKLIST = [
  'Primary government-issued photo ID (Passport or State ID)',
  'Residential or institutional beneficial owner domicile address',
  'Verified primary email address and TOTP hardware/app 2FA option',
  'Initial USD tier selection and compliance attestation',
];

export function SecurityPage() {
  const openModal = useUIStore((s) => s.openModal);
  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [innerProtocolOpen, setInnerProtocolOpen] = useState(false);

  return (
    <PublicLayout>
      <section className="relative bg-[#06152D] text-white overflow-hidden">
        <img
          src="/src/assets/images/custody_security_vault_1797549190697.jpg"
          alt="Heritage Capital Trust Custody Security Architecture Atrium"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#040E21]/95 via-[#06152D]/84 to-[#06152D]/50"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#D4AF37] mb-3">
            ISO 27001 · SOC 2 Type II · FDIC Custody
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            Zero-Trust Custody Governance Without Operational Friction
          </h1>
          <p className="mt-4 text-base text-slate-200 max-w-2xl leading-relaxed">
            Every wire release, credit approval, card credential reveal, and profile update is enforced by server-authoritative controls and append-only audit trails.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openModal('whitepaper')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg hct-gold-gradient text-[#06152D] text-sm font-semibold cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Read Security Whitepaper
            </button>
            <button
              type="button"
              onClick={() => setKycModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg hct-liquid-glass-dark text-white text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer"
            >
              Inspect KYC Verification Flow
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Lock,
              title: '256-Bit TLS & Session Lock',
              body: 'Encrypted client-to-custody channels with automatic 15-minute idle lock warning and credential verification.',
            },
            {
              icon: KeyRound,
              title: 'TOTP 2FA & PAN Re-Auth',
              body: 'Two-factor authentication readiness plus live credential re-verification before revealing full card PAN or CVV.',
            },
            {
              icon: ShieldCheck,
              title: 'Threshold Anomaly Gating',
              body: 'High-value transfers exceeding compliance risk thresholds are automatically routed into executive dual-control review.',
            },
            {
              icon: CheckCircle2,
              title: 'Append-Only Audit Ledger',
              body: 'Every administrative action records actor identity, timestamp, and exact before/after state transitions.',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className="hct-liquid-glass hct-liquid-sheen hct-card-interactive rounded-2xl p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0A2A5E]/10 text-[#0A2A5E] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-serif text-xl font-semibold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{item.body}</p>
              </motion.div>
            );
          })}
        </div>

        <div className="hct-liquid-glass rounded-3xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 h-64 rounded-2xl overflow-hidden border border-slate-200">
            <img
              src="/src/assets/images/wealth_advisory_suite_1797527857540.jpg"
              alt="Heritage Capital Trust Compliance Review Desk"
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold text-[#1E4B8F]">Dual-Control Settlement Architecture</p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900">
              How Every USD Dollar Is Protected
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Unlike retail fintech wrappers, Heritage Capital Trust isolates customer submission endpoints from ledger settlement commits. Transfers and loan requests enter an atomic compliance queue verified against daily thresholds and live account liquidity before final posting.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => openModal('whitepaper')}
                className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer"
              >
                Open Whitepaper &amp; Control Matrix
              </button>
              <Link
                to="/auth/signup"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Start KYC Onboarding <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* KYC Verification Flow Modal + Inner Compliance Retention Protocol Modal */}
      <AnimatePresence>
        {kycModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setInnerProtocolOpen(false);
              setKycModalOpen(false);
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
              <div className="hct-hero-gradient px-6 py-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-mono text-[#D4AF37]">AML / BSA ONBOARDING</p>
                  <h3 className="font-serif text-xl font-semibold">Six-Step KYC Verification Standard</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close KYC modal"
                  onClick={() => {
                    setInnerProtocolOpen(false);
                    setKycModalOpen(false);
                  }}
                  className="p-1.5 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Every Heritage Capital Trust account completes identity verification prior to receiving live Fedwire and ACH coordinates.
                </p>
                <ul className="space-y-2.5 text-xs text-slate-800">
                  {KYC_CHECKLIST.map((item) => (
                    <li key={item} className="p-3 rounded-xl hct-liquid-glass flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#0A2A5E] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 flex items-center justify-between border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setInnerProtocolOpen(true)}
                    className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                  >
                    Inspect Document Retention Policy
                  </button>
                  <Link
                    to="/auth/signup"
                    onClick={() => setKycModalOpen(false)}
                    className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
                  >
                    Open KYC Application
                  </Link>
                </div>
              </div>

              <AnimatePresence>
                {innerProtocolOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute inset-0 z-10 hct-liquid-modal p-6 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h4 className="font-serif text-xl font-semibold text-slate-900">
                          Document Retention &amp; Privacy Standard
                        </h4>
                        <button
                          type="button"
                          onClick={() => setInnerProtocolOpen(false)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Identity artifacts are isolated inside segregated custody storage accessible exclusively to authorized Heritage Capital Trust compliance personnel during active statutory retention windows.
                      </p>
                      <div className="p-3.5 rounded-xl hct-liquid-glass text-xs space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Verification Turnaround</span>
                          <span className="font-mono font-semibold text-[#0A2A5E]">Real-Time Compliance Desk</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Encryption Standard</span>
                          <span className="font-mono font-semibold text-slate-900">AES-256 + TLS 1.3</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setInnerProtocolOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Back to Checklist
                      </button>
                      <Link
                        to="/auth/signup"
                        onClick={() => setKycModalOpen(false)}
                        className="px-4 py-2 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold"
                      >
                        Begin Application
                      </Link>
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
