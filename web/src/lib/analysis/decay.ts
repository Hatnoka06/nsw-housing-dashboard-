// DERIVED: "How far you go for your budget" (Addendum 4, chart 3). Straight-line distance from
// the Sydney CBD (Town Hall, haversine) against the typical price, faceted house and unit on one
// price scale. The line is a descriptive LOESS (local linear, tricube, span 0.4) on log price, not
// a forecast. "Halves every N km" is only claimed when a log-linear fit within 80 km explains at
// least 30% of the variation and the slope is falling; otherwise the takeaway says there is no
// clear pattern. Rural-centroid points are not reliable locations and are left out.
import type { Meta, Segment, Suburb } from '../../types/data';
import { priceStat } from '../metrics';
import { distanceKm } from './neighbours';

export const CBD = { lat: -33.8732, lon: 151.2061 } as const;
export const FIT_KM = 80;
export const MIN_R2 = 0.3;

export interface DecayPoint {
  row: Suburb;
  km: number;
  price: number;
  n: number;
}

export interface DecayFacet {
  segment: Segment;
  points: DecayPoint[];
  /** LOESS curve as [km, price]. */
  curve: [number, number][];
  /** Km for the typical price to halve, when the fit supports a claim. */
  halfKm: number | null;
  r2: number | null;
}

export function kmFromCbd(row: Pick<Suburb, 'lat' | 'lon' | 'centroid_rural'>): number | null {
  if (row.lat === null || row.lon === null || row.centroid_rural === true) return null;
  return distanceKm(CBD, { lat: row.lat, lon: row.lon });
}

/** Local linear regression with tricube weights, evaluated on `at`. */
export function loess(xs: readonly number[], ys: readonly number[], at: readonly number[], span = 0.4): number[] {
  const n = xs.length;
  const q = Math.max(3, Math.min(n, Math.ceil(span * n)));
  return at.map((x0) => {
    const d = xs.map((x) => Math.abs(x - x0));
    const sorted = [...d].sort((a, b) => a - b);
    const h = sorted[q - 1]! || 1e-9;
    let sw = 0;
    let swx = 0;
    let swy = 0;
    let swxx = 0;
    let swxy = 0;
    for (let i = 0; i < n; i++) {
      const u = d[i]! / h;
      if (u >= 1) continue;
      const w = (1 - u ** 3) ** 3;
      sw += w;
      swx += w * xs[i]!;
      swy += w * ys[i]!;
      swxx += w * xs[i]! ** 2;
      swxy += w * xs[i]! * ys[i]!;
    }
    if (sw === 0) return NaN;
    const den = sw * swxx - swx ** 2;
    if (Math.abs(den) < 1e-12) return swy / sw;
    const b = (sw * swxy - swx * swy) / den;
    const a = (swy - b * swx) / sw;
    return a + b * x0;
  });
}

/** Ordinary least squares of y on x: slope, intercept and R². */
export function ols(xs: readonly number[], ys: readonly number[]): { slope: number; intercept: number; r2: number } | null {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
    syy += (ys[i]! - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: (sxy * sxy) / (sxx * syy) };
}

export function decay(rows: readonly Suburb[], meta: Meta, segments: readonly Segment[] = ['house_urban', 'unit']): DecayFacet[] {
  return segments.map((segment) => {
    const points: DecayPoint[] = [];
    for (const row of rows) {
      if (row.segment !== segment) continue;
      const km = kmFromCbd(row);
      const p = priceStat(row, meta);
      if (km === null || p.value === null || p.n === null) continue;
      points.push({ row, km, price: p.value, n: p.n });
    }
    if (points.length < 10) return { segment, points, curve: [], halfKm: null, r2: null };
    const xs = points.map((p) => p.km);
    const ys = points.map((p) => Math.log2(p.price));
    const maxKm = Math.max(...xs);
    const at = Array.from({ length: 40 }, (_, i) => (maxKm * i) / 39);
    const curve = loess(xs, ys, at)
      .map((y, i): [number, number] => [at[i]!, 2 ** y])
      .filter(([, y]) => Number.isFinite(y));
    const near = points.filter((p) => p.km <= FIT_KM);
    const fit = ols(
      near.map((p) => p.km),
      near.map((p) => Math.log2(p.price)),
    );
    const supported = fit !== null && fit.slope < 0 && fit.r2 >= MIN_R2;
    return { segment, points, curve, halfKm: supported ? -1 / fit.slope : null, r2: fit?.r2 ?? null };
  });
}
