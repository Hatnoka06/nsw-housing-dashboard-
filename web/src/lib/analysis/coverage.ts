// DERIVED: "Data coverage" (Addendum 4, chart 9). How many suburb rows sit in each evidence band
// for the typical price, and why rows drop out of the rankings, so the limits are visible.
// Reasons can overlap, so each is counted on its own.
import type { Meta, Suburb } from '../../types/data';
import { priceN, priceStat, rankableYield, reliability } from '../metrics';

export const BANDS = ['High', 'Medium', 'Low', 'Not shown'] as const;
export type Band = (typeof BANDS)[number];

export interface Coverage {
  total: number;
  bands: Record<Band, number>;
  reasons: { key: string; label: string; count: number }[];
}

export function coverage(rows: readonly Suburb[], meta: Meta): Coverage {
  const minN = meta.thresholds.min_n;
  const bands: Record<Band, number> = { High: 0, Medium: 0, Low: 0, 'Not shown': 0 };
  let thinPrice = 0;
  let noYieldRural = 0;
  let thinRent = 0;
  let flaggedYield = 0;
  let rough = 0;
  let noPosition = 0;
  for (const r of rows) {
    const shown = priceStat(r, meta).value !== null;
    const level = shown ? reliability(priceN(r), minN, r.mix_shift === true) : null;
    bands[level ?? 'Not shown']++;
    if (!shown) thinPrice++;
    if (r.segment === 'rural_house') noYieldRural++;
    else if (r.low_sample_yield === true || r.rent_median === null || r.n_rent === null || r.n_rent < minN) thinRent++;
    else if (shown && rankableYield(r, meta) === null) flaggedYield++;
    if (r.lat === null || r.lon === null) noPosition++;
    else if (r.centroid_rural === true) rough++;
  }
  return {
    total: rows.length,
    bands,
    reasons: [
      { key: 'thin-price', label: `Fewer than ${minN} sales: no typical price shown`, count: thinPrice },
      { key: 'thin-rent', label: 'Too few sales or bonds for a yield', count: thinRent },
      { key: 'flagged-yield', label: 'Yield not ranked: suspect, prestige or not eligible', count: flaggedYield },
      { key: 'rural', label: 'Rural homes: price only, no yield', count: noYieldRural },
      { key: 'rough', label: 'Placed at a rough rural centre: no distances', count: rough },
      { key: 'no-position', label: 'No position: not on the map', count: noPosition },
    ],
  };
}
