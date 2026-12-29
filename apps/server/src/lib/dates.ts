const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Kenya local time (EAT, UTC+3) boundaries for date filters and reporting. */
export function parseEatDate(value: string, endOfDay = false): Date {
  const [year, month, day] = value.split('-').map(Number);
  const base = Date.UTC(year, month - 1, day) - EAT_OFFSET_MS;
  return new Date(endOfDay ? base + 24 * 60 * 60 * 1000 - 1 : base);
}

export function eatHour(date: Date): number {
  return new Date(date.getTime() + EAT_OFFSET_MS).getUTCHours();
}

export function eatDateKey(date: Date): string {
  return new Date(date.getTime() + EAT_OFFSET_MS).toISOString().slice(0, 10);
}

export function eatMonthKey(date: Date): string {
  return eatDateKey(date).slice(0, 7);
}

export function eatDateParts(date: Date): { date: string; time: string } {
  const iso = new Date(date.getTime() + EAT_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

export function startOfEatDay(date = new Date()): Date {
  return parseEatDate(eatDateKey(date));
}

export function startOfEatWeek(date = new Date()): Date {
  const shifted = new Date(date.getTime() + EAT_OFFSET_MS);
  const monday = shifted.getUTCDay() === 0 ? 6 : shifted.getUTCDay() - 1;
  shifted.setUTCDate(shifted.getUTCDate() - monday);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - EAT_OFFSET_MS);
}

export function startOfEatMonth(date = new Date()): Date {
  const shifted = new Date(date.getTime() + EAT_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - EAT_OFFSET_MS);
}
