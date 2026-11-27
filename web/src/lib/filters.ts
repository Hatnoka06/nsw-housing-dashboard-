// The filter set shared by the Finder, Insights, Compare and Map pages (BUILD_SPEC 5.7).
// Pure: state, URL encoding, matching, chips, hidden counts and the "most restrictive" filter.
import type { Meta, Point, Segment, Suburb } from '../types/data';
import { formatInt, formatPrice } from './format';
import { haversineKm } from './geo';
import { priceN, rankablePriceToRent, rankableYield, gainStat, priceStat } from './metrics';
import { COMPONENTS, type Goal, type Weights } from './score';
import { SPANS_LGA_BELOW } from './constants';

export type DwellingType = 'house' | 'unit' | 'both' | 'none';

/** A rectangle chosen on the yield against gain chart, in percent. */
export interface Brush {
  yieldMin: number;
  yieldMax: number;
  gainMin: number;
  gainMax: number;
}

export interface Filters {
  /** Maximum typical price; null means any. */
  budget: number | null;
  type: DwellingType;
  rural: boolean;
  goal: Goal;
  custom: Weights;
  lgas: string[];
  search: string;
  priceMin: number | null;
  priceMax: number | null;
  /** Yield and gain limits are in percent. */
  yieldMin: number | null;
  yieldMax: number | null;
  gainMin: number | null;
  gainMax: number | null;
  ptrMin: number | null;
  ptrMax: number | null;
  /** Typical block in square metres. */
  landMin: number | null;
  landMax: number | null;
  minN: number | null;
  includeLow: boolean;
  includePrestige: boolean;
  includeSuspect: boolean;
  includeUnstable: boolean;
  includeSpanning: boolean;
  maxKmStation: number | null;
  maxKmHospital: number | null;
  minSchools: number | null;
  nearStation: string | null;
  nearKm: number;
  brush: Brush | null;
}

export const BUDGET_MIN = 300_000;
export const BUDGET_MAX = 5_000_000;
export const SLIDER_STEPS = 1000;
export const STATION_KM = { min: 0.5, max: 10, step: 0.5 } as const;

export const DEFAULT_FILTERS: Filters = {
  budget: 1_500_000,
  type: 'both',
  rural: false,
  goal: 'live',
  custom: { affordability: 34, yield: 33, growth: 33 },
  lgas: [],
  search: '',
  priceMin: null,
  priceMax: null,
  yieldMin: null,
  yieldMax: null,
  gainMin: null,
  gainMax: null,
  ptrMin: null,
  ptrMax: null,
  landMin: null,
  landMax: null,
  minN: null,
  // Safe defaults: only rank eligible figures. Unstable median growth and suburbs that
  // span councils stay in, because no ranked figure depends on either.
  includeLow: false,
  includePrestige: false,
  includeSuspect: false,
  includeUnstable: true,
  includeSpanning: true,
  maxKmStation: null,
  maxKmHospital: null,
  minSchools: null,
  nearStation: null,
  nearKm: 2,
  brush: null,
};

export const clampBudget = (v: number): number => Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, Math.round(v)));

/** Slider position (0 to SLIDER_STEPS) to a rounded price on a log scale. */
export function sliderToPrice(position: number, min = BUDGET_MIN, max = BUDGET_MAX): number {
  const t = Math.min(1, Math.max(0, position / SLIDER_STEPS));
  if (t === 0) return min;
  if (t === 1) return max;
  const exact = min * (max / min) ** t;
  const step = exact < 1_000_000 ? 10_000 : exact < 2_000_000 ? 25_000 : 50_000;
  return Math.min(max, Math.max(min, Math.round(exact / step) * step));
}

export function priceToSlider(price: number, min = BUDGET_MIN, max = BUDGET_MAX): number {
  const clamped = Math.min(max, Math.max(min, price));
  return Math.round((Math.log(clamped / min) / Math.log(max / min)) * SLIDER_STEPS);
}

export function segmentsFor(type: DwellingType, rural: boolean): Segment[] {
  const base: Segment[] =
    type === 'house' ? ['house_urban'] : type === 'unit' ? ['unit'] : type === 'both' ? ['house_urban', 'unit'] : [];
  return rural ? [...base, 'rural_house'] : base;
}

export function typeFromSegments(segments: ReadonlySet<Segment>): Pick<Filters, 'type' | 'rural'> {
  const house = segments.has('house_urban');
  const unit = segments.has('unit');
  return {
    type: house && unit ? 'both' : house ? 'house' : unit ? 'unit' : 'none',
    rural: segments.has('rural_house'),
  };
}

