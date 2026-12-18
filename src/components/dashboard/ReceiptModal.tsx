import { useState } from 'react';
import { Printer, ShieldCheck, X } from 'lucide-react';
import { useUIStore } from '@/store/useUIStore';
import { formatDateLocalized, formatUSD } from '@/utils/format';

export function ReceiptModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const tx = useUIStore((s) => s.selectedTransaction);
  const closeModal = useUIStore((s) => s.closeModal);
  const [sealOpen, setSealOpen] = useState(false);

  if (activeModal !== 'receipt' || !tx) return null;

  const receiptCode = tx.receiptNumber || `HCT-${tx.id.slice(-6).toUpperCase()}`;

  const handleClose = () => {
    setSealOpen(false);
    closeModal();
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md hct-liquid-modal rounded-2xl overflow-hidden"
      >
        <div className="hct-hero-gradient px-6 py-5 text-white flex items-center justify-between">
          <div>
            <p className="text-[11px] text-[#D4AF37] font-mono">{receiptCode}</p>
            <h3 className="font-serif text-xl font-semibold">Official USD Settlement Receipt</h3>
          </div>
          <button type="button" onClick={handleClose} className="p-1 text-slate-300 hover:text-white no-print">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="text-center pb-4 border-b border-slate-200/80">
            <p className="text-xs text-slate-500 uppercase tracking-wider">{tx.type.replace('_', ' ')}</p>
            <p className="font-mono tabular-nums text-3xl font-bold text-[#0A2A5E] mt-1">
              {formatUSD(tx.amount)}
            </p>
            <p className="text-xs font-semibold text-emerald-700 mt-1 capitalize">Status: {tx.status}</p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Counterparty</span>
              <span className="font-semibold text-slate-900">{tx.recipientName}</span>
            </div>
            {tx.recipientAccount && (
              <div className="flex justify-between">
                <span className="text-slate-500">Account / Reference</span>
                <span className="font-mono text-slate-800">{tx.recipientAccount}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Clearing Fee</span>
              <span className="font-mono tabular-nums text-slate-800">{formatUSD(tx.fee || 0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Timestamp</span>
              <span className="font-mono text-slate-700">{formatDateLocalized(tx.createdAt)}</span>
            </div>
            {tx.note && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 shrink-0">Memo</span>
                <span className="text-slate-800 text-right">{tx.note}</span>
              </div>
            )}
            {tx.adminNote && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 shrink-0">Compliance Note</span>
                <span className="text-slate-800 text-right">{tx.adminNote}</span>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
              <button
                type="button"
                onClick={() => setSealOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white/80 text-xs font-semibold text-[#0A2A5E] hover:bg-white cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" /> Custody Seal
              </button>
            </div>
            <button type="button" onClick={handleClose} className="text-xs font-semibold text-slate-600 cursor-pointer">
              Close
            </button>
          </div>
        </div>

        {/* Inner Settlement Verification Seal Modal */}
        {sealOpen && (
          <div className="absolute inset-0 z-10 hct-liquid-modal p-6 flex flex-col justify-between no-print">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
                  <h4 className="font-serif text-xl font-semibold text-slate-900">Ledger Custody Seal</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSealOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                  <span className="text-slate-500">Ledger Reference</span>
                  <span className="font-mono font-semibold text-[#0A2A5E]">{receiptCode}</span>
                </div>
                <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                  <span className="text-slate-500">Settlement Custodian</span>
                  <span className="font-semibold text-slate-900">Heritage Capital Trust N.A.</span>
                </div>
                <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                  <span className="text-slate-500">Currency Standard</span>
                  <span className="font-mono font-semibold text-slate-900">USD (Federal Clearing)</span>
                </div>
                <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                  <span className="text-slate-500">Verification Status</span>
                  <span className="font-semibold capitalize text-emerald-700">{tx.status}</span>
                </div>
              </div>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSealOpen(false)}
                className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
              >
                ← Back to Receipt
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold cursor-pointer"
              >
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
