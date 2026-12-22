import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { signInWithPopup } from 'firebase/auth';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { auth, googleProvider, OWNER_ADMIN_EMAIL } from '@/services/firebase/config';
import {
  apiRequest,
  formatAuthErrorMessage,
  logoutAllSessions,
  refreshBackendPortalSync,
} from '@/services/api/portalApi';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import type { UserProfile } from '@/types/banking';

export function AdminAuthModal() {
  const navigate = useNavigate();
  const location = useLocation();
  const activeModal = useUIStore((s) => s.activeModal);
  const adminRedirectPath = useUIStore((s) => s.adminRedirectPath);
  const setAdminRedirectPath = useUIStore((s) => s.setAdminRedirectPath);
  const closeModal = useUIStore((s) => s.closeModal);
  const addToast = useUIStore((s) => s.addToast);

  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const userProfile = useAuthStore((s) => s.userProfile);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isSupport = useAuthStore((s) => s.isSupport);
  const setAdminSessionToken = useAuthStore((s) => s.setAdminSessionToken);

  const [passcodeMode, setPasscodeMode] = useState<'env' | 'claimed' | 'unclaimed'>('unclaimed');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [credentialMode, setCredentialMode] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const open = activeModal === 'adminAuth';

  const authenticatedIdentity = firebaseUser
    ? {
        uid: firebaseUser.uid,
        email: firebaseUser.email || userProfile?.email || '',
      }
    : sessionToken && userProfile
    ? {
        uid: userProfile.uid,
        email: userProfile.email,
      }
    : null;

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        if (data?.mode) setPasscodeMode(data.mode);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) closeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeModal]);

  const handleGoogleExecutiveSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(formatAuthErrorMessage(err, 'Unable to complete executive Google authentication.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCredentialExecutiveSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const data = await apiRequest<{
        token: string;
        userProfile: UserProfile | null;
        isAdmin: boolean;
        isSupport: boolean;
      }>('/api/auth/login', {
        method: 'POST',
        body: {
          identifier: identifier.trim(),
          password,
          rememberMe: false,
        },
      });
      const store = useAuthStore.getState();
      store.setSessionAuth(data.token, false);
      if (data.userProfile) store.setUserProfile(data.userProfile);
      store.setRoles(Boolean(data.isAdmin), Boolean(data.isSupport));
      await refreshBackendPortalSync().catch(() => {});
      setPassword('');
    } catch (err) {
      setErrorMsg(formatAuthErrorMessage(err, 'Executive credential sign-in failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await logoutAllSessions();
    } finally {
      setBusy(false);
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticatedIdentity) {
      setErrorMsg('Authenticate your executive identity first.');
      return;
    }
    if (!isAdmin && !isSupport) {
      setErrorMsg(
        `Signed in as ${authenticatedIdentity.email}. Only verified executive accounts (${OWNER_ADMIN_EMAIL} or registered admins) can enter the control plane.`
      );
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      if (passcodeMode === 'unclaimed') {
        if (passcode.trim().length < 6) {
          setErrorMsg('Choose an executive passcode of at least 6 characters.');
          setBusy(false);
          return;
        }
        if (passcode !== confirmPasscode) {
          setErrorMsg('Passcodes do not match.');
          setBusy(false);
          return;
        }
        const res = await fetch('/api/admin/bootstrap', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          credentials: 'include',
          body: JSON.stringify({
            passcode: passcode.trim(),
            uid: authenticatedIdentity.uid,
            email: authenticatedIdentity.email,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to claim executive passcode.');
        setAdminSessionToken(data.token);
      } else {
        const res = await fetch('/api/admin/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          credentials: 'include',
          body: JSON.stringify({
            passcode: passcode.trim(),
            uid: authenticatedIdentity.uid,
            email: authenticatedIdentity.email,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Executive passcode rejected.');
        setAdminSessionToken(data.token);
      }

      addToast({
        title: 'Executive Control Plane Unlocked',
        description: `Verified session active for ${authenticatedIdentity.email}`,
        variant: 'success',
      });
      const targetDestination =
        adminRedirectPath ||
        (location.pathname.startsWith('/admin')
          ? `${location.pathname}${location.search}`
          : '/admin');
      setPasscode('');
      setConfirmPasscode('');
      setAdminRedirectPath(null);
      closeModal();
      navigate(targetDestination);
    } catch (err) {
      setErrorMsg(formatAuthErrorMessage(err, 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeModal}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-auth-title"
          >
            <div className="bg-[#0A2A5E] px-6 py-5 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="admin-auth-title" className="font-serif text-xl font-semibold">
                    Executive Control Plane
                  </h2>
                  <p className="text-xs text-slate-300">Heritage Capital Trust Institutional Access</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {!authenticatedIdentity ? (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Executive operations require a verified institutional identity followed by server passcode verification.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleExecutiveSignIn()}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                    {busy ? 'Authenticating...' : 'Verify Executive Identity with Google'}
                  </button>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="px-3 text-[11px] uppercase tracking-wider text-slate-400">Or staff credentials</span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  {!credentialMode ? (
                    <button
                      type="button"
                      onClick={() => setCredentialMode(true)}
                      className="w-full py-2 px-4 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#0A2A5E]" />
                      Sign In with Staff Email &amp; Password
                    </button>
                  ) : (
                    <form onSubmit={(e) => void handleCredentialExecutiveSignIn(e)} className="space-y-3">
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Staff email or username"
                        className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                      />
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Staff password"
                          className="w-full px-3.5 py-2 pr-9 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2 px-4 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold disabled:opacity-60"
                      >
                        {busy ? 'Authenticating...' : 'Authenticate Staff Account'}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <form onSubmit={(e) => void handlePasscodeSubmit(e)} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Authenticated Identity</span>
                      <span className="font-medium text-slate-900 truncate">{authenticatedIdentity.email}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Clearance Role</span>
                      <span className={isAdmin || isSupport ? 'font-semibold text-emerald-700' : 'font-semibold text-rose-700'}>
                        {isAdmin ? 'Executive Administrator' : isSupport ? 'Support Specialist' : 'Customer Only'}
                      </span>
                    </div>
                  </div>

                  {passcodeMode === 'unclaimed' && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      First-run initialization: set the executive control-plane passcode for this runtime session.
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {passcodeMode === 'unclaimed' ? 'Claim Executive Passcode' : 'Executive Passcode'}
                    </label>
                    <div className="relative">
                      <input
                        type={showPasscode ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="Enter executive passcode"
                        className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((v) => !v)}
                        aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {passcodeMode === 'unclaimed' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Confirm Executive Passcode
                      </label>
                      <input
                        type={showPasscode ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPasscode}
                        onChange={(e) => setConfirmPasscode(e.target.value)}
                        placeholder="Re-enter executive passcode"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                      />
                    </div>
                  )}

                  {errorMsg && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSwitchAccount()}
                      className="text-xs font-medium text-slate-600 hover:text-[#0A2A5E]"
                    >
                      Switch account
                    </button>
                    <button
                      type="submit"
                      disabled={busy || (!isAdmin && !isSupport)}
                      className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {busy
                        ? 'Verifying...'
                        : passcodeMode === 'unclaimed'
                        ? 'Claim & Enter Console'
                        : 'Unlock Console'}
                    </button>
                  </div>
                </form>
              )}

              {!authenticatedIdentity && errorMsg && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
