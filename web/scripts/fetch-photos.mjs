// Real suburb photographs for the sketchbook (Addendum 1 §B). Run locally; results are committed.
//
//   node scripts/fetch-photos.mjs [--limit N] [--budget-mb 58]
//   node scripts/fetch-photos.mjs --authors only      cleans the authors in credits.json, no network
//
// 1. One Wikidata query for every NSW place with an image (P18) and coordinates (cached).
// 2. Match each suburb by name, then by distance to our centroid (≤ 5 km) or postcode.
// 3. Commons licence metadata, 25 files a request. Accept ONLY public domain, CC0, CC BY, CC BY-SA.
//    Files whose categories or description suggest people as the subject are skipped.
// 4. sharp: a 3:2 crop, AVIF at 400/800/1600w (never upscaled) plus one WebP 800w fallback,
//    ≤ 160 KB a suburb in total, and a 24px blurred LQIP. Suburbs go in priority order (most sales evidence first) until the
//    byte budget is spent; the rest use sketch plates.
// Writes public/photos/<slug>/… and public/photos/credits.json. Never touches /data.
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { cleanAuthor } from './photo-author.mjs';

const UA = 'LotlineBuild/1.0 (static site build script; photos with licence and credit)';
const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const CACHE = root('.cache/photos');
const OUT = root('public/photos');
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const LIMIT = Number(args.limit ?? Infinity);
const BUDGET = Number(args['budget-mb'] ?? 58) * 1024 * 1024;
const WIDTHS = [400, 800, 1600];
// One crop: 3:2 is the only one any page uses. (A 4:5 crop is added only where a page needs it.)
const RATIO = 3 / 2;
// Per-file caps; together at most ~160 KB a suburb.
const CAP = { 'avif-400': 12 * 1024, 'avif-800': 42 * 1024, 'avif-1600': 58 * 1024, 'webp-800': 46 * 1024 };
const PER_SUBURB = 160 * 1024;
const VERSION = 2;
// Checked by eye on a contact sheet: people are the focal subject.
const REJECT = new Set(['edmondson-park-2174', 'lane-cove-2066']);

if (args.authors) {
  const file = `${OUT}/credits.json`;
  const credits = JSON.parse(await readFile(file, 'utf8'));
  let n = 0;
  for (const c of Object.values(credits)) {
    const author = cleanAuthor(c.author);
    if (author !== c.author) n++;
    c.author = author;
  }
  await writeFile(file, JSON.stringify(credits, null, 1) + '\n');
  console.log(`${n} authors cleaned`);
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, as = 'json', tries = 6) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: as === 'json' ? 'application/json' : '*/*' } });
    if (res.ok) return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || 15000 * (i + 1) ** 2;
      console.warn(`\n${res.status}: waiting ${Math.round(wait / 1000)}s (retry ${i + 1})`);
      await sleep(wait);
      continue;
    }
    throw new Error(`${res.status} ${url}`);
  }
  throw new Error(`gave up on ${url}`);
}

async function cached(name, make) {
  const file = `${CACHE}/${name}`;
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  const value = await make();
  await writeFile(file, JSON.stringify(value));
  return value;
}

