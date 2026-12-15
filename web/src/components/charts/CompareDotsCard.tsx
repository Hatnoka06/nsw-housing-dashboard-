// COMPARE (brief §8.4): aligned dot plots, one row per metric on a scale shared by every suburb,
// suburbs as lettered A–D marks (● ○ ■ □, harbour ink; A, the first chosen, is the loud one),
// n beside every value, "best" marked only on directional measures. Then the difference from A.
import { scaleLinear } from 'd3-scale';
import { useMemo } from 'react';
import { CMP_BEST, CMP_LABEL, CMP_POINTS, compareRows, compareTakeaway, type CmpMetric } from '../../lib/analysis/compareView';
import { useData } from '../../hooks/useData';
import { SEGMENT_SHORT } from '../../lib/constants';
import { formatAud, formatDecimal, formatInt, formatPct, formatPrice, titleCase } from '../../lib/format';
import type { Suburb } from '../../types/data';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';

export const CMP_FORMAT: Record<CmpMetric, (v: number) => string> = {
  price: formatPrice,
  rent: (v) => `${formatAud(v)}/wk`,
  yield: (v) => formatPct(v, 2),
  ratio: formatDecimal,
  gain: (v) => formatPct(v),
};

/** A–D marks: shape carries identity; A is loud because it is the suburb chosen first. */
export function LetterMark({ i, x, y, r = 7 }: { i: number; x: number; y: number; r?: number }) {
  const stroke = 'var(--ink-data)';
  if (i === 0) return <circle data-current cx={x} cy={y} r={r} fill="var(--loud)" stroke="var(--text)" strokeWidth={1} />;
  if (i === 1) return <circle cx={x} cy={y} r={r - 0.75} fill="var(--sheet)" stroke={stroke} strokeWidth={2} />;
  if (i === 2) return <rect x={x - r + 1} y={y - r + 1} width={2 * r - 2} height={2 * r - 2} fill={stroke} />;
  return <rect x={x - r + 1.75} y={y - r + 1.75} width={2 * r - 3.5} height={2 * r - 3.5} fill="var(--sheet)" stroke={stroke} strokeWidth={2} />;
}

const SHAPE = ['●', '○', '■', '□'];

function diffText(metric: CmpMetric, d: number): string {
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  return CMP_POINTS[metric] ? `${sign}${formatDecimal(Math.abs(d) * 100)} pts` : `${sign}${formatPct(Math.abs(d), 0)}`;
}

