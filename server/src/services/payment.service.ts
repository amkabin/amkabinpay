import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound, badGateway } from '../lib/errors.js';
import { parseAmount } from '../lib/money.js';
import type { Prisma, TransactionStatus } from '@prisma/client';
import { normalizeKenyanPhone } from '../lib/phone.js';
import { generateReceiptNumber, generateTransactionReference } from '../lib/reference.js';
import { initiateStkPush, queryStkStatus, parseMpesaCallback } from './daraja.service.js';

export interface StartPaymentInput {
  phoneNumber: string;
  amount: number;
  description: string;
  accountReference: string;
}

export async function startPayment(input: StartPaymentInput) {
  const phone = normalizeKenyanPhone(input.phoneNumber);
  if (!phone) throw badRequest('Invalid Kenyan phone number. Use 07XXXXXXXX or 01XXXXXXXX.');
  const amount = parseAmount(input.amount);
  if (amount === null) throw badRequest('Amount must be a whole number between 1 and 250,000 KES.');
  if (!input.description?.trim() || input.description.length > 200) throw badRequest('Description is required and must be 200 characters or fewer.');
  if (!input.accountReference?.trim() || input.accountReference.length > 12) throw badRequest('Account reference is required and must be 12 characters or fewer.');
  if (!env.DARAJA_CALLBACK_URL) throw badGateway('Payment callback URL is not configured.');

  const customer = await prisma.customer.upsert({
    where: { phoneNumber: phone },
    update: {},
    create: { phoneNumber: phone, fullName: 'M-Pesa Customer' },
  });

  const transaction = await prisma.transaction.create({
    data: {
      transactionReference: generateTransactionReference(),
      customerId: customer.id,
      phoneNumber: phone,
      amount,
      description: input.description.trim(),
      accountReference: input.accountReference.trim(),
      status: 'PENDING',
    },
  });

  try {
    const stkResponse = await initiateStkPush({
      phoneNumber: phone,
      amount,
      description: input.description.trim(),
      accountReference: input.accountReference.trim(),
      transactionReference: transaction.transactionReference,
      callbackUrl: env.DARAJA_CALLBACK_URL,
    });

    const updated = await prisma.transaction.update({
      where: { id: transaction.id },
      data: { merchantRequestId: stkResponse.MerchantRequestID, checkoutRequestId: stkResponse.CheckoutRequestID },
      include: { customer: true, receipt: true },
    });

    return {
      transactionId: updated.id,
      transactionReference: updated.transactionReference,
      merchantRequestId: updated.merchantRequestId,
      checkoutRequestId: updated.checkoutRequestId,
      responseCode: stkResponse.ResponseCode,
      responseDescription: stkResponse.ResponseDescription,
      customerMessage: stkResponse.CustomerMessage,
      status: updated.status,
    };
  } catch (error) {
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: 'FAILED', resultDescription: 'STK Push initiation failed.' },
    }).catch(() => undefined);
    throw error;
  }
}

export async function getTransaction(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({ where: { id: transactionId }, include: { customer: true, receipt: true } });
  if (!transaction) throw notFound('Transaction not found.');
  return transaction;
}

export async function getTransactionByReference(transactionReference: string) {
  const transaction = await prisma.transaction.findUnique({ where: { transactionReference }, include: { customer: true, receipt: true } });
  if (!transaction) throw notFound('Transaction not found.');
  return transaction;
}

function mapResultCode(resultCode: number): TransactionStatus {
  if (resultCode === 0) return 'SUCCESS';
  if (resultCode === 1032) return 'CANCELLED';
  if (resultCode === 1037) return 'TIMEOUT';
  return 'FAILED';
}

async function ensureReceipt(tx: Prisma.TransactionClient, transactionId: string) {
  await tx.receipt.upsert({
    where: { transactionId },
    update: {},
    create: { transactionId, receiptNumber: generateReceiptNumber(), receiptStatus: 'ISSUED' },
  });
}

async function applyCallbackToTransaction(tx: Prisma.TransactionClient, checkoutRequestId: string, parsed: ReturnType<typeof parseMpesaCallback>) {
  const existing = await tx.transaction.findFirst({ where: { checkoutRequestId } });
  if (!existing) return null;
  if (['SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT'].includes(existing.status)) return existing;

  const mapped = mapResultCode(parsed.resultCode);
  const mpesaReceiptNumber = parsed.mpesaReceiptNumber ?? existing.mpesaReceiptNumber ?? undefined;
  const finalStatus: TransactionStatus = mapped === 'SUCCESS' ? (mpesaReceiptNumber ? 'SUCCESS' : 'PROCESSING') : mapped;

  const updated = await tx.transaction.update({
    where: { id: existing.id },
    data: {
      status: finalStatus,
      resultCode: parsed.resultCode,
      resultDescription: parsed.resultDescription,
      mpesaReceiptNumber: mpesaReceiptNumber ?? null,
      transactionDate: parsed.transactionDate ?? existing.transactionDate,
      phoneNumber: existing.phoneNumber || parsed.phoneNumber || existing.phoneNumber,
    },
  });

  if (finalStatus === 'SUCCESS' && mpesaReceiptNumber) {
    await ensureReceipt(tx, updated.id);
  }
  return tx.transaction.findUnique({ where: { id: updated.id }, include: { customer: true, receipt: true } });
}

