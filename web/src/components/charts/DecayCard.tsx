// DERIVED: "How far you go for your budget" (Addendum 4, chart 3). Typical price against
// straight-line distance from the Sydney CBD, houses and units side by side on one price scale,
// with a descriptive LOESS line (not a forecast). The halving distance is claimed only when the fit
// supports it.
import { scaleLog, scaleSqrt } from 'd3-scale';
import { useMemo } from 'react';
import { useCurrentSuburb } from '../../hooks/useCurrentSuburb';
import { useData } from '../../hooks/useData';
import { decay, FIT_KM, MIN_R2, type DecayFacet } from '../../lib/analysis/decay';
import type { FilteredView } from '../../lib/filters';
import { formatInt, formatPrice } from '../../lib/format';
import { rowName } from '../../lib/insights';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { Mark } from './Mark';

const WORD = { house_urban: 'house', unit: 'unit', rural_house: 'rural home' } as const;

export function decaySentence(f: DecayFacet): string {
  if (f.points.length < 10) return `Too few ${WORD[f.segment]}s to say.`;
  return f.halfKm !== null
    ? `Typical ${WORD[f.segment]} price halves about every ${Math.round(f.halfKm)} km from the CBD (within ${FIT_KM} km).`
    : `No clear pattern for ${WORD[f.segment]}s: distance explains too little of the price within ${FIT_KM} km.`;
}

export default function DecayCard({ view }: { view: FilteredView }) {
  const { meta } = useData();
  const [currentId] = useCurrentSuburb();
  const facets = useMemo(() => decay(view.rows, meta), [view.rows, meta]);
  const all = facets.flatMap((f) => f.points);
  const takeaway = facets.map(decaySentence).join(' ');

  return (
    <ChartCard
      title="How far you go for your budget"
      derived={`Distance = straight line from the Sydney CBD (haversine). Line: LOESS, descriptive. Halving distance from a log-linear fit within ${FIT_KM} km, only if R² ≥ ${MIN_R2}.`}
      takeaway={takeaway}
      how={{
        sentence:
          'Each mark is a suburb: across is its straight-line distance from the Sydney CBD (spread out near the city), up is its typical price (each step doubles it). The line follows the typical price outwards; it describes these suburbs and is not a forecast. Rural homes and points placed at a rural centroid are left out.',
        example: 'if the house line drops from $2M at 10 km to $1M at 50 km, a house there costs about half as much.',
      }}
      rows={all.length}
      table={() => (
        <VirtualTable
          label="Distance from the CBD and typical price"
          rows={[...all].sort((a, b) => a.km - b.km)}
          rowKey={(p) => p.row.id}
          columns={[
            { header: 'Suburb', cell: (p) => rowName(p.row) },
            { header: 'Km from CBD', numeric: true, cell: (p) => formatInt(Math.round(p.km)) },
            { header: 'Typical price', numeric: true, cell: (p) => formatPrice(p.price) },
            { header: 'n', numeric: true, cell: (p) => formatInt(p.n) },
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 640;
        const cols = narrow ? 1 : 2;
        const gap = 24;
        const fw = (width - gap * (cols - 1)) / cols;
        const fh = narrow ? 240 : 320;
        const height = (narrow ? 2 : 1) * (fh + 28);
        const m = { top: 8, right: 10, bottom: 34, left: 50 };
        const prices = all.map((p) => p.price);
        const y = scaleLog()
          .domain([Math.min(...prices) * 0.9, Math.max(...prices) * 1.1])
          .range([fh - m.bottom, m.top]);
        const maxKm = Math.max(...all.map((p) => p.km));
        const yt = [200_000, 500_000, 1_000_000, 2_000_000, 5_000_000].filter((v) => v >= y.domain()[0]! && v <= y.domain()[1]!);
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Typical price against distance from the Sydney CBD, houses and units. ${takeaway}`}>
            {facets.map((f, i) => {
              const ox = narrow ? 0 : i * (fw + gap);
              const oy = narrow ? i * (fh + 28) : 0;
              const x = scaleSqrt().domain([0, maxKm]).range([m.left, fw - m.right]);
              const xt = [0, 10, 50, 100, 250, 500, 800].filter((v) => v <= maxKm);
              return (
                <g key={f.segment} transform={`translate(${ox},${oy + 20})`}>
                  <text x={m.left} y={-6} fontSize={12} fontWeight={700} fill="var(--text)">
                    {f.segment === 'unit' ? 'Units' : 'Houses'} · n={formatInt(f.points.length)}
                  </text>
                  {yt.map((t) => (
                    <g key={t}>
                      <line x1={m.left} x2={fw - m.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                      <text x={m.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                        {/* Short tick labels ($500k, $1M) fit the facet's margin; the table has full figures. */}
                        {t >= 1_000_000 ? `$${t / 1_000_000}M` : `$${t / 1000}k`}
                      </text>
                    </g>
                  ))}
                  {xt.map((t) => (
                    <text key={t} x={x(t)} y={fh - m.bottom + 16} textAnchor="middle" className="tick">
                      {t}
                    </text>
                  ))}
                  <text x={fw - m.right} y={fh - 4} textAnchor="end" className="tick">
                    km from the CBD
                  </text>
                  {f.points.map((p) =>
                    p.row.id === currentId ? null : <Mark key={p.row.id} x={x(p.km)} y={y(p.price)} segment={p.row.segment} r={narrow ? 1.8 : 2.2} faint title={`${rowName(p.row)}: ${Math.round(p.km)} km, ${formatPrice(p.price)} (n=${formatInt(p.n)})`} />,
                  )}
                  {f.curve.length > 1 && (
                    <path d={f.curve.map(([k, v], j) => `${j ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join('')} fill="none" stroke="var(--text)" strokeWidth={2} />
                  )}
                  {f.points
                    .filter((p) => p.row.id === currentId)
                    .map((p) => (
                      <Mark key="cur" current x={x(p.km)} y={y(p.price)} segment={p.row.segment} />
                    ))}
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartCard>
  );
}
