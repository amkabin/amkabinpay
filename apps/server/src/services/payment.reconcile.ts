import { prisma } from '../lib/prisma.js';
import { queryStkStatus } from './daraja.service.js';
import { isTerminal } from './payment.config.js';
import { recordPaymentEvent } from '../lib/events.js';

const MIN_AGE_MS = 60_000;
const QUERY_THROTTLE_MS = 15_000;

/** Safe reconciliation: only non-terminal transactions, throttled, no fabricated receipts. */
export async function reconcileTransaction(transactionId: string, force = false) {
  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction || isTerminal(transaction.status) || !transaction.checkoutRequestId) return null;
  if (!force && transaction.lastQueriedAt && Date.now() - transaction.lastQueriedAt.getTime() < QUERY_THROTTLE_MS) return null;
  await prisma.transaction.update({ where: { id: transaction.id }, data: { lastQueriedAt: new Date() } });

  try {
    const result = await queryStkStatus(transaction.checkoutRequestId);
    const code = Number(result.ResultCode ?? NaN);
    if (Number.isNaN(code) || code === 0) {
      // STK Query cannot confirm SUCCESS without a receipt; leave it pending for the callback.
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: { resultDescription: result.ResultDesc ?? result.ResponseDescription ?? transaction.resultDescription },
      }).catch(() => undefined);
      return null;
    }
    // Only explicit terminal codes from Daraja transition the transaction.
    // Unknown codes mean the transaction is still being processed—leave it pending.
    if (code === 1032 || code === 1037) {
      const status = code === 1032 ? 'CANCELLED' : 'TIMEOUT';
      const updated = await prisma.transaction.update({
        where: { id: transaction.id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status, resultCode: code, resultDescription: result.ResultDesc ?? result.ResponseDescription ?? null, completedAt: new Date() },
      });
      await recordPaymentEvent(updated.id, 'RECONCILE_FINALIZED', { status, resultCode: code });
      return updated;
    }
    return null;
  } catch (error) {
    await recordPaymentEvent(transaction.id, 'RECONCILE_QUERY_FAILED', {
      reason: error instanceof Error ? error.name : 'unknown',
    });
    return null;
  }
}

export async function reconcilePending(limit = 50) {
  const cutoff = new Date(Date.now() - MIN_AGE_MS);
  const pending = await prisma.transaction.findMany({
    where: { status: { in: ['PENDING', 'PROCESSING'] }, createdAt: { lt: cutoff } },
    take: limit,
    orderBy: { createdAt: 'asc' },
  });
  const results = [];
  for (const transaction of pending) {
    const updated = await reconcileTransaction(transaction.id, true);
    if (updated) results.push({ id: updated.id, status: updated.status });
  }
  return { scanned: pending.length, updated: results };
}
