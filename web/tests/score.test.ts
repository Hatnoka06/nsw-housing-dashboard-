import { describe, expect, it } from 'vitest';
import { bestColumns, parseCompareIds } from '../src/lib/compare';
import { percentileRank } from '../src/lib/percentile';
import { positionsFor } from '../src/lib/position';
import { applyFilters, DEFAULT_FILTERS, type Filters } from '../src/lib/filters';
import { finderLists, GOAL_WEIGHTS, paginate, rebalanceWeights, scoreRows, sortRanked } from '../src/lib/score';
import { meta, row, suburbs } from './fixtures';

const filters: Filters = { ...DEFAULT_FILTERS, type: 'house', goal: 'invest' };
const lists = (f: Filters, rows = suburbs) => finderLists(applyFilters(rows, f, meta), f.budget, meta);

describe('percentileRank', () => {
  it('runs from 0 to 100 and shares ties', () => {
    expect(percentileRank([1, 2, 3, 4, 5], 1)).toBe(0);
    expect(percentileRank([1, 2, 3, 4, 5], 3)).toBe(50);
    expect(percentileRank([1, 2, 3, 4, 5], 5)).toBe(100);
    expect(percentileRank([1, 2, 2, 3], 2)).toBe(50);
    expect(percentileRank([7], 7)).toBe(100);
  });
});

describe('acceptance 1: budget 1,500,000, House, Invest (real data)', () => {
  const matches = lists(filters);
  const { ranked } = scoreRows(matches.within, GOAL_WEIGHTS.invest, meta);

  it('only returns house rows at or under budget', () => {
    expect(ranked.length).toBeGreaterThan(100);
    for (const { row: r } of ranked) {
      expect(r.price).toBeLessThanOrEqual(1_500_000);
      expect(r.segment).toBe('house_urban');
    }
  });

  it('is ranked by the weighted percentile score', () => {
    ranked.forEach((item, i) => {
      expect(item.rank).toBe(i + 1);
      // Within the complete rows, and then within the partial ones.
      if (i > 0 && item.partial === ranked[i - 1]!.partial) expect(item.score).toBeLessThanOrEqual(ranked[i - 1]!.score);
      let total = 0;
      let weight = 0;
      for (const c of ['affordability', 'yield', 'growth'] as const) {
        const p = item.parts[c];
        if (p === null) continue;
        total += p * GOAL_WEIGHTS.invest[c];
        weight += GOAL_WEIGHTS.invest[c];
      }
      expect(item.score).toBeCloseTo(total / weight, 8);
    });
  });

  it('leaves low sample, suspect and prestige rows out by default', () => {
    for (const { row: r } of ranked) {
      expect(r.low_sample_yield).not.toBe(true);
      expect(r.low_sample_price).toBe(false);
      expect(r.prestige).not.toBe(true);
      expect(r.suspect_yield).not.toBe(true);
    }
    expect(matches.unranked).toHaveLength(0);
  });

  it('never ranks them on yield even when the reader includes them', () => {
    const open = lists({ ...filters, budget: 5_000_000, includeLow: true, includePrestige: true, includeSuspect: true });
    const all = scoreRows(open.within, GOAL_WEIGHTS.invest, meta);
    expect(all.ranked.some((x) => x.row.prestige || x.row.suspect_yield)).toBe(true);
    for (const { row: r, parts } of all.ranked) {
      expect(r.low_sample_price || r.low_sample_yield === true).toBe(false);
      if (r.suspect_yield || r.prestige) expect(parts.yield).toBeNull();
    }
    for (const key of ['yield', 'ptr'] as const) {
      for (const dir of ['asc', 'desc'] as const) {
        const sorted = sortRanked(all.ranked, key, dir, meta);
        const firstExcluded = sorted.findIndex((x) => x.parts.yield === null);
        expect(firstExcluded).toBeGreaterThan(0);
        expect(sorted.slice(firstExcluded).every((x) => x.parts.yield === null)).toBe(true);
      }
    }
  });

  it('lists included low sample rows separately instead of ranking them', () => {
    const open = lists({ ...filters, includeLow: true });
    expect(open.unranked.length).toBeGreaterThan(0);
    for (const r of open.unranked) expect(r.low_sample_price || r.low_sample_yield === true).toBe(true);
  });

  it('puts stretch rows between p25 and the median', () => {
    expect(matches.stretch.length).toBeGreaterThan(0);
    for (const r of matches.stretch) {
      expect(r.price).toBeGreaterThan(1_500_000);
      expect(r.price_p25_24m!).toBeLessThanOrEqual(1_500_000);
    }
  });
});

