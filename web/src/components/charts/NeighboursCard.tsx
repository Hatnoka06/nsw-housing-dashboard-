// SUBURB: "How does it compare with suburbs nearby?" (Addendum 4, chart 6). Neighbours of the
// same dwelling type within 10 km (derived straight-line distance) as quiet dots, their median as
// an ink tick, this suburb as the loud dot. On the price row, the suburb's own middle half of
// sales (p25–p75) is a band, so its spread shows, not just its median.
import { scaleLinear, scaleLog } from 'd3-scale';
import { useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { NB_METRICS, NEIGHBOUR_KM, neighbourTakeaway, neighbourView, type NbMetric } from '../../lib/analysis/neighbours';
import { formatAud, formatDecimal, formatInt, formatPct, formatPrice, titleCase } from '../../lib/format';
import { priceRange } from '../../lib/metrics';
import type { Suburb } from '../../types/data';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { dotStyle } from './colours';

const LABEL: Record<NbMetric, string> = { price: 'Typical price', rent: 'Weekly rent', yield: 'Gross yield, before costs', gain: 'Annual gain on resales' };
const FORMAT: Record<NbMetric, (v: number) => string> = {
  price: formatPrice,
  rent: (v) => `${formatAud(v)}/wk`,
  yield: (v) => formatPct(v),
  gain: (v) => formatPct(v),
};

export default function NeighboursCard({ row }: { row: Suburb }) {
  const { meta, suburbs } = useData();
  const view = useMemo(() => neighbourView(row, suburbs, meta), [row, suburbs, meta]);
  const takeaway = neighbourTakeaway(row, view);
  const range = priceRange(row, meta);
  const priceN = view.metrics.find((m) => m.metric === 'price')?.values.length ?? 0;
  const st = dotStyle(row.segment);

  return (
    <ChartCard
      title="How does it compare with suburbs nearby?"
      derived={`Derived: straight-line distance between suburb points (haversine), same dwelling type within ${NEIGHBOUR_KM} km. Suburbs placed at a rural centroid are left out.`}
      takeaway={takeaway}
      how={{
        sentence: `Each row is one measure on its own scale. Dots are suburbs of the same type within ${NEIGHBOUR_KM} km, the ink tick is their median, and the large dot is ${titleCase(row.suburb)}. On the price row the band is the middle half of this suburb's own sales.`,
        example: 'a large dot left of the tick on the price row means cheaper than most of its neighbours.',
      }}
      rows={priceN}
      hidden={view.reason ?? undefined}
      table={() => (
        <VirtualTable
          label={`Suburbs within ${NEIGHBOUR_KM} km of ${row.suburb}`}
          rows={view.neighbours}
          rowKey={(n) => n.row.id}
          columns={[
            { header: 'Suburb', cell: (n) => titleCase(n.row.suburb) },
            { header: 'Distance', numeric: true, cell: (n) => `${formatDecimal(n.km)} km` },
            ...NB_METRICS.map((m) => ({
              header: LABEL[m],
              numeric: true,
              cell: (n: (typeof view.neighbours)[number]) => {
                const v = view.metrics.find((x) => x.metric === m)!.values.find((x) => x.id === n.row.id);
                return v ? FORMAT[m](v.value) : 'Not available';
              },
            })),
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const labelW = narrow ? 0 : 170;
        const rowH = narrow ? 64 : 50;
        const height = view.metrics.length * rowH + 30;
        const x0 = labelW + 10;
        const x1 = width - 10;
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Dot plot of ${row.suburb} against suburbs within ${NEIGHBOUR_KM} km. ${takeaway}`}>
            {view.metrics.map((m, i) => {
              const top = i * rowH + (narrow ? 20 : 4);
              const mid = top + (narrow ? 22 : rowH / 2);
              const vals = m.values.map((v) => v.value);
              const extra = [m.own, m.median, ...(m.metric === 'price' ? [range.low, range.high] : [])].filter((v): v is number => v !== null);
              const all = [...vals, ...extra];
              const label = (
                <text x={0} y={narrow ? top : mid} dominantBaseline="middle" fontSize={12} fontWeight={600} fill="var(--text)">
                  {LABEL[m.metric]}
                  <tspan fontWeight={400} fill="var(--muted)">{`  n=${formatInt(vals.length)}`}</tspan>
                </text>
              );
              if (all.length === 0 || vals.length === 0) {
                return (
                  <g key={m.metric}>
                    {label}
                    <text x={x0} y={mid} dominantBaseline="middle" className="tick">
                      No neighbours with this figure
                    </text>
                  </g>
                );
              }
              const lo = Math.min(...all);
              const hi = Math.max(...all);
              const log = (m.metric === 'price' || m.metric === 'rent') && lo > 0;
              const pad = log ? 1.04 : (hi - lo || Math.abs(hi) || 1) * 0.04;
              const scale = log ? scaleLog().domain([lo / pad, hi * pad]) : scaleLinear().domain([lo - pad, hi + pad]);
              scale.range([x0, x1]);
              return (
                <g key={m.metric}>
                  {label}
                  <line x1={x0} x2={x1} y1={mid} y2={mid} stroke="var(--line)" />
                  {m.metric === 'price' && range.low !== null && range.high !== null && (
                    <rect x={scale(range.low)} y={mid - 9} width={Math.max(2, scale(range.high) - scale(range.low))} height={18} fill="var(--ink-data-faint)" />
                  )}
                  {m.values.map((v) => (
                    <circle key={v.id} cx={scale(v.value)} cy={mid} r={4} fill={st.fill} fillOpacity={row.segment === 'unit' ? 0 : 0.45} stroke={st.stroke ?? 'none'} strokeWidth={st.strokeWidth} />
                  ))}
                  {m.median !== null && (
                    <g>
                      <line x1={scale(m.median)} x2={scale(m.median)} y1={mid - 13} y2={mid + 13} stroke="var(--text)" strokeWidth={2} />
                      {i === 0 && (
                        <text x={scale(m.median)} y={mid + 24} textAnchor="middle" className="tick">
                          median nearby
                        </text>
                      )}
                    </g>
                  )}
                  {m.own !== null && (
                    <circle data-current cx={scale(m.own)} cy={mid} r={6.5} fill="var(--loud)" stroke="var(--sheet)" strokeWidth={2} />
                  )}
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartCard>
  );
}
