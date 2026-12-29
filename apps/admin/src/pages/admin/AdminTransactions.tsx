import * as React from 'react';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { DateRangeFilter } from '../../components/DateRangeFilter';
import { TransactionDetail } from '../../components/admin/TransactionDetail';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';
import { formatKes, presetRange, type DateFilter } from '../../lib/dates';

interface ListResponse {
  transactions: Transaction[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const STATUSES = ['', 'PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT'] as const;

export function AdminTransactions() {
  const [filter, setFilter] = React.useState<DateFilter>(() => presetRange('30d'));
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [result, setResult] = React.useState<ListResponse | null>(null);
  const [selected, setSelected] = React.useState<Transaction | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => { setPage(1); }, [filter, search, status]);

  React.useEffect(() => {
    const params = new URLSearchParams();
    if (filter.from) params.set('from', filter.from);
    if (filter.to) params.set('to', filter.to);
    if (search.trim()) params.set('search', search.trim());
    if (status) params.set('status', status);
    params.set('page', String(page));
    params.set('pageSize', '20');
    setLoading(true);
    api.get<ApiEnvelope<ListResponse>>(`/admin/transactions?${params}`)
      .then((res) => { setResult(res.data ?? null); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load transactions.'))
      .finally(() => setLoading(false));
  }, [filter, search, status, page]);

  const exportCsv = async () => {
    const params = new URLSearchParams();
    if (filter.from) params.set('from', filter.from);
    if (filter.to) params.set('to', filter.to);
    if (search.trim()) params.set('search', search.trim());
    if (status) params.set('status', status);
    const blob = await api.exportBlob(`/admin/transactions/export?${params}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'amkabin-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-xl font-bold text-[#061528]">Transactions</h1><p className="text-[#213B52]">{result?.total ?? 0} matching transactions.</p></div>
        <Button variant="outline" onClick={() => { exportCsv().catch((e) => setError(e instanceof Error ? e.message : 'Export failed.')); }}>Export CSV</Button>
      </div>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <Input label="Search reference, phone or receipt" placeholder="AMK-... or 0712..." value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
          <div className="w-44">
            <label className="block text-sm font-medium text-[#061528] mb-1" htmlFor="status-filter">Status</label>
            <select id="status-filter" value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-full rounded-md border border-[#213B52] bg-white px-3 text-sm">
              {STATUSES.map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}
            </select>
          </div>
          <DateRangeFilter filter={filter} onChange={setFilter} />
        </div>
        {error && <p className="text-sm text-[#EF4444]" role="alert">{error}</p>}
        {loading && <p className="text-sm text-[#213B52]">Loading transactions...</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead><tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]"><th className="pb-3">Reference</th><th className="pb-3">Phone</th><th className="pb-3">Amount</th><th className="pb-3">Status</th><th className="pb-3">M-Pesa Receipt</th><th className="pb-3">Date</th><th className="pb-3">Details</th></tr></thead>
            <tbody>
              {(result?.transactions ?? []).map((tx) => (
                <tr key={tx.id} className="border-b border-[#213B52]/10">
                  <td className="py-3 font-mono">{tx.transactionReference}</td>
                  <td className="py-3">{tx.phoneNumber}</td>
                  <td className="py-3">{formatKes(Number(tx.amount))}</td>
                  <td className="py-3"><Badge variant={tx.status === 'SUCCESS' ? 'success' : ['FAILED', 'CANCELLED', 'TIMEOUT'].includes(tx.status) ? 'danger' : 'pending'}>{tx.status}</Badge></td>
                  <td className="py-3 font-mono">{tx.mpesaReceiptNumber || '—'}</td>
                  <td className="py-3 text-xs">{new Date(tx.createdAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}</td>
                  <td className="py-3"><Button size="sm" variant="ghost" onClick={() => setSelected(tx)}>View</Button></td>
                </tr>
              ))}
              {!loading && (result?.transactions.length ?? 0) === 0 && <tr><td colSpan={7} className="py-6 text-center text-[#213B52]">No transactions found.</td></tr>}
            </tbody>
          </table>
        </div>
        {(result?.totalPages ?? 1) > 1 && (
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
            <span className="text-sm text-[#213B52]">Page {result?.page} of {result?.totalPages}</span>
            <Button size="sm" variant="outline" disabled={page >= (result?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        )}
      </Card>
      {selected && <TransactionDetail tx={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

export default AdminTransactions;