// ---------------------------------------------------------------- URL state

const NUMBERS: [keyof Filters, string, 'positive' | 'any'][] = [
  ['priceMin', 'pmin', 'positive'],
  ['priceMax', 'pmax', 'positive'],
  ['yieldMin', 'miny', 'positive'],
  ['yieldMax', 'maxy', 'positive'],
  ['gainMin', 'ming', 'any'],
  ['gainMax', 'maxg', 'any'],
  ['ptrMin', 'minr', 'positive'],
  ['ptrMax', 'maxr', 'positive'],
  ['landMin', 'minland', 'positive'],
  ['landMax', 'maxland', 'positive'],
  ['minN', 'minn', 'positive'],
  ['maxKmStation', 'kms', 'positive'],
  ['maxKmHospital', 'kmh', 'positive'],
  ['minSchools', 'schools', 'positive'],
];

/** Toggles: the URL only records a value that differs from the default. */
const TOGGLES: [keyof Filters, string][] = [
  ['includeLow', 'low'],
  ['includePrestige', 'prestige'],
  ['includeSuspect', 'suspect'],
  ['includeUnstable', 'unstable'],
  ['includeSpanning', 'spanning'],
];

/** Every query parameter that belongs to the filters, so pages can carry them across. */
export const FILTER_KEYS = [
  'budget',
  'type',
  'rural',
  'goal',
  'w',
  'lga',
  'q',
  'near',
  'nearkm',
  'sel',
  ...NUMBERS.map((x) => x[1]),
  ...TOGGLES.map((x) => x[1]),
];

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function numberParam(value: string | null, kind: 'positive' | 'any'): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return kind === 'positive' && n <= 0 ? null : n;
}

function parseWeights(value: string | null): Weights {
  const nums = (value ?? '').split('-').map(Number);
  const valid =
    nums.length === 3 && nums.every((n) => Number.isInteger(n) && n >= 0) && nums.reduce((a, b) => a + b, 0) === 100;
  if (!valid) return { ...DEFAULT_FILTERS.custom };
  return { affordability: nums[0]!, yield: nums[1]!, growth: nums[2]! };
}

function parseBrush(value: string | null): Brush | null {
  const parts = (value ?? '').split('_').map(Number);
  if (parts.length !== 4 || !parts.every(Number.isFinite)) return null;
  const [a, b, c, d] = parts as [number, number, number, number];
  return { yieldMin: Math.min(a, b), yieldMax: Math.max(a, b), gainMin: Math.min(c, d), gainMax: Math.max(c, d) };
}

export function parseFilters(params: URLSearchParams): Filters {
  const rawBudget = params.get('budget');
  const budget = numberParam(rawBudget, 'positive');
  const out: Filters = {
    ...DEFAULT_FILTERS,
    budget: rawBudget === 'any' ? null : budget === null ? DEFAULT_FILTERS.budget : clampBudget(budget),
    type: oneOf<DwellingType>(params.get('type'), ['house', 'unit', 'both', 'none'], DEFAULT_FILTERS.type),
    rural: params.get('rural') === '1',
    goal: oneOf<Goal>(params.get('goal'), ['live', 'invest', 'custom'], DEFAULT_FILTERS.goal),
    custom: parseWeights(params.get('w')),
    lgas: [...new Set(params.getAll('lga').filter(Boolean))],
    search: (params.get('q') ?? '').slice(0, 60),
    nearStation: params.get('near') || null,
    nearKm: Math.min(STATION_KM.max, Math.max(STATION_KM.min, numberParam(params.get('nearkm'), 'positive') ?? DEFAULT_FILTERS.nearKm)),
    brush: parseBrush(params.get('sel')),
  };
  // A rural toggle left over from another dwelling type must not select nothing.
  if (out.type === 'none' && !out.rural) out.type = DEFAULT_FILTERS.type;
  const record = out as unknown as Record<string, unknown>;
  for (const [key, param, kind] of NUMBERS) record[key] = numberParam(params.get(param), kind);
  for (const [key, param] of TOGGLES) {
    const raw = params.get(param);
    record[key] = raw === '1' ? true : raw === '0' ? false : DEFAULT_FILTERS[key];
  }
  return out;
}

