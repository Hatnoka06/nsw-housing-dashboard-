// The sketchbook's ink drawings (design escalation §3): a Sydney skyline with the Harbour Bridge,
// a terrace row, a federation bungalow, a unit block, a eucalypt and the NSW coastline. Each is
// built from simplified real geometry (the bridge's parabolic arch and 503 m span, the coast from
// real headlands) and drawn with the seeded pen, so it is identical on every render. Decoration
// only: no drawing carries data.
import { inkLine } from './ink';

export type DrawingName = 'harbour' | 'terraces' | 'bungalow' | 'units' | 'eucalypt' | 'coast';

export interface Drawing {
  width: number;
  height: number;
  /** Heavier structure first; the second layer draws after it. */
  layers: [string, string];
}

type P = [number, number];

/** A pen polyline: one wobbly stroke per segment, so corners overshoot like hand drafting. */
function pen(points: P[], seed = 0, amp = 0.5, overshoot = 0.8): string {
  let d = '';
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1]!;
    const [x2, y2] = points[i]!;
    d += inkLine(x1, y1, x2, y2, { amp, overshoot, seed: seed + i });
  }
  return d;
}

/** A smooth curve through points (Catmull-Rom as cubic Béziers), for arches and coastlines. */
function curve(points: P[]): string {
  const f = (v: number) => Math.round(v * 10) / 10;
  let d = `M${f(points[0]![0])} ${f(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

const rect = (x: number, y: number, w: number, h: number, seed: number) =>
  pen(
    [
      [x, y + h],
      [x, y],
      [x + w, y],
      [x + w, y + h],
    ],
    seed,
  );

function harbour(): Drawing {
  const W = 640;
  const H = 180;
  const deck = 112;
  const water = 150;
  // The arch: a parabola between the bearings, apex 134 m over a 503 m span (scaled).
  const left = 196;
  const right = 452;
  const apex = 40;
  const archY = (x: number) => {
    const t = (x - left) / (right - left);
    return deck + 18 - 4 * (deck + 18 - apex) * t * (1 - t);
  };
  const upper: P[] = [];
  const lower: P[] = [];
  for (let x = left; x <= right; x += 16) {
    upper.push([x, archY(x)]);
    lower.push([x, archY(x) + 12 - 8 * Math.sin((Math.PI * (x - left)) / (right - left))]);
  }
  let structure = curve(upper) + curve(lower);
  structure += pen([[150, deck], [500, deck]], 1, 0.4);
  structure += pen([[150, deck + 6], [500, deck + 6]], 2, 0.4);
  // Pylons: granite towers at each end.
  structure += rect(168, deck - 46, 26, 46 + water - deck, 3) + rect(454, deck - 46, 26, 46 + water - deck, 4);
  structure += pen([[171, deck - 46], [181, deck - 54], [191, deck - 46]], 5) + pen([[457, deck - 46], [467, deck - 54], [477, deck - 46]], 6);
  // Hangers from the arch down to the deck.
  let detail = '';
  for (let x = left + 16; x < right; x += 16) {
    const y = archY(x) + 12 - 8 * Math.sin((Math.PI * (x - left)) / (right - left));
    if (y < deck - 2) detail += pen([[x, y], [x, deck]], x, 0.2, 0);
  }
  // City skyline behind, south of the bridge (left), and the north shore (right).
  const towers: [number, number, number][] = [
    [10, 48, 70], [62, 26, 96], [92, 34, 58], [130, 22, 84], [520, 30, 44], [556, 22, 66], [584, 40, 36],
  ];
  towers.forEach(([x, w, h], i) => {
    detail += rect(x, water - h, w, h, 20 + i);
    for (let y = water - h + 10; y < water - 6; y += 12) detail += pen([[x + 5, y], [x + w - 5, y]], 40 + i * 7 + y, 0.3, 0);
  });
  // Centrepoint's turret.
  detail += pen([[73, water - 96], [75, water - 132], [77, water - 96]], 60) + rect(69, water - 142, 12, 10, 61);
  // Water: three broken strokes.
  for (let i = 0; i < 3; i++) detail += pen([[20 + i * 30, water + 8 + i * 7], [W - 40 - i * 50, water + 8 + i * 7]], 80 + i, 0.9, 0);
  return { width: W, height: H, layers: [structure, detail] };
}

function terraces(): Drawing {
  const W = 600;
  const H = 180;
  const base = 168;
  let structure = pen([[0, base], [W, base]], 1);
  let detail = '';
  for (let i = 0; i < 6; i++) {
    const x = 12 + i * 96;
    // Party walls with their fire-wall corbels, and a parapet with a small pediment.
    structure += rect(x, 40, 96, base - 40, 10 + i);
    structure += pen([[x + 30, 40], [x + 48, 26], [x + 66, 40]], 20 + i);
    // Upper verandah with cast-iron lace (a zigzag frieze), lower verandah posts.
    detail += pen([[x + 6, 96], [x + 90, 96]], 30 + i, 0.3, 0);
    let lace = '';
    for (let k = 0; k < 7; k++) lace += pen([[x + 8 + k * 12, 100], [x + 14 + k * 12, 108], [x + 20 + k * 12, 100]], 50 + i * 10 + k, 0.2, 0);
    detail += lace;
    detail += pen([[x + 8, 96], [x + 8, base]], 70 + i, 0.2, 0) + pen([[x + 88, 96], [x + 88, base]], 80 + i, 0.2, 0);
    // French doors upstairs, door and window below.
    detail += rect(x + 20, 52, 20, 36, 90 + i) + rect(x + 56, 52, 20, 36, 100 + i);
    detail += rect(x + 18, 122, 22, base - 122, 110 + i) + rect(x + 54, 124, 26, 28, 120 + i);
  }
  return { width: W, height: H, layers: [structure, detail] };
}

function bungalow(): Drawing {
  const W = 480;
  const H = 200;
  const base = 186;
  let structure = pen([[0, base], [W, base]], 1);
  // Hipped roof with a projecting front gable (federation style).
  structure += pen([[40, 104], [140, 46], [300, 46], [420, 104]], 2);
  structure += pen([[250, 104], [320, 40], [390, 104], [250, 104]], 3);
  structure += rect(60, 104, 340, base - 104, 4);
  // Chimney.
  structure += rect(176, 22, 18, 30, 5);
  let detail = '';
  // Gable infill: half-timbering and a sunrise motif.
  for (let k = 0; k < 5; k++) detail += pen([[320, 92], [290 + k * 15, 104]], 10 + k, 0.2, 0);
  // Verandah posts and the bullnose line.
  for (let x = 72; x < 250; x += 44) detail += pen([[x, 110], [x, base]], 20 + x, 0.2, 0);
  detail += pen([[60, 118], [250, 118]], 30, 0.3, 0);
  // Bay window under the gable, door and leadlight window.
  detail += rect(276, 126, 88, 44, 40) + pen([[305, 126], [305, 170]], 41, 0.2, 0) + pen([[335, 126], [335, 170]], 42, 0.2, 0);
  detail += rect(150, 122, 26, base - 122, 43) + rect(92, 128, 34, 32, 44);
  // Picket fence.
  for (let x = 4; x < W; x += 12) detail += pen([[x, base], [x, base - 14]], 60 + x, 0.2, 0);
  detail += pen([[0, base - 10], [W, base - 10]], 61, 0.4, 0);
  return { width: W, height: H, layers: [structure, detail] };
}

function units(): Drawing {
  const W = 420;
  const H = 220;
  const base = 208;
  const floors = 5;
  const fh = 34;
  const top = base - floors * fh;
  let structure = pen([[0, base], [W, base]], 1);
  structure += rect(60, top, 300, floors * fh, 2);
  structure += pen([[52, top], [368, top]], 3);
  let detail = '';
  for (let f = 0; f < floors; f++) {
    const y = top + f * fh;
    if (f > 0) detail += pen([[60, y], [360, y]], 10 + f, 0.3, 0);
    for (let c = 0; c < 4; c++) {
      const x = 76 + c * 72;
      detail += rect(x, y + 8, 40, 18, 20 + f * 4 + c);
      // Balcony rails on the middle bays.
      if (c === 1 || c === 2) detail += pen([[x - 6, y + 26], [x + 46, y + 26]], 40 + f * 4 + c, 0.2, 0);
    }
  }
  // Ground floor entry and a street tree.
  detail += rect(196, base - 30, 28, 30, 80);
  detail += pen([[30, base], [30, base - 50]], 81) + curve([[14, base - 54], [22, base - 76], [40, base - 78], [48, base - 58], [30, base - 48], [14, base - 54]]);
  return { width: W, height: H, layers: [structure, detail] };
}

function eucalypt(): Drawing {
  const W = 320;
  const H = 280;
  let structure = '';
  let detail = '';
  // A deterministic branching tree: each limb forks twice, leaning like a gum.
  const limb = (x: number, y: number, len: number, angle: number, depth: number, seed: number) => {
    const x2 = x + Math.cos(angle) * len;
    const y2 = y - Math.sin(angle) * len;
    const stroke = curve([[x, y], [(x + x2) / 2 + Math.sin(seed) * len * 0.08, (y + y2) / 2], [x2, y2]]);
    if (depth < 2) structure += stroke;
    else detail += stroke;
    if (depth === 4) {
      // Leaf clusters: a few hanging sickle strokes.
      for (let k = 0; k < 4; k++) {
        const lx = x2 + (k - 1.5) * 6;
        detail += curve([[lx, y2], [lx + 3, y2 + 8], [lx + 1, y2 + 15]]);
      }
      return;
    }
    const spread = 0.42 + (seed % 3) * 0.06;
    limb(x2, y2, len * 0.72, angle + spread, depth + 1, seed * 3 + 1);
    limb(x2, y2, len * 0.68, angle - spread * 0.9, depth + 1, seed * 3 + 2);
  };
  limb(160, 270, 92, Math.PI / 2 + 0.06, 0, 1);
  structure += curve([[150, 270], [156, 230], [158, 200]]) + curve([[170, 270], [164, 232], [162, 200]]);
  structure += pen([[60, 272], [260, 272]], 9, 0.8, 0);
  return { width: W, height: H, layers: [structure, detail] };
}

/** Real headlands from Point Danger to Cape Howe (lat, lon), projected equirectangularly. */
const COAST: [number, number][] = [
  [-28.165, 153.551], [-28.638, 153.636], [-29.06, 153.44], [-29.432, 153.363], [-29.88, 153.27], [-30.3, 153.147],
  [-30.72, 152.99], [-31.07, 153.07], [-31.43, 152.92], [-31.9, 152.71], [-32.18, 152.52], [-32.44, 152.54],
  [-32.71, 152.18], [-32.93, 151.79], [-33.21, 151.58], [-33.43, 151.44], [-33.57, 151.33], [-33.83, 151.29],
  [-34.05, 151.16], [-34.42, 150.9], [-34.67, 150.86], [-35.06, 150.79], [-35.27, 150.53], [-35.71, 150.18],
  [-36.22, 150.14], [-36.66, 149.99], [-37.07, 149.91], [-37.505, 149.976],
];

function coast(): Drawing {
  const W = 220;
  const H = 520;
  const kx = Math.cos((33 * Math.PI) / 180);
  const minLon = 149.7;
  const maxLat = -28.0;
  const scale = 52;
  const pts: P[] = COAST.map(([lat, lon]) => [20 + (lon - minLon) * kx * scale, 10 + (maxLat - lat) * scale]);
  const structure = curve(pts);
  // Offshore hatching: short strokes parallel to the coast.
  let detail = '';
  pts.forEach(([x, y], i) => {
    if (i % 2) return;
    detail += pen([[x + 10, y - 3], [x + 22, y + 3]], 200 + i, 0.2, 0);
  });
  return { width: W, height: H, layers: [structure, detail] };
}

const MAKERS: Record<DrawingName, () => Drawing> = { harbour, terraces, bungalow, units, eucalypt, coast };
const made = new Map<DrawingName, Drawing>();

export function drawing(name: DrawingName): Drawing {
  let d = made.get(name);
  if (!d) {
    d = MAKERS[name]();
    made.set(name, d);
  }
  return d;
}
