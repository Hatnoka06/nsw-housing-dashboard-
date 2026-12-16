import { m } from 'framer-motion';
import { enter } from '../../lib/motion';
import { useId, useMemo, useState } from 'react';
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
import { barStyle } from './colours';
import { Hatch } from './kit';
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

export default function PriceLadderCard({ view, filters }: { view: FilteredView; filters: Filters }) {
  const { meta } = useData();
  const coarse = useCoarse();
  const data = useMemo(() => priceLadder(view, filters, meta), [view, filters, meta]);
  const [off, setOff] = useState<ReadonlySet<Segment>>(new Set());
  const { tip, mark, hide } = useChartTip(coarse);
  const hatch = `hatch${useId().replace(/:/g, '')}`;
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
      title="Where is my budget going?"
      takeaway={data.takeaway}
      how={{
        sentence: 'Each bar counts suburbs whose typical price falls in that band; bars to the right of the budget line are faded.',
        example: 'a tall bar just left of the line means many suburbs sit within reach, close to your limit.',
      }}
      rows={data.rows}
      hidden={hiddenByDefaults(view, 'budget')}
      controls={<SegmentLegend kind="bar" segments={[...segments]} off={off} onToggle={toggle} />}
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
        // Labels sit on opposite sides when the two lines are close, so they never overlap.
        const close = medianX !== null && budgetX !== null && Math.abs(medianX - budgetX) < 160;
        const budgetLeft = close ? budgetX! < medianX! : flip(budgetX ?? 0);
        const medianLeft = close ? !budgetLeft : flip(medianX ?? 0);
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} role="img" aria-label={`Histogram of typical prices. ${data.takeaway}`}>
              <Hatch id={hatch} />
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                  <text x={M.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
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
                      transition={enter()}
                      style={{ originY: 1 }}
                      opacity={above ? 0.35 : 1}
                    >
                      {shown.map((s) => {
                        const v = b.counts[s];
                        if (!v) return null;
                        const top = y(base + v);
                        const h = y(base) - top;
                        base += v;
                        const st = barStyle(s, hatch);
                        return (
                          <rect
                            key={s}
                            x={x + 0.5}
                            y={top + 0.5}
                            width={Math.max(0, bar - 1)}
                            height={Math.max(1, h - 2)}
                            fill={st.fill}
                            stroke={st.stroke}
                            strokeWidth={st.strokeWidth}
                            strokeDasharray={st.strokeDasharray}
                          />
                        );
                      })}
                    </m.g>
                    {i % every === 0 && (
                      <text x={M.left + (i + 0.5) * step} y={height - M.bottom + 16} textAnchor="middle" className="tick">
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
              <text x={(width + M.left) / 2} y={height - 8} textAnchor="middle" className="tick">
                Typical price (band starts at the label)
              </text>
              <g pointerEvents="none">
                {medianX !== null && (
                  <>
                    <line x1={medianX} x2={medianX} y1={M.top - 4} y2={height - M.bottom} stroke="var(--control-line)" strokeDasharray="4 4" />
                    <text x={medianX + (medianLeft ? -5 : 5)} y={M.top - 6} textAnchor={medianLeft ? 'end' : 'start'} className="tick">
                      Median {formatPrice(data.median)}
                    </text>
                  </>
                )}
                {budgetX !== null && (
                  <>
                    <line data-testid="budget-line" x1={budgetX} x2={budgetX} y1={14} y2={height - M.bottom} stroke="var(--loud-text)" strokeWidth={2} />
                    <text x={budgetX + (budgetLeft ? -5 : 5)} y={12} textAnchor={budgetLeft ? 'end' : 'start'} fontSize={12} fontWeight={700} fill="var(--loud-text)">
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