describe('scoring', () => {
  it('scores a row on the measures it has and marks it partial', () => {
    const rows = [
      row({ id: 'full', price: 900_000 }),
      row({ id: 'thin', price: 500_000, gain_pa_median: null, n_pairs: 3, rank_eligible_yield: false, prestige: true }),
    ];
    const { ranked } = scoreRows(rows, GOAL_WEIGHTS.invest, meta);
    const thin = ranked.find((x) => x.row.id === 'thin')!;
    expect(thin.partial).toBe(true);
    expect(thin.parts.yield).toBeNull();
    expect(thin.score).toBe(100);
    expect(ranked.find((x) => x.row.id === 'full')!.partial).toBe(false);
  });

  it('never lets a partial row outrank a complete one, whatever its score', () => {
    const rows = [
      row({ id: 'full', price: 900_000 }),
      row({ id: 'thin', price: 500_000, gain_pa_median: null, n_pairs: 3, rank_eligible_yield: false, prestige: true }),
    ];
    const { ranked } = scoreRows(rows, GOAL_WEIGHTS.invest, meta);
    expect(ranked.map((x) => [x.row.id, x.rank])).toEqual([['full', 1], ['thin', 2]]);
    expect(ranked[1]!.score).toBeGreaterThan(ranked[0]!.score);
    for (const dir of ['asc', 'desc'] as const) expect(sortRanked(ranked, 'score', dir, meta).map((x) => x.row.id)).toEqual(['full', 'thin']);
  });

  it('ranks every complete row before every partial one in the real data', () => {
    for (const weights of Object.values(GOAL_WEIGHTS)) {
      const { ranked } = scoreRows(finderLists(applyFilters(suburbs, DEFAULT_FILTERS, meta), null, meta).within, weights, meta);
      const first = ranked.findIndex((x) => x.partial);
      expect(first).toBeGreaterThan(0);
      expect(ranked.slice(first).every((x) => x.partial)).toBe(true);
      expect(ranked.map((x) => x.rank)).toEqual(ranked.map((_, i) => i + 1));
    }
  });

  it('does not rank a row with none of the weighted measures', () => {
    const rural = row({ segment: 'rural_house', price_basis: '24m', yield_12m: null, low_sample_yield: null, rank_eligible_yield: null, gain_pa_median: null, n_pairs: null });
    const out = scoreRows([rural], { affordability: 0, yield: 60, growth: 40 }, meta);
    expect(out.ranked).toHaveLength(0);
    expect(out.unscored).toHaveLength(1);
  });

  it('ignores a gain based on fewer than 20 resales', () => {
    const { ranked } = scoreRows([row({ n_pairs: 19 })], GOAL_WEIGHTS.live, meta);
    expect(ranked[0]!.parts.growth).toBeNull();
  });

  it('rewards cheaper, higher yielding and faster growing rows', () => {
    const good = row({ id: 'good', price: 600_000, yield_12m: 0.06, gain_pa_median: 0.09 });
    const poor = row({ id: 'poor', price: 1_400_000, yield_12m: 0.02, gain_pa_median: 0.01 });
    const { ranked } = scoreRows([poor, good], GOAL_WEIGHTS.live, meta);
    expect(ranked.map((x) => [x.row.id, x.score])).toEqual([['good', 100], ['poor', 0]]);
  });
});

describe('weights and paging', () => {
  it('keeps custom weights summing to 100', () => {
    let w = { affordability: 34, yield: 33, growth: 33 };
    for (const [key, value] of [['yield', 70], ['growth', 100], ['affordability', 45], ['yield', 0], ['growth', 12.4]] as const) {
      w = rebalanceWeights(w, key, value);
      expect(w.affordability + w.yield + w.growth).toBe(100);
      expect(Math.min(w.affordability, w.yield, w.growth)).toBeGreaterThanOrEqual(0);
    }
  });

  it('clamps the page number', () => {
    const items = Array.from({ length: 60 }, (_, i) => i);
    expect(paginate(items, 3, 25)).toMatchObject({ page: 3, pages: 3 });
    expect(paginate(items, 99, 25).items).toHaveLength(10);
    expect(paginate([], 4, 25)).toMatchObject({ page: 1, pages: 1, items: [] });
  });
});

describe('position among peers', () => {
  it('ranks within the same segment and LGA, eligible rows only', () => {
    const target = row({ id: 't', price: 900_000 });
    const all = [
      target,
      row({ id: 'hi', price: 1_500_000 }),
      row({ id: 'lo', price: 500_000, lga: 'Elsewhere' }),
      row({ id: 'unit', segment: 'unit', price: 100_000 }),
      row({ id: 'low', price: 200_000, low_sample_price: true, n_price_24m: 5 }),
    ];
    const p = positionsFor(target, all, meta);
    expect(p.price.nsw).toEqual({ percentile: 50, rank: 2, pool: 3 });
    expect(p.price.lga).toEqual({ percentile: 0, rank: 2, pool: 2 });
  });

  it('ranks 1 as the highest value and lets ties share a rank', () => {
    const all = [900, 700, 700, 500].map((k, i) => row({ id: `r${i}`, price: k * 1000 }));
    expect(all.map((r) => positionsFor(r, all, meta).price.nsw.rank)).toEqual([1, 2, 2, 4]);
  });

  it('gives a prestige row no yield position', () => {
    const target = row({ prestige: true, rank_eligible_yield: false });
    const p = positionsFor(target, [target, row({ id: 'o' })], meta);
    expect(p.yield.nsw.percentile).toBeNull();
    expect(p.yield.nsw.rank).toBeNull();
    expect(p.yield.reason).toMatch(/Prestige/);
  });
});

describe('compare helpers', () => {
  it('reads at most four unique ids', () => {
    expect(parseCompareIds('a,b,a,,c,d,e')).toEqual(['a', 'b', 'c', 'd']);
    expect(parseCompareIds(null)).toEqual([]);
  });

  it('highlights the best column only when there is something to compare', () => {
    expect([...bestColumns([3, null, 1, 3], 'max')]).toEqual([0, 3]);
    expect([...bestColumns([3, null, 1], 'min')]).toEqual([2]);
    expect(bestColumns([3, null], 'max').size).toBe(0);
    expect(bestColumns([2, 2], 'max').size).toBe(0);
  });
});
