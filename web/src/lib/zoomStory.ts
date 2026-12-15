// MAP ZOOM STORY (Addendum 2 §4): NSW → Greater Sydney → the current suburb's LGA → the suburb,
// one annotation per step. Pure: the sentences only state numbers the step itself computes, from
// the rows in view (the "lit" set) and positioned, non-rural suburbs.
import type { Meta, Suburb } from '../types/data';
import { CBD } from './analysis/decay';
import { formatInt, formatPrice, titleCase } from './format';
import { priceN, priceStat } from './metrics';

export type Bounds = [[number, number], [number, number]];

export interface ZoomStep {
  key: 'nsw' | 'sydney' | 'lga' | 'suburb';
  title: string;
  note: string;
  bounds: Bounds;
}

export const NSW: Bounds = [
  [140.9, -37.6],
  [153.7, -28.1],
];
/** Greater Sydney, roughly the GCCSA extent: Wollondilly to the Central Coast, the Blue Mountains to the sea. */
export const SYDNEY: Bounds = [
  [150.3, -34.35],
  [151.65, -33.0],
];

const placed = (r: Suburb): r is Suburb & { lat: number; lon: number } => r.lat !== null && r.lon !== null && r.centroid_rural !== true;
const inside = (r: { lat: number; lon: number }, [[w, s], [e, n]]: Bounds) => r.lon >= w && r.lon <= e && r.lat >= s && r.lat <= n;
const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;

function boundsOf(rows: { lat: number; lon: number }[], pad: number): Bounds {
  const lons = rows.map((r) => r.lon);
  const lats = rows.map((r) => r.lat);
  return [
    [Math.min(...lons) - pad, Math.min(...lats) - pad],
    [Math.max(...lons) + pad, Math.max(...lats) + pad],
  ];
}

export function zoomSteps(all: readonly Suburb[], lit: ReadonlySet<string>, meta: Meta, current: Suburb | null): ZoomStep[] {
  const pts = all.filter(placed);
  const hits = pts.filter((r) => lit.has(r.id));
  const syd = hits.filter((r) => inside(r, SYDNEY));
  const steps: ZoomStep[] = [];

  steps.push({
    key: 'nsw',
    title: 'All of New South Wales',
    note:
      hits.length === 0
        ? 'No suburb on the map matches the current filters.'
        : `${formatInt(hits.length)} placed suburbs match your filters; ${pct(syd.length, hits.length)} of them are in Greater Sydney.`,
    bounds: NSW,
  });

  const west = syd.filter((r) => r.lon < CBD.lon).length;
  steps.push({
    key: 'sydney',
    title: 'Greater Sydney',
    note:
      syd.length === 0
        ? 'None of the matching suburbs is in Greater Sydney.'
        : `${formatInt(west)} of the ${formatInt(syd.length)} matching Sydney suburbs (${pct(west, syd.length)}) sit west of the CBD.`,
    bounds: SYDNEY,
  });

  if (current && placed(current)) {
    const lga = pts.filter((r) => r.lga === current.lga);
    const lgaHits = lga.filter((r) => lit.has(r.id));
    const lgaName = titleCase(current.lga);
    steps.push({
      key: 'lga',
      title: lgaName,
      note: `${formatInt(lgaHits.length)} of ${lgaName}'s ${formatInt(lga.length)} placed suburb rows match your filters.`,
      bounds: boundsOf(lga, 0.02),
    });
    const p = priceStat(current, meta).value;
    const n = priceN(current);
    const name = `${titleCase(current.suburb)} (${current.segment === 'unit' ? 'units' : 'houses'})`;
    steps.push({
      key: 'suburb',
      title: name,
      note:
        p === null
          ? `${name}: too few sales to show a typical price.`
          : `${name}: typical price ${formatPrice(p)}, from ${formatInt(n ?? 0)} sales. ${lit.has(current.id) ? 'It matches your filters.' : 'It is outside your filters.'}`,
      bounds: boundsOf([current], 0.03),
    });
  }
  return steps;
}
