import { prisma } from '../lib/prisma.js';
import { toNumber } from '../lib/http.js';
import { notFound } from '../lib/errors.js';

export async function listCustomers(page = 1, pageSize = 20, search?: string) {
  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize) || 20));
  const where = search?.trim() ? { phoneNumber: { contains: search.trim() } } : {};
  const [customers, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      skip: (safePage - 1) * safeSize,
      take: safeSize,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        phoneNumber: true,
        createdAt: true,
        transactions: {
          select: { status: true, amount: true, confirmedAmount: true, createdAt: true, completedAt: true },
        },
      },
    }),
    prisma.customer.count({ where }),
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
        totalPaid: successful.reduce((sum, tx) => sum + toNumber(tx.confirmedAmount ?? tx.amount), 0),
        firstPaymentDate: dates[0] ?? null,
        lastPaymentDate: dates[dates.length - 1] ?? null,
      };
    }),
    total,
    page: safePage,
    pageSize: safeSize,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}

export async function getCustomerTransactions(customerId: string, page = 1, pageSize = 20) {
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, phoneNumber: true } });
  if (!customer) throw notFound('Customer not found.');
  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize) || 20));
  const [transactions, total] = await prisma.$transaction([
    prisma.transaction.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * safeSize,
      take: safeSize,
      include: { receipt: true },
    }),
    prisma.transaction.count({ where: { customerId } }),
  ]);
  return { customer, transactions, total, page: safePage, pageSize: safeSize, totalPages: Math.max(1, Math.ceil(total / safeSize)) };
}
