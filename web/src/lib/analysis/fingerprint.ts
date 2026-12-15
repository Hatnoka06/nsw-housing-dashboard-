// The suburb fingerprint (brief §5.3): for each metric, every eligible NSW suburb of the same
// dwelling type, the council's middle half, and this suburb's place. Only figures that may be
// ranked take part (weak figures are never ranked), and a missing figure is said to be missing.
import { formatInt } from '../format';
import { gainStat, isRankableRow, priceStat, rankablePriceToRent, rankableYield, rentStat } from '../metrics';
import { quantile } from '../stats';
import type { Meta, Segment, Suburb } from '../../types/data';

export const FP_METRICS = ['price', 'rent', 'yield', 'ratio', 'gain'] as const;
export type FpMetric = (typeof FP_METRICS)[number];

export const FP_LABEL: Record<FpMetric, string> = {
  price: 'Typical price',
  rent: 'Weekly rent',
  yield: 'Gross yield, before costs',
  ratio: 'Price to rent',
  gain: 'Annual gain on resales',
};

/** Log scale for money; linear for rates and ratios. */
export const FP_LOG: Record<FpMetric, boolean> = { price: true, rent: true, yield: false, ratio: false, gain: false };

const READ: Record<FpMetric, (r: Suburb, meta: Meta) => number | null> = {
  price: (r, meta) => (isRankableRow(r, meta) ? priceStat(r, meta).value : null),
  rent: (r, meta) => rentStat(r, meta).value,
  yield: rankableYield,
  ratio: rankablePriceToRent,
  gain: (r, meta) => (isRankableRow(r, meta) ? gainStat(r, meta).value : null),
};

export interface FpRow {
  metric: FpMetric;
  /** Sorted values of every eligible suburb of this type in NSW. */
  values: number[];
  own: number | null;
  /** Share of the pool strictly below this suburb, 0–1. */
  below: number | null;
  /** Share strictly above. */
  above: number | null;
  /** The council's middle half (p25–p75) and how many suburbs it summarises. */
  lga: { p25: number | null; p75: number | null; n: number };
  /** Axis domain: the 1st to 99th percentile, widened to include this suburb. */
  domain: [number, number] | null;
}

export function fingerprint(row: Suburb, all: readonly Suburb[], meta: Meta): FpRow[] {
  const peers = all.filter((r) => r.segment === row.segment);
  return FP_METRICS.map((metric) => {
    const read = READ[metric];
    const values: number[] = [];
    const lgaValues: number[] = [];
    for (const r of peers) {
      const v = read(r, meta);
      if (v === null || !Number.isFinite(v)) continue;
      values.push(v);
      if (r.lga === row.lga) lgaValues.push(v);
    }
    values.sort((a, b) => a - b);
    lgaValues.sort((a, b) => a - b);
    const own = read(row, meta);
    let below: number | null = null;
    let above: number | null = null;
    if (own !== null && values.length) {
      below = values.filter((v) => v < own).length / values.length;
      above = values.filter((v) => v > own).length / values.length;
    }
    const lo = quantile(values, 0.01);
    const hi = quantile(values, 0.99);
    const domain: [number, number] | null =
      lo === null || hi === null ? null : [Math.min(lo, own ?? lo), Math.max(hi, own ?? hi)];
    return {
      metric,
      values,
      own,
      below,
      above,
      lga: { p25: quantile(lgaValues, 0.25), p75: quantile(lgaValues, 0.75), n: lgaValues.length },
      domain,
    };
  });
}

const KIND: Record<Segment, string> = { house_urban: 'house', unit: 'unit', rural_house: 'rural home' };

/**
 * The computed verdict, e.g. "Cheaper than 62% of NSW house suburbs; yield higher than 71%."
 * Only metrics with a ranked value speak; the pool size is stated once.
 */
export function fingerprintVerdict(row: Suburb, fp: readonly FpRow[]): string {
  const get = (m: FpMetric) => fp.find((r) => r.metric === m)!;
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const parts: string[] = [];
  const price = get('price');
  if (price.above !== null) parts.push(`Cheaper than ${pct(price.above)} of NSW ${KIND[row.segment]} suburbs (n=${formatInt(price.values.length)})`);
  const y = get('yield');
  if (y.below !== null) parts.push(`yield higher than ${pct(y.below)} of them`);
  const g = get('gain');
  if (g.below !== null) parts.push(`resale gain higher than ${pct(g.below)} of them`);
  if (parts.length === 0) return `Too few sales to place this suburb among NSW ${KIND[row.segment]} suburbs.`;
  // "of them" needs the price clause to name the pool; without it, the first clause names it.
  if (price.above === null) parts[0] = parts[0]!.replace(' of them', ` of NSW ${KIND[row.segment]} suburbs`);
  const [first, ...rest] = parts;
  const head = first!.startsWith('Cheaper') ? first! : `${first![0]!.toUpperCase()}${first!.slice(1)}`;
  return `${[head, ...rest].join('; ')}.`;
}
