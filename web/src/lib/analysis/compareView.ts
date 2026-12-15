// COMPARE (brief §8.4): aligned dot plots on a common scale per metric, a difference view against
// the first suburb, and the computed explanation. Values are the figures the page shows (n ≥ the
// minimum), never a placeholder; "best" is marked only for directional measures.
import { formatInt, titleCase } from '../format';
import { gainStat, priceStat, priceToRentStat, rentStat, yieldStat, type Stat } from '../metrics';
import type { Meta, Suburb } from '../../types/data';

export const LETTERS = ['A', 'B', 'C', 'D'] as const;
export const CMP_METRICS = ['price', 'rent', 'yield', 'ratio', 'gain'] as const;
export type CmpMetric = (typeof CMP_METRICS)[number];

export const CMP_LABEL: Record<CmpMetric, string> = {
  price: 'Typical price',
  rent: 'Weekly rent',
  yield: 'Gross yield, before costs',
  ratio: 'Price to rent',
  gain: 'Annual gain on resales',
};

/** Lower price is better for a buyer, higher yield and gain are better; rent and ratio have no better end. */
export const CMP_BEST: Record<CmpMetric, 'min' | 'max' | null> = { price: 'min', rent: null, yield: 'max', ratio: null, gain: 'max' };

/** Rates differ in percentage points; money and ratios differ in per cent. */
export const CMP_POINTS: Record<CmpMetric, boolean> = { price: false, rent: false, yield: true, ratio: false, gain: true };

const READ: Record<CmpMetric, (r: Suburb, meta: Meta) => Stat> = {
  price: priceStat,
  rent: rentStat,
  yield: yieldStat,
  ratio: priceToRentStat,
  gain: gainStat,
};

export interface CmpCell {
  letter: string;
  id: string;
  value: number | null;
  n: number | null;
  reason: string | null;
}

export interface CmpRow {
  metric: CmpMetric;
  cells: CmpCell[];
  /** Letters holding the best value, for directional measures with ≥2 differing values. */
  best: string[];
  /** Shared axis domain for this metric, or null when fewer than one value. */
  domain: [number, number] | null;
  /** Difference from A for each other suburb: per cent, or percentage points for rates. */
  diffs: { letter: string; diff: number | null }[];
}

export function compareRows(rows: readonly Suburb[], meta: Meta): CmpRow[] {
  return CMP_METRICS.map((metric) => {
    const cells = rows.slice(0, 4).map((r, i) => {
      const st = READ[metric](r, meta);
      return { letter: LETTERS[i]!, id: r.id, value: st.value, n: st.n, reason: st.value === null ? st.reason : null };
    });
    const present = cells.filter((c) => c.value !== null).map((c) => c.value!);
    const dir = CMP_BEST[metric];
    let best: string[] = [];
    if (dir && present.length >= 2 && new Set(present).size >= 2) {
      const target = dir === 'min' ? Math.min(...present) : Math.max(...present);
      best = cells.filter((c) => c.value === target).map((c) => c.letter);
    }
    const domain: [number, number] | null = present.length ? [Math.min(...present), Math.max(...present)] : null;
    const a = cells[0]?.value ?? null;
    const diffs = cells.slice(1).map((c) => ({
      letter: c.letter,
      diff: a === null || c.value === null ? null : CMP_POINTS[metric] ? c.value - a : a === 0 ? null : c.value / a - 1,
    }));
    return { metric, cells, best, domain, diffs };
  });
}

/** Resale-gain samples below this are called rough (the narrator's evidence wording). */
const ROUGH_N = 30;

/**
 * The computed explanation, e.g. "A is cheaper; B yields more; growth for C rests on few resales (n=24)."
 * Only figures on screen speak; ties and single values say nothing.
 */
export function compareTakeaway(rows: readonly Suburb[], table: readonly CmpRow[]): string {
  if (rows.length < 2) return 'Add another suburb to compare.';
  const name = (letter: string) => {
    const i = LETTERS.indexOf(letter as (typeof LETTERS)[number]);
    return `${letter} (${titleCase(rows[i]!.suburb)})`;
  };
  const get = (m: CmpMetric) => table.find((r) => r.metric === m)!;
  // Claims are grouped by suburb so one suburb is named once: "D (Dubbo) is the cheapest and has ...".
  const claims = new Map<string, string[]>();
  const claim = (letter: string, text: string) => claims.set(letter, [...(claims.get(letter) ?? []), text]);
  const price = get('price');
  if (price.best.length === 1) claim(price.best[0]!, 'is the cheapest');
  const y = get('yield');
  if (y.best.length === 1) claim(y.best[0]!, 'has the highest gross yield before costs');
  const g = get('gain');
  if (g.best.length === 1) claim(g.best[0]!, 'has the highest resale gain');
  const parts = [...claims].map(([letter, texts]) => `${name(letter)} ${texts.length > 1 ? `${texts.slice(0, -1).join(', ')} and ${texts.at(-1)}` : texts[0]}`);
  const rough = g.cells.filter((c) => c.value !== null && c.n !== null && c.n < ROUGH_N);
  for (const c of rough) parts.push(`growth for ${c.letter} rests on few resales (n=${formatInt(c.n!)})`);
  if (parts.length === 0) return 'These suburbs cannot be told apart on the figures with enough data.';
  const text = parts.join('; ');
  return `${text[0]!.toUpperCase()}${text.slice(1)}.`;
}
