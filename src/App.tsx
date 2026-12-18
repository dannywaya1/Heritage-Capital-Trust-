import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Lock, ShieldAlert } from 'lucide-react';
import { useFirestoreSync } from '@/hooks/useFirestoreSync';
import { JOAN_CANONICAL_EMAIL } from '@/services/firebase/bankingService';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ToastContainer } from '@/components/ToastContainer';
import { AdminAuthModal } from '@/components/AdminAuthModal';
import { CommandPalette } from '@/components/CommandPalette';
import { IdleSessionModal } from '@/components/IdleSessionModal';
import { SupportChatWidget } from '@/components/SupportChatWidget';
import { VoiceAssistantWidget } from '@/components/VoiceAssistantWidget';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { TransferModal } from '@/components/dashboard/TransferModal';
import { DepositModal } from '@/components/dashboard/DepositModal';
import { ReceiptModal } from '@/components/dashboard/ReceiptModal';
import { StatementModal } from '@/components/dashboard/StatementModal';

import { LandingPage } from '@/pages/LandingPage';

// Lazy-loaded secondary routes for fast initial load & optimal code splitting
const AboutPage = lazy(() => import('@/pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const CapabilitiesPage = lazy(() =>
  import('@/pages/CapabilitiesPage').then((m) => ({ default: m.CapabilitiesPage }))
);
const SecurityPage = lazy(() =>
  import('@/pages/SecurityPage').then((m) => ({ default: m.SecurityPage }))
);
const PlansPage = lazy(() => import('@/pages/PlansPage').then((m) => ({ default: m.PlansPage })));
const SupportPage = lazy(() => import('@/pages/SupportPage').then((m) => ({ default: m.SupportPage })));
const MaintenancePage = lazy(() => import('@/pages/MaintenancePage').then((m) => ({ default: m.MaintenancePage })));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const SignInPage = lazy(() => import('@/pages/auth/SignInPage').then((m) => ({ default: m.SignInPage })));
const SignUpWizardPage = lazy(() =>
  import('@/pages/auth/SignUpWizardPage').then((m) => ({ default: m.SignUpWizardPage }))
);
const PendingVerificationPage = lazy(() =>
  import('@/pages/onboarding/PendingVerificationPage').then((m) => ({ default: m.PendingVerificationPage }))
);
const RejectedKycPage = lazy(() =>
  import('@/pages/onboarding/RejectedKycPage').then((m) => ({ default: m.RejectedKycPage }))
);
const AccountRestrictedPage = lazy(() =>
  import('@/pages/onboarding/AccountRestrictedPage').then((m) => ({ default: m.AccountRestrictedPage }))
);

const OverviewPage = lazy(() =>
  import('@/pages/dashboard/OverviewPage').then((m) => ({ default: m.OverviewPage }))
);
const AccountsPage = lazy(() =>
  import('@/pages/dashboard/AccountsPage').then((m) => ({ default: m.AccountsPage }))
);
const TransactionsPage = lazy(() =>
  import('@/pages/dashboard/TransactionsPage').then((m) => ({ default: m.TransactionsPage }))
);
const LoansPage = lazy(() => import('@/pages/dashboard/LoansPage').then((m) => ({ default: m.LoansPage })));
const PaymentsPage = lazy(() =>
  import('@/pages/dashboard/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const CardsPage = lazy(() => import('@/pages/dashboard/CardsPage').then((m) => ({ default: m.CardsPage })));
const SettingsPage = lazy(() =>
  import('@/pages/dashboard/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Heritage Capital Trust – Private & Institutional Banking',
  '/capabilities': 'Banking Capabilities & Credit Modeler – Heritage Capital Trust',
  '/security': 'Custody Security & Governance – Heritage Capital Trust',
  '/plans': 'Account Tiers & Yield Estimator – Heritage Capital Trust',
  '/about': 'About Heritage Capital Trust – Institutional Stewardship',
  '/support': 'Global Private Client Desk & FAQ – Heritage Capital Trust',
  '/auth/signin': 'Client Sign In – Heritage Capital Trust',
  '/auth/signup': 'Open an Account (KYC) – Heritage Capital Trust',
  '/dashboard': 'Portfolio Overview – Heritage Capital Trust',
  '/dashboard/accounts': 'USD Treasury Accounts – Heritage Capital Trust',
  '/dashboard/transactions': 'Transaction Ledger – Heritage Capital Trust',
  '/dashboard/loans': 'Loans & Credit Facilities – Heritage Capital Trust',
  '/dashboard/payments': 'Bills & Scheduled Payees – Heritage Capital Trust',
  '/dashboard/cards': 'Virtual & Metallic Cards – Heritage Capital Trust',
  '/dashboard/settings': 'Security & Profile Settings – Heritage Capital Trust',
  '/admin': 'Executive Control Plane – Heritage Capital Trust',
};

function LoadingScreen({ label = 'Verifying Custody Session...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center"
    >
      <div className="w-10 h-10 rounded-full border-2 border-[#0A2A5E] border-t-[#D4AF37] animate-spin mb-4" />
      <p className="font-serif text-xl font-semibold text-[#0A2A5E]">Heritage Capital Trust</p>
      <p className="text-xs text-slate-500 mt-1">{label}</p>
    </div>
  );
}

function CustomerGuard() {
  const authReady = useAuthStore((s) => s.authReady);
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const userProfile = useAuthStore((s) => s.userProfile);
  const pendingSignup = useAuthStore((s) => s.pendingSignup);
  const profileLoading = useAuthStore((s) => s.profileLoading);

  if (!authReady || profileLoading) {
    return <LoadingScreen />;
  }

  if (!firebaseUser && !sessionToken) {
    return <Navigate to="/auth/signin" replace />;
  }

  if (pendingSignup?.status === 'rejected' || userProfile?.kycStatus === 'rejected') {
    return <Navigate to="/onboarding/rejected" replace />;
  }

  if (!userProfile || userProfile.kycStatus === 'pending') {
    return <Navigate to="/onboarding/pending" replace />;
  }

  const isIdentityVerified =
    Boolean(sessionToken) ||
    Boolean(firebaseUser?.emailVerified) ||
    (firebaseUser?.email || '').toLowerCase() === JOAN_CANONICAL_EMAIL ||
    userProfile.kycStatus === 'approved';

  if (!isIdentityVerified) {
    return <Navigate to="/onboarding/pending" replace />;
  }

  if (userProfile.status === 'frozen' || userProfile.status === 'closed') {
    return <Navigate to="/account-restricted" replace />;
  }

  return <DashboardLayout />;
}

function AdminGuard({ children }: { children: ReactNode }) {
  const authReady = useAuthStore((s) => s.authReady);
  const firebaseUser = useAuthStore((s) => s.firebaseUser);
  const sessionToken = useAuthStore((s) => s.sessionToken);
  const userProfile = useAuthStore((s) => s.userProfile);
  const profileLoading = useAuthStore((s) => s.profileLoading);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isSupport = useAuthStore((s) => s.isSupport);
  const adminSessionToken = useAuthStore((s) => s.adminSessionToken);
  const openModal = useUIStore((s) => s.openModal);

  if (!authReady || profileLoading) {
    return <LoadingScreen label="Validating Executive Clearance..." />;
  }

  const hasIdentity = Boolean(firebaseUser || sessionToken);
  const actorEmail = firebaseUser?.email || userProfile?.email || 'Executive User';

  if (!hasIdentity || (!isAdmin && !isSupport)) {
    return (
      <div className="min-h-screen bg-[#06152D] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0A2A5E] border border-white/15 rounded-2xl p-8 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold">Executive Clearance Required</h1>
          <p className="text-sm text-slate-300">
            Access to the Heritage Capital Trust control plane is restricted to verified executive and compliance personnel.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openModal('adminAuth')}
              className="px-5 py-2.5 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold"
            >
              Authenticate Executive Access
            </button>
            <a href="/" className="text-xs text-slate-300 hover:text-white px-3 py-2">
              Return Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!adminSessionToken) {
    return (
      <div className="min-h-screen bg-[#06152D] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0A2A5E] border border-white/15 rounded-2xl p-8 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold">Verify Executive Passcode</h1>
          <p className="text-sm text-slate-300">
            Signed in as {actorEmail}. Complete server-side passcode verification to unlock the executive console.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openModal('adminAuth')}
              className="px-5 py-2.5 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold"
            >
              Enter Executive Passcode
            </button>
            <a href="/dashboard" className="text-xs text-slate-300 hover:text-white px-3 py-2">
              Client Portal
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppShell() {
  useFirestoreSync();
  const location = useLocation();
  const platformSettings = useBankingStore((s) => s.platformSettings);
  const isAdmin = useAuthStore((s) => s.isAdmin);

  // Sync dynamic document title, canonical URL, OpenGraph URL, and scroll position on route transitions
  useEffect(() => {
    const title = ROUTE_TITLES[location.pathname] || 'Heritage Capital Trust – Private & Institutional Banking';
    document.title = title;

    const canonicalUrl = `${window.location.origin}${location.pathname}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;

    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  const isAdminOrSignInRoute =
    location.pathname.startsWith('/admin') || location.pathname.startsWith('/auth/signin');

  if (platformSettings.maintenanceMode && !isAdmin && !isAdminOrSignInRoute) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <MaintenancePage />
        <ToastContainer />
        <AdminAuthModal />
      </Suspense>
    );
  }

  return (
    <>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/capabilities" element={<CapabilitiesPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/auth/signin" element={<SignInPage />} />
          <Route path="/auth/signup" element={<SignUpWizardPage />} />
          <Route path="/onboarding/pending" element={<PendingVerificationPage />} />
          <Route path="/onboarding/rejected" element={<RejectedKycPage />} />
          <Route path="/account-restricted" element={<AccountRestrictedPage />} />

          <Route path="/dashboard" element={<CustomerGuard />}>
            <Route index element={<OverviewPage />} />
            <Route path="accounts" element={<AccountsPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="loans" element={<LoansPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="cards" element={<CardsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route
            path="/admin"
            element={
              <AdminGuard>
                <AdminDashboardPage />
              </AdminGuard>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>

      {/* Global Overlays, Modals & Concierge Widgets */}
      <ToastContainer />
      <AdminAuthModal />
      <CommandPalette />
      <IdleSessionModal />
      <TransferModal />
      <DepositModal />
      <ReceiptModal />
      <StatementModal />
      <SupportChatWidget />
      <VoiceAssistantWidget />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
