// Rent vs buy: cumulative net cost of each choice by year (Addendum 1 §5, Addendum 2 §6).
// The gap between the two lines is filled in the diverging pair: solid ink where buying is
// ahead, hatched where renting is ahead, so direction never rests on colour. The break-even
// year carries the loud survey peg on the year axis. SCRUB THE YEARS: dragging along the chart
// (or the range under it) spreads the gap fill up to that year, and a label rides the cursor
// ("Year 9: buying $41k ahead"). Lines tween when an input changes; still when motion is off.
import { scaleLinear } from 'd3-scale';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatAud } from '../../lib/format';
import { easeOut, MS, useMotionOK } from '../../lib/motion';
import type { RvbYear } from '../../lib/rentVsBuy';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { GridLine, Hatch, Legend } from './kit';

const short = (v: number) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  return a >= 1_000_000 ? `${sign}$${(a / 1_000_000).toFixed(1)}M` : `${sign}$${Math.round(a / 1000)}k`;
};

/** "Year 9: buying $41k ahead", or a tie. Positive gap: buying ahead. */
export function yearSentence(y: RvbYear): string {
  const gap = y.rentNetCost - y.buyNetCost;
  if (y.year === 0) return 'Year 0: purchase day, before any rent or interest';
  if (Math.abs(gap) < 500) return `Year ${y.year}: about even`;
  return `Year ${y.year}: ${gap > 0 ? 'buying' : 'renting'} ${short(Math.abs(gap))} ahead`;
}

type Series = { buy: number[]; rent: number[] };

/** Tween the two lines from what is drawn to the new values; jump when motion is off or the horizon changes. */
function useTween(target: Series): Series {
  const ok = useMotionOK();
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (!ok || start.buy.length !== target.buy.length) {
      from.current = target;
      setShown(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / MS.slow);
      const k = easeOut(t);
      const mix = (a: number[], b: number[]) => b.map((v, i) => a[i]! + (v - a[i]!) * k);
      const next = { buy: mix(start.buy, target.buy), rent: mix(start.rent, target.rent) };
      from.current = next;
      setShown(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ok]);
  return shown;
}

/** Polygons between the lines, split where they cross; sign > 0 where buying is ahead. */
function gapPolygons(xs: number[], buy: number[], rent: number[]) {
  const out: { sign: number; pts: [number, number, number][] }[] = [];
  let cur: { sign: number; pts: [number, number, number][] } | null = null;
  const push = (sign: number, x: number, b: number, r: number) => {
    if (!cur || cur.sign !== sign) {
      cur = { sign, pts: [] };
      out.push(cur);
    }
    cur.pts.push([x, b, r]);
  };
  for (let i = 0; i < xs.length; i++) {
    const d = rent[i]! - buy[i]!;
    const s = d >= 0 ? 1 : -1;
    if (i > 0) {
      const dp = rent[i - 1]! - buy[i - 1]!;
      if (Math.sign(dp) !== 0 && Math.sign(d) !== 0 && Math.sign(dp) !== Math.sign(d)) {
        const t = dp / (dp - d);
        const x = xs[i - 1]! + (xs[i]! - xs[i - 1]!) * t;
        const v = buy[i - 1]! + (buy[i]! - buy[i - 1]!) * t;
        push(Math.sign(dp), x, v, v);
        cur = null;
        push(s, x, v, v);
      }
    }
    push(s, xs[i]!, buy[i]!, rent[i]!);
  }
  return out;
}

