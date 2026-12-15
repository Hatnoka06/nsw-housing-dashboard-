import { describe, expect, it } from 'vitest';
import { advantage, STEPS, tornado, tornadoSentence } from '../src/lib/analysis/tornado';
import type { RvbInputs } from '../src/lib/rentVsBuy';

const base: RvbInputs = {
  price: 800_000,
  weeklyRent: 600,
  depositPct: 20,
  ratePct: 6,
  termYears: 30,
  priceGrowthPct: 4,
  rentGrowthPct: 3,
  ownershipPct: 1,
  purchaseCostPct: 5,
  returnPct: 6,
  horizonYears: 10,
};

describe('tornado', () => {
  it('has one bar per assumption, sorted by swing', () => {
    const t = tornado(base);
    expect(t.bars).toHaveLength(STEPS.length);
    for (let i = 1; i < t.bars.length; i++) expect(t.bars[i - 1]!.swing).toBeGreaterThanOrEqual(t.bars[i]!.swing);
    expect(t.base).toBeCloseTo(advantage(base), 6);
  });

  it('a higher mortgage rate makes buying worse and higher price growth makes it better', () => {
    const t = tornado(base);
    const rate = t.bars.find((b) => b.key === 'ratePct')!;
    const growth = t.bars.find((b) => b.key === 'priceGrowthPct')!;
    expect(rate.high).toBeLessThan(t.base);
    expect(rate.low).toBeGreaterThan(t.base);
    expect(growth.high).toBeGreaterThan(t.base);
  });

  it('marks a flip only when the step changes the winner', () => {
    const t = tornado(base);
    for (const b of t.bars) {
      const crosses = Math.sign(b.low) === -Math.sign(t.base) || Math.sign(b.high) === -Math.sign(t.base);
      expect(b.flips).toBe(crosses);
    }
  });

  it('names the flipping assumption in the sentence, with the price and rent', () => {
    // Find inputs near the break-even so something flips.
    let near = base;
    for (let g = 0; g <= 8; g += 0.05) {
      const i = { ...base, priceGrowthPct: g };
      if (tornado(i).bars.some((b) => b.flips)) {
        near = i;
        break;
      }
    }
    const t = tornado(near);
    const s = tornadoSentence(t, near, 'Parramatta');
    expect(s).toContain('Parramatta at $800,000 and $600 a week');
    expect(s).toMatch(/would flip it/);
    expect(s).toContain(t.bars.find((b) => b.flips)!.label.toLowerCase());
  });

  it('says nothing flips when the result is robust', () => {
    const robust = { ...base, priceGrowthPct: 12 };
    const t = tornado(robust);
    expect(t.bars.some((b) => b.flips)).toBe(false);
    expect(tornadoSentence(t, robust, null)).toMatch(/stays ahead whichever single assumption moves one step/);
  });
});
