import { m } from 'framer-motion';
import { enter } from '../../lib/motion';
import { useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import type { FilteredView } from '../../lib/filters';
import { formatInt } from '../../lib/format';
import { reliabilityView, type Share } from '../../lib/insights';
import { GroupSummary } from '../RowSummary';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';

export default function ReliabilityCard({ view }: { view: FilteredView }) {
  const { meta } = useData();
  const coarse = useCoarse();
  const data = useMemo(() => reliabilityView(view, meta), [view, meta]);
  const { tip, mark, hide } = useChartTip(coarse);
  const percent = (n: number) => (data.rows ? Math.round((n / data.rows) * 100) : 0);
  const groups = [
    { title: 'Sales behind the price', items: data.bands },
    { title: 'Flags (a suburb can carry several)', items: data.flags },
  ];

  return (
    <ChartCard
      title="How much can I trust it?"
      takeaway={data.takeaway}
      how={{
        sentence: 'The top bars split suburbs by how many sales stand behind the price; the lower bars show how many carry each warning flag.',
        example: 'a long “Unstable growth” bar means the median price change is shaky for many suburbs, though resale gain is unaffected.',
      }}
      rows={data.rows}
      hidden="Nothing is hidden here: this chart includes the rows the other charts leave out."
      table={() => (
        <VirtualTable
          label="Reliability data"
          rows={[...data.bands, ...data.flags]}
          rowKey={(s) => s.key}
          columns={[
            { header: 'Group', cell: (s: Share) => s.label },
            { header: 'Suburbs', numeric: true, cell: (s) => formatInt(s.count) },
            { header: 'Share', numeric: true, cell: (s) => `${percent(s.count)}%` },
          ]}
        />
      )}
    >
      {(width) => {
        const row = coarse ? 44 : 30;
        const head = 26;
        const label = Math.min(150, width * 0.38);
        const value = 96;
        const bar = width - label - value - 8;
        const offsets = [0, head + data.bands.length * row + 14];
        const height = offsets[1]! + head + data.flags.length * row;
        return (
          <div data-tip-host className="relative">
            <svg data-chart width={width} height={height} role="img" aria-label={`Share of suburbs by sample size and by flag. ${data.takeaway}`}>
              {groups.map((g, at) => (
                <g key={g.title} transform={`translate(0 ${offsets[at]})`}>
                  <text x={0} y={14} fontSize={12} fontWeight={700} fill="var(--text)">
                    {g.title}
                  </text>
                  {g.items.map((s, i) => {
                    const y = head + i * row;
                    // Weak data is drawn grey.
                    const weak = at === 1 || s.key === 'under';
                    return (
                      <g key={s.key} data-share={s.key} {...mark(() => <GroupSummary title={s.label} rows={s.members} meta={meta} />)}>
                        <rect x={0} y={y} width={width} height={row} fill="transparent" />
                        <text x={0} y={y + row / 2} dominantBaseline="middle" fontSize={12} fill="var(--text)">
                          {s.label}
                        </text>
                        <rect x={label} y={y + row / 2 - 7} width={bar} height={14} rx={2} fill="var(--line)" />
                        <m.rect
                          x={label}
                          y={y + row / 2 - 7}
                          width={(percent(s.count) / 100) * bar}
                          height={14}
                          fill={weak ? 'var(--ink-data-faint)' : 'var(--ink-data)'}
                          stroke={weak ? 'var(--ink-data)' : 'none'}
                          strokeDasharray={weak ? '1.5 2' : undefined}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={enter()}
                          style={{ originX: 0 }}
                        />
                        <text x={width} y={y + row / 2} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--text)">
                          <tspan fontWeight={700}>{percent(s.count)}%</tspan>
                          <tspan fill="var(--muted)"> n={formatInt(s.count)}</tspan>
                        </text>
                      </g>
                    );
                  })}
                </g>
              ))}
            </svg>
            <ChartTip tip={tip} coarse={coarse} onClose={hide} width={width} />
          </div>
        );
      }}
    </ChartCard>
  );
}