export default function CompareDotsCard({ rows }: { rows: Suburb[] }) {
  const { meta } = useData();
  const table = useMemo(() => compareRows(rows, meta), [rows, meta]);
  const takeaway = compareTakeaway(rows, table);
  const names = rows.map((r, i) => `${'ABCD'[i]} ${titleCase(r.suburb)} (${SEGMENT_SHORT[r.segment].toLowerCase()})`);

  return (
    <ChartCard
      title="How do they compare?"
      takeaway={takeaway}
      how={{
        sentence:
          'Each row is one measure with its own scale, shared by every suburb, so marks in a row can be compared directly. A is the loud filled dot, B an open ring, C a filled square and D an open square. Best is marked only where one end is better for a buyer (price, yield and gain).',
        example: 'on the price row, the mark furthest left is the cheapest; under each row every value is listed with its sample size n.',
      }}
      rows={rows.length}
      minRows={2}
      controls={
        <ul className="cmp-key" aria-label="Key">
          {names.map((n, i) => (
            <li key={n}>
              <svg width={16} height={16} aria-hidden="true">
                <LetterMark i={i} x={8} y={8} r={6} />
              </svg>
              {n}
            </li>
          ))}
        </ul>
      }
      table={() => (
        <VirtualTable
          label="Suburbs compared"
          rows={table}
          rowKey={(r) => r.metric}
          columns={[
            { header: 'Measure', cell: (r) => CMP_LABEL[r.metric] },
            ...rows.map((_, i) => ({
              header: names[i]!,
              numeric: true,
              cell: (r: (typeof table)[number]) => {
                const c = r.cells[i]!;
                return c.value === null ? (c.reason ?? 'Not available') : `${CMP_FORMAT[r.metric](c.value)} (n=${formatInt(c.n ?? 0)})${r.best.includes(c.letter) ? ' best' : ''}`;
              },
            })),
          ]}
        />
      )}
      below={<DiffBlock table={table} names={names} />}
    >
      {(width) => {
        const pad = 22;
        // On narrow screens the values under each row wrap to two per line.
        const perLine = width < 640 ? 2 : 4;
        const valueLines = Math.ceil(rows.length / perLine);
        const rowH = 78 + valueLines * 16;
        const height = table.length * rowH + 4;
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Aligned dot plots of ${names.join(', ')}. ${takeaway}`}>
            {table.map((r, ri) => {
              const top = ri * rowH;
              const axisY = top + 42;
              const label = (
                <text x={0} y={top + 12} fontSize={12} fontWeight={650} fill="var(--text)">
                  {CMP_LABEL[r.metric]}
                  {CMP_BEST[r.metric] && <tspan fontWeight={400} fill="var(--muted)">{CMP_BEST[r.metric] === 'min' ? '  lower is better for a buyer' : '  higher is better'}</tspan>}
                </text>
              );
              const valueLine = (
                <text x={0} y={axisY + 34} fontSize={11.5} fill="var(--text)">
                  {r.cells.map((c, i) => (
                    <tspan key={c.letter} x={i % perLine === 0 ? 0 : undefined} dy={i % perLine === 0 && i > 0 ? 16 : undefined} dx={i % perLine === 0 ? undefined : 14}>
                      <tspan fontWeight={650}>{`${SHAPE[i]} ${c.letter} `}</tspan>
                      {c.value === null ? (
                        <tspan fill="var(--muted)">not shown</tspan>
                      ) : (
                        <>
                          {CMP_FORMAT[r.metric](c.value)}
                          <tspan fill="var(--muted)">{` n=${formatInt(c.n ?? 0)}`}</tspan>
                          {r.best.includes(c.letter) && <tspan fontWeight={700}>{' best'}</tspan>}
                        </>
                      )}
                    </tspan>
                  ))}
                </text>
              );
              if (!r.domain) {
                return (
                  <g key={r.metric}>
                    {label}
                    <text x={0} y={axisY + 4} className="tick">
                      No suburb here has this figure
                    </text>
                    {valueLine}
                  </g>
                );
              }
              const [lo, hi] = r.domain;
              const span = hi - lo || Math.abs(hi) * 0.1 || 1;
              const x = scaleLinear()
                .domain([lo - span * 0.12, hi + span * 0.12])
                .range([pad, width - pad]);
              // Marks that land on top of each other step up so every letter stays readable.
              const placed: { px: number; lift: number }[] = [];
              return (
                <g key={r.metric}>
                  {label}
                  <line x1={pad} x2={width - pad} y1={axisY} y2={axisY} stroke="var(--line)" strokeWidth={1.5} />
                  {r.cells.map((c, i) => {
                    if (c.value === null) return null;
                    const px = x(c.value);
                    const lift = placed.filter((p) => Math.abs(p.px - px) < 16).length;
                    placed.push({ px, lift });
                    const y = axisY - lift * 15;
                    const best = r.best.includes(c.letter);
                    return (
                      <g key={c.letter}>
                        {best && <circle cx={px} cy={y} r={11} fill="none" stroke="var(--text)" strokeWidth={1} strokeDasharray="2 2" />}
                        <LetterMark i={i} x={px} y={y} />
                        {/* A lifted mark is labelled beside itself; the rest under the axis. */}
                        <text
                          x={lift ? px + 11 : px}
                          y={lift ? y + 4 : axisY + 18}
                          textAnchor={lift ? 'start' : 'middle'}
                          fontSize={11}
                          fontWeight={700}
                          fill="var(--text)"
                        >
                          {c.letter}
                        </text>
                      </g>
                    );
                  })}
                  {valueLine}
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartCard>
  );
}

/** Difference from A as diverging bars: per cent for money and ratios, percentage points for rates. */
function DiffBlock({ table, names }: { table: ReturnType<typeof compareRows>; names: string[] }) {
  if (names.length < 2) return null;
  const rows = table.flatMap((r) => r.diffs.map((d) => ({ metric: r.metric, ...d })));
  return (
    <section className="cmp-diff mt-5" aria-labelledby="cmp-diff-title">
      <h3 id="cmp-diff-title">Difference from {names[0]}</h3>
      <p className="mt-1 text-sm text-muted">Per cent for prices, rents and price to rent; percentage points for yield and gain. Bars right of the line are higher than A.</p>
      <div className="mt-3 grid gap-x-8 gap-y-4 lg:grid-cols-2">
        {table.map((r) => {
          const ds = rows.filter((d) => d.metric === r.metric);
          const max = Math.max(1e-9, ...ds.map((d) => Math.abs(d.diff ?? 0)));
          return (
            <div key={r.metric}>
              <p className="text-sm font-semibold">{CMP_LABEL[r.metric]}</p>
              <ul className="mt-1 grid gap-1">
                {ds.map((d) => (
                  <li key={d.letter} className="cmp-diff-row">
                    <span className="code text-xs">{d.letter}</span>
                    <span className="cmp-diff-track" aria-hidden="true">
                      {d.diff !== null && (
                        <span
                          className={`cmp-diff-bar ${d.diff < 0 ? 'is-neg' : ''}`}
                          style={{ width: `${(Math.abs(d.diff) / max) * 50}%`, [d.diff < 0 ? 'right' : 'left']: '50%' }}
                        />
                      )}
                    </span>
                    <span className="text-sm tabular-nums">{d.diff === null ? 'Not comparable' : diffText(r.metric, d.diff)}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
