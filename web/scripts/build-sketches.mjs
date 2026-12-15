// Sketch plates: every suburb gets a pen-and-ink drawing (Addendum 1 §C). Run locally; results
// are committed.
//
//   node scripts/build-sketches.mjs [--full N] [--budget-mb 24]
//
// Boundaries: ABS ASGS 2021 Suburbs and Localities (CC BY 4.0), read from the pipeline's raw zip
// after it has been extracted to web/.cache/sal (never modified). Linework for "full" plates:
// OpenStreetMap via Overpass (cached in web/.cache/osm, one request per suburb, ≥ 2 s apart). FULL
// plates only for suburbs with no real photo and high-reliability data (cap 400); all others get a
// boundary-only plate drawn locally with no network calls. Resumable via index.json + the cache.
// Every plate carries its credits. Output: public/plates/<slug>.svg and public/plates/index.json.
//
// Each layer is ONE path with pathLength=1, so the draw-in animation (major roads → minor roads →
// buildings) is a single stroke-dashoffset per layer. Colours come from the page's CSS classes:
// the plate is inlined, never loaded as <img>.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as shapefile from 'shapefile';
import { optimize } from 'svgo';
import { slugOf } from './fetch-photos.mjs';

const UA = 'LotlineBuild/1.0 (static site build script; OSM linework for suburb sketches)';
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const OUT = root('public/plates');
const OSM = root('.cache/osm');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const FULL = Number(args.full ?? 400); // cap on FULL plates (owner's P4b fix)
const BUDGET = Number(args['budget-mb'] ?? 24) * 1024 * 1024;
const LIMIT = Number(args.limit ?? Infinity);
const W = 600;
const H = 400;
const PAD = 28;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const norm = (s) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// ── geometry ─────────────────────────────────────────────────────────────────────────────────
function rings(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') return geom.coordinates;
  if (geom.type === 'MultiPolygon') return geom.coordinates.flat();
  return [];
}

function inside([x, y], ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function simplify(points, tol) {
  if (points.length < 3) return points;
  const sq = tol * tol;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy || 1;
    let max = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d > max) [max, at] = [d, i];
    }
    if (max > sq && at > 0) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function projector(bbox) {
  const [w, s, e, n] = bbox;
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const gw = (e - w) * k || 1e-6;
  const gh = n - s || 1e-6;
  const scale = Math.min((W - PAD * 2) / gw, (H - PAD * 2) / gh);
  const ox = (W - gw * scale) / 2;
  const oy = (H - gh * scale) / 2;
  const project = ([lon, lat]) => [ox + (lon - w) * k * scale, oy + (n - lat) * scale];
  // Metres per px, for the scale bar.
  const mpp = 111_320 / scale;
  return { project, mpp };
}

const r1 = (v) => Math.round(v * 10) / 10;

function pathOf(lines, tol, closed = false, minExtent = 0) {
  let d = '';
  for (const line of lines) {
    const pts = simplify(line, tol);
    if (pts.length < 2) continue;
    if (minExtent) {
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      if (Math.max(...xs) - Math.min(...xs) < minExtent && Math.max(...ys) - Math.min(...ys) < minExtent) continue;
    }
    d += `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
    for (let i = 1; i < pts.length; i++) d += `L${r1(pts[i][0])} ${r1(pts[i][1])}`;
    if (closed) d += 'Z';
  }
  return d;
}

function niceScale(mpp) {
  const target = mpp * 110;
  const steps = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000];
  const m = steps.reduce((best, s) => (Math.abs(s - target) < Math.abs(best - target) ? s : best), steps[0]);
  return { metres: m, px: m / mpp, label: m >= 1000 ? `${m / 1000} km` : `${m} m` };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const title = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

function plate({ suburb, postcode, lga, boundary, layers, mpp, credit }) {
  const scale = niceScale(mpp);
  const body = [];
  body.push(
    `<defs><pattern id="w" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v5" class="pw"/></pattern>` +
      `<clipPath id="c"><path d="${boundary}"/></clipPath></defs>`,
  );
  if (layers?.water) body.push(`<path class="p-water" d="${layers.water}" fill="url(#w)" clip-path="url(#c)"/>`);
  if (layers?.waterline) body.push(`<path class="p-waterline" d="${layers.waterline}" pathLength="1" clip-path="url(#c)"/>`);
  if (layers?.major) body.push(`<path class="p-major" d="${layers.major}" pathLength="1" clip-path="url(#c)"/>`);
  if (layers?.minor) body.push(`<path class="p-minor" d="${layers.minor}" pathLength="1" clip-path="url(#c)"/>`);
  if (layers?.rail) body.push(`<path class="p-rail" d="${layers.rail}" clip-path="url(#c)"/><path class="p-rail-gap" d="${layers.rail}" clip-path="url(#c)"/>`);
  if (layers?.buildings) body.push(`<path class="p-building" d="${layers.buildings}" pathLength="1" clip-path="url(#c)"/>`);
  body.push(`<path class="p-boundary" d="${boundary}" pathLength="1"/>`);
  // North arrow, top right; scale bar, bottom left.
  body.push(
    `<g class="p-furniture"><path d="M${W - 30} 40l7-22 7 22-7-5z"/><text x="${W - 23}" y="54" text-anchor="middle">N</text>` +
      `<path d="M16 ${H - 18}h${r1(scale.px)}M16 ${H - 22}v8M${r1(16 + scale.px)} ${H - 22}v8M${r1(16 + scale.px / 2)} ${H - 20}v4"/>` +
      `<text x="16" y="${H - 26}">${scale.label}</text></g>`,
  );
  const block =
    `<g class="p-title"><path d="M0 ${H}h${W}v44H0z"/><text x="12" y="${H + 19}" class="p-name">${esc(title(suburb))}</text>` +
    `<text x="12" y="${H + 35}" class="p-meta">${esc(postcode)} · ${esc(lga)}</text>` +
    `<text x="${W - 12}" y="${H + 35}" text-anchor="end" class="p-meta">${esc(credit)}</text></g>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + 44}" class="plate-svg" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" font-family="monospace" font-size="11" role="img" aria-label="Sketch plan of ${esc(title(suburb))}">` +
    body.join('') +
    block +
    `</svg>`;
  return optimize(svg, {
    multipass: true,
    plugins: [
      {
        name: 'preset-default',
        params: { overrides: { cleanupIds: false, convertPathData: { floatPrecision: 1 }, mergePaths: false } },
      },
    ],
  }).data;
}

