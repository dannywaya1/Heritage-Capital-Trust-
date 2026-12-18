import { useState } from 'react';
import { Clock, Landmark, Upload, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { submitLoanApplication } from '@/services/firebase/bankingService';
import { calculateMonthlyLoanPayment, formatDateLocalized, formatUSD } from '@/utils/format';
import type { LoanProduct, LoanRecord } from '@/types/banking';

const LOAN_PRODUCTS: Array<{ name: LoanProduct; apr: number; maxAmount: number }> = [
  { name: 'Personal Term Loan', apr: 6.75, maxAmount: 250000 },
  { name: 'Private Credit Line', apr: 5.45, maxAmount: 1000000 },
  { name: 'Commercial Bridge Facility', apr: 7.25, maxAmount: 2500000 },
  { name: 'Mortgage Refinance', apr: 5.85, maxAmount: 3000000 },
];

export function LoansPage() {
  const userProfile = useAuthStore((s) => s.userProfile);
  const loans = useBankingStore((s) => s.loans);
  const pendingLoans = useBankingStore((s) => s.pendingLoans);
  const addToast = useUIStore((s) => s.addToast);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [product, setProduct] = useState<LoanProduct>('Personal Term Loan');
  const [amount, setAmount] = useState('50000');
  const [termMonths, setTermMonths] = useState(36);
  const [purpose, setPurpose] = useState('');
  const [annualIncome, setAnnualIncome] = useState('185000');
  const [employmentStatus, setEmploymentStatus] = useState('Executive / Principal');
  const [docs, setDocs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<LoanRecord | null>(null);

  const selectedConfig = LOAN_PRODUCTS.find((p) => p.name === product) || LOAN_PRODUCTS[0];
  const numericAmount = Number.parseFloat(amount) || 0;
  const estMonthly = calculateMonthlyLoanPayment(numericAmount, selectedConfig.apr, termMonths);

  const handleSubmitLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    if (numericAmount < 500 || purpose.trim().length < 3) {
      addToast({ title: 'Invalid Loan Request', description: 'Enter a valid USD amount and purpose.', variant: 'error' });
      return;
    }
    setBusy(true);
    try {
      await submitLoanApplication({
        user: userProfile,
        product,
        amount: numericAmount,
        termMonths,
        interestRate: selectedConfig.apr,
        purpose,
        annualIncome: Number.parseFloat(annualIncome) || 0,
        employmentStatus,
        docs,
      });
      addToast({
        title: 'Loan Application Submitted',
        description: `${product} for ${formatUSD(numericAmount)} sent to credit underwriting.`,
        variant: 'success',
      });
      setWizardOpen(false);
      setPurpose('');
      setDocs([]);
    } catch (err) {
      addToast({
        title: 'Submission Failed',
        description: err instanceof Error ? err.message : 'Unable to submit loan application.',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Loans &amp; Credit Facilities</h1>
          <p className="text-xs text-slate-500 mt-1">
            Structured USD lending with transparent fixed-rate amortization schedules.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
        >
          <Landmark className="w-4 h-4 text-[#D4AF37]" /> Apply for Credit Facility
        </button>
      </div>

      {/* Pending Underwriting Applications */}
      {pendingLoans.length > 0 && (
        <div className="hct-liquid-glass rounded-2xl p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-slate-900">Underwriting Queue</h2>
          <div className="space-y-2.5">
            {pendingLoans.map((pl) => (
              <div
                key={pl.id}
                className="p-4 rounded-xl border border-slate-200/80 bg-white/70 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-[#1E4B8F]" />
                  <div>
                    <p className="font-semibold text-slate-900">{pl.product}</p>
                    <p className="text-slate-500">
                      {pl.termMonths} months · Submitted {formatDateLocalized(pl.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono tabular-nums font-semibold text-slate-900">{formatUSD(pl.amount)}</p>
                  <p
                    className={`font-semibold capitalize ${
                      pl.status === 'approved'
                        ? 'text-emerald-700'
                        : pl.status === 'declined'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {pl.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Disbursed Loans */}
      <div className="hct-liquid-glass rounded-2xl p-6">
        <h2 className="font-serif text-xl font-semibold text-slate-900 mb-4">Active &amp; Historical Facilities</h2>
        {loans.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-500">No disbursed loans on file.</p>
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white/80 text-xs font-semibold text-[#0A2A5E]"
            >
              Start Loan Application
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {loans.map((loan) => {
              const nextDue = loan.repaymentSchedule?.find((i) => !i.paid);
              return (
                <div key={loan.id} className="bg-white/75 border border-slate-200/80 hct-card-interactive rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#1E4B8F] capitalize">Status: {loan.status}</p>
                      <h3 className="font-serif text-2xl font-semibold text-slate-900 mt-0.5">{loan.product}</h3>
                    </div>
                    <span className="font-mono text-xs text-slate-600">{loan.interestRate}% APR</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div>
                      <p className="text-slate-500">Remaining Principal</p>
                      <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                        {formatUSD(loan.remainingBalance)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Monthly Installment</p>
                      <p className="font-mono tabular-nums text-base font-semibold text-[#0A2A5E] mt-0.5">
                        {formatUSD(loan.monthlyPayment)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      {nextDue ? `Next Payment: ${nextDue.dueDate}` : 'Facility Paid in Full'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedLoan(loan)}
                      className="font-semibold text-[#0A2A5E] hover:underline"
                    >
                      View Amortization Table
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Loan Application Wizard Modal */}
      {wizardOpen && (
        <div
          onClick={() => setWizardOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full hct-liquid-modal rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="hct-hero-gradient px-5 sm:px-6 py-4 text-white flex items-center justify-between shrink-0">
              <h3 className="font-serif text-xl font-semibold">Credit Facility Application</h3>
              <button type="button" onClick={() => setWizardOpen(false)} className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitLoan(e)} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Credit Product</label>
                <select
                  value={product}
                  onChange={(e) => setProduct(e.target.value as LoanProduct)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {LOAN_PRODUCTS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.apr}% APR)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Principal (USD)</label>
                  <input
                    type="number"
                    min="500"
                    max={selectedConfig.maxAmount}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Term Length</label>
                  <select
                    value={termMonths}
                    onChange={(e) => setTermMonths(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {[12, 24, 36, 48, 60].map((m) => (
                      <option key={m} value={m}>
                        {m} Months
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-600">Estimated Monthly Installment ({selectedConfig.apr}% APR)</span>
                <span className="font-mono tabular-nums font-bold text-[#0A2A5E] text-sm">
                  {formatUSD(estMonthly)} / mo
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Annual Income (USD)</label>
                  <input
                    type="number"
                    required
                    value={annualIncome}
                    onChange={(e) => setAnnualIncome(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Employment / Entity</label>
                  <input
                    type="text"
                    required
                    value={employmentStatus}
                    onChange={(e) => setEmploymentStatus(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Purpose of Facility</label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Working capital expansion or property refinancing"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50">
                  <Upload className="w-3.5 h-3.5" />
                  Attach Supporting Financial Statement
                  <input
                    type="file"
                    multiple
                    onChange={(e) =>
                      setDocs(Array.from(e.target.files || []).map((f) => f.name).slice(0, 6))
                    }
                    className="hidden"
                  />
                </label>
                {docs.length > 0 && <p className="text-[11px] text-slate-500 mt-1">{docs.join(', ')}</p>}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setWizardOpen(false)} className="px-4 py-2 text-xs text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {busy ? 'Submitting...' : 'Submit for Underwriting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Amortization Schedule Modal */}
      {selectedLoan && (
        <div
          onClick={() => setSelectedLoan(null)}
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full hct-liquid-modal rounded-2xl overflow-hidden max-h-[85vh] flex flex-col"
          >
            <div className="hct-hero-gradient px-6 py-4 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-serif text-xl font-semibold">{selectedLoan.product} — Amortization</h3>
                <p className="text-xs text-[#D4AF37]">
                  Principal {formatUSD(selectedLoan.amount)} · {selectedLoan.interestRate}% APR
                </p>
              </div>
              <button type="button" onClick={() => setSelectedLoan(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto overflow-x-auto">
              <table className="w-full text-xs min-w-[480px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-2.5">#</th>
                    <th className="text-left px-4 py-2.5">Due Date</th>
                    <th className="text-right px-4 py-2.5">Principal</th>
                    <th className="text-right px-4 py-2.5">Interest</th>
                    <th className="text-right px-4 py-2.5">Total</th>
                    <th className="text-right px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedLoan.repaymentSchedule.map((row) => (
                    <tr key={row.installmentNumber}>
                      <td className="px-4 py-2.5 font-mono">{row.installmentNumber}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{row.dueDate}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatUSD(row.principal)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatUSD(row.interest)}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{formatUSD(row.amount)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        <span className={row.paid ? 'text-emerald-700' : 'text-slate-500'}>
                          {row.paid ? 'Paid' : 'Scheduled'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
