import { describe, expect, it } from 'vitest';
import {
  activePredicates,
  applyFilters,
  chipsFor,
  DEFAULT_FILTERS,
  describeFilters,
  mostRestrictive,
  parseFilters,
  QUALITY_IDS,
  segmentsFor,
  typeFromSegments,
  writeFilters,
  type Filters,
} from '../src/lib/filters';
import { haversineKm } from '../src/lib/geo';
import { amenities, meta, row, suburbs } from './fixtures';

const base: Filters = { ...DEFAULT_FILTERS, budget: null, type: 'both', rural: true };
const rows = [
  row({ id: 'a', price: 900_000 }),
  row({ id: 'b', segment: 'unit', price: 600_000, land_median: null, n_land: null }),
  row({ id: 'c', segment: 'rural_house', price: 700_000, price_basis: '24m', yield_12m: null, price_to_rent: null, low_sample_yield: null, suspect_yield: null, prestige: null, rank_eligible_yield: null, gain_pa_median: null, n_pairs: null }),
  row({ id: 'd', lga: 'Elsewhere', suburb: 'FARAWAY', price: 800_000, yield_12m: 0.05, price_to_rent: 20, land_median: 900, km_station: null, station_name: null, km_hospital: 30, n_school_2km: 0, lat: -31, lon: 149 }),
];
const ids = (over: Partial<Filters>, source = rows) => applyFilters(source, { ...base, ...over }, meta, amenities.stations).rows.map((r) => r.id);

describe('dwelling types', () => {
  it('covers every combination of the three segments', () => {
    expect(ids({})).toEqual(['a', 'b', 'c', 'd']);
    expect(ids({ type: 'house', rural: false })).toEqual(['a', 'd']);
    expect(ids({ type: 'unit', rural: true })).toEqual(['b', 'c']);
    expect(ids({ type: 'none', rural: true })).toEqual(['c']);
    for (const type of ['house', 'unit', 'both', 'none'] as const) {
      for (const rural of [true, false]) {
        const segments = new Set(segmentsFor(type, rural));
        if (segments.size) expect(typeFromSegments(segments)).toEqual({ type, rural });
      }
    }
  });
});

describe('each filter', () => {
  it('budget, LGA, search and price range', () => {
    expect(ids({ budget: 700_000 })).toEqual(['b', 'c']);
    expect(ids({ lgas: ['Elsewhere'] })).toEqual(['d']);
    expect(ids({ search: ' faraw ' })).toEqual(['d']);
    expect(ids({ priceMin: 700_000, priceMax: 850_000 })).toEqual(['c', 'd']);
  });

  it('yield, gain, price to rent and land drop rows without the figure', () => {
    expect(ids({ yieldMin: 4.5 })).toEqual(['d']);
    expect(ids({ yieldMax: 4 })).toEqual(['a', 'b']);
    expect(ids({ gainMin: 5 })).toEqual(['a', 'b', 'd']);
    expect(ids({ ptrMax: 21 })).toEqual(['d']);
    expect(ids({ landMin: 700 })).toEqual(['d']);
    expect(ids({ landMax: 700 })).toEqual(['a', 'c']);
  });

  it('minimum sample size only bites above the data threshold', () => {
    expect(ids({ minN: 20 })).toHaveLength(4);
    expect(ids({ minN: 150 })).toEqual(['c']);
  });

  it('distance filters treat an unknown distance as not matching', () => {
    expect(ids({ maxKmStation: 10 })).toEqual(['a', 'b', 'c']);
    expect(ids({ maxKmHospital: 10 })).toEqual(['a', 'b', 'c']);
    expect(ids({ minSchools: 1 })).toEqual(['a', 'b', 'c']);
  });

  it('near a station uses straight line distance from the suburb point', () => {
    const station = amenities.stations.find((s) => s.name === 'Castle Hill')!;
    const found = ids({ nearStation: 'Castle Hill', nearKm: 2 }, suburbs);
    expect(found).toContain('castle-hill-2154-house_urban');
    for (const id of found) {
      const r = suburbs.find((x) => x.id === id)!;
      expect(haversineKm(r.lat!, r.lon!, station.lat, station.lon)).toBeLessThanOrEqual(2);
    }
    expect(ids({ nearStation: 'No Such Station' }, suburbs)).toHaveLength(0);
  });

  it('waits for the station list before applying the near filter', () => {
    const view = applyFilters(rows, { ...base, nearStation: 'Castle Hill' }, meta);
    expect(view.rows).toHaveLength(4);
  });

  it('the brush needs both a rankable yield and a gain', () => {
    expect(ids({ brush: { yieldMin: 3, yieldMax: 4, gainMin: 5, gainMax: 7 } })).toEqual(['a', 'b']);
  });
});

