// Houses against units in each council area: yield and resale gain on the same row.
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import type { FilteredView, Filters } from '../../lib/filters';
import { formatInt, formatPct } from '../../lib/format';
import { hiddenByDefaults, houseVersusUnit, MIN_AREA_ROWS, type Pair } from '../../lib/insights';
import type { Spread } from '../../lib/stats';
import { GroupSummary } from '../RowSummary';
import { Pager } from '../Pager';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';
import { clip } from './colours';

const PER_PAGE = 12;
const cell = (s: Spread) => (s.median === null ? `${s.n} suburbs, too few` : `${formatPct(s.median)} (${s.n} suburbs)`);

export default function PairCard({ view, filters }: { view: FilteredView; filters: Filters }) {
  const { meta } = useData();
  const coarse = useCoarse();
  const [page, setPage] = useState(1);
  const data = useMemo(() => houseVersusUnit(view, filters, meta), [view, filters, meta]);
  const { tip, mark, hide } = useChartTip(coarse);
  const pages = Math.max(1, Math.ceil(data.pairs.length / PER_PAGE));
  const current = Math.min(page, pages);
  const overall: Pair = { lga: 'All areas', members: view.except('type').filter((r) => r.segment !== 'rural_house'), ...data.overall };
  const shown = [overall, ...data.pairs.slice((current - 1) * PER_PAGE, current * PER_PAGE)];

  return (
    <ChartCard
      title="House or unit?"
      takeaway={data.takeaway}
      how={{
        sentence: 'On each row the two dots compare the median house and median unit in a council area, for yield on one side and resale gain on the other.',
        example: 'a unit dot far to the right of the house dot under yield means units there return more rent for the price, before costs.',
      }}
      rows={data.rows}
      hidden={`${formatInt(hiddenByDefaults(view, 'type'))} hidden: low sample or flagged. Shows houses and units whatever the dwelling filter says; each dot needs ${MIN_AREA_ROWS} suburbs.`}
      controls={
        <p className="flex flex-wrap gap-3 text-xs font-semibold" aria-label="Colour key">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-full bg-ink-data" /> House (circle)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-full border-[1.5px] border-ink-data" /> Unit (open ring)
          </span>
        </p>
      }
      table={() => (
        <VirtualTable
          label="House and unit data"
          rows={[overall, ...data.pairs]}
          rowKey={(p) => p.lga}
          columns={[
            { header: 'LGA', cell: (p) => p.lga },
            { header: 'House yield (before costs)', numeric: true, cell: (p) => cell(p.houseYield) },
            { header: 'Unit yield (before costs)', numeric: true, cell: (p) => cell(p.unitYield) },
            { header: 'House gain', numeric: true, cell: (p) => cell(p.houseGain) },
            { header: 'Unit gain', numeric: true, cell: (p) => cell(p.unitGain) },
          ]}
        />
      )}
      below={<Pager label="House and unit pages" page={current} pages={pages} onPage={setPage} />}
    >
      {(width) => {
        const twoUp = width >= 640;
        const label = twoUp ? 170 : 0;
        const panel = twoUp ? (width - label - 28) / 2 : width;
        const line = coarse ? 36 : 30;
        // Phone: the name sits above, then one line for yield and one for gain.
        const row = twoUp ? line + 8 : line * 2 + 22;
        const head = 22;
        const height = head + shown.length * row + 4;
        const everything = data.pairs.concat(overall);
        const scale = (read: (p: Pair) => Spread[]) => {
          const v = everything.flatMap((p) => read(p).flatMap((s) => (s.median === null ? [] : [s.median])));
          const lo = Math.min(...v);
          const hi = Math.max(...v);
          return (value: number, left: number) => left + 78 + ((value - lo) / (hi - lo || 1)) * (panel - 156);
        };
        const sx = scale((p) => [p.houseYield, p.unitYield]);
        const gx = scale((p) => [p.houseGain, p.unitGain]);
        const dots = (house: Spread, unit: Spread, x: typeof sx, left: number, y: number, name: string) => {
          const items = [
            { s: house, colour: 'var(--house)', shape: 'circle' as const },
            { s: unit, colour: 'var(--unit)', shape: 'ring' as const },
          ].filter((i) => i.s.median !== null);
          const [a, b] = items;
          const leftmost = a && b ? (a.s.median! <= b.s.median! ? a : b) : a;
          return (
            <g>
              {!twoUp && (
                <text x={left} y={y} dominantBaseline="middle" className="tick">
                  {name}
                </text>
              )}
              <line x1={left + 70} x2={left + panel - 70} y1={y} y2={y} stroke="var(--line)" />
              {a && b && <line x1={x(a.s.median!, left)} x2={x(b.s.median!, left)} y1={y} y2={y} stroke="var(--control-line)" strokeWidth={2} />}
              {items.map((i) => {
                const cx = x(i.s.median!, left);
                const before = i === leftmost;
                return (
                  <g key={i.shape}>
                    {/* House filled, unit an open ring: same ink, told apart by shape. */}
                    {i.shape === 'circle' ? (
                      <circle cx={cx} cy={y} r={5.5} fill={i.colour} />
                    ) : (
                      <circle cx={cx} cy={y} r={5} fill="var(--sheet)" stroke={i.colour} strokeWidth={1.5} />
                    )}
                    <text x={cx + (before ? -9 : 9)} y={y - (twoUp ? 0 : 10)} textAnchor={before ? 'end' : 'start'} dominantBaseline="middle" fontSize={10} fill="var(--text)">
                      {formatPct(i.s.median)} · {i.s.n} sub.
                    </text>
                  </g>
                );
              })}
              {items.length === 0 && (
                <text x={left + panel / 2} y={y - 8} textAnchor="middle" className="tick">
                  Too few suburbs
                </text>
              )}
            </g>
          );
        };
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} role="img" aria-label={`Dot plot of house and unit yield and gain by council area. ${data.takeaway}`}>
              {twoUp && (
                <g fontSize={12} fontWeight={700} fill="var(--text)">
                  <text x={label + panel / 2} y={12} textAnchor="middle">
                    Gross yield, before costs
                  </text>
                  <text x={label + panel + 28 + panel / 2} y={12} textAnchor="middle">
                    Annual resale gain
                  </text>
                </g>
              )}
              {shown.map((p, i) => {
                const top = head + i * row;
                const mid = top + row / 2;
                return (
                  <g key={p.lga} {...mark(() => <GroupSummary title={p.lga} rows={p.members} meta={meta} />)}>
                    <rect x={0} y={top} width={width} height={row} fill={i === 0 ? 'var(--tint)' : 'transparent'} rx={2} />
                    <text x={4} y={twoUp ? mid : top + 12} dominantBaseline="middle" fontSize={12} fontWeight={i === 0 ? 700 : 500} fill="var(--text)">
                      {clip(p.lga, twoUp ? label - 8 : width - 8)}
                    </text>
                    {dots(p.houseYield, p.unitYield, sx, label, twoUp ? mid : top + 34, 'Yield')}
                    {dots(p.houseGain, p.unitGain, gx, twoUp ? label + panel + 28 : 0, twoUp ? mid : top + 34 + line, 'Gain')}
                  </g>
                );
              })}
            </svg>
            <ChartTip tip={tip} coarse={coarse} onClose={hide} width={width} />
          </div>
        );
      }}
    </ChartCard>
  );
}
