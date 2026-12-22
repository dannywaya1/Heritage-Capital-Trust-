import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, ChevronDown, Copy, Globe2, MapPin, Phone, Search, Send, X } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { FAQS, REGIONAL_DESKS } from '@/data/publicCatalog';
import { submitContactRequest } from '@/services/firebase/bankingService';
import { useUIStore } from '@/store/useUIStore';

const contactSchema = z.object({
  name: z.string().min(2, 'Enter your full name.'),
  email: z.string().email('Enter a valid institutional or personal email.'),
  subject: z.string().min(3, 'Enter an inquiry subject.'),
  message: z.string().min(10, 'Provide at least 10 characters describing your inquiry.'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function SupportPage() {
  const addToast = useUIStore((s) => s.addToast);
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactSent, setContactSent] = useState(false);
  const [selectedDesk, setSelectedDesk] = useState<(typeof REGIONAL_DESKS)[number] | null>(null);
  const [wireSheetOpen, setWireSheetOpen] = useState(false);
  const [copiedSwift, setCopiedSwift] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({ resolver: zodResolver(contactSchema) });

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const onContactSubmit = async (values: ContactFormValues) => {
    try {
      await submitContactRequest(values);
      setContactSent(true);
      reset();
      addToast({
        title: 'Advisory Inquiry Received',
        description: 'A Heritage Capital Trust specialist will respond promptly.',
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
      <section className="relative bg-[#06152D] text-white overflow-hidden">
        <img
          src="/src/assets/images/enterprise_wealth_pavilion_1797748453810.jpg"
          alt="Heritage Capital Trust Global Private Client Desk Boardroom"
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
            24/7 Private Client Support
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            Global Advisory Desks &amp; Treasury Governance Support
          </h1>
          <p className="mt-4 text-base text-slate-200 max-w-2xl leading-relaxed">
            Reach our New York, London, and Zurich client desks, browse settlement guidelines, or submit a direct consultation brief.
          </p>
        </div>
      </section>

      {/* Regional Custody Desks */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {REGIONAL_DESKS.map((desk) => (
            <div
              key={desk.city}
              className="hct-liquid-glass hct-liquid-sheen hct-card-interactive rounded-2xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1E4B8F]">
                  <Globe2 className="w-4 h-4 text-[#D4AF37]" />
                  <span>{desk.swift}</span>
                </div>
                <h2 className="font-serif text-2xl font-semibold text-slate-900">{desk.city}</h2>
                <p className="text-xs text-slate-600 flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{desk.address}</span>
                </p>
                <p className="text-xs font-mono text-slate-800 flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{desk.phone}</span>
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">{desk.hours.split('·')[0]}</span>
                <button
                  type="button"
                  onClick={() => setSelectedDesk(desk)}
                  className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                >
                  Desk Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Searchable FAQ + Live Consultation Form */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#1E4B8F] mb-2">Knowledge Base</p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900">
              Governance, Custody &amp; Operations FAQ
            </h2>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Filter questions by Fedwire, KYC, FDIC, or cards..."
              className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl hct-liquid-glass focus:outline-none"
            />
          </div>

          <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
            {filteredFaqs.length === 0 ? (
              <p className="py-8 text-xs text-slate-500">No questions matched your filter.</p>
            ) : (
              filteredFaqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-3.5">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-medium text-sm text-slate-900 hover:text-[#0A2A5E] transition-colors cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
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
                          <p className="mt-2 pb-1 text-sm text-slate-600 leading-relaxed pr-4">{item.a}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="hct-liquid-glass rounded-2xl p-7">
            <p className="text-xs font-semibold text-[#1E4B8F] mb-1">Private Client Desk</p>
            <h2 className="font-serif text-2xl font-semibold text-slate-900 mb-2">
              Request an Institutional Consultation
            </h2>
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

      {/* Regional Desk Modal + Inner Correspondent Routing Instructions Modal */}
      <AnimatePresence>
        {selectedDesk && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setWireSheetOpen(false);
              setSelectedDesk(null);
            }}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full hct-liquid-modal rounded-2xl overflow-hidden"
            >
              <div className="hct-hero-gradient px-6 py-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-[#D4AF37]">{selectedDesk.swift}</p>
                  <h3 className="font-serif text-xl font-semibold">{selectedDesk.city}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setWireSheetOpen(false);
                    setSelectedDesk(null);
                  }}
                  className="p-1.5 rounded-lg hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-3 text-xs">
                <div className="p-3 rounded-xl hct-liquid-glass">
                  <p className="text-slate-500">Physical Address</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedDesk.address}</p>
                </div>
                <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                  <span className="text-slate-500">Direct Telephone</span>
                  <span className="font-mono font-semibold text-slate-900">{selectedDesk.phone}</span>
                </div>
                <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                  <span className="text-slate-500">Operating Hours</span>
                  <span className="font-medium text-slate-900 text-right">{selectedDesk.hours}</span>
                </div>
                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWireSheetOpen(true)}
                    className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                  >
                    View Correspondent Routing Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDesk(null)}
                    className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {wireSheetOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 }}
                    className="absolute inset-0 z-10 hct-liquid-modal p-6 flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h4 className="font-serif text-xl font-semibold text-slate-900">
                          Correspondent USD Wire Sheet
                        </h4>
                        <button
                          type="button"
                          onClick={() => setWireSheetOpen(false)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-2.5 text-xs">
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between items-center">
                          <span className="text-slate-500">SWIFT / BIC</span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(selectedDesk.swift);
                              setCopiedSwift(true);
                              window.setTimeout(() => setCopiedSwift(false), 1500);
                            }}
                            className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0A2A5E] cursor-pointer"
                          >
                            {selectedDesk.swift}
                            {copiedSwift ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                          <span className="text-slate-500">Domestic Fedwire ABA</span>
                          <span className="font-mono font-semibold text-slate-900">021000021</span>
                        </div>
                        <div className="p-3 rounded-xl hct-liquid-glass flex justify-between">
                          <span className="text-slate-500">Settlement Currency</span>
                          <span className="font-mono font-semibold text-slate-900">USD Only</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setWireSheetOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Back to Desk
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWireSheetOpen(false);
                          setSelectedDesk(null);
                        }}
                        className="px-4 py-2 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PublicLayout>
  );
}
