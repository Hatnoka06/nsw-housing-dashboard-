/** Linear interpolation quantile of an ascending list; null when empty. */
export function quantile(sorted: readonly number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
}

export interface Spread {
  median: number | null;
  p25: number | null;
  p75: number | null;
  /** How many values the figures summarise. */
  n: number;
}

export function spread(values: ReadonlyArray<number | null>): Spread {
  const sorted = values.filter((v): v is number => v !== null && Number.isFinite(v)).sort((a, b) => a - b);
  return { median: quantile(sorted, 0.5), p25: quantile(sorted, 0.25), p75: quantile(sorted, 0.75), n: sorted.length };
}

export const median = (values: ReadonlyArray<number | null>): number | null => spread(values).median;
