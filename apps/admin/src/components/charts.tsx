import * as React from 'react';

export interface SeriesPoint {
  label: string;
  amount: number;
  count: number;
  successful: number;
  failed: number;
  pending: number;
  successRate: number;
}

const CHART_HEIGHT = 150;
const CHART_PAD = { left: 34, right: 16, top: 10, bottom: 20 };

function formatAxisValue(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toString();
}

export function LineChart({ points }: { points: SeriesPoint[] }) {
  if (!points.length) return <Empty />;
  const width = points.length === 1 ? 220 : 480;
  const height = CHART_HEIGHT;
  const max = Math.max(...points.map((p) => p.amount), 1);
  const plotWidth = width - CHART_PAD.left - CHART_PAD.right;
  const plotHeight = height - CHART_PAD.top - CHART_PAD.bottom;
  const coords = points.map((p, i) => ({
    x: CHART_PAD.left + (i * plotWidth) / Math.max(points.length - 1, 1),
    y: height - CHART_PAD.bottom - (p.amount / max) * plotHeight,
    label: p.label,
    amount: p.amount,
  }));
  const path = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  return (
    <div className="w-full h-[150px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" role="img" aria-label="Revenue trend">
        <line x1={CHART_PAD.left} y1={height - CHART_PAD.bottom} x2={width - CHART_PAD.right} y2={height - CHART_PAD.bottom} stroke="#213B52" strokeOpacity="0.2" />
        <path d={path} fill="none" stroke="#06CBF6" strokeWidth="2" />
        {coords.map((c) => (
          <circle key={c.label} cx={c.x} cy={c.y} r="3" fill="#061528" />
        ))}
        {/* Axis labels */}
        <text x={CHART_PAD.left} y={height - 6} fontSize="10" fill="#213B52">{points.at(0)?.label}</text>
        <text x={width - CHART_PAD.right} y={height - 6} fontSize="10" fill="#213B52" textAnchor="end">{points.at(-1)?.label}</text>
        <text x={CHART_PAD.left} y={CHART_PAD.top - 4} fontSize="10" fill="#213B52" textAnchor="start">{formatAxisValue(max)}</text>
        <text x={CHART_PAD.left} y={height - CHART_PAD.bottom - plotHeight / 2} fontSize="10" fill="#213B52" textAnchor="start" dominantBaseline="middle">{formatAxisValue(max / 2)}</text>
      </svg>
    </div>
  );
}

