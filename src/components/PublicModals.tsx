import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, FileCheck2, Lock, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { CAPABILITIES } from '@/data/publicCatalog';
import { useUIStore } from '@/store/useUIStore';

const CONTROL_MATRIX = [
  {
    control: 'Transport & Session Cryptography',
    standard: 'TLS 1.3 / 256-Bit AES',
    enforcement: 'Enforced across all client, mobile, and administrative channels with automatic 15-minute idle lock.',
  },
  {
    control: 'Dual-Control Settlement Thresholding',
    standard: 'Automated Compliance Hold',
    enforcement: 'Transfers exceeding configurable risk thresholds pause in compliance queue for executive review.',
  },
  {
    control: 'Zero-Trust Ledger Atomicity',
    standard: 'Server-Authoritative Commits',
    enforcement: 'Client sessions cannot mutate balances directly; all debits and disbursements verify cleared funds server-side.',
  },
  {
    control: 'Card PAN & CVV Protection',
    standard: 'Re-Authentication + 30s Timer',
    enforcement: 'Unmasking card credentials triggers live identity verification and automatically masks after 30 seconds.',
  },
  {
    control: 'Immutable Audit Trail',
    standard: 'ISO 27001 / SOC 2 Type II',
    enforcement: 'Append-only audit records log actor identity, before/after USD balances, and timestamp for every action.',
  },
];

