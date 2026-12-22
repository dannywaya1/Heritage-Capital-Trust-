import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  MessageSquare,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { BankCard3D } from '@/components/dashboard/BankCard3D';
import { updateCustomerProfileSettings } from '@/services/firebase/bankingService';
import {
  formatCompactUSD,
  formatDateLocalized,
  formatUSD,
  maskAccountNumber,
  maskRoutingNumber,
  toDate,
} from '@/utils/format';

const CHART_COLORS = ['#0A2A5E', '#1E4B8F', '#D4AF37', '#64748B'];

export function OverviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userProfile = useAuthStore((s) => s.userProfile);
  const transactions = useBankingStore((s) => s.transactions);
  const pendingTransactions = useBankingStore((s) => s.pendingTransactions);
  const scheduledPayments = useBankingStore((s) => s.scheduledPayments);
  const cards = useBankingStore((s) => s.cards);
  const loading = useBankingStore((s) => s.loading);

  const balanceMasked = useUIStore((s) => s.balanceMasked);
  const setBalanceMasked = useUIStore((s) => s.setBalanceMasked);
  const openModal = useUIStore((s) => s.openModal);
  const openReceipt = useUIStore((s) => s.openReceipt);
  const openStatement = useUIStore((s) => s.openStatement);
  const setChatOpen = useUIStore((s) => s.setChatOpen);
  const addToast = useUIStore((s) => s.addToast);

  // Per-account local reveal overrides when global mask is active
  const [unmaskedIds, setUnmaskedIds] = useState<Record<string, boolean>>({});
  const [cardRevealed, setCardRevealed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chartWindow, setChartWindow] = useState<'6m' | 'all'>('6m');

  const accounts = userProfile?.accounts || [];
  const totalBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts]
  );

  // Animated rollup counter for balance presentation
  const [displayBalance, setDisplayBalance] = useState(totalBalance);
  useEffect(() => {
    const start = displayBalance;
    const diff = totalBalance - start;
    if (Math.abs(diff) < 0.01) {
      setDisplayBalance(totalBalance);
      return;
    }
    const startTime = performance.now();
    const duration = 520;
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayBalance(start + diff * eased);
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [totalBalance]);

  const handleToggleMask = async () => {
    const next = !balanceMasked;
    setBalanceMasked(next);
    setUnmaskedIds({});
    if (next) setCardRevealed(false);
    if (userProfile) {
      try {
        await updateCustomerProfileSettings(userProfile.uid, {
          preferences: {
            language: userProfile.preferredLanguage,
            balanceMasked: next,
            voiceEnabled: userProfile.preferences?.voiceEnabled ?? true,
            emailAlerts: userProfile.preferences?.emailAlerts ?? true,
            pushAlerts: userProfile.preferences?.pushAlerts ?? true,
          },
        });
      } catch {
        // Local toggle remains functional
      }
    }
  };

  const toggleAccountReveal = (accountId: string) => {
    setUnmaskedIds((prev) => ({
      ...prev,
      [accountId]: !(prev[accountId] ?? !balanceMasked),
    }));
  };

  const isAccountMasked = (accountId: string) => {
    if (unmaskedIds[accountId] !== undefined) return !unmaskedIds[accountId];
    return balanceMasked;
  };

  const copyCoord = async (
    key: string,
    value: string,
    label: string,
    masked: boolean
  ) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(key);
    addToast({
      title: `${label} Copied`,
      description: masked ? `Ending in ${value.slice(-4)} copied securely.` : value,
      variant: 'info',
    });
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.status !== 'completed') continue;
      const cat = tx.category || 'Operating';
      map.set(cat, (map.get(cat) || 0) + tx.amount);
    }
    const entries = Array.from(map.entries()).map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }));
    return entries.length > 0 ? entries.slice(0, 4) : [{ name: 'Liquidity', value: 100 }];
  }, [transactions]);

  const monthlyCashflow = useMemo(() => {
    const monthsMap = new Map<string, { month: string; inflow: number; outflow: number; sortKey: number }>();

    for (const tx of transactions) {
      const dt = toDate(tx.createdAt);
      if (!dt) continue;
      const year = dt.getFullYear();
      const monthIdx = dt.getMonth();
      const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const entry = monthsMap.get(key) || { month: label, inflow: 0, outflow: 0, sortKey: year * 100 + monthIdx };

      if (tx.status === 'completed') {
        const isCredit =
          tx.type === 'credit' ||
          tx.type === 'loan_disbursement' ||
          tx.type === 'refund' ||
          tx.type === 'admin_adjustment';
        if (isCredit) {
          entry.inflow += tx.amount;
        } else {
          entry.outflow += tx.amount + (tx.fee || 0);
        }
      }
      monthsMap.set(key, entry);
    }

    const sorted = Array.from(monthsMap.values()).sort((a, b) => a.sortKey - b.sortKey);
    if (sorted.length > 0) {
      const sliced = chartWindow === '6m' ? sorted.slice(-6) : sorted;
      return sliced.map(({ month, inflow, outflow }) => ({
        month,
        inflow: Number(inflow.toFixed(2)),
        outflow: Number(outflow.toFixed(2)),
      }));
    }

    return [
      { month: 'Jul', inflow: 0, outflow: 0 },
      { month: 'Aug', inflow: 0, outflow: 0 },
      { month: 'Sep', inflow: 0, outflow: 0 },
      { month: 'Oct', inflow: 0, outflow: 0 },
      { month: 'Nov', inflow: 0, outflow: 0 },
      { month: 'Dec', inflow: 0, outflow: 0 },
    ];
  }, [transactions, chartWindow]);

  const primaryCard = useMemo(
    () => cards.find((c) => c.cardType === 'credit') || cards[0] || null,
    [cards]
  );

  const quickActions = [
    { label: t('dashboard.transfer'), hint: 'Fedwire · ACH', icon: ArrowRightLeft, onClick: () => openModal('transfer') },
    { label: t('dashboard.deposit'), hint: 'USD Funding', icon: Wallet, onClick: () => openModal('deposit') },
    { label: t('dashboard.payBills'), hint: 'Scheduled Pay', icon: FileText, onClick: () => navigate('/dashboard/payments') },
    { label: t('dashboard.applyLoan'), hint: 'Credit Line', icon: Landmark, onClick: () => navigate('/dashboard/loans') },
    { label: t('dashboard.requestCard'), hint: '3D Card Vault', icon: CreditCard, onClick: () => navigate('/dashboard/cards') },
    { label: t('dashboard.chatSupport'), hint: 'Private Desk', icon: MessageSquare, onClick: () => setChatOpen(true) },
  ];

  return (
    <div className="space-y-7">
      {/* Consolidated USD Liquidity Liquid-Glass Vault Stage */}
      <div className="hct-hero-gradient text-white rounded-3xl p-5 sm:p-8 border border-[#D4AF37]/35 relative overflow-hidden shadow-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 w-80 h-80 rounded-full bg-[#D4AF37]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-sky-400/10 blur-3xl"
        />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>{t('dashboard.totalBalance')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <h1 className="font-mono tabular-nums text-3xl sm:text-5xl font-semibold tracking-tight">
                {formatUSD(displayBalance, balanceMasked)}
              </h1>
              <button
                type="button"
                aria-label={balanceMasked ? 'Reveal all balances and account details' : 'Mask all balances and account details'}
                onClick={() => void handleToggleMask()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl hct-liquid-glass-dark hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {balanceMasked ? <Eye className="w-4 h-4 text-[#D4AF37]" /> : <EyeOff className="w-4 h-4 text-[#D4AF37]" />}
                <span>{balanceMasked ? 'Reveal All' : 'Mask All'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-300">
              {accounts.length} Active USD Custody Accounts · Fedwire ABA 021000021 · {userProfile?.tier || 'Private'} Tier
            </p>
          </div>
        </div>

        {/* Liquid Glass Account Balance Cards */}
        <div className="relative mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((acct, index) => {
            const masked = isAccountMasked(acct.accountId);
            const isSavings = acct.type === 'Savings';
            return (
              <motion.div
                key={acct.accountId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.05 }}
                whileHover={{ y: -3 }}
                className="rounded-2xl hct-liquid-glass-dark hct-liquid-sheen hover:border-[#D4AF37]/60 p-5 space-y-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isSavings
                          ? 'bg-emerald-400/15 border-emerald-300/35 text-emerald-300'
                          : 'bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#F3D878]'
                      }`}
                    >
                      <Landmark className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-wider text-[#F3D878] uppercase truncate">
                        Heritage {acct.type}
                      </p>
                      <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                        {acct.apy ? `${acct.apy}% APY Compounded USD` : 'Primary Operating Custody'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={masked ? `Reveal ${acct.type} details` : `Mask ${acct.type} details`}
                    onClick={() => toggleAccountReveal(acct.accountId)}
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 transition-colors cursor-pointer shrink-0"
                  >
                    {masked ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>

                <div className="pt-0.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Available Balance (USD)</p>
                  <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-bold text-white tracking-tight mt-0.5">
                    {formatUSD(acct.balance, masked)}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/15 grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <p className="text-slate-400">Account Number</p>
                    <button
                      type="button"
                      onClick={() =>
                        void copyCoord(`${acct.accountId}-num`, acct.number, 'Account Number', masked)
                      }
                      className="hct-tap-spring min-h-[34px] inline-flex items-center gap-1.5 font-mono text-slate-100 hover:text-[#F3D878] mt-0.5 cursor-pointer"
                    >
                      <span>{maskAccountNumber(acct.number, masked)}</span>
                      {copiedId === `${acct.accountId}-num` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                  <div>
                    <p className="text-slate-400">Fedwire ABA</p>
                    <button
                      type="button"
                      onClick={() =>
                        void copyCoord(`${acct.accountId}-aba`, acct.routingNumber, 'ABA Routing', masked)
                      }
                      className="hct-tap-spring min-h-[34px] inline-flex items-center gap-1.5 font-mono text-slate-100 hover:text-[#F3D878] mt-0.5 cursor-pointer"
                    >
                      <span>{maskRoutingNumber(acct.routingNumber, masked)}</span>
                      {copiedId === `${acct.accountId}-aba` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => openStatement(acct)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 hover:text-white font-medium transition-colors cursor-pointer"
                  >
                    Statement PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('transfer')}
                    className="min-h-[36px] px-3 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#F3D878] hover:text-white font-semibold transition-colors cursor-pointer"
                  >
                    Send USD →
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Modernized Quick Actions Deck */}
        <div className="relative mt-6 pt-5 border-t border-white/15 space-y-3">
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span className="uppercase tracking-[0.16em] font-semibold text-[#F3D878]">
              {t('dashboard.quickActions')}
            </span>
            <span className="hidden sm:inline text-slate-400">Direct Fedwire, Custody &amp; Client Desk</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.label}
                  type="button"
                  onClick={qa.onClick}
                  className="hct-tap-spring group flex items-center gap-3 px-3.5 py-3 min-h-[58px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 hover:border-[#D4AF37]/50 text-left text-white transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/25 transition-colors">
                    <Icon className="w-4 h-4 text-[#F3D878]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-white truncate">{qa.label}</span>
                    <span className="block text-[10px] text-slate-300 truncate">{qa.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Analytics & 3D Private Credit Card Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          className="lg:col-span-7 hct-liquid-glass rounded-2xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-slate-900">USD Cashflow Trajectory</h2>
              <p className="text-xs text-slate-500">Monthly inflows vs. operating disbursements (USD)</p>
            </div>
            <div className="inline-flex rounded-xl bg-white/70 border border-slate-200/80 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setChartWindow('6m')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  chartWindow === '6m' ? 'bg-[#0A2A5E] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                6M
              </button>
              <button
                type="button"
                onClick={() => setChartWindow('all')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  chartWindow === 'all' ? 'bg-[#0A2A5E] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All History
              </button>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyCashflow}>
                <defs>
                  <linearGradient id="inflowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0A2A5E" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0A2A5E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                  tickFormatter={(v) => formatCompactUSD(Number(v))}
                />
                <Tooltip formatter={(value) => formatUSD(Number(value ?? 0))} />
                <Area type="monotone" dataKey="inflow" name="Inflow" stroke="#0A2A5E" strokeWidth={2} fill="url(#inflowGrad)" />
                <Area type="monotone" dataKey="outflow" name="Outflow" stroke="#D4AF37" strokeWidth={2} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Interactive 3D Card Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1 }}
          className="lg:col-span-5 hct-liquid-glass hct-liquid-sheen rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-slate-900">Private Card Vault</h2>
              <p className="text-xs text-slate-500">Interactive 3D view · Tilt or flip to inspect CVV</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/dashboard/cards')}
              className="text-xs font-semibold text-[#1E4B8F] hover:underline cursor-pointer"
            >
              Manage Cards
            </button>
          </div>

          {primaryCard ? (
            <BankCard3D
              card={primaryCard}
              revealed={!balanceMasked && cardRevealed}
              onToggleReveal={() => {
                if (balanceMasked) {
                  setBalanceMasked(false);
                  setCardRevealed(true);
                } else {
                  setCardRevealed((r) => !r);
                }
              }}
              onCopyPan={(fullPan) => {
                void navigator.clipboard.writeText(fullPan.replace(/\s+/g, ''));
                addToast({ title: 'Card Number Copied', description: `Card *${primaryCard.last4}`, variant: 'info' });
              }}
              showTapSimulation
              compact
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center space-y-3 border border-dashed border-slate-300 rounded-xl">
              <CreditCard className="w-7 h-7 text-[#0A2A5E]" />
              <p className="text-xs text-slate-500">Issue a virtual or private credit card in seconds.</p>
              <button
                type="button"
                onClick={() => navigate('/dashboard/cards')}
                className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
              >
                Open Card Studio
              </button>
            </div>
          )}
        </motion.div>
      </div>

      {/* Allocation Breakdown + Recent Transactions + Upcoming Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 hct-liquid-glass rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-serif text-xl font-semibold text-slate-900">Allocation Breakdown</h2>
            <p className="text-xs text-slate-500">Settled volume by category (USD)</p>
          </div>
          <div className="h-48 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}>
                  {categoryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatUSD(Number(value ?? 0))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {categoryData.map((cat, idx) => (
              <div key={cat.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                  {cat.name}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatUSD(cat.value, balanceMasked)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 hct-liquid-glass rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-semibold text-slate-900">{t('dashboard.recentActivity')}</h2>
            <button
              type="button"
              onClick={() => navigate('/dashboard/transactions')}
              className="text-xs font-semibold text-[#1E4B8F] hover:underline cursor-pointer"
            >
              View Full Ledger
            </button>
          </div>

          {pendingTransactions.length > 0 && (
            <div className="mb-4 space-y-2">
              {pendingTransactions.map((ptx) => (
                <div
                  key={ptx.id}
                  className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{ptx.recipientName}</p>
                      <p className="text-amber-800">Pending Compliance Approval · {ptx.type}</p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {ptx.type === 'credit' ? '+' : '-'}
                    {formatUSD(ptx.amount, balanceMasked)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-200/70 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No settled ledger transactions yet. Initiate a transfer or deposit to begin.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/60">
              {transactions.slice(0, 6).map((tx) => {
                const isCredit = tx.type === 'credit' || tx.type === 'loan_disbursement' || tx.type === 'refund';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => openReceipt(tx)}
                    className="w-full py-3 flex items-center justify-between gap-3 hover:bg-white/60 px-2 rounded-lg transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isCredit ? 'bg-emerald-50 text-emerald-700' : 'bg-white/80 text-slate-700'
                        }`}
                      >
                        {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{tx.recipientName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {formatDateLocalized(tx.createdAt, userProfile?.preferredLanguage || 'en', 'MMM d, yyyy')} · {tx.status}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold shrink-0 ${
                        tx.status === 'declined' || tx.status === 'failed'
                          ? 'text-rose-600 line-through'
                          : isCredit
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatUSD(tx.amount, balanceMasked)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 hct-liquid-glass rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-xl font-semibold text-slate-900">{t('dashboard.upcomingPayments')}</h2>
              <button
                type="button"
                onClick={() => navigate('/dashboard/payments')}
                className="text-xs font-semibold text-[#1E4B8F] hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {scheduledPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">No recurring bills scheduled.</p>
            ) : (
              <div className="space-y-3">
                {scheduledPayments.slice(0, 4).map((sp) => (
                  <div key={sp.id} className="p-3.5 rounded-xl bg-white/70 border border-slate-200/80 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{sp.payeeName}</p>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        Due {sp.dueDate} · {sp.status}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#0A2A5E] shrink-0">
                      {formatUSD(sp.amount, balanceMasked)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/payments')}
            className="mt-6 w-full py-2.5 min-h-[40px] rounded-lg border border-slate-300 bg-white/80 text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
          >
            Schedule New Bill Payment
          </button>
        </div>
      </div>
    </div>
  );
}
