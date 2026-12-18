import { Download, Printer, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { downloadCSV, formatDateLocalized, formatUSD } from '@/utils/format';

export function StatementModal() {
  const activeModal = useUIStore((s) => s.activeModal);
  const account = useUIStore((s) => s.selectedAccount);
  const closeModal = useUIStore((s) => s.closeModal);
  const userProfile = useAuthStore((s) => s.userProfile);
  const transactions = useBankingStore((s) => s.transactions);

  if (activeModal !== 'statement' || !account || !userProfile) return null;

  const accountTxs = transactions.filter((t) => t.fromAccountId === account.accountId);

  const handleExportCsv = () => {
    downloadCSV(
      `Heritage_Statement_${account.number}.csv`,
      accountTxs.map((tx) => ({
        Date: formatDateLocalized(tx.createdAt),
        Receipt: tx.receiptNumber || tx.id,
        Counterparty: tx.recipientName,
        Type: tx.type,
        Status: tx.status,
        AmountUSD: tx.amount.toFixed(2),
        FeeUSD: (tx.fee || 0).toFixed(2),
      }))
    );
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl hct-liquid-modal rounded-2xl overflow-hidden max-h-[88vh] flex flex-col"
      >
        <div className="hct-hero-gradient px-6 py-5 text-white flex items-center justify-between shrink-0">
          <div>
            <p className="text-xs text-[#D4AF37]">Heritage Capital Trust N.A. · Official USD Account Statement</p>
            <h3 className="font-serif text-2xl font-semibold">
              {account.type} Account ({account.number})
            </h3>
          </div>
          <button type="button" onClick={closeModal} className="p-1 text-slate-300 hover:text-white no-print">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <p className="text-slate-500">Account Holder</p>
              <p className="font-semibold text-slate-900 mt-0.5">{userProfile.name}</p>
              <p className="text-slate-500 mt-0.5">{userProfile.address}</p>
            </div>
            <div>
              <p className="text-slate-500">Routing / IBAN</p>
              <p className="font-mono text-slate-800 mt-0.5">ABA {account.routingNumber}</p>
              <p className="font-mono text-slate-600 mt-0.5">{account.iban}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-slate-500">Current Closing Balance</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#0A2A5E] mt-0.5">
                {formatUSD(account.balance)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Date</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Counterparty</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Type</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Amount (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accountTxs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No settled entries recorded on this account for the current cycle.
                    </td>
                  </tr>
                ) : (
                  accountTxs.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                        {formatDateLocalized(tx.createdAt, 'en', 'MMM d, yyyy')}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{tx.recipientName}</td>
                      <td className="px-4 py-2.5 text-slate-600 capitalize">{tx.type.replace('_', ' ')}</td>
                      <td className="px-4 py-2.5 text-slate-700 capitalize">{tx.status}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {tx.type === 'credit' || tx.type === 'loan_disbursement' || tx.type === 'refund' ? '+' : '-'}
                        {formatUSD(tx.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between no-print shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <button type="button" onClick={closeModal} className="text-xs font-semibold text-slate-600">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