export function PublicModals() {
  const navigate = useNavigate();
  const activeModal = useUIStore((s) => s.activeModal);
  const selectedFeature = useUIStore((s) => s.selectedFeature);
  const closeModal = useUIStore((s) => s.closeModal);

  // Inner modals nested inside Capability Detail & Security Whitepaper modals
  const [innerSpecOpen, setInnerSpecOpen] = useState(false);
  const [innerAuditOpen, setInnerAuditOpen] = useState(false);

  const matchedCap = selectedFeature
    ? CAPABILITIES.find((c) => c.title === selectedFeature.title)
    : undefined;

  const handleClosePrimary = () => {
    setInnerSpecOpen(false);
    setInnerAuditOpen(false);
    closeModal();
  };

  return (
    <>
      {/* Capability Detail Modal + Inner Clearing & Fee Spec Modal */}
      <AnimatePresence>
        {activeModal === 'featureDetail' && selectedFeature && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClosePrimary}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-lg w-full hct-liquid-modal rounded-2xl overflow-hidden"
            >
              <div className="hct-hero-gradient px-6 py-5 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#D4AF37] font-mono">{selectedFeature.sla}</p>
                  <h3 className="font-serif text-2xl font-semibold mt-0.5">{selectedFeature.title}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close capability detail modal"
                  onClick={handleClosePrimary}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <p className="text-sm text-slate-600 leading-relaxed">{selectedFeature.summary}</p>
                <ul className="space-y-2.5 text-sm text-slate-800">
                  {selectedFeature.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0A2A5E] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  {matchedCap && (
                    <button
                      type="button"
                      onClick={() => setInnerSpecOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white/80 hover:bg-white text-xs font-semibold text-[#0A2A5E] transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Inspect SLA &amp; Fee Matrix
                    </button>
                  )}

                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={handleClosePrimary}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const path = selectedFeature.ctaPath;
                        handleClosePrimary();
                        navigate(path);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold cursor-pointer"
                    >
                      {selectedFeature.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Inner Modal: Detailed Operational Parameters */}
              <AnimatePresence>
                {innerSpecOpen && matchedCap && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 }}
                    transition={{ duration: 0.18 }}
                    className="absolute inset-0 z-10 hct-liquid-modal flex flex-col justify-between"
                  >
                    <div className="bg-[#06152D] px-6 py-4 text-white flex items-center justify-between border-b border-white/10">
                      <div>
                        <p className="text-[11px] font-mono text-[#D4AF37] uppercase tracking-wider">
                          Technical Clearing Specification
                        </p>
                        <h4 className="font-serif text-xl font-semibold mt-0.5">{matchedCap.title} Matrix</h4>
                      </div>
                      <button
                        type="button"
                        aria-label="Close inner specification modal"
                        onClick={() => setInnerSpecOpen(false)}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-6 space-y-3 overflow-y-auto flex-1">
                      {matchedCap.specs.map((row) => (
                        <div
                          key={row.label}
                          className="p-3.5 rounded-xl hct-liquid-glass flex items-center justify-between gap-4 text-xs"
                        >
                          <span className="text-slate-600 font-medium">{row.label}</span>
                          <span className="font-mono font-semibold text-[#0A2A5E] text-right">{row.value}</span>
                        </div>
                      ))}
                      <p className="text-[11px] text-slate-500 pt-2 leading-relaxed">
                        All operational parameters are denominated in United States Dollars (USD) and enforced automatically by Heritage Capital Trust settlement controls.
                      </p>
                    </div>

                    <div className="px-6 py-4 border-t border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setInnerSpecOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Back to Overview
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const path = selectedFeature.ctaPath;
                          handleClosePrimary();
                          navigate(path);
                        }}
                        className="px-4 py-2 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold cursor-pointer"
                      >
                        Proceed to Enrollment
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Security Whitepaper Modal + Inner Compliance Control Matrix Modal */}
      <AnimatePresence>
        {activeModal === 'whitepaper' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClosePrimary}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl w-full hct-liquid-modal rounded-2xl overflow-hidden max-h-[88vh] flex flex-col"
            >
              <div className="hct-hero-gradient px-6 py-5 text-white flex items-center justify-between shrink-0">
                <div>
                  <p className="text-xs text-[#D4AF37]">ISO 27001 · SOC 2 Type II Architecture</p>
                  <h3 className="font-serif text-2xl font-semibold">
                    Heritage Capital Trust Security Whitepaper
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close whitepaper modal"
                  onClick={handleClosePrimary}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-700 leading-relaxed">
                <div className="p-4 rounded-xl hct-liquid-glass flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#0A2A5E] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-1">1. Zero-Trust Ledger Authorization</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Customer accounts cannot modify balances or ledger statuses directly. Every outgoing wire, ACH transfer, or credit facility request enters a segregated verification queue governed by server-validated rules and atomic multi-document commits.
                    </p>
                  </div>
                </div>
                <div className="p-4 rounded-xl hct-liquid-glass flex items-start gap-3">
                  <Lock className="w-5 h-5 text-[#0A2A5E] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-slate-900 mb-1">2. Cryptographic Transport &amp; Identity</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      All client-to-custody communications enforce 256-bit TLS encryption, verified email identity assertions, optional TOTP two-factor enrollment, and automated 15-minute inactivity session termination.
                    </p>
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 mb-1">3. Automated Anomaly &amp; Threshold Monitoring</h4>
                  <p className="text-xs text-slate-600">
                    Transactions meeting or exceeding institutional risk thresholds are automatically flagged for dual-control compliance review before funds settle.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 mb-1">4. Immutable Executive Audit Trail</h4>
                  <p className="text-xs text-slate-600">
                    Every administrative approval, decline, account adjustment, refund, and policy change writes an append-only record to the audit ledger capturing actor identity, timestamp, and before/after state.
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200/80 flex flex-wrap justify-between items-center gap-3 bg-slate-50/75 shrink-0">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setInnerAuditOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Inspect Control Matrix
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Print / Save PDF
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleClosePrimary}
                  className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-medium cursor-pointer"
                >
                  Close Whitepaper
                </button>
              </div>

              {/* Inner Modal: Audited Control Specifications */}
              <AnimatePresence>
                {innerAuditOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 }}
                    transition={{ duration: 0.18 }}
                    className="absolute inset-0 z-10 hct-liquid-modal flex flex-col"
                  >
                    <div className="bg-[#06152D] px-6 py-4 text-white flex items-center justify-between shrink-0 border-b border-white/10">
                      <div>
                        <p className="text-[11px] font-mono text-[#D4AF37]">INTERNAL AUDIT SCHEDULE</p>
                        <h4 className="font-serif text-xl font-semibold">Verified Custody Control Matrix</h4>
                      </div>
                      <button
                        type="button"
                        aria-label="Close control matrix"
                        onClick={() => setInnerAuditOpen(false)}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-6 overflow-y-auto space-y-3 flex-1">
                      {CONTROL_MATRIX.map((row) => (
                        <div key={row.control} className="p-4 rounded-xl hct-liquid-glass space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">{row.control}</span>
                            <span className="font-mono text-[11px] font-semibold text-[#1E4B8F]">{row.standard}</span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{row.enforcement}</p>
                        </div>
                      ))}
                    </div>
                    <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/75 flex items-center justify-between shrink-0">
                      <button
                        type="button"
                        onClick={() => setInnerAuditOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Return to Whitepaper
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleClosePrimary();
                          navigate('/security');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
                      >
                        Open Full Security Center
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
