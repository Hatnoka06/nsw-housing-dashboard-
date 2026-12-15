// The Atlas's scrollytelling steps (Addendum 2 §3): each step names a layout, says what the whole
// picture shows, and places the current suburb in it ("Castle Hill sits here: cheaper than 38% of
// The Hills' houses"). Pure; every number comes from the rows and carries its n where it is a median.
import type { Meta, Suburb } from '../types/data';
import type { Layout } from './atlas';
import { kmFromCbd } from './analysis/decay';
import { formatInt, formatPct, formatPrice, titleCase } from './format';
import { gainStat, priceN, priceStat, rankableYield, reliability } from './metrics';
import { quantile } from './stats';

export interface StoryStep {
  layout: Layout;
  title: string;
  body: string;
  /** Where the current suburb sits, when there is one. */
  here: string | null;
}

const type = (r: Suburb) => (r.segment === 'unit' ? 'units' : r.segment === 'rural_house' ? 'rural homes' : 'houses');

export function storySteps(rows: readonly Suburb[], lit: ReadonlySet<string>, meta: Meta, current: Suburb | null): StoryStep[] {
  const name = current ? `${titleCase(current.suburb)} (${type(current)})` : null;
  const prices = rows
    .map((r) => priceStat(r, meta).value)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const p10 = quantile(prices, 0.1);
  const p90 = quantile(prices, 0.9);

  // Geography.
  const km = current ? kmFromCbd(current) : null;
  const geoHere = !current ? null : km === null ? `${name} has no reliable map point, so it waits in the tray.` : `${name} sits ${Math.round(km)} km from the Sydney CBD in a straight line.`;

  // Price ladder: against the same dwelling type in its council area, or NSW when the area is small.
  let ladderHere: string | null = null;
  if (current) {
    const own = priceStat(current, meta).value;
    if (own === null) ladderHere = `${name} has too few sales to place on the ladder (n=${formatInt(priceN(current))}).`;
    else {
      const sameLga = rows.filter((r) => r.segment === current.segment && r.lga === current.lga && r.id !== current.id && priceStat(r, meta).value !== null);
      const pool = sameLga.length >= 4 ? sameLga : rows.filter((r) => r.segment === current.segment && r.id !== current.id && priceStat(r, meta).value !== null);
      const dearer = pool.filter((r) => priceStat(r, meta).value! > own).length;
      const where = sameLga.length >= 4 ? `${current.lga}'s ${type(current)}` : `NSW ${type(current)}`;
      ladderHere = `${name} sits here: cheaper than ${Math.round((dearer / pool.length) * 100)}% of ${where} (${formatPrice(own)}, n=${formatInt(priceStat(current, meta).n)}).`;
    }
  }

  // Yield × gain.
  const both = rows.filter((r) => rankableYield(r, meta) !== null && gainStat(r, meta).value !== null).length;
  let ygHere: string | null = null;
  if (current) {
    const y = rankableYield(current, meta);
    const g = gainStat(current, meta);
    ygHere =
      y === null || g.value === null
        ? `${name} lacks a ranked yield or enough resales, so it waits in the tray.`
        : `${name}: ${formatPct(y, 1)} gross yield before costs and ${formatPct(g.value, 1)} a year on resales (n=${formatInt(g.n)}).`;
  }

  // Evidence.
  const levels = rows.map((r) => reliability(priceN(r), meta.thresholds.min_n, r.mix_shift === true));
  const high = levels.filter((l) => l === 'High').length;
  const tooFew = levels.filter((l) => l === null).length;
  let relHere: string | null = null;
  if (current) {
    const l = reliability(priceN(current), meta.thresholds.min_n, current.mix_shift === true);
    relHere = `${name}'s typical price rests on ${formatInt(priceN(current))} sales: ${l === null ? 'too few to show' : `${l.toLowerCase()} reliability`}.`;
  }

  return [
    {
      layout: 'geo',
      title: 'Every suburb, where it is',
      body: `Each dot is one suburb and dwelling type: ${formatInt(rows.length)} in all, ${formatInt(lit.size)} inside your filters. Houses are filled, units are rings.`,
      here: geoHere,
    },
    {
      layout: 'ladder',
      title: 'The same dots, by price',
      body: p10 !== null && p90 !== null ? `The middle 80% of typical prices run from ${formatPrice(p10)} to ${formatPrice(p90)}. Suburbs with too few sales leave the ladder for the tray.` : 'Too few prices to draw a ladder.',
      here: ladderHere,
    },
    {
      layout: 'yg',
      title: 'Income or growth?',
      body: `${formatInt(both)} rows have both a ranked gross yield (before costs) and enough resales for a gain. Up and right is both; weak figures sit in the tray, never at zero.`,
      here: ygHere,
    },
    {
      layout: 'reliability',
      title: 'How much each figure rests on',
      body: `${formatInt(high)} rows have 100 or more sales behind the typical price; ${formatInt(tooFew)} have too few to show a price at all.`,
      here: relHere,
    },
  ];
}
