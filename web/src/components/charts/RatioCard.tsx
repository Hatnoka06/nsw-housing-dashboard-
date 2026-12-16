import { m } from 'framer-motion';
import { enter } from '../../lib/motion';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import type { FilteredView } from '../../lib/filters';
import { formatInt } from '../../lib/format';
import { hiddenByDefaults, priceToRent, rowName, type RatioItem } from '../../lib/insights';
import { RowSummary } from '../RowSummary';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';
import { barStyle, clip } from './colours';
import { Hatch } from './kit';

const rvb = (item: RatioItem) => `/rent-vs-buy?suburb=${encodeURIComponent(item.row.id)}`;

export default function RatioCard({ view }: { view: FilteredView }) {
  const { meta } = useData();
  const navigate = useNavigate();
  const coarse = useCoarse();
  const data = useMemo(() => priceToRent(view, meta), [view, meta]);
  const { tip, mark, hide } = useChartTip(coarse);
  const all = [...data.lowest, ...data.highest];
  const max = Math.max(1, ...all.map((i) => i.value));
  const unranked = hiddenByDefaults(view);

  return (
    <ChartCard
      title="Is it cheaper to rent or buy here?"
      takeaway={data.takeaway}
      how={{
        sentence: 'Price to rent is the typical price divided by a year of typical rent; choose a bar to open the rent versus buy calculator for that suburb.',
        example: 'a figure of 20 means the price equals 20 years of rent, so buying costs less relative to renting than at 40.',
      }}
      rows={data.rows}
      hidden={`${formatInt(unranked)} hidden: low sample or flagged. Prestige and suspect yields are never in either list.`}
      table={() => (
        <VirtualTable
          label="Price to rent data"
          rows={all}
          rowKey={(i) => i.row.id}
          columns={[
            {
              header: 'Suburb',
              cell: (i) => (
                <Link to={rvb(i)} className="link tap">
                  {rowName(i.row)}
                </Link>
              ),
            },
            { header: 'List', cell: (i) => (data.lowest.includes(i) ? 'Lowest' : 'Highest') },
            { header: 'Price to rent', numeric: true, cell: (i) => i.value.toFixed(1) },
            { header: 'n', numeric: true, cell: (i) => formatInt(i.n) },
          ]}
        />
      )}
    >
      {(width) => {
        const twoUp = width >= 720;
        const column = twoUp ? (width - 32) / 2 : width;
        const row = coarse ? 44 : 26;
        const head = 26;
        const groups = [
          { title: '15 lowest', items: data.lowest },
          { title: '15 highest', items: data.highest },
        ].filter((g) => g.items.length);
        const blocks = groups.map((g) => head + g.items.length * row);
        const height = twoUp ? Math.max(...blocks) : blocks.reduce((a, b) => a + b + 16, 0);
        const label = Math.min(190, column * 0.42);
        const value = 78;
        const bar = column - label - value - 8;
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} aria-label={`Price to rent bars. ${data.takeaway}`}>
              <Hatch id="hatch-ratio" />
              {groups.map((g, at) => {
                const left = twoUp ? at * (column + 32) : 0;
                const top = twoUp ? 0 : blocks.slice(0, at).reduce((a, b) => a + b + 16, 0);
                const medianX = label + (data.median! / max) * bar;
                return (
                  <g key={g.title} transform={`translate(${left} ${top})`}>
                    <text x={0} y={14} fontSize={12} fontWeight={700} fill="var(--text)">
                      {g.title}
                    </text>
                    <line x1={medianX} x2={medianX} y1={head - 4} y2={head + g.items.length * row} stroke="var(--control-line)" strokeDasharray="4 4" />
                    <text x={medianX} y={14} textAnchor="middle" className="tick">
                      Median {data.median!.toFixed(1)}
                    </text>
                    {g.items.map((item, i) => {
                      const y = head + i * row;
                      const w = Math.max(3, (item.value / max) * bar);
                      return (
                        <a
                          key={item.row.id}
                          href={rvb(item)}
                          aria-label={`${rowName(item.row)}: price to rent ${item.value.toFixed(1)}, n=${item.n}. Open rent versus buy.`}
                          {...mark(
                            () => (
                              <RowSummary row={item.row} meta={meta}>
                                <p className="mt-1 font-semibold">Price to rent {item.value.toFixed(1)}</p>
                                {coarse && (
                                  <Link to={rvb(item)} className="btn mt-2">
                                    Open rent vs buy
                                  </Link>
                                )}
                              </RowSummary>
                            ),
                            () => navigate(rvb(item)),
                          )}
                        >
                          <rect x={0} y={y} width={column} height={row} fill="transparent" />
                          <text x={0} y={y + row / 2} dominantBaseline="middle" fontSize={12} fill="var(--text)">
                            {clip(rowName(item.row), label - 6)}
                          </text>
                          <m.rect
                            x={label}
                            y={y + row / 2 - 7}
                            width={w}
                            height={14}
                            {...barStyle(item.row.segment, 'hatch-ratio')}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={enter()}
                            style={{ originX: 0 }}
                          />
                          <text x={column} y={y + row / 2} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--text)">
                            <tspan fontWeight={700}>{item.value.toFixed(1)}</tspan>
                            <tspan fill="var(--muted)"> n={item.n}</tspan>
                          </text>
                        </a>
                      );
                    })}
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
