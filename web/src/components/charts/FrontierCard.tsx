// "Yield or growth? The best of both" (Addendum 4, chart 4). Gross yield before costs against
// annual gain on resales; the suburbs no other high-reliability suburb beats on both are joined
// by a thin frontier line. Only high-reliability figures are eligible; the rest are faint and
// never on the frontier. Within the budget when one is set.
import { scaleLinear } from 'd3-scale';
import { useMemo } from 'react';
import { useCurrentSuburb } from '../../hooks/useCurrentSuburb';
import { useData } from '../../hooks/useData';
import { frontier, frontierPoints } from '../../lib/analysis/frontier';
import type { FilteredView, Filters } from '../../lib/filters';
import { formatInt, formatPct, formatPrice, titleCase } from '../../lib/format';
import { rowName, spreadLabels } from '../../lib/insights';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { Mark, MarkKey } from './Mark';

export default function FrontierCard({ view, filters }: { view: FilteredView; filters: Filters }) {
  const { meta } = useData();
  const [currentId] = useCurrentSuburb();
  const pts = useMemo(() => frontierPoints(view.rows, meta, filters.budget), [view.rows, meta, filters.budget]);
  const front = useMemo(() => frontier(pts), [pts]);
  const eligible = pts.filter((p) => p.eligible).length;
  const scope = filters.budget === null ? '' : ` under ${formatPrice(filters.budget)}`;
  const names = front.slice(0, 4).map((p) => titleCase(p.row.suburb));
  const takeaway =
    front.length === 0
      ? `No suburb${scope} has high-reliability figures for both yield and resale gain.`
      : `${formatInt(front.length)} of ${formatInt(eligible)} high-reliability suburbs${scope} are not beaten on both yield and gain by any other: ${names.join(', ')}${front.length > 4 ? ' and more' : ''}.`;
  const onFront = new Set(front.map((p) => p.row.id));

  return (
    <ChartCard
      title="Yield or growth? The best of both"
      takeaway={takeaway}
      how={{
        sentence:
          'Across is gross yield before costs, up is the typical annual gain on resales. The line joins the suburbs that no other suburb beats on both at once: moving along it trades yield for growth. Only figures with high reliability (100 or more resale pairs, rank eligible) can be on it; the rest are faint.',
        example: 'a suburb on the line at 5% yield and 6% gain has no rival with more of both.',
      }}
      rows={pts.length}
      hidden={`${formatInt(pts.length - eligible)} faint: not high reliability, never on the frontier.`}
      controls={<MarkKey extra={[{ key: 'line', label: 'Frontier', swatch: <line x1={0} x2={14} y1={7} y2={7} stroke="var(--text)" strokeWidth={1.5} /> }]} />}
      table={() => (
        <VirtualTable
          label="Frontier suburbs"
          rows={[...pts].sort((a, b) => Number(onFront.has(b.row.id)) - Number(onFront.has(a.row.id)) || b.yield - a.yield)}
          rowKey={(p) => p.row.id}
          columns={[
            { header: 'Suburb', cell: (p) => rowName(p.row) },
            { header: 'Gross yield (before costs)', numeric: true, cell: (p) => formatPct(p.yield, 2) },
            { header: 'Annual gain on resales', numeric: true, cell: (p) => formatPct(p.gain, 1) },
            { header: 'Resale pairs (n)', numeric: true, cell: (p) => formatInt(p.row.n_pairs) },
            { header: 'On the frontier', cell: (p) => (onFront.has(p.row.id) ? 'Yes' : p.eligible ? 'No' : 'Not eligible') },
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const m = { top: 28, right: narrow ? 16 : 96, bottom: 40, left: 48 };
        const height = narrow ? 320 : 400;
        const x = scaleLinear()
          .domain([Math.min(...pts.map((p) => p.yield)), Math.max(...pts.map((p) => p.yield))])
          .nice()
          .range([m.left, width - m.right]);
        const y = scaleLinear()
          .domain([Math.min(0, ...pts.map((p) => p.gain)), Math.max(...pts.map((p) => p.gain))])
          .nice()
          .range([height - m.bottom, m.top]);
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Scatter of gross yield against resale gain with the frontier. ${takeaway}`}>
            {y.ticks(5).map((t) => (
              <g key={t}>
                <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--text)' : 'var(--line)'} />
                <text x={m.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                  {formatPct(t, 0)}
                </text>
              </g>
            ))}
            {x.ticks(narrow ? 4 : 6).map((t) => (
              <text key={t} x={x(t)} y={height - m.bottom + 16} textAnchor="middle" className="tick">
                {formatPct(t, 0)}
              </text>
            ))}
            <text x={width - m.right} y={height - 6} textAnchor="end" className="tick">
              Gross yield, before costs
            </text>
            <text x={m.left - 40} y={12} className="tick">
              Annual gain on resales
            </text>
            {pts.map((p) =>
              p.row.id === currentId ? null : <Mark key={p.row.id} x={x(p.yield)} y={y(p.gain)} segment={p.row.segment} r={onFront.has(p.row.id) ? 3.5 : 2.4} faint={!p.eligible} title={`${rowName(p.row)}: ${formatPct(p.yield, 1)} yield, ${formatPct(p.gain, 1)} gain (n=${formatInt(p.row.n_pairs)})`} />,
            )}
            {front.length > 1 && <path d={front.map((p, i) => `${i ? 'L' : 'M'}${x(p.yield).toFixed(1)},${y(p.gain).toFixed(1)}`).join('')} fill="none" stroke="var(--text)" strokeWidth={1.5} />}
            {(() => {
              // Frontier names, spread so none overlap, joined to their dots by a leader.
              const named = front.slice(-(narrow ? 3 : 6)).sort((a, b) => b.gain - a.gain);
              const ys = spreadLabels(
                named.map((p) => y(p.gain)),
                13,
                m.top,
                height - m.bottom,
              );
              const lx = narrow ? null : width - m.right + 6;
              return named.map((p, i) => {
                const px = x(p.yield);
                const py = y(p.gain);
                // On a narrow chart a label near the right edge sits to the left of its dot, so it is never cut.
                const flip = lx === null && px > width * 0.6;
                const tx = lx ?? (flip ? px - 6 : px + 6);
                const ty = lx === null ? py - 6 : ys[i]!;
                return (
                  <g key={p.row.id}>
                    {lx !== null && <line x1={px + 3} y1={py} x2={tx - 2} y2={ty} stroke="var(--line-strong)" />}
                    <text x={tx} y={ty} textAnchor={flip ? 'end' : 'start'} dominantBaseline="middle" fontSize={11} fill="var(--text)" stroke="var(--sheet)" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
                      {titleCase(p.row.suburb)}
                    </text>
                  </g>
                );
              });
            })()}
            {pts
              .filter((p) => p.row.id === currentId)
              .map((p) => (
                <Mark key="cur" current x={x(p.yield)} y={y(p.gain)} segment={p.row.segment} />
              ))}
          </svg>
        );
      }}
    </ChartCard>
  );
}
