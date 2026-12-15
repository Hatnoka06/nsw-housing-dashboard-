// DERIVED: "Small samples swing wildly" (Addendum 4, chart 2), a funnel plot. Each suburb's figure
// against the sales behind it. The bands show how far a suburb could sit from the NSW centre on
// sample size alone, plus the real spread between suburbs:
//   expected spread at n = sqrt(tau² + k / n)
// For resale gain, k comes from the spread inside each suburb (its p25–p75 of resale gains):
// sigma = IQR / 1.349 pooled as the median over suburbs, and a median of n draws varies by about
// 1.2533 · sigma / sqrt(n), so k = (1.2533 · sigma)². For yield there is no per-sale spread, so k
// and tau² are fitted by least squares of squared deviations from the weighted centre on 1/n.
// tau² (k ≥ 0, tau² ≥ 0) is the real spread between suburbs.
// A point outside the 99.8% band is unusual even allowing for its sample; a far-out point inside a
// wide band at small n is what noise looks like. Only figures already shown (n ≥ the minimum) are
// used, so the funnel starts at the minimum sample.
import type { Meta, Suburb } from "../../types/data";
import { gainStat, yieldStat } from "../metrics";

export type FunnelMetric = "yield" | "gain";

export interface FunnelPoint {
  row: Suburb;
  value: number;
  n: number;
  /** Standardised distance from the centre at this n. */
  z: number;
  outside95: boolean;
  outside998: boolean;
}

export interface Funnel {
  metric: FunnelMetric;
  centre: number;
  tau2: number;
  k: number;
  points: FunnelPoint[];
  /** Far from the centre, inside the band, small n: labelled "small sample, likely noise". */
  noise: FunnelPoint[];
  /** The band at a given n. */
  band: (n: number, z: number) => [number, number];
}

export const Z95 = 1.96;
export const Z998 = 3.09;

const read = (metric: FunnelMetric, row: Suburb, meta: Meta) =>
  metric === "yield" ? yieldStat(row, meta) : gainStat(row, meta);

export function funnel(
  rows: readonly Suburb[],
  meta: Meta,
  metric: FunnelMetric,
): Funnel | null {
  const raw: { row: Suburb; value: number; n: number }[] = [];
  for (const row of rows) {
    const s = read(metric, row, meta);
    if (s.value !== null && s.n !== null && s.n > 0)
      raw.push({ row, value: s.value, n: s.n });
  }
  if (raw.length < 10) return null;
  // Weighted centre: bigger samples count for more.
  const wsum = raw.reduce((a, p) => a + p.n, 0);
  const centre = raw.reduce((a, p) => a + p.value * p.n, 0) / wsum;
  // Least squares of d² = tau² + k·(1/n).
  const xs = raw.map((p) => 1 / p.n);
  const ys = raw.map((p) => (p.value - centre) ** 2);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
  }
  const sigmas =
    metric === "gain"
      ? raw
          .map((p) =>
            p.row.gain_pa_p75 !== null && p.row.gain_pa_p25 !== null
              ? (p.row.gain_pa_p75 - p.row.gain_pa_p25) / 1.349
              : null,
          )
          .filter((v): v is number => v !== null && v > 0)
          .sort((a, b) => a - b)
      : [];
  const pooled =
    sigmas.length > 0 ? sigmas[Math.floor(sigmas.length / 2)]! : null;
  let k =
    pooled !== null
      ? (1.2533 * pooled) ** 2
      : sxx > 0
        ? Math.max(0, sxy / sxx)
        : 0;
  let tau2 = Math.max(0, my - k * mx);
  if (k === 0 && tau2 === 0) tau2 = my;
  if (!Number.isFinite(k)) k = 0;
  const sd = (n: number) => Math.sqrt(tau2 + k / n);
  const band = (n: number, z: number): [number, number] => [
    centre - z * sd(n),
    centre + z * sd(n),
  ];
  const points = raw.map((p): FunnelPoint => {
    const z = (p.value - centre) / (sd(p.n) || 1);
    return {
      ...p,
      z,
      outside95: Math.abs(z) > Z95,
      outside998: Math.abs(z) > Z998,
    };
  });
  // Noise: inside the 95% band yet further out than the 95% band allows at a large sample.
  const nLarge = Math.max(...raw.map((p) => p.n));
  const [lo, hi] = band(nLarge, Z95);
  const noise = points
    .filter((p) => !p.outside95 && (p.value < lo || p.value > hi))
    .sort(
      (a, b) =>
        Math.abs(b.value - centre) - Math.abs(a.value - centre) || a.n - b.n,
    )
    .slice(0, 3);
  return { metric, centre, tau2, k, points, noise, band };
}