/** Returns `base` with every filter parameter replaced by those of `filters`. */
export function writeFilters(filters: Filters, base: URLSearchParams = new URLSearchParams()): URLSearchParams {
  const p = new URLSearchParams(base);
  for (const key of FILTER_KEYS) p.delete(key);
  // The three main inputs are always written, so a shared link does not depend on defaults.
  p.set('budget', filters.budget === null ? 'any' : String(filters.budget));
  p.set('type', filters.type);
  p.set('goal', filters.goal);
  if (filters.goal === 'custom') p.set('w', COMPONENTS.map((c) => filters.custom[c]).join('-'));
  if (filters.rural) p.set('rural', '1');
  for (const lga of filters.lgas) p.append('lga', lga);
  if (filters.search) p.set('q', filters.search);
  for (const [key, param] of NUMBERS) {
    const v = filters[key];
    if (v !== null) p.set(param, String(v));
  }
  for (const [key, param] of TOGGLES) {
    if (filters[key] !== DEFAULT_FILTERS[key]) p.set(param, filters[key] ? '1' : '0');
  }
  if (filters.nearStation) {
    p.set('near', filters.nearStation);
    p.set('nearkm', String(filters.nearKm));
  }
  if (filters.brush) {
    const b = filters.brush;
    p.set('sel', [b.yieldMin, b.yieldMax, b.gainMin, b.gainMax].join('_'));
  }
  return p;
}

// ---------------------------------------------------------------- Matching

export const FILTER_IDS = [
  'budget',
  'type',
  'lga',
  'search',
  'price',
  'yield',
  'gain',
  'ptr',
  'land',
  'minn',
  'station',
  'hospital',
  'schools',
  'near',
  'brush',
  'low',
  'prestige',
  'suspect',
  'unstable',
  'spanning',
] as const;
export type FilterId = (typeof FILTER_IDS)[number];

/** Data quality exclusions, in the order a hidden row is attributed to them. */
export const QUALITY_IDS = ['low', 'prestige', 'suspect', 'unstable', 'spanning'] as const;
export type QualityId = (typeof QUALITY_IDS)[number];

export const QUALITY_LABEL: Record<QualityId, string> = {
  low: 'not enough sales',
  prestige: 'prestige',
  suspect: 'suspect yield',
  unstable: 'unstable growth',
  spanning: 'spanning several LGAs',
};

export const isLowSample = (row: Suburb): boolean => row.low_sample_price || row.low_sample_yield === true;

interface Predicate {
  id: FilterId;
  /** Plain words, used on chips and in the zero result message. */
  label: string;
  test: (row: Suburb) => boolean;
  /** Filters with this predicate removed. */
  clear: Partial<Filters>;
}

const between = (v: number | null, min: number | null, max: number | null): boolean =>
  v !== null && (min === null || v >= min - 1e-9) && (max === null || v <= max + 1e-9);

function rangeText(min: number | null, max: number | null, show: (v: number) => string): string {
  if (min !== null && max !== null) return `${show(min)} to ${show(max)}`;
  return min !== null ? `at least ${show(min)}` : `at most ${show(max!)}`;
}

const pct = (v: number) => `${v}%`;
const km = (v: number) => `${v} km`;

