// Frame times of the signature moments, on a production build.
//   node scripts/motion-measure.mjs <base-url> <out.json> [profile,…] [moment;…]
//   node scripts/motion-measure.mjs <before-url>,<after-url> <before.json>,<after.json>
// The second form alternates two builds run by run, so load from other programs falls on both alike.
// Compare builds only that way: the same build measured an hour apart differed by up to 2x.
// Chromium profiles add what WebKit cannot report: long tasks, layout and style counts. Playwright's
// WebKit has no CPU throttling, so the 4x slowdown runs on a Chromium phone and the WebKit iPhone
// runs at full speed. Each moment runs three times; the run with the middle median is kept.
import { writeFileSync } from 'node:fs';
import { chromium, devices, webkit } from '@playwright/test';

const [basesArg, outsArg, onlyP, onlyM] = process.argv.slice(2);
const bases = basesArg.split(',');
const outs = outsArg.split(',');
const pick = (s) => (s ? s.split(/[,;]/) : null);
const pickM = (s) => (s ? s.split(';') : null);
const RUNS = Number(process.env.RUNS ?? 3);
const chrome = { channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] };
const PROFILES = {
  'iphone-webkit': { engine: webkit, launch: {}, ctx: devices['iPhone 15'] },
  'phone-chromium-4x': { engine: chromium, launch: chrome, cpu: 4, ctx: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, userAgent: devices['Pixel 7'].userAgent } },
  'ipad-webkit': { engine: webkit, launch: {}, ctx: devices['iPad Pro 11'] },
  'desktop-chromium': { engine: chromium, launch: chrome, ctx: { viewport: { width: 1440, height: 900 } } },
};

const scrollOver = (page, sel, from, to, ms) =>
  page.evaluate(
    ([sel, from, to, ms]) =>
      new Promise((done) => {
        const el = document.querySelector(sel);
        const r = el.getBoundingClientRect();
        const top = r.top + scrollY;
        const a = top + r.height * from - innerHeight * (from < 0 ? 1 : 0);
        const b = top + r.height * to;
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, Math.max(0, (now - t0) / ms));
          // Down, then back up: scrubbed effects must be smooth both ways.
          const q = p < 0.6 ? p / 0.6 : 1 - (p - 0.6) / 0.4;
          scrollTo({ top: a + (b - a) * q, behavior: 'instant' });
          if (p < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      }),
    [sel, from, to, ms],
  );
const see = async (page, sel) => {
  await page.locator(sel).first().waitFor({ state: 'attached', timeout: 20000 });
  await page.locator(sel).first().evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(900);
};
const key = async (page, sel, k, n, gap = 60) => {
  await page.locator(sel).first().focus();
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(k);
    await page.waitForTimeout(gap);
  }
};

export const MOMENTS = {
  // A long page of plain text: what this browser and machine cost before any of our own work.
  'control: plain scroll': { path: '/robots.txt', ready: (p) => p.setContent(`<meta name=viewport content="width=device-width"><main>${'<p style="font:16px sans-serif">Plain text to scroll past.</p>'.repeat(300)}</main>`), run: (p) => scrollOver(p, 'main', 0, 0.35, 2500) },
  'intro rain': { path: '/', fresh: true, during: true, run: (p) => p.waitForTimeout(2600) },
  'budget ruler, odometer, pour': { path: '/?budget=1000000', run: async (p) => { await key(p, '.ruler-input', 'ArrowRight', 12); await p.waitForTimeout(700); } },
  'finder scroll': { path: '/?budget=1500000', run: (p) => scrollOver(p, 'main', 0, 0.35, 2500) },
  'row to title': { path: '/?budget=1500000', ready: (p) => see(p, 'tbody .row-link'), run: async (p) => { await p.locator('tbody .row-link a').first().click(); await p.waitForTimeout(700); } },
  'sunset scroll': { path: '/suburb/manly-2095-unit', run: (p) => scrollOver(p, '.suburb-hero-photo', 0, 1.1, 2000) },
  'plate draw-in': { path: '/suburb/blacktown-2148-house_urban', during: true, run: (p) => p.waitForTimeout(2200) },
  'atlas morph': { path: '/insights?budget=1500000', ready: (p) => see(p, '.atlas-canvas'), run: (p) => scrollOver(p, '.atlas-steps', 0, 0.8, 4500) },
  'map zoom story': { path: '/insights?budget=any&s=castle-hill-2154-house_urban', ready: async (p) => { await see(p, '.zoom-story'); await p.waitForTimeout(2500); }, run: (p) => scrollOver(p, '.zoom-story .atlas-steps', 0, 0.8, 4500) },
  'evidence rules': { path: '/insights?budget=1500000#analysis', run: (p) => scrollOver(p, '#analysis', 0, 1, 2500) },
  'paper-cut scroll': { path: '/case-study', run: (p) => scrollOver(p, '.paper-cut', 0, 0.8, 2000) },
  'reading rule': { path: '/method', run: (p) => scrollOver(p, '.nb-body', 0, 0.7, 2500) },
  'pond ripple': { path: '/map?budget=any&s=parramatta-2150-unit', during: true, run: async (p) => { await p.locator('[data-testid=map][data-ready=true]').waitFor(); await p.waitForTimeout(2200); } },
  'explore pan and zoom': { path: '/explore?explore=1&s=parramatta-2150-unit', run: async (p) => { for (const k of ['ArrowRight', 'ArrowDown', '-', '-', 'ArrowLeft', '-', '-', '-', 'ArrowUp', '+', '+', '+', 'ArrowRight', '+', '+']) await key(p, '[data-testid=explore-wall]', k, 1, 90); await p.waitForTimeout(600); } },
  'theme switch': { path: '/shortlist', run: async (p) => { await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => /theme|dark|light/i.test(b.getAttribute('aria-label') ?? ''))?.click()); await p.waitForTimeout(900); } },
  'filter sheet': { path: '/?budget=1500000', phone: true, run: async (p) => { await p.getByRole('button', { name: /^Filters/ }).click(); await p.waitForTimeout(600); } },
  'compare page turn': { path: '/compare?ids=castle-hill-2154-house_urban,blacktown-2148-house_urban,orange-2800-unit', phone: true, ready: (p) => see(p, '.sketch-flip-stage'), run: async (p) => { for (let i = 0; i < 2; i++) { await p.getByRole('button', { name: 'Next' }).click(); await p.waitForTimeout(600); } } },
  'rent vs buy lines': { path: '/rent-vs-buy', ready: async (p) => { const b = p.getByRole('button', { name: 'Change the assumptions' }); if (await b.isVisible()) await b.click(); await p.waitForTimeout(500); }, run: async (p) => { await p.locator('input:visible:not([type=range]):not([type=checkbox]):not([type=radio])').first().fill('1200000', { timeout: 5000 }); await p.waitForTimeout(700); } },
};

