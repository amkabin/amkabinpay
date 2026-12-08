import { randomInt } from 'node:crypto';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

function randomCode(length: number): string {
  let code = '';
  for (let index = 0; index < length; index += 1) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

/** Daraja AccountReference is limited to 12 characters — keep references short. */
export function generateTransactionReference(prefix = 'AMP'): string {
  return `${prefix}-${randomCode(6)}`;
}

export function generateReceiptNumber(date = new Date()): string {
  return `AMP-R-${date.getFullYear()}-${randomCode(6)}`;
}
