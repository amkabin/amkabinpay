import { prisma } from '../lib/prisma.js';
import { isTerminal, mapResultCode } from './payment.config.js';
import { recordPaymentEvent } from '../lib/events.js';
import { queryStkStatusThrottled } from './stk.query.js';

const MIN_AGE_MS = 60_000;

/** Safe reconciliation: only non-terminal transactions, throttled, no fabricated receipts. */
export async function reconcileTransaction(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId } });
  if (!transaction || isTerminal(transaction.status) || !transaction.checkoutRequestId) return null;

  const query = await queryStkStatusThrottled(transaction.id, transaction.checkoutRequestId);
  if (query.kind === 'throttled') return null;
  if (query.kind === 'failed') {
    await recordPaymentEvent(transaction.id, 'RECONCILE_QUERY_FAILED', { reason: 'DarajaUnavailable' });
    return null;
  }

  const code = Number(query.response.ResultCode ?? NaN);
  if (!Number.isFinite(code) || code === 0 || query.response.ResponseCode !== '0') {
    // STK Query cannot confirm SUCCESS without a receipt; leave it pending for the callback.
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { resultDescription: query.response.ResultDesc ?? query.response.ResponseDescription ?? transaction.resultDescription },
    }).catch(() => undefined);
    return null;
  }
  // Only explicit terminal failure codes from Daraja transition the transaction.
  // Unknown codes mean the transaction is still being processed—leave it pending.
  if (code !== 1032 && code !== 1037) return null;
  const status = mapResultCode(code);
  const updated = await prisma.transaction.update({
    where: { id: transaction.id, status: { in: ['PENDING', 'PROCESSING'] } },
    data: { status, resultCode: code, resultDescription: query.response.ResultDesc ?? query.response.ResponseDescription ?? null, completedAt: new Date() },
  });
  await recordPaymentEvent(updated.id, 'RECONCILE_FINALIZED', { status, resultCode: code });
  return updated;
}

export async function reconcilePending(limit = 50) {
  const cutoff = new Date(Date.now() - MIN_AGE_MS);
  const pending = await prisma.transaction.findMany({
    where: { status: { in: ['PENDING', 'PROCESSING'] }, createdAt: { lt: cutoff } },
    take: Math.max(1, Math.min(100, Math.floor(limit) || 50)),
    orderBy: { createdAt: 'asc' },
  });
  const results = [];
  for (const transaction of pending) {
    const updated = await reconcileTransaction(transaction.id);
    if (updated) results.push({ id: updated.id, status: updated.status });
  }
  return { scanned: pending.length, updated: results };
}
