// A bullet bar for one row: the middle half of sale prices (25th to 75th percentile) as a band
// (solid for houses, hatched for units), the typical price as an ink tick and the budget as
// the loud line. Every row in a list shares one log scale, so the bars can be read against each other.
import { formatPrice } from '../lib/format';
import { priceRange, priceStat } from '../lib/metrics';
import type { Meta, Suburb } from '../types/data';
import { useId } from 'react';
import { barStyle } from './charts/colours';
import { Hatch } from './charts/kit';

export interface PriceScale {
  min: number;
  max: number;
}

/** One log scale covering every band in the list and the budget. */
export function priceScale(rows: readonly Suburb[], meta: Meta, budget: number | null): PriceScale | null {
  let min = Infinity;
  let max = -Infinity;
  for (const row of rows) {
    const r = priceRange(row, meta);
    const p = priceStat(row, meta).value;
    for (const v of [r.low, r.high, p]) {
      if (v === null || v <= 0) continue;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
  }
  if (budget !== null) {
    min = Math.min(min, budget);
    max = Math.max(max, budget);
  }
  if (!(min < max)) return null;
  return { min: min / 1.08, max: max * 1.08 };
}

const W = 132;
const H = 16;

export function PriceBullet({ row, meta, scale, budget }: { row: Suburb; meta: Meta; scale: PriceScale; budget: number | null }) {
  const hatch = `hatch${useId().replace(/:/g, '')}`;
  const range = priceRange(row, meta);
  const price = priceStat(row, meta).value;
  // Missing is never drawn as zero: with no range there is no bar.
  if (range.low === null || range.high === null || price === null) return null;
  const x = (v: number) => (Math.log(v / scale.min) / Math.log(scale.max / scale.min)) * W;
  const label = `Middle half of sales ${formatPrice(range.low)} to ${formatPrice(range.high)}, typical ${formatPrice(price)}${
    budget === null ? '' : `, budget ${formatPrice(budget)}`
  }`;
  return (
    <svg className="price-bullet" width={W} height={H} role="img" aria-label={label}>
      {row.segment === 'unit' && <Hatch id={hatch} />}
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="var(--line)" />
      <rect
        x={x(range.low)}
        y={H / 2 - 3.5}
        width={Math.max(2, x(range.high) - x(range.low))}
        height={7}
        {...barStyle(row.segment, hatch)}
      />
      <line x1={x(price)} x2={x(price)} y1={1} y2={H - 1} stroke="var(--text)" strokeWidth={2} />
      {budget !== null && (
        <line aria-hidden="true" x1={x(budget)} x2={x(budget)} y1={0} y2={H} stroke="var(--loud-text)" strokeWidth={2} />
      )}
    </svg>
  );
}
