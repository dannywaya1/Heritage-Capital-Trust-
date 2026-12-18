import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useBankingStore } from '@/store/useBankingStore';
import { useUIStore } from '@/store/useUIStore';
import { downloadCSV, formatDateLocalized, formatUSD } from '@/utils/format';

export function TransactionsPage() {
  const transactions = useBankingStore((s) => s.transactions);
  const pendingTransactions = useBankingStore((s) => s.pendingTransactions);
  const balanceMasked = useUIStore((s) => s.balanceMasked);
  const openReceipt = useUIStore((s) => s.openReceipt);
  const openModal = useUIStore((s) => s.openModal);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const combined = useMemo(() => {
    const pendingMapped = pendingTransactions.map((p) => ({
      ...p,
      status: 'pending' as const,
      isPending: true,
    }));
    const settledMapped = transactions.map((t) => ({
      ...t,
      isPending: false,
    }));
    return [...pendingMapped, ...settledMapped];
  }, [pendingTransactions, transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combined.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (
        q &&
        !item.recipientName.toLowerCase().includes(q) &&
        !(item.note || '').toLowerCase().includes(q) &&
        !(item.recipientAccount || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [combined, search, typeFilter, statusFilter]);

  const handleExport = () => {
    downloadCSV(
      'Heritage_Capital_Trust_Transactions_USD.csv',
      filtered.map((tx) => ({
        Date: formatDateLocalized(tx.createdAt),
        Counterparty: tx.recipientName,
        AccountRef: tx.recipientAccount || '',
        Type: tx.type,
        Status: tx.status,
        AmountUSD: tx.amount.toFixed(2),
        FeeUSD: (tx.fee || 0).toFixed(2),
        Memo: tx.note || '',
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-slate-900">Transaction Ledger (USD)</h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time pending requests, settled transfers, disbursements, and official receipts.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => openModal('transfer')}
            className="px-4 py-2 rounded-lg bg-[#0A2A5E] text-white text-xs font-semibold hover:bg-[#1E4B8F]"
          >
            New Transfer
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="hct-liquid-glass rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search beneficiary, account, or memo..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 bg-white/80 rounded-lg"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">All Types</option>
          <option value="transfer">Transfer</option>
          <option value="credit">Credit / Deposit</option>
          <option value="bill_payment">Bill Payment</option>
          <option value="loan_disbursement">Loan Disbursement</option>
          <option value="admin_adjustment">Executive Adjustment</option>
          <option value="refund">Refund</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending Approval</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
          <option value="declined">Declined</option>
        </select>
      </div>

      {/* Mobile Card List + Desktop Table */}
      <div className="hct-liquid-glass rounded-2xl overflow-hidden">
        {/* Mobile View */}
        <div className="md:hidden divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-500">
              No transactions match the selected filters.
            </p>
          ) : (
            filtered.map((tx) => {
              const isCredit =
                tx.type === 'credit' || tx.type === 'loan_disbursement' || tx.type === 'refund';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => {
                    if (!tx.isPending) {
                      openReceipt(tx as Parameters<typeof openReceipt>[0]);
                    }
                  }}
                  className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">{tx.recipientName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {formatDateLocalized(tx.createdAt, 'en', 'MMM d, yyyy')} · {tx.type.replace('_', ' ')}
                    </p>
                    {tx.note && <p className="text-[11px] text-slate-500 line-clamp-1">{tx.note}</p>}
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {isCredit ? '+' : '-'}
                      {formatUSD(tx.amount, balanceMasked)}
                    </p>
                    <p
                      className={`text-[11px] capitalize font-semibold ${
                        tx.status === 'completed'
                          ? 'text-emerald-700'
                          : tx.status === 'declined' || tx.status === 'failed'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {tx.status}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="text-left px-5 py-3 font-semibold">Date</th>
                <th className="text-left px-5 py-3 font-semibold">Counterparty &amp; Memo</th>
                <th className="text-left px-5 py-3 font-semibold">Type</th>
                <th className="text-left px-5 py-3 font-semibold">Status</th>
                <th className="text-right px-5 py-3 font-semibold">Amount (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const isCredit =
                    tx.type === 'credit' || tx.type === 'loan_disbursement' || tx.type === 'refund';
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => {
                        if (!tx.isPending) {
                          openReceipt(tx as Parameters<typeof openReceipt>[0]);
                        }
                      }}
                      className={`hover:bg-slate-50 transition-colors ${!tx.isPending ? 'cursor-pointer' : ''}`}
                    >
                      <td className="px-5 py-3.5 font-mono text-slate-600 whitespace-nowrap">
                        {formatDateLocalized(tx.createdAt, 'en', 'MMM d, yyyy')}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{tx.recipientName}</p>
                        <p className="text-slate-500">{tx.note || tx.recipientAccount}</p>
                      </td>
                      <td className="px-5 py-3.5 capitalize text-slate-600">
                        {tx.type.replace('_', ' ')}
                      </td>
                      <td className="px-5 py-3.5 capitalize font-semibold">
                        <span
                          className={
                            tx.status === 'completed'
                              ? 'text-emerald-700'
                              : tx.status === 'declined' || tx.status === 'failed'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                          }
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {isCredit ? '+' : '-'}
                        {formatUSD(tx.amount, balanceMasked)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
