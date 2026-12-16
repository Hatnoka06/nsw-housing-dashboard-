// Everything the Insights page shows, computed from the filtered rows (BUILD_SPEC 5.6).
// Pure. Each chart gets its data and a one line takeaway built from that same data.
import type { Meta, Segment, Suburb } from '../types/data';
import { SPANS_LGA_BELOW } from './constants';
import { type FilteredView, type Filters, isLowSample, QUALITY_IDS } from './filters';
import { formatInt, formatPct, formatPrice, titleCase } from './format';
import { gainStat, priceN, priceStat, rankablePriceToRent, rankableYield, yieldStat } from './metrics';
import { activeWeights } from './finderParams';
import { scoreRows, type ScoredRow } from './score';
import { median, quantile, spread, type Spread } from './stats';

/** Fewer rows than this and a chart would mislead. */
export const MIN_CHART_ROWS = 10;
/** A council area needs this many suburbs before its median is shown. */
export const MIN_AREA_ROWS = 3;
export const TOO_FEW = 'Too few suburbs to chart';
const LIST = 10;
const PTR_LIST = 15;

export const rowName = (row: Suburb): string =>
  `${titleCase(row.suburb)}${row.segment === 'unit' ? ' (unit)' : row.segment === 'rural_house' ? ' (rural)' : ' (house)'}`;

const plural = (n: number, word: string) => `${formatInt(n)} ${word}${n === 1 ? '' : 's'}`;
const share = (part: number, whole: number) => (whole === 0 ? '0%' : `${Math.round((part / whole) * 100)}%`);
const points = (fraction: number) => `${Math.abs(fraction * 100).toFixed(1)} point${Math.abs(fraction * 100).toFixed(1) === '1.0' ? '' : 's'}`;

function scope(filters: Filters): string {
  return filters.budget === null ? '' : ` under ${formatPrice(filters.budget)}`;
}

type Reader = (row: Suburb, meta: Meta) => number | null;
export const readPrice: Reader = (r, m) => priceStat(r, m).value;
export const readYield: Reader = rankableYield;
export const readGain: Reader = (r, m) => gainStat(r, m).value;
export const readPtr: Reader = rankablePriceToRent;

const values = (rows: readonly Suburb[], read: Reader, meta: Meta) => rows.map((r) => read(r, meta));

// ---------------------------------------------------------------- KPI strip

export interface Kpi {
  value: number | null;
  /** Suburbs behind the median. */
  n: number;
  /** The same median over every eligible suburb, for comparison. */
  all: number | null;
}

export interface Kpis {
  count: number;
  total: number;
  price: Kpi;
  yield: Kpi;
  gain: Kpi;
  ptr: Kpi;
}

export function kpis(view: FilteredView, all: readonly Suburb[], meta: Meta): Kpis {
  const eligible = all.filter((r) => !isLowSample(r));
  const make = (read: Reader): Kpi => {
    const s = spread(values(view.rows, read, meta));
    return { value: s.median, n: s.n, all: median(values(eligible, read, meta)) };
  };
  return { count: view.rows.length, total: view.total, price: make(readPrice), yield: make(readYield), gain: make(readGain), ptr: make(readPtr) };
}

// ---------------------------------------------------------------- 1. Price ladder

export interface Bin {
  min: number;
  /** null for the open top bin. */
  max: number | null;
  label: string;
  counts: Record<Segment, number>;
  total: number;
  members: Suburb[];
}

const BIN_EDGES = [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000, 2500, 3000, 4000, 5000].map((v) => v * 1000);

const shortPrice = (v: number) => (v >= 1_000_000 ? `$${v / 1_000_000}M` : `$${v / 1000}k`);

export interface PriceLadder {
  bins: Bin[];
  rows: number;
  affordable: number;
  median: number | null;
  takeaway: string;
}

