// One pen for the sketchbook frame (Addendum 1 §A). Decorative lines only: data is never drawn
// with it. The wobble is seeded from the line's own coordinates, so a line is identical on every
// render, in SSR and in the browser, and paths are cached.

/** Mulberry32: a tiny deterministic PRNG. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(...values: number[]): number {
  let h = 2166136261;
  for (const v of values) {
    h ^= Math.round(v * 100);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const cache = new Map<string, string>();

const f = (v: number) => Math.round(v * 100) / 100;

/**
 * A pen line from (x1, y1) to (x2, y2): a gentle quadratic wobble of at most `amp` px across the
 * line, and an optional overshoot past each end, like a draughtsman running past a corner.
 */
export function inkLine(x1: number, y1: number, x2: number, y2: number, { amp = 0.6, overshoot = 0, seed = 0 } = {}): string {
  const key = `${x1},${y1},${x2},${y2},${amp},${overshoot},${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(hash(x1, y1, x2, y2, seed));
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  // Perpendicular unit vector.
  const px = -uy;
  const py = ux;
  const o1 = overshoot * (0.4 + r() * 0.6);
  const o2 = overshoot * (0.4 + r() * 0.6);
  const sx = x1 - ux * o1;
  const sy = y1 - uy * o1;
  const ex = x2 + ux * o2;
  const ey = y2 + uy * o2;
  // Two control points a third and two thirds along, nudged sideways.
  const k1 = (r() - 0.5) * 2 * amp;
  const k2 = (r() - 0.5) * 2 * amp;
  const c1x = sx + (ex - sx) / 3 + px * k1;
  const c1y = sy + (ey - sy) / 3 + py * k1;
  const c2x = sx + ((ex - sx) * 2) / 3 + px * k2;
  const c2y = sy + ((ey - sy) * 2) / 3 + py * k2;
  const d = `M${f(sx)} ${f(sy)}C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(ex)} ${f(ey)}`;
  cache.set(key, d);
  return d;
}

/** A pen rectangle: four separate strokes that overshoot at the corners, one corner doubled. */
export function inkRect(x: number, y: number, w: number, h: number, { amp = 0.6, overshoot = 3, seed = 0 } = {}): string {
  const o = { amp, overshoot, seed };
  const sides = [
    inkLine(x, y, x + w, y, o),
    inkLine(x + w, y, x + w, y + h, o),
    inkLine(x + w, y + h, x, y + h, o),
    inkLine(x, y + h, x, y, o),
  ];
  // The draughtsman's second pass over one corner.
  const r = rng(hash(x, y, w, h, seed + 7));
  const corner = Math.floor(r() * 4);
  const cx = corner === 1 || corner === 2 ? x + w : x;
  const cy = corner >= 2 ? y + h : y;
  const dx = cx === x ? 1 : -1;
  const dy = cy === y ? 1 : -1;
  sides.push(inkLine(cx - dx * 2, cy + dy * 0.8, cx + dx * Math.min(18, w / 4), cy + dy * 0.8, { amp: amp / 2, overshoot: 0, seed: seed + 3 }));
  return sides.join('');
}
