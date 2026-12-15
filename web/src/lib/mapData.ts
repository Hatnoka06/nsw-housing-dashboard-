// Turns filtered rows into map dots. Pure.
import type { Meta, Suburb } from '../types/data';
import { formatDecimal, formatPct, formatPrice } from './format';
import { gainStat, priceN, priceStat, rankableYield } from './metrics';
import { quantile } from './stats';

export const MAP_MEASURES = ['price', 'yield', 'gain', 'yg', 'station'] as const;
export type MapMeasure = (typeof MAP_MEASURES)[number];

export const MEASURE_LABEL: Record<MapMeasure, string> = {
  price: 'Typical price',
  yield: 'Gross yield (before costs)',
  gain: 'Annual resale gain',
  yg: 'Yield × gain',
  station: 'Distance to station',
};

/** One accent hue, light to dark. Grey means no figure. */
// The harbour sequential ramp (Addendum 3), paper to field, as in index.css --seq-1..5.
export const RAMP = ['#d3e3e2', '#93bcbd', '#4f8f94', '#1f5e66', '#0e2f33'] as const;
export const NO_VALUE = '#b9bdb8';

export function measureValue(row: Suburb, measure: MapMeasure, meta: Meta): number | null {
  if (measure === 'price') return priceStat(row, meta).value;
  // The bivariate mode reads yield for its table column; gain is the size.
  if (measure === 'yield' || measure === 'yg') return rankableYield(row, meta);
  if (measure === 'gain') return gainStat(row, meta).value;
  return row.km_station;
}

export function measureText(v: number, measure: MapMeasure): string {
  if (measure === 'price') return formatPrice(v);
  if (measure === 'station') return `${formatDecimal(v)} km`;
  return formatPct(v);
}

export interface Dot {
  id: string;
  lon: number;
  lat: number;
  colour: string;
  radius: number;
  /** Large rural locality: the point is only a rough guide. */
  rural: boolean;
  /** Outside the chart selection. */
  dim: boolean;
}

export interface Legend {
  colour: string;
  label: string;
}

/** Bivariate yield × gain (Addendum 3): harbour lightness for yield tercile, dot size for gain tercile. */
// Validated as an ordinal ramp against the basemap (dataviz validate_palette --ordinal, light end 2.42:1).
export const BIVARIATE_STEPS = ['#7aa6a8', '#3d7a80', '#0e2f33'] as const;
export const BIVARIATE_SIZES = [4.5, 7.5, 11] as const;

export interface Bivariate {
  /** Upper edges of the lower two terciles. */
  yieldCuts: [number, number];
  gainCuts: [number, number];
  /** Counts per cell [yield tercile][gain tercile]. */
  cells: number[][];
}

export interface MapData {
  dots: Dot[];
  legend: Legend[];
  /** Set in the yield × gain mode. */
  bivariate: Bivariate | null;
  /** Rows in view that have no position. */
  unplaced: number;
  withoutValue: number;
}

/** Radius grows with the square root of the sales behind the price. */
export const radiusFor = (n: number): number => Math.min(12, Math.max(4, 3 + Math.sqrt(Math.max(0, n)) / 3));

export function mapData(rows: readonly Suburb[], measure: MapMeasure, meta: Meta, selected?: ReadonlySet<string>): MapData {
  if (measure === 'yg') return bivariateData(rows, meta, selected);
  const values = rows.map((r) => measureValue(r, measure, meta));
  const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  const cuts = [0.2, 0.4, 0.6, 0.8].map((q) => quantile(sorted, q));
  const band = (v: number) => cuts.findIndex((c) => c !== null && v <= c);
  const dots: Dot[] = [];
  let unplaced = 0;
  let withoutValue = 0;
  rows.forEach((row, i) => {
    if (row.lat === null || row.lon === null) {
      unplaced++;
      return;
    }
    const v = values[i]!;
    if (v === null) withoutValue++;
    const at = v === null ? 0 : band(v);
    const rural = row.centroid_rural === true;
    dots.push({
      id: row.id,
      lon: row.lon,
      lat: row.lat,
      colour: v === null ? NO_VALUE : RAMP[at < 0 ? RAMP.length - 1 : at]!,
      radius: radiusFor(priceN(row) ?? 0) * (rural ? 0.7 : 1),
      rural,
      dim: !!selected && !selected.has(row.id),
    });
  });
  // Selected and larger dots are drawn last, so they sit on top.
  dots.sort((a, b) => Number(b.dim) - Number(a.dim) || a.radius - b.radius);

  const legend: Legend[] = [];
  if (sorted.length) {
    const edges = [sorted[0]!, ...(cuts as number[]), sorted[sorted.length - 1]!];
    RAMP.forEach((colour, i) => {
      legend.push({ colour, label: `${measureText(edges[i]!, measure)} to ${measureText(edges[i + 1]!, measure)}` });
    });
  }
  legend.push({ colour: NO_VALUE, label: measure === 'station' ? 'No listed station within 50 km' : 'No figure' });
  return { dots, legend, bivariate: null, unplaced, withoutValue };
}

const tercile = (v: number, cuts: [number, number]) => (v <= cuts[0] ? 0 : v <= cuts[1] ? 1 : 2);

function bivariateData(rows: readonly Suburb[], meta: Meta, selected?: ReadonlySet<string>): MapData {
  const pairs = rows.map((r) => {
    const y = rankableYield(r, meta);
    const g = gainStat(r, meta).value;
    return y === null || g === null ? null : ([y, g] as const);
  });
  const ys = pairs.flatMap((p) => (p ? [p[0]] : [])).sort((a, b) => a - b);
  const gs = pairs.flatMap((p) => (p ? [p[1]] : [])).sort((a, b) => a - b);
  const yieldCuts: [number, number] = [quantile(ys, 1 / 3) ?? 0, quantile(ys, 2 / 3) ?? 0];
  const gainCuts: [number, number] = [quantile(gs, 1 / 3) ?? 0, quantile(gs, 2 / 3) ?? 0];
  const cells = [0, 1, 2].map(() => [0, 0, 0]);
  const dots: Dot[] = [];
  let unplaced = 0;
  let withoutValue = 0;
  rows.forEach((row, i) => {
    if (row.lat === null || row.lon === null) {
      unplaced++;
      return;
    }
    const p = pairs[i];
    const rural = row.centroid_rural === true;
    if (!p) withoutValue++;
    const yt = p ? tercile(p[0], yieldCuts) : 0;
    const gt = p ? tercile(p[1], gainCuts) : 0;
    if (p) cells[yt]![gt]!++;
    dots.push({
      id: row.id,
      lon: row.lon,
      lat: row.lat,
      colour: p ? BIVARIATE_STEPS[yt]! : NO_VALUE,
      radius: p ? BIVARIATE_SIZES[gt]! : 3,
      rural,
      dim: !!selected && !selected.has(row.id),
    });
  });
  dots.sort((a, b) => Number(b.dim) - Number(a.dim) || a.radius - b.radius);
  return {
    dots,
    legend: [{ colour: NO_VALUE, label: 'No ranked yield or too few resales' }],
    bivariate: { yieldCuts, gainCuts, cells },
    unplaced,
    withoutValue,
  };
}
