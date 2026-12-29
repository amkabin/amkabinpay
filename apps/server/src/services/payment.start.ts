import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, badGateway, conflict } from '../lib/errors.js';
import { recordPaymentEvent } from '../lib/events.js';
import { parseAmount } from '../lib/money.js';
import { normalizeKenyanPhone } from '../lib/phone.js';
import { nextPaymentReference } from '../lib/reference.js';
import { initiateStkPush } from './daraja.service.js';
import { DEFAULT_DESCRIPTION } from './payment.config.js';

export interface StartPaymentInput {
  phoneNumber: string;
  amount: number;
  idempotencyKey?: string;
}

export async function startPayment(input: StartPaymentInput) {
  const phone = normalizeKenyanPhone(input.phoneNumber);
  if (!phone) throw badRequest('Invalid Kenyan phone number. Use 07XXXXXXXX or 01XXXXXXXX.');
  const amount = parseAmount(input.amount, env.MAX_PAYMENT_AMOUNT);
  if (amount === null) {
    throw badRequest(`Amount must be a whole number between 1 and ${env.MAX_PAYMENT_AMOUNT} KES.`);
  }
  if (!env.DARAJA_CALLBACK_URL) throw badGateway('Payment callback URL is not configured.');

  if (input.idempotencyKey) {
    const existing = await prisma.transaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) {
      if (existing.phoneNumber !== phone || !existing.amount.equals(new Prisma.Decimal(amount))) {
        throw conflict('Idempotency key was already used with different payment details.');
      }
      return {
        transactionId: existing.id,
        transactionReference: existing.transactionReference,
        merchantRequestId: existing.merchantRequestId,
        checkoutRequestId: existing.checkoutRequestId,
        responseCode: null,
        responseDescription: null,
        customerMessage: null,
        status: existing.status,
        idempotentReplay: true,
      };
    }
  }

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      const reference = await nextPaymentReference();
      const customer = await tx.customer.upsert({
        where: { phoneNumber: phone },
        update: {},
        create: { phoneNumber: phone, fullName: 'M-Pesa Customer' },
      });
      return tx.transaction.create({
        data: {
          transactionReference: reference.transactionReference,
          accountReference: reference.accountReference,
          customerId: customer.id,
          phoneNumber: phone,
          amount,
          description: DEFAULT_DESCRIPTION,
          idempotencyKey: input.idempotencyKey,
          status: 'PENDING',
        },
      });
    });
  } catch (error) {
    if (input.idempotencyKey && error instanceof Error && 'code' in error && error.code === 'P2002') {
      const existing = await prisma.transaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing && existing.phoneNumber === phone && existing.amount.equals(new Prisma.Decimal(amount))) {
        return {
          transactionId: existing.id,
          transactionReference: existing.transactionReference,
          merchantRequestId: existing.merchantRequestId,
          checkoutRequestId: existing.checkoutRequestId,
          responseCode: null,
          responseDescription: null,
          customerMessage: null,
          status: existing.status,
          idempotentReplay: true,
        };
      }
      throw conflict('Idempotency key was already used with different payment details.');
    }
    throw error;
  }

  try {
    const stk = await initiateStkPush({
      phoneNumber: phone,
      amount,
      description: DEFAULT_DESCRIPTION,
      accountReference: created.accountReference,
      transactionReference: created.transactionReference,
      callbackUrl: env.DARAJA_CALLBACK_URL,
    });
    let updated;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        updated = await prisma.transaction.update({
          where: { id: created.id },
          data: { merchantRequestId: stk.MerchantRequestID, checkoutRequestId: stk.CheckoutRequestID },
        });
        break;
      } catch {
        console.error('STK Push reference persistence failed', { attempt: attempt + 1, transactionId: created.id });
      }
    }
    if (!updated) throw badGateway('Unable to record the payment request.');
    await recordPaymentEvent(updated.id, 'STK_PUSH_ACCEPTED', {
      responseCode: stk.ResponseCode,
      hasCheckoutRequestId: Boolean(updated.checkoutRequestId),
    });
    return {
      transactionId: updated.id,
      transactionReference: updated.transactionReference,
      merchantRequestId: updated.merchantRequestId ?? stk.MerchantRequestID,
      checkoutRequestId: updated.checkoutRequestId ?? stk.CheckoutRequestID,
      responseCode: stk.ResponseCode,
      responseDescription: stk.ResponseDescription,
      customerMessage: stk.CustomerMessage,
      status: updated.status,
      idempotentReplay: false,
    };
  } catch (error) {
    await prisma.transaction.update({
      where: { id: created.id },
      data: {
        status: 'FAILED',
        resultDescription: 'STK Push could not be recorded. No payment was confirmed.',
        completedAt: new Date(),
      },
    }).catch(() => undefined);
    await recordPaymentEvent(created.id, 'STK_PUSH_FAILED', {
      reason: error instanceof Error ? error.name : 'unknown',
    });
    throw error;
  }
}
