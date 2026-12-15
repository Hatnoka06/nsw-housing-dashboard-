// Finder: "What share of NSW can I afford?" (Addendum 4, chart 5). The empirical cumulative share
// of eligible suburbs at or below each typical price, with the budget line reading off the share.
// Log price axis (labelled), one ink line, the loud budget line. Derived: lib/analysis/ecdf.ts.
import { scaleLog } from 'd3-scale';
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { ecdfOf, ecdfSteps, ecdfTakeaway, priceAtShare, shareAtOrBelow, type EcdfSegment } from '../../lib/analysis/ecdf';
import { formatInt, formatPrice } from '../../lib/format';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { AxisLine, GridLine, Tick } from './kit';

const M = { top: 16, right: 16, bottom: 44, left: 44 };
const SHARES = [0.1, 0.25, 0.5, 0.75, 0.9];
/** Axis labels: $200k, $1M, $2.5M. */
const axisPrice = (v: number) => (v < 1e6 ? `$${Math.round(v / 1000)}k` : `$${+(v / 1e6).toFixed(1)}M`);

export default function EcdfCard({ budget }: { budget: number | null }) {
  const { meta, suburbs } = useData();
  const [segment, setSegment] = useState<EcdfSegment>('house_urban');
  const e = useMemo(() => ecdfOf(suburbs, meta, segment), [suburbs, meta, segment]);
  const takeaway = ecdfTakeaway(e, budget);
  const steps = useMemo(() => ecdfSteps(e.prices), [e]);
  const share = budget === null ? null : shareAtOrBelow(e.prices, budget);
  const kind = segment === 'unit' ? 'unit' : 'house';

  return (
    <ChartCard
      title="What share of NSW can I afford?"
      derived="Derived: for each price, the share of NSW suburbs (of this type, with a shown typical price) whose typical price is at or below it."
      takeaway={takeaway}
      how={{
        sentence:
          'The line climbs from the cheapest suburb on the left to the dearest on the right. Its height at any price is the share of suburbs at or below that price. The price axis is logarithmic, so each step right is a multiple, not a fixed amount.',
        example: 'where the budget line meets the curve, read across: if it says 40%, four in ten suburbs of this type have a typical price you could pay.',
      }}
      rows={e.prices.length}
      hidden={e.excluded ? `${formatInt(e.excluded)} ${kind} suburbs left out: too few sales to show a typical price. Rural homes are not included.` : undefined}
      controls={
        <div className="seg" role="group" aria-label="Dwelling type">
          {(['house_urban', 'unit'] as const).map((s) => (
            <button key={s} type="button" className="btn" aria-pressed={segment === s} onClick={() => setSegment(s)}>
              {s === 'unit' ? 'Units' : 'Houses'}
            </button>
          ))}
        </div>
      }
      table={() => (
        <VirtualTable
          label={`Share of NSW ${kind} suburbs by typical price`}
          rows={[...SHARES.map((q) => ({ q, price: priceAtShare(e.prices, q) })), ...(budget !== null && share !== null ? [{ q: share, price: budget, budget: true }] : [])]}
          rowKey={(r) => `${r.q}-${'budget' in r ? 'b' : ''}`}
          columns={[
            { header: 'Share of suburbs at or below', numeric: true, cell: (r) => `${Math.round(r.q * 100)}%` },
            { header: 'Typical price', numeric: true, cell: (r) => (r.price === null ? 'Not available' : formatPrice(r.price)) },
            { header: '', cell: (r) => ('budget' in r ? 'Your budget' : '') },
          ]}
        />
      )}
    >
      {(width) => {
        const height = width < 520 ? 220 : 260;
        const lo = Math.min(e.prices[0] ?? 1e5, budget ?? Infinity) * 0.92;
        const hi = Math.max(e.prices.at(-1) ?? 1e6, budget ?? 0) * 1.05;
        const x = scaleLog().domain([lo, hi]).range([M.left, width - M.right]);
        const y = (v: number) => height - M.bottom - v * (height - M.top - M.bottom);
        let d = `M${x(lo)} ${y(0)}`;
        for (const [p, s] of steps) d += `H${x(p).toFixed(1)}V${y(s).toFixed(1)}`;
        d += `H${x(hi)}`;
        const ticks = x.ticks(width < 520 ? 4 : 6).filter((t) => [1, 2, 5].includes(Number(String(t)[0])));
        const bx = budget === null ? null : x(budget);
        const by = share === null ? null : y(share);
        const label = share === null ? '' : `${Math.round(share * 100)}% of ${kind} suburbs`;
        const right = bx !== null && bx > width * 0.62;
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Cumulative share of NSW ${kind} suburbs by typical price, log scale. ${takeaway}`}>
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <GridLine x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} />
                <Tick x={M.left - 6} y={y(v)} textAnchor="end" dominantBaseline="middle">
                  {`${v * 100}%`}
                </Tick>
              </g>
            ))}
            <AxisLine x1={M.left} x2={width - M.right} y1={y(0)} y2={y(0)} />
            {ticks.map((t) => (
              <Tick key={t} x={x(t)} y={height - M.bottom + 16} textAnchor="middle">
                {axisPrice(t)}
              </Tick>
            ))}
            <Tick x={width - M.right} y={height - 8} textAnchor="end">
              Typical price (log scale)
            </Tick>
            <path d={d} fill="none" stroke="var(--ink-data)" strokeWidth={2} />
            {bx !== null && by !== null && (
              <g>
                {/* The read-off: dashed from the curve to the share axis, the budget itself loud. */}
                <line x1={M.left} x2={bx} y1={by} y2={by} stroke="var(--text)" strokeDasharray="3 3" />
                <line x1={bx} x2={bx} y1={M.top} y2={y(0)} stroke="var(--loud-text)" strokeWidth={2} />
                <circle cx={bx} cy={by} r={4.5} fill="var(--loud)" stroke="var(--sheet)" strokeWidth={2} />
                <text x={bx + (right ? -8 : 8)} y={by - 8} textAnchor={right ? 'end' : 'start'} fontSize={12} fontWeight={700} fill="var(--text)" stroke="var(--sheet)" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
                  {label}
                </text>
                <text x={bx + (right ? -6 : 6)} y={M.top + 10} textAnchor={right ? 'end' : 'start'} className="tick" fill="var(--loud-text)">
                  Budget {formatPrice(budget!)}
                </text>
              </g>
            )}
          </svg>
        );
      }}
    </ChartCard>
  );
}
