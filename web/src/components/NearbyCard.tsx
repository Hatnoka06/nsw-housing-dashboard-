import { GraduationCap, Hospital, TrainFront, type LucideIcon } from 'lucide-react';
import { lazy } from 'react';
import { useAmenities } from '../hooks/useAmenities';
import { DISTANCE_NOTE } from '../lib/constants';
import { formatInt, titleCase } from '../lib/format';
import { hasPosition, nearby, type Nearby } from '../lib/location';
import type { Amenities, Suburb } from '../types/data';
import { Card } from './Card';
import { LazyMount } from './LazyMount';
import type { Marker } from './map/MiniMap';

const MiniMap = lazy(() => import('./map/MiniMap'));

const ICON: Record<Nearby['kind'], LucideIcon> = { station: TrainFront, hospital: Hospital, school: GraduationCap };
const SOURCE = { station: 'stations', hospital: 'hospitals', school: 'schools' } as const;

function Map_({ row }: { row: Suburb }) {
  const { data, failed } = useAmenities(true);
  if (failed) return <p className="text-sm text-muted">The amenity points could not be loaded, so no map is shown.</p>;
  if (!data) return <div className="grid h-64 place-items-center text-muted">Loading map…</div>;
  return <MiniMap markers={markersFor(row, data)} label={`Map of ${titleCase(row.suburb)} with its nearest listed station, hospital site and school`} />;
}

function markersFor(row: Suburb, amenities: Amenities): Marker[] {
  const markers: Marker[] = [{ icon: 'home', name: row.suburb, lat: row.lat!, lon: row.lon! }];
  for (const item of nearby(row)) {
    const point = item.name === null ? undefined : amenities[SOURCE[item.kind]].find((p) => p.name === item.name);
    if (point) markers.push({ icon: item.kind, ...point });
  }
  return markers;
}

export function NearbyCard({ row }: { row: Suburb }) {
  return (
    <Card lift={false} labelledBy="nearby-title">
      <h2 id="nearby-title">Nearby</h2>
      <p className="mt-1 text-sm text-muted">
        {DISTANCE_NOTE} Hospitals are public hospital sites only; schools are government schools only.
        {row.centroid_rural === true && ' This is a large locality, so the point used is only a rough guide.'}
      </p>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <dl className="grid content-start gap-3">
          {nearby(row).map((item) => {
            const Icon = ICON[item.kind];
            return (
              <div key={item.kind} className="relative min-h-9 pl-12" data-nearby={item.kind}>
                <dt className="text-xs text-muted">
                  <span className="absolute top-0 left-0 grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  {item.label}
                </dt>
                <dd className="font-semibold">{item.text}</dd>
              </div>
            );
          })}
          <div className="pl-12">
            <dt className="text-xs text-muted">Government schools within 2 km</dt>
            <dd className="font-semibold">{row.n_school_2km === null ? 'Location not available' : formatInt(row.n_school_2km)}</dd>
          </div>
        </dl>
        {hasPosition(row) && (
          <LazyMount height={256}>
            <Map_ row={row} />
          </LazyMount>
        )}
      </div>
    </Card>
  );
}
