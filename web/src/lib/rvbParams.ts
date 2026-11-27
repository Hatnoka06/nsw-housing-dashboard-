// Default values and URL state for the rent versus buy calculator.
import type { Meta, Suburb } from '../types/data';
import { gainStat, priceStat, rentStat } from './metrics';
import { sanitiseInputs, type RvbInputs } from './rentVsBuy';

/** Illustrative placeholders. They are NOT market data and the page labels them as such. */
export const PLACEHOLDER_INPUTS: RvbInputs = {
  price: 900_000,
  weeklyRent: 700,
  depositPct: 20,
  ratePct: 6,
  termYears: 30,
  priceGrowthPct: 3,
  rentGrowthPct: 3,
  ownershipPct: 1.5,
  purchaseCostPct: 5,
  returnPct: 5,
  horizonYears: 10,
};

export const RVB_PARAM: Record<keyof RvbInputs, string> = {
  price: 'price',
  weeklyRent: 'rent',
  depositPct: 'dep',
  ratePct: 'rate',
  termYears: 'term',
  priceGrowthPct: 'g',
  rentGrowthPct: 'rg',
  ownershipPct: 'own',
  purchaseCostPct: 'fees',
  returnPct: 'ret',
  horizonYears: 'h',
};

export type Origin = 'placeholder' | 'suburb';

export interface Defaults {
  inputs: RvbInputs;
  origin: Record<keyof RvbInputs, Origin>;
}

/** Prefills price, rent and growth from a suburb, but only from figures with enough data. */
export function defaultsFor(row: Suburb | null, meta: Meta): Defaults {
  const inputs = { ...PLACEHOLDER_INPUTS };
  const origin = Object.fromEntries(Object.keys(inputs).map((k) => [k, 'placeholder'])) as Defaults['origin'];
  if (row) {
    const price = priceStat(row, meta).value;
    const rent = rentStat(row, meta).value;
    const gain = gainStat(row, meta).value;
    if (price !== null) {
      inputs.price = price;
      origin.price = 'suburb';
    }
    if (rent !== null) {
      inputs.weeklyRent = rent;
      origin.weeklyRent = 'suburb';
    }
    if (gain !== null) {
      inputs.priceGrowthPct = Math.round(gain * 10_000) / 100;
      origin.priceGrowthPct = 'suburb';
    }
  }
  return { inputs, origin };
}

export function parseRvbParams(params: URLSearchParams, defaults: RvbInputs): RvbInputs {
  const inputs = { ...defaults };
  for (const key of Object.keys(RVB_PARAM) as (keyof RvbInputs)[]) {
    const raw = params.get(RVB_PARAM[key]);
    if (raw !== null && raw.trim() !== '' && Number.isFinite(Number(raw))) inputs[key] = Number(raw);
  }
  return sanitiseInputs(inputs);
}

/** Only values that differ from the defaults are written. */
export function toRvbParams(inputs: RvbInputs, defaults: RvbInputs, suburbId: string | null): URLSearchParams {
  const p = new URLSearchParams();
  if (suburbId) p.set('suburb', suburbId);
  for (const key of Object.keys(RVB_PARAM) as (keyof RvbInputs)[]) {
    if (inputs[key] !== defaults[key]) p.set(RVB_PARAM[key], String(inputs[key]));
  }
  return p;
}
