import { describe, expect, it } from 'vitest';
import { monthlyRepayment, simulateRentVsBuy, type RvbInputs } from '../src/lib/rentVsBuy';
import { defaultsFor, parseRvbParams, PLACEHOLDER_INPUTS, toRvbParams } from '../src/lib/rvbParams';
import { meta, row, suburbs } from './fixtures';

const base: RvbInputs = { ...PLACEHOLDER_INPUTS };
const zero: RvbInputs = { ...base, priceGrowthPct: 0, ownershipPct: 0, rentGrowthPct: 0, returnPct: 0 };

describe('rent versus buy', () => {
  it('with zero growth, ownership, rent growth and return, only interest and purchase costs remain', () => {
    const result = simulateRentVsBuy(zero);
    for (const y of result.years) {
      expect(y.buyNetCost).toBeCloseTo(y.interestPaid + y.purchaseCosts, 6);
      expect(y.rentNetCost).toBeCloseTo(zero.weeklyRent * 52 * y.year, 6);
      expect(y.investmentGain).toBe(0);
      expect(y.ownershipPaid).toBe(0);
    }
    // With no rent either, the gap between the paths is exactly interest plus purchase costs.
    const noRent = simulateRentVsBuy({ ...zero, weeklyRent: 0 }).final;
    expect(noRent.buyNetCost - noRent.rentNetCost).toBeCloseTo(noRent.interestPaid + noRent.purchaseCosts, 6);
  });

  it('uses the standard monthly repayment formula', () => {
    expect(monthlyRepayment(800_000, 6, 30)).toBeCloseTo(4796.4, 2);
  });

  it('handles a 0% mortgage rate', () => {
    const r = simulateRentVsBuy({ ...base, price: 500_000, depositPct: 20, ratePct: 0, termYears: 10, horizonYears: 5 });
    expect(r.monthlyRepayment).toBeCloseTo(400_000 / 120, 6);
    expect(r.final.interestPaid).toBe(0);
    expect(r.final.loanBalance).toBeCloseTo(200_000, 4);
  });

  it('stops charging interest once the loan is repaid', () => {
    const r = simulateRentVsBuy({ ...base, termYears: 5, horizonYears: 12 });
    expect(r.years[5]!.loanBalance).toBeCloseTo(0, 4);
    expect(r.years[12]!.interestPaid).toBeCloseTo(r.years[5]!.interestPaid, 6);
    expect(r.years[12]!.principalPaid).toBeCloseTo(r.loan, 4);
  });

  it('matches month by month amortisation for the first year', () => {
    const r = simulateRentVsBuy({ ...base, price: 1_000_000, depositPct: 20, ratePct: 6, termYears: 30 });
    // Published schedule for $800,000 at 6% over 30 years: year one interest about $47,733.
    expect(r.years[1]!.interestPaid).toBeCloseTo(47_733, -1);
    expect(r.years[1]!.loanBalance + r.years[1]!.principalPaid).toBeCloseTo(800_000, 6);
  });

  it('charges no interest with a 100% deposit', () => {
    const r = simulateRentVsBuy({ ...base, depositPct: 100 });
    expect(r.loan).toBe(0);
    expect(r.monthlyRepayment).toBe(0);
    expect(r.final.interestPaid).toBe(0);
    expect(r.final.equity).toBeCloseTo(r.final.homeValue, 6);
  });

  it('equals interest + ownership + purchase costs - capital gain', () => {
    const f = simulateRentVsBuy(base).final;
    expect(f.homeValue).toBeCloseTo(base.price * 1.03 ** 10, 4);
    expect(f.buyNetCost).toBeCloseTo(f.interestPaid + f.ownershipPaid + f.purchaseCosts - (f.homeValue - base.price), 4);
  });

  it('grows rent and ownership costs year by year and compounds the investment', () => {
    const r = simulateRentVsBuy({ ...base, weeklyRent: 500, rentGrowthPct: 10, priceGrowthPct: 10, ownershipPct: 1 });
    expect(r.years[2]!.rentPaid).toBeCloseTo(26_000 + 28_600, 6);
    expect(r.years[2]!.ownershipPaid).toBeCloseTo(9_000 + 9_900, 6);
    const invested = base.price * 0.25; // 20% deposit + 5% purchase costs
    expect(r.years[2]!.investmentGain).toBeCloseTo(invested * (1.05 ** 2 - 1), 6);
    expect(r.years[2]!.rentNetCost).toBeCloseTo(r.years[2]!.rentPaid - r.years[2]!.investmentGain, 6);
  });

  it('finds the break even year', () => {
    const r = simulateRentVsBuy({ ...base, price: 600_000, weeklyRent: 700, horizonYears: 15 });
    expect(r.breakEvenYear).not.toBeNull();
    const be = r.breakEvenYear!;
    expect(be).toBeGreaterThan(1);
    expect(r.years[be - 1]!.buyNetCost).toBeGreaterThan(r.years[be - 1]!.rentNetCost);
    expect(r.years[be]!.buyNetCost).toBeLessThanOrEqual(r.years[be]!.rentNetCost);
    expect(r.reversesLater).toBe(false);
  });

  it('reports no break even year when renting stays cheaper', () => {
    const r = simulateRentVsBuy({ ...base, weeklyRent: 200, priceGrowthPct: 0, returnPct: 8 });
    expect(r.breakEvenYear).toBeNull();
    expect(r.final.buyNetCost).toBeGreaterThan(r.final.rentNetCost);
  });

  it('flags when renting becomes cheaper again after break even', () => {
    // High rent makes buying win early; a strong return eventually compounds past it.
    const r = simulateRentVsBuy({ ...base, weeklyRent: 1200, ratePct: 4, priceGrowthPct: 2, returnPct: 9, horizonYears: 40 });
    expect(r.breakEvenYear).not.toBeNull();
    expect(r.reversesLater).toBe(true);
  });

  it('clamps impossible inputs and never returns NaN', () => {
    const r = simulateRentVsBuy({ ...base, termYears: 0, horizonYears: 999, depositPct: 150, ratePct: Number.NaN });
    expect(r.years).toHaveLength(41);
    expect(r.loan).toBe(0);
    for (const y of r.years) for (const v of Object.values(y)) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('rent versus buy defaults and URL', () => {
  it('prefills from a suburb and says which values came from it', () => {
    const castle = suburbs.find((r) => r.id === 'castle-hill-2154-house_urban')!;
    const d = defaultsFor(castle, meta);
    expect(d.inputs).toMatchObject({ price: 2_525_000, weeklyRent: 950, priceGrowthPct: 7.52 });
    expect(d.origin).toMatchObject({ price: 'suburb', weeklyRent: 'suburb', priceGrowthPct: 'suburb', ratePct: 'placeholder' });
  });

  it('falls back to 3% growth and placeholders when a figure is unavailable', () => {
    const d = defaultsFor(row({ gain_pa_median: null, n_pairs: 4, low_sample_price: true, n_price_24m: 5 }), meta);
    expect(d.inputs.priceGrowthPct).toBe(3);
    expect(d.inputs.price).toBe(PLACEHOLDER_INPUTS.price);
    expect(d.origin.price).toBe('placeholder');
  });

  it('round trips edited values', () => {
    const inputs = { ...base, price: 750_000, ratePct: 5.45, horizonYears: 7 };
    const params = toRvbParams(inputs, base, 'x-2000-unit');
    expect(params.get('suburb')).toBe('x-2000-unit');
    expect(parseRvbParams(new URLSearchParams(params.toString()), base)).toEqual(inputs);
  });
});