export function BarChart({ points }: { points: SeriesPoint[] }) {
  if (!points.length) return <Empty />;
  const width = points.length === 1 ? 220 : 480;
  const height = CHART_HEIGHT;
  const max = Math.max(...points.map((p) => p.count), 1);
  const plotWidth = width - CHART_PAD.left - CHART_PAD.right;
  const plotHeight = height - CHART_PAD.top - CHART_PAD.bottom;
  const slot = plotWidth / points.length;
  return (
    <div className="w-full h-[150px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" role="img" aria-label="Transaction volumes">
        <line x1={CHART_PAD.left} y1={height - CHART_PAD.bottom} x2={width - CHART_PAD.right} y2={height - CHART_PAD.bottom} stroke="#213B52" strokeOpacity="0.2" />
        {points.map((p, i) => {
          const barHeight = ((p.count / max) * plotHeight);
          const bx = CHART_PAD.left + i * slot + slot * 0.25;
          return <rect key={p.label} x={bx} y={height - CHART_PAD.bottom - barHeight} width={slot * 0.5} height={barHeight} fill="#061528" />;
        })}
        <text x={CHART_PAD.left} y={height - 6} fontSize="10" fill="#213B52">{points.at(0)?.label}</text>
        <text x={width - CHART_PAD.right} y={height - 6} fontSize="10" fill="#213B52" textAnchor="end">{points.at(-1)?.label}</text>
        <text x={CHART_PAD.left} y={CHART_PAD.top - 4} fontSize="10" fill="#213B52" textAnchor="start">{max}</text>
      </svg>
    </div>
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
  const radius = 44;
  const centerX = 56;
  const centerY = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-3">
      <svg viewBox={`0 0 ${centerX * 2} ${centerY * 2}`} className="h-32 w-32" role="img" aria-label="Transaction status distribution">
        <circle cx={centerX} cy={centerY} r={radius} fill="none" stroke="#F4F8FB" strokeWidth="8" />
        {slices.map((slice) => {
          const length = (slice.count / total) * circumference;
          const element = (
            <circle key={slice.status} cx={centerX} cy={centerY} r={radius} fill="none"
              stroke={COLORS[slice.status] ?? '#213B52'} strokeWidth="8"
              strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset}
              transform="rotate(-90 ${centerX} ${centerY})" />
          );
          offset += length;
          return element;
        })}
      </svg>
      <ul className="text-xs space-y-1 w-full max-w-xs">
        {slices.map((slice) => (
          <li key={slice.status} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: COLORS[slice.status] ?? '#213B52' }} />
              <span className="text-secondary">{slice.status}</span>
            </div>
            <strong className="text-navy">{slice.count}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface LabeledValue { label: string; value: number }

export function HorizontalBars({ rows, ariaLabel }: { rows: LabeledValue[]; ariaLabel: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-2" role="img" aria-label={ariaLabel}>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2 text-xs">
          <span className="w-24 shrink-0 text-secondary truncate">{row.label}</span>
          <div className="flex-1 bg-[#F4F8FB] rounded h-3 overflow-hidden">
            <div className="h-full bg-[#061528]" style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
          <span className="w-8 text-right font-medium text-navy">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

export function HourlyChart({ hours }: { hours: Array<{ hour: number; count: number }> }) {
  const max = Math.max(...hours.map((h) => h.count), 1);
  return (
    <div className="flex items-end gap-0.5 h-36">
      {hours.map((h) => (
        <div key={h.hour} className="flex-1 flex flex-col items-center gap-1" title={`${String(h.hour).padStart(2, '0')}:00 EAT — ${h.count}`}>
          <div className="w-full bg-[#06CBF6] rounded-t" style={{ height: `${Math.max((h.count / max) * 100, 1)}%` }} />
          <span className="text-[10px] text-secondary">{h.hour % 6 === 0 ? h.hour : ''}</span>
        </div>
      ))}
    </div>
  );
}

export function SuccessRateChart({ points }: { points: Array<{ label: string; successRate: number }> }) {
  if (!points.length) return <Empty />;
  const width = points.length === 1 ? 220 : 480;
  const height = CHART_HEIGHT;
  const plotWidth = width - CHART_PAD.left - CHART_PAD.right;
  const plotHeight = height - CHART_PAD.top - CHART_PAD.bottom;
  const coords = points.map((p, i) => ({
    x: CHART_PAD.left + (i * plotWidth) / Math.max(points.length - 1, 1),
    y: height - CHART_PAD.bottom - (p.successRate / 100) * plotHeight,
    label: p.label,
    successRate: p.successRate,
  }));
  const path = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  return (
    <div className="w-full h-[150px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" role="img" aria-label="Payment success rate trend">
        <line x1={CHART_PAD.left} y1={height - CHART_PAD.bottom} x2={width - CHART_PAD.right} y2={height - CHART_PAD.bottom} stroke="#213B52" strokeOpacity="0.2" />
        <path d={path} fill="none" stroke="#10B981" strokeWidth="2" />
        {coords.map((c) => (
          <circle key={c.label} cx={c.x} cy={c.y} r="3" fill="#061528" />
        ))}
        <text x={CHART_PAD.left} y={height - 6} fontSize="10" fill="#213B52">{points.at(0)?.label}</text>
        <text x={width - CHART_PAD.right} y={height - 6} fontSize="10" fill="#213B52" textAnchor="end">{points.at(-1)?.label}</text>
        <text x={CHART_PAD.left} y={CHART_PAD.top - 4} fontSize="10" fill="#213B52" textAnchor="start">100%</text>
      </svg>
    </div>
  );
}

function Empty() {
  return <p className="py-8 text-center text-sm text-secondary">No data for this period.</p>;
}
