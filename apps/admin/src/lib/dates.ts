export type RangePreset = 'today' | '7d' | '30d' | '90d' | 'custom';

export interface DateFilter {
  from: string;
  to: string;
}

/** Kenya local calendar date (EAT) for preset boundaries. */
function eatToday(): string {
  return new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function eatDateDaysAgo(days: number): string {
  return new Date(Date.now() + 3 * 60 * 60 * 1000 - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function presetRange(preset: RangePreset): DateFilter {
  const to = eatToday();
  if (preset === 'today') return { from: to, to };
  if (preset === '7d') return { from: eatDateDaysAgo(6), to };
  if (preset === '30d') return { from: eatDateDaysAgo(29), to };
  if (preset === '90d') return { from: eatDateDaysAgo(89), to };
  return { from: '', to: '' };
}

export function rangeParams(filter: DateFilter, mode?: 'day' | 'week' | 'month'): URLSearchParams {
  const params = new URLSearchParams();
  if (filter.from) params.set('from', filter.from);
  if (filter.to) params.set('to', filter.to);
  if (mode) params.set('mode', mode);
  return params;
}

export function formatKes(value: number): string {
  return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 2 }).format(value || 0);
}
