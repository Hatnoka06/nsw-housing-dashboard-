// DERIVED: "Price vs rent, with yield lines" (Addendum 4, chart 1). Gross yield before costs is a
// year of rent over the price, so each yield is a straight line on price × weekly rent: a point
// above the 4% line earns more than 4% before costs. Points need both a shown price and a shown
// rent (n at or above the minimum); a yield that is flagged (suspect, prestige) is drawn faint.
import { priceStat, rankableYield, rentStat } from '../metrics';
import type { Meta, Segment, Suburb } from '../../types/data';

export const ISOLINES = [0.02, 0.03, 0.04, 0.05] as const;

/** Weekly rent that gives this gross yield at this price. */
export const rentAtYield = (price: number, yieldFraction: number): number => (price * yieldFraction) / 52;

export interface PriceRentPoint {
  row: Suburb;
  segment: Segment;
  price: number;
  rent: number;
  /** min(price n, rent n). */
  n: number;
  /** Year of rent over price, the line it sits on. */
  impliedYield: number;
  /** The yield can be ranked (not suspect, prestige or low sample). */
  rankable: boolean;
}

export function priceRentPoints(rows: readonly Suburb[], meta: Meta): PriceRentPoint[] {
  const out: PriceRentPoint[] = [];
  for (const row of rows) {
    const p = priceStat(row, meta);
    const r = rentStat(row, meta);
    if (p.value === null || r.value === null || p.n === null || r.n === null) continue;
    out.push({
      row,
      segment: row.segment,
      price: p.value,
      rent: r.value,
      n: Math.min(p.n, r.n),
      impliedYield: (r.value * 52) / p.value,
      rankable: rankableYield(row, meta) !== null,
    });
  }
  return out;
}

/** Share of the points above each line, for the takeaway. */
export function shareAbove(points: readonly PriceRentPoint[], y: number): number {
  if (points.length === 0) return 0;
  return points.filter((p) => p.impliedYield > y).length / points.length;
}