export async function pollTransactionStatus(transactionId: string) {
  const transaction = await getTransaction(transactionId);
  if (['SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT'].includes(transaction.status)) return transaction;
  if (!transaction.checkoutRequestId) return transaction;

  if (transaction.lastQueriedAt && Date.now() - transaction.lastQueriedAt.getTime() < 15_000) return transaction;
  await prisma.transaction.update({ where: { id: transaction.id }, data: { lastQueriedAt: new Date() } });

  try {
    const stkResult = await queryStkStatus(transaction.checkoutRequestId);
    const resultCode = Number(stkResult.ResultCode ?? NaN);
    // Only apply definitive non-success outcomes from query. Success requires callback receipt number.
    if (!Number.isNaN(resultCode) && resultCode !== 0) {
      const mapped = mapResultCode(resultCode);
      if (mapped !== 'SUCCESS') {
        const updated = await prisma.$transaction(async (tx) => {
          const existing = await tx.transaction.findUnique({ where: { id: transaction.id } });
          if (!existing || ['SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT'].includes(existing.status)) return existing;
          return tx.transaction.update({
            where: { id: existing.id },
            data: { status: mapped, resultCode, resultDescription: stkResult.ResultDesc ?? stkResult.ResponseDescription ?? null },
            include: { customer: true, receipt: true },
          });
        });
        return updated ?? getTransaction(transaction.id);
      }
    }
    await prisma.transaction.update({ where: { id: transaction.id }, data: { resultDescription: stkResult.ResultDesc ?? stkResult.ResponseDescription ?? transaction.resultDescription } }).catch(() => undefined);
  } catch {
    // keep pending
  }
  return getTransaction(transactionId);
}

export async function processCallback(payload: unknown) {
  const parsed = parseMpesaCallback(payload);
  if (!parsed.checkoutRequestId) throw badRequest('Missing CheckoutRequestID in callback.');

  const existingCallback = await prisma.paymentCallback.findFirst({ where: { checkoutRequestId: parsed.checkoutRequestId } });
  if (existingCallback) {
    const tx = await prisma.transaction.findFirst({ where: { checkoutRequestId: parsed.checkoutRequestId }, include: { receipt: true } });
    return { processed: false, duplicate: true, transactionId: tx?.id ?? existingCallback.transactionId ?? null, status: tx?.status ?? 'UNKNOWN' };
  }

  const result = await prisma.$transaction(async (tx) => {
    let transaction = await tx.transaction.findFirst({ where: { checkoutRequestId: parsed.checkoutRequestId } });
    const callbackPayload = payload as Prisma.InputJsonValue;

    if (!transaction) {
      const phone = parsed.phoneNumber ? normalizeKenyanPhone(parsed.phoneNumber) ?? parsed.phoneNumber : 'UNKNOWN';
      const customer = await tx.customer.upsert({
        where: { phoneNumber: phone },
        update: {},
        create: { phoneNumber: phone, fullName: 'M-Pesa Customer' },
      });
      const mapped = mapResultCode(parsed.resultCode);
      const canSucceed = mapped === 'SUCCESS' && Boolean(parsed.mpesaReceiptNumber);
      transaction = await tx.transaction.create({
        data: {
          transactionReference: generateTransactionReference('CB'),
          customerId: customer.id,
          phoneNumber: phone,
          amount: parsed.amount ?? 0,
          description: 'M-Pesa Callback',
          accountReference: 'CALLBACK',
          status: canSucceed ? 'SUCCESS' : mapped === 'SUCCESS' ? 'PROCESSING' : mapped,
          resultCode: parsed.resultCode,
          resultDescription: parsed.resultDescription,
          mpesaReceiptNumber: parsed.mpesaReceiptNumber,
          transactionDate: parsed.transactionDate,
          checkoutRequestId: parsed.checkoutRequestId,
          merchantRequestId: parsed.merchantRequestId,
        },
      });
      if (canSucceed && parsed.mpesaReceiptNumber) await ensureReceipt(tx, transaction.id);
    } else {
      await applyCallbackToTransaction(tx, parsed.checkoutRequestId, parsed);
      transaction = await tx.transaction.findUnique({ where: { id: transaction.id } });
    }

    await tx.paymentCallback.create({
      data: {
        checkoutRequestId: parsed.checkoutRequestId,
        transactionId: transaction?.id ?? null,
        callbackPayload,
        processedAt: new Date(),
        processingStatus: 'PROCESSED',
      },
    });

    const finalTx = transaction ? await tx.transaction.findUnique({ where: { id: transaction.id } }) : null;
    return { transactionId: finalTx?.id ?? null, status: finalTx?.status ?? 'UNKNOWN' };
  });

  return { processed: true, duplicate: false, transactionId: result.transactionId, status: result.status };
}