const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/,.*$/, '')
    .replace(/\bsaint\b/g, 'st')
    .replace(/\bmount\b/g, 'mt')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function km(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const slugOf = (suburb, postcode) => `${norm(suburb).replace(/ /g, '-')}-${postcode}`;

// Licences we may reuse with credit. Anything NC, ND, GFDL-only or "fair use" is refused.
export function acceptLicence(short) {
  if (!short) return false;
  const s = short.trim();
  if (/\b(NC|ND)\b|non-?commercial|no ?deriv|fair use|GFDL(?!.*CC)/i.test(s)) return false;
  return /^(public domain|pd\b|pd-|cc0|cc[ -]by(-sa)?[ -]\d|cc[ -]by(-sa)?$)/i.test(s);
}

const PEOPLE = /\b(people|person|portrait|crowd|festival|parade|protest|march|wedding|children|men\b|women\b|selfie|swimmers|surfers|spectators|audience|players|team photo|ceremony|concert|marathon)\b/i;

async function main() {
  await mkdir(CACHE, { recursive: true });
  await mkdir(OUT, { recursive: true });

  // ── suburbs, in priority order ────────────────────────────────────────────────────────────
  const rows = JSON.parse(await readFile(root('public/data/suburbs.json'), 'utf8'));
  const bySuburb = new Map();
  for (const r of rows) {
    const key = slugOf(r.suburb, r.postcode);
    const s = bySuburb.get(key) ?? { slug: key, suburb: r.suburb, postcode: r.postcode, lga: r.lga, lat: r.lat, lon: r.lon, n: 0, strong: 0 };
    s.n += r.n_price_24m ?? 0;
    // High reliability: at least one dwelling type with n ≥ 100 sales (the site's "High" band).
    if (r.n_price_24m >= 100 && !r.low_sample_price) s.strong += 1;
    bySuburb.set(key, s);
  }
  // Priority: high-reliability suburbs first, then by sales volume. The data has no population
  // field, so 24-month sales (all dwelling types) stand in for it (PLAN D22).
  const suburbs = [...bySuburb.values()].filter((s) => s.lat != null).sort((a, b) => Math.sign(b.strong) - Math.sign(a.strong) || b.n - a.n);

  // ── wikidata candidates ───────────────────────────────────────────────────────────────────
  const sparql = `SELECT ?item ?itemLabel ?coord ?image ?postcode WHERE {
    ?item wdt:P131+ wd:Q3224 ; wdt:P625 ?coord ; wdt:P18 ?image .
    ?item wdt:P31/wdt:P279* ?cls .
    VALUES ?cls { wd:Q1867183 wd:Q5157565 wd:Q3957 wd:Q532 wd:Q486972 wd:Q15078955 }
    OPTIONAL { ?item wdt:P281 ?postcode }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
  const wd = await cached('wd.json', () => get(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`));
  const candidates = new Map();
  for (const b of wd.results.bindings) {
    const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.coord.value);
    if (!m) continue;
    const name = norm(b.itemLabel.value);
    const file = decodeURIComponent(b.image.value.split('Special:FilePath/')[1]).replace(/_/g, ' ');
    const list = candidates.get(name) ?? [];
    list.push({ item: b.item.value, lat: Number(m[2]), lon: Number(m[1]), file, postcode: b.postcode?.value });
    candidates.set(name, list);
  }

  const matched = [];
  for (const s of suburbs) {
    const list = candidates.get(norm(s.suburb)) ?? [];
    const near = list
      .map((c) => ({ ...c, d: km(s, c) }))
      .filter((c) => c.d <= 5 || (c.postcode === s.postcode && c.d <= 15))
      .sort((a, b) => a.d - b.d);
    if (near[0]) matched.push({ ...s, wikidata: near[0].item, file: near[0].file, km: near[0].d });
  }
  console.log(`suburbs ${suburbs.length} · Wikidata matches with an image ${matched.length}`);

  // ── commons licence + categories, 50 a request ────────────────────────────────────────────
  const files = [...new Set(matched.map((m) => m.file))];
  // Saved after every batch so a rate limit never loses work; a rerun only asks for what is missing.
  const metaFile = `${CACHE}/commons.json`;
  const meta = existsSync(metaFile) ? JSON.parse(await readFile(metaFile, 'utf8')) : {};
  const missing = files.filter((f) => !(f in meta));
  for (let i = 0; i < missing.length; i += 25) {
    const batch = missing.slice(i, i + 25);
    const titles = batch.map((f) => `File:${f}`).join('|');
    const url =
      'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo|categories&cllimit=max' +
      `&iiprop=url|size|extmetadata&titles=${encodeURIComponent(titles)}`;
    const j = await get(url);
    const norms = Object.fromEntries((j.query.normalized ?? []).map((n) => [n.to, n.from]));
    for (const f of batch) meta[f] = null;
    for (const p of j.query.pages ?? []) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      const e = ii.extmetadata ?? {};
      const v = (k) => e[k]?.value ?? '';
      meta[(norms[p.title] ?? p.title).replace(/^File:/, '')] = {
        page: ii.descriptionurl,
        width: ii.width,
        height: ii.height,
        licence: v('LicenseShortName'),
        licenceUrl: v('LicenseUrl'),
        artist: v('Artist').trim() && cleanAuthor(v('Artist')),
        credit: v('Credit').replace(/<[^>]+>/g, '').trim(),
        description: v('ImageDescription').replace(/<[^>]+>/g, ' ').slice(0, 400),
        categories: (p.categories ?? []).map((c) => c.title.replace(/^Category:/, '')),
      };
    }
    await writeFile(metaFile, JSON.stringify(meta));
    process.stdout.write(`\rcommons metadata ${Math.min(i + 25, missing.length)}/${missing.length}   `);
    await sleep(2500);
  }
  process.stdout.write('\n');

  const reasons = { licence: 0, people: 0, small: 0, missing: 0 };
  const usable = matched.filter((m) => {
    const c = meta[m.file] ?? meta[m.file.replace(/ /g, '_')];
    if (!c) return reasons.missing++, false;
    if (!acceptLicence(c.licence)) return reasons.licence++, false;
    if (PEOPLE.test(c.categories.join(' | ')) || PEOPLE.test(c.description)) return reasons.people++, false;
    if (c.width < 800) return reasons.small++, false;
    m.c = c;
    return true;
  });
  console.log(`usable ${usable.length} · refused`, reasons);

  // ── process in priority order until the budget is spent ───────────────────────────────────
  // Resumable: credits.json is saved after every photo; entries from an older encoding (no v:2)
  // are re-encoded from the cached source; a rerun only does what is missing.
  const credits = existsSync(`${OUT}/credits.json`) ? JSON.parse(await readFile(`${OUT}/credits.json`, 'utf8')) : {};
  for (const slug of REJECT) {
    if (credits[slug]) {
      delete credits[slug];
      await rm(`${OUT}/${slug}`, { recursive: true, force: true });
    }
  }
  // Entries from an earlier run get the current cleaning too.
  for (const c of Object.values(credits)) c.author = cleanAuthor(c.author);
  const save = async () => {
    const sorted = Object.fromEntries(Object.entries(credits).sort(([a], [b]) => a.localeCompare(b)));
    await writeFile(`${OUT}/credits.json`, JSON.stringify(sorted, null, 1) + '\n');
  };
  const spent = () => Object.values(credits).reduce((a, c) => a + (c.v === VERSION ? c.bytes : 0), 0);
  let done = 0;
  for (const m of usable) {
    if (done >= LIMIT) break;
    if (REJECT.has(m.slug)) continue;
    if (credits[m.slug]?.v === VERSION) continue;
    if (spent() + PER_SUBURB > BUDGET) break;
    const src = `${CACHE}/src-${m.slug}.jpg`;
    try {
      let buf;
      if (existsSync(src)) buf = await readFile(src);
      else {
        buf = await get(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(m.file)}?width=1600`, 'buffer');
        await writeFile(src, buf);
        await sleep(1500);
      }
      const dir = `${OUT}/${m.slug}`;
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir, { recursive: true });
      const { width: w, height: h } = await sharp(buf).rotate().metadata();
      const cw = Math.min(w, Math.round(h * RATIO));
      const img = (width) =>
        sharp(buf)
          .rotate()
          .resize(width, Math.round(width / RATIO), { fit: 'cover', position: sharp.strategy.attention })
          .withMetadata({ exif: {} });
      // AVIF at every width (never upscaled), one WebP 800w fallback. Quality steps down until
      // each file fits its cap; photos rest in duotone, so they take compression well.
      const jobs = [...WIDTHS.filter((x) => x <= cw).map((x) => ['avif', x]), ...(cw >= 800 ? [['webp', 800]] : [])];
      let bytes = 0;
      const widths = [];
      for (const [fmt, width] of jobs) {
        let q = fmt === 'avif' ? 50 : 62;
        let out;
        for (;;) {
          out = await img(width)[fmt]({ quality: q, effort: fmt === 'avif' ? 6 : 6 }).toBuffer();
          if (out.length <= CAP[`${fmt}-${width}`] || q <= 18) break;
          q -= 4;
        }
        await writeFile(`${dir}/3x2-${width}.${fmt}`, out);
        bytes += out.length;
        if (fmt === 'avif') widths.push(width);
      }
      if (!widths.includes(800)) throw new Error('source narrower than 800px');
      const lqip = await sharp(buf).rotate().resize(24, 16, { fit: 'cover' }).blur(1).webp({ quality: 40 }).toBuffer();
      credits[m.slug] = {
        v: VERSION,
        suburb: m.suburb,
        postcode: m.postcode,
        lga: m.lga,
        title: m.file,
        author: cleanAuthor(m.c.artist || m.c.credit),
        licence: m.c.licence,
        licenceUrl: m.c.licenceUrl || null,
        source: m.c.page,
        wikidata: m.wikidata,
        sizes: { '3x2': widths },
        lqip: `data:image/webp;base64,${lqip.toString('base64')}`,
        bytes,
      };
      await save();
      done += 1;
      process.stdout.write(`\r${done} photos · ${(spent() / 1024 / 1024).toFixed(1)} MB · ${(bytes / 1024).toFixed(0)} KB · ${m.slug}            `);
    } catch (e) {
      console.warn(`\nskip ${m.slug}: ${e.message}`);
      delete credits[m.slug];
      await rm(`${OUT}/${m.slug}`, { recursive: true, force: true });
      await save();
    }
  }
  // Anything still on the old encoding (budget ran out first) is dropped, never half-kept.
  // A --limit trial run leaves them alone.
  for (const [slug, c] of Number.isFinite(LIMIT) ? [] : Object.entries(credits)) {
    if (c.v !== VERSION) {
      delete credits[slug];
      await rm(`${OUT}/${slug}`, { recursive: true, force: true });
    }
  }
  await save();
  const n = Object.keys(credits).length;
  const per = spent() / Math.max(1, n) / 1024;
  console.log(`\nphotos ${n} of ${suburbs.length} suburbs (${((n / suburbs.length) * 100).toFixed(1)}%) · ${(spent() / 1024 / 1024).toFixed(1)} MB (budget 60 MB) · ${per.toFixed(0)} KB a suburb`);
  void stat;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