/** The distribution ignores the budget filter, so the budget line has something to divide. */
export function priceLadder(view: FilteredView, filters: Filters, meta: Meta): PriceLadder {
  const rows = view.except('budget').filter((r) => readPrice(r, meta) !== null);
  const bins: Bin[] = BIN_EDGES.map((min, i) => {
    const max = BIN_EDGES[i + 1] ?? null;
    return {
      min,
      max,
      label: max === null ? `${shortPrice(min)}+` : min === 0 ? `<${shortPrice(max)}` : `${shortPrice(min)}`,
      counts: { house_urban: 0, unit: 0, rural_house: 0 },
      total: 0,
      members: [],
    };
  });
  for (const row of rows) {
    // A price exactly on an edge belongs to the lower bin, matching "up to the budget".
    const bin = bins.find((b) => row.price > b.min && (b.max === null || row.price <= b.max)) ?? bins[0]!;
    bin.counts[row.segment]++;
    bin.total++;
    bin.members.push(row);
  }
  while (bins.length > 1 && bins[bins.length - 1]!.total === 0) bins.pop();
  while (bins.length > 1 && bins[0]!.total === 0) bins.shift();
  const mid = median(values(rows, readPrice, meta));
  const affordable = filters.budget === null ? rows.length : rows.filter((r) => r.price <= filters.budget!).length;
  const takeaway =
    rows.length === 0
      ? 'No priced suburb matches these filters.'
      : filters.budget === null
        ? `The middle suburb of ${formatInt(rows.length)} has a typical price of ${formatPrice(mid)}. Set a budget to see how many are within reach.`
        : `${formatInt(affordable)} of ${plural(rows.length, 'suburb')} (${share(affordable, rows.length)}) have a typical price at or under ${formatPrice(filters.budget)}.`;
  return { bins, rows: rows.length, affordable, median: mid, takeaway };
}

// ---------------------------------------------------------------- 2. Yield and gain

export const QUADRANTS = ['both', 'income', 'growth', 'weak'] as const;
export type Quadrant = (typeof QUADRANTS)[number];
export const QUADRANT_LABEL: Record<Quadrant, string> = {
  both: 'High yield and high gain',
  income: 'Income only',
  growth: 'Growth only',
  weak: 'Weak on both',
};

export interface ScatterPoint {
  row: Suburb;
  /** Percent. */
  x: number;
  y: number;
  /** Smaller of the two samples behind the point. */
  n: number;
  quadrant: Quadrant;
  selected: boolean;
}

export interface ScatterHidden {
  /** Low sample, or too few resales to show a gain. */
  notEnough: number;
  prestige: number;
  suspect: number;
  noYield: number;
  unstable: number;
  spanning: number;
}

export interface Scatter {
  points: ScatterPoint[];
  medianYield: number | null;
  medianGain: number | null;
  quadrants: Record<Quadrant, number>;
  hidden: ScatterHidden;
  hiddenTotal: number;
  takeaway: string;
}

export const quadrantOf = (x: number, y: number, mx: number, my: number): Quadrant =>
  x >= mx ? (y >= my ? 'both' : 'income') : y >= my ? 'growth' : 'weak';

/** Shows every match; the brushed ones are marked rather than removed, so the brush can move. */
export function scatter(view: FilteredView, filters: Filters, meta: Meta): Scatter {
  const rows = view.except('brush');
  const raw = rows.flatMap((row) => {
    const y = readYield(row, meta);
    const g = readGain(row, meta);
    if (y === null || g === null) return [];
    return [{ row, x: y * 100, y: g * 100, n: Math.min(yieldStat(row, meta).n!, gainStat(row, meta).n!) }];
  });
  const mx = median(raw.map((p) => p.x));
  const my = median(raw.map((p) => p.y));
  const b = filters.brush;
  const points: ScatterPoint[] = raw.map((p) => ({
    ...p,
    quadrant: quadrantOf(p.x, p.y, mx!, my!),
    selected: !!b && p.x >= b.yieldMin - 1e-9 && p.x <= b.yieldMax + 1e-9 && p.y >= b.gainMin - 1e-9 && p.y <= b.gainMax + 1e-9,
  }));
  const quadrants: Record<Quadrant, number> = { both: 0, income: 0, growth: 0, weak: 0 };
  for (const p of points) quadrants[p.quadrant]++;

  // Everything matching the reader's search that is not on the chart, with the reason.
  const plotted = new Set(points.map((p) => p.row.id));
  const hidden: ScatterHidden = { notEnough: 0, prestige: 0, suspect: 0, noYield: 0, unstable: 0, spanning: 0 };
  for (const row of view.except('brush', ...QUALITY_IDS)) {
    if (plotted.has(row.id)) continue;
    if (isLowSample(row)) hidden.notEnough++;
    else if (row.prestige === true) hidden.prestige++;
    else if (row.suspect_yield === true) hidden.suspect++;
    else if (readYield(row, meta) === null) hidden.noYield++;
    else if (readGain(row, meta) === null) hidden.notEnough++;
    else if (!filters.includeUnstable && row.unstable_growth === true) hidden.unstable++;
    else hidden.spanning++;
  }
  const hiddenTotal = Object.values(hidden).reduce((a, c) => a + c, 0);
  const takeaway =
    points.length === 0
      ? 'No suburb here has both a rankable yield and a resale gain.'
      : `${formatInt(quadrants.both)} of ${plural(points.length, 'suburb')} sit at or above both medians: yield ${mx!.toFixed(1)}% before costs and resale gain ${my!.toFixed(1)}% a year.`;
  return { points, medianYield: mx, medianGain: my, quadrants, hidden, hiddenTotal, takeaway };
}

