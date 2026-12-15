// DERIVED: "Against its neighbours" (Addendum 4, chart 6). Straight-line distance between suburb
// points (haversine on lat/lon), the same dwelling type within 10 km, and how this suburb compares
// with their median on price, rent, yield and gain. A point placed at a rural centroid is not a
// reliable location, so rural-centroid rows are left out of distances on both sides.
import { formatInt, formatPct, titleCase } from '../format';
import { gainStat, isRankableRow, priceStat, rankableYield, rentStat } from '../metrics';
import { quantile } from '../stats';
import type { Meta, Suburb } from '../../types/data';

export const NEIGHBOUR_KM = 10;
export const NB_METRICS = ['price', 'rent', 'yield', 'gain'] as const;
export type NbMetric = (typeof NB_METRICS)[number];

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

const READ: Record<NbMetric, (r: Suburb, meta: Meta) => number | null> = {
  price: (r, meta) => (isRankableRow(r, meta) ? priceStat(r, meta).value : null),
  rent: (r, meta) => rentStat(r, meta).value,
  yield: rankableYield,
  gain: (r, meta) => (isRankableRow(r, meta) ? gainStat(r, meta).value : null),
};

const located = (r: Suburb): r is Suburb & { lat: number; lon: number } => r.lat !== null && r.lon !== null && r.centroid_rural !== true;

export interface Neighbour {
  row: Suburb;
  km: number;
}

export interface NbMetricRow {
  metric: NbMetric;
  own: number | null;
  /** Neighbours with a value for this metric. */
  values: { id: string; name: string; value: number; km: number }[];
  median: number | null;
}

export interface NeighbourView {
  /** Why there is no comparison, or null. */
  reason: string | null;
  neighbours: Neighbour[];
  metrics: NbMetricRow[];
}

export function neighbourView(row: Suburb, all: readonly Suburb[], meta: Meta, km = NEIGHBOUR_KM): NeighbourView {
  if (!located(row)) {
    return {
      reason: row.centroid_rural === true ? 'This suburb is placed at a rural centroid, so distances from it are not reliable.' : 'This suburb has no location.',
      neighbours: [],
      metrics: [],
    };
  }
  const neighbours = all
    .filter((r) => r.id !== row.id && r.segment === row.segment && located(r))
    .map((r) => ({ row: r, km: distanceKm(row, r as { lat: number; lon: number }) }))
    .filter((n) => n.km <= km)
    .sort((a, b) => a.km - b.km);
  const metrics = NB_METRICS.map((metric) => {
    const values = neighbours.flatMap((n) => {
      const v = READ[metric](n.row, meta);
      return v === null ? [] : [{ id: n.row.id, name: titleCase(n.row.suburb), value: v, km: n.km }];
    });
    const sorted = values.map((v) => v.value).sort((a, b) => a - b);
    return { metric, own: READ[metric](row, meta), values, median: quantile(sorted, 0.5) };
  });
  return { reason: null, neighbours, metrics };
}

const KIND = { house_urban: 'house', unit: 'unit', rural_house: 'rural home' } as const;

/** The computed takeaway: price against the neighbours' median, in plain words. */
export function neighbourTakeaway(row: Suburb, v: NeighbourView): string {
  const name = titleCase(row.suburb);
  if (v.reason) return v.reason;
  const price = v.metrics.find((m) => m.metric === 'price')!;
  const n = price.values.length;
  if (n === 0) return `No other ${KIND[row.segment]} suburbs within ${NEIGHBOUR_KM} km have enough sales to compare.`;
  if (price.own === null) return `${name} has too few sales to compare with its ${formatInt(n)} neighbours within ${NEIGHBOUR_KM} km.`;
  const diff = price.own / price.median! - 1;
  if (Math.abs(diff) < 0.05) {
    return `${name}'s typical price is close to the median of ${formatInt(n)} ${KIND[row.segment]} suburbs within ${NEIGHBOUR_KM} km.`;
  }
  return `${name}'s typical price is ${formatPct(Math.abs(diff), 0)} ${diff < 0 ? 'below' : 'above'} the median of ${formatInt(n)} ${KIND[row.segment]} suburbs within ${NEIGHBOUR_KM} km.`;
}
