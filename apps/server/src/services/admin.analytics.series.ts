import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';
import { eatDateKey, eatHour, eatMonthKey } from '../lib/dates.js';
import { rangeWhere, type DateRange } from './admin.analytics.js';

interface Bucket {
  amount: number;
  count: number;
  successful: number;
  failed: number;
  pending: number;
}

const AMOUNT_BANDS = [
  { label: 'Under 1,000', min: 0, max: 999 },
  { label: '1,000 - 4,999', min: 1000, max: 4999 },
  { label: '5,000 - 9,999', min: 5000, max: 9999 },
  { label: '10,000 - 49,999', min: 10000, max: 49999 },
  { label: '50,000+', min: 50000, max: Infinity },
];

function bucketLabel(date: Date, mode: 'day' | 'week' | 'month'): string {
  if (mode === 'month') return eatMonthKey(date);
  const shifted = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  if (mode === 'week') {
    const monday = shifted.getUTCDay() === 0 ? 6 : shifted.getUTCDay() - 1;
    shifted.setUTCDate(shifted.getUTCDate() - monday);
    return shifted.toISOString().slice(0, 10);
  }
  return eatDateKey(date);
}

function paidAmount(row: { amount: unknown; confirmedAmount: unknown }): number {
  const confirmed = toNumber(row.confirmedAmount);
  return confirmed > 0 ? confirmed : toNumber(row.amount);
}

export async function getRevenueSeries(range: DateRange = {}, mode: 'day' | 'week' | 'month' = 'day') {
  const where = rangeWhere(range);
  const rows = await prisma.transaction.findMany({
    where,
    select: { createdAt: true, amount: true, confirmedAmount: true, status: true },
  });
  const buckets = new Map<string, Bucket>();
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0, successful: 0, failed: 0 }));
  const amountBuckets = AMOUNT_BANDS.map((band) => ({ label: band.label, count: 0 }));

  for (const row of rows) {
    const key = bucketLabel(row.createdAt, mode);
    const bucket = buckets.get(key) ?? { amount: 0, count: 0, successful: 0, failed: 0, pending: 0 };
    bucket.count += 1;
    const hour = hourly[eatHour(row.createdAt)];
    hour.count += 1;
    const amt = toNumber(row.amount);
    const band = amountBuckets.find((b, i) => amt >= AMOUNT_BANDS[i].min && amt <= AMOUNT_BANDS[i].max);
    if (band) band.count += 1;
    if (row.status === 'SUCCESS') {
      bucket.successful += 1;
      bucket.amount += paidAmount(row);
      hour.successful += 1;
    } else if (['FAILED', 'TIMEOUT'].includes(row.status)) {
      bucket.failed += 1;
      hour.failed += 1;
    } else {
      bucket.pending += 1;
    }
    buckets.set(key, bucket);
  }
  const series = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, bucket]) => ({
      label, ...bucket,
      amount: Math.round(bucket.amount * 100) / 100,
      successRate: bucket.count ? Math.round((bucket.successful / bucket.count) * 1000) / 10 : 0,
    }));
  return { series, hourly, amountBuckets };
}

export async function getStatusDistribution(range: DateRange = {}) {
  const where = rangeWhere(range);
  const grouped = await prisma.transaction.groupBy({ by: ['status'], where, _count: { _all: true } });
  return grouped.map((row) => ({ status: row.status, count: row._count._all }));
}
