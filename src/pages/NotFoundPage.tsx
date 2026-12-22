import { ArrowLeft, Compass, Home, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/BrandMark';
import { useAuthStore } from '@/store/useAuthStore';

export function NotFoundPage() {
  const navigate = useNavigate();
  const userProfile = useAuthStore((s) => s.userProfile);

  return (
    <div className="min-h-screen hct-ambient-canvas flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-8">
        <BrandMark navigateTo="/" />
      </div>
      <div className="max-w-lg w-full hct-liquid-modal rounded-3xl p-8 space-y-5 shadow-xl">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#0A2A5E]/10 text-[#0A2A5E] flex items-center justify-center">
          <Compass className="w-6 h-6" />
        </div>
        <div>
          <p className="font-mono text-xs text-[#1E4B8F] font-semibold tracking-wider">HTTP 404 · ROUTE FALLBACK</p>
          <h1 className="font-serif text-3xl font-semibold text-slate-900 mt-1">Page Not Found</h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            The requested banking route is unavailable or has moved. Choose a verified Heritage Capital Trust destination below.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Go Back
          </button>
          <Link
            to={userProfile ? '/dashboard' : '/'}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
          >
            {userProfile ? <LayoutDashboard className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Home className="w-3.5 h-3.5 text-[#D4AF37]" />}
            {userProfile ? 'Return to Dashboard' : 'Return to Home'}
          </Link>
        </div>

        <div className="pt-4 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <Link to="/capabilities" className="px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium">
            Capabilities
          </Link>
          <Link to="/plans" className="px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium">
            Tiers &amp; Plans
          </Link>
          <Link to="/security" className="px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium inline-flex items-center justify-center gap-1">
            <ShieldCheck className="w-3 h-3 text-[#0A2A5E]" /> Security
          </Link>
          <Link to="/support" className="px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium">
            Client Desk
          </Link>
        </div>
      </div>
    </div>
  );
}
