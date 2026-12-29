import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { DateRangeFilter } from '../../components/DateRangeFilter';
import { LineChart, DonutChart, BarChart, SuccessRateChart, type SeriesPoint, type StatusSlice } from '../../components/charts';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';
import { formatKes, presetRange, rangeParams, type DateFilter } from '../../lib/dates';

interface DashboardStats {
  totalAttempts: number;
  totalTransactions: number;
  totalSuccessfulVolume: number;
  todaySuccessfulVolume: number;
  weekSuccessfulVolume: number;
  monthSuccessfulVolume: number;
  successfulTransactions: number;
  failedTransactions: number;
  cancelledTransactions: number;
  timeoutTransactions: number;
  pendingTransactions: number;
  uniqueCustomers: number;
  successRate: number;
  failureRate: number;
  averageSuccessfulAmount: number;
  recentTransactions: Transaction[];
}

export function AdminDashboard() {
  const [filter, setFilter] = React.useState<DateFilter>(() => presetRange('30d'));
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [series, setSeries] = React.useState<SeriesPoint[]>([]);
  const [distribution, setDistribution] = React.useState<StatusSlice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = rangeParams(filter);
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
  }, [filter]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-navy">Dashboard</h1>
          <p className="text-secondary">Overview of payment activity.</p>
        </div>
        <div className="flex items-end gap-2">
          <DateRangeFilter filter={filter} onChange={setFilter} />
        </div>
      </div>
      {error && <p className="text-sm text-failure">{error}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue trend" subtitle="Successful payments over time." />
          <div className="min-h-[200px]">
            <LineChart points={series} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Status distribution" subtitle="Transaction outcomes." />
          <div className="min-h-[200px] flex items-center">
            <DonutChart slices={distribution} />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Transaction volumes" subtitle="Attempts per period." />
          <div className="min-h-[200px]">
            <BarChart points={series} />
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Success-rate trend" subtitle="Verified successful share per period." />
          <div className="min-h-[180px]">
            <SuccessRateChart points={series} />
          </div>
        </Card>
      </div>
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Transactions', value: String(stats.totalTransactions) },
            { label: 'Successful', value: String(stats.successfulTransactions) },
            { label: 'Failed', value: String(stats.failedTransactions) },
            { label: 'Cancelled', value: String(stats.cancelledTransactions) },
            { label: 'Timed Out', value: String(stats.timeoutTransactions) },
            { label: 'Pending', value: String(stats.pendingTransactions) },
            { label: 'Total Successful Volume', value: formatKes(stats.totalSuccessfulVolume) },
            { label: "Today's Successful Volume", value: formatKes(stats.todaySuccessfulVolume) },
            { label: "This Week's Volume", value: formatKes(stats.weekSuccessfulVolume) },
            { label: "This Month's Volume", value: formatKes(stats.monthSuccessfulVolume) },
            { label: 'Success Rate', value: `${stats.successRate}%` },
            { label: 'Failure Rate', value: `${stats.failureRate}%` },
            { label: 'Avg Successful Amount', value: formatKes(stats.averageSuccessfulAmount) },
            { label: 'Unique Customers', value: String(stats.uniqueCustomers) },
          ].map((stat) => (
            <Card key={stat.label} className="p-4">
              <p className="text-xs font-medium text-secondary">{stat.label}</p>
              <p className="mt-2 text-xl font-bold text-navy">{stat.value}</p>
            </Card>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent Transactions" subtitle="Latest payment activity." />
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr className="border-b border-secondary/20 text-xs font-medium text-secondary"><th className="pb-3">Reference</th><th className="pb-3">Phone</th><th className="pb-3">Amount</th><th className="pb-3">Status</th><th className="pb-3">Date</th></tr></thead>
              <tbody>
                {(stats?.recentTransactions || []).map((tx) => (
                  <tr key={tx.id} className="border-b border-secondary/10">
                    <td className="py-3 font-mono">{tx.transactionReference}</td>
                    <td className="py-3">{tx.phoneNumber}</td>
                    <td className="py-3">{new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(Number(tx.amount))}</td>
                    <td className="py-3"><Badge variant={tx.status === 'SUCCESS' ? 'success' : ['FAILED','CANCELLED','TIMEOUT'].includes(tx.status) ? 'danger' : 'pending'}>{tx.status}</Badge></td>
                    <td className="py-3 text-xs">{new Date(tx.createdAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}</td>
                  </tr>
                ))}
                {!loading && (stats?.recentTransactions || []).length === 0 && <tr><td colSpan={5} className="py-6 text-center text-secondary">No transactions yet.</td></tr>}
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
      {loading && <p className="text-sm text-secondary">Loading dashboard...</p>}
    </div>
  );
}

export default AdminDashboard;
