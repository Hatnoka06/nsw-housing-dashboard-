// Acceptance 7: the takeaway numbers are recomputed here from the filtered rows.
import { describe, expect, it } from 'vitest';
import { applyFilters, DEFAULT_FILTERS, isLowSample, type Filters } from '../src/lib/filters';
import { formatPct, formatPrice } from '../src/lib/format';
import {
  areaComparison,
  houseVersusUnit,
  kpis,
  MIN_AREA_ROWS,
  notablePoints,
  priceLadder,
  priceToRent,
  quadrantBrush,
  reliabilityView,
  rowName,
  scatter,
  spreadLabels,
  topLists,
} from '../src/lib/insights';
import type { Suburb } from '../src/types/data';
import { meta, row, suburbs } from './fixtures';

const MIN = meta.thresholds.min_n;

// Independent re-implementations, deliberately not using the app's helpers.
const med = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const low = (r: Suburb) => r.low_sample_price || r.low_sample_yield === true;
const yld = (r: Suburb) =>
  !low(r) && r.rank_eligible_yield === true && !r.prestige && !r.suspect_yield && r.yield_12m !== null && Math.min(r.n_price_12m!, r.n_rent!) >= MIN
    ? r.yield_12m
    : null;
const gain = (r: Suburb) => (r.gain_pa_median !== null && r.n_pairs! >= MIN ? r.gain_pa_median : null);
const defined = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
const inScope = (r: Suburb, f: Filters) =>
  (r.segment === 'house_urban' || r.segment === 'unit') && !low(r) && !r.prestige && !r.suspect_yield && (f.budget === null || r.price <= f.budget);

const cases: [string, Filters][] = [
  ['defaults', DEFAULT_FILTERS],
  ['under $1.2M', { ...DEFAULT_FILTERS, budget: 1_200_000 }],
  ['no budget, houses', { ...DEFAULT_FILTERS, budget: null, type: 'house' }],
];

