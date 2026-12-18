import { useNavigate } from 'react-router-dom';
import { AlertTriangle, LogOut } from 'lucide-react';
import { logoutAllSessions } from '@/services/api/portalApi';
import { BrandMark } from '@/components/BrandMark';
import { useAuthStore } from '@/store/useAuthStore';

export function RejectedKycPage() {
  const navigate = useNavigate();
  const pendingSignup = useAuthStore((s) => s.pendingSignup);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <BrandMark navigateTo="/" />
        <button
          type="button"
          onClick={() => void logoutAllSessions().then(() => navigate('/'))}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">
            Additional Verification Required
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Our compliance team was unable to finalize your application with the details provided:
          </p>
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
            {pendingSignup?.rejectionReason || 'Please provide clearer identity documentation.'}
          </div>
          <button
            type="button"
            onClick={() => navigate('/auth/signup')}
            className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
          >
            Update &amp; Resubmit Application
          </button>
        </div>
      </main>
    </div>
  );
}
