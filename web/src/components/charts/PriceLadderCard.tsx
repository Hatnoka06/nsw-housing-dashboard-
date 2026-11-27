import { m } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import { SEGMENT_SHORT } from '../../lib/constants';
import type { FilteredView, Filters } from '../../lib/filters';
import { formatInt, formatPrice } from '../../lib/format';
import { hiddenByDefaults, priceLadder, type Bin } from '../../lib/insights';
import type { Segment } from '../../types/data';
import { GroupSummary } from '../RowSummary';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';
import { SEGMENT_COLOUR } from './colours';
import { SegmentLegend } from './SegmentLegend';

const M = { top: 34, right: 8, bottom: 52, left: 36 };

export const binRange = (b: Bin): string =>
  b.max === null ? `Over ${formatPrice(b.min)}` : b.min === 0 ? `Up to ${formatPrice(b.max)}` : `${formatPrice(b.min)} to ${formatPrice(b.max)}`;

/** Where a price sits on an axis of equally wide bins. */
export function positionOf(price: number, bins: Bin[], x0: number, step: number): number {
  const i = bins.findIndex((b) => b.max === null || price <= b.max);
  if (i < 0) return x0 + bins.length * step;
  const b = bins[i]!;
  const within = b.max === null ? 0.5 : Math.max(0, (price - b.min) / (b.max - b.min));
  return x0 + (i + within) * step;
}

export default function PriceLadderCard({ view, filters, index }: { view: FilteredView; filters: Filters; index?: number }) {
  const { meta } = useData();
  const coarse = useCoarse();
  const data = useMemo(() => priceLadder(view, filters, meta), [view, filters, meta]);
  const [off, setOff] = useState<ReadonlySet<Segment>>(new Set());
  const { tip, mark, hide } = useChartTip(coarse);
  const segments = (['house_urban', 'unit', 'rural_house'] as const).filter((s) => data.bins.some((b) => b.counts[s] > 0));
  const shown = segments.filter((s) => !off.has(s));
  const toggle = (s: Segment) => {
    const next = new Set(off);
    if (next.has(s)) next.delete(s);
    else next.add(s);
    setOff(next);
  };

  return (
    <ChartCard
      index={index}
      title="Where is my budget going?"
      takeaway={data.takeaway}
      how={{
        sentence: 'Each bar counts suburbs whose typical price falls in that band; bars to the right of the budget line are faded.',
        example: 'a tall bar just left of the line means many suburbs sit within reach, close to your limit.',
      }}
      rows={data.rows}
      hidden={hiddenByDefaults(view, 'budget')}
      controls={<SegmentLegend segments={[...segments]} off={off} onToggle={toggle} />}
      table={() => (
        <VirtualTable
          label="Price ladder data"
          rows={data.bins}
          rowKey={(b) => String(b.min)}
          columns={[
            { header: 'Typical price', cell: binRange },
            ...segments.map((s) => ({ header: `${SEGMENT_SHORT[s]} suburbs`, numeric: true, cell: (b: Bin) => formatInt(b.counts[s]) })),
            { header: 'All', numeric: true, cell: (b: Bin) => formatInt(b.total) },
          ]}
        />
      )}
    >
      {(width) => {
        const height = width < 520 ? 260 : 320;
        const step = (width - M.left - M.right) / data.bins.length;
        const bar = Math.max(4, step * 0.68);
        const totals = data.bins.map((b) => shown.reduce((a, s) => a + b.counts[s], 0));
        const max = Math.max(1, ...totals);
        const y = (v: number) => height - M.bottom - (v / max) * (height - M.top - M.bottom);
        const ticks = [0, Math.round(max / 2), max];
        const budgetX = filters.budget === null ? null : positionOf(filters.budget, data.bins, M.left, step);
        const medianX = data.median === null ? null : positionOf(data.median, data.bins, M.left, step);
        const every = step < 44 ? 2 : 1;
        const flip = (x: number) => x > width * 0.7;
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} role="img" aria-label={`Histogram of typical prices. ${data.takeaway}`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                  <text x={M.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--muted)">
                    {t}
                  </text>
                </g>
              ))}
              {data.bins.map((b, i) => {
                const x = M.left + i * step + (step - bar) / 2;
                const above = filters.budget !== null && b.min >= filters.budget;
                let base = 0;
                return (
                  <g key={b.min}>
                    <m.g
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.25 }}
                      style={{ originY: 1 }}
                      opacity={above ? 0.35 : 1}
                    >
                      {shown.map((s) => {
                        const v = b.counts[s];
                        if (!v) return null;
                        const top = y(base + v);
                        const h = y(base) - top;
                        base += v;
                        return <rect key={s} x={x} y={top} width={bar} height={Math.max(1, h - 1)} rx={Math.min(6, bar / 3)} fill={SEGMENT_COLOUR[s]} />;
                      })}
                    </m.g>
                    {i % every === 0 && (
                      <text x={M.left + (i + 0.5) * step} y={height - M.bottom + 16} textAnchor="middle" fontSize={11} fill="var(--muted)">
                        {b.label}
                      </text>
                    )}
                    {/* The whole column is the hit area. */}
                    <rect
                      data-bin={b.label}
                      x={M.left + i * step}
                      y={M.top}
                      width={step}
                      height={height - M.top - M.bottom + 24}
                      fill="transparent"
                      {...mark(() => <GroupSummary title={binRange(b)} rows={b.members} meta={meta} />)}
                    />
                  </g>
                );
              })}
              <text x={(width + M.left) / 2} y={height - 8} textAnchor="middle" fontSize={11} fill="var(--muted)">
                Typical price (band starts at the label)
              </text>
              <g pointerEvents="none">
                {medianX !== null && (
                  <>
                    <line x1={medianX} x2={medianX} y1={M.top - 4} y2={height - M.bottom} stroke="var(--control-line)" strokeDasharray="4 4" />
                    <text x={medianX + (flip(medianX) ? -5 : 5)} y={M.top - 6} textAnchor={flip(medianX) ? 'end' : 'start'} fontSize={11} fill="var(--muted)">
                      Median {formatPrice(data.median)}
                    </text>
                  </>
                )}
                {budgetX !== null && (
                  <>
                    <line data-testid="budget-line" x1={budgetX} x2={budgetX} y1={14} y2={height - M.bottom} stroke="var(--accent)" strokeWidth={2.5} />
                    <text x={budgetX + (flip(budgetX) ? -5 : 5)} y={12} textAnchor={flip(budgetX) ? 'end' : 'start'} fontSize={12} fontWeight={700} fill="var(--accent)">
                      Budget {formatPrice(filters.budget)}
                    </text>
                  </>
                )}
              </g>
            </svg>
            <ChartTip tip={tip} coarse={coarse} onClose={hide} width={width} />
          </div>
        );
      }}
    </ChartCard>
  );
}