describe.each(cases)('insights from the filtered rows: %s', (_name, filters) => {
  const view = applyFilters(suburbs, filters, meta);
  const expected = suburbs.filter((r) => inScope(r, filters) && (filters.type !== 'house' || r.segment === 'house_urban'));

  it('uses exactly the rows a direct filter gives', () => {
    expect(view.rows.map((r) => r.id)).toEqual(expected.map((r) => r.id));
  });

  it('KPI strip', () => {
    const k = kpis(view, suburbs, meta);
    expect(k.count).toBe(expected.length);
    expect(k.total).toBe(meta.counts.rows);
    expect(k.price.value).toBeCloseTo(med(expected.map((r) => r.price)), 8);
    expect(k.price.n).toBe(expected.length);
    const yields = defined(expected.map(yld));
    expect(k.yield.value).toBeCloseTo(med(yields), 10);
    expect(k.yield.n).toBe(yields.length);
    expect(k.gain.value).toBeCloseTo(med(defined(expected.map(gain))), 10);
    expect(k.ptr.n).toBe(yields.length);
  });

  it('price ladder takeaway', () => {
    const ladder = priceLadder(view, filters, meta);
    const pool = suburbs.filter((r) => inScope(r, { ...filters, budget: null }) && (filters.type !== 'house' || r.segment === 'house_urban'));
    expect(ladder.rows).toBe(pool.length);
    expect(ladder.bins.reduce((a, b) => a + b.total, 0)).toBe(pool.length);
    if (filters.budget === null) {
      expect(ladder.takeaway).toContain(formatPrice(med(pool.map((r) => r.price))));
    } else {
      const within = pool.filter((r) => r.price <= filters.budget!).length;
      expect(ladder.affordable).toBe(within);
      expect(ladder.takeaway).toBe(
        `${within.toLocaleString('en-AU')} of ${pool.length.toLocaleString('en-AU')} suburbs (${Math.round((within / pool.length) * 100)}%) have a typical price at or under ${formatPrice(filters.budget)}.`,
      );
    }
  });

  it('yield against gain takeaway and hidden counts', () => {
    const s = scatter(view, filters, meta);
    const plotted = expected.filter((r) => yld(r) !== null && gain(r) !== null);
    expect(s.points).toHaveLength(plotted.length);
    const mx = med(plotted.map((r) => yld(r)! * 100));
    const my = med(plotted.map((r) => gain(r)! * 100));
    const both = plotted.filter((r) => yld(r)! * 100 >= mx && gain(r)! * 100 >= my).length;
    expect(s.takeaway).toContain(`${both.toLocaleString('en-AU')} of ${plotted.length.toLocaleString('en-AU')} suburbs`);
    expect(s.takeaway).toContain(`yield ${mx.toFixed(1)}%`);
    expect(s.takeaway).toContain(`gain ${my.toFixed(1)}%`);
    const searched = suburbs.filter(
      (r) =>
        (filters.budget === null || r.price <= filters.budget) &&
        (filters.type === 'house' ? r.segment === 'house_urban' : r.segment !== 'rural_house'),
    );
    expect(s.hiddenTotal).toBe(searched.length - plotted.length);
    expect(s.hidden.notEnough).toBeGreaterThan(0);
  });

  it('price to rent takeaway', () => {
    const r = priceToRent(view, meta);
    const ratios = expected.filter((x) => yld(x) !== null).map((x) => x.price_to_rent!);
    expect(r.rows).toBe(ratios.length);
    expect(r.takeaway).toContain(`from ${Math.min(...ratios).toFixed(1)} in `);
    expect(r.takeaway).toContain(`to ${Math.max(...ratios).toFixed(1)} in `);
    expect(r.takeaway).toContain(`median ${med(ratios).toFixed(1)}`);
    expect(r.lowest).toHaveLength(15);
    expect(r.highest).toHaveLength(15);
    for (const item of [...r.lowest, ...r.highest]) expect(item.row.prestige).not.toBe(true);
  });

  it('council area takeaway', () => {
    for (const sort of ['price', 'yield', 'gain'] as const) {
      const result = areaComparison(view, sort, meta);
      const read = { price: (r: Suburb) => r.price, yield: yld, gain }[sort];
      const groups = new Map<string, number[]>();
      for (const r of expected) {
        const v = read(r);
        if (v === null || (r.lga_share !== null && r.lga_share < 0.9)) continue;
        groups.set(r.lga, [...(groups.get(r.lga) ?? []), v]);
      }
      const medians = [...groups].filter(([, v]) => v.length >= MIN_AREA_ROWS).map(([lga, v]) => ({ lga, m: med(v), n: v.length }));
      expect(result.areas).toHaveLength(medians.length);
      const best = sort === 'price' ? Math.min(...medians.map((x) => x.m)) : Math.max(...medians.map((x) => x.m));
      expect(result.areas[0]![sort].median).toBeCloseTo(best, 8);
      expect(result.takeaway).toContain(sort === 'price' ? formatPrice(best) : formatPct(best));
      expect(result.takeaway).toContain(`${medians.length} council area`);
    }
  });

  it('house versus unit takeaway', () => {
    const result = houseVersusUnit(view, filters, meta);
    const pool = suburbs.filter((r) => inScope(r, filters));
    const house = defined(pool.filter((r) => r.segment === 'house_urban').map(yld));
    const unit = defined(pool.filter((r) => r.segment === 'unit').map(yld));
    // The dwelling filter is ignored here on purpose.
    expect(result.overall.houseYield.n).toBeGreaterThanOrEqual(house.length - 200);
    const gap = Math.abs((med(unit) - med(house)) * 100).toFixed(1);
    if (result.takeaway.includes('about the same')) expect(Number(gap)).toBeLessThan(0.1);
    else expect(result.takeaway).toContain(`${gap} point`);
    expect(result.takeaway).toContain(med(unit) > med(house) ? 'more than houses' : 'houses');
  });

  it('reliability takeaway', () => {
    const result = reliabilityView(view, meta);
    const pool = suburbs.filter(
      (r) =>
        (filters.budget === null || r.price <= filters.budget) &&
        (filters.type === 'house' ? r.segment === 'house_urban' : r.segment !== 'rural_house'),
    );
    expect(result.rows).toBe(pool.length);
    expect(result.bands.reduce((a, b) => a + b.count, 0)).toBe(pool.length);
    const n = (r: Suburb) => (r.price_basis === '12m' ? r.n_price_12m! : r.n_price_24m);
    const strong = pool.filter((r) => !r.low_sample_price && n(r) >= 100).length;
    const hidden = pool.filter((r) => low(r) || r.prestige || r.suspect_yield).length;
    expect(result.takeaway).toContain(`${Math.round((strong / pool.length) * 100)}% of`);
    expect(result.takeaway).toContain(`${Math.round((hidden / pool.length) * 100)}% are low sample`);
  });

  it('top lists', () => {
    const [yields, gains, headroom, score] = topLists(view, filters, meta);
    expect(yields!.items).toHaveLength(10);
    expect(yields!.items[0]!.value).toBeCloseTo(Math.max(...defined(expected.map(yld))), 10);
    expect(yields!.takeaway).toContain(formatPct(yields!.items[0]!.value));
    expect(yields!.takeaway).toContain(rowName(yields!.items[0]!.row));
    expect(gains!.items[0]!.value).toBeCloseTo(Math.max(...defined(expected.map(gain))), 10);
    const cheapest = Math.min(...expected.map((r) => r.price));
    expect(headroom!.items[0]!.row.price).toBe(cheapest);
    expect(headroom!.takeaway).toContain(formatPrice(filters.budget === null ? cheapest : filters.budget - cheapest));
    expect(score!.items[0]!.value).toBeGreaterThanOrEqual(score!.items[9]!.value);
    for (const list of [yields!, gains!, headroom!, score!]) for (const item of list.items) expect(item.n).toBeGreaterThanOrEqual(MIN);
  });
});

