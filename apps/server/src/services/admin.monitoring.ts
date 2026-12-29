import { prisma } from '../lib/prisma.js';

/** Operational visibility: real failed transactions, payment events, callback issues and DB health. */
export async function getSystemMonitoring() {
  const [recentFailed, events, unprocessedCallbacks, dbOk] = await Promise.all([
    prisma.transaction.findMany({
      where: { status: { in: ['FAILED', 'TIMEOUT'] } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, transactionReference: true, amount: true, resultCode: true, resultDescription: true, createdAt: true },
    }),
    prisma.paymentEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.paymentCallback.count({ where: { processingStatus: { in: ['UNMATCHED', 'QUERY_FAILED'] } } }),
    prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
  ]);
  const callbackIssues = await prisma.paymentCallback.findMany({
    where: { processingStatus: { in: ['UNMATCHED', 'QUERY_FAILED'] } },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { id: true, checkoutRequestId: true, processingStatus: true, createdAt: true },
  });
  return {
    health: {
      databaseConnected: dbOk,
      callbackIssues: unprocessedCallbacks,
      recentFailures: recentFailed.length,
    },
    recentFailed,
    callbackIssues,
    events,
  };
}
