import { ArrowRight, Building2, CreditCard, Landmark, MessageSquare, Mic } from 'lucide-react';
import type { FeatureDetailPayload } from '@/store/useUIStore';

export const TREASURY_TICKER_ITEMS = [
  { label: 'FED FUNDS TARGET', value: '4.25%–4.50%', note: 'FOMC Benchmark' },
  { label: 'SOFR OVERNIGHT', value: '4.31%', note: '+0.01%' },
  { label: 'US 10Y TREASURY', value: '4.18%', note: '-0.03%' },
  { label: 'HCT HIGH-YIELD SAVINGS', value: '4.65% APY', note: 'Monthly Compounding' },
  { label: 'PRIVATE TREASURY RESERVE', value: '4.85% APY', note: '$250K+ Mandate' },
  { label: 'PRIME CREDIT BENCHMARK', value: '7.50%', note: 'Fixed Facility' },
  { label: 'FEDWIRE SETTLEMENT', value: 'SAME-DAY', note: 'ABA 021000021' },
  { label: 'DOMESTIC ACH', value: '$0.00 FEE', note: 'Instant Clearing' },
];

export interface CapabilitySpec extends FeatureDetailPayload {
  num: string;
  category: 'settlement' | 'credit' | 'cards' | 'concierge';
  icon: typeof Landmark;
  featured?: boolean;
  specs: Array<{ label: string; value: string }>;
}

export const CAPABILITIES: CapabilitySpec[] = [
  {
    num: '01',
    category: 'settlement',
    icon: ArrowRight,
    featured: true,
    title: 'Instant USD Settlement',
    summary:
      'Execute domestic ACH and Federal Reserve wire transfers with real-time ledger tracking, automated threshold monitoring, and verifiable settlement receipts.',
    sla: 'Same-day Fedwire settlement · $0 ACH transfers',
    highlights: [
      'Direct ABA routing 021000021 and SWIFT/IBAN USD treasury coordinates',
      'Configurable daily transfer limits up to $250,000 for Private clients',
      'Instant official USD receipts and monthly PDF statement generation',
    ],
    specs: [
      { label: 'Fedwire Cutoff Window', value: '18:00 ET Business Days' },
      { label: 'Domestic ACH Clearing Fee', value: '$0.00 Across All Tiers' },
      { label: 'Routing Protocol', value: 'ABA 021000021 / HCTBUS33XXX' },
      { label: 'Dual-Control Anomaly Floor', value: 'Configurable Threshold Watch' },
    ],
    ctaLabel: 'Open Treasury Account',
    ctaPath: '/auth/signup?plan=Premium',
  },
  {
    num: '02',
    category: 'credit',
    icon: Landmark,
    title: 'Structured Credit & Lending',
    summary:
      'Access personal term facilities, private liquidity lines, commercial bridge loans, and mortgage refinancing with transparent amortization schedules.',
    sla: 'Underwriting review within 1 business day · Fixed APR from 5.25%',
    highlights: [
      'Terms from 12 to 60 months with zero prepayment penalties',
      'Real-time amortization schedule tracking inside your dashboard',
      'Direct USD disbursement into your designated checking account',
    ],
    specs: [
      { label: 'Facility Range', value: '$5,000 – $3,000,000 USD' },
      { label: 'Fixed Rate Floor', value: '5.45% APR (Private Line)' },
      { label: 'Amortization Precision', value: 'Full Principal & Interest Schedule' },
      { label: 'Prepayment Penalty', value: '$0.00 Early Payoff' },
    ],
    ctaLabel: 'Explore Credit Facilities',
    ctaPath: '/auth/signup?plan=Private',
  },
  {
    num: '03',
    category: 'cards',
    icon: CreditCard,
    title: 'Private Metallic & Virtual Cards',
    summary:
      'Issue virtual and brushed titanium-gold cards instantaneously with dynamic daily/monthly spend controls and one-click card freeze protection.',
    sla: 'Instant virtual issuance · Zero foreign transaction markups',
    highlights: [
      'Re-authentication gated PAN and CVV reveal protection',
      'Granular daily and monthly USD spending ceilings per card',
      'Instant freeze/unfreeze synchronized across all active channels',
    ],
    specs: [
      { label: 'Issuance Latency', value: 'Immediate Tokenized Provisioning' },
      { label: 'Credit Line Ceilings', value: 'Up to $250,000+ Monthly' },
      { label: 'PAN Security Timer', value: '30-Second Auto-Mask Window' },
      { label: 'Network Acceptance', value: 'Global USD Commercial Rails' },
    ],
    ctaLabel: 'Request Private Card',
    ctaPath: '/auth/signup?plan=Premium',
  },
  {
    num: '04',
    category: 'concierge',
    icon: Mic,
    title: 'Multilingual Voice Banking',
    summary:
      'Navigate balances, initiate USD transfers, and receive spoken settlement confirmations across eight supported languages with localized speech synthesis.',
    sla: '8 supported languages · Full Arabic RTL interface',
    highlights: [
      'Localized spoken confirmations for sign-in, transfers, and loan approvals',
      'Hands-free voice command routing to accounts, bills, and client support',
      'Configurable voice privacy controls inside profile preferences',
    ],
    specs: [
      { label: 'Supported Locales', value: 'EN, ES, FR, DE, AR, ZH, PT, HI' },
      { label: 'Directional Layout', value: 'Bidirectional LTR & Arabic RTL' },
      { label: 'Confirmation Scope', value: 'Sign-In, Wires & Credit Approvals' },
      { label: 'Privacy Control', value: 'Per-Profile Opt-Out Toggle' },
    ],
    ctaLabel: 'Configure Preferences',
    ctaPath: '/auth/signup',
  },
  {
    num: '05',
    category: 'concierge',
    icon: MessageSquare,
    title: '24/7 Private Client Desk',
    summary:
      'Connect directly with dedicated Heritage Capital Trust specialists inside an encrypted live support channel with persistent conversation archives.',
    sla: 'Median first response under 2 minutes · Encrypted thread logs',
    highlights: [
      'Persistent chat history across desktop and mobile sessions',
      'Real-time audible and visual alerts on specialist replies',
      'Seamless escalation for high-value wires and underwriting reviews',
    ],
    specs: [
      { label: 'Desk Availability', value: '24 Hours · 7 Days (Global Shifts)' },
      { label: 'Median Initial Response', value: 'Under 120 Seconds' },
      { label: 'Regional Hubs', value: 'New York · London · Zurich' },
      { label: 'Audit Continuity', value: 'Archived Thread Verification' },
    ],
    ctaLabel: 'Connect with Support',
    ctaPath: '/support',
  },
  {
    num: '06',
    category: 'settlement',
    icon: Building2,
    title: 'Treasury & Yield Management',
    summary:
      'Preserve purchasing power with institutional High-Yield USD Savings at 4.65% APY compounded monthly alongside automated recurring bill schedules.',
    sla: '4.65% APY on High-Yield USD Savings · Automated bill clearing',
    highlights: [
      'Consolidated cashflow analytics and monthly category breakdown',
      'Automated recurring payee scheduling with instant pause/resume',
      'FDIC-insured custody structure up to institutional coverage tiers',
    ],
    specs: [
      { label: 'Premium Savings Yield', value: '4.65% APY Compounded Monthly' },
      { label: 'Private Treasury Reserve', value: '4.85% APY ($250K+ Mandate)' },
      { label: 'Recurring Clearing', value: 'One-Time, Monthly & Quarterly' },
      { label: 'Reporting Exports', value: 'Official PDF Statements & CSV' },
    ],
    ctaLabel: 'Start Earning 4.65% APY',
    ctaPath: '/plans',
  },
];

