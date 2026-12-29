import { createHash } from 'node:crypto';
import type { Prisma, TransactionStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { badRequest } from '../lib/errors.js';
import { recordPaymentEvent } from '../lib/events.js';
import { generateReceiptNumber } from '../lib/reference.js';
import { parseMpesaCallback, queryStkStatus } from './daraja.service.js';
import { isTerminal, mapResultCode } from './payment.config.js';

const REPROCESSABLE = new Set(['AWAITING_VERIFICATION', 'QUERY_FAILED']);

function dedupeKey(checkoutRequestId: string): string {
  return createHash('sha256').update(checkoutRequestId).digest('hex');
}

async function ensureReceipt(tx: Prisma.TransactionClient, transactionId: string) {
  await tx.receipt.upsert({
    where: { transactionId },
    update: {},
    create: { transactionId, receiptNumber: generateReceiptNumber(), receiptStatus: 'ISSUED' },
  });
}

async function recordCallback(
  key: string,
  parsed: ReturnType<typeof parseMpesaCallback>,
  transactionId: string | null,
  status: string,
) {
  try {
    await prisma.paymentCallback.upsert({
      where: { dedupeKey: key },
      update: { transactionId, callbackPayload: parsed.raw as Prisma.InputJsonValue, processedAt: new Date(), processingStatus: status },
      create: {
        dedupeKey: key,
        transactionId,
        checkoutRequestId: parsed.checkoutRequestId,
        callbackPayload: parsed.raw as Prisma.InputJsonValue,
        processedAt: new Date(),
        processingStatus: status,
      },
    });
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'P2002') throw error;
  }
}

/**
 * Applies a verified Daraja outcome inside a DB transaction with a conditional
 * update. Terminal transactions are never modified and receipts are created
 * only for SUCCESS with a real M-Pesa receipt number.
 */
async function applyVerifiedOutcome(
  transactionId: string,
  status: TransactionStatus,
  parsed: ReturnType<typeof parseMpesaCallback>,
  details: string,
): Promise<{ id: string; status: TransactionStatus } | null> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.transaction.findUnique({ where: { id: transactionId } });
    if (!current || isTerminal(current.status)) return null;
    const confirmedAmount = parsed.amount !== undefined && parsed.amount > 0 ? parsed.amount : null;
    const updated = await tx.transaction.update({
      where: { id: current.id, status: { in: ['PENDING', 'PROCESSING'] } },
      data: {
        status,
        resultCode: parsed.resultCode,
        resultDescription: details || parsed.resultDescription,
        mpesaReceiptNumber: parsed.mpesaReceiptNumber ?? current.mpesaReceiptNumber,
        confirmedAmount,
        transactionDate: parsed.transactionDate ?? current.transactionDate,
        completedAt: new Date(),
      },
    });
    if (status === 'SUCCESS' && updated.mpesaReceiptNumber) await ensureReceipt(tx, updated.id);
    return { id: updated.id, status: updated.status };
  }).catch(() => null);
}

export async function processCallback(payload: unknown) {
  const parsed = parseMpesaCallback(payload);
  if (!parsed.checkoutRequestId) throw badRequest('Missing CheckoutRequestID in callback.');
  const key = dedupeKey(parsed.checkoutRequestId);

  const duplicate = await prisma.paymentCallback.findUnique({ where: { dedupeKey: key } });
  if (duplicate && !REPROCESSABLE.has(duplicate.processingStatus)) {
    const tx = await prisma.transaction.findFirst({ where: { checkoutRequestId: parsed.checkoutRequestId } });
    return { processed: false, duplicate: true, transactionId: tx?.id ?? duplicate.transactionId, status: tx?.status ?? 'UNKNOWN' };
  }

  const transaction = await prisma.transaction.findFirst({ where: { checkoutRequestId: parsed.checkoutRequestId } });
  if (!transaction) {
    await recordCallback(key, parsed, null, 'UNMATCHED');
    return { processed: false, duplicate: false, transactionId: null, status: 'UNMATCHED' };
  }
  if (isTerminal(transaction.status)) {
    await recordCallback(key, parsed, transaction.id, 'ALREADY_FINAL');
    return { processed: false, duplicate: false, transactionId: transaction.id, status: transaction.status };
  }

  let finalStatus: TransactionStatus = mapResultCode(parsed.resultCode);
  let details = parsed.resultDescription;

  // Success callbacks are verified with STK Query: a callback alone is not
  // treated as proof of payment. Daraja does not provide callback signatures.
  if (parsed.resultCode === 0) {
    if (!parsed.mpesaReceiptNumber) {
      await recordCallback(key, parsed, transaction.id, 'AWAITING_VERIFICATION');
      return { processed: true, duplicate: false, transactionId: transaction.id, status: 'PROCESSING' };
    }
    try {
      const query = await queryStkStatus(parsed.checkoutRequestId);
      const queryCode = Number(query.ResultCode ?? -1);
      if (queryCode !== 0) {
        finalStatus = mapResultCode(queryCode);
        details = `Callback verified by STK Query: ${query.ResultDesc ?? 'verification failed'}`;
      } else {
        details = 'Payment verified by callback and STK Query.';
      }
    } catch {
      await recordCallback(key, parsed, transaction.id, 'QUERY_FAILED');
      return { processed: false, duplicate: false, transactionId: transaction.id, status: 'PROCESSING' };
    }
  }

  const applied = await applyVerifiedOutcome(transaction.id, finalStatus, parsed, details);
  await recordCallback(key, parsed, transaction.id, applied ? 'PROCESSED' : 'NO_TRANSITION');
  await recordPaymentEvent(transaction.id, applied ? 'PAYMENT_FINALIZED' : 'CALLBACK_NO_TRANSITION', {
    status: applied?.status ?? transaction.status,
    resultCode: parsed.resultCode,
  });
  return {
    processed: Boolean(applied),
    duplicate: false,
    transactionId: transaction.id,
    status: applied?.status ?? (await prisma.transaction.findUnique({ where: { id: transaction.id } }))?.status ?? 'UNKNOWN',
  };
}
