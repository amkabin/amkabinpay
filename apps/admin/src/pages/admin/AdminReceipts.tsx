import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';

export function AdminReceipts() {
  const [receipts, setReceipts] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    api.get<ApiEnvelope<{ transactions: Transaction[] }>>('/admin/transactions?status=SUCCESS&pageSize=100')
      .then((res) => setReceipts((res.data?.transactions ?? []).filter((tx) => Boolean(tx.mpesaReceiptNumber))))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div><h1 className="text-xl font-bold text-[#061528]">Receipts</h1><p className="text-[#213B52]">Issued receipts for successful M-Pesa payments.</p></div>
        <Button variant="outline" asChild><Link to="/admin/dashboard">Back to Dashboard</Link></Button>
      </div>
      <Card>
        <CardHeader title="Receipt List" subtitle={`${receipts.length} shown`} />
        {loading ? <p className="text-sm text-[#213B52]">Loading receipts...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]"><th className="pb-3">Receipt Number</th><th className="pb-3">Transaction</th><th className="pb-3">Customer</th><th className="pb-3">Amount</th><th className="pb-3">Status</th><th className="pb-3">Download</th></tr></thead>
              <tbody>
                {receipts.map((tx) => (
                  <tr key={tx.id} className="border-b border-[#213B52]/10">
                    <td className="py-3 font-mono">{tx.receipt?.receiptNumber || tx.mpesaReceiptNumber}</td>
                    <td className="py-3 font-mono">{tx.transactionReference}</td>
                    <td className="py-3">{tx.customer?.fullName || tx.phoneNumber}</td>
                    <td className="py-3">{new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(Number(tx.amount))}</td>
                    <td className="py-3"><Badge variant="success">Paid</Badge></td>
                    <td className="py-3">{import.meta.env.VITE_API_URL ? <a className="text-[#06CBF6] hover:underline text-sm font-medium" href={`${import.meta.env.VITE_API_URL}/receipts/${tx.transactionReference}`} target="_blank" rel="noopener noreferrer">Download PDF</a> : '—'}</td>
                  </tr>
                ))}
                {receipts.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-[#213B52]">No receipts issued yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default AdminReceipts;