export function activePredicates(f: Filters, meta: Meta, stations?: readonly Point[]): Predicate[] {
  const list: Predicate[] = [];
  const add = (id: FilterId, label: string, test: Predicate['test'], clear: Partial<Filters>) =>
    list.push({ id, label, test, clear });

  if (f.budget !== null) {
    const budget = f.budget;
    add('budget', `Budget up to ${formatPrice(budget)}`, (r) => r.price <= budget, { budget: null });
  }
  const segments = new Set(segmentsFor(f.type, f.rural));
  if (!(f.type === 'both' && f.rural)) {
    const names = { house_urban: 'houses', unit: 'units', rural_house: 'rural homes' };
    add('type', `Dwellings: ${[...segments].map((s) => names[s]).join(', ')}`, (r) => segments.has(r.segment), {
      type: 'both',
      rural: true,
    });
  }
  if (f.lgas.length) {
    const set = new Set(f.lgas);
    add('lga', `LGA: ${f.lgas.length > 2 ? `${f.lgas.length} selected` : f.lgas.join(', ')}`, (r) => set.has(r.lga), { lgas: [] });
  }
  if (f.search.trim()) {
    const q = f.search.trim().toLowerCase();
    add('search', `Name contains “${f.search.trim()}”`, (r) => r.suburb.toLowerCase().includes(q) || r.postcode.startsWith(q), {
      search: '',
    });
  }
  const price = (r: Suburb) => priceStat(r, meta).value;
  if (f.priceMin !== null || f.priceMax !== null) {
    add(
      'price',
      `Price ${rangeText(f.priceMin, f.priceMax, formatPrice)}`,
      (r) => between(price(r), f.priceMin, f.priceMax),
      { priceMin: null, priceMax: null },
    );
  }
  if (f.yieldMin !== null || f.yieldMax !== null) {
    add(
      'yield',
      `Gross yield ${rangeText(f.yieldMin, f.yieldMax, pct)}`,
      (r) => {
        const y = rankableYield(r, meta);
        return between(y === null ? null : y * 100, f.yieldMin, f.yieldMax);
      },
      { yieldMin: null, yieldMax: null },
    );
  }
  if (f.gainMin !== null || f.gainMax !== null) {
    add(
      'gain',
      `Resale gain ${rangeText(f.gainMin, f.gainMax, pct)}`,
      (r) => {
        const g = gainStat(r, meta).value;
        return between(g === null ? null : g * 100, f.gainMin, f.gainMax);
      },
      { gainMin: null, gainMax: null },
    );
  }
  if (f.ptrMin !== null || f.ptrMax !== null) {
    add(
      'ptr',
      `Price to rent ${rangeText(f.ptrMin, f.ptrMax, String)}`,
      (r) => between(rankablePriceToRent(r, meta), f.ptrMin, f.ptrMax),
      { ptrMin: null, ptrMax: null },
    );
  }
  if (f.landMin !== null || f.landMax !== null) {
    add(
      'land',
      `Typical block ${rangeText(f.landMin, f.landMax, (v) => `${formatInt(v)} m²`)}`,
      (r) => between(r.land_median, f.landMin, f.landMax),
      { landMin: null, landMax: null },
    );
  }
  if (f.minN !== null && f.minN > meta.thresholds.min_n) {
    const min = f.minN;
    add('minn', `At least ${formatInt(min)} sales`, (r) => (priceN(r) ?? 0) >= min, { minN: null });
  }
  if (f.maxKmStation !== null) {
    const max = f.maxKmStation;
    add('station', `Within ${km(max)} of a station`, (r) => between(r.km_station, null, max), { maxKmStation: null });
  }
  if (f.maxKmHospital !== null) {
    const max = f.maxKmHospital;
    add('hospital', `Within ${km(max)} of a public hospital site`, (r) => between(r.km_hospital, null, max), {
      maxKmHospital: null,
    });
  }
  if (f.minSchools !== null) {
    const min = f.minSchools;
    add('schools', `At least ${min} government schools within 2 km`, (r) => between(r.n_school_2km, min, null), {
      minSchools: null,
    });
  }
  // Until the station list has loaded this filter cannot be applied.
  if (f.nearStation && stations) {
    const station = stations.find((s) => s.name === f.nearStation);
    const radius = f.nearKm;
    add(
      'near',
      `Within ${km(radius)} of ${f.nearStation} station`,
      (r) => !!station && r.lat !== null && r.lon !== null && haversineKm(r.lat, r.lon, station.lat, station.lon) <= radius,
      { nearStation: null },
    );
  }
  if (f.brush) {
    const b = f.brush;
    add(
      'brush',
      `Chart selection: yield ${b.yieldMin}% to ${b.yieldMax}%, gain ${b.gainMin}% to ${b.gainMax}%`,
      (r) => {
        const y = rankableYield(r, meta);
        const g = gainStat(r, meta).value;
        return y !== null && g !== null && between(y * 100, b.yieldMin, b.yieldMax) && between(g * 100, b.gainMin, b.gainMax);
      },
      { brush: null },
    );
  }
  if (!f.includeLow) add('low', 'Hiding low sample suburbs', (r) => !isLowSample(r), { includeLow: true });
  if (!f.includePrestige) add('prestige', 'Hiding prestige suburbs', (r) => r.prestige !== true, { includePrestige: true });
  if (!f.includeSuspect) add('suspect', 'Hiding suspect yields', (r) => r.suspect_yield !== true, { includeSuspect: true });
  if (!f.includeUnstable) {
    add('unstable', 'Hiding unstable growth', (r) => r.unstable_growth !== true, { includeUnstable: true });
  }
  if (!f.includeSpanning) {
    add('spanning', 'Hiding suburbs that span several LGAs', (r) => !(r.lga_share !== null && r.lga_share < SPANS_LGA_BELOW), {
      includeSpanning: true,
    });
  }
  return list;
}

