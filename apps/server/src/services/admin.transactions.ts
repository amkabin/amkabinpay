import { prisma } from '../lib/prisma.js';
import type { z } from 'zod';
import type { adminTransactionsQuerySchema } from '../lib/validation.js';
import { rangeWhere, type DateRange } from './admin.analytics.js';
import { parseEatDate } from '../lib/dates.js';

export type TransactionQuery = z.infer<typeof adminTransactionsQuerySchema>;

export async function listTransactions(query: TransactionQuery) {
  const range: DateRange = {
    from: query.from ? parseEatDate(query.from) : undefined,
    to: query.to ? parseEatDate(query.to, true) : undefined,
  };
  const search = query.search?.trim();
  const where = {
    ...rangeWhere(range),
    ...(query.status ? { status: query.status } : {}),
    ...(search
      ? {
          OR: [
            { transactionReference: { contains: search, mode: 'insensitive' as const } },
            { accountReference: { contains: search, mode: 'insensitive' as const } },
            { mpesaReceiptNumber: { contains: search, mode: 'insensitive' as const } },
            { phoneNumber: { contains: search } },
          ],
        }
      : {}),
  };
  const skip = (query.page - 1) * query.pageSize;
  const [transactions, total] = await prisma.$transaction([
    prisma.transaction.findMany({
      where,
      orderBy: { [query.sort]: query.order },
      skip,
      take: query.pageSize,
      include: { customer: true, receipt: true },
    }),
    prisma.transaction.count({ where }),
  ]);
  return {
    transactions,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
