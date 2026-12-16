// DERIVED: "Data coverage" (Addendum 4, chart 9), on the Method page. Bars: how many rows sit in
// each evidence band for the typical price (in the survey-line grammar: solid, dashed, dotted),
// and how many drop out of the rankings for each reason. Reasons overlap.
import { useEffect, useId, useMemo } from 'react';
import { needSuburbs } from '../../lib/needSuburbs';
import { useData } from '../../hooks/useData';
import { BANDS, coverage, type Band } from '../../lib/analysis/coverage';
import { formatInt, formatPct } from '../../lib/format';
import { RELIABILITY } from '../../lib/constants';
import { ChartCard } from './ChartCard';
import { Hatch, Skeleton } from './kit';

const DASH: Record<Band, string | undefined> = { High: undefined, Medium: '6 3', Low: '1.5 3', 'Not shown': '1.5 3' };

/** Its height on phones and wider, held while the rows load (the Method page uses the same). */
const COVERAGE_HEIGHT = [720, 501] as const;

export default function CoverageCard() {
  const { meta, suburbs } = useData();
  const c = useMemo(() => coverage(suburbs, meta), [suburbs, meta]);
  const hatch = `cov-${useId().replace(/:/g, '')}`;
  // On the method page the suburb rows load only when this chart comes near.
  useEffect(() => {
    if (suburbs.length === 0) needSuburbs();
  }, [suburbs.length]);
  if (suburbs.length === 0) {
    return <Skeleton height={COVERAGE_HEIGHT} label="Loading the suburb rows…" />;
  }
  const shown = c.total - c.bands['Not shown'];
  const takeaway = `${formatInt(shown)} of ${formatInt(c.total)} suburb and type rows (${formatPct(shown / c.total, 0)}) have enough sales to show a typical price; ${formatInt(c.bands.High)} of them have high evidence.`;
  const bars: { label: string; count: number; band?: Band }[] = [
    ...BANDS.map((b) => ({ label: b === 'Not shown' ? `Not shown (fewer than ${meta.thresholds.min_n} sales)` : `${b} evidence`, count: c.bands[b], band: b })),
    ...c.reasons.filter((r) => r.key !== 'thin-price').map((r) => ({ label: r.label, count: r.count })),
  ];
  return (
    <ChartCard
      title="How much of NSW the data covers"
      derived="Counts of suburb and dwelling type rows in the published data."
      takeaway={takeaway}
      how={{
        sentence: `The first four bars split every row by the evidence behind its typical price: high is ${formatInt(RELIABILITY.high)} or more sales, medium ${formatInt(RELIABILITY.medium)} or more, low fewer or flagged. The bars below count why rows drop out of rankings or the map; a row can have more than one reason.`,
        example: `${formatInt(c.bands['Not shown'])} rows have too few sales, so they are listed without a price and never ranked.`,
      }}
      rows={c.total}
      table={() => (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Group</th>
              <th scope="col" className="num">Rows</th>
              <th scope="col" className="num">Share</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.label}>
                <th scope="row">{b.label}</th>
                <td className="num">{formatInt(b.count)}</td>
                <td className="num">{formatPct(b.count / c.total, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const labelW = narrow ? 0 : Math.min(300, width * 0.42);
        const rowH = narrow ? 46 : 30;
        const gap = 18;
        const right = 56;
        const height = bars.length * rowH + gap + 8;
        const max = Math.max(...bars.map((b) => b.count));
        const bw = (n: number) => ((width - labelW - right) * n) / max;
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Bars of rows by evidence and by reason. ${takeaway}`}>
            <Hatch id={hatch} />
            {bars.map((b, i) => {
              const y = i * rowH + (i >= BANDS.length ? gap : 0) + 4;
              const barY = narrow ? y + 18 : y + 4;
              const h = narrow ? 16 : rowH - 10;
              return (
                <g key={b.label}>
                  <text x={narrow ? 0 : labelW - 10} y={narrow ? y + 11 : barY + h / 2} textAnchor={narrow ? 'start' : 'end'} dominantBaseline="middle" className="tick">
                    {b.label}
                  </text>
                  {b.band === 'Not shown' ? (
                    <rect x={labelW} y={barY} width={bw(b.count)} height={h} fill={`url(#${hatch})`} stroke="var(--ink-data)" strokeDasharray="1.5 3" />
                  ) : (
                    <rect x={labelW} y={barY} width={bw(b.count)} height={h} fill={b.band ? 'var(--ink-data)' : 'var(--ink-data-soft)'} rx={1} />
                  )}
                  {b.band && b.band !== 'Not shown' && (
                    <line x1={labelW} x2={labelW + bw(b.count)} y1={barY + h + 3} y2={barY + h + 3} stroke="var(--text)" strokeWidth={b.band === 'High' ? 2 : 1.5} strokeDasharray={DASH[b.band]} />
                  )}
                  <text x={labelW + bw(b.count) + 6} y={barY + h / 2} dominantBaseline="middle" className="tick" fill="var(--text)">
                    {formatInt(b.count)}
                  </text>
                </g>
              );
            })}
            <line x1={0} x2={width} y1={BANDS.length * rowH + gap / 2 + 4} y2={BANDS.length * rowH + gap / 2 + 4} stroke="var(--line)" />
          </svg>
        );
      }}
    </ChartCard>
  );
}