export function hiddenText(hidden: ScatterHidden): string {
  const words: [keyof ScatterHidden, string][] = [
    ['notEnough', 'not enough sales'],
    ['prestige', 'prestige'],
    ['suspect', 'suspect yield'],
    ['noYield', 'no yield figure'],
    ['unstable', 'unstable growth'],
    ['spanning', 'span several LGAs'],
  ];
  const parts = words.filter(([k]) => hidden[k] > 0).map(([k, w]) => `${formatInt(hidden[k])} ${w}`);
  return parts.length ? `Hidden: ${parts.join(', ')}.` : 'Nothing hidden.';
}

/** The brush that selects one quadrant (used by the buttons, for touch and keyboard). */
export function quadrantBrush(points: readonly ScatterPoint[], quadrant: Quadrant): Filters['brush'] {
  const inside = points.filter((p) => p.quadrant === quadrant);
  if (!inside.length) return null;
  const down = (v: number) => Math.floor(v * 100) / 100;
  const up = (v: number) => Math.ceil(v * 100) / 100;
  return {
    yieldMin: down(Math.min(...inside.map((p) => p.x))),
    yieldMax: up(Math.max(...inside.map((p) => p.x))),
    gainMin: down(Math.min(...inside.map((p) => p.y))),
    gainMax: up(Math.max(...inside.map((p) => p.y))),
  };
}

// ---------------------------------------------------------------- 3. Price to rent

export interface RatioItem {
  row: Suburb;
  value: number;
  n: number;
}

export interface Ratios {
  lowest: RatioItem[];
  highest: RatioItem[];
  rows: number;
  median: number | null;
  hidden: number;
  takeaway: string;
}

/** Only rank eligible rows, which leaves prestige and suspect yields out of both lists. */
export function priceToRent(view: FilteredView, meta: Meta): Ratios {
  const items = view.rows
    .flatMap((row) => {
      const value = readPtr(row, meta);
      return value === null ? [] : [{ row, value, n: yieldStat(row, meta).n! }];
    })
    .sort((a, b) => a.value - b.value || a.row.id.localeCompare(b.row.id));
  const lowest = items.slice(0, PTR_LIST);
  // Never show the same suburb in both lists.
  const highest = items.slice(Math.max(lowest.length, items.length - PTR_LIST)).reverse();
  const mid = median(items.map((i) => i.value));
  const first = items[0];
  const last = items[items.length - 1];
  return {
    lowest,
    highest,
    rows: items.length,
    median: mid,
    hidden: view.except(...QUALITY_IDS).length - items.length,
    takeaway:
      first && last
        ? `Price to rent runs from ${first.value.toFixed(1)} in ${rowName(first.row)} to ${last.value.toFixed(1)} in ${rowName(last.row)}, median ${mid!.toFixed(1)}. A lower figure means buying costs less relative to renting.`
        : 'No suburb here has a rankable price to rent figure.',
  };
}

// ---------------------------------------------------------------- 4. Council areas

export type AreaSort = 'price' | 'yield' | 'gain';

export interface Area {
  lga: string;
  rows: number;
  members: Suburb[];
  price: Spread;
  yield: Spread;
  gain: Spread;
  /** Median yield by dwelling type, for the heatmap. */
  bySegment: Record<Segment, Spread>;
}

const spansAreas = (row: Suburb) => row.lga_share !== null && row.lga_share < SPANS_LGA_BELOW;

function byArea(rows: readonly Suburb[]): Map<string, Suburb[]> {
  const groups = new Map<string, Suburb[]>();
  for (const row of rows) {
    if (spansAreas(row)) continue;
    const list = groups.get(row.lga);
    if (list) list.push(row);
    else groups.set(row.lga, [row]);
  }
  return groups;
}

/** A median is only shown when at least MIN_AREA_ROWS suburbs are behind it. */
function areaSpread(rows: readonly Suburb[], read: Reader, meta: Meta): Spread {
  const s = spread(values(rows, read, meta));
  return s.n >= MIN_AREA_ROWS ? s : { median: null, p25: null, p75: null, n: s.n };
}

