import * as React from 'react';
import { Card, CardHeader } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { DateRangeFilter } from '../../components/DateRangeFilter';
import { LineChart, DonutChart, BarChart, SuccessRateChart, HourlyChart, HorizontalBars, type SeriesPoint, type StatusSlice } from '../../components/charts';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';
import { formatKes, presetRange, rangeParams, type DateFilter } from '../../lib/dates';

interface Stats { totalSuccessfulVolume: number; successfulTransactions: number; successRate: number; failureRate: number; averageSuccessfulAmount: number }
interface EventRow { id: string; eventType: string; details: Record<string, unknown>; createdAt: string }
interface SeriesResponse {
  series: SeriesPoint[];
  distribution: StatusSlice[];
  hourly: Array<{ hour: number; count: number; successful: number; failed: number }>;
  amountBuckets: Array<{ label: string; count: number }>;
  recentFailed: Array<{ id: string; transactionReference: string; amount: string; resultDescription: string | null; createdAt: string }>;
  callbackIssues: Array<{ id: string; checkoutRequestId: string; processingStatus: string; createdAt: string }>;
  events: EventRow[];
  health: { databaseConnected: boolean; callbackIssues: number; recentFailures: number };
}

export function AdminAnalytics() {
  const [filter, setFilter] = React.useState<DateFilter>(() => presetRange('30d'));
  const [mode, setMode] = React.useState<'day' | 'week' | 'month'>('day');
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [data, setData] = React.useState<SeriesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = rangeParams(filter, mode);
    setLoading(true);
    Promise.all([
      api.get<ApiEnvelope<Stats>>(`/admin/dashboard/stats?${rangeParams(filter)}`),
      api.get<ApiEnvelope<SeriesResponse>>(`/admin/dashboard/series?${params}`),
    ])
      .then(([a, b]) => { setStats(a.data ?? null); setData(b.data ?? null); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, [filter, mode]);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div><h1 className="text-xl font-bold text-navy">Analytics &amp; Reports</h1><p className="text-secondary">Real transaction data and operational health (times in EAT).</p></div>
        <div className="flex flex-wrap items-end justify-between gap-3 w-full">
          <DateRangeFilter filter={filter} onChange={setFilter} />
          <div>
            <label className="block text-sm font-medium text-navy mb-1" htmlFor="bucket-mode">Group by</label>
            <select id="bucket-mode" value={mode} onChange={(e) => setMode(e.target.value as 'day' | 'week' | 'month')} className="h-10 rounded-md border border-secondary bg-white px-3 text-sm">
              <option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
            </select>
          </div>
        </div>
      </div>
      {error && <p className="text-sm text-failure" role="alert">{error}</p>}
      {loading && <p className="text-sm text-secondary">Loading analytics...</p>}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ['Successful Volume', formatKes(stats.totalSuccessfulVolume)],
            ['Successful Payments', String(stats.successfulTransactions)],
            ['Success Rate', `${stats.successRate}%`],
            ['Failure Rate', `${stats.failureRate}%`],
            ['Avg Successful Amount', formatKes(stats.averageSuccessfulAmount)],
          ].map(([label, value]) => (
            <Card key={label} className="p-4"><p className="text-xs text-secondary">{label}</p><p className="mt-2 text-lg font-bold text-navy">{value}</p></Card>
          ))}
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader title="Payment volume over time" subtitle="Successful KES volume per period." />
            <div className="min-h-[200px]"><LineChart points={data.series} /></div>
          </Card>
          <Card>
            <CardHeader title="Status distribution" subtitle="All attempts in the selected period." />
            <div className="min-h-[200px] flex items-center"><DonutChart slices={data.distribution} /></div>
          </Card>
          <Card className="lg:col-span-3">
            <CardHeader title="Successful versus failed transactions" subtitle="Attempts per period by outcome." />
            <div className="min-h-[200px]"><BarChart points={data.series} /></div>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Payment success-rate trend" subtitle="Successful share per period." />
            <div className="min-h-[180px]"><SuccessRateChart points={data.series} /></div>
          </Card>
          <Card>
            <CardHeader title="Payment amount distribution" subtitle="Transaction count by KES band." />
            <HorizontalBars rows={data.amountBuckets.map((b) => ({ label: b.label, value: b.count }))} ariaLabel="Payment amount distribution" />
          </Card>
          <Card className="lg:col-span-3">
            <CardHeader title="Hourly transaction activity" subtitle="00:00–23:00 EAT across selected period." />
            <HourlyChart hours={data.hourly} />
          </Card>
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <CardHeader title="System monitoring" subtitle="Live database and callback processing status." />
            <div className="flex flex-wrap gap-3 text-sm">
              <Badge variant={data.health.databaseConnected ? 'success' : 'danger'}>
                Database: {data.health.databaseConnected ? 'Connected' : 'Unavailable'}
              </Badge>
              <Badge variant={data.health.callbackIssues === 0 ? 'success' : 'pending'}>
                Callback issues: {data.health.callbackIssues}
              </Badge>
            </div>
            <h3 className="font-semibold text-navy">Recent failed transactions</h3>
            {data.recentFailed.length === 0 ? <p className="text-sm text-secondary">No recent failures.</p> : (
              <ul className="space-y-1 text-sm">
                {data.recentFailed.map((tx) => (
                  <li key={tx.id} className="flex justify-between gap-2 border-b border-secondary/10 py-1">
                    <span className="font-mono">{tx.transactionReference}</span>
                    <span className="text-secondary text-right">{tx.resultDescription || 'Failed'}</span>
                  </li>
                ))}
              </ul>
            )}
            {data.callbackIssues.length > 0 && (
              <>
                <h3 className="font-semibold text-navy">Callback processing issues</h3>
                <ul className="space-y-1 text-sm">
                  {data.callbackIssues.map((row) => (
                    <li key={row.id} className="flex justify-between gap-2"><span className="font-mono">{row.checkoutRequestId}</span><Badge variant="pending">{row.processingStatus}</Badge></li>
                  ))}
                </ul>
              </>
            )}
          </Card>
          <Card className="space-y-3">
            <CardHeader title="Recent payment events" subtitle="Operational log without secrets." />
            {data.events.length === 0 ? <p className="text-sm text-secondary">No payment events recorded.</p> : (
              <ul className="space-y-1 text-sm">
                {data.events.map((event) => (
                  <li key={event.id} className="flex justify-between gap-2 border-b border-secondary/10 py-1">
                    <span className="font-medium text-navy">{event.eventType}</span>
                    <span className="text-xs text-secondary">{new Date(event.createdAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export default AdminAnalytics;
