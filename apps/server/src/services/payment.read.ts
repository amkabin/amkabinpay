import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';

const include = { customer: true, receipt: true } as const;

export async function getTransaction(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId }, include });
  if (!transaction) throw notFound('Transaction not found.');
  return transaction;
}

export async function getTransactionByReference(reference: string) {
  const transaction = await prisma.transaction.findUnique({ where: { transactionReference: reference }, include });
  if (!transaction) throw notFound('Transaction not found.');
  return transaction;
}

/**
 * Return the local transaction status without calling STK Query.
 *
 * The callback is the source of truth for payment confirmation. Calling
 * STK Query on every poll can prematurely mark a transaction FAILED before
 * the customer has time to enter their M-Pesa PIN. STK Query is only used
 * for admin-initiated reconciliation after a sufficient delay.
 */
export async function pollTransactionStatus(transactionId: string) {
  return getTransaction(transactionId);
}