export interface Areas {
  areas: Area[];
  rows: number;
  /** Suburbs left out because they straddle council areas. */
  spanning: number;
  takeaway: string;
}

export function areaComparison(view: FilteredView, sort: AreaSort, meta: Meta): Areas {
  const rows = view.rows.filter((r) => !isLowSample(r));
  const areas: Area[] = [...byArea(rows)].map(([lga, list]) => ({
    lga,
    rows: list.length,
    members: list,
    price: areaSpread(list, readPrice, meta),
    yield: areaSpread(list, readYield, meta),
    gain: areaSpread(list, readGain, meta),
    bySegment: {
      house_urban: areaSpread(list.filter((r) => r.segment === 'house_urban'), readYield, meta),
      unit: areaSpread(list.filter((r) => r.segment === 'unit'), readYield, meta),
      rural_house: areaSpread(list.filter((r) => r.segment === 'rural_house'), readYield, meta),
    },
  }));
  const shown = areas.filter((a) => a[sort].median !== null);
  // Cheapest first for price; highest first for yield and gain.
  const sign = sort === 'price' ? 1 : -1;
  shown.sort((a, b) => sign * (a[sort].median! - b[sort].median!) || a.lga.localeCompare(b.lga));
  const top = shown[0];
  const bottom = shown[shown.length - 1];
  const show = (v: number) => (sort === 'price' ? formatPrice(v) : formatPct(v));
  const what = { price: 'typical price', yield: 'gross yield', gain: 'resale gain' }[sort];
  return {
    areas: shown,
    rows: rows.length,
    spanning: rows.filter(spansAreas).length,
    takeaway:
      top && bottom && top !== bottom
        ? `By median ${what}, ${top.lga} is ${sort === 'price' ? 'cheapest' : 'highest'} at ${show(top[sort].median!)} (median of ${top[sort].n} suburbs) and ${bottom.lga} ${sort === 'price' ? 'dearest' : 'lowest'} at ${show(bottom[sort].median!)} (${bottom[sort].n} suburbs), across ${plural(shown.length, 'council area')}.`
        : top
          ? `Only ${top.lga} has enough suburbs to compare: median ${what} ${show(top[sort].median!)} (median of ${top[sort].n} suburbs).`
          : `No council area has ${MIN_AREA_ROWS} or more suburbs with this figure.`,
  };
}

// ---------------------------------------------------------------- 5. House or unit

export interface Pair {
  lga: string;
  members: Suburb[];
  houseYield: Spread;
  unitYield: Spread;
  houseGain: Spread;
  unitGain: Spread;
}

export interface HouseUnit {
  pairs: Pair[];
  /** Rows behind the chart. */
  rows: number;
  overall: { houseYield: Spread; unitYield: Spread; houseGain: Spread; unitGain: Spread };
  takeaway: string;
}

/** Uses houses and units whatever the dwelling filter says, since it compares the two. */
export function houseVersusUnit(view: FilteredView, filters: Filters, meta: Meta): HouseUnit {
  const rows = view.except('type').filter((r) => r.segment !== 'rural_house' && !isLowSample(r));
  const of = (list: readonly Suburb[], segment: Segment, read: Reader) =>
    areaSpread(list.filter((r) => r.segment === segment), read, meta);
  const measure = (list: readonly Suburb[]) => ({
    houseYield: of(list, 'house_urban', readYield),
    unitYield: of(list, 'unit', readYield),
    houseGain: of(list, 'house_urban', readGain),
    unitGain: of(list, 'unit', readGain),
  });
  const pairs: Pair[] = [...byArea(rows)]
    .map(([lga, list]) => ({ lga, members: list, ...measure(list) }))
    .filter((p) => p.houseYield.median !== null && p.unitYield.median !== null)
    .sort((a, b) => b.unitYield.median! - b.houseYield.median! - (a.unitYield.median! - a.houseYield.median!) || a.lga.localeCompare(b.lga));
  const overall = measure(rows);
  const { houseYield, unitYield } = overall;
  let takeaway = 'There are not enough houses and units here to compare.';
  if (houseYield.median !== null && unitYield.median !== null) {
    const gap = unitYield.median - houseYield.median;
    const direction = Math.abs(gap * 100) < 0.05 ? 'units and houses yield about the same' : gap > 0 ? `units yield ${points(gap)} more than houses` : `units yield ${points(gap)} less than houses`;
    const ahead = pairs.filter((p) => p.unitYield.median! > p.houseYield.median!).length;
    const unitCount = unitYield.n;
    takeaway = `Among ${plural(houseYield.n + unitCount, 'suburb result')}${scope(filters)}, ${direction} at the median${pairs.length ? `; units lead in ${formatInt(ahead)} of ${plural(pairs.length, 'council area')}` : ''}.`;
  }
  return { pairs, rows: rows.length, overall, takeaway };
}

