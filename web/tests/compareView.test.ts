// P7: compare dot rows, differences against A, and the computed explanation.
import { describe, expect, it } from 'vitest';
import { compareRows, compareTakeaway } from '../src/lib/analysis/compareView';
import { meta, row, suburbs } from './fixtures';

const find = (id: string) => suburbs.find((s) => s.id === id)!;

describe('compare view', () => {
  it('real: marks the cheapest and the best yield, with n on every cell', () => {
    const rows = [find('castle-hill-2154-house_urban'), find('dubbo-2830-house_urban')];
    const t = compareRows(rows, meta);
    const price = t.find((r) => r.metric === 'price')!;
    expect(price.best).toEqual(['B']);
    expect(price.cells.every((c) => c.n !== null)).toBe(true);
    expect(price.diffs[0]!.diff).toBeLessThan(0);
    expect(t.find((r) => r.metric === 'rent')!.best).toEqual([]);
    // One suburb winning several measures is named once.
    expect(compareTakeaway(rows, t)).toBe('B (Dubbo) is the cheapest, has the highest gross yield before costs and has the highest resale gain.');
  });

  it('rates differ in percentage points, money in per cent', () => {
    const a = row({ id: 'a', price: 500_000, yield_12m: 0.04 });
    const b = row({ id: 'b', price: 600_000, yield_12m: 0.05 });
    const t = compareRows([a, b], meta);
    expect(t.find((r) => r.metric === 'price')!.diffs[0]!.diff).toBeCloseTo(0.2);
    expect(t.find((r) => r.metric === 'yield')!.diffs[0]!.diff).toBeCloseTo(0.01);
  });

  it('low n: hidden figures are null with a reason, never 0, and are not marked best', () => {
    const thin = row({ id: 'thin', low_sample_price: true, n_price_24m: 9, price: 300_000 });
    const t = compareRows([find('dubbo-2830-house_urban'), thin], meta);
    const price = t.find((r) => r.metric === 'price')!;
    expect(price.cells[1]!.value).toBeNull();
    expect(price.cells[1]!.reason).toBeTruthy();
    expect(price.best).toEqual([]);
    expect(price.diffs[0]!.diff).toBeNull();
  });

  it('missing data: rural rent is missing and a rough gain sample is called out', () => {
    const rural = row({ id: 'rural', suburb: 'FARMVILLE', segment: 'rural_house', rent_median: null, n_rent: null, yield_12m: null, n_pairs: 24, gain_pa_median: 0.05 });
    const t = compareRows([find('dubbo-2830-house_urban'), rural], meta);
    expect(t.find((r) => r.metric === 'rent')!.cells[1]!.value).toBeNull();
    const text = compareTakeaway([find('dubbo-2830-house_urban'), rural], t);
    expect(text).toMatch(/growth for B rests on few resales \(n=24\)/);
  });

  it('one suburb asks for another', () => {
    expect(compareTakeaway([find('dubbo-2830-house_urban')], [])).toMatch(/Add another/);
  });
});
