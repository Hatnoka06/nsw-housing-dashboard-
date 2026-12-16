// Before and after, as Markdown tables:  node scripts/motion-table.mjs before.json after.json
import { readFileSync } from 'node:fs';
const [b, a] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const ms = (v) => (v < 10 ? v.toFixed(1) : v.toFixed(0));
const pair = (x, y, k, f = String) => `${x?.[k] === undefined ? 'n/a' : f(x[k])} → ${y?.[k] === undefined ? 'n/a' : f(y[k])}`;
const NAMES = {
  'iphone-webkit': 'iPhone, WebKit (full speed, drawn in software)',
  'phone-chromium-4x': 'Phone, Chromium, CPU slowed 4x',
  'ipad-webkit': 'iPad, WebKit (full speed, drawn in software)',
  'desktop-chromium': 'Desktop, Chromium',
};
for (const [p, moments] of Object.entries(b)) {
  if (!a[p]) continue;
  const full = /chromium/.test(p);
  console.log(`### ${NAMES[p]}\n`);
  console.log(`| Moment | Median ms | Worst ms | Dropped frames |${full ? ' Long tasks | Layouts | Style recalcs |' : ''}`);
  console.log(`|---|---|---|---|${full ? '---|---|---|' : ''}`);
  for (const [m, x] of Object.entries(moments)) {
    const y = a[p][m];
    if (!y) continue;
    console.log(`| ${m} | ${pair(x, y, 'median', ms)} | ${pair(x, y, 'worst', ms)} | ${pair(x, y, 'dropped')} |${full ? ` ${pair(x, y, 'long')} | ${pair(x, y, 'layouts')} | ${pair(x, y, 'styles')} |` : ''}`);
  }
  console.log('');
}
