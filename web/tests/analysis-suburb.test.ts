// P6 analysis: fingerprint verdict, neighbours (derived distance) and the year-one waterfall.
// Each takeaway is checked on a real suburb, a low-n suburb and a missing-data suburb.
import { describe, expect, it } from 'vitest';
import { fingerprint, fingerprintVerdict } from '../src/lib/analysis/fingerprint';
import { distanceKm, neighbourTakeaway, neighbourView } from '../src/lib/analysis/neighbours';
import { waterfallTakeaway, yearOneCosts } from '../src/lib/analysis/waterfall';
import { PLACEHOLDER_INPUTS, defaultsFor } from '../src/lib/rvbParams';
import { meta, row, suburbs } from './fixtures';

const find = (id: string) => suburbs.find((s) => s.id === id)!;
const dubbo = find('dubbo-2830-house_urban');
const thin = row({ id: 'thin', low_sample_price: true, n_price_24m: 9, low_sample_yield: true, n_pairs: 4, gain_pa_median: null });
const rural = row({ id: 'rural', segment: 'rural_house', centroid_rural: true, rent_median: null, n_rent: null, yield_12m: null });

describe('fingerprint', () => {
  it('real: places the suburb among NSW peers and states the pool', () => {
    const fp = fingerprint(dubbo, suburbs, meta);
    const price = fp.find((r) => r.metric === 'price')!;
    expect(price.own).toBe(dubbo.price);
    expect(price.values.length).toBeGreaterThan(100);
    expect(price.above! + price.below!).toBeLessThanOrEqual(1);
    const pct = Math.round(price.above! * 100);
    expect(fingerprintVerdict(dubbo, fp)).toMatch(new RegExp(`^Cheaper than ${pct}% of NSW house suburbs \\(n=[\\d,]+\\); yield higher than \\d+% of them`));
  });

  it('low n: the weak suburb gets no place and says so', () => {
    const fp = fingerprint(thin, [...suburbs, thin], meta);
    expect(fp.every((r) => r.own === null || r.metric === 'rent')).toBe(true);
    expect(fingerprintVerdict(thin, fp.map((r) => ({ ...r, own: null, above: null, below: null })))).toMatch(/^Too few sales/);
  });

  it('missing data: rural homes have no yield row value, never 0', () => {
    const fp = fingerprint(rural, [...suburbs, rural], meta);
    expect(fp.find((r) => r.metric === 'yield')!.own).toBeNull();
    expect(fp.find((r) => r.metric === 'yield')!.below).toBeNull();
  });
});

describe('neighbours (derived distance)', () => {
  it('haversine: Sydney to Parramatta is about 19 km', () => {
    expect(distanceKm({ lat: -33.8688, lon: 151.2093 }, { lat: -33.815, lon: 151.0011 })).toBeCloseTo(20.1, 0);
  });

  it('real: compares price with the neighbours within 10 km', () => {
    const syd = suburbs.find((s) => s.segment === 'unit' && s.lga === 'Parramatta' && s.lat !== null && !s.low_sample_price && s.centroid_rural !== true)!;
    const v = neighbourView(syd, suburbs, meta);
    expect(v.reason).toBeNull();
    expect(v.neighbours.every((n) => n.km <= 10 && n.row.segment === 'unit')).toBe(true);
    expect(neighbourTakeaway(syd, v)).toMatch(/(below|above) the median of [\d,]+ unit suburbs within 10 km|close to the median/);
  });

  it('low n: says the suburb has too few sales', () => {
    const syd = suburbs.find((s) => s.segment === 'unit' && s.lga === 'Parramatta' && s.lat !== null && s.centroid_rural !== true)!;
    const near = { ...thin, lat: syd.lat, lon: syd.lon, segment: 'unit' as const, centroid_rural: false };
    const v = neighbourView(near, [...suburbs, near], meta);
    expect(neighbourTakeaway(near, v)).toMatch(/too few sales to compare/);
  });

  it('missing: a rural centroid is not used for distances', () => {
    const v = neighbourView(rural, suburbs, meta);
    expect(v.neighbours).toEqual([]);
    expect(neighbourTakeaway(rural, v)).toMatch(/rural centroid/);
  });
});

describe('year-one waterfall (illustrative)', () => {
  it('real: uses the suburb price and rent through the Rent vs buy defaults', () => {
    const w = yearOneCosts(defaultsFor(dubbo, meta).inputs);
    expect(w.rent[0]!.amount).toBeCloseTo(dubbo.rent_median! * 52, 0);
    expect(w.buyTotal).toBeGreaterThan(0);
    expect(waterfallTakeaway(w)).toMatch(/Illustrative: placeholder rates/);
  });

  it('low n / missing: falls back to the labelled placeholders, never 0', () => {
    const w = yearOneCosts(defaultsFor(thin, meta).inputs);
    expect(w.rent[0]!.amount).toBeCloseTo(PLACEHOLDER_INPUTS.weeklyRent * 52, 0);
    expect(w.buy.every((s) => s.amount > 0)).toBe(true);
  });

  it('interest is the first year only, principal excluded', () => {
    const w = yearOneCosts({ ...PLACEHOLDER_INPUTS, price: 1_000_000, depositPct: 20, ratePct: 6 });
    const interest = w.buy.find((s) => s.key === 'interest')!.amount;
    expect(interest).toBeLessThan(800_000 * 0.06);
    expect(interest).toBeGreaterThan(800_000 * 0.058);
  });
});
