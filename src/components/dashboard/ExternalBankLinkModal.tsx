import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { updateCustomerProfileSettings } from '@/services/firebase/bankingService';
import type { LinkedExternalBankRequest } from '@/types/banking';
import { maskAccountNumber } from '@/utils/format';
import { downloadExternalBankFormPng } from '@/utils/externalBankDocExport';

interface ExternalBankLinkModalProps {
  open: boolean;
  onClose: () => void;
  initialRecord?: LinkedExternalBankRequest | null;
}

type ModalTab = 'form' | 'preview';

function buildReferenceId(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return `HCT-LINK-${year}-${suffix}`;
}

export function ExternalBankLinkModal({
  open,
  onClose,
  initialRecord = null,
}: ExternalBankLinkModalProps) {
  const userProfile = useAuthStore((s) => s.userProfile);
  const setUserProfile = useAuthStore((s) => s.setUserProfile);
  const addToast = useUIStore((s) => s.addToast);

  const accounts = userProfile?.accounts || [];

  const [tab, setTab] = useState<ModalTab>('form');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountType, setAccountType] = useState<'Checking' | 'Savings' | 'Business Checking'>('Checking');
  const [routingNumber, setRoutingNumber] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [swiftBic, setSwiftBic] = useState('');
  const [country, setCountry] = useState('United States');
  const [ownershipCertified, setOwnershipCertified] = useState(false);
  const [achConsented, setAchConsented] = useState(false);
  const [complianceConsented, setComplianceConsented] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [activeRecord, setActiveRecord] = useState<LinkedExternalBankRequest | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (initialRecord) {
      setActiveRecord(initialRecord);
      setTab('preview');
      setTargetAccountId(initialRecord.targetAccountId);
      setBankName(initialRecord.bankName);
      setAccountHolderName(initialRecord.accountHolderName);
      setAccountType(initialRecord.accountType);
      setRoutingNumber('');
      setAccountNumber('');
      setSwiftBic(initialRecord.swiftBic || '');
      setCountry(initialRecord.country || 'United States');
      setOwnershipCertified(initialRecord.ownershipCertified);
      setAchConsented(initialRecord.achConsented);
      setComplianceConsented(initialRecord.complianceConsented);
      setSignerName(initialRecord.signerName);
      return;
    }

    const defaultAcct = accounts[0];
    setActiveRecord(null);
    setTab('form');
    setTargetAccountId(defaultAcct?.accountId || '');
    setBankName('');
    setAccountHolderName(userProfile?.name || '');
    setAccountType('Checking');
    setRoutingNumber('');
    setAccountNumber('');
    setSwiftBic('');
    setCountry('United States');
    setOwnershipCertified(false);
    setAchConsented(false);
    setComplianceConsented(false);
    setSignerName(userProfile?.name || '');
  }, [open, initialRecord, accounts, userProfile?.name]);

  const selectedHctAccount = useMemo(
    () => accounts.find((a) => a.accountId === targetAccountId) || accounts[0],
    [accounts, targetAccountId],
  );

  const targetAccountLabel = useMemo(() => {
    if (activeRecord?.targetAccountLabel) return activeRecord.targetAccountLabel;
    if (!selectedHctAccount) return 'Heritage USD Account';
    return `Heritage ${selectedHctAccount.type} (${maskAccountNumber(selectedHctAccount.number, true)})`;
  }, [activeRecord?.targetAccountLabel, selectedHctAccount]);

  const previewRecord = useMemo<Partial<LinkedExternalBankRequest>>(() => {
    if (activeRecord) return activeRecord;
    const cleanRouting = routingNumber.replace(/\D/g, '');
    const cleanAccount = accountNumber.replace(/\D/g, '');
    return {
      referenceId: 'DRAFT-PREVIEW',
      targetAccountId: selectedHctAccount?.accountId || targetAccountId,
      targetAccountLabel,
      bankName: bankName.trim(),
      accountHolderName: accountHolderName.trim(),
      accountType,
      routingLast4: cleanRouting.slice(-4),
      accountLast4: cleanAccount.slice(-4),
      country: country.trim() || 'United States',
      swiftBic: swiftBic.trim().toUpperCase(),
      ownershipCertified,
      achConsented,
      complianceConsented,
      signerName: signerName.trim(),
      submittedAt: new Date().toISOString(),
      status: 'micro_deposit_pending',
    };
  }, [
    activeRecord,
    routingNumber,
    accountNumber,
    selectedHctAccount?.accountId,
    targetAccountId,
    targetAccountLabel,
    bankName,
    accountHolderName,
    accountType,
    country,
    swiftBic,
    ownershipCertified,
    achConsented,
    complianceConsented,
    signerName,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    const cleanRouting = routingNumber.replace(/\D/g, '');
    const cleanAccount = accountNumber.replace(/\D/g, '');

    if (bankName.trim().length < 2) {
      addToast({
        title: 'External Bank Name Required',
        description: 'Enter the name of the external financial institution you wish to link.',
        variant: 'error',
      });
      return;
    }

    if (cleanRouting.length < 4 || cleanAccount.length < 4) {
      addToast({
        title: 'Valid Account Coordinates Required',
        description: 'Provide at least 4 digits for both routing and external account numbers.',
        variant: 'error',
      });
      return;
    }

    if (!ownershipCertified || !achConsented || !complianceConsented) {
      addToast({
        title: 'Compliance & ACH Consent Required',
        description: 'Please confirm all three ownership, ACH micro-deposit, and compliance acknowledgments.',
        variant: 'error',
      });
      return;
    }

    if (signerName.trim().length < 2) {
      addToast({
        title: 'Authorized Signer Name Required',
        description: 'Type your legal name to sign the authorization request.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const newRecord: LinkedExternalBankRequest = {
        id: `ext_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        referenceId: buildReferenceId(),
        targetAccountId: selectedHctAccount?.accountId || targetAccountId,
        targetAccountLabel,
        bankName: bankName.trim(),
        accountHolderName: accountHolderName.trim() || userProfile.name,
        accountType,
        accountLast4: cleanAccount.slice(-4),
        routingLast4: cleanRouting.slice(-4),
        country: country.trim() || 'United States',
        swiftBic: swiftBic.trim().toUpperCase() || undefined,
        complianceConsented: true,
        achConsented: true,
        ownershipCertified: true,
        signerName: signerName.trim(),
        submittedAt: new Date().toISOString(),
        status: 'micro_deposit_pending',
      };

      const existing = userProfile.preferences?.linkedExternalBanks || [];
      const nextList = [newRecord, ...existing].slice(0, 10);

      const nextPreferences = {
        language: userProfile.preferredLanguage,
        balanceMasked: userProfile.preferences?.balanceMasked ?? false,
        voiceEnabled: userProfile.preferences?.voiceEnabled ?? true,
        ...userProfile.preferences,
        linkedExternalBanks: nextList,
      };

      await updateCustomerProfileSettings(userProfile.uid, {
        preferences: nextPreferences,
      });

      setUserProfile({
        ...userProfile,
        preferences: nextPreferences,
      });

      setActiveRecord(newRecord);
      setTab('preview');
      addToast({
        title: 'External Bank Authorization Saved',
        description: `${newRecord.bankName} (••••${newRecord.accountLast4}) recorded for micro-deposit verification.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Unable to Save Request',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadFilledPng = async () => {
    setExporting(true);
    try {
      await downloadExternalBankFormPng({
        mode: 'filled',
        customerName: userProfile?.name,
        customerEmail: userProfile?.email,
        record: previewRecord,
        rawRouting: routingNumber,
        rawAccount: accountNumber,
      });
      addToast({
        title: 'Authorization PNG Downloaded',
        description: 'Print-ready 2000×2600px authorization document saved to your device.',
        variant: 'success',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadBlankPng = async () => {
    setExporting(true);
    try {
      await downloadExternalBankFormPng({
        mode: 'blank',
        customerName: userProfile?.name,
        customerEmail: userProfile?.email,
      });
      addToast({
        title: 'Blank Fillable Form Downloaded',
        description: 'Blank customer external bank request PNG (2000×2600px) downloaded.',
        variant: 'info',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl hct-liquid-modal rounded-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="hct-hero-gradient text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0 no-print">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F3D878]">
                  External Bank Linking &amp; ACH Consent
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                  Customer Account Link Request
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close external bank modal"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sub-navigation Tabs */}
            <div className="px-5 sm:px-6 py-3 border-b border-slate-200/80 bg-white/75 flex flex-wrap items-center justify-between gap-2 shrink-0 no-print">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab('form')}
                  className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'form'
                      ? 'bg-[#0A2A5E] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Fill Request &amp; Consent
                </button>
                <button
                  type="button"
                  onClick={() => setTab('preview')}
                  className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'preview'
                      ? 'bg-[#0A2A5E] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Document Preview &amp; Export
                </button>
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownloadBlankPng()}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#0A2A5E]" />
                Blank Fillable Form (PNG)
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {tab === 'form' ? (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-4 flex items-start gap-3 text-xs text-slate-700">
                    <ShieldCheck className="w-4 h-4 text-[#0A2A5E] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Specify your preferred external bank to authorize ACH micro-deposit verification with your Heritage Capital Trust USD account. Heritage Capital Trust charges <strong className="text-slate-900">$0.00</strong> to link external institutions, and stored records retain only masked last-4 account digits.
                    </p>
                  </div>

                  {/* Section A */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Target Heritage USD Account
                      </label>
                      <select
                        value={targetAccountId}
                        onChange={(e) => setTargetAccountId(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      >
                        {accounts.map((acct) => (
                          <option key={acct.accountId} value={acct.accountId}>
                            Heritage {acct.type} ({maskAccountNumber(acct.number, true)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Desired External Bank Name
                      </label>
                      <input
                        type="text"
                        required
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="Enter your chosen external bank name"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      />
                    </div>
                  </div>

                  {/* Section B */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        External Account Holder Legal Name
                      </label>
                      <input
                        type="text"
                        required
                        value={accountHolderName}
                        onChange={(e) => setAccountHolderName(e.target.value)}
                        placeholder="Full legal name on external account"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        External Account Type
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['Checking', 'Savings', 'Business Checking'] as const).map((typeOption) => (
                          <button
                            key={typeOption}
                            type="button"
                            onClick={() => setAccountType(typeOption)}
                            className={`min-h-[44px] px-2 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              accountType === typeOption
                                ? 'bg-[#0A2A5E] text-white border-[#0A2A5E]'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {typeOption === 'Business Checking' ? 'Business' : typeOption}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        ABA Routing Number (Masked on Save)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required={!activeRecord}
                        maxLength={12}
                        value={routingNumber}
                        onChange={(e) => setRoutingNumber(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder={
                          activeRecord ? `Saved: •••••${activeRecord.routingLast4}` : '9-digit routing number'
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        External Account Number (Masked on Save)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required={!activeRecord}
                        maxLength={18}
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder={
                          activeRecord ? `Saved: ••••••${activeRecord.accountLast4}` : 'External account number'
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Institution Country
                      </label>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="United States"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        SWIFT / BIC Code (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={11}
                        value={swiftBic}
                        onChange={(e) => setSwiftBic(e.target.value.toUpperCase())}
                        placeholder="Optional for international wires"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                      />
                    </div>
                  </div>

                  {/* Section C: Compliance Consents */}
                  <div className="space-y-2.5 pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0A2A5E]">
                      Compliance &amp; ACH Authorization Consents
                    </p>
                    <label className="flex items-start gap-3 p-3.5 min-h-[44px] rounded-xl border border-slate-200 bg-white/80 cursor-pointer hover:bg-white">
                      <input
                        type="checkbox"
                        checked={ownershipCertified}
                        onChange={(e) => setOwnershipCertified(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#0A2A5E] shrink-0"
                      />
                      <span className="text-xs text-slate-700 leading-relaxed">
                        <strong className="text-slate-900">Account Ownership Certification:</strong> I certify that I am an authorized owner or signatory of this external bank account and all details match my official bank records.
                      </span>
                    </label>
                    <label className="flex items-start gap-3 p-3.5 min-h-[44px] rounded-xl border border-slate-200 bg-white/80 cursor-pointer hover:bg-white">
                      <input
                        type="checkbox"
                        checked={achConsented}
                        onChange={(e) => setAchConsented(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#0A2A5E] shrink-0"
                      />
                      <span className="text-xs text-slate-700 leading-relaxed">
                        <strong className="text-slate-900">NACHA ACH Micro-Deposit Authorization:</strong> I authorize Heritage Capital Trust N.A. to send two small micro-deposits (and offsetting debits) within 1–3 business days to verify connectivity. No linking fee applies.
                      </span>
                    </label>
                    <label className="flex items-start gap-3 p-3.5 min-h-[44px] rounded-xl border border-slate-200 bg-white/80 cursor-pointer hover:bg-white">
                      <input
                        type="checkbox"
                        checked={complianceConsented}
                        onChange={(e) => setComplianceConsented(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#0A2A5E] shrink-0"
                      />
                      <span className="text-xs text-slate-700 leading-relaxed">
                        <strong className="text-slate-900">BSA / AML Compliance Screening:</strong> I consent to standard Bank Secrecy Act (BSA), Anti-Money Laundering (AML), and regulatory compliance checks for external clearing.
                      </span>
                    </label>
                  </div>

                  {/* Signer Name */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Electronic Signature (Printed Full Legal Name)
                    </label>
                    <input
                      type="text"
                      required
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="Type full legal name to authorize"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E4B8F]/30"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setTab('preview')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Preview Document
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 px-5 py-2 min-h-[44px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#F3D878]" />
                      {saving ? 'Saving Authorization...' : 'Submit & Save Linked Bank Consent'}
                    </button>
                  </div>
                </form>
              ) : (
                /* Print-Ready Authorization Sheet Preview */
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm text-slate-900 space-y-6">
                    {/* Letterhead */}
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-[#D4AF37]">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-12 rounded-lg bg-gradient-to-b from-[#1E4B8F] to-[#0A2A5E] border border-[#D4AF37] flex items-center justify-center text-[#D4AF37] font-serif font-bold text-sm shrink-0">
                          HCT
                        </div>
                        <div>
                          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0A2A5E]">
                            Heritage Capital Trust
                          </h3>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68D1F]">
                            Private Banking · Since 1987 · External Clearing Desk
                          </p>
                        </div>
                      </div>
                      <div className="text-left sm:text-right text-[11px] text-slate-500 leading-relaxed">
                        <p>400 Heritage Tower</p>
                        <p>Financial District, New York, NY 10005</p>
                        <p>ACH &amp; Custody Services · USD Standard</p>
                      </div>
                    </div>

                    {/* Title & Meta */}
                    <div>
                      <h4 className="font-serif text-lg font-bold text-[#0A2A5E]">
                        EXTERNAL BANK LINK &amp; ACH AUTHORIZATION REQUEST
                      </h4>
                      <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="text-slate-500">Reference:</span>{' '}
                          <span className="font-mono font-semibold text-slate-900">
                            {previewRecord.referenceId || 'DRAFT-PREVIEW'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Date:</span>{' '}
                          <span className="font-semibold text-slate-900">
                            {new Date(previewRecord.submittedAt || Date.now()).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                        <div className="sm:text-right">
                          <span className="text-slate-500">Status:</span>{' '}
                          <span className="font-semibold text-[#0A2A5E]">
                            {previewRecord.status === 'verified' ? 'Verified' : 'Micro-Deposit Pending'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200 space-y-2">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A2A5E] uppercase tracking-wide">
                          <Landmark className="w-3.5 h-3.5" /> Heritage Target Account
                        </div>
                        <p>
                          <span className="text-slate-500">Client:</span>{' '}
                          <span className="font-semibold">{userProfile?.name || '—'}</span>
                        </p>
                        <p>
                          <span className="text-slate-500">Account:</span>{' '}
                          <span className="font-semibold">{previewRecord.targetAccountLabel || '—'}</span>
                        </p>
                        <p>
                          <span className="text-slate-500">Linking Fee:</span>{' '}
                          <span className="font-semibold text-emerald-700">$0.00 USD</span>
                        </p>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200 space-y-2">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A2A5E] uppercase tracking-wide">
                          <Building2 className="w-3.5 h-3.5" /> External Institution
                        </div>
                        <p>
                          <span className="text-slate-500">Bank Name:</span>{' '}
                          <span className="font-semibold">
                            {previewRecord.bankName || '____________________________'}
                          </span>
                        </p>
                        <p>
                          <span className="text-slate-500">Holder / Type:</span>{' '}
                          <span className="font-semibold">
                            {previewRecord.accountHolderName || '—'} ({previewRecord.accountType || 'Checking'})
                          </span>
                        </p>
                        <p className="font-mono">
                          <span className="text-slate-500 font-sans">Routing / Account:</span>{' '}
                          {previewRecord.routingLast4 ? `•••••${previewRecord.routingLast4}` : '•••••••••'} /{' '}
                          {previewRecord.accountLast4 ? `••••••${previewRecord.accountLast4}` : '••••••••••'}
                        </p>
                      </div>
                    </div>

                    {/* Compliance Clauses Summary */}
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold uppercase tracking-wide text-[#0A2A5E]">
                        Compliance &amp; ACH Consent Attestations
                      </p>
                      <div className="p-3 rounded-lg border border-slate-200 space-y-1.5 text-slate-700">
                        <p>
                          [{previewRecord.ownershipCertified ? '✓' : ' '}] Account ownership and authorized signatory certification confirmed.
                        </p>
                        <p>
                          [{previewRecord.achConsented ? '✓' : ' '}] NACHA ACH micro-deposit verification authorized ($0.00 linking fee).
                        </p>
                        <p>
                          [{previewRecord.complianceConsented ? '✓' : ' '}] BSA / AML and regulatory screening consent acknowledged.
                        </p>
                      </div>
                    </div>

                    {/* Signature */}
                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div>
                        <p className="text-slate-500">Customer Electronic Signature</p>
                        <p className="font-serif italic text-base text-[#0A2A5E] mt-0.5">
                          {previewRecord.signerName ? `/s/ ${previewRecord.signerName}` : '________________________'}
                        </p>
                      </div>
                      <div className="text-left sm:text-right text-slate-500">
                        <p>Form HCT-ACH-EXT-01</p>
                        <p>Heritage Capital Trust N.A.</p>
                      </div>
                    </div>
                  </div>

                  {/* Export Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 no-print">
                    <button
                      type="button"
                      onClick={() => setTab('form')}
                      className="px-4 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      ← Edit Request Details
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                      </button>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => void handleDownloadFilledPng()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F] cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5 text-[#F3D878]" />
                        {exporting ? 'Generating PNG...' : 'Download PNG (2000×2600)'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
