import { describe, expect, it } from 'vitest';
import { CBD, decay, kmFromCbd, loess, ols } from '../src/lib/analysis/decay';
import { frontier, frontierPoints, type FrontierPoint } from '../src/lib/analysis/frontier';
import { funnel, Z95 } from '../src/lib/analysis/funnel';
import { ISOLINES, priceRentPoints, rentAtYield, shareAbove } from '../src/lib/analysis/isolines';
import { meta, row, suburbs } from './fixtures';

describe('yield isolines', () => {
  it('a point on the 4% line has a year of rent equal to 4% of the price', () => {
    expect(rentAtYield(520_000, 0.04) * 52).toBeCloseTo(20_800, 6);
  });

  it('needs a shown price and a shown rent; never treats missing as 0', () => {
    const thinRent = row({ id: 'a', n_rent: 3 });
    const noRent = row({ id: 'b', rent_median: null, n_rent: null });
    const ok = row({ id: 'c' });
    const pts = priceRentPoints([thinRent, noRent, ok], meta);
    expect(pts.map((p) => p.row.id)).toEqual(['c']);
    expect(pts[0]!.impliedYield).toBeCloseTo((ok.rent_median! * 52) / ok.price, 9);
  });

  it('shares above fall as the line rises (real data)', () => {
    const pts = priceRentPoints(suburbs, meta);
    const shares = ISOLINES.map((y) => shareAbove(pts, y));
    for (let i = 1; i < shares.length; i++) expect(shares[i]!).toBeLessThanOrEqual(shares[i - 1]!);
  });
});

describe('funnel', () => {
  it('is null for fewer than 10 shown figures', () => {
    expect(funnel([row()], meta, 'yield')).toBeNull();
  });

  it('bands narrow as the sample grows, and only shown figures are used', () => {
    const f = funnel(suburbs, meta, 'yield')!;
    const [lo20, hi20] = f.band(20, Z95);
    const [lo500, hi500] = f.band(500, Z95);
    expect(hi20 - lo20).toBeGreaterThan(hi500 - lo500);
    expect(f.points.every((p) => p.n >= meta.thresholds.min_n)).toBe(true);
  });

  it('gain uses the spread inside suburbs for the sampling term', () => {
    const f = funnel(suburbs, meta, 'gain')!;
    expect(f.k).toBeGreaterThan(0);
    for (const p of f.noise) {
      expect(p.outside95).toBe(false);
      expect(p.n).toBeLessThan(100);
    }
  });
});

describe('distance decay', () => {
  it('measures from the CBD and leaves out rural centroids and missing points', () => {
    expect(kmFromCbd({ lat: CBD.lat, lon: CBD.lon, centroid_rural: false })).toBeCloseTo(0, 6);
    expect(kmFromCbd({ lat: -33, lon: 151, centroid_rural: true })).toBeNull();
    expect(kmFromCbd({ lat: null, lon: 151, centroid_rural: false })).toBeNull();
  });

  it('ols recovers a known line and loess follows a straight line exactly', () => {
    const xs = [0, 10, 20, 30, 40, 50];
    const ys = xs.map((x) => 20 - x / 25);
    const f = ols(xs, ys)!;
    expect(f.slope).toBeCloseTo(-1 / 25, 9);
    expect(f.r2).toBeCloseTo(1, 9);
    loess(xs, ys, [5, 25, 45]).forEach((y, i) => expect(y).toBeCloseTo(20 - [5, 25, 45][i]! / 25, 6));
  });

  it('claims a halving distance only when the fit supports it (real data)', () => {
    const [house, unit] = decay(suburbs, meta);
    expect(house!.halfKm).not.toBeNull();
    expect(house!.halfKm!).toBeGreaterThan(5);
    expect(house!.r2!).toBeGreaterThanOrEqual(0.3);
    if (unit!.r2 !== null && unit!.r2 < 0.3) expect(unit!.halfKm).toBeNull();
  });

  it('too few points draws nothing and claims nothing', () => {
    const f = decay([row({ lat: -33.9, lon: 151.1, centroid_rural: false })], meta);
    expect(f[0]!.curve).toEqual([]);
    expect(f[0]!.halfKm).toBeNull();
  });
});

describe('frontier', () => {
  const p = (id: string, y: number, g: number, eligible = true): FrontierPoint => ({ row: row({ id }), yield: y, gain: g, eligible });

  it('keeps only points no eligible point beats on both', () => {
    const f = frontier([p('a', 0.05, 0.02), p('b', 0.04, 0.05), p('c', 0.03, 0.04), p('d', 0.06, 0.01), p('e', 0.07, 0.09, false)]);
    expect(f.map((x) => x.row.id)).toEqual(['b', 'a', 'd']);
  });

  it('weak figures are never eligible, and the budget keeps dearer suburbs out (real data)', () => {
    const all = frontierPoints(suburbs, meta, null);
    const cheap = frontierPoints(suburbs, meta, 900_000);
    expect(cheap.length).toBeLessThan(all.length);
    for (const x of all.filter((q) => q.eligible)) {
      expect(x.row.rank_eligible_growth).toBe(true);
      expect(x.row.n_pairs!).toBeGreaterThanOrEqual(100);
    }
  });
});