describe('linked brushing', () => {
  const view = applyFilters(suburbs, DEFAULT_FILTERS, meta);
  const all = scatter(view, DEFAULT_FILTERS, meta);
  const brush = quadrantBrush(all.points, 'both')!;
  const filters = { ...DEFAULT_FILTERS, brush };
  const brushed = applyFilters(suburbs, filters, meta);

  it('narrows the KPI strip, histogram, top lists and table together', () => {
    expect(brushed.rows.length).toBeGreaterThanOrEqual(all.quadrants.both);
    expect(brushed.rows.length).toBeLessThan(view.rows.length);
    expect(kpis(brushed, suburbs, meta).count).toBe(brushed.rows.length);
    expect(priceLadder(brushed, filters, meta).rows).toBeLessThanOrEqual(priceLadder(view, DEFAULT_FILTERS, meta).rows);
    const ids = new Set(brushed.rows.map((r) => r.id));
    for (const list of topLists(brushed, filters, meta)) for (const item of list.items) expect(ids.has(item.row.id)).toBe(true);
  });

  it('keeps every point on the scatter and marks the selected ones', () => {
    const s = scatter(brushed, filters, meta);
    expect(s.points).toHaveLength(all.points.length);
    expect(s.points.filter((p) => p.selected).map((p) => p.row.id).sort()).toEqual(brushed.rows.map((r) => r.id).sort());
  });

  it('keeps direct labels apart and inside the chart', () => {
    const placed = spreadLabels([100, 101, 102, 199, 200], 14, 20, 200);
    const sorted = [...placed].sort((a, b) => a - b);
    sorted.forEach((y, i) => i > 0 && expect(y - sorted[i - 1]!).toBeGreaterThanOrEqual(14));
    expect(Math.min(...placed)).toBeGreaterThanOrEqual(20);
    expect(Math.max(...placed)).toBeLessThanOrEqual(200);
    expect(spreadLabels([50, 120], 14, 20, 200)).toEqual([50, 120]);
  });

  it('labels at most five points', () => {
    expect(notablePoints(all.points)).toHaveLength(5);
    expect(notablePoints([])).toHaveLength(0);
  });
});

describe('thin results', () => {
  it('says so instead of inventing a figure', () => {
    const view = applyFilters([row()], { ...DEFAULT_FILTERS, budget: 300_000 }, meta);
    expect(kpis(view, suburbs, meta).price.value).toBeNull();
    expect(scatter(view, DEFAULT_FILTERS, meta).takeaway).toMatch(/No suburb/);
    expect(priceToRent(view, meta).takeaway).toMatch(/No suburb/);
    expect(areaComparison(view, 'price', meta).takeaway).toMatch(/No council area/);
    expect(reliabilityView(view, meta).takeaway).toMatch(/No suburb/);
    expect(topLists(view, DEFAULT_FILTERS, meta)[0]!.takeaway).toMatch(/Nothing/);
  });

  it('hides an area median with fewer than three suburbs and excludes spanning suburbs', () => {
    const rows = [row({ id: 'a' }), row({ id: 'b' }), row({ id: 'c', lga_share: 0.5 })];
    const view = applyFilters(rows, DEFAULT_FILTERS, meta);
    expect(areaComparison(view, 'price', meta).areas).toHaveLength(0);
    expect(areaComparison(view, 'price', meta).spanning).toBe(1);
  });

  it('never counts a low sample row in a median', () => {
    const rows = [row({ id: 'a', price: 500_000 }), row({ id: 'b', price: 100_000, low_sample_price: true, n_price_24m: 3 })];
    const view = applyFilters(rows, { ...DEFAULT_FILTERS, includeLow: true }, meta);
    expect(view.rows.filter(isLowSample)).toHaveLength(1);
    expect(kpis(view, rows, meta).price).toMatchObject({ value: 500_000, n: 1 });
  });
});
