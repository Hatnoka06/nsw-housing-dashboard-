// DERIVED: "Price vs rent, with yield lines" (Addendum 4, chart 1). Typical price (log) against
// typical weekly rent, with straight lines at 2%, 3%, 4% and 5% gross yield before costs. Yield
// becomes geometry: a suburb above the 4% line earns more than 4% before costs.
import { scaleLinear, scaleLog } from 'd3-scale';
import { useMemo } from 'react';
import { useCurrentSuburb } from '../../hooks/useCurrentSuburb';
import { useData } from '../../hooks/useData';
import { ISOLINES, priceRentPoints, rentAtYield, shareAbove } from '../../lib/analysis/isolines';
import type { FilteredView } from '../../lib/filters';
import { formatAud, formatInt, formatPct, formatPrice } from '../../lib/format';
import { rowName } from '../../lib/insights';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { Mark, MarkKey } from './Mark';

export default function IsolinesCard({ view }: { view: FilteredView }) {
  const { meta } = useData();
  const [currentId] = useCurrentSuburb();
  const pts = useMemo(() => priceRentPoints(view.rows, meta), [view.rows, meta]);
  const bands = ISOLINES.map((y) => shareAbove(pts, y));
  // The band holding the most suburbs.
  const counts = [1 - bands[0]!, ...ISOLINES.map((_, i) => (i < ISOLINES.length - 1 ? bands[i]! - bands[i + 1]! : bands[i]!))];
  const top = counts.indexOf(Math.max(...counts));
  const bandText = top === 0 ? 'below the 2% line' : top === ISOLINES.length ? 'above the 5% line' : `between the ${formatPct(ISOLINES[top - 1]!, 0)} and ${formatPct(ISOLINES[top]!, 0)} lines`;
  const takeaway = `${formatPct(bands[2]!, 0)} of these ${formatInt(pts.length)} suburbs earn more than 4% gross yield before costs; most sit ${bandText}.`;

  return (
    <ChartCard
      title="Price against rent, with yield lines"
      derived="Gross yield before costs = 52 × weekly rent ÷ price; each line is one yield."
      takeaway={takeaway}
      how={{
        sentence:
          'Each mark is a suburb: across is its typical price (each step multiplies it), up is its typical weekly rent. The straight lines join every price and rent that give the same gross yield before costs. A suburb above a line earns more than that yield.',
        example: 'a suburb just above the 4% line at $600k has a rent a little over $460 a week.',
      }}
      rows={pts.length}
      controls={<MarkKey extra={[{ key: 'faint', label: 'Faint: yield not ranked', swatch: <circle cx={7} cy={7} r={4} fill="var(--ink-data)" opacity={0.3} /> }]} />}
      table={() => (
        <VirtualTable
          label="Price, rent and implied yield"
          rows={[...pts].sort((a, b) => b.impliedYield - a.impliedYield)}
          rowKey={(p) => p.row.id}
          columns={[
            { header: 'Suburb', cell: (p) => rowName(p.row) },
            { header: 'Typical price', numeric: true, cell: (p) => formatPrice(p.price) },
            { header: 'Weekly rent', numeric: true, cell: (p) => formatAud(p.rent) },
            { header: 'Gross yield (before costs)', numeric: true, cell: (p) => formatPct(p.impliedYield, 2) },
            { header: 'n', numeric: true, cell: (p) => formatInt(p.n) },
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const m = { top: 12, right: narrow ? 30 : 44, bottom: 40, left: 52 };
        const height = narrow ? 320 : 420;
        const px = pts.map((p) => p.price);
        const rx = pts.map((p) => p.rent);
        const x = scaleLog()
          .domain([Math.min(...px) * 0.9, Math.max(...px) * 1.1])
          .range([m.left, width - m.right]);
        const y = scaleLinear()
          .domain([0, Math.max(...rx) * 1.05])
          .nice()
          .range([height - m.bottom, m.top]);
        const [x0, x1] = x.domain() as [number, number];
        const xt = [200_000, 500_000, 1_000_000, 2_000_000, 5_000_000].filter((v) => v >= x0 && v <= x1);
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Scatter of typical price against weekly rent with yield lines. ${takeaway}`}>
            {y.ticks(5).map((t) => (
              <g key={t}>
                <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                <text x={m.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                  ${t}
                </text>
              </g>
            ))}
            {xt.map((t) => (
              <text key={t} x={x(t)} y={height - m.bottom + 16} textAnchor="middle" className="tick">
                {formatPrice(t)}
              </text>
            ))}
            <text x={width - m.right} y={height - 6} textAnchor="end" className="tick">
              Typical price (log scale)
            </text>
            <text x={m.left + 4} y={m.top + 10} className="tick">
              Weekly rent
            </text>
            {ISOLINES.map((yl) => {
              // Clip each line to the plot.
              const ymax = y.domain()[1]!;
              const xEnd = Math.min(x1, (ymax * 52) / yl);
              const xs = x(x0);
              const xe = x(xEnd);
              return (
                <g key={yl}>
                  <line x1={xs} y1={y(rentAtYield(x0, yl))} x2={xe} y2={y(rentAtYield(xEnd, yl))} stroke="var(--text)" strokeWidth={1} strokeDasharray={yl === 0.04 ? undefined : '4 3'} />
                  <text x={xe + 3} y={y(rentAtYield(xEnd, yl))} dominantBaseline="middle" fontSize={11} fontWeight={700} fill="var(--text)">
                    {formatPct(yl, 0)}
                  </text>
                </g>
              );
            })}
            {pts.map((p) =>
              p.row.id === currentId ? null : (
                <Mark key={p.row.id} x={x(p.price)} y={y(p.rent)} segment={p.segment} r={narrow ? 2.2 : 2.8} faint={!p.rankable} title={`${rowName(p.row)}: ${formatPrice(p.price)}, ${formatAud(p.rent)} a week, ${formatPct(p.impliedYield, 1)} (n=${formatInt(p.n)})`} />
              ),
            )}
            {pts
              .filter((p) => p.row.id === currentId)
              .map((p) => (
                <Mark key="current" current x={x(p.price)} y={y(p.rent)} segment={p.segment} r={3} title={`${rowName(p.row)}: ${formatPct(p.impliedYield, 1)} (n=${formatInt(p.n)})`} />
              ))}
          </svg>
        );
      }}
    </ChartCard>
  );
}
