// Lighthouse on the built site, mobile and desktop, using the installed Chrome.
// Usage: node scripts/lighthouse.mjs [--mobile] [--runs=3] [--url=https://site] [path ...]   (reports go to lighthouse/)
// With --url a deployed site is measured instead of the local build. --all adds best practices and SEO.
// With more than one run, the median of each measure is reported too.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = fileURLToPath(new URL('../lighthouse/', import.meta.url));
mkdirSync(out, { recursive: true });
const args = process.argv.slice(2);
const runs = Number(args.find((a) => a.startsWith('--runs='))?.slice(7) ?? 1);
const categories = args.includes('--all') ? ['performance', 'accessibility', 'best-practices', 'seo'] : ['performance', 'accessibility'];
const forms = args.includes('--mobile') ? ['mobile'] : ['mobile', 'desktop'];
const wanted = args.filter((a) => !a.startsWith('--'));
const paths = wanted.length ? wanted : ['/', '/insights', '/map', '/shortlist'];
const TARGET = { mobile: { performance: 85, accessibility: 90 }, desktop: { performance: 90, accessibility: 90 } };

const site = args.find((a) => a.startsWith('--url='))?.slice(6).replace(/\/+$/, '');
const server = site ? null : await preview({ root, preview: { port: 4320, strictPort: true }, logLevel: 'error' });
const base = site ?? 'http://localhost:4320';
const rows = [];
let missed = 0;

for (const path of paths) {
  for (const form of forms) {
   for (let run = 1; run <= runs; run++) {
    // A fresh browser each time, so nothing is cached.
    // LH_CHROME_FLAGS can add flags, e.g. "--enable-gpu --use-angle=d3d11" for the map.
    const extra = (process.env.LH_CHROME_FLAGS ?? '').split(' ').filter(Boolean);
    const chrome = await launch({ chromeFlags: ['--headless=new', '--no-first-run', ...extra] });
    try {
      const result = await lighthouse(
        base + path,
        { port: chrome.port, output: 'html', onlyCategories: categories, logLevel: 'error' },
        form === 'desktop' ? desktopConfig : undefined,
      );
      const { lhr, report } = result;
      // A file name from the page path; query strings and ids are shortened.
      const page = path.split('?')[0].replace(/[^a-z0-9-]+/gi, '').slice(0, 60);
      const name = `${page || 'finder'}-${form}${runs > 1 ? `-run${run}` : ''}`;
      writeFileSync(`${out}${name}.html`, report);
      const score = (key) => Math.round(lhr.categories[key].score * 100);
      const metric = (key) => lhr.audits[key]?.displayValue ?? '';
      const raw = (key) => lhr.audits[key]?.numericValue ?? 0;
      const row = {
        page: path,
        form,
        run,
        lcpMs: Math.round(raw('largest-contentful-paint')),
        tbtMs: Math.round(raw('total-blocking-time')),
        performance: score('performance'),
        accessibility: score('accessibility'),
        ...(categories.length > 2 ? { bestPractices: score('best-practices'), seo: score('seo') } : {}),
        FCP: metric('first-contentful-paint'),
        LCP: metric('largest-contentful-paint'),
        TBT: metric('total-blocking-time'),
        CLS: metric('cumulative-layout-shift'),
      };
      rows.push(row);
      const failedAudits = lhr.categories.accessibility.auditRefs
        .map((ref) => lhr.audits[ref.id])
        .filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode !== 'informative');
      for (const a of failedAudits) {
        const nodes = (a.details?.items ?? []).slice(0, 3).map((i) => i.node?.snippet).filter(Boolean);
        console.log(`  a11y ${name}: ${a.id} ${nodes.join(' | ')}`);
      }
    } finally {
      try {
        await chrome.kill();
      } catch (e) {
        // On Windows the temporary profile can still be locked for a moment.
        console.warn(`  could not clean up Chrome: ${e.code ?? e.message}`);
      }
    }
   }
  }
}

await server?.close();
const middle = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const medians = paths.flatMap((path) =>
  forms.map((form) => {
    const group = rows.filter((r) => r.page === path && r.form === form);
    return {
      page: path,
      form,
      runs: group.length,
      performance: middle(group.map((r) => r.performance)),
      scores: group.map((r) => r.performance).join(', '),
      accessibility: middle(group.map((r) => r.accessibility)),
      'LCP ms': middle(group.map((r) => r.lcpMs)),
      'TBT ms': middle(group.map((r) => r.tbtMs)),
    };
  }),
);
for (const m of medians) if (m.performance <= TARGET[m.form].performance || m.accessibility <= TARGET[m.form].accessibility) missed++;
console.table(rows.map(({ lcpMs, tbtMs, ...r }) => r));
if (runs > 1) {
  console.log('Medians:');
  console.table(medians);
}
writeFileSync(`${out}summary.json`, JSON.stringify({ runs: rows, medians }, null, 2));
console.log(missed ? `${missed} page(s) below target.` : 'All pages meet the targets.');
process.exit(0);