// ── corner pegs: survey marks at the boundary's extreme points ───────────────────────────────
function pegs(projectedRings) {
  const pts = projectedRings.flat();
  if (!pts.length) return '';
  const pick = (f) => pts.reduce((a, b) => (f(b) < f(a) ? b : a));
  const marks = [pick((p) => p[0] + p[1]), pick((p) => -p[0] + p[1]), pick((p) => p[0] - p[1]), pick((p) => -p[0] - p[1])];
  return marks.map(([x, y]) => `M${r1(x - 3)} ${r1(y)}h6M${r1(x)} ${r1(y - 3)}v6`).join('');
}

// ── OSM ──────────────────────────────────────────────────────────────────────────────────────
// The owner's rule: a network source that fails three times in a row is skipped for the rest of
// the run (remaining suburbs get boundary-only plates) and the skip is logged.
let overpassFailures = 0;
export let overpassSkipped = false;

async function overpass(slug, [w, s, e, n]) {
  const file = `${OSM}/${slug}.json`;
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  if (overpassSkipped) return null;
  const bbox = `${s},${w},${n},${e}`;
  const q = `[out:json][timeout:90];(
    way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"](${bbox});
    way["railway"="rail"](${bbox});
    way["natural"="water"](${bbox});
    way["waterway"~"^(river|riverbank|canal|stream)$"](${bbox});
    way["natural"="coastline"](${bbox});
    way["building"](${bbox});
  );out geom qt;`;
  for (let i = 0; i < 3; i++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(q)}`,
    }).catch((err) => ({ ok: false, status: `network ${err.code ?? err.message}` }));
    if (res.ok) {
      overpassFailures = 0;
      const j = await res.json();
      // Keep only what a plate needs.
      const slim = (j.elements ?? [])
        .filter((el) => el.geometry)
        .map((el) => ({ t: el.tags ?? {}, g: el.geometry.map((p) => [Math.round(p.lon * 1e5) / 1e5, Math.round(p.lat * 1e5) / 1e5]) }));
      await writeFile(file, JSON.stringify(slim));
      await sleep(2500); // ≥ 2 s between Overpass requests
      return slim;
    }
    const wait = res.status === 429 || res.status === 504 ? 30000 * (i + 1) : 10000;
    console.warn(`\noverpass ${res.status} for ${slug}; waiting ${wait / 1000}s`);
    await sleep(wait);
  }
  if (++overpassFailures >= 3) {
    overpassSkipped = true;
    console.warn('\nOverpass failed for 3 suburbs in a row: skipped for the rest of this run; boundary-only plates follow.');
  }
  return null;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await mkdir(OSM, { recursive: true });

  // Suburbs in the same priority order as the photos: most sales evidence first.
  const rows = JSON.parse(await readFile(root('public/data/suburbs.json'), 'utf8'));
  const bySlug = new Map();
  for (const r of rows) {
    const slug = slugOf(r.suburb, r.postcode);
    const s = bySlug.get(slug) ?? { slug, suburb: r.suburb, postcode: r.postcode, lga: r.lga, lat: r.lat, lon: r.lon, n: 0, strong: 0 };
    s.n += r.n_price_24m ?? 0;
    // High reliability: a dwelling type with n ≥ 100 sales (the site's "High" band).
    if (r.n_price_24m >= 100 && !r.low_sample_price) s.strong += 1;
    bySlug.set(slug, s);
  }
  const suburbs = [...bySlug.values()].filter((s) => s.lat != null).sort((a, b) => Math.sign(b.strong) - Math.sign(a.strong) || b.n - a.n);
  // Suburbs with a real photo get a boundary-only plate (the photo is their picture).
  const photos = existsSync(root('public/photos/credits.json')) ? new Set(Object.keys(JSON.parse(await readFile(root('public/photos/credits.json'), 'utf8')))) : new Set();

  // NSW boundaries by normalised name.
  const src = await shapefile.open(root('.cache/sal/SAL_2021_AUST_GDA94.shp'), root('.cache/sal/SAL_2021_AUST_GDA94.dbf'));
  const shapes = new Map();
  for (;;) {
    const r = await src.read();
    if (r.done) break;
    if (r.value.properties.STE_CODE21 !== '1') continue;
    const key = norm(r.value.properties.SAL_NAME21);
    const list = shapes.get(key) ?? [];
    list.push(rings(r.value.geometry));
    shapes.set(key, list);
  }

  // Resumable: plates already drawn in the right kind are kept; OSM responses are cached.
  const indexFile = `${OUT}/index.json`;
  const before = existsSync(indexFile) ? JSON.parse(await readFile(indexFile, 'utf8')) : {};
  const index = {};
  let total = 0;
  let full = 0;
  let missing = 0;
  let fetched = 0;
  const save = () => writeFile(indexFile, JSON.stringify(index) + '\n');
  for (const s of suburbs.slice(0, LIMIT)) {
    const options = shapes.get(norm(s.suburb)) ?? [];
    // The SAL containing our centroid, else the nearest one by its first vertex.
    const shape =
      options.find((rs) => rs.some((ring) => inside([s.lon, s.lat], ring))) ??
      options.sort((a, b) => Math.hypot(a[0][0][0] - s.lon, a[0][0][1] - s.lat) - Math.hypot(b[0][0][0] - s.lon, b[0][0][1] - s.lat))[0];
    if (!shape) {
      missing += 1;
      continue;
    }
    const all = shape.flat();
    const bbox = [
      Math.min(...all.map((p) => p[0])),
      Math.min(...all.map((p) => p[1])),
      Math.max(...all.map((p) => p[0])),
      Math.max(...all.map((p) => p[1])),
    ];
    const areaKm2 = (bbox[2] - bbox[0]) * 111 * Math.cos((s.lat * Math.PI) / 180) * ((bbox[3] - bbox[1]) * 111);
    // FULL only: no real photo, high-reliability data, within the cap, not a vast rural area.
    const wantFull = !photos.has(s.slug) && s.strong > 0 && full < FULL && areaKm2 < 400 && total < BUDGET * 0.9;
    const file = `${OUT}/${s.slug}.svg`;
    if (before[s.slug] === (wantFull ? 'full' : 'outline') && existsSync(file)) {
      index[s.slug] = before[s.slug];
      total += (await readFile(file)).length;
      if (wantFull) full += 1;
      continue;
    }
    const { project, mpp } = projector(bbox);
    const projected = shape.map((ring) => ring.map(project));
    const boundary = pathOf(projected, 0.5, true);

    let layers = null;
    let credit = 'Boundary: ABS ASGS 2021, CC BY 4.0';
    if (wantFull) {
      const cachedBefore = existsSync(`${OSM}/${s.slug}.json`);
      const osm = await overpass(s.slug, bbox);
      if (!cachedBefore) fetched += 1;
      if (osm) {
        const pick = (f) => osm.filter((el) => f(el.t)).map((el) => el.g.map(project));
        const major = pick((t) => /^(motorway|trunk|primary|secondary)$/.test(t.highway ?? ''));
        const minor = pick((t) => /^(tertiary|residential|unclassified|living_street)$/.test(t.highway ?? ''));
        const rail = pick((t) => t.railway === 'rail');
        const water = pick((t) => t.natural === 'water' || t.waterway === 'riverbank');
        const waterline = pick((t) => t.natural === 'coastline' || /^(river|canal|stream)$/.test(t.waterway ?? ''));
        const buildings = areaKm2 < 40 ? pick((t) => t.building) : [];
        layers = {
          major: pathOf(major, 0.6),
          minor: pathOf(minor, 0.7),
          rail: pathOf(rail, 0.6),
          water: pathOf(water, 0.8, true),
          waterline: pathOf(waterline, 0.8),
          buildings: pathOf(buildings, 0.8, true, 1.6),
        };
        credit = '© OpenStreetMap contributors · ABS boundary';
        full += 1;
      }
    }
    const svg = plate({ suburb: s.suburb, postcode: s.postcode, lga: s.lga, boundary: boundary + pegs(projected), layers, mpp, credit });
    await writeFile(file, svg);
    total += Buffer.byteLength(svg);
    index[s.slug] = layers ? 'full' : 'outline';
    if (Object.keys(index).length % 25 === 0) await save();
    process.stdout.write(`\r${Object.keys(index).length} plates · ${full} full (${fetched} fetched) · ${(total / 1024 / 1024).toFixed(1)} MB   `);
  }
  // Plates of suburbs no longer in the data are not kept in the index.
  await save();
  console.log(`\nplates ${Object.keys(index).length} of ${suburbs.length} (${full} full, ${missing} without an ABS boundary) · ${(total / 1024 / 1024).toFixed(1)} MB (budget 25 MB)`);
}

await main();