const RECORD = () => {
  const w = window;
  w.__f = [];
  w.__l = [];
  w.__cls = 0;
  w.__inp = 0;
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => w.__l.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (w.__cls += e.value))).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && (w.__inp = Math.max(w.__inp, e.duration)))).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch { /* WebKit has none of these. */ }
  let last = 0;
  const tick = (t) => {
    if (last) w.__f.push([t, t - last]);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;

const results = bases.map(() => ({}));
for (const [pname, prof] of Object.entries(PROFILES)) {
  if (pick(onlyP) && !pick(onlyP).includes(pname)) continue;
  const browser = await prof.engine.launch(prof.launch);
  results.forEach((x) => (x[pname] = {}));
  for (const [mname, m] of Object.entries(MOMENTS)) {
    if (pickM(onlyM) && !pickM(onlyM).includes(mname)) continue;
    if (m.phone && !/phone/.test(pname)) continue;
    const all = bases.map(() => []);
    let error = '';
    for (let i = 0; i < RUNS * bases.length; i++) {
      const which = i % bases.length;
      const base = bases[which];
      const runs = all[which];
      const ctx = await browser.newContext({ ...prof.ctx, reducedMotion: 'no-preference' });
      const page = await ctx.newPage();
      try {
        await page.addInitScript(RECORD);
        if (!m.fresh) await page.addInitScript(() => localStorage.setItem('intro-seen', '1'));
        let cdp;
        if (prof.engine === chromium) {
          cdp = await ctx.newCDPSession(page);
          await cdp.send('Performance.enable');
          if (prof.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu });
        }
        const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
        await page.goto(base + m.path, { waitUntil: m.during ? 'commit' : 'load' });
        // A moment that plays on arrival is timed from its first drawn frame, not from the load.
        if (m.during) await page.locator('main h1, .finder-intro').first().waitFor({ state: 'attached', timeout: 30000 });
        else {
          await page.waitForLoadState('networkidle').catch(() => {});
          await page.waitForTimeout(800);
          if (m.ready) await m.ready(page);
        }
        const a = cdp && (await metrics());
        const t0 = await page.evaluate(() => performance.now());
        await m.run(page);
        const r = await page.evaluate((t0) => ({ f: (window.__f ?? []).filter((x) => x[0] > t0).map((x) => x[1]), l: (window.__l ?? []).filter((x) => x[0] >= t0).map((x) => x[1]), cls: window.__cls, inp: window.__inp }), t0);
        const b = cdp && (await metrics());
        runs.push({
          median: median(r.f),
          p95: [...r.f].sort((x, y) => x - y)[Math.floor(r.f.length * 0.95)] ?? 0,
          worst: Math.max(0, ...r.f),
          frames: r.f.length,
          dropped: r.f.reduce((n, d) => n + Math.max(0, Math.round(d / 16.67) - 1), 0),
          ...(cdp ? { long: r.l.length, longest: Math.max(0, ...r.l), layouts: b.LayoutCount - a.LayoutCount, styles: b.RecalcStyleCount - a.RecalcStyleCount, layoutMs: (b.LayoutDuration - a.LayoutDuration) * 1000, styleMs: (b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000, scriptMs: (b.ScriptDuration - a.ScriptDuration) * 1000, cls: r.cls, inp: r.inp } : {}),
        });
      } catch (e) {
        error = String(e.message).split('\n')[0];
      }
      await ctx.close();
    }
    all.forEach((runs, w) => {
      runs.sort((x, y) => x.median - y.median || x.worst - y.worst);
      const mid = runs[Math.floor(runs.length / 2)];
      results[w][pname][mname] = mid ? Object.fromEntries(Object.entries(mid).map(([k, v]) => [k, Math.round(v * 1000) / 1000])) : { error };
      const x = results[w][pname][mname];
      console.log(bases.length > 1 ? `build ${w + 1}` : '', pname.padEnd(18), mname.padEnd(30), x.error ?? `med ${x.median.toFixed(1)} p95 ${x.p95.toFixed(1)} worst ${x.worst.toFixed(0)} drop ${x.dropped}/${x.frames}${'long' in x ? ` long ${x.long} (${x.longest.toFixed(0)}) layout ${x.layouts}/${x.layoutMs.toFixed(0)}ms style ${x.styles}/${x.styleMs.toFixed(0)}ms script ${x.scriptMs.toFixed(0)}ms inp ${x.inp} cls ${x.cls.toFixed(3)}` : ''}`);
      writeFileSync(outs[w], JSON.stringify(results[w], null, 1));
    });
  }
  await browser.close();
}