// ---------------------------------------------------------------- 6. Reliability

export interface Share {
  key: string;
  label: string;
  count: number;
  members: Suburb[];
}

export interface Reliability {
  rows: number;
  bands: Share[];
  flags: Share[];
  hiddenByDefault: number;
  takeaway: string;
}

/** Looks at everything matching the search, including what the quality defaults hide. */
export function reliabilityView(view: FilteredView, meta: Meta): Reliability {
  const rows = view.except(...QUALITY_IDS);
  const min = meta.thresholds.min_n;
  const n = (r: Suburb) => priceN(r) ?? 0;
  const count = (test: (r: Suburb) => boolean) => rows.filter(test).length;
  const group = (key: string, label: string, test: (r: Suburb) => boolean): Share => {
    const members = rows.filter(test);
    return { key, label, count: members.length, members };
  };
  const bands: Share[] = [
    group('under', `Under ${min} sales`, (r) => r.low_sample_price || n(r) < min),
    group('low', `${min} to 29`, (r) => !r.low_sample_price && n(r) >= min && n(r) < 30),
    group('medium', '30 to 99', (r) => !r.low_sample_price && n(r) >= 30 && n(r) < 100),
    group('high', '100 or more', (r) => !r.low_sample_price && n(r) >= 100),
  ];
  const flags: Share[] = [
    group('low_sample', 'Low sample', isLowSample),
    group('unstable_growth', 'Unstable growth', (r) => r.unstable_growth === true),
    group('mix_shift', 'Mix shift', (r) => r.mix_shift === true),
    group('prestige', 'Prestige', (r) => r.prestige === true),
    group('suspect_yield', 'Suspect yield', (r) => r.suspect_yield === true),
  ];
  const strong = bands[3]!.count;
  const hiddenByDefault = count((r) => isLowSample(r) || r.prestige === true || r.suspect_yield === true);
  return {
    rows: rows.length,
    bands,
    flags,
    hiddenByDefault,
    takeaway: rows.length
      ? `${share(strong, rows.length)} of ${plural(rows.length, 'suburb')} have 100 or more sales behind the price; ${share(hiddenByDefault, rows.length)} are low sample, prestige or suspect and are hidden unless you include them.`
      : 'No suburb matches these filters.',
  };
}

// ---------------------------------------------------------------- 7. Top lists

export interface TopItem {
  row: Suburb;
  value: number;
  /** Bar length from 0 to 1. */
  size: number;
  text: string;
  n: number;
}

export interface TopList {
  key: 'yield' | 'gain' | 'headroom' | 'score';
  title: string;
  items: TopItem[];
  rows: number;
  takeaway: string;
}

/** After a score that misses a part, so it is never read as a complete one. */
const PARTIAL_MARK = ' partial';

