import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowRightLeft,
  Building2,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { updateCustomerProfileSettings } from '@/services/firebase/bankingService';
import { ExternalBankLinkModal } from '@/components/dashboard/ExternalBankLinkModal';
import {
  downloadEnablementNoticePng,
  downloadExternalBankFormPng,
} from '@/utils/externalBankDocExport';
import {
  formatUSD,
  maskAccountNumber,
  maskIban,
  maskRoutingNumber,
} from '@/utils/format';
import type { BankAccount, LinkedExternalBankRequest } from '@/types/banking';

export function AccountsPage() {
  const userProfile = useAuthStore((s) => s.userProfile);
  const setUserProfile = useAuthStore((s) => s.setUserProfile);
  const transactions = useBankingStore((s) => s.transactions);
  const balanceMasked = useUIStore((s) => s.balanceMasked);
  const setBalanceMasked = useUIStore((s) => s.setBalanceMasked);
  const openModal = useUIStore((s) => s.openModal);
  const openStatement = useUIStore((s) => s.openStatement);
  const addToast = useUIStore((s) => s.addToast);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [detailAccount, setDetailAccount] = useState<BankAccount | null>(null);
  const [innerFedwireNotesOpen, setInnerFedwireNotesOpen] = useState(false);
  const [unmaskedIds, setUnmaskedIds] = useState<Record<string, boolean>>({});
  const [externalModalOpen, setExternalModalOpen] = useState(false);
  const [externalModalTab, setExternalModalTab] = useState<'form' | 'preview' | 'enablement'>('form');
  const [selectedExternalRecord, setSelectedExternalRecord] = useState<LinkedExternalBankRequest | null>(null);
  const [removingBankId, setRemovingBankId] = useState<string | null>(null);

  const accounts = userProfile?.accounts || [];
  const linkedExternalBanks = userProfile?.preferences?.linkedExternalBanks || [];

  const handleToggleGlobalMask = async () => {
    const next = !balanceMasked;
    setBalanceMasked(next);
    setUnmaskedIds({});
    if (userProfile) {
      try {
        const nextPreferences = {
          language: userProfile.preferredLanguage,
          voiceEnabled: userProfile.preferences?.voiceEnabled ?? true,
          emailAlerts: userProfile.preferences?.emailAlerts ?? true,
          pushAlerts: userProfile.preferences?.pushAlerts ?? true,
          ...userProfile.preferences,
          balanceMasked: next,
        };
        await updateCustomerProfileSettings(userProfile.uid, {
          preferences: nextPreferences,
        });
        setUserProfile({
          ...userProfile,
          preferences: nextPreferences,
        });
      } catch {
        // Keep local state
      }
    }
  };

  const handleDownloadBlankExternalForm = async () => {
    await downloadExternalBankFormPng({
      mode: 'blank',
      customerName: userProfile?.name,
      customerEmail: userProfile?.email,
    });
    addToast({
      title: 'Blank External Bank Form Downloaded',
      description: 'Print-ready 2000×2600px customer request & compliance form saved.',
      variant: 'info',
    });
  };

  const handleDownloadEnablementNotice = async (record?: LinkedExternalBankRequest) => {
    const primaryAcct = accounts[0];
    await downloadEnablementNoticePng({
      customerName: userProfile?.name,
      customerEmail: userProfile?.email,
      targetAccountLabel:
        record?.targetAccountLabel ||
        (primaryAcct ? `Heritage ${primaryAcct.type} (${maskAccountNumber(primaryAcct.number, true)})` : undefined),
      externalBankName: record?.bankName,
      externalAccountLast4: record?.accountLast4,
      referenceId: record?.referenceId,
      issueDate: record?.submittedAt,
      status: record?.status,
    });
    addToast({
      title: 'Transactions Enablement Notice Downloaded',
      description: 'Official 3–7 business day account enablement & upgrade notice (PNG) saved.',
      variant: 'success',
    });
  };

  const handleRemoveLinkedBank = async (record: LinkedExternalBankRequest) => {
    if (!userProfile) return;
    setRemovingBankId(record.id);
    try {
      const remaining = linkedExternalBanks.filter((item) => item.id !== record.id);
      const nextPreferences = {
        language: userProfile.preferredLanguage,
        balanceMasked: userProfile.preferences?.balanceMasked ?? false,
        voiceEnabled: userProfile.preferences?.voiceEnabled ?? true,
        ...userProfile.preferences,
        linkedExternalBanks: remaining,
      };
      await updateCustomerProfileSettings(userProfile.uid, {
        preferences: nextPreferences,
      });
      setUserProfile({
        ...userProfile,
        preferences: nextPreferences,
      });
      addToast({
        title: 'External Bank Request Removed',
        description: `${record.bankName} (••••${record.accountLast4}) removed from saved authorizations.`,
        variant: 'info',
      });
    } catch (err) {
      addToast({
        title: 'Unable to Remove Request',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setRemovingBankId(null);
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

  const copyValue = async (key: string, value: string, label: string, masked: boolean) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    addToast({
      title: `${label} Copied`,
      description: masked ? `Coordinate ending in ${value.slice(-4)} copied.` : value,
      variant: 'info',
    });
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">
            USD Treasury &amp; Deposit Accounts
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            All balances, wire coordinates, and official monthly statements operate in USD.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void handleToggleGlobalMask()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-lg hct-liquid-glass text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
          >
            {balanceMasked ? <Eye className="w-3.5 h-3.5 text-[#0A2A5E]" /> : <EyeOff className="w-3.5 h-3.5 text-[#0A2A5E]" />}
            {balanceMasked ? 'Reveal Details' : 'Mask Details'}
          </button>
          <button
            type="button"
            onClick={() => openModal('deposit')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-lg hct-liquid-glass text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5" /> Deposit Funds
          </button>
          <button
            type="button"
            onClick={() => openModal('transfer')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer Funds
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {accounts.map((acct, idx) => {
          const masked = isAccountMasked(acct.accountId);
          return (
            <motion.div
              key={acct.accountId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className="hct-card-interactive hct-liquid-glass hct-liquid-sheen rounded-2xl overflow-hidden hover:border-[#1E4B8F]/40"
            >
              {/* Metallic Header Strip */}
              <div className="hct-hero-gradient text-white p-6 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F3D878]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        Heritage {acct.type} · {acct.apy ? `${acct.apy}% APY` : 'Operating USD'}
                      </span>
                    </div>
                    <p className="font-mono tabular-nums text-3xl font-semibold text-white mt-2">
                      {formatUSD(acct.balance, masked)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={masked ? `Reveal ${acct.type} coordinates` : `Mask ${acct.type} coordinates`}
                      onClick={() => toggleAccountReveal(acct.accountId)}
                      className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    >
                      {masked ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="p-4 rounded-xl bg-white/75 border border-slate-200/80 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Account Number</span>
                    <button
                      type="button"
                      onClick={() => void copyValue(`${acct.accountId}-num`, acct.number, 'Account Number', masked)}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900 hover:text-[#0A2A5E] cursor-pointer"
                    >
                      {maskAccountNumber(acct.number, masked)}
                      {copiedField === `${acct.accountId}-num` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">ABA Routing</span>
                    <button
                      type="button"
                      onClick={() => void copyValue(`${acct.accountId}-aba`, acct.routingNumber, 'ABA Routing', masked)}
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900 hover:text-[#0A2A5E] cursor-pointer"
                    >
                      {maskRoutingNumber(acct.routingNumber, masked)}
                      {copiedField === `${acct.accountId}-aba` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 shrink-0">IBAN / Treasury Ref</span>
                    <button
                      type="button"
                      onClick={() => void copyValue(`${acct.accountId}-iban`, acct.iban, 'IBAN', masked)}
                      className="inline-flex items-center gap-1.5 font-mono text-slate-800 hover:text-[#0A2A5E] truncate cursor-pointer"
                    >
                      {maskIban(acct.iban, masked)}
                      {copiedField === `${acct.accountId}-iban` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setDetailAccount(acct)}
                    className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                  >
                    Wire Coordinates ({transactions.filter((t) => t.fromAccountId === acct.accountId).length} entries)
                  </button>
                  <button
                    type="button"
                    onClick={() => openStatement(acct)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-300 bg-white/80 text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#0A2A5E]" /> Monthly Statement PDF
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Documents & External Bank Linking Hub */}
      <section className="hct-liquid-glass rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0A2A5E]">
              <Landmark className="w-4 h-4 text-[#B68D1F]" />
              <span>Documents &amp; External Bank Linking</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-slate-900">
              External Bank Link &amp; Account Enablement Documents
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Submit your chosen external bank coordinates with ownership and BSA/AML compliance consent, or download print-ready PNG forms. Full account transaction enablement and profile upgrade complete within 3–7 business days to unlock seamless banking access.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleDownloadEnablementNotice(linkedExternalBanks[0])}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white/85 text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#0A2A5E]" />
              Enablement Notice (PNG)
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadBlankExternalForm()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white/85 text-xs font-semibold text-slate-800 hover:bg-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0A2A5E]" />
              Blank Request Form (PNG)
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedExternalRecord(null);
                setExternalModalTab('form');
                setExternalModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#F3D878]" />
              Link External Bank &amp; Consent Form
            </button>
          </div>
        </div>

        {linkedExternalBanks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-6 text-center space-y-2">
            <Building2 className="w-6 h-6 text-[#0A2A5E]/60 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              No external bank authorizations on file yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Use the form above to record your chosen external bank, authorize compliance verification, and download your 2000×2600 PNG request and 3–7 business day transaction enablement notice.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {linkedExternalBanks.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200/85 bg-white/80 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.bankName}
                    </p>
                    <span className="font-mono text-xs text-slate-600">
                      {item.accountType} · Acct ••••{item.accountLast4} · ABA •••••{item.routingLast4}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>Linked to: {item.targetAccountLabel}</span>
                    <span className="font-mono">{item.referenceId}</span>
                    <span>
                      Submitted{' '}
                      {new Date(item.submittedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <span
                      className={`font-semibold ${
                        item.status === 'verified' ? 'text-emerald-700' : 'text-[#0A2A5E]'
                      }`}
                    >
                      {item.status === 'verified'
                        ? 'Verified & Transactions Enabled'
                        : 'Enablement in Progress (3–7 Days)'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void downloadExternalBankFormPng({
                        mode: 'filled',
                        customerName: userProfile?.name,
                        customerEmail: userProfile?.email,
                        record: item,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0A2A5E]" />
                    Request PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadEnablementNotice(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#0A2A5E]" />
                    Enablement PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExternalRecord(item);
                      setExternalModalTab('preview');
                      setExternalModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#0A2A5E]" />
                    View / Print
                  </button>
                  <button
                    type="button"
                    disabled={removingBankId === item.id}
                    onClick={() => void handleRemoveLinkedBank(item)}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-lg border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Liquid Glass Account Coordinates Modal + Inner Fedwire Cutoff Instructions */}
      <AnimatePresence>
        {detailAccount && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setInnerFedwireNotesOpen(false);
              setDetailAccount(null);
            }}
            className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full hct-liquid-modal rounded-2xl p-6 space-y-4 overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-2xl font-semibold text-slate-900">
                  {detailAccount.type} Coordinates
                </h3>
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => {
                    setInnerFedwireNotesOpen(false);
                    setDetailAccount(null);
                  }}
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4 text-slate-500" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-2 border-b border-slate-200/70">
                  <span className="text-slate-500">Custodian Bank</span>
                  <span className="font-semibold text-slate-900">Heritage Capital Trust N.A.</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/70">
                  <span className="text-slate-500">SWIFT / BIC</span>
                  <span className="font-mono text-slate-900">HCTBUS33XXX</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/70">
                  <span className="text-slate-500">Account Number</span>
                  <span className="font-mono text-slate-900">
                    {maskAccountNumber(detailAccount.number, isAccountMasked(detailAccount.accountId))}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/70">
                  <span className="text-slate-500">Fedwire ABA Routing</span>
                  <span className="font-mono text-slate-900">
                    {maskRoutingNumber(detailAccount.routingNumber, isAccountMasked(detailAccount.accountId))}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/70">
                  <span className="text-slate-500">IBAN / Treasury Ref</span>
                  <span className="font-mono text-slate-900">
                    {maskIban(detailAccount.iban, isAccountMasked(detailAccount.accountId))}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">Currency Standard</span>
                  <span className="font-mono font-semibold text-[#0A2A5E]">USD ($)</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setInnerFedwireNotesOpen(true)}
                  className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                >
                  Fedwire Settlement Notes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailAccount(null);
                    openModal('transfer');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold cursor-pointer"
                >
                  Initiate Transfer <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <AnimatePresence>
                {innerFedwireNotesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute inset-0 z-10 hct-liquid-modal p-6 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h4 className="font-serif text-xl font-semibold text-slate-900">
                          Clearing Windows &amp; Custody Notes
                        </h4>
                        <button
                          type="button"
                          onClick={() => setInnerFedwireNotesOpen(false)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Domestic Fedwire transfers submitted before 18:00 ET settle same business day. Incoming international USD wires require SWIFT code HCTBUS33XXX and your exact HCT account number.
                      </p>
                      <div className="p-3.5 rounded-xl hct-liquid-glass text-xs space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Beneficiary Bank</span>
                          <span className="font-semibold text-slate-900">Heritage Capital Trust N.A.</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Bank City</span>
                          <span className="font-medium text-slate-900">New York, NY 10010</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setInnerFedwireNotesOpen(false)}
                        className="text-xs font-semibold text-[#0A2A5E] hover:underline cursor-pointer"
                      >
                        ← Back to Coordinates
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInnerFedwireNotesOpen(false);
                          setDetailAccount(null);
                          openModal('deposit');
                        }}
                        className="px-4 py-2 rounded-lg hct-gold-gradient text-[#06152D] text-xs font-semibold cursor-pointer"
                      >
                        Fund Account
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ExternalBankLinkModal
        open={externalModalOpen}
        onClose={() => {
          setExternalModalOpen(false);
          setSelectedExternalRecord(null);
        }}
        initialRecord={selectedExternalRecord}
        initialTab={externalModalTab}
      />
    </div>
  );
}
