// The only place that decides whether a figure may be shown or ranked.
// Every median leaves here with its sample size; below meta.thresholds.min_n it leaves as null.
import type { Meta, Suburb } from '../types/data';
import { RELIABILITY } from './constants';
import { formatPct } from './format';

export interface Stat {
  /** null means "not available": never replace it with 0. */
  value: number | null;
  /** Sample size behind the figure, shown next to it. */
  n: number | null;
  /** Why the value is missing. */
  reason: string | null;
}

export interface RangeStat {
  low: number | null;
  high: number | null;
  n: number | null;
  reason: string | null;
}

export const NOT_ENOUGH_SALES = 'Not enough sales';

function gate(value: number | null, n: number | null, minN: number, thin: string, missing: string = thin): Stat {
  if (n !== null && n < minN) return { value: null, n, reason: thin };
  if (value === null || n === null) return { value: null, n, reason: missing };
  return { value, n, reason: null };
}

/** Sample size behind `price`; for a low sample row, the count that made it low. */
export function priceN(row: Suburb): number | null {
  if (row.low_sample_price) return row.n_price_24m;
  return row.price_basis === '12m' ? row.n_price_12m : row.n_price_24m;
}

export function priceStat(row: Suburb, meta: Meta): Stat {
  if (row.low_sample_price) return { value: null, n: row.n_price_24m, reason: NOT_ENOUGH_SALES };
  return gate(row.price, priceN(row), meta.thresholds.min_n, NOT_ENOUGH_SALES);
}

/**
 * Tooltip for price_basis. The pipeline (join_yield.py) computes the 12 month median
 * across the whole main postcode, while the 24 month figures are for the suburb's own
 * sales in that postcode.
 */
export function priceBasisText(row: Suburb): string {
  if (row.low_sample_price) {
    return 'No price is shown: this suburb had too few sales of its own over 24 months. The n counts those sales.';
  }
  if (row.price_basis === '12m') {
    return `Price basis 12m: median of the latest 12 months of sales across the suburb's main postcode ${row.postcode}, which can include neighbouring suburbs. The yield uses the same postcode price.`;
  }
  return `Price basis 24m: median of this suburb's sales in its main postcode ${row.postcode} over the last 24 months.`;
}

/** Tooltip for the sample behind a yield or price to rent figure. */
export const yieldBasisText = (row: Suburb): string =>
  `Calculated for the suburb's main postcode ${row.postcode}: median weekly rent against the 12 month median sale price. n is the smaller of the sales and bond counts.`;

/** A warning when the main postcode holds only part of the suburb's sales (share_low). */
export function shareWarning(row: Suburb): string | null {
  if (row.share_low !== true) return null;
  const part = row.share === null ? 'Only part' : `Only ${formatPct(row.share, 0)}`;
  return `${part} of this suburb's sales are in its main postcode ${row.postcode}, so the price and yield may not represent the whole suburb.`;
}

/** Window label for the n shown with the price. A low sample row counts 24 month sales. */
export const priceWindow = (row: Suburb): '12m' | '24m' => (row.low_sample_price ? '24m' : row.price_basis);

export function suburbMedian24Stat(row: Suburb, meta: Meta): Stat {
  return gate(row.price_median_24m, row.n_price_24m, meta.thresholds.min_n, NOT_ENOUGH_SALES);
}

export function priceRange(row: Suburb, meta: Meta): RangeStat {
  const n = row.n_price_24m;
  if (n < meta.thresholds.min_n || row.price_p25_24m === null || row.price_p75_24m === null) {
    return { low: null, high: null, n, reason: NOT_ENOUGH_SALES };
  }
  return { low: row.price_p25_24m, high: row.price_p75_24m, n, reason: null };
}

export function rentStat(row: Suburb, meta: Meta): Stat {
  return gate(
    row.rent_median,
    row.n_rent,
    meta.thresholds.min_n,
    'Not enough rental bonds',
    row.segment === 'rural_house' ? 'No rent data for rural homes' : 'No rent data',
  );
}

function yieldBased(row: Suburb, meta: Meta, value: number | null): Stat {
  // The smaller of the price sample and the bond sample.
  const n = row.n_price_12m === null || row.n_rent === null ? null : Math.min(row.n_price_12m, row.n_rent);
  const thin = 'Not enough sales or bonds';
  const missing = row.segment === 'rural_house' ? 'No yield for rural homes' : 'No yield data';
  if (row.low_sample_yield === true) return { value: null, n, reason: thin };
  return gate(value, n, meta.thresholds.min_n, thin, missing);
}

export const yieldStat = (row: Suburb, meta: Meta): Stat => yieldBased(row, meta, row.yield_12m);
export const priceToRentStat = (row: Suburb, meta: Meta): Stat => yieldBased(row, meta, row.price_to_rent);

export function gainStat(row: Suburb, meta: Meta): Stat {
  return gate(row.gain_pa_median, row.n_pairs, meta.thresholds.min_n, 'Not enough resales', 'No resale data');
}

export function gainRange(row: Suburb, meta: Meta): RangeStat {
  const gain = gainStat(row, meta);
  if (gain.value === null || row.gain_pa_p25 === null || row.gain_pa_p75 === null) {
    return { low: null, high: null, n: gain.n, reason: gain.reason ?? 'No resale data' };
  }
  return { low: row.gain_pa_p25, high: row.gain_pa_p75, n: gain.n, reason: null };
}

export function holdStat(row: Suburb, meta: Meta): Stat {
  return gate(row.hold_years_median, row.n_pairs, meta.thresholds.min_n, 'Not enough resales', 'No resale data');
}

/** Median to median change (growth_1y, growth_3y_cagr). */
export function changeStat(row: Suburb, meta: Meta, field: 'growth_1y' | 'growth_3y_cagr'): Stat {
  return gate(row[field], row.n_growth, meta.thresholds.min_n, NOT_ENOUGH_SALES, 'No comparison data');
}

/** Low sample rows are listed greyed out and are never ranked on anything. */
export function isRankableRow(row: Suburb, meta: Meta): boolean {
  return row.low_sample_yield !== true && priceStat(row, meta).value !== null;
}

/** Yield only counts for ranking when eligible: not low sample, not suspect, not prestige. */
export function rankableYield(row: Suburb, meta: Meta): number | null {
  if (row.rank_eligible_yield !== true || row.suspect_yield === true || row.prestige === true) return null;
  return yieldStat(row, meta).value;
}

export function rankablePriceToRent(row: Suburb, meta: Meta): number | null {
  return rankableYield(row, meta) === null ? null : priceToRentStat(row, meta).value;
}

export type Reliability = 'High' | 'Medium' | 'Low';

/** `flagged` caps the level at Low when a warning applies, however large the sample. */
export function reliability(n: number | null, minN: number, flagged = false): Reliability | null {
  if (n === null || n < minN) return null;
  if (flagged) return 'Low';
  if (n >= RELIABILITY.high) return 'High';
  if (n >= RELIABILITY.medium) return 'Medium';
  return 'Low';
}