export function topLists(view: FilteredView, filters: Filters, meta: Meta): TopList[] {
  const rows = view.rows.filter((r) => !isLowSample(r));
  const build = (
    key: TopList['key'],
    title: string,
    entries: { row: Suburb; value: number; n: number; partial?: boolean }[],
    show: (v: number) => string,
    say: (name: string, value: string, n: number) => string,
  ): TopList => {
    const top = entries.sort((a, b) => Number(a.partial ?? false) - Number(b.partial ?? false) || b.value - a.value || a.row.id.localeCompare(b.row.id)).slice(0, LIST);
    const max = Math.max(...top.map((e) => Math.abs(e.value)), 1e-9);
    const items = top.map((e) => ({ ...e, text: show(e.value) + (e.partial ? PARTIAL_MARK : ''), size: Math.max(0, e.value) / max }));
    const lead = items[0];
    return {
      key,
      title,
      items,
      rows: entries.length,
      takeaway: lead ? say(rowName(lead.row), lead.text, lead.n) : 'Nothing to list with these filters.',
    };
  };
  const from = (read: Reader, n: (r: Suburb) => number) =>
    rows.flatMap((row) => {
      const value = read(row, meta);
      return value === null ? [] : [{ row, value, n: n(row) }];
    });
  const budget = filters.budget;
  const headroom = rows.flatMap((row) => {
    const price = readPrice(row, meta);
    if (price === null) return [];
    // Without a budget the "headroom" list is simply the cheapest suburbs.
    return [{ row, value: budget === null ? -price : budget - price, n: priceN(row)! }];
  });
  const scored: ScoredRow[] = scoreRows(rows, activeWeights(filters), meta).ranked;
  // Complete rows come first, so the sentence is about them; it says when the top is a tie, and how many
  // rows with a missing part follow. Only when no row is complete does a partial one lead.
  const complete = scored.filter((s) => !s.partial);
  const partial = scored.length - complete.length;
  const field = complete.length ? complete : scored;
  const topScore = field.length ? Math.round(field[0]!.score) : null;
  const leaders = field.filter((s) => Math.round(s.score) === topScore).length;
  const scoreSay = (a: string, v: string, n: number) => {
    const partNote = !partial
      ? ''
      : complete.length
        ? ` ${formatInt(partial)} more ${partial === 1 ? 'suburb misses' : 'suburbs miss'} a part of the score (Partial data) and ${partial === 1 ? 'is' : 'are'} listed after the complete ones.`
        : ' Every suburb here misses a part of the score (Partial data), so the scores use only the parts with data.';
    const score = v.replace(PARTIAL_MARK, '');
    if (leaders > 1) return `${formatInt(leaders)} suburbs tie for the top combined score, ${score} out of 100, including ${a}.${partNote}`;
    return `${a} ranks first on the combined Finder score, ${score} out of 100 (price n=${n}).${partNote}`;
  };
  return [
    build('yield', 'Highest gross yield (before costs)', from(readYield, (r) => yieldStat(r, meta).n!), (v) => formatPct(v), (a, v, n) => `${a} has the highest gross yield before costs, ${v} (n=${n}).`),
    build('gain', 'Highest resale gain', from(readGain, (r) => gainStat(r, meta).n!), (v) => formatPct(v), (a, v, n) => `${a} has the highest typical resale gain, ${v} a year (n=${n}).`),
    build(
      'headroom',
      budget === null ? 'Lowest typical price' : 'Most room under budget',
      headroom,
      (v) => (budget === null ? formatPrice(-v) : formatPrice(v)),
      (a, v, n) => (budget === null ? `${a} has the lowest typical price, ${v} (n=${n}).` : `${a} leaves the most budget unspent, ${v} (n=${n}).`),
    ),
    build(
      'score',
      'Highest combined score',
      scored.map((s) => ({ row: s.row, value: s.score, n: priceN(s.row)!, partial: s.partial })),
      (v) => String(Math.round(v)),
      scoreSay,
    ),
  ];
}

// ---------------------------------------------------------------- Direct labels

/** Moves label heights apart so that none is closer than `gap` to the one above it. */
export function spreadLabels(wanted: readonly number[], gap: number, top: number, bottom: number): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  let floor = top;
  for (const item of order) {
    item.y = Math.max(item.y, floor);
    floor = item.y + gap;
  }
  // If the stack ran off the bottom, push it back up.
  let ceiling = bottom;
  for (const item of [...order].reverse()) {
    item.y = Math.min(item.y, ceiling);
    ceiling = item.y - gap;
  }
  const out = new Array<number>(wanted.length);
  for (const item of order) out[item.i] = item.y;
  return out;
}

/** Up to `limit` points worth naming: the strongest on yield and gain together. */
export function notablePoints(points: readonly ScatterPoint[], limit = 5): ScatterPoint[] {
  const xs = points.map((p) => p.x).sort((a, b) => a - b);
  const ys = points.map((p) => p.y).sort((a, b) => a - b);
  const spanX = (quantile(xs, 0.95)! - quantile(xs, 0.05)!) || 1;
  const spanY = (quantile(ys, 0.95)! - quantile(ys, 0.05)!) || 1;
  const pool = points.some((p) => p.selected) ? points.filter((p) => p.selected) : points;
  return [...pool].sort((a, b) => b.x / spanX + b.y / spanY - (a.x / spanX + a.y / spanY)).slice(0, limit);
}

/** Rows the data quality defaults keep out of a chart that ignores the filters named. */
export function hiddenByDefaults(view: FilteredView, ...ignore: Parameters<FilteredView['except']>): number {
  return view.except(...QUALITY_IDS, ...ignore).length - view.except(...ignore).filter((r) => !isLowSample(r)).length;
}
