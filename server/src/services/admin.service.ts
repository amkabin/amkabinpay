import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';

export async function getDashboardStats() {
  const [totalTransactions, totalAmount, successCount, failedCount, pendingCount, recentTransactions] =
    await prisma.$transaction([
      prisma.transaction.count(),
      prisma.transaction.aggregate({
        where: { status: 'SUCCESS' },
        _sum: { amount: true },
      }),
      prisma.transaction.count({ where: { status: 'SUCCESS' } }),
      prisma.transaction.count({ where: { status: 'FAILED' } }),
      prisma.transaction.count({ where: { status: 'PENDING' } }),
      prisma.transaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { customer: true, receipt: true },
      }),
    ]);

  return {
    totalTransactions,
    totalAmount: toNumber(totalAmount._sum.amount) || 0,
    successCount,
    failedCount,
    pendingCount,
    recentTransactions,
  };
}

export async function listTransactions(cursor?: string, take = 20) {
  return prisma.transaction.findMany({
    orderBy: { createdAt: 'desc' },
    take,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { customer: true, receipt: true },
  });
}

export async function listCustomers(cursor?: string, take = 20) {
  return prisma.customer.findMany({
    orderBy: { createdAt: 'desc' },
    take,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      _count: { select: { transactions: true } },
    },
  });
}

export async function getSettings() {
  const settings = await prisma.setting.findMany();
  const map: Record<string, string> = {};
  for (const s of settings) map[s.key] = s.value;
  return map;
}

export async function updateSetting(key: string, value: string) {
  return prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}
