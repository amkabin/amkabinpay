import { createHash } from 'node:crypto';
import type { Prisma, TransactionStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { badRequest } from '../lib/errors.js';
import { recordPaymentEvent } from '../lib/events.js';
import { generateReceiptNumber } from '../lib/reference.js';
import { parseMpesaCallback } from './daraja.service.js';
import { isTerminal, mapResultCode } from './payment.config.js';
import { queryStkStatusThrottled } from './stk.query.js';

const REPROCESSABLE = new Set(['AWAITING_VERIFICATION', 'QUERY_FAILED']);

interface VerifiedOutcome {
  status: TransactionStatus;
  resultCode: number;
  resultDescription: string;
  mpesaReceiptNumber?: string;
  amount?: number;
  transactionDate?: Date;
}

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
  outcome: VerifiedOutcome,
): Promise<{ id: string; status: TransactionStatus } | null> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.transaction.findUnique({ where: { id: transactionId } });
    if (!current || isTerminal(current.status)) return null;
    const isSuccess = outcome.status === 'SUCCESS';
    const updated = await tx.transaction.update({
      where: { id: current.id, status: { in: ['PENDING', 'PROCESSING'] } },
      data: {
        status: outcome.status,
        resultCode: outcome.resultCode,
        resultDescription: outcome.resultDescription,
        mpesaReceiptNumber: isSuccess ? (outcome.mpesaReceiptNumber ?? current.mpesaReceiptNumber) : null,
        confirmedAmount: isSuccess && outcome.amount !== undefined && outcome.amount > 0 ? outcome.amount : null,
        transactionDate: isSuccess ? (outcome.transactionDate ?? current.transactionDate) : null,
        completedAt: new Date(),
      },
    });
    if (isSuccess && updated.mpesaReceiptNumber) await ensureReceipt(tx, updated.id);
    return { id: updated.id, status: updated.status };
  }).catch(() => null);
}

/**
 * Daraja sends unsigned callbacks. Every callback that would finalize a
 * transaction is verified with STK Query before any status transition, so a
 * forged failure callback cannot block a genuine payment.
 */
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

  const query = await queryStkStatusThrottled(transaction.id, parsed.checkoutRequestId);
  if (query.kind !== 'ok') {
    await recordCallback(key, parsed, transaction.id, query.kind === 'failed' ? 'QUERY_FAILED' : 'AWAITING_VERIFICATION');
    return { processed: query.kind === 'throttled', duplicate: false, transactionId: transaction.id, status: 'PROCESSING' };
  }

  const queryCodeRaw = query.response.ResultCode;
  if (query.response.ResponseCode !== '0' || queryCodeRaw === undefined || queryCodeRaw === '') {
    await recordCallback(key, parsed, transaction.id, 'AWAITING_VERIFICATION');
    return { processed: true, duplicate: false, transactionId: transaction.id, status: 'PROCESSING' };
  }
  const verifiedCode = Number(queryCodeRaw);
  if (!Number.isFinite(verifiedCode)) {
    await recordCallback(key, parsed, transaction.id, 'AWAITING_VERIFICATION');
    return { processed: true, duplicate: false, transactionId: transaction.id, status: 'PROCESSING' };
  }

  const finalStatus = mapResultCode(verifiedCode);
  if (finalStatus === 'SUCCESS' && !parsed.mpesaReceiptNumber) {
    // STK Query cannot supply a receipt; wait for the authoritative success callback.
    await recordCallback(key, parsed, transaction.id, 'AWAITING_VERIFICATION');
    return { processed: true, duplicate: false, transactionId: transaction.id, status: 'PROCESSING' };
  }

  const details = query.response.ResultDesc
    ? `Verified by STK Query: ${query.response.ResultDesc}`
    : parsed.resultDescription;

  const applied = await applyVerifiedOutcome(transaction.id, {
    status: finalStatus,
    resultCode: verifiedCode,
    resultDescription: details,
    mpesaReceiptNumber: parsed.mpesaReceiptNumber,
    amount: parsed.amount,
    transactionDate: parsed.transactionDate,
  });
  await recordCallback(key, parsed, transaction.id, applied ? 'PROCESSED' : 'NO_TRANSITION');
  await recordPaymentEvent(transaction.id, applied ? 'PAYMENT_FINALIZED' : 'CALLBACK_NO_TRANSITION', {
    status: applied?.status ?? transaction.status,
    resultCode: verifiedCode,
  });
  return {
    processed: Boolean(applied),
    duplicate: false,
    transactionId: transaction.id,
    status: applied?.status ?? (await prisma.transaction.findUnique({ where: { id: transaction.id } }))?.status ?? 'UNKNOWN',
  };
}
