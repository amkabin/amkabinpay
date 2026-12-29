import { prisma } from '../lib/prisma.js';
import { queryStkStatus, type StkQueryResponse } from './daraja.service.js';

export const QUERY_THROTTLE_MS = 15_000;

export type ThrottledQueryResult =
  | { kind: 'throttled' }
  | { kind: 'failed' }
  | { kind: 'ok'; response: StkQueryResponse };

// Short-lived cache of verified Daraja responses per transaction. Prevents
// repeated Daraja calls while allowing a subsequent callback for the same
// CheckoutRequestID to be evaluated against the already-verified result.
const queryCache = new Map<string, { expiresAt: number; response: StkQueryResponse }>();

function setCached(transactionId: string, response: StkQueryResponse, now: number) {
  if (queryCache.size > 500) {
    for (const [key, entry] of queryCache) {
      if (entry.expiresAt <= now) queryCache.delete(key);
    }
  }
  queryCache.set(transactionId, { expiresAt: now + QUERY_THROTTLE_MS, response });
}

/**
 * Shared STK Query gate for callbacks and reconciliation. Successful Daraja
 * responses update lastQueriedAt; failed network/HTTP calls do not, so a
 * transient outage can be retried without hammering Daraja.
 */
export async function queryStkStatusThrottled(transactionId: string, checkoutRequestId: string): Promise<ThrottledQueryResult> {
  const now = Date.now();
  const cached = queryCache.get(transactionId);
  if (cached && cached.expiresAt > now) return { kind: 'ok', response: cached.response };

  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    select: { lastQueriedAt: true },
  });
  if (!transaction) return { kind: 'failed' };
  if (transaction.lastQueriedAt && now - transaction.lastQueriedAt.getTime() < QUERY_THROTTLE_MS) {
    return { kind: 'throttled' };
  }
  try {
    const response = await queryStkStatus(checkoutRequestId);
    setCached(transactionId, response, now);
    await prisma.transaction.update({
      where: { id: transactionId },
      data: { lastQueriedAt: new Date() },
    }).catch(() => undefined);
    return { kind: 'ok', response };
  } catch {
    return { kind: 'failed' };
  }
}
