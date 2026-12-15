// The Atlas's layouts (Addendum 1 §1): where each suburb's dot sits in geography, on the price
// ladder, on yield × gain, and by the sales behind it. Pure. Positions are in a unit box (x right,
// y down); a row whose figure is not shown (missing or below the minimum n) is sent to the
// "Not enough data" tray, never to 0.
import type { Meta, Segment, Suburb } from '../types/data';
import { formatInt, formatPct, formatPrice, titleCase } from './format';
import { gainStat, priceN, priceStat, rankableYield, reliability } from './metrics';

export const LAYOUTS = ['geo', 'ladder', 'yg', 'reliability'] as const;
export type Layout = (typeof LAYOUTS)[number];

export const LAYOUT_LABEL: Record<Layout, string> = {
  geo: 'Geography',
  ladder: 'Price ladder',
  yg: 'Yield × gain',
  reliability: 'Evidence',
};

export interface Tick {
  /** 0..1 along the axis. */
  at: number;
  label: string;
}

export interface AtlasLayout {
  layout: Layout;
  /** Unit-box positions; NaN for a row in the tray. */
  x: Float32Array;
  y: Float32Array;
  tray: Uint8Array;
  trayCount: number;
  /** Height over width of the plot, when it should keep a shape (geography). */
  aspect: number | null;
  xTicks: Tick[];
  yTicks: Tick[];
  /** Horizontal bands with a label, for lane layouts. */
  lanes: { from: number; to: number; label: string }[];
  xLabel: string;
  yLabel: string;
  /** The figure the readout shows for a row in this layout. */
  readout: (row: Suburb) => string;
}

// NSW mainland, equirectangular with the cosine at 33°S (the same frame as the Finder's atlas).
const LON: [number, number] = [140.8, 153.8];
const LAT: [number, number] = [-37.6, -28.0];
const KX = Math.cos((33 * Math.PI) / 180);
export const GEO_ASPECT = (LAT[1] - LAT[0]) / ((LON[1] - LON[0]) * KX);