export interface AccountTierPlan {
  name: 'Personal' | 'Premium' | 'Private';
  audience: string;
  monthlyFee: string;
  monthlyFeeValue: number;
  waiverBalance: number;
  apyValue: number;
  apy: string;
  dailyLimit: string;
  wireFee: string;
  highlighted?: boolean;
  minimumDeposit: string;
  eligibilityChecklist: string[];
  features: string[];
}

export const ACCOUNT_TIERS: AccountTierPlan[] = [
  {
    name: 'Personal',
    audience: 'For individual wealth builders',
    monthlyFee: '$0 / month',
    monthlyFeeValue: 0,
    waiverBalance: 0,
    apyValue: 4.15,
    apy: '4.15% APY Savings',
    dailyLimit: '$25,000 USD / day',
    wireFee: '$15.00 USD domestic wire',
    minimumDeposit: '$500 USD opening balance',
    eligibilityChecklist: [
      'Government-issued photo identification (Passport or Driver License)',
      'Verified residential address and U.S. Tax ID or international TIN',
      'Verified email address and active TOTP security readiness',
    ],
    features: [
      'USD Checking & High-Yield Savings',
      'Instant $0 ACH transfers',
      '1 Virtual Debit Card ($5,000 daily limit)',
      '24/7 Encrypted Support Chat',
    ],
  },
  {
    name: 'Premium',
    audience: 'For active executives & founders',
    monthlyFee: '$25 / month (waived at $25k)',
    monthlyFeeValue: 25,
    waiverBalance: 25000,
    apyValue: 4.65,
    apy: '4.65% APY Savings',
    dailyLimit: '$100,000 USD / day',
    wireFee: '2 free USD wires / month',
    minimumDeposit: '$10,000 USD recommended reserve',
    highlighted: true,
    eligibilityChecklist: [
      'Verified identity & executive / operating principal KYC profile',
      'Combined USD balance above $25,000 waives the $25 monthly fee',
      'Includes priority Fedwire clearing and 4.65% APY High-Yield Savings',
    ],
    features: [
      'Everything in Personal plus priority clearing',
      'Up to 5 Virtual & Metallic Cards ($15k daily)',
      'Voice Banking & Priority Credit Underwriting',
      'Official Monthly PDF & CSV Statements',
    ],
  },
  {
    name: 'Private',
    audience: 'For family offices & corporations',
    monthlyFee: 'Custom Institutional Relationship',
    monthlyFeeValue: 0,
    waiverBalance: 250000,
    apyValue: 4.85,
    apy: '4.85% APY Treasury',
    dailyLimit: '$250,000 USD / day',
    wireFee: '$0.00 Unlimited Fedwire',
    minimumDeposit: '$250,000 USD institutional mandate',
    eligibilityChecklist: [
      'Beneficial ownership disclosure and institutional entity charter (if corporate)',
      'Dedicated Private Client Director assigned immediately upon KYC approval',
      'Zero Fedwire settlement fees and 4.85% APY Treasury reserve rate',
    ],
    features: [
      'Dedicated Private Client Director',
      'Unlimited Metallic & Corporate Virtual Cards',
      'Structured Bridge & Commercial Credit Lines',
      'Custom Threshold & Dual-Signatory Controls',
    ],
  },
];

