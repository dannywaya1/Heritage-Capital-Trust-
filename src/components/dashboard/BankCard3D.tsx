import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { Eye, EyeOff, RotateCw, ShieldCheck, Copy, Check } from 'lucide-react';
import { deriveCardCvv, formatUSD, maskCardPan } from '@/utils/format';
import type { VirtualCard } from '@/types/banking';

interface BankCard3DProps {
  card: VirtualCard;
  revealed: boolean;
  onToggleReveal?: () => void;
  onCopyPan?: (fullPan: string) => void;
  compact?: boolean;
}

export function BankCard3D({
  card,
  revealed,
  onToggleReveal,
  onCopyPan,
  compact = false,
}: BankCard3DProps) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(35);

  const tiltX = useSpring(rotateXRaw, { stiffness: 210, damping: 22 });
  const tiltY = useSpring(rotateYRaw, { stiffness: 210, damping: 22 });

  const isCredit = card.cardType === 'credit';
  const isFrozen = card.status === 'frozen';
  const resolvedType: 'debit' | 'credit' = isCredit ? 'credit' : 'debit';
  const displayPan = maskCardPan(card.last4, resolvedType, !revealed);
  const fullPan = maskCardPan(card.last4, resolvedType, false);
  const cvv = deriveCardCvv(card.id, card.last4);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rotateXRaw.set((0.5 - py) * 14);
    rotateYRaw.set((px - 0.5) * 16);
    glareX.set(Math.round(px * 100));
    glareY.set(Math.round(py * 100));
  };

  const handlePointerLeave = () => {
    rotateXRaw.set(0);
    rotateYRaw.set(0);
    glareX.set(50);
    glareY.set(35);
  };

  const handleCopy = () => {
    if (!onCopyPan) return;
    onCopyPan(fullPan);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-3 select-none">
      {/* 3D Perspective Stage */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ perspective: '1200px' }}
        className="w-full"
      >
        <motion.div
          style={{
            transformStyle: 'preserve-3d',
            rotateX: shouldReduceMotion ? 0 : tiltX,
            rotateY: shouldReduceMotion ? 0 : tiltY,
          }}
          className="relative w-full"
        >
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 170, damping: 20 }
            }
            style={{ transformStyle: 'preserve-3d' }}
            className={`relative w-full rounded-2xl shadow-[0_22px_45px_-16px_rgba(6,21,45,0.55)] ${
              compact ? 'aspect-[1.62/1]' : 'aspect-[1.586/1]'
            }`}
          >
            {/* FRONT FACE */}
            <div
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
              className={`absolute inset-0 rounded-2xl overflow-hidden border p-5 sm:p-6 flex flex-col justify-between text-white ${
                isFrozen
                  ? 'bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 border-slate-500/60'
                  : isCredit
                  ? 'bg-gradient-to-br from-[#040D1E] via-[#0A2A5E] to-[#123A7A] border-[#D4AF37]/50'
                  : 'bg-gradient-to-br from-[#081C3E] via-[#133B78] to-[#06152D] border-[#D4AF37]/35'
              }`}
            >
              {/* Brushed Metallic Sheen + Geometric Watermark */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-30"
                style={{
                  background:
                    'radial-gradient(circle at 82% 18%, rgba(212,175,55,0.34), transparent 52%), linear-gradient(125deg, rgba(255,255,255,0.12) 0%, transparent 42%, rgba(212,175,55,0.08) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -bottom-12 w-48 h-48 rounded-full border border-[#D4AF37]/15"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -bottom-4 w-32 h-32 rounded-full border border-white/10"
              />

              {/* Top Header Row */}
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#D4AF37]" aria-hidden="true" />
                    <span className="font-serif text-base sm:text-lg font-semibold tracking-wide text-[#F3D878]">
                      Heritage {card.tier}
                    </span>
                  </div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-slate-300 mt-0.5">
                    {isCredit ? 'Private Credit Facility' : 'USD Treasury Debit'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {/* NFC Contactless Symbol */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="w-5 h-5 text-slate-200/80"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  >
                    <path d="M8.5 16.5a6.5 6.5 0 0 1 0-9" />
                    <path d="M12 18.5a10 10 0 0 1 0-13" />
                    <path d="M15.5 20.5a13.5 13.5 0 0 1 0-17" />
                  </svg>
                  <span
                    className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border ${
                      isFrozen
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                        : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {isFrozen ? 'Frozen' : 'Active'}
                  </span>
                </div>
              </div>

              {/* EMV Smart Chip + Limit Line */}
              <div className="relative flex items-center justify-between my-1">
                {/* Brushed Gold EMV Chip */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 48 36"
                  className="w-11 h-8 sm:w-12 sm:h-9 drop-shadow-sm"
                >
                  <defs>
                    <linearGradient id={`chipGold-${card.id}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#F5DE8A" />
                      <stop offset="50%" stopColor="#D4AF37" />
                      <stop offset="100%" stopColor="#9C7817" />
                    </linearGradient>
                  </defs>
                  <rect x="1" y="1" width="46" height="34" rx="6" fill={`url(#chipGold-${card.id})`} stroke="#7C5E0F" strokeWidth="1" />
                  <path d="M1 12h15M32 12h15M1 24h15M32 24h15M16 1v34M32 1v34M16 18h16" stroke="#7C5E0F" strokeWidth="1" fill="none" />
                </svg>

                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-slate-300/80">
                    {isCredit ? 'Credit Limit' : 'Monthly Ceiling'}
                  </p>
                  <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#F3D878]">
                    {formatUSD(card.monthlyLimit)}
                  </p>
                </div>
              </div>

              {/* 16-Digit Card Number */}
              <div className="relative">
                <p className="font-mono tabular-nums text-base sm:text-xl tracking-[0.16em] text-white drop-shadow-sm">
                  {displayPan}
                </p>
              </div>

              {/* Cardholder & Expiry Row */}
              <div className="relative flex items-end justify-between gap-3 pt-1">
                <div className="min-w-0">
                  <p className="text-[9px] uppercase tracking-[0.18em] text-slate-300/80">Cardholder</p>
                  <p className="font-mono text-xs sm:text-sm font-semibold tracking-wider text-white truncate mt-0.5">
                    {card.cardholderName}
                  </p>
                </div>
                <div className="flex items-end gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-slate-300/80">Valid Thru</p>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-white mt-0.5">{card.expiry}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-serif italic text-base sm:text-lg font-bold tracking-wider text-white/95">
                      VISA
                    </span>
                    <p className="text-[8px] uppercase tracking-[0.2em] text-[#D4AF37] -mt-1">Infinite</p>
                  </div>
                </div>
              </div>
            </div>

            {/* BACK FACE */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className={`absolute inset-0 rounded-2xl overflow-hidden border flex flex-col justify-between text-white ${
                isFrozen
                  ? 'bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 border-slate-500/60'
                  : 'bg-gradient-to-br from-[#040D1E] via-[#09234E] to-[#06152D] border-[#D4AF37]/45'
              }`}
            >
              <div>
                <div className="px-5 pt-3 pb-1.5 flex items-center justify-between text-[9px] font-mono text-slate-300/80">
                  <span>HERITAGE CAPITAL TRUST N.A. · NEW YORK</span>
                  <span>PRIVATE CUSTODY</span>
                </div>
                {/* Magnetic Stripe */}
                <div className="w-full h-9 sm:h-11 bg-[#020611] border-y border-white/10" />
              </div>

              {/* Signature & CVV Strip */}
              <div className="px-5 sm:px-6 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-9 bg-slate-100 rounded-l px-3 flex items-center justify-between text-slate-800">
                    <span className="font-serif italic text-xs text-slate-600 truncate pr-2">
                      {card.cardholderName}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400 uppercase">Authorized</span>
                  </div>
                  <div className="w-16 h-9 bg-[#F3D878] text-[#06152D] rounded-r flex flex-col items-center justify-center">
                    <span className="text-[8px] font-bold uppercase tracking-wider leading-none">CVV</span>
                    <span className="font-mono text-xs font-bold mt-0.5">{revealed ? cvv : '•••'}</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-300 leading-snug">
                  Electronic Use Only · ABA Fedwire 021000021 · 24/7 Private Concierge +1 (800) 555-0194
                </p>
              </div>

              {/* Back Footer */}
              <div className="px-5 sm:px-6 pb-4 flex items-center justify-between text-[10px] font-mono text-slate-300">
                <span className="inline-flex items-center gap-1.5 text-[#D4AF37]">
                  <ShieldCheck className="w-3.5 h-3.5" /> EMV 256-bit Chip Protected
                </span>
                <span>*{card.last4}</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Interactive Card Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#0A2A5E]" />
            {flipped ? 'Show Front' : 'Flip Card (CVV)'}
          </button>

          {onToggleReveal && (
            <button
              type="button"
              onClick={onToggleReveal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {revealed ? 'Mask Details' : 'Reveal Details'}
            </button>
          )}
        </div>

        {onCopyPan && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : `Copy *${card.last4}`}
          </button>
        )}
      </div>
    </div>
  );
}
