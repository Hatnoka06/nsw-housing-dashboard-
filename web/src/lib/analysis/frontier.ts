// "Yield or growth? The best of both" (Addendum 4, chart 4). On yield × annual resale gain, the
// suburbs no other eligible suburb beats on both are joined by a thin frontier line. Only
// high-reliability figures are eligible (a weak figure is never ranked): a rankable yield, a
// resale gain from enough resales that is rank eligible, and a price within the budget if set.
import type { Meta, Suburb } from '../../types/data';
import { gainStat, priceStat, rankableYield, reliability } from '../metrics';

export interface FrontierPoint {
  row: Suburb;
  yield: number;
  gain: number;
  eligible: boolean;
}

export function frontierPoints(rows: readonly Suburb[], meta: Meta, budget: number | null): FrontierPoint[] {
  const out: FrontierPoint[] = [];
  for (const row of rows) {
    const p = priceStat(row, meta).value;
    if (p === null || (budget !== null && p > budget)) continue;
    const y = rankableYield(row, meta);
    const g = gainStat(row, meta);
    if (g.value === null) continue;
    const yShown = y ?? null;
    if (yShown === null) continue;
    const gainLevel = reliability(g.n, meta.thresholds.min_n, row.unstable_growth === true);
    const eligible = row.rank_eligible_growth === true && gainLevel === 'High';
    out.push({ row, yield: yShown, gain: g.value, eligible });
  }
  return out;
}

/** The Pareto frontier (higher is better on both), ordered by yield. */
export function frontier(points: readonly FrontierPoint[]): FrontierPoint[] {
  const el = points.filter((p) => p.eligible).sort((a, b) => b.yield - a.yield || b.gain - a.gain);
  const out: FrontierPoint[] = [];
  let best = -Infinity;
  for (const p of el) {
    if (p.gain > best) {
      out.push(p);
      best = p.gain;
    }
  }
  return out.reverse();
}
