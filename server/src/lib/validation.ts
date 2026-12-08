import { z } from 'zod';
import { parseBody } from '../lib/http.js';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const adminLoginInputSchema = loginSchema;

export type LoginInput = z.infer<typeof loginSchema>;

export const paymentSchema = z.object({
  phoneNumber: z.string().min(1, 'Phone number is required.'),
  amount: z.coerce.number().int().positive('Amount must be a positive number.'),
  description: z.string().min(1, 'Description is required.').max(200),
  accountReference: z.string().min(1, 'Account reference is required.').max(12),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

export function parseLoginBody(value: unknown) {
  return parseBody(loginSchema, value);
}

export function parsePaymentBody(value: unknown) {
  return parseBody(paymentSchema, value);
}
