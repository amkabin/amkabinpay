import * as React from 'react';

export interface SeriesPoint {
  label: string;
  amount: number;
  count: number;
  successful: number;
  failed: number;
  pending: number;
}

export function LineChart({ points }: { points: SeriesPoint[] }) {
  if (!points.length) return <Empty />;
  const width = 600;
  const height = 180;
  const pad = 28;
  const max = Math.max(...points.map((p) => p.amount), 1);
  const coords = points.map((p, i) => ({
    x: pad + (i * (width - pad * 2)) / Math.max(points.length - 1, 1),
    y: height - pad - (p.amount / max) * (height - pad * 2),
    label: p.label,
  }));
  const path = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Revenue trend">
      <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#213B52" strokeOpacity="0.3" />
      <path d={path} fill="none" stroke="#06CBF6" strokeWidth="2.5" />
      {coords.map((c) => <circle key={c.label} cx={c.x} cy={c.y} r="3" fill="#061528" />)}
      <text x={pad} y={height - 6} fontSize="10" fill="#213B52">{points.at(0)?.label}</text>
      <text x={width - pad} y={height - 6} fontSize="10" fill="#213B52" textAnchor="end">{points.at(-1)?.label}</text>
    </svg>
  );
}

export function BarChart({ points }: { points: SeriesPoint[] }) {
  if (!points.length) return <Empty />;
  const width = 600;
  const height = 180;
  const pad = 28;
  const max = Math.max(...points.map((p) => p.count), 1);
  const slot = (width - pad * 2) / points.length;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Transaction volumes">
      <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#213B52" strokeOpacity="0.3" />
      {points.map((p, i) => {
        const barHeight = ((p.count / max) * (height - pad * 2));
        return <rect key={p.label} x={pad + i * slot + 2} y={height - pad - barHeight} width={Math.max(slot - 4, 1)} height={barHeight} fill="#061528" />;
      })}
      <text x={pad} y={height - 6} fontSize="10" fill="#213B52">{points.at(0)?.label}</text>
      <text x={width - pad} y={height - 6} fontSize="10" fill="#213B52" textAnchor="end">{points.at(-1)?.label}</text>
    </svg>
  );
}

export interface StatusSlice { status: string; count: number }
const COLORS: Record<string, string> = {
  SUCCESS: '#10B981', FAILED: '#EF4444', TIMEOUT: '#F59E0B',
  CANCELLED: '#94A3B8', PENDING: '#F59E0B', PROCESSING: '#06CBF6',
};

export function DonutChart({ slices }: { slices: StatusSlice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  if (!total) return <Empty />;
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 160 160" className="h-40 w-40" role="img" aria-label="Transaction status distribution">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#F4F8FB" strokeWidth="18" />
        {slices.map((slice) => {
          const length = (slice.count / total) * circumference;
          const element = (
            <circle key={slice.status} cx="80" cy="80" r={radius} fill="none"
              stroke={COLORS[slice.status] ?? '#213B52'} strokeWidth="18"
              strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset}
              transform="rotate(-90 80 80)" />
          );
          offset += length;
          return element;
        })}
      </svg>
      <ul className="text-sm space-y-1">
        {slices.map((slice) => (
          <li key={slice.status} className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[slice.status] ?? '#213B52' }} />
            <span className="text-secondary">{slice.status}</span>
            <strong className="text-navy">{slice.count}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Empty() {
  return <p className="py-8 text-center text-sm text-secondary">No data for this period.</p>;
}
