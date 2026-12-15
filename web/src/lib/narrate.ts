// The deterministic narrator (Addendum 1 §D): "What this means for <Suburb>".
//
// Rules, not a model: every sentence is built only from data fields, the figures the page shows
// next to it (each with its n), percentile/rank positions and reliability flags. No numbers are
// invented, nothing is forecast, weak figures are described as weak and are never ranked, and
// missing values are said to be missing, never treated as zero.
import { MIN_PERCENTILE_POOL, RELIABILITY } from './constants';
import { formatInt, formatPct, formatPrice, titleCase } from './format';
import { gainStat, priceStat, priceWindow, rentStat, yieldStat } from './metrics';
import type { MeasurePosition } from './position';
import type { Meta, Segment, Suburb } from '../types/data';

export type Tone = 'plain' | 'caution';
export interface Line {
  text: string;
  tone: Tone;
}

const plain = (text: string): Line => ({ text, tone: 'plain' });
const caution = (text: string): Line => ({ text, tone: 'caution' });

const KIND: Record<Segment, string> = { house_urban: 'houses', unit: 'units', rural_house: 'rural homes' };
/** As a modifier: "house suburbs", "unit suburbs". */
const KIND_OF: Record<Segment, string> = { house_urban: 'house', unit: 'unit', rural_house: 'rural home' };

/** How the wording follows the evidence. */
export function evidencePhrase(n: number): string {
  if (n < RELIABILITY.medium) return `based on ${formatInt(n)} sales, so treat this as rough`;
  if (n < RELIABILITY.high) return `based on ${formatInt(n)} sales, a fair sample`;
  return `based on ${formatInt(n)} sales`;
}

const listNames = (names: string[], max = 3): string => {
  if (names.length <= max) return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
  const rest = names.length - max;
  return `${names.slice(0, max).join(', ')} and ${rest} other${rest === 1 ? '' : 's'}`;
};

