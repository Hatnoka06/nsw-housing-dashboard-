import { describe, expect, it } from 'vitest';
import { applyFilters, BUDGET_MAX, BUDGET_MIN, priceToSlider, sliderToPrice } from '../src/lib/filters';
import { activeWeights, parseFinderParams, toFinderParams, type FinderState } from '../src/lib/finderParams';
import { finderLists, scoreRows, sortRanked } from '../src/lib/score';
import { amenities, dataset, meta, suburbs } from './fixtures';

const DEFAULT_STATE = parseFinderParams(new URLSearchParams());
const roundTrip = (s: FinderState) => parseFinderParams(new URLSearchParams(toFinderParams(s).toString()));

const busy: FinderState = {
  ...DEFAULT_STATE,
  budget: 1_234_567,
  type: 'house',
  rural: true,
  goal: 'custom',
  custom: { affordability: 10, yield: 65, growth: 25 },
  lgas: [dataset.lgas[0]!, 'The Hills', 'A, comma & ampersand'],
  search: 'park & ride',
  priceMin: 400_000,
  priceMax: 2_000_000,
  yieldMin: 3.5,
  yieldMax: 6,
  gainMin: -1.5,
  gainMax: 9,
  ptrMin: 15,
  ptrMax: 40,
  landMin: 300,
  landMax: 900,
  minN: 50,
  includeLow: true,
  includePrestige: true,
  includeSuspect: true,
  includeUnstable: false,
  includeSpanning: false,
  maxKmStation: 2.5,
  maxKmHospital: 10,
  minSchools: 2,
  nearStation: 'Castle Hill',
  nearKm: 3,
  brush: { yieldMin: 3.2, yieldMax: 5.5, gainMin: -0.5, gainMax: 8.25 },
  sort: 'price',
  dir: 'desc',
  page: 3,
  stretchPage: 2,
  unrankedPage: 4,
};

describe('acceptance 5: Finder URL state', () => {
  it('round trips the defaults', () => {
    expect(roundTrip(DEFAULT_STATE)).toEqual(DEFAULT_STATE);
  });

  it('round trips every field', () => {
    expect(roundTrip(busy)).toEqual(busy);
  });

  it('restores the same results from the copied URL', () => {
    const results = (s: FinderState) => {
      const view = applyFilters(suburbs, s, meta, amenities.stations);
      const { ranked } = scoreRows(finderLists(view, s.budget, meta).within, activeWeights(s), meta);
      return sortRanked(ranked, s.sort, s.dir, meta).map((x) => x.row.id);
    };
    const state: FinderState = { ...DEFAULT_STATE, budget: 1_800_000, type: 'house', minN: 30, yieldMin: 2.5, sort: 'price', dir: 'desc' };
    expect(results(state).length).toBeGreaterThan(0);
    expect(results(roundTrip(state))).toEqual(results(state));
  });

  it('falls back safely on junk', () => {
    const s = parseFinderParams(
      new URLSearchParams('budget=abc&type=castle&goal=win&w=1-2-3&miny=-4&minn=x&sort=zzz&dir=up&page=-2'),
    );
    expect(s).toEqual(DEFAULT_STATE);
  });

  it('clamps the budget to the slider range and allows no budget', () => {
    expect(parseFinderParams(new URLSearchParams('budget=1')).budget).toBe(BUDGET_MIN);
    expect(parseFinderParams(new URLSearchParams('budget=99999999')).budget).toBe(BUDGET_MAX);
    expect(parseFinderParams(new URLSearchParams('budget=any')).budget).toBeNull();
  });
});

describe('price slider', () => {
  it('is a monotonic log scale with exact ends', () => {
    expect(sliderToPrice(0)).toBe(BUDGET_MIN);
    expect(sliderToPrice(1000)).toBe(BUDGET_MAX);
    let last = 0;
    for (let p = 0; p <= 1000; p++) {
      const b = sliderToPrice(p);
      expect(b).toBeGreaterThanOrEqual(last);
      last = b;
    }
    expect(Math.abs(sliderToPrice(priceToSlider(1_500_000)) - 1_500_000)).toBeLessThanOrEqual(25_000);
  });
});
