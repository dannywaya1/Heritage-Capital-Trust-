import { ShieldAlert } from 'lucide-react';
import { BrandMark } from '@/components/BrandMark';

export function MaintenancePage() {
  return (
    <div className="min-h-screen bg-[#06152D] text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-8">
        <BrandMark tone="light" />
      </div>
      <div className="max-w-md w-full bg-white/5 border border-white/15 rounded-2xl p-8 space-y-4">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-3xl font-semibold">Scheduled Treasury Maintenance</h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Heritage Capital Trust is performing scheduled ledger infrastructure maintenance. Client balances remain secure and protected. Service will resume shortly.
        </p>
      </div>
    </div>
  );
}
