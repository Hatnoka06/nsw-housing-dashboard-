/** First index in the ascending array whose value is >= (or > when `after`) `x`. */
function bound(sorted: readonly number[], x: number, after: boolean): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const v = sorted[mid]!;
    if (v < x || (after && v === x)) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Percentile rank from 0 (lowest) to 100 (highest) of `x` within `sorted`, which must be
 * ascending and contain `x`. Ties share their average rank. A single value ranks 100.
 */
export function percentileRank(sorted: readonly number[], x: number): number {
  const n = sorted.length;
  if (n <= 1) return 100;
  const below = bound(sorted, x, false);
  const equal = bound(sorted, x, true) - below;
  const rank = below + Math.max(equal - 1, 0) / 2;
  return Math.min(100, Math.max(0, (rank / (n - 1)) * 100));
}

export const sortAscending = (values: readonly number[]): number[] => [...values].sort((a, b) => a - b);