/** A stable 0..1 jitter per id, so a dot keeps its place in a lane between visits. */
export function jitter(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const PRICE: [number, number] = [Math.log(150_000), Math.log(6_000_000)];
const logPrice = (v: number) => clamp01((Math.log(v) - PRICE[0]) / (PRICE[1] - PRICE[0]));

const LANE: Record<Segment, [number, number]> = { house_urban: [0.05, 0.33], unit: [0.37, 0.65], rural_house: [0.69, 0.97] };
const LANE_LABEL: Record<Segment, string> = { house_urban: 'Houses', unit: 'Units', rural_house: 'Rural homes' };

const YIELD: [number, number] = [0.01, 0.08];
const GAIN: [number, number] = [-0.04, 0.14];

const N: [number, number] = [Math.log10(5), Math.log10(3000)];
const REL_LANES = ['High', 'Medium', 'Low', 'Too few'] as const;

const name = (r: Suburb) => `${titleCase(r.suburb)} ${r.segment === 'unit' ? 'units' : r.segment === 'rural_house' ? 'rural homes' : 'houses'}`;

export function atlasLayout(rows: readonly Suburb[], meta: Meta, layout: Layout): AtlasLayout {
  const n = rows.length;
  const x = new Float32Array(n).fill(NaN);
  const y = new Float32Array(n).fill(NaN);
  const tray = new Uint8Array(n);
  const put = (i: number, px: number | null, py: number | null) => {
    if (px === null || py === null || !Number.isFinite(px) || !Number.isFinite(py)) tray[i] = 1;
    else {
      x[i] = px;
      y[i] = py;
    }
  };
  const minN = meta.thresholds.min_n;
  const priceText = (r: Suburb) => {
    const p = priceStat(r, meta);
    return p.value === null ? `${p.reason} (n=${formatInt(p.n)})` : `${formatPrice(p.value)} typical price, n=${formatInt(p.n)}`;
  };

  if (layout === 'geo') {
    const spanX = (LON[1] - LON[0]) * KX;
    const spanY = LAT[1] - LAT[0];
    rows.forEach((r, i) => put(i, r.lat === null || r.lon === null ? null : ((r.lon - LON[0]) * KX) / spanX, r.lat === null ? null : (LAT[1] - r.lat) / spanY));
    return finish({ layout, aspect: GEO_ASPECT, xTicks: [], yTicks: [], lanes: [], xLabel: '', yLabel: '', readout: (r) => `${name(r)} · ${priceText(r)}` });
  }

  if (layout === 'ladder') {
    rows.forEach((r, i) => {
      const p = priceStat(r, meta).value;
      const [a, b] = LANE[r.segment];
      put(i, p === null ? null : logPrice(p), a + (b - a) * jitter(r.id));
    });
    const ticks = [200_000, 500_000, 1_000_000, 2_000_000, 5_000_000].map((v) => ({ at: logPrice(v), label: formatPrice(v) }));
    return finish({
      layout,
      aspect: null,
      xTicks: ticks,
      yTicks: [],
      lanes: (Object.keys(LANE) as Segment[]).map((s) => ({ from: LANE[s][0], to: LANE[s][1], label: LANE_LABEL[s] })),
      xLabel: 'Typical price (log scale)',
      yLabel: '',
      readout: (r) => `${name(r)} · ${priceText(r)}`,
    });
  }

  if (layout === 'yg') {
    const yx = (v: number) => clamp01((v - YIELD[0]) / (YIELD[1] - YIELD[0]));
    const gy = (v: number) => clamp01(1 - (v - GAIN[0]) / (GAIN[1] - GAIN[0]));
    rows.forEach((r, i) => {
      const yv = rankableYield(r, meta);
      const g = gainStat(r, meta).value;
      put(i, yv === null ? null : yx(yv), g === null ? null : gy(g));
    });
    return finish({
      layout,
      aspect: null,
      xTicks: [0.02, 0.04, 0.06, 0.08].map((v) => ({ at: yx(v), label: formatPct(v, 0) })),
      yTicks: [0, 0.05, 0.1].map((v) => ({ at: gy(v), label: formatPct(v, 0) })),
      lanes: [],
      xLabel: 'Gross yield, before costs',
      yLabel: 'Annual gain on resales',
      readout: (r) => {
        const yv = rankableYield(r, meta);
        const g = gainStat(r, meta);
        return `${name(r)} · yield ${yv === null ? 'not ranked' : formatPct(yv, 1)} · gain ${g.value === null ? (g.reason ?? 'none').toLowerCase() : formatPct(g.value, 1)}, n=${formatInt(g.n)}`;
      },
    });
  }

  // Evidence: sales behind the typical price, in lanes by how reliable that makes it.
  rows.forEach((r, i) => {
    const nPrice = priceN(r);
    const level = reliability(nPrice, minN, r.mix_shift === true) ?? 'Too few';
    const lane = REL_LANES.indexOf(level);
    put(i, nPrice === null || nPrice <= 0 ? null : clamp01((Math.log10(nPrice) - N[0]) / (N[1] - N[0])), (lane + 0.1 + 0.8 * jitter(r.id)) / REL_LANES.length);
  });
  return finish({
    layout,
    aspect: null,
    xTicks: [10, 20, 100, 1000].map((v) => ({ at: (Math.log10(v) - N[0]) / (N[1] - N[0]), label: formatInt(v) })),
    yTicks: [],
    lanes: REL_LANES.map((l, i) => ({ from: i / REL_LANES.length, to: (i + 1) / REL_LANES.length, label: l === 'Too few' ? `Too few (under ${minN}): not shown` : `${l} reliability` })),
    xLabel: 'Sales behind the typical price (log scale)',
    yLabel: '',
    readout: (r) => `${name(r)} · ${formatInt(priceN(r))} sales · ${reliability(priceN(r), minN, r.mix_shift === true) ?? 'too few to show'}`,
  });

  function finish(rest: Omit<AtlasLayout, 'x' | 'y' | 'tray' | 'trayCount'>): AtlasLayout {
    let trayCount = 0;
    for (let i = 0; i < n; i++) trayCount += tray[i]!;
    return { x, y, tray, trayCount, ...rest };
  }
}
