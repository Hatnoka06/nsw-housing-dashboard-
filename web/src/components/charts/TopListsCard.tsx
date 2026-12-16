import { m } from 'framer-motion';
import { enter } from '../../lib/motion';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import type { FilteredView, Filters } from '../../lib/filters';
import { formatInt } from '../../lib/format';
import { hiddenByDefaults, rowName, topLists, type TopList } from '../../lib/insights';
import { RowSummary } from '../RowSummary';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';
import { barStyle, clip } from './colours';
import { Hatch } from './kit';

const HOW: Record<TopList['key'], { sentence: string; example: string }> = {
  yield: { sentence: 'The ten suburbs in view with the most rent for their price, before costs.', example: 'a 7% yield means a year of typical rent is 7% of the typical price.' },
  gain: { sentence: 'The ten suburbs where recently resold homes gained the most per year.', example: '9% a year is what those sellers realised, not a forecast.' },
  headroom: { sentence: 'The ten suburbs whose typical price leaves the most of your budget unspent.', example: '$500,000 of room on a $1.5M budget means a typical price of $1M.' },
  score: { sentence: 'The ten best combined Finder scores for your goal weights, from 0 to 100.', example: 'a score of 90 means the suburb ranks high on the measures your goal favours.' },
};

function ListCard({ list, hidden }: { list: TopList; hidden: number }) {
  const { meta } = useData();
  const coarse = useCoarse();
  const navigate = useNavigate();
  const { tip, mark, hide } = useChartTip(coarse);
  return (
    <ChartCard
      title={list.title}
      takeaway={list.takeaway}
      how={HOW[list.key]}
      rows={list.rows}
      hidden={hidden}
      table={() => (
        <VirtualTable
          label={`${list.title} data`}
          rows={list.items}
          rowKey={(i) => i.row.id}
          columns={[
            {
              header: 'Suburb',
              cell: (i) => (
                <Link to={`/suburb/${i.row.id}`} className="link tap">
                  {rowName(i.row)}
                </Link>
              ),
            },
            { header: 'Value', numeric: true, cell: (i) => i.text },
            { header: 'n', numeric: true, cell: (i) => formatInt(i.n) },
          ]}
        />
      )}
    >
      {(width) => {
        const row = coarse ? 44 : 28;
        const height = list.items.length * row;
        const label = Math.min(180, width * 0.45);
        const value = 104;
        const bar = Math.max(20, width - label - value - 8);
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} aria-label={`${list.title}. ${list.takeaway}`}>
              <Hatch id={`hatch-top-${list.key}`} />
              {list.items.map((item, i) => {
                const y = i * row;
                const href = `/suburb/${item.row.id}`;
                return (
                  <a
                    key={item.row.id}
                    href={href}
                    aria-label={`${rowName(item.row)}: ${item.text}, n=${item.n}`}
                    {...mark(
                      () => (
                        <RowSummary row={item.row} meta={meta}>
                          {coarse && (
                            <Link to={href} className="btn mt-2">
                              Open suburb
                            </Link>
                          )}
                        </RowSummary>
                      ),
                      () => navigate(href),
                    )}
                  >
                    <rect x={0} y={y} width={width} height={row} fill="transparent" />
                    <text x={0} y={y + row / 2} dominantBaseline="middle" fontSize={12} fill="var(--text)">
                      {clip(`${i + 1}. ${rowName(item.row)}`, label - 6)}
                    </text>
                    <m.rect
                      x={label}
                      y={y + row / 2 - 6}
                      width={Math.max(3, item.size * bar)}
                      height={12}
                      {...barStyle(item.row.segment, `hatch-top-${list.key}`)}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={enter()}
                      style={{ originX: 0 }}
                    />
                    <text x={width} y={y + row / 2} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--text)">
                      <tspan fontWeight={700}>{item.text}</tspan>
                      <tspan fill="var(--muted)"> n={item.n}</tspan>
                    </text>
                  </a>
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

export default function TopListsCard({ view, filters }: { view: FilteredView; filters: Filters }) {
  const { meta } = useData();
  const lists = useMemo(() => topLists(view, filters, meta), [view, filters, meta]);
  const hidden = hiddenByDefaults(view);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-[repeat(2,minmax(0,1fr))]" data-testid="top-lists">
      {lists.map((list) => (
        <ListCard key={list.key} list={list} hidden={hidden} />
      ))}
    </div>
  );
}
