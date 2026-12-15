import { useCurrentSuburb } from '../hooks/useCurrentSuburb';
import { Maximize2, Table2, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Card } from '../components/Card';
import { CopyLink } from '../components/CopyLink';
import { FilterBar } from '../components/filters/FilterBar';
import { PageHeader } from '../components/PageHeader';
import { PostcodeNote } from '../components/PostcodeNote';
import { RowSummary } from '../components/RowSummary';
import { ShortlistButton } from '../components/ShortlistButton';
import { SampleSize } from '../components/Stats';
import { VirtualTable } from '../components/Virtual';
import { useAmenities } from '../hooks/useAmenities';
import { useData } from '../hooks/useData';
import { useFilteredView, useFilters } from '../hooks/useFilters';
import { useCoarse } from '../hooks/useMedia';
import { useTitle } from '../hooks/useTitle';
import { DISTANCE_NOTE, TILE_ORIGIN } from '../lib/constants';
import { describeFilters } from '../lib/filters';
import { formatInt } from '../lib/format';
import { rowName } from '../lib/insights';
import { MAP_MEASURES, mapData, MEASURE_LABEL, measureText, measureValue, type MapMeasure } from '../lib/mapData';
import { priceBasisText, priceN, priceWindow } from '../lib/metrics';
import { preconnect } from '../lib/preconnect';
import type { AmenityKind } from '../types/data';

import { BivariateKey } from '../components/map/BivariateKey';
import { WithinPanel } from '../components/map/WithinPanel';
import { HOTSPOT_BELOW, valueHotspots } from '../lib/analysis/hotspots';

const MapView = lazy(() => import('../components/map/MapView'));

const LAYERS: [AmenityKind, string, string][] = [
  ['stations', 'Stations', 'dark ring'],
  ['hospitals', 'Public hospital sites', 'red cross'],
  ['schools', 'Government schools', 'brown triangle'],
];

