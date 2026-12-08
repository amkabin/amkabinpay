import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../lib/errors.js';
import { parseAmount } from '../lib/money.js';
import type { Prisma } from '@prisma/client';
import { normalizeKenyanPhone } from '../lib/phone.js';
import { generateTransactionReference } from '../lib/reference.js';
import {
  initiateStkPush,
  queryStkStatus,
  parseMpesaCallback,
  isCallbackSuccess,
} from './daraja.service.js';
import { TransactionStatus } from '@prisma/client';

export interface StartPaymentInput {
  phoneNumber: string;
  amount: number;
  description: string;
  accountReference: string;
}

export interface StartPaymentResult {
  transactionId: string;
  transactionReference: string;
  merchantRequestId: string;
  checkoutRequestId: string;
  responseCode: string;
  responseDescription: string;
  customerMessage: string;
}

export async function startPayment(input: StartPaymentInput): Promise<StartPaymentResult> {
  const phone = normalizeKenyanPhone(input.phoneNumber);
  if (!phone) throw badRequest('Invalid Kenyan phone number.');

  const amount = parseAmount(input.amount);
  if (amount === null) throw badRequest('Amount must be between 1 and 250,000 KES.');

  if (!input.description || input.description.length > 200) {
    throw badRequest('Description is required and must be 200 characters or fewer.');
  }

  if (!input.accountReference || input.accountReference.length > 12) {
    throw badRequest('Account reference is required and must be 12 characters or fewer.');
  }

  const transactionReference = generateTransactionReference();
  const callbackUrl = env.DARAJA_CALLBACK_URL;

  let customer = await prisma.customer.findUnique({ where: { phoneNumber: phone } });
  if (!customer) {
    customer = await prisma.customer.create({
      data: { phoneNumber: phone, fullName: 'Customer' },
    });
  }

  const transaction = await prisma.transaction.create({
    data: {
      transactionReference,
      customerId: customer.id,
      phoneNumber: phone,
      amount,
      description: input.description,
      accountReference: input.accountReference,
      status: TransactionStatus.PENDING,
    },
  });

  let stkResponse;
  try {
    stkResponse = await initiateStkPush({
      phoneNumber: phone,
      amount,
      description: input.description,
      accountReference: input.accountReference,
      transactionReference,
      callbackUrl,
    });
  } catch (error) {
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: TransactionStatus.FAILED, resultDescription: 'STK Push initiation failed.' },
    });
    throw error;
  }

  const updated = await prisma.transaction.update({
    where: { id: transaction.id },
    data: {
      status: TransactionStatus.PROCESSING,
      merchantRequestId: stkResponse.MerchantRequestID,
      checkoutRequestId: stkResponse.CheckoutRequestID,
    },
  });

  return {
    transactionId: updated.id,
    transactionReference: updated.transactionReference,
    merchantRequestId: updated.merchantRequestId!,
    checkoutRequestId: updated.checkoutRequestId!,
    responseCode: stkResponse.ResponseCode,
    responseDescription: stkResponse.ResponseDescription,
    customerMessage: stkResponse.CustomerMessage,
  };
}

export async function getTransaction(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      customer: true,
      receipt: true,
      callbacks: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
  });
  if (!transaction) throw notFound('Transaction not found.');
  return transaction;
}

export async function getTransactionByReference(transactionReference: string) {
  const transaction = await prisma.transaction.findUnique({
    where: { transactionReference },
    include: {
      customer: true,
      receipt: true,
      callbacks: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
  });
  if (!transaction) throw notFound('Transaction not found.');
  return transaction;
}

export async function pollTransactionStatus(transactionId: string) {
  const transaction = await getTransaction(transactionId);

  if (transaction.status !== TransactionStatus.PENDING && transaction.status !== TransactionStatus.PROCESSING) {
    return transaction;
  }

  if (!transaction.checkoutRequestId || !transaction.merchantRequestId) {
    return transaction;
  }

  const lastQuery = transaction.lastQueriedAt;
  const now = Date.now();
  const throttleMs = 15_000;
  if (lastQuery && now - lastQuery.getTime() < throttleMs) {
    return transaction;
  }

  let stkResult;
  try {
    stkResult = await queryStkStatus({
      merchantRequestId: transaction.merchantRequestId,
      checkoutRequestId: transaction.checkoutRequestId,
    });
  } catch {
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { lastQueriedAt: new Date() },
    });
    return transaction;
  }

  const parsed = parseMpesaCallback({ Body: { stkCallback: stkResult } });

  const resultCode = Number(stkResult.ResultCode ?? -1);

  await prisma.transaction.update({
    where: { id: transaction.id },
    data: {
      lastQueriedAt: new Date(),
      resultCode,
      resultDescription: parsed.resultDescription,
    },
  });

  let updatedStatus: TransactionStatus = transaction.status;
  if (isCallbackSuccess(resultCode)) {
    updatedStatus = TransactionStatus.SUCCESS;
    if (parsed.mpesaReceiptNumber) {
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: { mpesaReceiptNumber: parsed.mpesaReceiptNumber, transactionDate: parsed.transactionDate ?? new Date() },
      });
    }
  } else if (resultCode === 1) {
    updatedStatus = TransactionStatus.FAILED;
  } else if (resultCode === 2) {
    updatedStatus = TransactionStatus.CANCELLED;
  } else {
    updatedStatus = TransactionStatus.TIMEOUT;
  }

  const updated = await prisma.transaction.update({
    where: { id: transaction.id },
    data: { status: updatedStatus },
  });

  return updated;
}

