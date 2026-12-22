import { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Radio,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';
import { deriveCardCvv, formatUSD, maskCardPan } from '@/utils/format';
import { playCardFlipFx } from '@/utils/voice';
import type { VirtualCard } from '@/types/banking';

export type CardFinishPreset = 'obsidian' | 'sovereign_gold' | 'sapphire_platinum';

interface BankCard3DProps {
  card: VirtualCard;
  revealed: boolean;
  onToggleReveal?: () => void;
  onCopyPan?: (fullPan: string) => void;
  compact?: boolean;
  finish?: CardFinishPreset;
  onChangeFinish?: (finish: CardFinishPreset) => void;
  showTapSimulation?: boolean;
}

const FINISH_STYLES: Record<
  CardFinishPreset,
  {
    label: string;
    frontBg: string;
    backBg: string;
    border: string;
    accentText: string;
    ringStroke: string;
  }
> = {
  obsidian: {
    label: 'Obsidian Titanium',
    frontBg: 'bg-gradient-to-br from-[#050811] via-[#0F1B33] to-[#1A2D54]',
    backBg: 'bg-gradient-to-br from-[#050811] via-[#0A162B] to-[#060C1A]',
    border: 'border-[#D4AF37]/55',
    accentText: 'text-[#F3D878]',
    ringStroke: 'border-[#D4AF37]/20',
  },
  sovereign_gold: {
    label: 'Sovereign Bullion',
    frontBg: 'bg-gradient-to-br from-[#1C1406] via-[#4A350C] to-[#231907]',
    backBg: 'bg-gradient-to-br from-[#171005] via-[#362709] to-[#140E04]',
    border: 'border-[#F3D878]/65',
    accentText: 'text-[#FCE8A6]',
    ringStroke: 'border-[#F3D878]/25',
  },
  sapphire_platinum: {
    label: 'Treasury Sapphire',
    frontBg: 'bg-gradient-to-br from-[#071A3C] via-[#133B78] to-[#09204A]',
    backBg: 'bg-gradient-to-br from-[#06152D] via-[#0E2E63] to-[#06152D]',
    border: 'border-sky-300/45',
    accentText: 'text-sky-200',
    ringStroke: 'border-sky-300/20',
  },
};

export function BankCard3D({
  card,
  revealed,
  onToggleReveal,
  onCopyPan,
  compact = false,
  finish,
  onChangeFinish,
  showTapSimulation = false,
}: BankCard3DProps) {
  const shouldReduceMotion = useReducedMotion();
  const addToast = useUIStore((s) => s.addToast);
  const containerRef = useRef<HTMLDivElement>(null);

  const isCredit = card.cardType === 'credit';
  const defaultFinish: CardFinishPreset = isCredit ? 'obsidian' : 'sapphire_platinum';
  const [localFinish, setLocalFinish] = useState<CardFinishPreset>(finish || defaultFinish);
  const activeFinish = finish || localFinish;
  const theme = FINISH_STYLES[activeFinish];

  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nfcPulse, setNfcPulse] = useState(0);

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(35);

  const tiltX = useSpring(rotateXRaw, { stiffness: 220, damping: 22 });
  const tiltY = useSpring(rotateYRaw, { stiffness: 220, damping: 22 });
  const glareGrad = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.28) 0%, rgba(212,175,55,0.12) 26%, transparent 62%)`;

  const isFrozen = card.status === 'frozen';
  const resolvedType: 'debit' | 'credit' = isCredit ? 'credit' : 'debit';
  const displayPan = maskCardPan(card.last4, resolvedType, !revealed);
  const fullPan = maskCardPan(card.last4, resolvedType, false);
  const cvv = deriveCardCvv(card.id, card.last4);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    rotateXRaw.set((0.5 - py) * 15);
    rotateYRaw.set((px - 0.5) * 17);
    glareX.set(Math.round(px * 100));
    glareY.set(Math.round(py * 100));
  };

  const handlePointerLeave = () => {
    rotateXRaw.set(0);
    rotateYRaw.set(0);
    glareX.set(50);
    glareY.set(35);
  };

  const handleFlip = () => {
    playCardFlipFx();
    setFlipped((f) => !f);
  };

  const handleCopy = () => {
    if (!onCopyPan) return;
    onCopyPan(fullPan);
    setCopied(true);
    playCardFlipFx();
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleContactlessTap = () => {
    if (isFrozen) {
      addToast({
        title: 'Card Currently Frozen',
        description: `Unfreeze card *${card.last4} before running a contactless NFC check.`,
        variant: 'info',
      });
      return;
    }
    setNfcPulse((p) => p + 1);
    playCardFlipFx();
    addToast({
      title: 'Contactless Token Active',
      description: `EMV NFC credential *${card.last4} verified for institutional POS clearance.`,
      variant: 'success',
    });
  };

  const handleSelectFinish = (preset: CardFinishPreset) => {
    setLocalFinish(preset);
    onChangeFinish?.(preset);
    playCardFlipFx();
  };

  return (
    <div className="space-y-3 select-none">
      {/* 3D Perspective Stage */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ perspective: '1300px' }}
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
                : { type: 'spring', stiffness: 175, damping: 21 }
            }
            style={{ transformStyle: 'preserve-3d' }}
            className={`relative w-full rounded-2xl shadow-[0_26px_55px_-18px_rgba(4,14,33,0.62)] ${
              compact ? 'aspect-[1.62/1]' : 'aspect-[1.586/1]'
            }`}
          >
            {/* FRONT FACE */}
            <div
              onClick={handleFlip}
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
              className={`hct-holo-foil absolute inset-0 rounded-2xl overflow-hidden border p-5 sm:p-6 flex flex-col justify-between text-white cursor-pointer ${
                isFrozen
                  ? 'bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 border-slate-400/60'
                  : `${theme.frontBg} ${theme.border}`
              }`}
            >
              {/* Dynamic Pointer-Tracked Specular Glare */}
              {!isFrozen && (
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ background: glareGrad }}
                />
              )}

              {/* Subtle Architectural Guilloché Concentric Rings */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-14 -bottom-14 w-56 h-56 rounded-full border ${theme.ringStroke}`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -bottom-4 w-36 h-36 rounded-full border border-white/10"
              />

              {/* Frozen Frost Shield Overlay */}
              {isFrozen && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-sky-100/10 backdrop-blur-[1.5px] flex items-center justify-center z-10"
                >
                  <div className="px-4 py-2 rounded-xl bg-slate-950/75 border border-amber-300/50 inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-amber-200 shadow-lg">
                    <Lock className="w-3.5 h-3.5" /> Card Frozen
                  </div>
                </div>
              )}

              {/* Top Header Row */}
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <span className={`font-serif text-base sm:text-lg font-semibold tracking-wide ${theme.accentText}`}>
                    Heritage {card.tier}
                  </span>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-slate-300 mt-0.5">
                    {isCredit ? 'Private Credit Facility' : 'USD Treasury Debit'}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 relative">
                  {/* NFC Contactless Symbol + Wave Pulse */}
                  <div className="relative flex items-center justify-center">
                    {nfcPulse > 0 && !shouldReduceMotion && (
                      <span
                        key={nfcPulse}
                        aria-hidden="true"
                        className="hct-nfc-wave absolute w-7 h-7 rounded-full border-2 border-[#D4AF37]"
                      />
                    )}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="w-5 h-5 text-slate-200/85"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    >
                      <path d="M8.5 16.5a6.5 6.5 0 0 1 0-9" />
                      <path d="M12 18.5a10 10 0 0 1 0-13" />
                      <path d="M15.5 20.5a13.5 13.5 0 0 1 0-17" />
                    </svg>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-200">
                    {isFrozen ? 'Frozen' : 'Active'}
                  </span>
                </div>
              </div>

              {/* EMV Smart Chip + Limit Line */}
              <div className="relative flex items-center justify-between my-1">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 48 36"
                  className="w-11 h-8 sm:w-12 sm:h-9 drop-shadow-md"
                >
                  <defs>
                    <linearGradient id={`chipGold-${card.id}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FAEAAB" />
                      <stop offset="48%" stopColor="#D4AF37" />
                      <stop offset="100%" stopColor="#8F6B10" />
                    </linearGradient>
                  </defs>
                  <rect x="1" y="1" width="46" height="34" rx="6" fill={`url(#chipGold-${card.id})`} stroke="#7C5E0F" strokeWidth="1" />
                  <path d="M1 12h15M32 12h15M1 24h15M32 24h15M16 1v34M32 1v34M16 18h16" stroke="#7C5E0F" strokeWidth="1" fill="none" />
                </svg>

                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-slate-300/80">
                    {isCredit ? 'Credit Limit' : 'Monthly Ceiling'}
                  </p>
                  <p className={`font-mono tabular-nums text-xs sm:text-sm font-semibold ${theme.accentText}`}>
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
                    <p className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-white mt-0.5">
                      {card.expiry}
                    </p>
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
              onClick={handleFlip}
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className={`absolute inset-0 rounded-2xl overflow-hidden border flex flex-col justify-between text-white cursor-pointer ${
                isFrozen
                  ? 'bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 border-slate-500/60'
                  : `${theme.backBg} ${theme.border}`
              }`}
            >
              <div>
                <div className="px-5 pt-3 pb-1.5 flex items-center justify-between text-[9px] font-mono text-slate-300/80">
                  <span>HERITAGE CAPITAL TRUST N.A. · NEW YORK</span>
                  <span>PRIVATE CUSTODY</span>
                </div>
                <div className="w-full h-9 sm:h-11 bg-[#020611] border-y border-white/10" />
              </div>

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
                    <span className="font-mono tabular-nums text-xs font-bold mt-0.5">
                      {revealed ? cvv : '•••'}
                    </span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-300 leading-snug">
                  Electronic Use Only · ABA Fedwire 021000021 · 24/7 Private Concierge +1 (800) 555-0194
                </p>
              </div>

              {/* Back Footer with Prismatic Holographic Security Seal */}
              <div className="px-5 sm:px-6 pb-4 flex items-center justify-between text-[10px] font-mono text-slate-300">
                <span className="inline-flex items-center gap-1.5 text-[#D4AF37]">
                  <ShieldCheck className="w-3.5 h-3.5" /> EMV 256-bit Chip Protected
                </span>
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="w-7 h-4 rounded-sm bg-gradient-to-tr from-sky-400/50 via-[#D4AF37]/60 to-emerald-300/50 border border-white/30"
                  />
                  <span>*{card.last4}</span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Interactive Card Action Controls & Finish Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleFlip}
            className="hct-tap-spring inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 text-[#0A2A5E]" />
            {flipped ? 'Show Front' : 'Flip Card'}
          </button>

          {onToggleReveal && (
            <button
              type="button"
              onClick={onToggleReveal}
              className="hct-tap-spring inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {revealed ? 'Mask' : 'Reveal'}
            </button>
          )}

          {showTapSimulation && (
            <button
              type="button"
              onClick={handleContactlessTap}
              className="hct-tap-spring inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border border-[#D4AF37]/50 bg-[#0A2A5E]/5 text-xs font-semibold text-[#0A2A5E] hover:bg-[#0A2A5E]/10 transition-colors cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 text-[#D4AF37]" />
              Tap Check
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Finish Swatches */}
          {!compact && (
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80" role="group" aria-label="Select card finish">
              {(
                [
                  { id: 'obsidian', bg: 'bg-[#0F1B33]', label: 'Obsidian Titanium finish' },
                  { id: 'sovereign_gold', bg: 'bg-[#6E5015]', label: 'Sovereign Bullion finish' },
                  { id: 'sapphire_platinum', bg: 'bg-[#133B78]', label: 'Treasury Sapphire finish' },
                ] as const
              ).map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  aria-label={sw.label}
                  title={FINISH_STYLES[sw.id].label}
                  onClick={() => handleSelectFinish(sw.id)}
                  className={`w-5 h-5 rounded-md ${sw.bg} transition-transform cursor-pointer ${
                    activeFinish === sw.id ? 'ring-2 ring-[#D4AF37] scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}

          {onCopyPan && (
            <button
              type="button"
              onClick={handleCopy}
              className="hct-tap-spring inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : `Copy *${card.last4}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
