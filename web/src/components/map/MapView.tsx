import type { FeatureCollection, Point as GeoPoint } from 'geojson';
import { Popup, type GeoJSONSource, type Map as MapLibre, type MapMouseEvent } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Dot } from '../../lib/mapData';
import type { AmenityKind, Point } from '../../types/data';
import { distanceKm } from '../../lib/analysis/neighbours';
import { useMotionOK } from '../../lib/motion';
import { createMap, iconName, type Icon } from './base';
import { Ripple } from './Ripple';

const KIND_ICON: Record<AmenityKind, Icon> = { stations: 'station', hospitals: 'hospital', schools: 'school' };

const dotsData = (dots: Dot[]): FeatureCollection<GeoPoint> => ({
  type: 'FeatureCollection',
  features: dots.map((d) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
    properties: { id: d.id, colour: d.colour, radius: d.radius, rural: d.rural, dim: d.dim },
  })),
});

const pointData = (points: Point[]): FeatureCollection<GeoPoint> => ({
  type: 'FeatureCollection',
  features: points.map((p) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    properties: { name: p.name },
  })),
});

function addDotLayers(map: MapLibre) {
  map.addSource('dots', { type: 'geojson', data: dotsData([]) });
  map.addLayer({
    id: 'dots',
    type: 'circle',
    source: 'dots',
    paint: {
      'circle-radius': ['get', 'radius'],
      'circle-color': ['get', 'colour'],
      'circle-opacity': ['case', ['get', 'dim'], 0.12, ['get', 'rural'], 0.45, 0.9],
      'circle-stroke-color': '#0b1526',
      'circle-stroke-width': ['case', ['get', 'rural'], 0, 0.75],
      'circle-stroke-opacity': ['case', ['get', 'dim'], 0.1, 0.55],
    },
  });
  // Large rural localities get a dashed outline.
  map.addLayer({
    id: 'dots-rural',
    type: 'symbol',
    source: 'dots',
    filter: ['==', ['get', 'rural'], true],
    layout: { 'icon-image': iconName('ring'), 'icon-size': ['/', ['get', 'radius'], 6], 'icon-allow-overlap': true },
    paint: { 'icon-opacity': ['case', ['get', 'dim'], 0.15, 0.85] },
  });
  // Value hotspots: hatched ink rings (Addendum 4, chart 8).
  map.addLayer({
    id: 'dots-hotspot',
    type: 'symbol',
    source: 'dots',
    filter: ['in', ['get', 'id'], ['literal', []]],
    layout: { 'icon-image': iconName('hatch'), 'icon-size': ['/', ['+', ['get', 'radius'], 4], 7.5], 'icon-allow-overlap': true },
  });
  // Pond ripple: suburbs the rings have passed, ringed in ink.
  map.addLayer({
    id: 'dots-lit',
    type: 'circle',
    source: 'dots',
    filter: ['in', ['get', 'id'], ['literal', []]],
    paint: { 'circle-radius': ['+', ['get', 'radius'], 2], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': ink(), 'circle-stroke-width': 1.75 },
  });
  // The current suburb is loud (Addendum 3).
  map.addLayer({
    id: 'dots-selected',
    type: 'circle',
    source: 'dots',
    filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': ['+', ['get', 'radius'], 5], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': loud(), 'circle-stroke-width': 3 },
  });
}

const token = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
const ink = () => token('--text', '#12211f');
const loud = () => token('--loud', '#e8501a');

export interface MapViewProps {
  dots: Dot[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  layers: Partial<Record<AmenityKind, Point[]>>;
  /** Shown in a popup beside the chosen dot (desktop). */
  popup: ReactNode;
  /** Change to zoom to the current dots. */
  fitKey: number;
  /** Ids drawn as value hotspots (hatched rings). */
  hotspots?: readonly string[];
}

export default function MapView({ dots, selectedId, onSelect, layers, popup, fitKey, hotspots = [] }: MapViewProps) {
  const motion = useMotionOK();
  const holder = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre | null>(null);
  const [basemap, setBasemap] = useState(true);
  const [failed, setFailed] = useState(false);
  const [popupNode] = useState(() => (typeof document === 'undefined' ? null : document.createElement('div')));
  const select = useRef(onSelect);
  select.current = onSelect;
  const latest = useRef(dots);
  latest.current = dots;
  const fitted = useRef(-1);

  useEffect(() => {
    let cancelled = false;
    let created: MapLibre | null = null;
    createMap(holder.current!, {}, () => cancelled).then(
      (base) => {
        if (!base) return;
        created = base.map;
        addDotLayers(base.map);
        base.map.on('click', (e: MapMouseEvent) => {
          // A generous box, so a finger can hit a small dot.
          const reach = window.matchMedia('(pointer: coarse)').matches ? 18 : 5;
          const hits = base.map.queryRenderedFeatures(
            [
              [e.point.x - reach, e.point.y - reach],
              [e.point.x + reach, e.point.y + reach],
            ],
            { layers: ['dots'] },
          );
          const amenity = base.map
            .queryRenderedFeatures(e.point)
            .find((f) => f.layer.id.startsWith('amenity-'));
          const id = hits[0]?.properties?.id as string | undefined;
          if (id) select.current(id);
          else if (amenity?.geometry.type === 'Point') {
            new Popup({ closeButton: true })
              .setLngLat(amenity.geometry.coordinates as [number, number])
              .setText(String(amenity.properties?.name ?? ''))
              .addTo(base.map);
          } else select.current(null);
        });
        base.map.on('mouseenter', 'dots', () => (base.map.getCanvas().style.cursor = 'pointer'));
        base.map.on('mouseleave', 'dots', () => (base.map.getCanvas().style.cursor = ''));
        setBasemap(base.basemap);
        setMap(base.map);
      },
      (e: unknown) => {
        console.warn(e);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      created?.remove();
      setMap(null);
    };
  }, []);

  useEffect(() => {
    map?.getSource<GeoJSONSource>('dots')?.setData(dotsData(dots));
  }, [map, dots]);

  useEffect(() => {
    if (!map || fitted.current === fitKey || latest.current.length === 0) return;
    const shown = latest.current.filter((d) => !d.dim);
    const list = shown.length ? shown : latest.current;
    const lons = list.map((d) => d.lon);
    const lats = list.map((d) => d.lat);
    map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: 40, maxZoom: 12, duration: fitted.current < 0 ? 0 : 250 },
    );
    fitted.current = fitKey;
  }, [map, fitKey, dots]);

