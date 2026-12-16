// Council areas side by side: range bars across suburbs, or a yield heatmap by dwelling type.
import { m } from 'framer-motion';
import { enter } from '../../lib/motion';
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import { SEGMENT_SHORT } from '../../lib/constants';
import type { FilteredView, Filters } from '../../lib/filters';
import { formatInt, formatPct, formatPrice } from '../../lib/format';
import { areaComparison, hiddenByDefaults, MIN_AREA_ROWS, type Area, type AreaSort } from '../../lib/insights';
import { median } from '../../lib/stats';
import type { Spread } from '../../lib/stats';
import { GroupSummary } from '../RowSummary';
import { Pager } from '../Pager';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';
import { clip } from './colours';

const PER_PAGE = 15;

const cell = (s: Spread, show: (v: number) => string) => (s.median === null ? `${s.n} suburbs, too few` : `${show(s.median)} (${s.n} suburbs)`);

export default function AreaCard({
  view,
  filters,
  change,
}: {
  view: FilteredView;
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
}) {
  const { meta } = useData();
  const coarse = useCoarse();
  const [sort, setSort] = useState<AreaSort>('price');
  const [heat, setHeat] = useState(false);
  const [page, setPage] = useState(1);
  const data = useMemo(() => areaComparison(view, sort, meta), [view, sort, meta]);
  const { tip, mark, hide } = useChartTip(coarse);
  const pages = Math.max(1, Math.ceil(data.areas.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = data.areas.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const show = (v: number) => (sort === 'price' ? formatPrice(v) : formatPct(v));
  const hidden = hiddenByDefaults(view);

  const summary = (a: Area) => () => (
    <>
      <GroupSummary title={a.lga} rows={a.members} meta={meta} />
      {coarse && (
        <button type="button" className="btn mt-2" onClick={() => change({ lgas: [a.lga] })}>
          Filter to {a.lga}
        </button>
      )}
    </>
  );
  const pick = (a: Area) => () => change({ lgas: filters.lgas.length === 1 && filters.lgas[0] === a.lga ? [] : [a.lga] });

  return (
    <ChartCard
      title="How do areas compare?"
      takeaway={data.takeaway}
      how={{
        sentence: heat
          ? 'Each cell is the median gross yield (before costs) of that dwelling type in a council area; darker means higher, and n is the number of suburbs.'
          : 'Each row is a council area: the dot is the median of its suburbs and the bar spans the middle half of them; choose a row to filter to it.',
        example: 'a long bar means suburbs in that area differ widely, so the median alone says little.',
      }}
      rows={data.rows}
      hidden={`${formatInt(hidden)} hidden: low sample or flagged. ${formatInt(data.spanning)} suburbs spanning several LGAs are left out, and an area needs ${MIN_AREA_ROWS} suburbs.`}
      controls={
        <>
          <div className="pills" role="group" aria-label="Sort council areas by">
            {(
              [
                ['price', 'Price'],
                ['yield', 'Yield'],
                ['gain', 'Gain'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="btn !text-xs"
                aria-pressed={sort === key}
                onClick={() => {
                  setSort(key);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="pills" role="group" aria-label="Council area view">
            <button type="button" className="btn !text-xs" aria-pressed={!heat} onClick={() => setHeat(false)}>
              Ranges
            </button>
            <button type="button" className="btn !text-xs" aria-pressed={heat} onClick={() => setHeat(true)}>
              Yield heatmap
            </button>
          </div>
        </>
      }
      table={() => (
        <VirtualTable
          label="Council area data"
          rows={data.areas}
          rowKey={(a) => a.lga}
          columns={[
            { header: 'LGA', cell: (a) => a.lga },
            { header: 'Median price', numeric: true, cell: (a) => cell(a.price, formatPrice) },
            { header: 'Price, middle half', numeric: true, cell: (a) => (a.price.p25 === null ? '' : `${formatPrice(a.price.p25)} to ${formatPrice(a.price.p75)}`) },
            { header: 'Median yield (before costs)', numeric: true, cell: (a) => cell(a.yield, formatPct) },
            { header: 'Median gain', numeric: true, cell: (a) => cell(a.gain, formatPct) },
            { header: 'House yield', numeric: true, cell: (a) => cell(a.bySegment.house_urban, formatPct) },
            { header: 'Unit yield', numeric: true, cell: (a) => cell(a.bySegment.unit, formatPct) },
          ]}
        />
      )}
      below={<Pager label="Council area pages" page={current} pages={pages} onPage={setPage} />}
    >
      {(width) => {
        const row = coarse ? 44 : 28;
        const head = 24;
        const height = head + shown.length * row + 8;
        const label = Math.min(180, width * 0.34);
        if (heat) {
          const segments = ['house_urban', 'unit'] as const;
          const column = (width - label) / segments.length;
          const every = data.areas.flatMap((a) => segments.flatMap((s) => (a.bySegment[s].median === null ? [] : [a.bySegment[s].median!])));
          const lo = Math.min(...every);
          const hi = Math.max(...every);
          return (
            <div data-tip-host className="relative">
              <svg data-chart width={width} height={height} role="img" aria-label="Heatmap of median gross yield, before costs, by council area and dwelling type">
                {segments.map((s, i) => (
                  <text key={s} x={label + (i + 0.5) * column} y={14} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--text)">
                    {SEGMENT_SHORT[s]} yield
                  </text>
                ))}
                {shown.map((a, i) => {
                  const y = head + i * row;
                  return (
                    <g key={a.lga} cursor="pointer" {...mark(summary(a), pick(a))}>
                      <text x={0} y={y + row / 2} dominantBaseline="middle" fontSize={12} fill="var(--text)">
                        {clip(a.lga, label - 6)}
                      </text>
                      {segments.map((s, at) => {
                        const v = a.bySegment[s];
                        // The tint stays light enough for the text on it to remain readable.
                        const strength = v.median === null ? 0 : 0.08 + 0.34 * ((v.median - lo) / (hi - lo || 1));
                        return (
                          <g key={s}>
                            <rect x={label + at * column + 2} y={y + 2} width={column - 4} height={row - 4} rx={2} fill="var(--ink-data)" fillOpacity={strength} stroke="var(--line)" />
                            <text x={label + (at + 0.5) * column} y={y + row / 2} textAnchor="middle" dominantBaseline="middle" fontSize={11} fill="var(--text)">
                              {v.median === null ? `– ${v.n} sub.` : `${formatPct(v.median)} · ${v.n} sub.`}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
              <ChartTip tip={tip} coarse={coarse} onClose={hide} width={width} />
            </div>
          );
        }
        const value = 108;
        const all = data.areas.map((a) => a[sort]);
        const lo = Math.min(...all.map((s) => s.p25!));
        const hi = Math.max(...all.map((s) => s.p75!));
        // Prices span a wide range, so a few dear areas are allowed to run off the end.
        const sorted = all.map((s) => s.p75!).sort((a, b) => a - b);
        const cap = sort === 'price' ? sorted[Math.floor((sorted.length - 1) * 0.95)]! : hi;
        const x = (v: number) => label + ((Math.min(v, cap) - lo) / (cap - lo || 1)) * (width - label - value - 10);
        const overall = median(all.map((s) => s.median));
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} role="img" aria-label={`Range bars by council area. ${data.takeaway}`}>
              {overall !== null && (
                <>
                  <line x1={x(overall)} x2={x(overall)} y1={head - 6} y2={height} stroke="var(--control-line)" strokeDasharray="4 4" />
                  <text x={x(overall)} y={12} textAnchor="middle" className="tick">
                    Middle area {show(overall)}
                  </text>
                </>
              )}
              {shown.map((a, i) => {
                const s = a[sort];
                const y = head + i * row + row / 2;
                return (
                  <g key={a.lga} data-lga={a.lga} cursor="pointer" {...mark(summary(a), pick(a))}>
                    <rect x={0} y={y - row / 2} width={width} height={row} fill="transparent" />
                    <text x={0} y={y} dominantBaseline="middle" fontSize={12} fill="var(--text)">
                      {clip(a.lga, label - 6)}
                    </text>
                    <m.rect
                      x={x(s.p25!)}
                      y={y - 5}
                      width={Math.max(3, x(s.p75!) - x(s.p25!))}
                      height={10}
                      rx={2}
                      fill="var(--ink-data-faint)"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={enter()}
                      style={{ originX: 0 }}
                    />
                    <circle cx={x(s.median!)} cy={y} r={5.5} fill="var(--ink-data)" stroke="var(--sheet)" strokeWidth={1.5} />
                    <text x={width} y={y} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--text)">
                      <tspan fontWeight={700}>{show(s.median!)}</tspan>
                      <tspan fill="var(--muted)"> {s.n} suburbs</tspan>
                    </text>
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
