import { z } from 'zod';
import { parseBody } from '../lib/http.js';
import { badRequest } from '../lib/errors.js';
import { env } from '../config/env.js';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const adminLoginInputSchema = loginSchema;
export type LoginInput = z.infer<typeof loginSchema>;

/** Customer-facing payment input. Reference and description are backend-owned. */
export const paymentSchema = z.object({
  phoneNumber: z.string().min(1, 'Phone number is required.').max(20),
  amount: z.coerce.number().int().positive('Amount must be a whole number of KES.'),
  idempotencyKey: z.string().uuid('Invalid idempotency key.').optional(),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export function parseLoginBody(value: unknown) {
  return parseBody(loginSchema, value);
}

export function parsePaymentBody(value: unknown): PaymentInput {
  const parsed = parseBody(paymentSchema, value);
  if (parsed.amount > env.MAX_PAYMENT_AMOUNT) {
    const details = [{ field: 'amount', message: `Amount must not exceed KES ${env.MAX_PAYMENT_AMOUNT.toLocaleString()}.` }];
    throw badRequest('Some fields need your attention.', details);
  }
  return parsed;
}

export const adminTransactionsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sort: z.enum(['createdAt', 'amount', 'status']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const mpesaCallbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.union([z.string(), z.number()]).optional(),
      CheckoutRequestID: z.union([z.string(), z.number()]),
      ResultCode: z.coerce.number(),
      ResultDesc: z.string().optional(),
      ResultDescription: z.string().optional(),
      CallbackMetadata: z.object({
        Item: z.array(z.object({ Name: z.string(), Value: z.unknown().optional() }).passthrough()).optional(),
      }).passthrough().optional(),
    }).passthrough(),
  }).passthrough(),
}).passthrough();

export const dateRangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** Shared pagination/search params for admin list endpoints. */
export const adminPaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().max(100).optional(),
});
