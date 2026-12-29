import { randomInt } from 'node:crypto';
import { prisma } from './prisma.js';
import { eatDateKey } from './dates.js';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomCode(length: number): string {
  let code = '';
  for (let index = 0; index < length; index += 1) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

export function generateReceiptNumber(date = new Date()): string {
  return `AMK-R-${date.getFullYear()}-${randomCode(6)}`;
}

export interface PaymentReference {
  /** Full internal reference, e.g. AMK-20261216-000001. */
  transactionReference: string;
  /** Daraja-safe AccountReference (max 12 chars), e.g. AMK000000001. */
  accountReference: string;
  sequence: number;
}

/**
 * Allocates a globally unique, database-backed daily sequence.
 * The counter increment and the reference are produced atomically by
 * PostgreSQL, so concurrent payment requests cannot receive the same value.
 * The transaction's own unique constraint on transactionReference is the
 * final guard against duplicates.
 */
export async function nextPaymentReference(date = new Date()): Promise<PaymentReference> {
  // Roll the daily sequence at EAT (Kenya) midnight, not UTC midnight.
  const day = eatDateKey(date).replace(/-/g, '');
  const key = `payment-ref-${day}`;
  const rows = await prisma.$queryRaw<Array<{ value: number }>>`
    INSERT INTO "ReferenceCounter" ("key", "value", "updatedAt")
    VALUES (${key}, 1, NOW())
    ON CONFLICT ("key") DO UPDATE
      SET "value" = "ReferenceCounter"."value" + 1, "updatedAt" = NOW()
    RETURNING "value"
  `;
  const sequence = Number(rows[0]?.value ?? 0);
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new Error('Unable to allocate payment reference.');
  }
  return {
    transactionReference: `AMK-${day}-${String(sequence).padStart(6, '0')}`,
    accountReference: `AMK${String(sequence).padStart(9, '0')}`,
    sequence,
  };
}