  useEffect(() => {
    if (!map) return;
    for (const kind of ['stations', 'hospitals', 'schools'] as const) {
      const id = `amenity-${kind}`;
      const points = layers[kind];
      if (points && !map.getSource(id)) {
        map.addSource(id, { type: 'geojson', data: pointData(points) });
        map.addLayer(
          {
            id,
            type: 'symbol',
            source: id,
            layout: { 'icon-image': iconName(KIND_ICON[kind]), 'icon-allow-overlap': true, 'icon-size': kind === 'schools' ? 0.8 : 1 },
          },
          // Under the suburb dots.
          'dots',
        );
      } else if (!points && map.getSource(id)) {
        map.removeLayer(id);
        map.removeSource(id);
      }
    }
  }, [map, layers]);

  useEffect(() => {
    map?.setFilter('dots-hotspot', ['in', ['get', 'id'], ['literal', [...hotspots]]]);
  }, [map, hotspots]);

  // Pond ripple: distances from the chosen suburb, computed once per choice.
  // Keyed on the suburb, so a change of colour measure does not replay the ripple.
  const found = dots.find((d) => d.id === selectedId) ?? null;
  const chosenKey = found ? `${found.id}|${found.dim}` : '';
  const chosen = useMemo(() => found, [chosenKey]);
  const ring = useRef<{ id: string; km: number }[]>([]);
  const reached = useRef(0);
  useEffect(() => {
    ring.current = chosen
      ? latest.current
          .filter((d) => d.id !== chosen.id && !d.dim && !d.rural)
          .map((d) => ({ id: d.id, km: distanceKm(chosen, d) }))
          .filter((d) => d.km <= 20)
      : [];
    reached.current = 0;
    map?.setFilter('dots-lit', ['in', ['get', 'id'], ['literal', []]]);
  }, [map, chosen]);
  // The map redraws its tiles for every new filter, so send one only when the ring reached someone.
  const onReach = (km: number) => {
    const ids = ring.current.filter((d) => d.km <= km).map((d) => d.id);
    if (ids.length === reached.current) return;
    reached.current = ids.length;
    map?.setFilter('dots-lit', ['in', ['get', 'id'], ['literal', ids]]);
  };

  const hasPopup = popup !== null;
  useEffect(() => {
    if (!map) return;
    map.setFilter('dots-selected', ['==', ['get', 'id'], selectedId ?? '']);
    const dot = latest.current.find((d) => d.id === selectedId);
    if (!dot || !hasPopup || !popupNode) return;
    if (!map.getBounds().contains([dot.lon, dot.lat])) map.easeTo({ center: [dot.lon, dot.lat], duration: 250 });
    const bubble = new Popup({ maxWidth: '340px', closeOnClick: false, focusAfterOpen: false })
      .setLngLat([dot.lon, dot.lat])
      .setDOMContent(popupNode)
      .addTo(map);
    let removing = false;
    bubble.on('close', () => !removing && select.current(null));
    return () => {
      removing = true;
      bubble.remove();
    };
  }, [map, selectedId, hasPopup, popupNode]);

  return (
    <div className="relative">
      <div
        ref={holder}
        data-testid="map"
        data-ready={map ? 'true' : 'false'}
        className="h-[62dvh] min-h-80 w-full overflow-hidden rounded-sm border border-line"
        role="region"
        aria-label="Map of suburbs. The data table below lists the same suburbs."
      />
      {map && <Ripple map={map} at={chosen && !chosen.rural ? chosen : null} motion={motion} onReach={onReach} />}
      {!map && !failed && <p className="pointer-events-none absolute inset-0 grid place-items-center text-muted">Loading map…</p>}
      {failed && (
        <p role="alert" className="absolute inset-0 grid place-items-center p-4 text-center">
          This browser cannot draw the map. Use the data table below instead.
        </p>
      )}
      {map && !basemap && (
        <p className="absolute top-2 left-2 rounded-sm border border-line bg-solid px-3 py-1.5 text-xs" data-testid="no-basemap">
          The background map could not be loaded. Dots are still placed correctly.
        </p>
      )}
      {popupNode && createPortal(popup, popupNode)}
    </div>
  );
}
