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

  const isCustom = filter.from || filter.to;

  return (
    <div className="flex flex-wrap items-end gap-3" role="group" aria-label="Date range">
      <div className="flex flex-wrap items-end gap-1">
        {PRESETS.map((item) => (
          <Button
            key={item.key}
            type="button"
            size="sm"
            variant={
              preset === item.key || (item.key === 'custom' && isCustom)
                ? 'primary'
                : 'outline'
            }
            onClick={() => selectPreset(item.key)}
            className="shrink-0"
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div className="flex items-end gap-2 flex-shrink-0">
        <div className="w-[150px] md:w-auto shrink-0">
          <Input
            label="From"
            type="date"
            value={filter.from ?? ''}
            onChange={(e) => {
              setPreset('custom');
              onChange({ ...filter, from: e.target.value });
            }}
          />
        </div>
        <div className="w-[150px] md:w-auto shrink-0">
          <Input
            label="To"
            type="date"
            value={filter.to ?? ''}
            onChange={(e) => {
              setPreset('custom');
              onChange({ ...filter, to: e.target.value });
            }}
          />
        </div>
      </div>
    </div>
  );
}
