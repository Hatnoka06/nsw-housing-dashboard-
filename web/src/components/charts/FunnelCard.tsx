// DERIVED: "Small samples swing wildly" (Addendum 4, chart 2), a funnel plot. Each suburb's
// figure against the sales behind it, with the bands its sample size alone (plus the real spread
// between suburbs) would allow. Outside the outer band is unusual; far out inside a wide band at
// a small n is what noise looks like, and those are labelled so.
import { scaleLinear, scaleLog } from 'd3-scale';
import { useMemo, useState } from 'react';
import { useCurrentSuburb } from '../../hooks/useCurrentSuburb';
import { useData } from '../../hooks/useData';
import { funnel, Z95, Z998, type FunnelMetric } from '../../lib/analysis/funnel';
import type { FilteredView } from '../../lib/filters';
import { formatInt, formatPct, titleCase } from '../../lib/format';
import { rowName } from '../../lib/insights';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { Mark, MarkKey } from './Mark';

const LABEL: Record<FunnelMetric, string> = { yield: 'Gross yield (before costs)', gain: 'Annual gain on resales' };

export default function FunnelCard({ view }: { view: FilteredView }) {
  const { meta } = useData();
  const [currentId] = useCurrentSuburb();
  const [metric, setMetric] = useState<FunnelMetric>('yield');
  const f = useMemo(() => funnel(view.rows, meta, metric), [view.rows, meta, metric]);
  const pts = f?.points ?? [];
  const out = pts.filter((p) => p.outside998).length;
  const takeaway = !f
    ? ''
    : `${formatInt(out)} of ${formatInt(pts.length)} suburbs sit outside the outer band: unusual even for their sample. The widest swings come from the smallest samples, which is why figures under n=${meta.thresholds.min_n} are not shown and small ones are never ranked.`;

  return (
    <ChartCard
      title="Small samples swing wildly"
      derived="Band = centre ± z·√(τ² + k/n): k from sampling (n), τ² the real spread between suburbs. See Method."
      takeaway={takeaway}
      how={{
        sentence:
          'Across is how many sales (or resale pairs) a figure rests on; up is the figure. The funnel is how far from the NSW centre a suburb could land by chance at that sample size, plus the real spread between suburbs: inner band 95%, outer 99.8%. It narrows to the right because bigger samples settle down.',
        example: 'a 7% yield on 25 sales can sit inside the band, while the same 7% on 600 sales would be outside it and genuinely unusual.',
      }}
      rows={pts.length}
      controls={
        <>
          <nav className="seg" aria-label="Figure">
            {(['yield', 'gain'] as const).map((k) => (
              <button key={k} type="button" className="btn" aria-pressed={metric === k} onClick={() => setMetric(k)}>
                {k === 'yield' ? 'Gross yield' : 'Resale gain'}
              </button>
            ))}
          </nav>
          <MarkKey />
        </>
      }
      table={() => (
        <VirtualTable
          label={`${LABEL[metric]} by sample size`}
          rows={[...pts].sort((a, b) => Math.abs(b.z) - Math.abs(a.z))}
          rowKey={(p) => p.row.id}
          columns={[
            { header: 'Suburb', cell: (p) => rowName(p.row) },
            { header: LABEL[metric], numeric: true, cell: (p) => formatPct(p.value, 2) },
            { header: 'n', numeric: true, cell: (p) => formatInt(p.n) },
            { header: 'Where', cell: (p) => (p.outside998 ? 'Outside the outer band' : p.outside95 ? 'Between the bands' : 'Inside') },
          ]}
        />
      )}
    >
      {(width) => {
        if (!f) return <svg data-chart width={width} height={10} />;
        const narrow = width < 560;
        const m = { top: 12, right: 12, bottom: 40, left: 52 };
        const height = narrow ? 320 : 400;
        const ns = pts.map((p) => p.n);
        const x = scaleLog()
          .domain([meta.thresholds.min_n, Math.max(...ns) * 1.1])
          .range([m.left, width - m.right]);
        const [lo0, hi0] = f.band(meta.thresholds.min_n, Z998);
        const vs = pts.map((p) => p.value);
        const y = scaleLinear()
          .domain([Math.min(lo0, ...vs), Math.max(hi0, ...vs)])
          .nice()
          .range([height - m.bottom, m.top]);
        const steps = Array.from({ length: 48 }, (_, i) => x.invert(m.left + ((width - m.right - m.left) * i) / 47));
        const curve = (z: number, side: 0 | 1) => steps.map((n, i) => `${i ? 'L' : 'M'}${x(n).toFixed(1)},${y(f.band(n, z)[side]).toFixed(1)}`).join('');
        const area = (z: number) => `${curve(z, 1)}L${[...steps].reverse().map((n) => `${x(n).toFixed(1)},${y(f.band(n, z)[0]).toFixed(1)}`).join('L')}Z`;
        const xt = [20, 50, 100, 200, 500, 1000, 2000].filter((v) => v <= x.domain()[1]!);
        const noiseIds = new Set(f.noise.map((p) => p.row.id));
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Funnel plot of ${LABEL[metric].toLowerCase()} against sample size. ${takeaway}`}>
            <path d={area(Z998)} fill="var(--ink-data-faint)" />
            <path d={area(Z95)} fill="var(--ink-data-faint)" />
            <path d={curve(Z998, 0)} fill="none" stroke="var(--text)" strokeDasharray="4 3" />
            <path d={curve(Z998, 1)} fill="none" stroke="var(--text)" strokeDasharray="4 3" />
            <line x1={m.left} x2={width - m.right} y1={y(f.centre)} y2={y(f.centre)} stroke="var(--text)" />
            {y.ticks(5).map((t) => (
              <text key={t} x={m.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                {formatPct(t, 0)}
              </text>
            ))}
            {xt.map((t) => (
              <text key={t} x={x(t)} y={height - m.bottom + 16} textAnchor="middle" className="tick">
                {t}
              </text>
            ))}
            <text x={width - m.right} y={height - 6} textAnchor="end" className="tick">
              Sales behind the figure, n (log scale)
            </text>
            <text x={width - m.right} y={y(f.centre) - 6} textAnchor="end" className="tick">
              NSW centre {formatPct(f.centre, 1)}
            </text>
            {pts.map((p) =>
              p.row.id === currentId ? null : (
                <Mark key={p.row.id} x={x(p.n)} y={y(p.value)} segment={p.row.segment} r={narrow ? 2 : 2.5} faint={!p.outside998 && !noiseIds.has(p.row.id)} title={`${rowName(p.row)}: ${formatPct(p.value, 2)}, n=${formatInt(p.n)}`} />
              ),
            )}
            {pts
              .filter((p) => p.row.id === currentId)
              .map((p) => (
                <Mark key="cur" current x={x(p.n)} y={y(p.value)} segment={p.row.segment} />
              ))}
            {f.noise.map((p, i) => {
              const px = x(p.n);
              const py = y(p.value);
              const up = p.value > f.centre;
              return (
                <g key={p.row.id}>
                  <line x1={px} y1={py} x2={px + 18} y2={py + (up ? -10 - i * 14 : 10 + i * 14)} stroke="var(--text)" />
                  <text x={px + 20} y={py + (up ? -12 - i * 14 : 14 + i * 14)} fontSize={11} fill="var(--text)" stroke="var(--sheet)" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
                    {titleCase(p.row.suburb)}, n={p.n}: small sample, likely noise
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartCard>
  );
}