export default function MapPage() {
  const { meta, byId, hasLocations, suburbs } = useData();
  const { filters, change, reset } = useFilters();
  const shared = useFilteredView(filters);
  const { view, applied } = shared;
  const coarse = useCoarse();
  const [measure, setMeasure] = useState<MapMeasure>('price');
  const [on, setOn] = useState<ReadonlySet<AmenityKind>>(new Set());
  const [selectedId, setSelectedId] = useCurrentSuburb();
  const [fitKey, setFitKey] = useState(0);
  const [showTable, setShowTable] = useState(false);
  const [showHotspots, setShowHotspots] = useState(false);
  const { data: amenities, failed } = useAmenities(on.size > 0);
  useTitle('Map');
  useEffect(() => preconnect(TILE_ORIGIN), []);

  // Every match is drawn; a chart selection highlights its suburbs and fades the rest.
  const rows = useMemo(() => view.except('brush'), [view]);
  const brushed = useMemo(() => (applied.brush ? new Set(view.rows.map((r) => r.id)) : undefined), [applied.brush, view]);
  const data = useMemo(() => mapData(rows, measure, meta, brushed), [rows, measure, meta, brushed]);
  // Hotspots compare each suburb with all its neighbours, then show those in the current results.
  const hotspots = useMemo(() => {
    if (!showHotspots) return [];
    const inView = new Set(rows.map((r) => r.id));
    return valueHotspots(suburbs, meta).filter((h) => inView.has(h.id));
  }, [showHotspots, suburbs, rows, meta]);
  const hotspotIds = useMemo(() => hotspots.map((h) => h.id), [hotspots]);
  const layers = useMemo(
    () => Object.fromEntries([...on].flatMap((k) => (amenities ? [[k, amenities[k]]] : []))),
    [on, amenities],
  );
  const selected = selectedId && rows.some((r) => r.id === selectedId) ? byId.get(selectedId) : undefined;
  const toggle = (kind: AmenityKind) => {
    const next = new Set(on);
    if (next.has(kind)) next.delete(kind);
    else next.add(kind);
    setOn(next);
  };

  const card = selected ? (
    <div data-testid="map-card">
      <RowSummary row={selected} meta={meta}>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={`/suburb/${selected.id}`} className="btn btn-primary">
            Open suburb
          </Link>
          <ShortlistButton id={selected.id} name={rowName(selected)} />
        </div>
      </RowSummary>
    </div>
  ) : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">
      <PageHeader
        title="Map"
        subtitle={describeFilters(filters, meta)}
        actions={
          <>
            <CopyLink />
            <button type="button" className="btn" onClick={() => setFitKey((k) => k + 1)}>
              <Maximize2 size={16} aria-hidden="true" /> Fit to results
            </button>
          </>
        }
      />
      <FilterBar filters={filters} change={change} reset={reset} shared={shared} />
      {!hasLocations ? (
        <Card label="Map unavailable">
          <p>The current data has no suburb positions, so the map is not available.</p>
        </Card>
      ) : (
        <Card labelledBy="map-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="map-title">
              {formatInt(data.dots.length)} suburbs on the map
              {brushed && `, ${formatInt(data.dots.filter((d) => !d.dim).length)} in the chart selection`}
            </h2>
            <div className="pills" role="group" aria-label="Colour suburbs by">
              {MAP_MEASURES.map((m) => (
                <button key={m} type="button" className="btn !text-xs" aria-pressed={measure === m} onClick={() => setMeasure(m)}>
                  {MEASURE_LABEL[m]}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Show on the map">
            {LAYERS.map(([kind, label]) => (
              <button key={kind} type="button" className="btn !text-xs" aria-pressed={on.has(kind)} onClick={() => toggle(kind)}>
                {label}
              </button>
            ))}
            <button type="button" className="btn !text-xs" aria-pressed={showHotspots} onClick={() => setShowHotspots(!showHotspots)}>
              Value hotspots
            </button>
            {applied.brush && (
              <button type="button" className="btn !text-xs" onClick={() => change({ brush: null })}>
                Clear chart selection <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          {failed && <p className="mt-2 text-sm">The amenity points could not be loaded.</p>}
          {data.bivariate && <BivariateKey b={data.bivariate} />}
          {showHotspots && (
            <p className="mt-2 flex items-center gap-2 text-xs" data-testid="hotspot-key">
              <svg width="18" height="18" aria-hidden="true" className="shrink-0">
                <defs>
                  <pattern id="hk" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="3" stroke="var(--text)" strokeWidth="1.2" />
                  </pattern>
                </defs>
                <circle cx="9" cy="9" r="7" fill="url(#hk)" stroke="var(--text)" />
                <circle cx="9" cy="9" r="3.5" fill="var(--sheet)" />
              </svg>
              <span>
                Value hotspot ({formatInt(hotspots.length)} here): price to rent at least {Math.round(HOTSPOT_BELOW * 100)}% lower than the
                median of the same type within 10 km. High-reliability figures only. <Link to="/method#hotspots" className="link">How</Link>
              </span>
            </p>
          )}
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label={`Colour key: ${MEASURE_LABEL[measure]}`}>
            {data.legend.map((l) => (
              <li key={l.label} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-3 rounded-full border border-control" style={{ background: l.colour }} />
                {l.label}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted">
            {measure === 'yg' ? 'Bigger dots have a higher resale gain.' : 'Bigger dots have more sales behind the price.'} Smaller dots with a dashed outline are large rural localities placed
            only roughly.
            {on.size > 0 && ` Layers: ${LAYERS.filter(([k]) => on.has(k)).map(([, l, shape]) => `${l} (${shape})`).join(', ')}.`}
          </p>
          <PostcodeNote className="mt-2" />
          <div className="mt-3">
            <Suspense fallback={<div className="grid h-[62dvh] place-items-center text-muted">Loading map…</div>}>
              <MapView
                dots={data.dots}
                selectedId={selected?.id ?? null}
                onSelect={setSelectedId}
                layers={layers}
                popup={coarse ? null : card}
                fitKey={fitKey}
                hotspots={hotspotIds}
              />
            </Suspense>
          </div>
          {coarse && card && (
            <div
              role="dialog"
              aria-label="Suburb details"
              data-testid="tap-card"
              className="fixed inset-x-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 max-h-[55dvh] overflow-y-auto rounded-sm border border-control bg-solid p-4 sm:right-4 sm:left-auto sm:w-96"
            >
              <button type="button" className="btn float-right !px-2" aria-label="Close details" onClick={() => setSelectedId(null)}>
                <X size={16} aria-hidden="true" />
              </button>
              {card}
            </div>
          )}
          {selected && <WithinPanel row={selected} all={suburbs} meta={meta} />}
          <p className="mt-2 text-xs text-muted">
            {DISTANCE_NOTE}
            {data.unplaced > 0 && ` ${formatInt(data.unplaced)} suburbs have no position and are not drawn.`}
            {view.hiddenTotal > 0 && ` ${formatInt(view.hiddenTotal)} hidden: low sample or flagged.`}
          </p>
          <button type="button" className="btn mt-3 !text-xs" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
            <Table2 size={15} aria-hidden="true" /> {showTable ? 'Hide data table' : 'Show data table'}
          </button>
          {showTable && (
            <div className="mt-3">
              <VirtualTable
                label="Suburbs on the map"
                rows={rows}
                rowKey={(r) => r.id}
                rowHeight={56}
                columns={[
                  {
                    header: 'Suburb',
                    cell: (r) => (
                      <Link to={`/suburb/${r.id}`} className="link tap">
                        {rowName(r)}
                      </Link>
                    ),
                  },
                  {
                    header: MEASURE_LABEL[measure],
                    numeric: true,
                    cell: (r) => {
                      const v = measureValue(r, measure, meta);
                      return v === null ? 'No figure' : measureText(v, measure);
                    },
                  },
                  { header: 'Price sample', numeric: true, cell: (r) => <SampleSize n={priceN(r)} suffix={priceWindow(r)} tip={priceBasisText(r)} /> },
                  {
                    header: 'On the map',
                    cell: (r) =>
                      r.lat === null ? (
                        'No position'
                      ) : (
                        <button type="button" className="btn !text-xs" onClick={() => setSelectedId(r.id)}>
                          Show
                        </button>
                      ),
                  },
                ]}
              />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
