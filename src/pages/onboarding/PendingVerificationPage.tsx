import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, LogOut, MessageSquare, ShieldCheck } from 'lucide-react';
import { logoutAllSessions } from '@/services/api/portalApi';
import { BrandMark } from '@/components/BrandMark';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { formatDateLocalized } from '@/utils/format';

export function PendingVerificationPage() {
  const navigate = useNavigate();
  const userProfile = useAuthStore((s) => s.userProfile);
  const pendingSignup = useAuthStore((s) => s.pendingSignup);
  const setChatOpen = useUIStore((s) => s.setChatOpen);

  useEffect(() => {
    if (userProfile?.kycStatus === 'approved') {
      navigate('/dashboard', { replace: true });
    } else if (pendingSignup?.status === 'rejected') {
      navigate('/onboarding/rejected', { replace: true });
    }
  }, [userProfile, pendingSignup, navigate]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <BrandMark navigateTo="/" />
        <button
          type="button"
          onClick={() => void logoutAllSessions().then(() => navigate('/'))}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 space-y-6">
          <div className="w-12 h-12 rounded-xl bg-[#0A2A5E]/10 text-[#0A2A5E] flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#1E4B8F]">KYC Compliance Review</p>
            <h1 className="font-serif text-3xl font-semibold text-slate-900 mt-1">
              Verification in Progress
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Your Heritage Capital Trust onboarding dossier is under review by our executive compliance desk. This screen updates automatically the moment your account is activated.
            </p>
          </div>

          {pendingSignup && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Applicant</span>
                <span className="font-semibold text-slate-900">{pendingSignup.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Selected Mandate</span>
                <span className="font-semibold text-slate-900">
                  {pendingSignup.tier} · USD {pendingSignup.accountType}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted</span>
                <span className="font-mono text-slate-700">
                  {formatDateLocalized(pendingSignup.submittedAt, 'en')}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Real-time status sync active
            </span>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
            >
              <MessageSquare className="w-3.5 h-3.5" /> Contact Compliance Desk
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
