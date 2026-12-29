import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';
import { startOfEatDay, startOfEatMonth, startOfEatWeek } from '../lib/dates.js';

export interface DateRange {
  from?: Date;
  to?: Date;
}

export function rangeWhere(range: DateRange) {
  if (!range.from && !range.to) return {};
  return {
    createdAt: {
      ...(range.from ? { gte: range.from } : {}),
      ...(range.to ? { lte: range.to } : {}),
    },
  };
}

function amountOf(tx: { amount: unknown; confirmedAmount: unknown }): number {
  return toNumber(tx.confirmedAmount) > 0 ? toNumber(tx.confirmedAmount) : toNumber(tx.amount);
}

async function successfulVolumeSince(since: Date): Promise<number> {
  const rows = await prisma.transaction.findMany({
    where: { status: 'SUCCESS', createdAt: { gte: since } },
    select: { amount: true, confirmedAmount: true },
  });
  return Math.round(rows.reduce((sum, tx) => sum + amountOf(tx), 0) * 100) / 100;
}

/**
 * KPI definitions (consistent across dashboard and reports):
 * - Volume = sum of confirmedAmount (or amount) for SUCCESS only.
 * - Failed = FAILED only; Cancelled = CANCELLED; Timeout = TIMEOUT; Pending = PENDING + PROCESSING.
 * - Success/failure rate = count / totalAttempts in the selected range.
 */
export async function getDashboardStats(range: DateRange = {}) {
  const where = rangeWhere(range);
  const now = new Date();
  const [totalAttempts, successful, failed, pending, cancelled, timeout, amounts, uniqueCustomers, recent] =
    await prisma.$transaction([
      prisma.transaction.count({ where }),
      prisma.transaction.count({ where: { ...where, status: 'SUCCESS' } }),
      prisma.transaction.count({ where: { ...where, status: 'FAILED' } }),
      prisma.transaction.count({ where: { ...where, status: { in: ['PENDING', 'PROCESSING'] } } }),
      prisma.transaction.count({ where: { ...where, status: 'CANCELLED' } }),
      prisma.transaction.count({ where: { ...where, status: 'TIMEOUT' } }),
      prisma.transaction.findMany({ where: { ...where, status: 'SUCCESS' }, select: { amount: true, confirmedAmount: true } }),
      prisma.customer.count({ where: { transactions: { some: where } } }),
      prisma.transaction.findMany({ where, orderBy: { createdAt: 'desc' }, take: 10, include: { customer: true, receipt: true } }),
    ]);
  const [todaySuccessfulVolume, weekSuccessfulVolume, monthSuccessfulVolume] = await Promise.all([
    successfulVolumeSince(startOfEatDay(now)),
    successfulVolumeSince(startOfEatWeek(now)),
    successfulVolumeSince(startOfEatMonth(now)),
  ]);

  const totalSuccessfulVolume = Math.round(amounts.reduce((sum, tx) => sum + amountOf(tx), 0) * 100) / 100;
  const rate = (count: number) => (totalAttempts ? Math.round((count / totalAttempts) * 1000) / 10 : 0);

  return {
    totalAttempts,
    totalTransactions: totalAttempts,
    totalSuccessfulVolume,
    totalRevenue: totalSuccessfulVolume,
    totalAmount: totalSuccessfulVolume,
    todaySuccessfulVolume,
    weekSuccessfulVolume,
    monthSuccessfulVolume,
    successfulTransactions: successful,
    successCount: successful,
    failedTransactions: failed,
    failedCount: failed,
    cancelledTransactions: cancelled,
    timeoutTransactions: timeout,
    pendingTransactions: pending,
    pendingCount: pending,
    uniqueCustomers,
    successRate: rate(successful),
    failureRate: rate(failed + timeout),
    averageSuccessfulAmount: successful ? Math.round((totalSuccessfulVolume / successful) * 100) / 100 : 0,
    recentTransactions: recent,
  };
}
