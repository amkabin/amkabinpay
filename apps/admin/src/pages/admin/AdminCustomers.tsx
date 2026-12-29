import * as React from 'react';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { ApiEnvelope, Transaction } from '../../lib/api';
import { formatKes } from '../../lib/dates';

interface CustomerRow { id: string; phoneNumber: string; createdAt: string; successfulPayments: number; totalPaid: number; lastPaymentDate: string | null }
interface CustomerList { customers: CustomerRow[]; total: number; page: number; totalPages: number }
interface History { customer: { phoneNumber: string }; transactions: Transaction[] }

export function AdminCustomers() {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [list, setList] = React.useState<CustomerList | null>(null);
  const [history, setHistory] = React.useState<History | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => { setPage(1); }, [search]);

  React.useEffect(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: '20' });
    if (search.trim()) params.set('search', search.trim());
    setLoading(true);
    api.get<ApiEnvelope<CustomerList>>(`/admin/customers?${params}`)
      .then((res) => { setList(res.data ?? null); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load customers.'))
      .finally(() => setLoading(false));
  }, [search, page]);

  const showHistory = async (id: string) => {
    setError(null);
    try {
      const res = await api.get<ApiEnvelope<History>>(`/admin/customers/${id}/transactions`);
      setHistory(res.data ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load customer history.');
    }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-xl font-bold text-[#061528]">Customers</h1><p className="text-[#213B52]">{list?.total ?? 0} registered M-Pesa customers.</p></div>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Input label="Search phone number" placeholder="0712..." value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
          {(list?.totalPages ?? 1) > 1 && (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
              <span className="text-sm text-[#213B52]">Page {list?.page} of {list?.totalPages}</span>
              <Button size="sm" variant="outline" disabled={page >= (list?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </div>
        {error && <p className="text-sm text-[#EF4444]" role="alert">{error}</p>}
        {loading && <p className="text-sm text-[#213B52]">Loading customers...</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead><tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]"><th className="pb-3">Phone</th><th className="pb-3">Successful payments</th><th className="pb-3">Total paid</th><th className="pb-3">Last payment</th><th className="pb-3">History</th></tr></thead>
            <tbody>
              {(list?.customers ?? []).map((c) => (
                <tr key={c.id} className="border-b border-[#213B52]/10">
                  <td className="py-3 font-mono">{c.phoneNumber}</td>
                  <td className="py-3">{c.successfulPayments}</td>
                  <td className="py-3">{formatKes(c.totalPaid)}</td>
                  <td className="py-3 text-xs">{c.lastPaymentDate ? new Date(c.lastPaymentDate).toLocaleDateString('en-KE', { timeZone: 'Africa/Nairobi' }) : '—'}</td>
                  <td className="py-3"><Button size="sm" variant="ghost" onClick={() => showHistory(c.id)}>View</Button></td>
                </tr>
              ))}
              {!loading && (list?.customers.length ?? 0) === 0 && <tr><td colSpan={5} className="py-6 text-center text-[#213B52]">No customers found.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      {history && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#061528]">Payment history — {history.customer.phoneNumber}</h2>
            <Button size="sm" variant="ghost" onClick={() => setHistory(null)}>Close</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]"><th className="pb-2">Reference</th><th className="pb-2">Amount</th><th className="pb-2">Status</th><th className="pb-2">Date</th></tr></thead>
              <tbody>
                {history.transactions.map((tx) => (
                  <tr key={tx.id} className="border-b border-[#213B52]/10">
                    <td className="py-2 font-mono">{tx.transactionReference}</td>
                    <td className="py-2">{formatKes(Number(tx.amount))}</td>
                    <td className="py-2"><Badge variant={tx.status === 'SUCCESS' ? 'success' : ['FAILED', 'CANCELLED', 'TIMEOUT'].includes(tx.status) ? 'danger' : 'pending'}>{tx.status}</Badge></td>
                    <td className="py-2 text-xs">{new Date(tx.createdAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}</td>
                  </tr>
                ))}
                {history.transactions.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-[#213B52]">No transactions for this customer.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default AdminCustomers;