export default function RvbLinesCard({ years, breakEvenYear, horizon }: { years: RvbYear[]; breakEvenYear: number | null; horizon: number }) {
  const uid = useId().replace(/:/g, '');
  const target = useMemo<Series>(() => ({ buy: years.map((y) => y.buyNetCost), rent: years.map((y) => y.rentNetCost) }), [years]);
  const shown = useTween(target);
  const [scrub, setScrub] = useState<number | null>(null);
  const dragging = useRef(false);
  const final = years[years.length - 1]!;
  const gap = final.rentNetCost - final.buyNetCost;
  const scrubYear = scrub === null ? null : Math.max(0, Math.min(horizon, Math.round(scrub)));
  const scrubRow = scrubYear === null ? null : years[scrubYear]!;

  const takeaway =
    Math.abs(gap) < 1
      ? `After ${horizon} years the two choices cost about the same.`
      : `After ${horizon} years ${gap > 0 ? 'buying' : 'renting'} is ${formatAud(Math.abs(gap))} ahead. ${
          breakEvenYear === null ? 'Buying never catches up within the horizon.' : `Buying catches up in year ${breakEvenYear}.`
        }`;

  return (
    <ChartCard
      title="Cumulative net cost, year by year"
      takeaway={takeaway}
      how={{
        sentence:
          'Each line adds up what a choice has cost by that year, after what it gives back: equity and any change in the home\'s value for buying, the return on the money kept invested for renting. Lower is better. Solid fill means buying is ahead; hatched fill means renting is ahead. The peg on the year axis marks the first year buying has cost no more than renting.',
        example: 'if the hatched fill turns solid at year 7, renting is cheaper for the first six years and buying after that.',
      }}
      rows={years.length}
      minRows={2}
      controls={
        <Legend
          label="Lines"
          items={[
            { key: 'buy', label: 'Buying', colour: 'var(--ink-data)', shape: 'line' },
            { key: 'rent', label: 'Renting', colour: 'var(--ink-data-soft)', shape: 'line', dash: '6 3' },
          ]}
        />
      }
      table={() => (
        <VirtualTable
          label="Cumulative net cost by year"
          rows={years}
          rowKey={(y) => String(y.year)}
          columns={[
            { header: 'Year', numeric: true, cell: (y) => y.year },
            { header: 'Buying: net cost', numeric: true, cell: (y) => formatAud(y.buyNetCost) },
            { header: 'Renting: net cost', numeric: true, cell: (y) => formatAud(y.rentNetCost) },
            { header: 'Interest paid', numeric: true, cell: (y) => formatAud(y.interestPaid) },
            { header: 'Equity', numeric: true, cell: (y) => formatAud(y.equity) },
            { header: 'Rent paid', numeric: true, cell: (y) => formatAud(y.rentPaid) },
          ]}
        />
      )}
      below={
        <div className="scrub mt-3">
          <label htmlFor={`scrub-${uid}`} className="mono-label">
            Scrub the years
          </label>
          <input
            id={`scrub-${uid}`}
            type="range"
            className="scrub-input"
            min={0}
            max={horizon}
            step={1}
            value={scrubYear ?? horizon}
            aria-valuetext={yearSentence(years[scrubYear ?? horizon]!)}
            onChange={(e) => setScrub(Number(e.target.value))}
          />
          {/* Not a live region: it changes on every mouse move; the range's value text speaks for keyboards. */}
          <p className="code" data-testid="scrub-text">
            {yearSentence(scrubRow ?? final)}
          </p>
        </div>
      }
    >
      {(width) => {
        const narrow = width < 560;
        const m = { top: 28, right: narrow ? 8 : 72, bottom: 40, left: 52 };
        const height = narrow ? 280 : 340;
        const all = [...shown.buy, ...shown.rent, ...target.buy, ...target.rent, 0];
        const y = scaleLinear()
          .domain([Math.min(...all), Math.max(...all)])
          .nice(5)
          .range([height - m.bottom, m.top]);
        const x = scaleLinear().domain([0, horizon]).range([m.left, width - m.right]);
        const xs = years.map((r) => x(r.year));
        const line = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${xs[i]!.toFixed(1)},${y(v).toFixed(1)}`).join('');
        const polys = gapPolygons(xs, shown.buy, shown.rent);
        const clipW = scrub === null ? width : Math.max(0, x(Math.min(horizon, Math.max(0, scrub))) - m.left);
        const yearTicks = horizon <= 12 ? years.map((r) => r.year) : x.ticks(narrow ? 5 : 10).filter(Number.isInteger);
        const base = height - m.bottom;
        const pegX = breakEvenYear === null ? null : x(breakEvenYear);
        const toYear = (clientX: number, svg: SVGSVGElement) => x.invert(clientX - svg.getBoundingClientRect().left);
        const lastB = shown.buy[shown.buy.length - 1]!;
        const lastR = shown.rent[shown.rent.length - 1]!;
        // End labels never sit on top of each other.
        const [lbY, lrY] = Math.abs(y(lastB) - y(lastR)) < 14 ? (y(lastB) < y(lastR) ? [y(lastB) - 7, y(lastR) + 7] : [y(lastB) + 7, y(lastR) - 7]) : [y(lastB), y(lastR)];
        return (
          <svg
            data-chart
            width={width}
            height={height}
            role="img"
            aria-label={`Lines of cumulative net cost by year for buying and renting over ${horizon} years. ${takeaway} The data table lists every year.`}
            className="rvb-chart"
            style={{ touchAction: 'pan-y' }}
            onPointerDown={(e) => {
              dragging.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              setScrub(toYear(e.clientX, e.currentTarget));
            }}
            onPointerMove={(e) => {
              if (dragging.current || e.pointerType === 'mouse') setScrub(toYear(e.clientX, e.currentTarget));
            }}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse' && !dragging.current) setScrub(null);
            }}
          >
            <Hatch id={`h-${uid}`} colour="var(--ink-data-soft)" />
            <defs>
              <clipPath id={`c-${uid}`}>
                <rect x={m.left} y={0} width={clipW} height={height} />
              </clipPath>
            </defs>
            {y.ticks(5).map((t) => (
              <g key={t}>
                <GridLine x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} />
                <text x={m.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
                  {short(t)}
                </text>
              </g>
            ))}
            {y.domain()[0]! < 0 && <line x1={m.left} x2={width - m.right} y1={y(0)} y2={y(0)} stroke="var(--text)" strokeWidth={1} />}
            <g clipPath={`url(#c-${uid})`} className="rvb-gap">
              {polys.map((p, i) => (
                <path
                  key={i}
                  d={`M${p.pts.map(([px, b]) => `${px.toFixed(1)},${y(b).toFixed(1)}`).join('L')}L${[...p.pts]
                    .reverse()
                    .map(([px, , r]) => `${px.toFixed(1)},${y(r).toFixed(1)}`)
                    .join('L')}Z`}
                  fill={p.sign > 0 ? 'var(--ink-data)' : `url(#h-${uid})`}
                  fillOpacity={p.sign > 0 ? 0.22 : 1}
                />
              ))}
            </g>
            <path d={line(shown.rent)} fill="none" stroke="var(--ink-data-soft)" strokeWidth={2} strokeDasharray="6 3" />
            <path d={line(shown.buy)} fill="none" stroke="var(--ink-data)" strokeWidth={2} />
            {!narrow && (
              <>
                <text x={width - m.right + 6} y={lbY} dominantBaseline="middle" fontSize={12} fontWeight={700} fill="var(--text)">
                  Buying
                </text>
                <text x={width - m.right + 6} y={lrY} dominantBaseline="middle" fontSize={12} fill="var(--text)">
                  Renting
                </text>
              </>
            )}
            <line x1={m.left} x2={width - m.right} y1={base} y2={base} stroke="var(--text)" strokeWidth={1} />
            {yearTicks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={base} y2={base + 4} stroke="var(--text)" />
                <text x={x(t)} y={base + 16} textAnchor="middle" className="tick">
                  {t}
                </text>
              </g>
            ))}
            <text x={width - m.right} y={base + 32} textAnchor="end" className="tick">
              Years
            </text>
            {pegX !== null && (
              <g className="rvb-peg" aria-hidden="true">
                <line x1={pegX} x2={pegX} y1={m.top} y2={base} stroke="var(--loud-text)" strokeWidth={1} strokeDasharray="2 3" />
                <line x1={pegX} x2={pegX} y1={base - 14} y2={base + 2} stroke="var(--text)" strokeWidth={2} />
                <circle cx={pegX} cy={base - 18} r={5.5} fill="var(--loud)" stroke="var(--text)" strokeWidth={1.5} />
                <text
                  x={pegX > width - 140 ? pegX - 10 : pegX + 10}
                  y={m.top - 10}
                  textAnchor={pegX > width - 140 ? 'end' : 'start'}
                  fontSize={12}
                  fontWeight={700}
                  fill="var(--text)"
                >
                  Break even · year {breakEvenYear}
                </text>
              </g>
            )}
            {scrubRow && scrubYear !== null && (
              <g className="rvb-follow" aria-hidden="true" pointerEvents="none">
                <line x1={x(scrubYear)} x2={x(scrubYear)} y1={m.top} y2={base} stroke="var(--text)" strokeWidth={1} />
                <circle cx={x(scrubYear)} cy={y(scrubRow.buyNetCost)} r={4} fill="var(--ink-data)" stroke="var(--sheet)" strokeWidth={2} />
                <circle cx={x(scrubYear)} cy={y(scrubRow.rentNetCost)} r={4} fill="var(--sheet)" stroke="var(--ink-data-soft)" strokeWidth={2} />
                <text
                  x={x(scrubYear) > width / 2 ? x(scrubYear) - 8 : x(scrubYear) + 8}
                  y={m.top + 12}
                  textAnchor={x(scrubYear) > width / 2 ? 'end' : 'start'}
                  fontSize={12}
                  fontWeight={700}
                  fill="var(--text)"
                  stroke="var(--sheet)"
                  strokeWidth={4}
                  style={{ paintOrder: 'stroke' }}
                >
                  {yearSentence(scrubRow)}
                </text>
              </g>
            )}
          </svg>
        );
      }}
    </ChartCard>
  );
}
