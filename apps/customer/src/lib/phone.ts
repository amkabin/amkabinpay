const KENYAN_MOBILE = /^254[17]\d{8}$/;

/** Accepts 07..., 01..., 2547..., 2541..., +254... and normalises to Daraja format. */
export function normalizeKenyanPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s\-()]/g, '');
  if (!compact) return null;
  let digits = compact.startsWith('+') ? compact.slice(1) : compact;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return KENYAN_MOBILE.test(digits) ? digits : null;
}

export function formatPhoneForDisplay(phone: string): string {
  const local = phone.startsWith('254') ? `0${phone.slice(3)}` : phone;
  return /^0\d{9}$/.test(local) ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : phone;
}
