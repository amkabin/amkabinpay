export const DARAJA_MAX_AMOUNT = 250_000;
export const DARAJA_MIN_AMOUNT = 1;

export function parseAmount(input: unknown, maxAmount: number = DARAJA_MAX_AMOUNT): number | null {
  const upper = Math.min(maxAmount, DARAJA_MAX_AMOUNT);
  if (typeof input === 'number') {
    return Number.isInteger(input) && input >= DARAJA_MIN_AMOUNT && input <= upper ? input : null;
  }
  if (typeof input !== 'string') return null;

  const trimmed = input.trim().replace(/,/g, '');
  if (!/^\d{1,6}$/.test(trimmed)) return null;

  const amount = Number(trimmed);
  return amount >= DARAJA_MIN_AMOUNT && amount <= upper ? amount : null;
}

export function formatKes(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 2,
  }).format(amount);
}
