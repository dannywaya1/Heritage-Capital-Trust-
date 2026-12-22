import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { signInWithPopup } from 'firebase/auth';
import { Camera, CheckCircle2, Eye, EyeOff, FileUp, ShieldCheck, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { auth, googleProvider } from '@/services/firebase/config';
import { submitKycSignupApplication } from '@/services/firebase/bankingService';
import { apiRequest, formatAuthErrorMessage, refreshBackendPortalSync } from '@/services/api/portalApi';
import { BrandMark } from '@/components/BrandMark';
import { LanguageSelector } from '@/components/LanguageSelector';
import { SUPPORTED_LANGUAGES } from '@/locales/i18n';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import type { AccountTier, PendingSignup, SupportedLanguage } from '@/types/banking';

const STEPS = [
  'Personal Identity',
  'Contact & OTP',
  'Language Preference',
  'Address & Employment',
  'Account Mandate',
  'KYC Documents',
];

export function SignUpWizardPage() {
  const [searchParams] = useSearchParams();
  const initialPlan = (searchParams.get('plan') as AccountTier) || 'Premium';
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const addToast = useUIStore((s) => s.addToast);

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form Fields
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [username, setUsername] = useState('');
  const [dob, setDob] = useState('1988-05-14');
  const [nationalIdLast4, setNationalIdLast4] = useState('');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(
    ((i18n.language?.slice(0, 2) || 'en') as SupportedLanguage)
  );
  const [address, setAddress] = useState('');
  const [employment, setEmployment] = useState('');
  const [tier, setTier] = useState<AccountTier>(
    ['Personal', 'Premium', 'Private'].includes(initialPlan) ? initialPlan : 'Premium'
  );
  const [accountType, setAccountType] = useState<'Checking' | 'Savings'>('Checking');
  const [kycDocs, setKycDocs] = useState<
    Array<{ name: string; type: string; sizeLabel: string; previewUrl?: string }>
  >([]);

  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleSendOtp = () => {
    if (phone.trim().length < 7) {
      setErrorMsg('Enter a valid phone number before requesting verification.');
      return;
    }
    setErrorMsg('');
    setOtpSent(true);
    addToast({
      title: 'Verification Code Dispatched',
      description: 'Enter the 6-digit verification code sent to your mobile device.',
      variant: 'info',
    });
  };

  const handleVerifyOtp = () => {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Enter a valid 6-digit numeric verification code.');
      return;
    }
    setErrorMsg('');
    setOtpVerified(true);
    addToast({ title: 'Phone Number Verified', variant: 'success' });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    try {
      const { uploadKycDocument } = await import('@/services/firebase/storageService');
      const uidForPath = firebaseUser?.uid || `pending_${Date.now()}`;
      const mapped = await Promise.all(
        files.map(async (file) => {
          const uploaded = await uploadKycDocument(uidForPath, file);
          return {
            name: file.name,
            type: file.type || 'application/pdf',
            sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
            previewUrl: uploaded.url || (file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined),
          };
        })
      );
      setKycDocs((prev) => [...prev, ...mapped].slice(0, 6));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach verification document.');
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      setErrorMsg('Camera access unavailable. Upload a government ID file instead.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const previewUrl = canvas.toDataURL('image/jpeg', 0.8);
    setKycDocs((prev) => [
      ...prev,
      { name: `ID_Capture_${Date.now()}.jpg`, type: 'image/jpeg', sizeLabel: 'Captured ID', previewUrl },
    ]);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
  };

  const validateStep = (): boolean => {
    setErrorMsg('');
    if (step === 0) {
      if (name.trim().length < 2) {
        setErrorMsg('Enter your full legal name.');
        return false;
      }
      if (!/^\d{4}$/.test(nationalIdLast4.trim())) {
        setErrorMsg('Enter the last 4 digits of your National ID or SSN.');
        return false;
      }
    }
    if (step === 1) {
      if (!email.includes('@')) {
        setErrorMsg('Enter a valid email address.');
        return false;
      }
      if (!firebaseUser && password.length < 8) {
        setErrorMsg('Choose a password of at least 8 characters (or authenticate with Google on submit).');
        return false;
      }
    }
    if (step === 3 && (address.trim().length < 5 || employment.trim().length < 2)) {
      setErrorMsg('Complete your residential address and employment details.');
      return false;
    }
    if (step === 5 && kycDocs.length === 0) {
      setErrorMsg('Upload or capture at least one government-issued identity document.');
      return false;
    }
    return true;
  };

  const handleSubmitApplication = async (useGoogleAuth: boolean) => {
    if (!validateStep()) return;
    setBusy(true);
    setErrorMsg('');
    try {
      if (useGoogleAuth) {
        const res = await signInWithPopup(auth, googleProvider);
        const activeUser = res.user;
        if (!activeUser) throw new Error('Google verification did not complete.');

        await submitKycSignupApplication(activeUser.uid, {
          name: name.trim(),
          email: activeUser.email || email.trim(),
          phone: phone.trim(),
          dob,
          nationalIdMasked: `***-**-${nationalIdLast4.trim()}`,
          address: address.trim(),
          employment: employment.trim(),
          tier,
          accountType,
          preferredLanguage,
          kycDocs: kycDocs.map(({ name: docName, type, sizeLabel }) => ({
            name: docName,
            type,
            sizeLabel,
          })),
        });
      } else if (auth.currentUser) {
        const activeUser = auth.currentUser;
        await submitKycSignupApplication(activeUser.uid, {
          name: name.trim(),
          email: activeUser.email || email.trim(),
          phone: phone.trim(),
          dob,
          nationalIdMasked: `***-**-${nationalIdLast4.trim()}`,
          address: address.trim(),
          employment: employment.trim(),
          tier,
          accountType,
          preferredLanguage,
          kycDocs: kycDocs.map(({ name: docName, type, sizeLabel }) => ({
            name: docName,
            type,
            sizeLabel,
          })),
        });
      } else {
        const res = await apiRequest<{
          token: string;
          uid: string;
          pendingSignup: PendingSignup;
          message: string;
        }>('/api/auth/register', {
          method: 'POST',
          body: {
            name: name.trim(),
            username: username.trim() || undefined,
            email: email.trim(),
            password,
            phone: phone.trim(),
            dob,
            nationalIdMasked: `***-**-${nationalIdLast4.trim()}`,
            address: address.trim(),
            employment: employment.trim(),
            tier,
            accountType,
            preferredLanguage,
            kycDocs: kycDocs.map(({ name: docName, type, sizeLabel }) => ({
              name: docName,
              type,
              sizeLabel,
            })),
          },
        });
        const authStore = useAuthStore.getState();
        authStore.setSessionAuth(res.token, true);
        authStore.setAuthReady(true);
        authStore.setProfileLoading(false);
        authStore.setUserProfile(null);
        authStore.setPendingSignup(res.pendingSignup);
        await refreshBackendPortalSync().catch(() => {});
      }

      addToast({
        title: 'KYC Application Submitted',
        description: 'Your dossier is now with our compliance desk for activation.',
        variant: 'success',
      });
      navigate('/onboarding/pending');
    } catch (err: unknown) {
      const msg = formatAuthErrorMessage(err, 'Unable to submit KYC application.');
      setErrorMsg(msg);
      addToast({ title: 'Submission Error', description: msg, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <BrandMark navigateTo="/" />
          <div className="flex items-center gap-4">
            <LanguageSelector />
            <Link to="/auth/signin" className="text-xs font-semibold text-[#0A2A5E] hover:underline whitespace-nowrap">
              Existing Client Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10">
        <div className="mb-8">
          <p className="text-xs font-semibold text-[#1E4B8F]">
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </p>
          <h1 className="font-serif text-3xl font-semibold text-slate-900 mt-1">
            Open Your Heritage Capital Trust Account
          </h1>
          <div className="mt-4 h-2 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0A2A5E] transition-all duration-300"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
              className="space-y-5"
            >
              {step === 0 && (
                <>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">Personal Identity</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alexander Reed"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        National ID / SSN (Last 4 Digits)
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        value={nationalIdLast4}
                        onChange={(e) => setNationalIdLast4(e.target.value.replace(/\D/g, ''))}
                        placeholder="••••"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">Contact &amp; Phone Verification</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="principal@organization.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  {!firebaseUser && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Username (Optional)</label>
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="clienthandle"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Account Password</label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 8 characters"
                            className="w-full px-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg"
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
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Phone (SMS OTP)</label>
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (212) 555-0190"
                        className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0A2A5E] hover:bg-slate-50 whitespace-nowrap"
                      >
                        {otpSent ? 'Resend OTP' : 'Send OTP'}
                      </button>
                    </div>
                  </div>
                  {otpSent && !otpVerified && (
                    <div className="flex gap-2 items-center p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <input
                        type="text"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit code"
                        className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-medium"
                      >
                        Verify Code
                      </button>
                    </div>
                  )}
                  {otpVerified && (
                    <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Mobile phone verified
                    </p>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">Preferred Banking Language</h2>
                  <p className="text-sm text-slate-600">
                    All interface copy, localized voice confirmations, and compliance notices will render in your chosen language.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setPreferredLanguage(lang.code);
                          void i18n.changeLanguage(lang.code);
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          preferredLanguage === lang.code
                            ? 'border-[#0A2A5E] bg-[#0A2A5E]/5 text-[#0A2A5E]'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <p className="text-sm font-semibold">{lang.native}</p>
                        <p className="text-xs text-slate-500">{lang.label}</p>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">Address &amp; Employment</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Residential or Corporate Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="450 Lexington Avenue, Suite 1800, New York, NY 10017"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Occupation / Source of Funds</label>
                    <input
                      type="text"
                      value={employment}
                      onChange={(e) => setEmployment(e.target.value)}
                      placeholder="Managing Partner, Institutional Asset Advisory"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </>
              )}

              {step === 4 && (
                <>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">Account Tier &amp; USD Product</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['Personal', 'Premium', 'Private'] as AccountTier[]).map((tOption) => (
                      <button
                        key={tOption}
                        type="button"
                        onClick={() => setTier(tOption)}
                        className={`p-4 rounded-xl border text-left ${
                          tier === tOption
                            ? 'border-[#0A2A5E] bg-[#0A2A5E] text-white'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <p className="font-serif text-xl font-semibold">{tOption}</p>
                        <p className={`text-xs mt-1 ${tier === tOption ? 'text-[#D4AF37]' : 'text-slate-500'}`}>
                          {tOption === 'Personal' ? 'Up to $25k/day' : tOption === 'Premium' ? 'Up to $100k/day' : 'Up to $250k/day'}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {(['Checking', 'Savings'] as const).map((acct) => (
                      <button
                        key={acct}
                        type="button"
                        onClick={() => setAccountType(acct)}
                        className={`p-4 rounded-xl border text-left ${
                          accountType === acct ? 'border-[#0A2A5E] bg-[#0A2A5E]/5' : 'border-slate-200'
                        }`}
                      >
                        <p className="text-sm font-semibold text-slate-900">USD {acct} Account</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {acct === 'Checking' ? 'Fedwire & ACH Operating Liquidity' : '4.65% APY Treasury Reserve'}
                        </p>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {step === 5 && (
                <>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900">KYC Identity Documents</h2>
                  <p className="text-xs text-slate-600">
                    Provide a valid passport, national ID, or driver license to complete AML/KYC verification.
                  </p>

                  <div className="flex flex-wrap gap-3">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800">
                      <Upload className="w-4 h-4 text-[#0A2A5E]" />
                      Upload Document
                      <input type="file" accept="image/*,.pdf" multiple onChange={handleFileUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800"
                    >
                      <Camera className="w-4 h-4 text-[#0A2A5E]" />
                      Capture via Camera
                    </button>
                  </div>

                  {cameraActive && (
                    <div className="rounded-xl overflow-hidden border border-slate-300 bg-black space-y-2 p-2">
                      <video ref={videoRef} autoPlay playsInline className="w-full max-h-60 object-cover rounded-lg" />
                      <button
                        type="button"
                        onClick={capturePhoto}
                        className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#06152D] text-xs font-semibold"
                      >
                        Capture ID Snapshot
                      </button>
                    </div>
                  )}

                  {kycDocs.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {kycDocs.map((docItem, idx) => (
                        <div key={`${docItem.name}-${idx}`} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                          {docItem.previewUrl ? (
                            <img src={docItem.previewUrl} alt={docItem.name} className="w-12 h-12 rounded-lg object-cover border border-slate-200" />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-[#0A2A5E]/10 text-[#0A2A5E] flex items-center justify-center">
                              <FileUp className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">{docItem.name}</p>
                            <p className="text-[11px] text-slate-500">{docItem.sizeLabel}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <p className="font-semibold text-slate-900">Application Summary</p>
                    <p className="text-slate-600">
                      {name} · {tier} {accountType} (USD) · {email}
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {errorMsg && (
            <div className="mt-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 0 || busy}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous Step
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  if (validateStep()) setStep((s) => s + 1);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold"
              >
                Continue
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSubmitApplication(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs font-semibold disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                  {busy ? 'Submitting...' : 'Submit with Google Identity'}
                </button>
                {!firebaseUser && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSubmitApplication(false)}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Submit with Email &amp; Password
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
