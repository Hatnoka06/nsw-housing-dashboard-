import { describe, expect, it } from 'vitest';
import { flagsFor } from '../src/lib/flags';
import { formatDate, formatPct, formatPrice, formatMonth, titleCase, windowStart, NOT_AVAILABLE } from '../src/lib/format';
import { DataError, parseMeta, parseSuburbs, readSuburbs } from '../src/lib/loadData';
import {
  changeStat,
  gainRange,
  gainStat,
  holdStat,
  priceBasisText,
  priceRange,
  priceStat,
  priceToRentStat,
  reliability,
  rentStat,
  shareWarning,
  suburbMedian24Stat,
  yieldBasisText,
  yieldStat,
} from '../src/lib/metrics';
import { suburbSchema } from '../src/types/data';
import { meta, rawMeta, rawSuburbs, row, suburbs } from './fixtures';

describe('data contract', () => {
  it('accepts the published files', () => {
    expect(suburbs).toHaveLength(meta.counts.rows);
    expect(meta.counts.rows).toBe(3_020);
    expect(suburbs.filter((r) => r.yield_12m !== null)).toHaveLength(2_948);
    expect(meta.counts.with_yield).toBe(2_948);
    expect(meta.sales_window).toMatchObject({ start: '2024-08-10', end: '2026-08-09' });
  });

  it('fails loudly on a broken file', () => {
    const bad = rawSuburbs().slice(0, 3);
    bad[1]!['price'] = 'a lot';
    expect(() => parseSuburbs(bad)).toThrow(DataError);
    try {
      parseSuburbs(bad);
    } catch (e) {
      expect((e as DataError).details[0]).toContain('1.price');
    }
    expect(() => parseMeta({ ...(rawMeta() as object), counts: undefined })).toThrow(/meta\.json/);
    expect(() => readSuburbs(new TextEncoder().encode('{nope').buffer as ArrayBuffer)).toThrow(/not valid JSON/);
    const good = new TextEncoder().encode(JSON.stringify(rawSuburbs().slice(0, 2)));
    expect(readSuburbs(good.buffer as ArrayBuffer)).toHaveLength(2);
    const dup = rawSuburbs().slice(0, 2);
    dup[1] = dup[0]!;
    expect(() => parseSuburbs(dup)).toThrow(/duplicate/);
  });
});

describe('acceptance 2: Castle Hill houses', () => {
  const r = suburbs.find((x) => x.id === 'castle-hill-2154-house_urban')!;
  it('shows the published price, rent and yield', () => {
    expect(r.price).toBe(2_525_000);
    expect(formatPrice(priceStat(r, meta).value)).toBe('$2.53M');
    expect(rentStat(r, meta).value).toBe(950);
    expect(formatPct(yieldStat(r, meta).value, 2)).toBe('1.96%');
  });

  it('shows the published unit price and yield', () => {
    const unit = suburbs.find((x) => x.id === 'castle-hill-2154-unit')!;
    expect(unit.price).toBe(1_007_000);
    expect(formatPrice(priceStat(unit, meta).value)).toBe('$1.01M');
    expect(formatPct(yieldStat(unit, meta).value, 2)).toBe('4.13%');
  });
});

describe('acceptance 3: every median has an n, and none is shown below the threshold', () => {
  const minN = meta.thresholds.min_n;
  it('holds for every statistic of every row', () => {
    let shown = 0;
    for (const r of suburbs) {
      const stats = [
        priceStat(r, meta),
        suburbMedian24Stat(r, meta),
        rentStat(r, meta),
        yieldStat(r, meta),
        priceToRentStat(r, meta),
        gainStat(r, meta),
        holdStat(r, meta),
        changeStat(r, meta, 'growth_1y'),
        changeStat(r, meta, 'growth_3y_cagr'),
      ];
      for (const s of stats) {
        if (s.value === null) expect(s.reason).toBeTruthy();
        else {
          shown++;
          expect(s.n, r.id).not.toBeNull();
          expect(s.n!, r.id).toBeGreaterThanOrEqual(minN);
        }
      }
      for (const range of [priceRange(r, meta), gainRange(r, meta)]) {
        if (range.low !== null) expect(range.n!).toBeGreaterThanOrEqual(minN);
      }
      if (r.low_sample_price) expect(priceStat(r, meta).value).toBeNull();
    }
    expect(shown).toBeGreaterThan(10_000);
  });

  it('follows the threshold in meta.json', () => {
    const strict = { ...meta, thresholds: { ...meta.thresholds, min_n: 500 } };
    expect(priceStat(row(), strict).value).toBeNull();
  });

  it('uses the sample that belongs to the price basis', () => {
    expect(priceStat(row({ price_basis: '12m' }), meta).n).toBe(110);
    expect(priceStat(row({ price_basis: '24m' }), meta).n).toBe(200);
    expect(yieldStat(row(), meta).n).toBe(90);
  });

  it('labels reliability', () => {
    expect([19, 20, 29, 30, 99, 100].map((n) => reliability(n, 20))).toEqual([null, 'Low', 'Low', 'Medium', 'Medium', 'High']);
  });
});