export const TESTIMONIALS = [
  {
    quote:
      'Moving our operating reserves to Heritage Capital Trust cut wire reconciliation time from two days to under twenty minutes while raising treasury yield by 310 basis points.',
    name: 'Catherine Mercer',
    role: 'Chief Financial Officer, Northbridge BioSystems',
    metric: '$18.4M USD Managed Liquidity · 4.65% Yield',
    image: '/src/assets/images/executive_portrait_1_1797527857799.jpg',
  },
  {
    quote:
      'Their underwriting desk structured a $750,000 commercial bridge facility with clear amortization visibility inside our dashboard from day one.',
    name: 'Marcus Vance',
    role: 'Managing Director, Vance Meridian Holdings',
    metric: '24-Hour Underwriting · $750,000 Credit Line',
    image: '/src/assets/images/executive_portrait_2_1797527858935.jpg',
  },
];

export const FAQS = [
  {
    q: 'Are all Heritage Capital Trust accounts denominated in USD?',
    a: 'Yes. Every checking account, high-yield savings reserve, credit facility, virtual card, and settlement statement operates exclusively in United States Dollars (USD) with zero foreign exchange conversion ambiguity.',
  },
  {
    q: 'How is my capital insured and protected?',
    a: 'Client deposits are held under regulated custody frameworks with FDIC pass-through insurance eligibility, 256-bit TLS transport encryption, mandatory email verification, TOTP two-factor authentication, and automated transaction threshold reviews.',
  },
  {
    q: 'How long does KYC account onboarding take?',
    a: 'Our six-step digital onboarding takes approximately four minutes. Once your identity documentation is submitted, our compliance desk completes verification and activates your HCT account number in real time.',
  },
  {
    q: 'What are the domestic ACH and Fedwire transfer fees?',
    a: 'Domestic ACH transfers carry a $0.00 fee across all tiers. Outgoing Fedwire settlements carry a standard $15.00 institutional fee, waived for Private tier clients.',
  },
  {
    q: 'Can I manage virtual card spending limits and freeze cards instantly?',
    a: 'Yes. Every virtual and metallic card includes independent daily and monthly USD limits plus instant freeze/unfreeze controls. Viewing full PAN details requires explicit re-authentication.',
  },
  {
    q: 'How does loan disbursement and repayment work?',
    a: 'Approved credit facilities are credited directly to your primary USD checking account in an atomic transaction. Full monthly principal and interest amortization tables are generated immediately in your Loans workspace.',
  },
  {
    q: 'Which languages are supported across the platform and voice banking?',
    a: 'Heritage Capital Trust supports English, Spanish, French, German, Arabic (with full right-to-left layout), Chinese, Portuguese, and Hindi, including localized Web Speech synthesis and voice navigation.',
  },
  {
    q: 'How do I reach a banking specialist outside standard hours?',
    a: 'Signed-in clients can launch the encrypted Private Client Desk chat from the gold support button on any page. Public inquiries can also be submitted via the consultation desk.',
  },
];

export const REGIONAL_DESKS = [
  {
    city: 'New York Headquarters',
    address: 'One Madison Financial Plaza, 38th Floor, New York, NY 10010',
    phone: '+1 (800) 555-0194',
    hours: '24/7 Wire & Private Desk · ET Primary Clearing',
    swift: 'HCTBUS33NYC',
  },
  {
    city: 'London Treasury Desk',
    address: '40 Bishopsgate, Level 24, London EC2N 4AH, United Kingdom',
    phone: '+44 20 7946 0821',
    hours: '07:00 – 21:00 GMT · USD Clearing Liaison',
    swift: 'HCTBGB2LXXX',
  },
  {
    city: 'Zurich Custody Office',
    address: 'Bahnhofstrasse 64, 8001 Zürich, Switzerland',
    phone: '+41 44 580 22 90',
    hours: '08:00 – 19:00 CET · Multi-Generational Mandates',
    swift: 'HCTBCHZZXXX',
  },
];
