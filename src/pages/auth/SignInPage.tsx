import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { signInWithPopup } from 'firebase/auth';
import { Eye, EyeOff, Fingerprint, KeyRound, Lock, Mail, Mic, ShieldCheck, WifiOff, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth, googleProvider } from '@/services/firebase/config';
import {
  apiRequest,
  applyPortalSyncToStores,
  formatAuthErrorMessage,
  refreshBackendPortalSync,
} from '@/services/api/portalApi';
import { BrandMark } from '@/components/BrandMark';
import { LanguageSelector } from '@/components/LanguageSelector';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { readPortalCache } from '@/utils/persistentCache';
import { startVoiceRecognition } from '@/utils/voice';
import type { PendingSignup, SupportedLanguage, UserProfile } from '@/types/banking';

export function SignInPage() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const addToast = useUIStore((s) => s.addToast);
  const isOnline = useOnlineStatus();
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const cachedVault = !isOnline && sessionToken ? readPortalCache() : null;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const currentLang = (i18n.language?.slice(0, 2) || 'en') as SupportedLanguage;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
      useAuthStore.getState().setSessionAuth(null);
      addToast({
        title: 'Identity Verified',
        description: 'Loading your Heritage Capital Trust USD treasury portfolio.',
        variant: 'success',
      });
      navigate('/dashboard');
    } catch (err) {
      const msg = formatAuthErrorMessage(err, 'Google Identity sign-in could not be completed.');
      setErrorMsg(msg);
      addToast({ title: 'Sign-In Notice', description: msg, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleCredentialSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter both your email/username and password.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const res = await apiRequest<{
        token: string;
        uid: string;
        userProfile: UserProfile | null;
        pendingSignup: PendingSignup | null;
        isAdmin: boolean;
        isSupport: boolean;
        message: string;
      }>('/api/auth/login', {
        method: 'POST',
        body: {
          identifier: identifier.trim(),
          password,
          rememberMe,
        },
      });

      const authStore = useAuthStore.getState();
      authStore.setSessionAuth(res.token, rememberMe);
      authStore.setAuthReady(true);
      authStore.setProfileLoading(false);
      authStore.setRoles(Boolean(res.isAdmin), Boolean(res.isSupport));

      if (res.userProfile) {
        authStore.setUserProfile(res.userProfile);
      } else {
        authStore.setUserProfile(null);
      }
      authStore.setPendingSignup(res.pendingSignup || null);

      const synced = await refreshBackendPortalSync().catch(() => null);
      if (synced) applyPortalSyncToStores(synced);

      if (res.pendingSignup?.status === 'rejected' || res.userProfile?.kycStatus === 'rejected') {
        addToast({
          title: 'Compliance Action Required',
          description: res.message,
          variant: 'info',
        });
        navigate('/onboarding/rejected');
      } else if (!res.userProfile || res.userProfile.kycStatus === 'pending') {
        addToast({
          title: 'Verification Pending',
          description: res.message,
          variant: 'info',
        });
        navigate('/onboarding/pending');
      } else if (res.userProfile.status === 'frozen' || res.userProfile.status === 'closed') {
        addToast({
          title: 'Account Restricted',
          description: 'Please connect with our Private Client Desk to resolve your account status.',
          variant: 'info',
        });
        navigate('/account-restricted');
      } else {
        addToast({
          title: 'Signed In Successfully',
          description: res.message || `Welcome back, ${res.userProfile.name}.`,
          variant: 'success',
        });
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = formatAuthErrorMessage(err, 'Unable to sign in with the provided credentials.');
      setErrorMsg(msg);
      addToast({ title: 'Authentication Failed', description: msg, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetIdentifier.trim()) return;
    setResetBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { identifier: resetIdentifier.trim() },
      });
      addToast({
        title: 'Recovery Request Logged',
        description: res.message,
        variant: 'success',
      });
      setResetModalOpen(false);
      setResetIdentifier('');
    } catch (err) {
      addToast({
        title: 'Recovery Unavailable',
        description: formatAuthErrorMessage(err, 'Verify your registered email or username.'),
        variant: 'error',
      });
    } finally {
      setResetBusy(false);
    }
  };

  const handleVoiceSignIn = () => {
    setListening(true);
    startVoiceRecognition(
      currentLang,
      (transcript) => {
        setListening(false);
        const cleaned = transcript.toLowerCase();
        if (cleaned.includes('google')) {
          void handleGoogleSignIn();
          return;
        }
        if (cleaned.includes('@')) {
          setIdentifier(cleaned.replace(/\s+at\s+/g, '@').replace(/\s+/g, ''));
          addToast({ title: 'Voice Email Captured', description: transcript, variant: 'info' });
        } else {
          setIdentifier(cleaned.replace(/\s+/g, ''));
          addToast({ title: 'Voice Identifier Captured', description: transcript, variant: 'info' });
        }
      },
      (reason) => {
        setListening(false);
        addToast({ title: 'Voice Assist', description: reason, variant: 'info' });
      },
      () => setListening(false)
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark navigateTo="/" />
          <div className="flex items-center gap-3 sm:gap-4">
            <LanguageSelector compact />
            <Link
              to="/auth/signup"
              className="px-4 py-2 min-h-[40px] inline-flex items-center rounded-lg bg-[#0A2A5E] text-white text-xs font-medium hover:bg-[#1E4B8F] whitespace-nowrap transition-colors"
            >
              Open Account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div>
            <p className="text-xs font-semibold text-[#1E4B8F] mb-1">Encrypted Client Portal</p>
            <h1 className="font-serif text-3xl font-semibold text-slate-900">Sign In to Your Account</h1>
            <p className="text-xs text-slate-500 mt-1">
              Access your USD treasury accounts, credit facilities, and private cards.
            </p>
          </div>

          {!isOnline && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Offline Connectivity Detected</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                New sign-in requires internet verification. Any previously verified session on this browser remains accessible offline.
              </p>
              {cachedVault?.userProfile && (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="w-full py-2 px-3 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer"
                >
                  Open Cached Vault ({cachedVault.userProfile.name})
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={busy || !isOnline}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-3 px-4 min-h-[44px] rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            Continue with Google Identity
          </button>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[11px] text-slate-400 whitespace-nowrap">
              Or sign in with credentials
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          <form onSubmit={(e) => void handleCredentialSignIn(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address or Username</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="username or name@institution.com"
                  className="w-full pl-9 pr-3.5 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Password</label>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(true)}
                  className="text-xs text-[#1E4B8F] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-10 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#0A2A5E]"
                />
                Remember trusted device
              </label>
              <button
                type="button"
                onClick={handleVoiceSignIn}
                className="inline-flex items-center gap-1.5 text-[#0A2A5E] font-medium hover:underline"
              >
                <Mic className="w-3.5 h-3.5" />
                {listening ? 'Listening...' : 'Voice Sign-In'}
              </button>
            </div>

            {errorMsg && (
              <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Authenticating...' : 'Sign In with Credentials'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Fingerprint className="w-3.5 h-3.5 text-[#1E4B8F]" />
              256-Bit Encrypted Gateway
            </span>
            <Link to="/auth/signup" className="font-semibold text-[#0A2A5E] hover:underline">
              Create Account
            </Link>
          </div>
        </motion.div>
      </main>

      {resetModalOpen && (
        <div
          onClick={() => setResetModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0A2A5E]" />
                <h3 className="font-serif text-xl font-semibold text-slate-900">Credential Recovery</h3>
              </div>
              <button type="button" onClick={() => setResetModalOpen(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Enter your registered email address or username to dispatch a verification recovery request to our Private Client Desk.
            </p>
            <form onSubmit={(e) => void handlePasswordReset(e)} className="space-y-4">
              <input
                type="text"
                required
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                placeholder="Email address or username"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={resetBusy}
                className="w-full py-2.5 rounded-lg bg-[#0A2A5E] text-white text-sm font-medium disabled:opacity-60"
              >
                {resetBusy ? 'Submitting...' : 'Request Recovery Assistance'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
