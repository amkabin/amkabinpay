import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

export function AdminReceipts() {
  const [receipts, setReceipts] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get<{ data: { transactions: Transaction[] } }>('/admin/transactions').then((response) => {
      const withReceipts = (response.data.transactions || []).filter((tx: Transaction) => tx.receipt);
      setReceipts(withReceipts);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#061528]">Receipts</h1>
          <p className="text-[#213B52]">Issued PDF receipts for successful payments.</p>
        </div>
        <Button variant="outline" asChild className="ml-4">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <p className="text-[#213B52]">Loading receipts…</p>
        </div>
      ) : (
        <Card>
          <CardHeader title="Receipt List" subtitle={receipts.length} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]">
                  <th className="pb-3">Receipt Number</th>
                  <th className="pb-3">Transaction</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Download</th>
                </tr>
              </thead>
              <tbody>
                {(receipts || []).map((tx: Transaction) => (
                  <tr key={tx.id} className="border-b border-[#213B52]/20">
                    <td className="py-3 font-mono">{tx.receipt?.receiptNumber}</td>
                    <td className="py-3 font-mono">{tx.transactionReference}</td>
                    <td className="py-3">{tx.customer.fullName}</td>
                    <td className="py-3">
                      {new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(tx.amount)}
                    </td>
                    <td className="py-3">
                      <Badge variant="success">Issued</Badge>
                    </td>
                    <td className="py-3">
                      <Button variant="outline" size="sm" asChild>
                        <a href={`/api/receipts/${tx.transactionReference}`} target="_blank" rel="noopener noreferrer">
                          Download PDF
                        </a>
                      </Button>
                    </td>
                  </tr>
                ))}
                {(receipts || []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[#213B52]">No receipts issued yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default AdminReceipts;