interface CallbackResult {
  processed: boolean;
  transactionId: string | null;
  status: TransactionStatus;
}

/**
 * Idempotently processes a Daraja callback. Deduplicates by CheckoutRequestID.
 * Only transitions a transaction out of PENDING/PROCESSING.
 */
export async function processCallback(payload: unknown): Promise<CallbackResult> {
  const parsed = parseMpesaCallback(payload);
  if (!parsed.checkoutRequestId) throw badRequest('Missing CheckoutRequestID in callback.');

  const existing = await prisma.paymentCallback.findFirst({
    where: { checkoutRequestId: parsed.checkoutRequestId },
  });
  if (existing && existing.processedAt) {
    return { processed: false, transactionId: existing.transactionId ?? null, status: TransactionStatus.PENDING };
  }

  let transaction = await prisma.transaction.findFirst({
    where: { checkoutRequestId: parsed.checkoutRequestId },
  });

  if (!transaction) {
    transaction = await prisma.transaction.create({
      data: {
        transactionReference: `CALLBACK-${parsed.checkoutRequestId.slice(-8)}`,
        customer: {
          connectOrCreate: {
            where: { phoneNumber: parsed.phoneNumber ?? 'UNKNOWN' },
            create: { phoneNumber: parsed.phoneNumber ?? 'UNKNOWN', fullName: 'Customer' },
          },
        },
        phoneNumber: parsed.phoneNumber ?? 'UNKNOWN',
        amount: parsed.amount ?? 0,
        description: 'M-Pesa Callback',
        accountReference: 'CALLBACK',
        status: parsed.resultCode === 0 ? TransactionStatus.SUCCESS : TransactionStatus.FAILED,
        resultCode: parsed.resultCode,
        resultDescription: parsed.resultDescription,
        mpesaReceiptNumber: parsed.mpesaReceiptNumber,
        transactionDate: parsed.transactionDate,
        checkoutRequestId: parsed.checkoutRequestId,
        merchantRequestId: parsed.merchantRequestId,
      },
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const existingCallback = await tx.paymentCallback.findFirst({
      where: { checkoutRequestId: parsed.checkoutRequestId },
    });

    const callbackPayload: Prisma.InputJsonValue = (payload ?? {}) as Prisma.InputJsonValue;
    const processingStatus = isCallbackSuccess(parsed.resultCode) ? 'SUCCESS' : 'FAILED';

    let callback;
    if (existingCallback) {
      callback = await tx.paymentCallback.update({
        where: { id: existingCallback.id },
        data: {
          callbackPayload,
          processedAt: new Date(),
          processingStatus,
        },
      });
    } else {
      callback = await tx.paymentCallback.create({
        data: {
          checkoutRequestId: parsed.checkoutRequestId,
          transactionId: transaction.id,
          callbackPayload,
          processedAt: new Date(),
          processingStatus,
        },
      });
    }

    let targetStatus = transaction.status;
    if (isCallbackSuccess(parsed.resultCode)) {
      targetStatus = TransactionStatus.SUCCESS;
    } else if (parsed.resultCode === 1) {
      targetStatus = TransactionStatus.FAILED;
    } else if (parsed.resultCode === 2) {
      targetStatus = TransactionStatus.CANCELLED;
    } else {
      targetStatus = TransactionStatus.TIMEOUT;
    }

    const updated = await tx.transaction.update({
      where: { id: transaction.id },
      data: {
        status: targetStatus,
        resultCode: parsed.resultCode,
        resultDescription: parsed.resultDescription,
        mpesaReceiptNumber: parsed.mpesaReceiptNumber ?? transaction.mpesaReceiptNumber,
        transactionDate: parsed.transactionDate ?? transaction.transactionDate,
      },
    });

    return { callback, updated };
  });

  return {
    processed: true,
    transactionId: result.updated.id,
    status: result.updated.status,
  };
}
