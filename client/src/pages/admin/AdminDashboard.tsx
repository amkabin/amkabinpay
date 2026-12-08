import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

interface DashboardStats {
  totalTransactions: number;
  totalAmount: number;
  successCount: number;
  failedCount: number;
  pendingCount: number;
  recentTransactions: Transaction[];
}

export function AdminDashboard() {
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get<{ data: DashboardStats }>('/admin/dashboard/stats').then((response) => {
      setStats(response.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const statCards = stats
    ? [
        { label: 'Total Transactions', value: stats.totalTransactions },
        { label: 'Total Collected', value: stats.totalAmount, variant: 'success' as const },
        { label: 'Successful', value: stats.successCount, variant: 'success' as const },
        { label: 'Failed', value: stats.failedCount, variant: 'danger' as const },
        { label: 'Pending', value: stats.pendingCount, variant: 'pending' as const },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#061528]">Dashboard</h1>
        <p className="text-[#213B52]">Overview of payment activity.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="h-20 flex items-center gap-4">
              <div className="h-10 w-20 rounded bg-[#F4F8FB] animate-pulse" />
              <div className="flex-1">
                <div className="h-4 w-1/3 rounded bg-[#F4F8FB] animate-pulse" />
                <div className="mt-2 h-4 w-2/3 rounded bg-[#F4F8FB] animate-pulse" />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.label}>
              <h3 className="text-sm font-medium text-[#213B52]">{stat.label}</h3>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-bold text-[#061528]">
                  {stat.label === 'Total Collected'
                    ? new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(stat.value as number)
                    : stat.value}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent Transactions" subtitle="Latest payment activity." />
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]">
                  <th className="pb-3">Reference</th>
                  <th className="pb-3">Phone</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {(stats?.recentTransactions || []).map((tx: Transaction) => (
                  <tr key={tx.id} className="border-b border-[#213B52]/20">
                    <td className="py-3 font-mono">{tx.transactionReference}</td>
                    <td className="py-3">{tx.phoneNumber}</td>
                    <td className="py-3">
                      {new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(tx.amount)}
                    </td>
                    <td className="py-3">
                      <Badge variant={tx.status === 'SUCCESS' ? 'success' : tx.status === 'FAILED' ? 'danger' : 'pending'}>
                        {tx.status}
                      </Badge>
                    </td>
                    <td className="py-3 font-mono text-xs">{new Date(tx.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
                {(stats?.recentTransactions || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#213B52]">No transactions yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick Actions" subtitle="" />
          <div className="space-y-3">
            <Button variant="primary" asChild className="w-full">
              <Link to="/admin/transactions">View All Transactions</Link>
            </Button>
            <Button variant="outline" asChild className="w-full">
              <Link to="/admin/customers">View Customers</Link>
            </Button>
            <Button variant="outline" asChild className="w-full">
              <Link to="/admin/receipts">View Receipts</Link>
            </Button>
            <Button variant="secondary" asChild className="w-full">
              <Link to="/admin/settings">Settings</Link>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default AdminDashboard;



