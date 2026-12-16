import * as React from 'react';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { LineChart, DonutChart, BarChart, type SeriesPoint, type StatusSlice } from '../../components/charts';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

interface DashboardStats {
  totalAttempts: number;
  totalRevenue: number;
  successfulTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  uniqueCustomers: number;
  successRate: number;
}

export function AdminAnalytics() {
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
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, [from, to]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#061528]">Analytics</h1>
          <p className="text-[#213B52]">Payment activity and performance metrics.</p>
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

      {loading && <p className="text-sm text-[#213B52]">Loading analytics...</p>}
    </div>
  );
}

function Input({ label, type, value, onChange }: { label: string; type: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="w-full">
      <label className="block text-sm font-medium text-[#061528] mb-1">{label}</label>
      <input
        className="flex h-10 w-full rounded-md border border-[#213B52] bg-[#ffffff] px-3 py-1 text-sm text-[#061528] placeholder:text-[#6b7280] focus:outline-none focus:ring-2 focus:ring-[#06CBF6] focus:border-[#06CBF6]"
        type={type}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

export default AdminAnalytics;
