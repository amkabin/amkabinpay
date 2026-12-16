import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';

export async function listCustomers(page = 1, pageSize = 20) {
  const [customers, total] = await prisma.$transaction([
    prisma.customer.findMany({
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        phoneNumber: true,
        createdAt: true,
        transactions: {
          select: { status: true, amount: true, createdAt: true, completedAt: true },
        },
      },
    }),
    prisma.customer.count(),
  ]);
  return {
    customers: customers.map((customer) => {
      const successful = customer.transactions.filter((tx) => tx.status === 'SUCCESS');
      const dates = successful.map((tx) => tx.completedAt ?? tx.createdAt).sort((a, b) => a.getTime() - b.getTime());
      return {
        id: customer.id,
        phoneNumber: customer.phoneNumber,
        createdAt: customer.createdAt,
        successfulPayments: successful.length,
        totalPaid: successful.reduce((sum, tx) => sum + toNumber(tx.amount), 0),
        firstPaymentDate: dates[0] ?? null,
        lastPaymentDate: dates[dates.length - 1] ?? null,
      };
    }),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
