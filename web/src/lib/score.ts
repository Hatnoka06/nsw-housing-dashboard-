// Finder lists and scoring. Pure functions only.
import type { Meta, Suburb } from '../types/data';
import type { FilteredView } from './filters';
import { gainStat, isRankableRow, priceN, priceStat, rankablePriceToRent, rankableYield, rentStat } from './metrics';
import { percentileRank, sortAscending } from './percentile';

export const COMPONENTS = ['affordability', 'yield', 'growth'] as const;
export type Component = (typeof COMPONENTS)[number];
export type Weights = Record<Component, number>;
export type Goal = 'live' | 'invest' | 'custom';

export const GOAL_WEIGHTS: Record<Exclude<Goal, 'custom'>, Weights> = {
  live: { affordability: 50, yield: 10, growth: 40 },
  invest: { affordability: 15, yield: 50, growth: 35 },
};

export interface Matches {
  /** Pass every filter, so price <= budget when a budget is set. */
  within: Suburb[];
  /** p25 <= budget < price */
  stretch: Suburb[];
  /** Low sample rows, listed only when the reader includes them. Never ranked. */
  unranked: Suburb[];
}

export function finderLists(view: FilteredView, budget: number | null, meta: Meta): Matches {
  const out: Matches = { within: [], stretch: [], unranked: [] };
  for (const row of view.rows) (isRankableRow(row, meta) ? out.within : out.unranked).push(row);
  if (budget !== null) {
    out.stretch = view
      .except('budget')
      .filter((r) => r.price > budget && r.price_p25_24m !== null && r.price_p25_24m <= budget && isRankableRow(r, meta));
  }
  return out;
}

export interface ScoredRow {
  row: Suburb;
  /** 1 is the best score among complete rows. Rows with a missing part follow the last complete one. */
  rank: number;
  score: number;
  /** Percentile 0 to 100 within the list, null when the row lacks that measure. */
  parts: Record<Component, number | null>;
  /** A measure that carries weight is missing. */
  partial: boolean;
}

export interface Scored {
  ranked: ScoredRow[];
  /** Rows with none of the weighted measures. */
  unscored: Suburb[];
}

export function scoreRows(rows: readonly Suburb[], weights: Weights, meta: Meta): Scored {
  // Each raw value is oriented so that higher is better. The budget is the same for every
  // row, so "cheaper relative to budget" ranks the same as "cheaper".
  const raw = rows.map((row) => {
    const price = priceStat(row, meta).value;
    return {
      row,
      values: {
        affordability: price === null ? null : -price,
        yield: rankableYield(row, meta),
        growth: gainStat(row, meta).value,
      } satisfies Record<Component, number | null>,
    };
  });
  const pools = Object.fromEntries(
    COMPONENTS.map((c) => [c, sortAscending(raw.flatMap((r) => (r.values[c] === null ? [] : [r.values[c]])))]),
  ) as Record<Component, number[]>;

  const ranked: ScoredRow[] = [];
  const unscored: Suburb[] = [];
  for (const { row, values } of raw) {
    const parts = {} as Record<Component, number | null>;
    let total = 0;
    let weight = 0;
    let partial = false;
    for (const c of COMPONENTS) {
      const v = values[c];
      parts[c] = v === null ? null : percentileRank(pools[c], v);
      if (weights[c] <= 0) continue;
      const p = parts[c];
      if (p === null) partial = true;
      else {
        total += p * weights[c];
        weight += weights[c];
      }
    }
    if (weight === 0) unscored.push(row);
    else ranked.push({ row, rank: 0, score: total / weight, parts, partial });
  }
  // A score built on fewer measures is not comparable, so it never outranks a complete one.
  ranked.sort((a, b) => Number(a.partial) - Number(b.partial) || b.score - a.score || a.row.price - b.row.price || a.row.id.localeCompare(b.row.id));
  ranked.forEach((r, i) => (r.rank = i + 1));
  return { ranked, unscored };
}

export const SORT_KEYS = ['score', 'suburb', 'lga', 'price', 'rent', 'yield', 'ptr', 'gain', 'n'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = 'asc' | 'desc';

export const DEFAULT_DIR: Record<SortKey, SortDir> = {
  score: 'desc',
  suburb: 'asc',
  lga: 'asc',
  price: 'asc',
  rent: 'desc',
  yield: 'desc',
  ptr: 'asc',
  gain: 'desc',
  n: 'desc',
};

function sortValue(item: ScoredRow, key: SortKey, meta: Meta): number | string | null {
  const { row } = item;
  switch (key) {
    case 'score':
      return item.score;
    case 'suburb':
      return row.suburb;
    case 'lga':
      return row.lga;
    case 'price':
      return priceStat(row, meta).value;
    case 'rent':
      return rentStat(row, meta).value;
    // Prestige and suspect yields never take a place in a highest or lowest yield list.
    case 'yield':
      return rankableYield(row, meta);
    case 'ptr':
      return rankablePriceToRent(row, meta);
    case 'gain':
      return gainStat(row, meta).value;
    case 'n':
      return priceN(row);
  }
}

/** Sorts a copy. Missing values go last in both directions; ties keep score order. */
export function sortRanked(items: readonly ScoredRow[], key: SortKey, dir: SortDir, meta: Meta): ScoredRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  return items
    .map((item) => ({ item, v: sortValue(item, key, meta) }))
    .sort((a, b) => {
      // By score, rows with a missing part stay after the complete ones in both directions.
      if (key === 'score' && a.item.partial !== b.item.partial) return a.item.partial ? 1 : -1;
      if (a.v === null || b.v === null) {
        if (a.v === b.v) return a.item.rank - b.item.rank;
        return a.v === null ? 1 : -1;
      }
      const diff = typeof a.v === 'string' ? a.v.localeCompare(String(b.v)) : a.v - Number(b.v);
      return diff * sign || a.item.rank - b.item.rank;
    })
    .map((x) => x.item);
}

export function paginate<T>(items: readonly T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pages };
}

/** Moves one slider and shares the rest between the other two so the total stays 100. */
export function rebalanceWeights(weights: Weights, key: Component, value: number): Weights {
  const next = Math.min(100, Math.max(0, Math.round(value)));
  const [a, b] = COMPONENTS.filter((c) => c !== key) as [Component, Component];
  const rest = 100 - next;
  const sum = weights[a] + weights[b];
  const first = sum === 0 ? Math.round(rest / 2) : Math.round((rest * weights[a]) / sum);
  return { ...weights, [key]: next, [a]: first, [b]: rest - first };
}
