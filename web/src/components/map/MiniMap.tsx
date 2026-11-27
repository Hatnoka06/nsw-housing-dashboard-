import type { Map as MapLibre } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { createMap, iconName, type Icon } from './base';

export interface Marker {
  icon: Icon;
  name: string;
  lat: number;
  lon: number;
}

/** A small, still map of a suburb point and its nearest services. */
export default function MiniMap({ markers, label }: { markers: Marker[]; label: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(markers);

  useEffect(() => {
    let cancelled = false;
    let created: MapLibre | null = null;
    const points = JSON.parse(key) as Marker[];
    const home = points[0]!;
    createMap(holder.current!, { interactive: false, center: [home.lon, home.lat] }, () => cancelled).then(
      (base) => {
        if (!base) return;
        created = base.map;
        base.map.addSource('near', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: points.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { icon: iconName(p.icon) } })),
          },
        });
        base.map.addLayer({ id: 'near', type: 'symbol', source: 'near', layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true, 'icon-size': 1.2 } });
        const lons = points.map((p) => p.lon);
        const lats = points.map((p) => p.lat);
        base.map.fitBounds(
          [
            [Math.min(...lons), Math.min(...lats)],
            [Math.max(...lons), Math.max(...lats)],
          ],
          // Extra room below, where the attribution sits.
          { padding: { top: 32, right: 32, bottom: 72, left: 32 }, maxZoom: 13, duration: 0 },
        );
      },
      (e: unknown) => {
        console.warn(e);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      created?.remove();
    };
  }, [key]);

  return (
    <div className="relative">
      <div ref={holder} data-testid="mini-map" role="img" aria-label={label} className="h-64 w-full overflow-hidden rounded-2xl border border-line" />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm">This browser cannot draw the map.</p>}
    </div>
  );
}