describe('acceptance 7: published data holds aggregates only', () => {
  it('has no field outside the contract and nothing that identifies a property or sale', () => {
    const allowed = new Set(Object.keys(suburbSchema.shape));
    for (const r of rawSuburbs()) {
      for (const key of Object.keys(r)) expect(allowed.has(key), key).toBe(true);
    }
    for (const key of allowed) expect(key).not.toMatch(/address|street|property|dealing|contract|settlement|_date|unit_number|house_number/i);
  });

  it('has no street address in any text value', () => {
    const street = /\b\d+[A-Z]?\s+[A-Z' ]+\s(ST|STREET|RD|ROAD|AVE|AVENUE|DR|DRIVE|CRES|CRESCENT|PL|PLACE|LANE|CT|COURT|HWY|PDE)\b/i;
    for (const r of rawSuburbs()) {
      for (const v of Object.values(r)) if (typeof v === 'string') expect(v).not.toMatch(street);
    }
  });
});

describe('main postcode basis', () => {
  // The yield must be reproducible from the same rows' 12 month price and rent.
  it('matches the published yield from the 12 month postcode price', () => {
    for (const r of suburbs) {
      if (r.yield_12m === null || r.price_median_12m === null || r.rent_median === null) continue;
      expect(Math.abs((52 * r.rent_median) / r.price_median_12m - r.yield_12m), r.id).toBeLessThan(0.0002);
    }
  });

  it('gives suburbs sharing a main postcode the same 12 month price', () => {
    const seen = new Map<string, number>();
    for (const r of suburbs) {
      if (r.price_median_12m === null) continue;
      const key = `${r.postcode}|${r.segment}`;
      expect(seen.get(key) ?? r.price_median_12m, r.id).toBe(r.price_median_12m);
      seen.set(key, r.price_median_12m);
    }
  });

  it('explains each price basis in its tooltip', () => {
    expect(priceBasisText(row())).toContain('across the suburb\'s main postcode 2000');
    expect(priceBasisText(row({ price_basis: '24m' }))).toContain('this suburb\'s sales in its main postcode 2000');
    expect(yieldBasisText(row())).toContain('main postcode 2000');
  });

  it('warns only when share_low is true', () => {
    expect(shareWarning(row())).toBeNull();
    expect(shareWarning(row({ share_low: null }))).toBeNull();
    expect(shareWarning(row({ share_low: true, share: 0.62 }))).toContain('Only 62% of this suburb\'s sales');
    expect(flagsFor(row({ share_low: true, share: 0.62 }))).toContain('Main postcode has only 62% of sales');
    for (const r of suburbs) expect(shareWarning(r) !== null).toBe(r.share_low === true);
  });
});

describe('formatting', () => {
  it('formats money', () => {
    expect(formatPrice(1_250_000)).toBe('$1.25M');
    expect(formatPrice(1_000_000)).toBe('$1,000,000');
    expect(formatPrice(995_000)).toBe('$995,000');
  });

  it('never turns a missing value into 0 or NaN', () => {
    for (const v of [null, undefined, Number.NaN]) {
      expect(formatPrice(v)).toBe(NOT_AVAILABLE);
      expect(formatPct(v)).toBe(NOT_AVAILABLE);
    }
  });

  it('formats percentages to one decimal place', () => {
    expect(formatPct(0.0444)).toBe('4.4%');
    expect(formatPct(-0.033)).toBe('−3.3%');
    expect(formatPct(-0.00001)).toBe('0.0%');
  });

  it('formats dates and windows', () => {
    expect(formatDate('2024-08-10')).toBe('10 Aug 2024');
    expect(formatMonth('2025-09-01')).toBe('Sep 2025');
    expect(windowStart('2026-08-09', 12)).toBe('2025-08-10');
    expect(windowStart('2026-08-09', 24)).toBe('2024-08-10');
  });

  it('title cases suburb names', () => {
    expect(titleCase('CASTLE HILL')).toBe('Castle Hill');
    expect(titleCase("O'CONNELL")).toBe("O'Connell");
    expect(titleCase('MCMAHONS POINT')).toBe('McMahons Point');
  });
});
