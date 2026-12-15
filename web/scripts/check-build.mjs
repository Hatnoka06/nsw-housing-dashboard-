// Checks the built site: only expected files, no property level data, and first load size.
// Run after `npm run build`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const TOTAL_BUDGET = 1.5 * 1024 * 1024;
const SCRIPT_BUDGET = 250 * 1024;
const failures = [];

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const files = walk(dist).map((p) => relative(dist, p).replaceAll('\\', '/'));

// 1. Nothing but the app and the three aggregate data files.
const expected = [
  /^index\.html$/,
  /^404\.html$/,
  /^method\.html$/,
  /^_redirects$/,
  /^(favicon\.svg|apple-touch-icon\.png|icon-(192|512)\.png|og\.png|manifest\.webmanifest)$/,
  /^assets\/[\w.-]+\.(js|css|woff2)$/,
  /^data\/(suburbs|meta|amenities)\.json$/,
  // Assets added in P4b and P10b (no sale data): licence-checked photos with their credits, drawn plates, and the
  // Case study's screenshots.
  /^photos\/credits\.json$/,
  /^photos\/[a-z0-9-]+\/[\w-]+\.(avif|webp|jpg)$/,
  /^plates\/([a-z0-9-]+\.svg|index\.json)$/,
  /^case-study\/[\w-]+\.(webp|jpg|png|svg)$/,
];
for (const file of files) if (!expected.some((re) => re.test(file))) failures.push(`unexpected file: ${file}`);

// 2. No field or text that identifies a property or a single sale. Station, hospital and
//    school names are public places and are allowed.
const read = (file) => readFileSync(join(dist, file));
const forbiddenKey = /address|street|property|dealing|contract|settlement|sale_?price|purchase_price|unit_number|house_number|download_ts|_date$/i;
const street = /\b\d+[A-Z]?\s+[A-Z][A-Za-z' ]+\s(ST|STREET|Street|RD|ROAD|Road|AVE|AVENUE|Avenue|DR|DRIVE|Drive|CRES|CRESCENT|PL|PLACE|LANE|Lane|CT|COURT|HWY|PDE)\b/;
const keys = new Set();
const scan = (record, where) => {
  for (const [key, value] of Object.entries(record)) {
    keys.add(key);
    if (typeof value === 'string' && street.test(value)) failures.push(`street address in ${where}: ${value}`);
  }
};
for (const record of JSON.parse(read('data/suburbs.json'))) scan(record, 'suburbs.json');
for (const list of Object.values(JSON.parse(read('data/amenities.json')))) for (const point of list) scan(point, 'amenities.json');
for (const key of keys) if (forbiddenKey.test(key)) failures.push(`forbidden field: ${key}`);
for (const file of files.filter((f) => /\.(js|html)$/.test(f))) {
  if (/property_id|unit_number|house_number|dealing_number/.test(read(file).toString('utf8'))) {
    failures.push(`property level field name in ${file}`);
  }
}

// 3. First screen of the home page: the page, its entry script and preloads, the Finder
//    and its chart (loaded as it scrolls into view), CSS, the Latin font and the data.
const html = read('index.html').toString('utf8');
const first = new Set(['index.html', 'data/meta.json', 'data/suburbs.json']);
const visit = (file) => {
  first.add(file);
  const text = read(file).toString('utf8');
  // Static imports only: `import x from "./a.js"` and `import "./a.js"`.
  for (const m of text.matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)) {
    const next = `assets/${m[1]}`;
    if (!first.has(next)) visit(next);
  }
};
for (const m of html.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+)"/g)) {
  if (m[1].endsWith('.js')) visit(m[1]);
  else first.add(m[1]);
}
for (const name of ['Finder', 'ScatterCard']) {
  const chunk = files.find((f) => new RegExp(`^assets/${name}-[\\w-]+\\.js$`).test(f));
  if (chunk) visit(chunk);
  else failures.push(`${name} chunk not found, first load size is incomplete`);
}
const worker = files.find((f) => /^assets\/suburbs\.worker-[\w-]+\.js$/.test(f));
if (worker) visit(worker);
else failures.push('data worker not found, first load size is incomplete');
const font = files.find((f) => /^assets\/archivo-latin-wdth-normal-[\w-]+\.woff2$/.test(f));
if (font) first.add(font);

let total = 0;
let scripts = 0;
console.log('First load of the home page (gzip level 6):');
for (const file of first) {
  const size = file.endsWith('.woff2') ? read(file).length : gzipSync(read(file), { level: 6 }).length;
  total += size;
  if (file.endsWith('.js')) scripts += size;
  console.log(`  ${(size / 1024).toFixed(1).padStart(8)} KB  ${file}`);
}
console.log(`  ${(scripts / 1024).toFixed(1).padStart(8)} KB  JavaScript (budget ${SCRIPT_BUDGET / 1024} KB)`);
console.log(`  ${(total / 1024).toFixed(1).padStart(8)} KB  total (budget ${(TOTAL_BUDGET / 1024).toFixed(0)} KB)`);
if (total > TOTAL_BUDGET) failures.push('first load is over the size budget');
if (scripts > SCRIPT_BUDGET) failures.push('first screen JavaScript is over budget');
if (files.some((f) => /^assets\/(maplibre|base|MapView|CartesianChart)-/.test(f) && first.has(f))) {
  failures.push('the map or chart library is part of the first screen');
}

// 4. The map library is a file of its own, and the method page arrives with its top drawn.
if (!files.some((f) => /^assets\/maplibre-[\w-]+\.js$/.test(f))) failures.push('the map library has no file of its own');
const methodPage = read('method.html').toString('utf8');
for (const words of ['<h1>Method and data quality</h1>', 'Location data: NSW government schools']) {
  if (!methodPage.includes(words)) failures.push(`method.html is missing "${words}"`);
}
if (methodPage.includes('%BASE_URL%') || html.includes('%BASE_URL%')) failures.push('a base path placeholder was not filled in');
if (!/rel="preload"[^>]*archivo-latin[^>]*as="font"/.test(methodPage) || !methodPage.includes('font-display:block')) {
  failures.push('method.html does not load its font before drawing text');
}
const entryScript = html.match(/<script type="module" crossorigin src="([^"]+)">/)?.[1];
if (!entryScript || /<script type="module"|rel="modulepreload" crossorigin href=/.test(methodPage) || !methodPage.includes(JSON.stringify(entryScript))) {
  failures.push('method.html should fetch the app only after its text is painted');
}

if (failures.length) {
  console.error(`\nFAILED\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`\nOK: ${files.length} files, ${keys.size} data fields, no property level data.`);