/** Other suburbs that share this row's main postcode (rent and yield are postcode figures). */
export function postcodeNeighbours(row: Suburb, all: readonly Suburb[]): string[] {
  const names = new Set<string>();
  for (const r of all) if (r.postcode === row.postcode && r.suburb !== row.suburb) names.add(titleCase(r.suburb));
  return [...names].sort();
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/**
 * The suburb verdict: one headline and the supporting lines, in reading order.
 * `positions` is optional; when given, only positions the page also shows are described.
 */
export function narrateSuburb(
  row: Suburb,
  all: readonly Suburb[],
  meta: Meta,
  positions?: Record<'price' | 'yield' | 'gain', MeasurePosition>,
): { headline: string; lines: Line[] } {
  const name = titleCase(row.suburb);
  const kind = KIND[row.segment];
  const price = priceStat(row, meta);
  const rent = rentStat(row, meta);
  const yld = yieldStat(row, meta);
  const gain = gainStat(row, meta);
  const lines: Line[] = [];

  // Price.
  if (price.value !== null && price.n !== null) {
    const months = priceWindow(row) === '12m' ? '12' : '24';
    const line = `A typical price for ${kind} in ${name} is ${formatPrice(price.value)}, ${evidencePhrase(price.n)} (last ${months} months).`;
    lines.push(price.n < RELIABILITY.medium ? caution(line) : plain(line));
  } else {
    lines.push(caution(`There were too few sales of ${kind} in ${name} (n=${formatInt(price.n ?? 0)}) to show a typical price.`));
  }

  // Where it sits: only with a pool big enough for a percentile, as the page does.
  const pp = positions?.price;
  if (pp && pp.lga.rank !== null && pp.lga.pool > 1) {
    if (pp.lga.pool < MIN_PERCENTILE_POOL) {
      const place = pp.lga.rank === 1 ? 'it is the most expensive' : `it is the ${ordinal(pp.lga.rank)} most expensive`;
      lines.push(plain(`Among ${formatInt(pp.lga.pool)} ${KIND_OF[row.segment]} suburbs in ${row.lga}, ${place}.`));
    } else if (pp.lga.percentile !== null) {
      lines.push(plain(`It sits at the ${ordinal(Math.round(pp.lga.percentile))} percentile for price among ${formatInt(pp.lga.pool)} ${KIND_OF[row.segment]} suburbs in ${row.lga}.`));
    }
  }

  // Rent and yield: postcode figures.
  if (row.segment === 'rural_house') {
    lines.push(plain('There is no rent data for rural homes, so no yield is shown.'));
  } else if (yld.value !== null && yld.n !== null) {
    const others = postcodeNeighbours(row, all);
    const postcode = others.length
      ? `Rent comes from postcode ${row.postcode}, which also covers ${listNames(others)}.`
      : `Rent comes from postcode ${row.postcode}.`;
    const y = `Gross yield is ${formatPct(yld.value)} before costs (n=${formatInt(yld.n)}). ${postcode}`;
    if (row.prestige === true) lines.push(caution(`${y} Rented homes here are smaller than homes sold, so the yield is indicative only and is not ranked.`));
    else if (row.suspect_yield === true) lines.push(caution(`${y} It is outside the plausible range, so it is not ranked.`));
    else lines.push(yld.n < RELIABILITY.medium ? caution(`${y} The sample is small, so treat it as rough.`) : plain(y));
  } else if (rent.value !== null && rent.n !== null) {
    lines.push(plain(`Median rent is $${formatInt(rent.value)} a week (n=${formatInt(rent.n)} bonds), but there are too few sales or bonds to work out a yield.`));
  } else {
    lines.push(caution(`There are too few rental bonds or sales to show rent or yield for ${kind} here.`));
  }

  // Resale gain.
  if (gain.value !== null && gain.n !== null) {
    const g = `${titleCase(kind)} resold here gained a median ${formatPct(gain.value)} a year (n=${formatInt(gain.n)} resales). That is history, not a forecast.`;
    lines.push(gain.n < RELIABILITY.medium ? caution(`${g} The sample is small.`) : plain(g));
  } else {
    lines.push(plain(`There are too few repeat sales to say how prices of ${kind} here have moved.`));
  }

  if (row.unstable_growth === true) lines.push(caution('The median-to-median change swings a lot here, so it is not a reliable guide.'));
  if (row.mix_shift === true) lines.push(caution('The mix of homes sold changed between periods, which moves the median on its own.'));
  if (row.share_low === true) {
    lines.push(caution(`Only part of ${name}'s sales are in its main postcode ${row.postcode}, so the price and yield may not represent the whole suburb.`));
  }

  // Headline: led by the weakest of the figures the page shows.
  const ns = [price.n, row.segment === 'rural_house' ? null : yld.n].filter((n): n is number => n !== null);
  const weakest = ns.length ? Math.min(...ns) : 0;
  let headline: string;
  if (price.value === null) headline = `Not enough evidence for a verdict on ${kind} in ${name}.`;
  else if (weakest < RELIABILITY.medium) headline = `${name} has figures for ${kind}, but the evidence is thin: read them as rough.`;
  else if (weakest < RELIABILITY.high) headline = `${name} has a fair evidence base for ${kind}.`;
  else headline = `${name} has a strong evidence base for ${kind}.`;
  return { headline, lines };
}

/** The Finder explanation for the budget ladder. Counts are the ones the ladder shows. */
export function narrateBudget(budget: number, within: readonly Suburb[], stretch: readonly Suburb[], all: readonly Suburb[], meta: Meta): string {
  const head = `At ${formatPrice(budget)}, ${formatInt(within.length)} suburb${within.length === 1 ? '' : 's'} fit; ${formatInt(stretch.length)} more stretch.`;
  // Tightest council area: the lowest share within budget, among areas with at least 10 priced rows.
  const by = new Map<string, { total: number; fit: number }>();
  const fit = new Set(within.map((r) => r.id));
  for (const r of all) {
    if (priceStat(r, meta).value === null) continue;
    const e = by.get(r.lga) ?? { total: 0, fit: 0 };
    e.total += 1;
    if (fit.has(r.id)) e.fit += 1;
    by.set(r.lga, e);
  }
  const ranked = [...by.entries()].filter(([, e]) => e.total >= 10).sort((a, b) => a[1].fit / a[1].total - b[1].fit / b[1].total || b[1].total - a[1].total);
  const tight = ranked[0];
  if (!tight || within.length === 0) return head;
  return `${head} Your budget is tightest in ${tight[0]}.`;
}

/** The panel's text when no suburb is chosen: what the tab is for, and an invitation. */
export const TAB_INTRO: Record<'finder' | 'insights' | 'map' | 'compare' | 'rentvsbuy' | 'suburb', string> = {
  finder: 'The Finder lists suburbs that fit your budget and goal. Pick one to see what the figures mean for it.',
  insights: 'Insights shows how prices, rents and resale gains spread across NSW. Pick a suburb to see where it sits.',
  map: 'The map places every suburb that passes your filters. Pick one to see it against its neighbours.',
  compare: 'Compare lines up to four suburbs on the same scales. Add suburbs from the Finder, the map or a suburb page.',
  rentvsbuy: 'Rent vs buy compares the cost of each over the years you choose. Pick a suburb to start from its price and rent.',
  suburb: 'Each suburb page shows its price, rent, yield and resale gain, each with the number of sales behind it.',
};
