import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'footer';
  className?: string;
}

export function PWAInstallButton({ variant = 'header', className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    const baseClasses =
      variant === 'sidebar'
        ? 'w-full flex items-center justify-between px-3 py-2 rounded-lg hct-liquid-glass text-xs font-semibold text-[#0A2A5E] hover:bg-white transition-colors cursor-pointer'
        : variant === 'footer'
        ? 'inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#0A2A5E] px-3.5 py-2 text-xs font-semibold text-[#D4AF37] hover:bg-[#1E4B8F] hover:text-white transition-colors cursor-pointer'
        : 'inline-flex items-center gap-1.5 rounded-lg border border-[#0A2A5E]/20 bg-white/85 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#0A2A5E] hover:bg-[#0A2A5E] hover:text-white transition-colors whitespace-nowrap cursor-pointer';

    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`${baseClasses} ${className}`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" />
          <span>Install App</span>
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/85 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#0A2A5E] hover:bg-slate-50 transition-colors cursor-pointer ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl hct-liquid-modal p-6 shadow-2xl space-y-4"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-serif text-xl font-semibold text-slate-900">
                  Install on iPhone &amp; iPad
                </h3>
                <button
                  type="button"
                  aria-label="Close iOS install instructions"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#0A2A5E]">1.</span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Share</strong> button in your Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#0A2A5E]">2.</span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong> for instant offline &amp; standalone vault access.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