export interface FilteredView {
  /** Rows passing every filter. */
  rows: Suburb[];
  total: number;
  /** Rows passing every filter apart from the ones named. */
  except: (...ids: FilterId[]) => Suburb[];
  predicates: Predicate[];
  /** Rows that match the search but are hidden by a data quality default, by first reason. */
  hidden: Record<QualityId, number>;
  hiddenTotal: number;
}

export function applyFilters(all: readonly Suburb[], filters: Filters, meta: Meta, stations?: readonly Point[]): FilteredView {
  const predicates = activePredicates(filters, meta, stations);
  const bit = new Map(predicates.map((p, i) => [p.id, 1 << i]));
  // One pass records which filters each row fails; every other question reuses it.
  const failed = all.map((row) => predicates.reduce((mask, p, i) => (p.test(row) ? mask : mask | (1 << i)), 0));
  const except = (...ids: FilterId[]): Suburb[] => {
    const ignore = ids.reduce((mask, id) => mask | (bit.get(id) ?? 0), 0);
    return all.filter((_, i) => (failed[i]! & ~ignore) === 0);
  };
  const qualityMask = QUALITY_IDS.reduce((mask, id) => mask | (bit.get(id) ?? 0), 0);
  const hidden: Record<QualityId, number> = { low: 0, prestige: 0, suspect: 0, unstable: 0, spanning: 0 };
  let hiddenTotal = 0;
  for (const mask of failed) {
    if (mask === 0 || (mask & ~qualityMask) !== 0) continue;
    const reason = QUALITY_IDS.find((id) => mask & (bit.get(id) ?? 0))!;
    hidden[reason]++;
    hiddenTotal++;
  }
  return { rows: except(), total: all.length, except, predicates, hidden, hiddenTotal };
}

/** Chips are the active filters a reader chose: not the untouched safe defaults. */
export function chipsFor(filters: Filters, meta: Meta, stations?: readonly Point[]) {
  const chips = activePredicates(filters, meta, stations)
    .filter((p) => !(QUALITY_IDS as readonly string[]).includes(p.id))
    // "Both houses and units" is the default and needs no chip.
    .filter((p) => !(p.id === 'type' && filters.type === DEFAULT_FILTERS.type && filters.rural === DEFAULT_FILTERS.rural))
    .map((p) => ({ id: p.id as string, label: p.label, clear: p.id === 'type' ? { type: 'both', rural: false } : p.clear }));
  for (const [key] of TOGGLES) {
    if (filters[key] === DEFAULT_FILTERS[key]) continue;
    const words: Record<string, string> = {
      includeLow: 'Showing low sample suburbs',
      includePrestige: 'Showing prestige suburbs',
      includeSuspect: 'Showing suspect yields',
      includeUnstable: 'Hiding unstable growth',
      includeSpanning: 'Hiding suburbs that span several LGAs',
    };
    chips.push({ id: key, label: words[key]!, clear: { [key]: DEFAULT_FILTERS[key] } as Partial<Filters> });
  }
  return chips as { id: string; label: string; clear: Partial<Filters> }[];
}

export interface Restriction {
  label: string;
  /** Rows that would show without this filter. */
  gain: number;
  clear: Partial<Filters>;
}

/** For an empty result: the filter whose removal brings back the most rows. */
export function mostRestrictive(view: FilteredView): Restriction | null {
  let best: Restriction | null = null;
  for (const p of view.predicates) {
    const gain = view.except(p.id).length;
    if (gain > 0 && (best === null || gain > best.gain)) best = { label: p.label, gain, clear: p.clear };
  }
  return best;
}

/** One line summary used under page titles. */
export function describeFilters(filters: Filters, meta: Meta): string {
  const parts = activePredicates(filters, meta)
    .filter((p) => !(QUALITY_IDS as readonly string[]).includes(p.id) && p.id !== 'type')
    .map((p) => p.label);
  const names = { house_urban: 'Houses', unit: 'units', rural_house: 'rural homes' };
  const segments = segmentsFor(filters.type, filters.rural).map((s) => names[s]);
  const dwellings = segments.join(' and ');
  return [dwellings.charAt(0).toUpperCase() + dwellings.slice(1), ...parts].join(' · ');
}
