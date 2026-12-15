import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';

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
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    api.get<ApiEnvelope<DashboardStats>>('/admin/dashboard/stats')
      .then((res) => setStats(res.data ?? null))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const statCards = stats ? [
    { label: 'Total Transactions', value: String(stats.totalTransactions) },
    { label: 'Total Collected', value: new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(Number(stats.totalAmount || 0)) },
    { label: 'Successful', value: String(stats.successCount) },
    { label: 'Failed', value: String(stats.failedCount) },
    { label: 'Pending', value: String(stats.pendingCount) },
  ] : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#061528]">Dashboard</h1>
        <p className="text-[#213B52]">Overview of payment activity.</p>
      </div>
      {error && <p className="text-sm text-[#EF4444]">{error}</p>}
      {loading ? <p className="text-sm text-[#213B52]">Loading...</p> : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.label}><h3 className="text-sm font-medium text-[#213B52]">{stat.label}</h3><div className="mt-1 text-2xl font-bold text-[#061528]">{stat.value}</div></Card>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent Transactions" subtitle="Latest payment activity." />
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]"><th className="pb-3">Reference</th><th className="pb-3">Phone</th><th className="pb-3">Amount</th><th className="pb-3">Status</th><th className="pb-3">Date</th></tr></thead>
              <tbody>
                {(stats?.recentTransactions || []).map((tx) => (
                  <tr key={tx.id} className="border-b border-[#213B52]/10">
                    <td className="py-3 font-mono">{tx.transactionReference}</td>
                    <td className="py-3">{tx.phoneNumber}</td>
                    <td className="py-3">{new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(Number(tx.amount))}</td>
                    <td className="py-3"><Badge variant={tx.status === 'SUCCESS' ? 'success' : ['FAILED','CANCELLED','TIMEOUT'].includes(tx.status) ? 'danger' : 'pending'}>{tx.status}</Badge></td>
                    <td className="py-3 text-xs">{new Date(tx.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
                {!loading && (stats?.recentTransactions || []).length === 0 && <tr><td colSpan={5} className="py-6 text-center text-[#213B52]">No transactions yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Quick Actions" />
          <div className="space-y-3">
            <Button variant="primary" asChild className="w-full"><Link to="/admin/transactions">View All Transactions</Link></Button>
            <Button variant="outline" asChild className="w-full"><Link to="/admin/customers">View Customers</Link></Button>
            <Button variant="outline" asChild className="w-full"><Link to="/admin/receipts">View Receipts</Link></Button>
            <Button variant="secondary" asChild className="w-full"><Link to="/admin/settings">Settings</Link></Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
export default AdminDashboard;
