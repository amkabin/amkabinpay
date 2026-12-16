import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';
import { rangeWhere, type DateRange } from './admin.analytics.js';

interface Bucket {
  amount: number;
  count: number;
  successful: number;
  failed: number;
  pending: number;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function bucketLabel(date: Date, mode: 'day' | 'week' | 'month'): string {
  const value = date.toISOString().slice(0, 10);
  if (mode === 'day') return value;
  if (mode === 'week') {
    const d = startOfDay(date);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  }
  return value.slice(0, 7);
}

export async function getRevenueSeries(range: DateRange = {}, mode: 'day' | 'week' | 'month' = 'day') {
  const where = rangeWhere(range);
  const rows = await prisma.transaction.findMany({ where, select: { createdAt: true, amount: true, status: true } });
  const buckets = new Map<string, Bucket>();
  for (const row of rows) {
    const key = bucketLabel(row.createdAt, mode);
    const bucket = buckets.get(key) ?? { amount: 0, count: 0, successful: 0, failed: 0, pending: 0 };
    bucket.count += 1;
    if (row.status === 'SUCCESS') bucket.amount += toNumber(row.amount);
    if (row.status === 'SUCCESS') bucket.successful += 1;
    else if (['FAILED', 'TIMEOUT'].includes(row.status)) bucket.failed += 1;
    else bucket.pending += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, bucket]) => ({ label, ...bucket, amount: Math.round(bucket.amount * 100) / 100 }));
}

export async function getStatusDistribution(range: DateRange = {}) {
  const where = rangeWhere(range);
  const grouped = await prisma.transaction.groupBy({ by: ['status'], where, _count: { _all: true } });
  return grouped.map((row) => ({ status: row.status, count: row._count._all }));
}