describe('safe defaults and quality toggles', () => {
  const flagged = [
    row({ id: 'ok' }),
    row({ id: 'low', low_sample_price: true, n_price_24m: 5 }),
    row({ id: 'lowyield', low_sample_yield: true, rank_eligible_yield: false }),
    row({ id: 'pres', prestige: true, rank_eligible_yield: false }),
    row({ id: 'sus', suspect_yield: true, rank_eligible_yield: false }),
    row({ id: 'wobbly', unstable_growth: true }),
    row({ id: 'span', lga_share: 0.6 }),
  ];

  it('hide low sample, prestige and suspect rows and count why', () => {
    const view = applyFilters(flagged, base, meta);
    expect(view.rows.map((r) => r.id)).toEqual(['ok', 'wobbly', 'span']);
    expect(view.hidden).toEqual({ low: 2, prestige: 1, suspect: 1, unstable: 0, spanning: 0 });
    expect(view.hiddenTotal).toBe(4);
  });

  it('can include or exclude each group', () => {
    const all = ids({ includeLow: true, includePrestige: true, includeSuspect: true }, flagged);
    expect(all).toHaveLength(7);
    expect(ids({ includeUnstable: false, includeSpanning: false }, flagged)).toEqual(['ok']);
  });

  it('only counts rows as hidden when the search itself would have shown them', () => {
    const view = applyFilters(flagged, { ...base, budget: 300_000 }, meta);
    expect(view.hiddenTotal).toBe(0);
  });
});

describe('shared view', () => {
  const filters: Filters = { ...DEFAULT_FILTERS, lgas: ['Newcastle'], yieldMin: 3 };
  const view = applyFilters(suburbs, filters, meta);

  it('counts "x of y" against every row in the file', () => {
    expect(view.total).toBe(meta.counts.rows);
    const direct = suburbs.filter((r) => activePredicates(filters, meta).every((p) => p.test(r)));
    expect(view.rows).toEqual(direct);
  });

  it('can drop single filters without recomputing from scratch', () => {
    const noBudget = applyFilters(suburbs, { ...filters, budget: null }, meta).rows;
    expect(view.except('budget')).toEqual(noBudget);
    expect(view.except(...QUALITY_IDS).length).toBeGreaterThanOrEqual(view.rows.length);
  });
});

describe('most restrictive filter', () => {
  it('names the filter whose removal brings back the most rows', () => {
    const filters: Filters = { ...base, lgas: ['Elsewhere'], priceMax: 850_000, budget: 650_000 };
    const view = applyFilters(rows, filters, meta);
    expect(view.rows).toHaveLength(0);
    const worst = mostRestrictive(view)!;
    // Without the budget only d matches; without the LGA only b does; both give one row.
    expect(worst.gain).toBe(1);
    const yieldBlock = mostRestrictive(applyFilters(rows, { ...base, yieldMin: 20 }, meta))!;
    expect(yieldBlock.label).toBe('Gross yield at least 20%');
    expect(yieldBlock.gain).toBe(4);
    expect(applyFilters(rows, { ...base, yieldMin: 20, ...yieldBlock.clear }, meta).rows).toHaveLength(4);
  });

  it('returns nothing when no single filter is to blame', () => {
    const view = applyFilters(rows, { ...base, yieldMin: 20, priceMax: 1 }, meta);
    expect(mostRestrictive(view)).toBeNull();
  });
});

describe('chips and summary', () => {
  it('shows one removable chip for each chosen filter and none for untouched defaults', () => {
    expect(chipsFor(DEFAULT_FILTERS, meta).map((c) => c.id)).toEqual(['budget']);
    const filters: Filters = { ...DEFAULT_FILTERS, type: 'unit', lgas: ['Orange'], includePrestige: true, maxKmStation: 2 };
    const chips = chipsFor(filters, meta);
    expect(chips.map((c) => c.id)).toEqual(['budget', 'type', 'lga', 'station', 'includePrestige']);
    let cleared = filters;
    for (const chip of chips) cleared = { ...cleared, ...chip.clear };
    expect(cleared).toEqual({ ...DEFAULT_FILTERS, budget: null });
  });

  it('summarises the filters in one line', () => {
    expect(describeFilters(DEFAULT_FILTERS, meta)).toBe('Houses and units · Budget up to $1.5M');
  });
});

describe('filter URL state', () => {
  it('keeps unrelated parameters when writing filters', () => {
    const p = writeFilters({ ...DEFAULT_FILTERS, minSchools: 2 }, new URLSearchParams('ids=a,b&page=3&schools=9'));
    expect(p.get('ids')).toBe('a,b');
    expect(p.get('page')).toBe('3');
    expect(p.getAll('schools')).toEqual(['2']);
  });

  it('does not select nothing from a stray type=none', () => {
    expect(parseFilters(new URLSearchParams('type=none')).type).toBe('both');
    expect(parseFilters(new URLSearchParams('type=none&rural=1'))).toMatchObject({ type: 'none', rural: true });
  });
});
