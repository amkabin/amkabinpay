import type { TransactionStatus } from '@prisma/client';

export const DEFAULT_DESCRIPTION = 'AMKABIN M-Pesa Payment';

/** Terminal states are final: no callback or query may move them. */
export const TERMINAL_STATUSES: TransactionStatus[] = ['SUCCESS', 'FAILED', 'CANCELLED', 'TIMEOUT'];

export function isTerminal(status: TransactionStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function mapResultCode(resultCode: number): TransactionStatus {
  if (resultCode === 0) return 'SUCCESS';
  if (resultCode === 1032) return 'CANCELLED';
  if (resultCode === 1037) return 'TIMEOUT';
  return 'FAILED';
}
