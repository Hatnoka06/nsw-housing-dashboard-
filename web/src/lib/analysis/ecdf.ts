// DERIVED: "Share of NSW you can afford" (Addendum 4, chart 5). An empirical cumulative
// distribution of typical prices: for any price, the share of eligible NSW suburbs whose typical
// price is at or below it. Eligible = the price is shown (n ≥ min_n, not low sample). Rural homes
// are left out (their centroids and land make them a different market). Descriptive only.
import { formatInt, formatPrice } from '../format';
import { priceStat } from '../metrics';
import type { Meta, Suburb } from '../../types/data';

export type EcdfSegment = 'house_urban' | 'unit';

export interface Ecdf {
  segment: EcdfSegment;
  /** Ascending typical prices of eligible suburbs. */
  prices: number[];
  /** Rows of this segment left out because their price is not shown. */
  excluded: number;
}

export function ecdfOf(rows: readonly Suburb[], meta: Meta, segment: EcdfSegment): Ecdf {
  const prices: number[] = [];
  let excluded = 0;
  for (const r of rows) {
    if (r.segment !== segment) continue;
    const p = priceStat(r, meta).value;
    if (p === null) excluded += 1;
    else prices.push(p);
  }
  prices.sort((a, b) => a - b);
  return { segment, prices, excluded };
}

/** Share (0–1) at or below x. Binary search; null when there is nothing to compare. */
export function shareAtOrBelow(prices: readonly number[], x: number): number | null {
  if (prices.length === 0) return null;
  let lo = 0;
  let hi = prices.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (prices[mid]! <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo / prices.length;
}

/** The price below which a given share of suburbs sit (lower empirical quantile). */
export function priceAtShare(prices: readonly number[], share: number): number | null {
  if (prices.length === 0) return null;
  const i = Math.min(prices.length - 1, Math.max(0, Math.ceil(share * prices.length) - 1));
  return prices[i]!;
}

/** The step outline as points [price, share], one rise per distinct price. */
export function ecdfSteps(prices: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < prices.length; i++) {
    if (i + 1 < prices.length && prices[i + 1] === prices[i]) continue;
    out.push([prices[i]!, (i + 1) / prices.length]);
  }
  return out;
}

const KIND: Record<EcdfSegment, string> = { house_urban: 'house', unit: 'unit' };

/** The computed takeaway. Only numbers the chart shows: the budget, the share and n. */
export function ecdfTakeaway(e: Ecdf, budget: number | null): string {
  const n = e.prices.length;
  const kind = KIND[e.segment];
  if (n === 0) return `No ${kind} suburbs have enough sales to show a typical price.`;
  if (budget === null) {
    const mid = priceAtShare(e.prices, 0.5)!;
    return `Half of NSW ${kind} suburbs have a typical price of ${formatPrice(mid)} or less (n=${formatInt(n)} suburbs). Set a budget to read off your share.`;
  }
  const share = shareAtOrBelow(e.prices, budget)!;
  const pct = Math.round(share * 100);
  if (pct === 0) return `At ${formatPrice(budget)}, no NSW ${kind} suburb has a typical price within budget (n=${formatInt(n)} suburbs).`;
  if (pct === 100) return `At ${formatPrice(budget)}, every NSW ${kind} suburb with enough sales has a typical price within budget (n=${formatInt(n)}).`;
  return `At ${formatPrice(budget)}, ${pct}% of NSW ${kind} suburbs have a typical price at or below your budget (n=${formatInt(n)} suburbs).`;
}
