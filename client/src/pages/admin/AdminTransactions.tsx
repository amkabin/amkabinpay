import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

export function AdminTransactions() {
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);

  React.useEffect(() => {
    api.get<{ data: { transactions: Transaction[] } }>('/admin/transactions').then((response) => {
      setTransactions(response.data.transactions);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#061528]">Transactions</h1>
          <p className="text-[#213B52]">All payment transactions.</p>
        </div>
        <Button variant="outline" asChild className="ml-4">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      <Card>
        <CardHeader title="Transaction List" subtitle={transactions.length} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]">
                <th className="pb-3">Reference</th>
                <th className="pb-3">Customer</th>
                <th className="pb-3">Phone</th>
                <th className="pb-3">Amount</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">M-Pesa Receipt</th>
                <th className="pb-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {(transactions || []).map((tx: Transaction) => (
                <tr key={tx.id} className="border-b border-[#213B52]/20 hover:bg-[#F4F8FB]/50">
                  <td className="py-3 font-mono">{tx.transactionReference}</td>
                  <td className="py-3">{tx.customer.fullName}</td>
                  <td className="py-3">{tx.phoneNumber}</td>
                  <td className="py-3">
                    {new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(tx.amount)}
                  </td>
                  <td className="py-3">
                    <Badge variant={tx.status === 'SUCCESS' ? 'success' : tx.status === 'FAILED' ? 'danger' : 'pending'}>
                      {tx.status}
                    </Badge>
                  </td>
                  <td className="py-3 font-mono">{tx.mpesaReceiptNumber || '—'}</td>
                  <td className="py-3 font-mono text-xs">{new Date(tx.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {(transactions || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#213B52]">No transactions found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default AdminTransactions;



