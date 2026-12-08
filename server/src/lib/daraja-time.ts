const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Daraja timestamps use Africa/Nairobi time (UTC+3, no DST). */
export function darajaTimestamp(date = new Date()): string {
  const nairobi = new Date(date.getTime() + NAIROBI_OFFSET_MS);
  return nairobi.toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

export function stkPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
}

/** Parses Daraja's YYYYMMDDHHmmss (Nairobi) into a UTC Date. */
export function parseDarajaDate(value: string): Date | null {
  if (!/^\d{14}$/.test(value)) return null;
  const iso = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10)}:${value.slice(10, 12)}:${value.slice(12, 14)}+03:00`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}
