import * as React from 'react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { presetRange, type DateFilter, type RangePreset } from '../lib/dates';

const PRESETS: Array<{ key: RangePreset; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '90d', label: '90 days' },
  { key: 'custom', label: 'Custom' },
];

export function DateRangeFilter({
  filter,
  onChange,
}: {
  filter: DateFilter;
  onChange: (value: DateFilter) => void;
}) {
  const [preset, setPreset] = React.useState<RangePreset>('30d');

  const selectPreset = (next: RangePreset) => {
    setPreset(next);
    if (next !== 'custom') onChange(presetRange(next));
  };

  return (
    <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Date range">
      {PRESETS.map((item) => (
        <Button
          key={item.key}
          type="button"
          size="sm"
          variant={preset === item.key ? 'primary' : 'outline'}
          onClick={() => selectPreset(item.key)}
        >
          {item.label}
        </Button>
      ))}
      <Input label="From" type="date" value={filter.from} onChange={(e) => { setPreset('custom'); onChange({ ...filter, from: e.target.value }); }} className="w-40" />
      <Input label="To" type="date" value={filter.to} onChange={(e) => { setPreset('custom'); onChange({ ...filter, to: e.target.value }); }} className="w-40" />
    </div>
  );
}
