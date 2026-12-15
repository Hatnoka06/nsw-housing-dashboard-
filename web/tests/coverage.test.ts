import { describe, expect, it } from 'vitest';
import { BANDS, coverage } from '../src/lib/analysis/coverage';
import { meta, row, suburbs } from './fixtures';

describe('data coverage', () => {
  it('puts every row in exactly one evidence band', () => {
    const c = coverage(suburbs, meta);
    expect(BANDS.reduce((a, b) => a + c.bands[b], 0)).toBe(c.total);
    expect(c.total).toBe(suburbs.length);
    console.log(JSON.stringify(c));
  });
  it('a row below the minimum sample is not shown and is counted as thin', () => {
    const c = coverage([row({ id: 'a', low_sample_price: true, n_price_24m: 5 })], meta);
    expect(c.bands['Not shown']).toBe(1);
    expect(c.reasons.find((r) => r.key === 'thin-price')!.count).toBe(1);
  });
});
