import { useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { logoutAllSessions } from '@/services/api/portalApi';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';

const IDLE_WARNING_MS = 14 * 60 * 1000;
const IDLE_LOGOUT_MS = 15 * 60 * 1000;

export function IdleSessionModal() {
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const idleWarningOpen = useAuthStore((s) => s.idleWarningOpen);
  const setIdleWarningOpen = useAuthStore((s) => s.setIdleWarningOpen);
  const addToast = useUIStore((s) => s.addToast);

  const isAuthenticated = Boolean(firebaseUser || sessionToken);
  const warnTimerRef = useRef<number | null>(null);
  const logoutTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    const resetTimers = () => {
      if (warnTimerRef.current) window.clearTimeout(warnTimerRef.current);
      if (logoutTimerRef.current) window.clearTimeout(logoutTimerRef.current);

      warnTimerRef.current = window.setTimeout(() => {
        setIdleWarningOpen(true);
      }, IDLE_WARNING_MS);

      logoutTimerRef.current = window.setTimeout(async () => {
        setIdleWarningOpen(false);
        await logoutAllSessions();
        addToast({
          title: 'Session Signed Out',
          description: 'For your security, inactive sessions expire after 15 minutes.',
          variant: 'info',
        });
      }, IDLE_LOGOUT_MS);
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetTimers, { passive: true }));
    resetTimers();

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, resetTimers));
      if (warnTimerRef.current) window.clearTimeout(warnTimerRef.current);
      if (logoutTimerRef.current) window.clearTimeout(logoutTimerRef.current);
    };
  }, [isAuthenticated, setIdleWarningOpen, addToast]);

  if (!idleWarningOpen || !isAuthenticated) return null;

  return (
    <div className="fixed inset-0 z-[98] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold text-slate-900">Session Expiring Soon</h3>
            <p className="text-xs text-slate-500">15-minute institutional inactivity protection</p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Your Heritage Capital Trust session will sign out in 60 seconds due to inactivity.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setIdleWarningOpen(false);
              void logoutAllSessions();
            }}
            className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Sign Out Now
          </button>
          <button
            type="button"
            onClick={() => setIdleWarningOpen(false)}
            className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-medium hover:bg-[#1E4B8F]"
          >
            Continue Session
          </button>
        </div>
      </div>
    </div>
  );
}

