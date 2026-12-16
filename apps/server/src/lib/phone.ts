const KENYAN_MOBILE = /^254[17]\d{8}$/;

/**
 * Accepts 0712345678, 0112345678, 254712345678, +254712345678
 * and returns the 2547XXXXXXXX form required by Daraja.
 */
export function normalizeKenyanPhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;

  const compact = input.trim().replace(/[\s\-()]/g, '');
  if (!compact) return null;

  let digits = compact.startsWith('+') ? compact.slice(1) : compact;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;

  if (/^0[17]\d{8}$/.test(digits)) {
    return `254${digits.slice(1)}`;
  }
  if (/^[17]\d{8}$/.test(digits)) {
    return `254${digits}`;
  }
  if (KENYAN_MOBILE.test(digits)) {
    return digits;
  }
  return null;
}

export function toLocalPhone(normalized: string): string {
  return normalized.startsWith('254') ? `0${normalized.slice(3)}` : normalized;
}

export function formatKenyanPhone(normalized: string): string {
  const local = toLocalPhone(normalized);
  if (!/^0\d{9}$/.test(local)) return normalized;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
