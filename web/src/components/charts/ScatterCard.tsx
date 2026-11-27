import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useData } from '../../hooks/useData';
import { useCoarse } from '../../hooks/useMedia';
import type { Brush, FilteredView, Filters } from '../../lib/filters';
import { formatInt, formatPct } from '../../lib/format';
import { hiddenText, QUADRANT_LABEL, QUADRANTS, quadrantBrush, rowName, scatter, type ScatterPoint } from '../../lib/insights';
import type { Segment } from '../../types/data';
import { RowSummary } from '../RowSummary';
import { DraftNumber } from '../filters/Inputs';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { ChartTip, useChartTip } from './ChartTip';
import { ScatterPlot } from './ScatterPlot';
import { SegmentLegend } from './SegmentLegend';

const sameBrush = (a: Brush | null, b: Brush | null) =>
  !!a && !!b && a.yieldMin === b.yieldMin && a.yieldMax === b.yieldMax && a.gainMin === b.gainMin && a.gainMax === b.gainMax;

function AreaForm({ brush, onBrush }: { brush: Brush | null; onBrush: (b: Brush | null) => void }) {
  const [draft, setDraft] = useState<Partial<Brush>>(brush ?? {});
  const complete = (['yieldMin', 'yieldMax', 'gainMin', 'gainMax'] as const).every((k) => typeof draft[k] === 'number');
  const field = (key: keyof Brush, label: string) => (
    <label className="text-xs">
      {label}
      <DraftNumber value={draft[key] ?? null} allowNegative onCommit={(v) => setDraft((d) => ({ ...d, [key]: v ?? undefined }))} />
    </label>
  );
  return (
    <details className="mt-2 w-full">
      <summary className="disclosure flex cursor-pointer items-center text-sm font-semibold">Select an area by numbers</summary>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {field('yieldMin', 'Yield from, %')}
        {field('yieldMax', 'Yield to, %')}
        {field('gainMin', 'Gain from, %')}
        {field('gainMax', 'Gain to, %')}
        <button type="button" className="btn self-end" disabled={!complete} onClick={() => complete && onBrush(draft as Brush)}>
          Select area
        </button>
      </div>
    </details>
  );
}

export default function ScatterCard({
  view,
  filters,
  onBrush,
  title = 'Where is the best return?',
  selectedId,
  onSelect,
}: {
  view: FilteredView;
  filters: Filters;
  onBrush: (brush: Brush | null) => void;
  title?: string;
  selectedId?: string | null;
  /** When given, choosing a bubble selects it instead of opening the suburb. */
  onSelect?: (id: string) => void;
}) {
  const { meta } = useData();
  const navigate = useNavigate();
  const coarse = useCoarse();
  const data = useMemo(() => scatter(view, filters, meta), [view, filters, meta]);
  const [off, setOff] = useState<ReadonlySet<Segment>>(new Set());
  const [zoom, setZoom] = useState(false);
  const { tip, show, hide } = useChartTip(coarse);
  const points = off.size ? data.points.filter((p) => !off.has(p.row.segment)) : data.points;
  const segments = (['house_urban', 'unit'] as const).filter((s) => data.points.some((p) => p.row.segment === s));
  const toggle = (s: Segment) => {
    const next = new Set(off);
    if (next.has(s)) next.delete(s);
    else next.add(s);
    setOff(next);
  };
  const selected = data.points.filter((p) => p.selected).length;
  const open = (p: ScatterPoint) => (onSelect ? onSelect(p.row.id) : navigate(`/suburb/${p.row.id}`));
  const card = (p: ScatterPoint) => (
    <RowSummary row={p.row} meta={meta}>
      {coarse ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={`/suburb/${p.row.id}`} className="btn btn-primary">
            Open suburb
          </Link>
          {onSelect && (
            <button type="button" className="btn" onClick={() => onSelect(p.row.id)}>
              Find in table
            </button>
          )}
        </div>
      ) : (
        <p className="mt-1 text-muted">{onSelect ? 'Click to find it in the table.' : 'Click to open the suburb.'}</p>
      )}
    </RowSummary>
  );

  return (
    <ChartCard
      title={title}
      takeaway={data.takeaway}
      how={{
        sentence:
          'Each bubble is a suburb: further right means more rent for the price (before costs), higher means a larger typical resale gain, and a bigger bubble means more sales behind it.',
        example: 'a bubble top right yields more than the middle suburb and its resold homes also gained more.',
      }}
      rows={data.points.length}
      hidden={hiddenText(data.hidden)}
      controls={
        <>
          <SegmentLegend segments={segments} off={off} onToggle={toggle} />
          {filters.brush && (
            <button type="button" className="btn !text-xs" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
              Zoom to selected area
            </button>
          )}
        </>
      }
      table={() => (
        <VirtualTable
          label="Scatter chart data"
          rows={data.points}
          rowKey={(p) => p.row.id}
          columns={[
            {
              header: 'Suburb',
              cell: (p) => (
                <Link to={`/suburb/${p.row.id}`} className="link tap">
                  {rowName(p.row)}
                </Link>
              ),
            },
            { header: 'Gross yield (before costs)', numeric: true, cell: (p) => formatPct(p.x / 100) },
            { header: 'Annual resale gain', numeric: true, cell: (p) => formatPct(p.y / 100) },
            { header: 'Smaller n', numeric: true, cell: (p) => formatInt(p.n) },
            { header: 'Quadrant', cell: (p) => QUADRANT_LABEL[p.quadrant] },
            { header: 'Selected', cell: (p) => (p.selected ? 'Yes' : '') },
          ]}
        />
      )}
      below={
        <div className="mt-3">
          <p className="text-sm text-muted">
            {coarse ? 'Tap a bubble for details, or choose a quadrant.' : 'Drag across the chart to select an area, or choose a quadrant.'} A
            selection filters every chart, the table, the Finder and the map.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Select a quadrant">
            {QUADRANTS.map((q) => {
              const area = quadrantBrush(data.points, q);
              const active = sameBrush(filters.brush, area);
              return (
                <button key={q} type="button" className="btn !text-xs" aria-pressed={active} disabled={!area} onClick={() => onBrush(active ? null : area)}>
                  {QUADRANT_LABEL[q]} ({formatInt(data.quadrants[q])})
                </button>
              );
            })}
            {filters.brush && (
              <button type="button" className="btn btn-primary !text-xs" onClick={() => onBrush(null)}>
                Clear selection ({formatInt(selected)} selected)
              </button>
            )}
            <AreaForm key={JSON.stringify(filters.brush)} brush={filters.brush} onBrush={onBrush} />
          </div>
        </div>
      }
    >
      {(width) => (
        <div data-tip-host className="relative">
          <ScatterPlot
            points={points}
            medianYield={data.medianYield}
            medianGain={data.medianGain}
            width={width}
            height={width < 520 ? 300 : 440}
            coarse={coarse}
            brush={filters.brush}
            selectedId={selectedId}
            zoom={zoom && !!filters.brush}
            onBrush={onBrush}
            onPick={open}
            onHover={(e, p) => show(e, card(p))}
            onLeave={hide}
          />
          <ChartTip tip={tip} coarse={coarse} onClose={hide} width={width} />
        </div>
      )}
    </ChartCard>
  );
}
