import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Menu, Shield, ShieldCheck, Users, Database, X } from 'lucide-react';
import { BrandMark } from '@/components/BrandMark';
import { LanguageSelector } from '@/components/LanguageSelector';
import { PWAInstallButton } from '@/components/PWAInstallButton';
import { PublicModals } from '@/components/PublicModals';
import { TREASURY_TICKER_ITEMS } from '@/data/publicCatalog';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';

interface PublicLayoutProps {
  children: ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const settings = useBankingStore((s) => s.platformSettings);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const isSupport = useAuthStore((s) => s.isSupport);
  const adminSessionToken = useAuthStore((s) => s.adminSessionToken);
  const openModal = useUIStore((s) => s.openModal);
  const openAdminAuth = useUIStore((s) => s.openAdminAuth);

  const goToExecutive = (path: string) => {
    setMobileMenuOpen(false);
    if (adminSessionToken) navigate(path);
    else openAdminAuth(path);
  };

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'fdic' | null>(null);
  const [innerFilingOpen, setInnerFilingOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinks = [
    { to: '/capabilities', label: t('nav.features') },
    { to: '/security', label: t('nav.security') },
    { to: '/plans', label: t('nav.plans') },
    { to: '/about', label: t('nav.about') },
    { to: '/support', label: t('nav.support') },
  ];

  const closeLegal = () => {
    setInnerFilingOpen(false);
    setLegalModal(null);
  };

  return (
    <div className="min-h-screen hct-ambient-canvas text-slate-900 flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#0A2A5E] focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Live Global Announcement Banner */}
      {settings.announcement && (
        <div className="bg-[#0A2A5E] text-white text-xs py-2 px-4 text-center border-b border-[#D4AF37]/30">
          <span className="font-medium text-[#D4AF37] mr-2">Institutional Notice:</span>
          <span>{settings.announcement}</span>
        </div>
      )}

      {/* Strict 3-Zone Liquid Glass Header */}
      <header
        className={`sticky top-0 z-40 hct-safe-top transition-all duration-200 ${
          scrolled
            ? 'hct-glass border-b border-white/70 shadow-sm'
            : 'bg-white/88 backdrop-blur-md border-b border-slate-200/70'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sm:gap-6">
          <BrandMark navigateTo="/" />

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  data-active={active ? 'true' : undefined}
                  className={`hct-nav-link hover:text-[#0A2A5E] transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#0A2A5E] font-semibold' : ''
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <div className="hidden md:block">
              <PWAInstallButton variant="header" />
            </div>
            <div className="hidden sm:block">
              <LanguageSelector compact />
            </div>
            {(isAdmin || isSupport) && (
              <button
                type="button"
                onClick={() => goToExecutive('/admin')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-[#0A2A5E]/25 bg-[#0A2A5E]/5 hover:bg-[#0A2A5E]/10 text-[#0A2A5E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Executive Console</span>
              </button>
            )}
            <Link
              to="/auth/signin"
              className="hidden sm:inline-block text-sm font-medium text-slate-700 hover:text-[#0A2A5E] transition-colors whitespace-nowrap shrink-0 px-1.5 py-2"
            >
              {t('nav.signIn')}
            </Link>
            <Link
              to="/auth/signup"
              className="px-3.5 sm:px-4 py-2 min-h-[40px] inline-flex items-center rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              {t('nav.openAccount')}
            </Link>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

      </header>

      {/* Scrolling USD Financial Benchmark Ticker */}
      <div
        aria-label="Institutional USD Rates and Clearing Benchmarks"
        className="hct-ticker-viewport bg-[#06152D] text-slate-200 border-b border-white/10 h-7 flex items-center overflow-hidden select-none"
      >
        <div className="hct-ticker-track">
          {[...TREASURY_TICKER_ITEMS, ...TREASURY_TICKER_ITEMS].map((item, idx) => (
            <div
              key={`${item.label}-${idx}`}
              className="inline-flex items-center gap-2.5 px-5 sm:px-6 text-[11px] whitespace-nowrap border-r border-white/10"
            >
              <span className="font-semibold tracking-wider text-slate-400">{item.label}</span>
              <span className="font-mono tabular-nums font-semibold text-[#D4AF37]">{item.value}</span>
              <span className="text-slate-400">{item.note}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-slate-950/60 backdrop-blur-sm flex justify-end"
          >
            <motion.nav
              aria-label="Mobile Navigation"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-80 max-w-[85vw] h-full hct-liquid-modal p-6 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] flex flex-col justify-between shadow-2xl overflow-y-auto"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <BrandMark navigateTo="/" />
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex flex-col space-y-1">
                  {navLinks.map((item) => {
                    const active = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-3 min-h-[44px] rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-[#0A2A5E] text-white'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-[#0A2A5E]'
                        }`}
                      >
                        <span>{item.label}</span>
                        <ArrowRight className={`w-4 h-4 ${active ? 'text-[#D4AF37]' : 'text-slate-400'}`} />
                      </Link>
                    );
                  })}
                </div>

                {(isAdmin || isSupport) && (
                  <div className="pt-4 border-t border-slate-200 space-y-1.5">
                    <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Executive Control Plane
                    </p>
                    <button
                      type="button"
                      onClick={() => goToExecutive('/admin')}
                      className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#0A2A5E] flex items-center justify-between"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#D4AF37]" /> Executive Overview
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goToExecutive('/admin?tab=users')}
                      className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#0A2A5E] flex items-center justify-between"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#D4AF37]" /> Manage All Users
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => goToExecutive('/admin?tab=settings')}
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-[#0A2A5E] flex items-center justify-between"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Database className="w-4 h-4 text-[#D4AF37]" /> Platform &amp; Settings
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Language</span>
                  <LanguageSelector />
                </div>
              </div>

              <div className="space-y-3 pt-6 border-t border-slate-200">
                <PWAInstallButton variant="sidebar" />
                <Link
                  to="/auth/signin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] flex items-center justify-center rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/auth/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[44px] flex items-center justify-center rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-sm font-semibold"
                >
                  {t('nav.openAccount')}
                </Link>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Unified Institutional Footer */}
      <footer className="bg-[#06152D] text-slate-300 pt-12 pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-4 gap-8 sm:gap-10 pb-10 border-b border-white/10">
          <div className="md:col-span-2 space-y-4">
            <BrandMark tone="light" navigateTo="/" />
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">
              Heritage Capital Trust N.A. Member FDIC. Institutional USD custody, commercial treasury, and private client credit facilities governed under federal banking standards.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <LanguageSelector variant="dark" />
              <PWAInstallButton variant="footer" />
            </div>
          </div>
          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-white mb-3">Institution</p>
            <Link to="/capabilities" className="block hover:text-white transition-colors">Banking Capabilities</Link>
            <Link to="/plans" className="block hover:text-white transition-colors">Account Tiers &amp; Yields</Link>
            <Link to="/security" className="block hover:text-white transition-colors">Custody &amp; Security</Link>
            <Link to="/about" className="block hover:text-white transition-colors">About Heritage Capital Trust</Link>
            <Link to="/support" className="block hover:text-white transition-colors">Global Client Desk</Link>
            <Link to="/auth/signup" className="block text-[#D4AF37] hover:text-white transition-colors font-medium">
              Open Account (KYC)
            </Link>
          </div>
          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-white mb-3">Compliance &amp; Legal</p>
            <button
              type="button"
              onClick={() => openModal('whitepaper')}
              className="block hover:text-white text-left cursor-pointer"
            >
              Security Architecture Whitepaper
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="block hover:text-white text-left cursor-pointer"
            >
              Account Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="block hover:text-white text-left cursor-pointer"
            >
              Privacy &amp; Data Protection
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('fdic')}
              className="block hover:text-white text-left cursor-pointer"
            >
              FDIC &amp; Regulatory Disclosures
            </button>
            <Link to="/auth/signin" className="block hover:text-white pt-1">
              Client Portal Sign In
            </Link>
            {(isAdmin || isSupport) && (
              <button
                type="button"
                onClick={() => goToExecutive('/admin')}
                className="block text-[#D4AF37] hover:text-white text-left font-medium cursor-pointer"
              >
                Executive Control Plane
              </button>
            )}
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-6 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Heritage Capital Trust N.A. All rights reserved.</span>
          <span className="text-slate-300 font-medium">{t('hero.trust')}</span>
          <span>USD Global Settlement Currency</span>
        </div>
      </footer>

      <PublicModals />

      {/* Legal Disclosures Modal + Inner Charter Filing Schedule Modal */}
      <AnimatePresence>
        {legalModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeLegal}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-lg w-full hct-liquid-modal rounded-2xl p-6 space-y-4 overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-2xl font-semibold text-slate-900">
                  {legalModal === 'terms'
                    ? 'Account Terms & Conditions'
                    : legalModal === 'privacy'
                    ? 'Privacy & Data Protection'
                    : 'FDIC & Regulatory Disclosures'}
                </h3>
                <button
                  type="button"
                  aria-label="Close legal disclosure"
                  onClick={closeLegal}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                {legalModal === 'terms'
                  ? settings.termsAndConditions
                  : legalModal === 'privacy'
                  ? 'Heritage Capital Trust isolates personally identifiable banking records to authenticated account owners and authorized compliance officers. We never sell or syndicate client financial records to third-party brokers.'
                  : 'Deposits held at Heritage Capital Trust N.A. are eligible for FDIC pass-through coverage up to $250,000 per depositor, per insured ownership category, subject to federal regulatory guidelines.'}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setInnerFilingOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Inspect Regulatory Charter Details
                </button>
                <button
                  type="button"
                  onClick={closeLegal}
                  className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
              </div>

              {/* Inner Modal: Institutional Charter & Custody Filing */}
              <AnimatePresence>
                {innerFilingOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 }}
                    className="absolute inset-0 z-10 hct-liquid-modal p-6 flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div>
                          <p className="text-[11px] font-mono text-[#1E4B8F]">FEDERAL CUSTODY FILING</p>
                          <h4 className="font-serif text-xl font-semibold text-slate-900">
                            Charter &amp; Pass-Through Schedule
                          </h4>
                        </div>
                        <button
                          type="button"
                          aria-label="Close charter details"
                          onClick={() => setInnerFilingOpen(false)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-2.5 text-xs">
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                          <span className="text-slate-600">Chartered Entity</span>
                          <span className="font-semibold text-slate-900">Heritage Capital Trust N.A.</span>
                        </div>
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                          <span className="text-slate-600">Primary Settlement Currency</span>
                          <span className="font-mono font-semibold text-[#0A2A5E]">USD ($)</span>
                        </div>
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                          <span className="text-slate-600">Fedwire Routing Identifier</span>
                          <span className="font-mono font-semibold text-slate-900">ABA 021000021</span>
                        </div>
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                          <span className="text-slate-600">Standard Deposit Coverage</span>
                          <span className="font-mono font-semibold text-emerald-700">$250,000 per Category</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setInnerFilingOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Back to Notice
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          closeLegal();
                          navigate('/support');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
                      >
                        Contact Compliance Desk
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
