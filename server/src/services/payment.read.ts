import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';
import { isTerminal } from './payment.config.js';
import { reconcileTransaction } from './payment.reconcile.js';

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

export async function pollTransactionStatus(transactionId: string) {
  const transaction = await getTransaction(transactionId);
  if (isTerminal(transaction.status) || !transaction.checkoutRequestId) return transaction;
  if (transaction.lastQueriedAt && Date.now() - transaction.lastQueriedAt.getTime() < 15_000) return transaction;
  await reconcileTransaction(transaction.id, true);
  return getTransaction(transactionId);
}
