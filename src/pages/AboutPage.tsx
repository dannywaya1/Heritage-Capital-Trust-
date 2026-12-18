import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Globe2, Scale, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';

export function AboutPage() {
  return (
    <PublicLayout>
      <section className="relative bg-[#06152D] text-white overflow-hidden">
        <img
          src="/src/assets/images/hero_heritage_vault_1797527857236.jpg"
          alt="Heritage Capital Trust Institutional Heritage Vault"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#040E21]/95 via-[#06152D]/82 to-[#06152D]/55"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#D4AF37] mb-3">
            Institutional Stewardship · Est. Custody Standard
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            Stewardship Built for Multi-Generational &amp; Corporate Liquidity
          </h1>
          <p className="mt-4 text-base text-slate-200 max-w-3xl leading-relaxed">
            Heritage Capital Trust N.A. delivers unified USD treasury operations, institutional lending, and private banking custody with real-time settlement transparency.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Building2,
              title: 'Regulated Institutional Charter',
              body: 'Operating under strict capital adequacy ratios with segregated client custody and transparent fee schedules.',
            },
            {
              icon: ShieldCheck,
              title: 'Continuous Audit Governance',
              body: 'Every administrative adjustment, credit underwriting decision, and high-value wire passes immutable dual-control audit logging.',
            },
            {
              icon: Globe2,
              title: 'Global Client Accessibility',
              body: 'Full support across eight world languages, localized voice banking, and 24/7 private client specialist coverage.',
            },
            {
              icon: Scale,
              title: 'Single-Currency Clarity',
              body: 'All deposits, yields, credit lines, and settlement statements operate cleanly in United States Dollars (USD).',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="hct-liquid-glass hct-liquid-sheen hct-card-interactive rounded-2xl p-6 sm:p-7 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#0A2A5E]/10 text-[#0A2A5E] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-serif text-2xl font-semibold text-slate-900">{item.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>

        <div className="hct-liquid-glass-dark rounded-3xl p-8 sm:p-10 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-serif text-3xl font-semibold">Ready to Establish a Custody Relationship?</h2>
            <p className="text-sm text-slate-300">
              Complete our six-step digital KYC application or speak directly with a director at our New York, London, or Zurich desk.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/auth/signup"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg hct-gold-gradient text-[#06152D] text-sm font-semibold hover:brightness-105"
            >
              Open an Account <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/support"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/25 bg-white/10 text-white text-sm font-medium hover:bg-white/20"
            >
              Contact Client Desk
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
