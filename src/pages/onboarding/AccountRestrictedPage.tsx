import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, MessageSquare } from 'lucide-react';
import { logoutAllSessions } from '@/services/api/portalApi';
import { BrandMark } from '@/components/BrandMark';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';

export function AccountRestrictedPage() {
  const navigate = useNavigate();
  const userProfile = useAuthStore((s) => s.userProfile);
  const setChatOpen = useUIStore((s) => s.setChatOpen);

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
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">
            Account Status: {userProfile?.status === 'closed' ? 'Closed' : 'Frozen'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Outgoing transactions and treasury operations are currently restricted for this profile. Connect with our Private Client Desk to resolve this status.
          </p>
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
          >
            <MessageSquare className="w-4 h-4" /> Open Support Chat
          </button>
        </div>
      </main>
    </div>
  );
}
