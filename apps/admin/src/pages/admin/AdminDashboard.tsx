import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { LineChart, DonutChart, BarChart, type SeriesPoint, type StatusSlice } from '../../components/charts';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';

interface DashboardStats {
  totalAttempts: number;
  totalRevenue: number;
  successfulTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  uniqueCustomers: number;
  successRate: number;
  recentTransactions: Transaction[];
}

export function AdminDashboard() {
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [series, setSeries] = React.useState<SeriesPoint[]>([]);
  const [distribution, setDistribution] = React.useState<StatusSlice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    setLoading(true);
    Promise.all([
      api.get<ApiEnvelope<DashboardStats>>(`/admin/dashboard/stats?${params}`),
      api.get<ApiEnvelope<{ series: SeriesPoint[]; distribution: StatusSlice[] }>>(`/admin/dashboard/series?${params}`),
    ])
      .then(([a, b]) => {
        setStats(a.data ?? null);
        setSeries(b.data?.series ?? []);
        setDistribution(b.data?.distribution ?? []);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, [from, to]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#061528]">Dashboard</h1>
          <p className="text-[#213B52]">Overview of payment activity.</p>
        </div>
        <div className="flex gap-2">
          <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <Button variant="outline" onClick={() => { setFrom(''); setTo(''); }} className="h-10 px-4">
            Reset
          </Button>
        </div>
      </div>
      {error && <p className="text-sm text-[#EF4444]">{error}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue trend" subtitle="Successful payments over time." />
          <div className="h-64 w-full">
            <LineChart points={series} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Status distribution" subtitle="Transaction outcomes." />
          <div className="h-64 w-full flex items-center">
            <DonutChart slices={distribution} />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Transaction volumes" subtitle="Attempts per period." />
          <div className="h-64 w-full">
            <BarChart points={series} />
          </div>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats && [
          { label: 'Total Revenue', value: `KES ${stats.totalRevenue.toLocaleString()}`, variant: 'success' },
          { label: 'Successful', value: String(stats.successfulTransactions), variant: 'success' },
          { label: 'Pending', value: String(stats.pendingTransactions), variant: 'pending' },
          { label: 'Failed', value: String(stats.failedTransactions), variant: 'danger' },
          { label: 'Customers', value: String(stats.uniqueCustomers), variant: 'neutral' },
          { label: 'Success Rate', value: `${stats.successRate}%`, variant: 'neutral' },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardHeader title={stat.label} />
            <div className="mt-2 text-3xl font-bold text-[#061528]">{stat.value}</div>
          </Card>
        ))}
      </div>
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
      {loading && <p className="text-sm text-[#213B52]">Loading dashboard...</p>}
    </div>
  );
}

export default AdminDashboard;
