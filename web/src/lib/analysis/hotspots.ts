// DERIVED: "Value hotspots" (Addendum 4, chart 8). Suburbs whose price to rent is notably lower
// than their neighbours': at least 15% below the median of the same dwelling type within 10 km.
// Only high-reliability rows take part, on both sides: a rankable price to rent whose sample
// (the smaller of sales and bonds) is 100 or more. A neighbourhood needs at least three such
// neighbours. A rural-centroid point is not a reliable location and never takes part.
import type { Meta, Suburb } from '../../types/data';
import { priceToRentStat, rankablePriceToRent, reliability } from '../metrics';
import { quantile } from '../stats';
import { distanceKm, NEIGHBOUR_KM } from './neighbours';

export const HOTSPOT_BELOW = 0.15;
export const HOTSPOT_MIN_NEIGHBOURS = 3;

export interface Hotspot {
  id: string;
  ratio: number;
  neighbourMedian: number;
  neighbours: number;
  /** own / neighbour median − 1, negative. */
  diff: number;
}

const eligible = (r: Suburb, meta: Meta): r is Suburb & { lat: number; lon: number } =>
  r.lat !== null &&
  r.lon !== null &&
  r.centroid_rural !== true &&
  rankablePriceToRent(r, meta) !== null &&
  reliability(priceToRentStat(r, meta).n, meta.thresholds.min_n) === 'High';

export function valueHotspots(rows: readonly Suburb[], meta: Meta): Hotspot[] {
  const pool = rows.filter((r) => eligible(r, meta));
  const out: Hotspot[] = [];
  for (const r of pool) {
    const own = rankablePriceToRent(r, meta)!;
    const near = pool
      .filter((o) => o.id !== r.id && o.segment === r.segment && distanceKm(r, o) <= NEIGHBOUR_KM)
      .map((o) => rankablePriceToRent(o, meta)!)
      .sort((a, b) => a - b);
    if (near.length < HOTSPOT_MIN_NEIGHBOURS) continue;
    const med = quantile(near, 0.5)!;
    const diff = own / med - 1;
    if (diff <= -HOTSPOT_BELOW) out.push({ id: r.id, ratio: own, neighbourMedian: med, neighbours: near.length, diff });
  }
  return out.sort((a, b) => a.diff - b.diff);
}
