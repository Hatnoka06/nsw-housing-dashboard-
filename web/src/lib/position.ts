// "How this compares" and the Compare page: where a suburb sits among eligible peers.
import type { Meta, Suburb } from '../types/data';
import { gainStat, isRankableRow, priceStat, rankableYield, yieldStat } from './metrics';
import { percentileRank, sortAscending } from './percentile';

export const MEASURES = ['price', 'yield', 'gain'] as const;
export type Measure = (typeof MEASURES)[number];

const READERS: Record<Measure, (row: Suburb, meta: Meta) => number | null> = {
  price: (row, meta) => priceStat(row, meta).value,
  yield: rankableYield,
  gain: (row, meta) => gainStat(row, meta).value,
};

export interface Position {
  /** 0 lowest to 100 highest within the pool, null when this row is not eligible. */
  percentile: number | null;
  /** 1 is the highest value in the pool and ties share a rank, null when not eligible. */
  rank: number | null;
  /** Number of eligible suburbs compared. */
  pool: number;
}

export interface MeasurePosition {
  nsw: Position;
  lga: Position;
  /** Why this row has no position. */
  reason: string | null;
}

function ineligibleReason(row: Suburb, measure: Measure, meta: Meta): string {
  if (!isRankableRow(row, meta)) return 'Low sample, so this suburb is not ranked';
  if (measure === 'yield') {
    if (row.prestige === true) return 'Prestige yield is indicative only and is not ranked';
    if (row.suspect_yield === true) return 'Yield is outside the plausible range and is not ranked';
    return yieldStat(row, meta).reason ?? 'Yield is not ranked';
  }
  if (measure === 'gain') return gainStat(row, meta).reason ?? 'Gain is not ranked';
  return priceStat(row, meta).reason ?? 'Price is not ranked';
}

export function positionsFor(row: Suburb, all: readonly Suburb[], meta: Meta): Record<Measure, MeasurePosition> {
  const peers = all.filter((r) => r.segment === row.segment && isRankableRow(r, meta));
  const lgaPeers = peers.filter((r) => r.lga === row.lga);
  const result = {} as Record<Measure, MeasurePosition>;
  for (const measure of MEASURES) {
    const read = READERS[measure];
    const own = isRankableRow(row, meta) ? read(row, meta) : null;
    const place = (pool: readonly Suburb[]): Position => {
      const values = sortAscending(
        pool.flatMap((r) => {
          const v = read(r, meta);
          return v === null ? [] : [v];
        }),
      );
      if (own === null) return { percentile: null, rank: null, pool: values.length };
      const rank = 1 + values.filter((v) => v > own).length;
      return { percentile: percentileRank(values, own), rank, pool: values.length };
    };
    result[measure] = {
      nsw: place(peers),
      lga: place(lgaPeers),
      reason: own === null ? ineligibleReason(row, measure, meta) : null,
    };
  }
  return result;
}
