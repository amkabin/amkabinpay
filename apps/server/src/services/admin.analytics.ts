import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';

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

export async function getDashboardStats(range: DateRange = {}) {
  const where = rangeWhere(range);
  const [totalAttempts, revenue, successful, failed, pending, cancelled, uniqueCustomers, recent] = await prisma.$transaction([
    prisma.transaction.count({ where }),
    prisma.transaction.aggregate({ where: { ...where, status: 'SUCCESS' }, _sum: { amount: true } }),
    prisma.transaction.count({ where: { ...where, status: 'SUCCESS' } }),
    prisma.transaction.count({ where: { ...where, status: { in: ['FAILED', 'TIMEOUT'] } } }),
    prisma.transaction.count({ where: { ...where, status: { in: ['PENDING', 'PROCESSING'] } } }),
    prisma.transaction.count({ where: { ...where, status: 'CANCELLED' } }),
    prisma.customer.count({ where: { transactions: { some: where } } }),
    prisma.transaction.findMany({ where, orderBy: { createdAt: 'desc' }, take: 10, include: { customer: true, receipt: true } }),
  ]);
  return {
    totalAttempts,
    totalTransactions: totalAttempts,
    totalRevenue: toNumber(revenue._sum.amount) || 0,
    totalAmount: toNumber(revenue._sum.amount) || 0,
    successfulTransactions: successful,
    successCount: successful,
    pendingTransactions: pending,
    pendingCount: pending,
    failedTransactions: failed,
    failedCount: failed,
    cancelledTransactions: cancelled,
    uniqueCustomers,
    successRate: totalAttempts ? Math.round((successful / totalAttempts) * 1000) / 10 : 0,
    recentTransactions: recent,
  };
}
