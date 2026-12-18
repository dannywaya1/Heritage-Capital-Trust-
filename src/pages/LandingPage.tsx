import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { ACCOUNT_TIERS, CAPABILITIES, FAQS, TESTIMONIALS } from '@/data/publicCatalog';
import { submitContactRequest } from '@/services/firebase/bankingService';
import { useUIStore } from '@/store/useUIStore';

const contactSchema = z.object({
  name: z.string().min(2, 'Enter your full name.'),
  email: z.string().email('Enter a valid institutional or personal email.'),
  subject: z.string().min(3, 'Enter an inquiry subject.'),
  message: z.string().min(10, 'Provide at least 10 characters describing your inquiry.'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function LandingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openModal = useUIStore((s) => s.openModal);
  const openFeatureDetail = useUIStore((s) => s.openFeatureDetail);
  const addToast = useUIStore((s) => s.addToast);

  const [testimonialIdx, setTestimonialIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTestimonialIdx((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  const onContactSubmit = async (values: ContactFormValues) => {
    try {
      await submitContactRequest(values);
      setContactSent(true);
      reset();
      addToast({
        title: 'Advisory Inquiry Received',
        description: 'A Heritage Capital Trust banker will respond to your email shortly.',
        variant: 'success',
      });
    } catch {
      addToast({
        title: 'Submission Interrupted',
        description: 'Unable to record your inquiry right now. Please try again.',
        variant: 'error',
      });
    }
  };

  return (
    <PublicLayout>
      {/* Hero Section with Architectural Banking Headquarters Backdrop */}
      <section aria-labelledby="hero-heading" className="relative text-white overflow-hidden bg-[#06152D]">
        <img
          src="/src/assets/images/hero_bank_headquarters_1797542215000.jpg"
          alt="Heritage Capital Trust Institutional Banking Headquarters"
          referrerPolicy="no-referrer"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#040E21]/95 via-[#06152D]/84 to-[#06152D]/58"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#040E21]/92 via-transparent to-[#040E21]/50"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-7 flex flex-col justify-center"
            >
              <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#D4AF37] mb-3 sm:mb-4">
                Heritage Capital Trust · Private &amp; Institutional Banking
              </p>

              <h1
                id="hero-heading"
                className="font-serif font-semibold tracking-tight text-white leading-[1.06] max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.9rem)' }}
              >
                {t('hero.headline')}
              </h1>
              <p className="mt-6 text-base sm:text-lg text-slate-200 max-w-xl leading-relaxed">
                {t('hero.subheadline')}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  to="/auth/signup"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg hct-gold-gradient text-[#06152D] font-semibold text-sm hover:brightness-105 transition-all whitespace-nowrap shrink-0 shadow-lg"
                >
                  {t('hero.ctaPrimary')}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/auth/signin"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg hct-liquid-glass-dark hover:bg-white/15 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                >
                  {t('hero.ctaSecondary')}
                </Link>
              </div>

              <div className="mt-12 pt-8 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 gap-6">
                <div>
                  <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#D4AF37]">$4.8B+</p>
                  <p className="text-xs text-slate-300 mt-1">USD Assets Under Custody</p>
                </div>
                <div>
                  <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white">4.65% APY</p>
                  <p className="text-xs text-slate-300 mt-1">High-Yield Treasury Reserve</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white">99.99%</p>
                  <p className="text-xs text-slate-300 mt-1">Fedwire Settlement Uptime</p>
                </div>
              </div>
            </motion.div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden hct-liquid-glass-dark hct-liquid-sheen transition-transform duration-200 hover:-translate-y-0.5">
                <div className="relative h-48 sm:h-52 overflow-hidden border-b border-white/10">
                  <img
                    src="/src/assets/images/hero_heritage_vault_1797527857236.jpg"
                    alt="Heritage Capital Trust Private Banking Atrium"
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#06152D] via-[#06152D]/35 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 text-white">
                    <p className="text-[11px] text-[#D4AF37] font-semibold tracking-wider uppercase">
                      New York · London · Zurich Custody
                    </p>
                    <p className="font-serif text-xl font-semibold mt-0.5">
                      Institutional Capital Stewardship
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-white/8 border border-white/12 p-3.5">
                      <p className="text-slate-300">Clearing Network</p>
                      <p className="font-mono font-semibold text-white mt-1 tabular-nums">ABA 021000021</p>
                      <p className="text-[11px] text-[#D4AF37] mt-0.5">Direct Fedwire &amp; ACH</p>
                    </div>
                    <div className="rounded-xl bg-white/8 border border-white/12 p-3.5">
                      <p className="text-slate-300">Private Treasury</p>
                      <p className="font-mono font-semibold text-white mt-1 tabular-nums">4.85% APY</p>
                      <p className="text-[11px] text-emerald-300 mt-0.5">Institutional Tier</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="text-slate-200 font-medium">Private Mandate &amp; Corporate Credit</p>
                      <p className="text-slate-400 mt-0.5">Dedicated relationship underwriting</p>
                    </div>
                    <Link
                      to="/auth/signup?plan=Private"
                      className="inline-flex items-center gap-1.5 text-[#D4AF37] hover:text-white font-semibold whitespace-nowrap shrink-0 transition-colors py-1.5 px-2 rounded-md"
                    >
                      Inquire
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Liquid Glass Bento Grid */}
      <section id="capabilities" aria-labelledby="capabilities-heading" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10 sm:mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#1E4B8F] tracking-wide mb-2">
              Core Institutional Capabilities
            </p>
            <h2 id="capabilities-heading" className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900">
              Engineered for Precision USD Treasury &amp; Private Credit
            </h2>
            <p className="mt-3 text-slate-600 text-base leading-relaxed">
              Every capability runs on real-time synchronized ledger infrastructure with automated oversight and direct specialist support.
            </p>
          </div>
          <Link
            to="/capabilities"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A2A5E] hover:text-[#1E4B8F] py-2"
          >
            Explore All Capabilities &amp; Credit Modeler <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap, idx) => {
            const Icon = cap.icon;
            const spanClass = idx === 0 ? 'lg:col-span-2' : '';
            return (
              <div
                key={cap.num}
                className={`${spanClass} group hct-liquid-glass hct-liquid-sheen hct-card-interactive rounded-2xl p-6 sm:p-7 flex flex-col justify-between hover:border-[#1E4B8F]/40`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-xs text-[#1E4B8F] font-semibold">
                      {cap.num}. {cap.sla.split('·')[0].trim()}
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-[#0A2A5E]/10 group-hover:bg-[#0A2A5E] text-[#0A2A5E] group-hover:text-[#D4AF37] transition-colors flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  {idx === 2 && (
                    <div className="mb-4 rounded-xl overflow-hidden border border-white/60 h-36 bg-slate-900">
                      <img
                        src="/src/assets/images/private_gold_card_1797527856441.jpg"
                        alt="Heritage Capital Trust Private Metallic Card"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  )}

                  <h3 className="font-serif text-2xl font-semibold text-slate-900 mb-2">
                    {cap.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{cap.summary}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/70 flex items-center justify-between">
                  <span className="text-xs text-slate-500">USD Only · Real-Time Ledger</span>
                  <button
                    type="button"
                    onClick={() => openFeatureDetail(cap)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A2A5E] hover:text-[#1E4B8F] whitespace-nowrap py-1.5 px-2 -mr-2 rounded-md transition-colors cursor-pointer"
                  >
                    Learn more
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security & Compliance Section */}
      <section id="security" aria-labelledby="security-heading" className="py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="hct-liquid-glass rounded-3xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-64 sm:h-72 lg:h-full min-h-[280px] rounded-2xl overflow-hidden border border-white/70 bg-slate-900">
                <img
                  src="/src/assets/images/wealth_advisory_suite_1797527857540.jpg"
                  alt="Heritage Capital Trust Executive Risk & Compliance Suite"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#1E4B8F] mb-2">
                Security &amp; Regulatory Governance
              </p>
              <h2 id="security-heading" className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900">
                Multi-Layer Custody Protection Without Friction
              </h2>
              <p className="mt-4 text-slate-600 text-base leading-relaxed">
                Every monetary transfer, loan underwriting decision, and account modification is verified through role-enforced security rules, threshold anomaly detection, and an immutable executive audit ledger.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-[#0A2A5E]" />
                    Biometric &amp; TOTP 2FA Readiness
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Verified session gating, 15-minute idle timeout, and re-authentication for sensitive PAN reveals.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Lock className="w-4 h-4 text-[#0A2A5E]" />
                    Real-Time Fraud Thresholding
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Transfers exceeding institutional risk limits are automatically flagged for executive compliance verification.
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => openModal('whitepaper')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#0A2A5E]" />
                  Read Security Architecture Whitepaper
                </button>
                <Link
                  to="/security"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold text-[#0A2A5E] hover:underline"
                >
                  Visit Security Center <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Account Tiers & Comparison Matrix */}
      <section id="accounts" aria-labelledby="accounts-heading" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10 sm:mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#1E4B8F] mb-2">Account Tiers</p>
            <h2 id="accounts-heading" className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900">
              Select the Mandate Built for Your Capital
            </h2>
          </div>
          <Link
            to="/plans"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A2A5E] hover:text-[#1E4B8F] py-2"
          >
            Compare Yield &amp; Fee Estimator <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ACCOUNT_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`hct-card-interactive hct-liquid-sheen rounded-2xl p-6 sm:p-7 flex flex-col justify-between border ${
                tier.highlighted
                  ? 'hct-liquid-glass-dark text-white border-[#D4AF37]/40'
                  : 'hct-liquid-glass text-slate-900 hover:border-[#1E4B8F]/40'
              }`}
            >
              <div>
                <p className={`text-xs font-medium ${tier.highlighted ? 'text-[#D4AF37]' : 'text-[#1E4B8F]'}`}>
                  {tier.audience}
                </p>
                <h3 className="font-serif text-3xl font-semibold mt-1">{tier.name}</h3>
                <p className={`text-sm font-mono tabular-nums mt-2 ${tier.highlighted ? 'text-slate-200' : 'text-slate-600'}`}>
                  {tier.monthlyFee}
                </p>

                <div className={`my-6 py-4 border-y text-xs space-y-2 ${tier.highlighted ? 'border-white/15 text-slate-200' : 'border-slate-200/70 text-slate-600'}`}>
                  <div className="flex justify-between">
                    <span>Savings Yield</span>
                    <span className="font-mono font-semibold">{tier.apy}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Transfer Ceiling</span>
                    <span className="font-mono font-semibold">{tier.dailyLimit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Wire Settlement</span>
                    <span className="font-mono font-semibold">{tier.wireFee}</span>
                  </div>
                </div>

                <ul className="space-y-3 text-sm">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 mt-0.5 ${tier.highlighted ? 'text-[#D4AF37]' : 'text-[#0A2A5E]'}`} />
                      <span className={tier.highlighted ? 'text-slate-100' : 'text-slate-700'}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/auth/signup?plan=${tier.name}`)}
                className={`mt-8 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tier.highlighted
                    ? 'hct-gold-gradient text-[#06152D] hover:brightness-105'
                    : 'bg-[#0A2A5E] text-white hover:bg-[#1E4B8F]'
                }`}
              >
                Open {tier.name} Account
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Client Endorsements & Institutional Partners */}
      <section aria-labelledby="endorsements-heading" className="py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#1E4B8F] mb-2">Institutional Endorsements</p>
              <h2 id="endorsements-heading" className="font-serif text-3xl font-semibold text-slate-900">
                Trusted by Treasurers &amp; Private Principals
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous endorsement"
                onClick={() => setTestimonialIdx((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hct-liquid-glass hover:bg-white text-slate-700 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next endorsement"
                onClick={() => setTestimonialIdx((prev) => (prev + 1) % TESTIMONIALS.length)}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hct-liquid-glass hover:bg-white text-slate-700 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="hct-liquid-glass rounded-3xl p-6 sm:p-8 md:p-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={testimonialIdx}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center"
              >
                <div className="md:col-span-3">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-36 md:h-36 rounded-2xl overflow-hidden border border-white/70 bg-slate-200 shadow-sm">
                    <img
                      src={TESTIMONIALS[testimonialIdx].image}
                      alt={TESTIMONIALS[testimonialIdx].name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="md:col-span-9 space-y-4">
                  <p className="font-serif text-xl sm:text-2xl text-slate-900 leading-snug">
                    “{TESTIMONIALS[testimonialIdx].quote}”
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="font-semibold text-slate-900">{TESTIMONIALS[testimonialIdx].name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{TESTIMONIALS[testimonialIdx].role}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#0A2A5E] font-medium">
                      {TESTIMONIALS[testimonialIdx].metric}
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 text-xs sm:text-sm font-serif font-semibold text-slate-500 text-center sm:text-left">
            <span>NORTHBRIDGE BIOSYSTEMS</span>
            <span>VANCE MERIDIAN HOLDINGS</span>
            <span>ALDERMAN LOGISTICS GROUP</span>
            <span>KENWORTH CAPITAL PARTNERS</span>
            <span className="col-span-2 sm:col-span-1">SOLIS INFRASTRUCTURE CORP</span>
          </div>
        </div>
      </section>

      {/* FAQ & Contact Section */}
      <section id="support" aria-labelledby="faq-heading" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div>
              <p className="text-xs font-semibold text-[#1E4B8F] mb-2">Frequently Asked Questions</p>
              <h2 id="faq-heading" className="font-serif text-3xl font-semibold text-slate-900">
                Governance, Custody &amp; Operations
              </h2>
            </div>
            <Link to="/support" className="text-xs font-semibold text-[#0A2A5E] hover:underline">
              Global Desks &amp; Wire Routing →
            </Link>
          </div>

          <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5 sm:py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-medium text-sm text-slate-900 hover:text-[#0A2A5E] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                      >
                        <p className="mt-2 pb-1 text-sm text-slate-600 leading-relaxed pr-4 sm:pr-6">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="hct-liquid-glass rounded-2xl p-7">
            <p className="text-xs font-semibold text-[#1E4B8F] mb-1">Private Client Desk</p>
            <h3 className="font-serif text-2xl font-semibold text-slate-900 mb-2">
              Request an Institutional Consultation
            </h3>
            <p className="text-xs text-slate-600 mb-6">
              Submit an inquiry directly to our treasury &amp; private banking specialists.
            </p>

            {contactSent ? (
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-3">
                <p className="text-sm font-semibold">Inquiry Logged Successfully</p>
                <p className="text-xs leading-relaxed">
                  Our advisory desk has recorded your message and will respond to your email within one business day.
                </p>
                <button
                  type="button"
                  onClick={() => setContactSent(false)}
                  className="text-xs font-semibold underline cursor-pointer"
                >
                  Send another inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(onContactSubmit)(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    {...register('name')}
                    placeholder="Jordan Vance"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                  />
                  {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    {...register('email')}
                    placeholder="jordan@organization.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                  />
                  {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    {...register('subject')}
                    placeholder="Private Treasury Onboarding"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                  />
                  {errors.subject && <p className="text-xs text-rose-600 mt-1">{errors.subject.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
                  <textarea
                    rows={3}
                    {...register('message')}
                    placeholder="Share your liquidity, credit, or corporate account requirements..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0A2A5E]"
                  />
                  {errors.message && <p className="text-xs text-rose-600 mt-1">{errors.message.message}</p>}
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0A2A5E] hover:bg-[#1E4B8F] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {isSubmitting ? 'Sending Inquiry...' : 'Submit Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
