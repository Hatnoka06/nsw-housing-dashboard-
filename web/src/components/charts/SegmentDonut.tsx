// Dwelling mix of the suburbs in view. Choosing a slice filters the whole page.
import { m } from 'framer-motion';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import { SEGMENT_SHORT } from '../../lib/constants';
import { segmentsFor, typeFromSegments, type FilteredView, type Filters } from '../../lib/filters';
import { formatInt } from '../../lib/format';
import { SEGMENTS, type Segment } from '../../types/data';
import { Card } from '../Card';
import { GroupSummary } from '../RowSummary';
import { ChartTip, useChartTip } from './ChartTip';
import { Hatch, SegmentSwatch } from './kit';

export default function SegmentDonut({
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
  const { tip, mark, hide } = useChartTip(coarse);
  // Counted without the dwelling filter, so every slice can be chosen.
  const everyType = view.except('type');
  const active = new Set(segmentsFor(filters.type, filters.rural));
  const slices = SEGMENTS.map((s) => ({ segment: s, rows: everyType.filter((r) => r.segment === s) }));
  const total = view.rows.length;
  const sum = slices.reduce((a, s) => a + s.rows.length, 0);
  const only = active.size === 1 ? [...active][0]! : null;
  const choose = (s: Segment) =>
    change(only === s ? { type: 'both', rural: false } : typeFromSegments(new Set([s])));

  const R = 80;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <Card labelledBy="donut-title" className="flex flex-col">
      <h2 id="donut-title">What is in view</h2>
      <p className="mt-1 text-sm text-muted">Choose a slice to filter the whole page.</p>
      <div data-tip-host className="relative mx-auto mt-3">
        <svg width={220} height={220} viewBox="0 0 220 220" role="img" aria-label={`${formatInt(total)} suburbs in view`}>
          <Hatch id="hatch-donut" />
          <circle cx={110} cy={110} r={R} fill="none" stroke="var(--line)" strokeWidth={30} />
          {sum > 0 &&
            slices.map(({ segment, rows }) => {
              const length = (rows.length / sum) * C;
              const start = offset;
              offset += length;
              if (!rows.length) return null;
              return (
                <m.circle
                  key={segment}
                  data-slice={segment}
                  cx={110}
                  cy={110}
                  r={R}
                  fill="none"
                  stroke={segment === 'unit' ? 'url(#hatch-donut)' : segment === 'rural_house' ? 'var(--ink-data-faint)' : 'var(--ink-data)'}
                  strokeWidth={30}
                  initial={{ strokeOpacity: 0 }}
                  animate={{ strokeOpacity: active.has(segment) ? 1 : 0.22 }}
                  strokeDasharray={`${Math.max(0, length - 2)} ${C - Math.max(0, length - 2)}`}
                  strokeDashoffset={-start}
                  transform="rotate(-90 110 110)"
                  cursor="pointer"
                  {...mark(
                    () => (
                      <>
                        <GroupSummary title={`${SEGMENT_SHORT[segment]} suburbs`} rows={rows} meta={meta} />
                        <button type="button" className="btn mt-2" onClick={() => choose(segment)}>
                          {only === segment ? 'Show houses and units' : `Show only ${SEGMENT_SHORT[segment].toLowerCase()} suburbs`}
                        </button>
                      </>
                    ),
                    () => choose(segment),
                  )}
                />
              );
            })}
          <text x={110} y={104} textAnchor="middle" fontSize={30} fontWeight={750} fill="var(--text)" data-testid="donut-total">
            {formatInt(total)}
          </text>
          <text x={110} y={128} textAnchor="middle" fontSize={12} fill="var(--muted)">
            suburbs in view
          </text>
        </svg>
        <ChartTip tip={tip} coarse={coarse} onClose={hide} width={220} />
      </div>
      <ul className="mt-3 grid gap-1.5">
        {slices.map(({ segment, rows }) => (
          <li key={segment}>
            <button
              type="button"
              className="btn w-full !justify-between"
              style={{ background: 'var(--sheet)', color: 'var(--text)', borderColor: only === segment ? 'var(--text)' : 'var(--line)' }}
              aria-pressed={only === segment}
              disabled={!rows.length && !active.has(segment)}
              onClick={() => choose(segment)}
            >
              <span className="flex items-center gap-2">
                <span style={{ opacity: active.has(segment) ? 1 : 0.35 }}>
                  <SegmentSwatch segment={segment} kind="bar" />
                </span>
                {SEGMENT_SHORT[segment]}
                {!active.has(segment) && <span className="text-xs font-normal text-muted">(not in view)</span>}
              </span>
              <span>{formatInt(rows.length)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
