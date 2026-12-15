import { describe, expect, it } from 'vitest';
import { ecdfOf, ecdfSteps, ecdfTakeaway, priceAtShare, shareAtOrBelow } from '../src/lib/analysis/ecdf';
import { meta, row, suburbs } from './fixtures';

describe('ECDF: share of NSW you can afford (derived)', () => {
  it('counts at or below, including ties', () => {
    const p = [100, 200, 200, 300];
    expect(shareAtOrBelow(p, 50)).toBe(0);
    expect(shareAtOrBelow(p, 200)).toBe(0.75);
    expect(shareAtOrBelow(p, 999)).toBe(1);
    expect(shareAtOrBelow([], 1)).toBeNull();
    expect(priceAtShare(p, 0.5)).toBe(200);
    expect(ecdfSteps(p)).toEqual([
      [100, 0.25],
      [200, 0.75],
      [300, 1],
    ]);
  });

  it('real data: only shown prices count, and the takeaway quotes the share and n', () => {
    const e = ecdfOf(suburbs, meta, 'house_urban');
    expect(e.prices.length).toBeGreaterThan(100);
    expect(e.excluded).toBeGreaterThan(0);
    const share = Math.round(shareAtOrBelow(e.prices, 1_500_000)! * 100);
    expect(ecdfTakeaway(e, 1_500_000)).toBe(
      `At $1.5M, ${share}% of NSW house suburbs have a typical price at or below your budget (n=${e.prices.length.toLocaleString('en-AU')} suburbs).`,
    );
  });

  it('low n rows are excluded, never counted as cheap', () => {
    const thin = row({ id: 'thin', segment: 'unit', low_sample_price: true, price: 100_000, n_price_24m: 4 });
    const ok = row({ id: 'ok', segment: 'unit', price: 600_000 });
    const e = ecdfOf([thin, ok], meta, 'unit');
    expect(e.prices).toEqual([600_000]);
    expect(e.excluded).toBe(1);
  });

  it('missing data: says so instead of 0%', () => {
    const e = ecdfOf([], meta, 'unit');
    expect(ecdfTakeaway(e, 900_000)).toBe('No unit suburbs have enough sales to show a typical price.');
  });

  it('without a budget it describes the median', () => {
    const e = ecdfOf(suburbs, meta, 'unit');
    expect(ecdfTakeaway(e, null)).toMatch(/^Half of NSW unit suburbs have a typical price of \$[\d.,]+[MK]? or less/);
  });
});
