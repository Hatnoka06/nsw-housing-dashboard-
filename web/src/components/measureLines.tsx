// The rows of a side by side comparison, used by Compare and the shortlist.
import type { ReactNode } from 'react';
import { POSTCODE_NOTE, SEGMENT_SHORT } from '../lib/constants';
import { formatArea, formatAud, formatDecimal, formatInt, formatPct, formatPrice } from '../lib/format';
import { blockStat, nearby } from '../lib/location';
import {
  gainStat,
  holdStat,
  isRankableRow,
  priceBasisText,
  priceRange,
  priceStat,
  priceToRentStat,
  priceWindow,
  rankablePriceToRent,
  rankableYield,
  rentStat,
  yieldBasisText,
  yieldStat,
} from '../lib/metrics';
import type { Meta, Suburb } from '../types/data';
import { gainLabel } from './ResultsTable';
import { StatValue } from './Stats';

export interface Line {
  label: string;
  /** Small print under the row name. */
  note?: string;
  cell: (row: Suburb) => ReactNode;
  /** Which value can be "best", and whether that direction means better. */
  best?: { value: (row: Suburb) => number | null; prefer: 'min' | 'max'; directional: boolean };
}

export function measureLines(meta: Meta, hasLocations: boolean): Line[] {
  // `places` matches the rounding on screen, so two cells that read the same are both marked.
  const rankableOnly = (read: (row: Suburb) => number | null, places = 0) => (row: Suburb) => {
    const v = isRankableRow(row, meta) ? read(row) : null;
    return v === null ? null : Math.round(v * 10 ** places) / 10 ** places;
  };
  const lines: Line[] = [
    { label: 'Type', cell: (r) => SEGMENT_SHORT[r.segment] },
    { label: 'LGA', cell: (r) => r.lga },
    { label: 'Postcode', cell: (r) => r.postcode },
    {
      label: 'Typical price',
      note: POSTCODE_NOTE,
      cell: (r) => <StatValue stat={priceStat(r, meta)} format={formatPrice} suffix={priceWindow(r)} tip={priceBasisText(r)} />,
      best: { value: rankableOnly((r) => priceStat(r, meta).value), prefer: 'min', directional: false },
    },
    {
      label: 'Middle half of suburb sales (24 months)',
      cell: (r) => {
        const range = priceRange(r, meta);
        return (
          <>
            {range.low === null ? <span className="text-muted">{range.reason}</span> : `${formatPrice(range.low)} to ${formatPrice(range.high)}`}
            <span className="block text-xs text-muted">n={formatInt(range.n)}</span>
          </>
        );
      },
    },
    {
      label: 'Weekly rent',
      cell: (r) => <StatValue stat={rentStat(r, meta)} format={formatAud} />,
      best: { value: rankableOnly((r) => rentStat(r, meta).value), prefer: 'min', directional: false },
    },
    {
      label: 'Gross yield (before costs)',
      note: POSTCODE_NOTE,
      cell: (r) => <StatValue stat={yieldStat(r, meta)} format={(v) => formatPct(v)} tip={yieldBasisText(r)} />,
      best: { value: rankableOnly((r) => rankableYield(r, meta), 3), prefer: 'max', directional: true },
    },
    {
      label: 'Price to rent',
      cell: (r) => <StatValue stat={priceToRentStat(r, meta)} format={(v) => formatDecimal(v)} />,
      best: { value: rankableOnly((r) => rankablePriceToRent(r, meta), 1), prefer: 'min', directional: false },
    },
    {
      label: gainLabel(meta),
      cell: (r) => <StatValue stat={gainStat(r, meta)} format={(v) => formatPct(v)} />,
      best: { value: rankableOnly((r) => gainStat(r, meta).value, 3), prefer: 'max', directional: true },
    },
    {
      label: 'Median years held before resale',
      cell: (r) => <StatValue stat={holdStat(r, meta)} format={(v) => formatDecimal(v)} />,
    },
    {
      label: 'Typical block (houses sold)',
      cell: (r) => {
        const block = blockStat(r, meta);
        return (
          <>
            <StatValue stat={block} format={formatArea} />
            {block.low !== null && block.high !== null && (
              <span className="block text-xs text-muted">
                middle half {formatInt(block.low)} to {formatArea(block.high)}
              </span>
            )}
          </>
        );
      },
      best: { value: (r) => blockStat(r, meta).value, prefer: 'max', directional: false },
    },
  ];
  if (!hasLocations) return lines;
  const distance = (at: number, label: string): Line => ({
    label,
    cell: (r) => nearby(r)[at]!.text,
    best: { value: (r) => nearby(r)[at]!.km, prefer: 'min', directional: false },
  });
  return [
    ...lines,
    distance(0, 'Nearest station (straight line)'),
    distance(1, 'Nearest public hospital site (straight line)'),
    distance(2, 'Nearest government school (straight line)'),
    {
      label: 'Government schools within 2 km',
      cell: (r) => (r.n_school_2km === null ? 'Location not available' : formatInt(r.n_school_2km)),
      best: { value: (r) => r.n_school_2km, prefer: 'max', directional: false },
    },
  ];
}
