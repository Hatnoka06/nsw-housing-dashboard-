// Page turns, the row-to-title morph and Back, quick back and forward, sheet drags, and leaks.
//   [DEV=1] node scripts/nav-check.mjs <base-url>   (DEV=1 with the dev server also counts leaked triggers and idle frames)
import { chromium, devices, webkit } from '@playwright/test';
const base = process.argv[2];
let bad = 0;
const check = (who, what, ok, got = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', who.padEnd(8), what, got);
};
for (const [who, engine, launch, ctx] of [
  ['desktop', chromium, { channel: 'chrome' }, { viewport: { width: 1280, height: 800 } }],
  ['iphone', webkit, {}, devices['iPhone 15']],
  ['ipad', webkit, {}, devices['iPad Pro 11']],
]) {
  const browser = await engine.launch(launch);
  const context = await browser.newContext({ ...ctx, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => {
    localStorage.setItem('intro-seen', '1');
    window.__vt = [];
    const start = Document.prototype.startViewTransition;
    if (!start) return;
    Document.prototype.startViewTransition = function (cb) {
      const named = () => [...document.querySelectorAll('*')].filter((n) => getComputedStyle(n).viewTransitionName === 'suburb-name').length;
      const rec = { before: named(), t: performance.now() };
      window.__vt.push(rec);
      const turn = start.call(this, () => {
        cb();
        rec.after = named();
      });
      turn.finished.then(() => (rec.ms = Math.round(performance.now() - rec.t)));
      return turn;
    };
  });
  const last = () => page.evaluate(() => window.__vt.at(-1));
  const path = () => page.evaluate(() => location.pathname);
  await page.goto(`${base}/?budget=1500000`);
  const link = page.locator('tbody .row-link a[data-row-name]').nth(4);
  await link.waitFor();
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  // Playwright may scroll to reach the link, so note the position at the click itself.
  await page.evaluate(() => addEventListener('click', () => (window.__y = document.querySelectorAll('tbody .row-link a[data-row-name]')[4].getBoundingClientRect().top), { capture: true }));
  const name = await link.innerText();
  await link.click();
  const y = await page.evaluate(() => window.__y);
  await page.waitForTimeout(1200);
  let v = await last();
  check(who, 'row to title: one name before, one after', v?.before === 1 && v?.after === 1, JSON.stringify(v));
  check(who, 'the suburb page starts at the top', (await page.evaluate(() => scrollY)) === 0);
  await page.goBack();
  await page.waitForTimeout(1200);
  v = await last();
  check(who, 'Back reverses the morph', v?.before === 1 && v?.after === 1, JSON.stringify(v));
  // Where the row stands on the screen, not scrollY: the line above the list can differ in height once a suburb is chosen.
  const back = await link.evaluate((n) => n.getBoundingClientRect().top);
  check(who, 'Back returns the row to the same place on the screen', Math.abs(back - y) < 4, `${y} -> ${back}`);
  check(who, 'the same row is on screen', await page.locator('tbody .row-link a[data-row-name]', { hasText: name }).first().isVisible());
  // Quick back and forward, faster than a turn.
  for (const go of ['goForward', 'goBack', 'goForward', 'goBack', 'goForward']) {
    await page[go]({ waitUntil: 'commit' }).catch(() => {});
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1200);
  const h1 = await page.locator('main h1').first().innerText();
  check(who, 'quick back and forward ends on the right page', (await path()).startsWith('/suburb/') && h1.includes(name.split(',')[0]), h1);
  // Leaks: visit the scroll-driven pages again and again.
  const cdp = engine === chromium ? await context.newCDPSession(page) : null;
  const count = async () => {
    if (!cdp) return 0;
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  };
  const visit = async (to) => {
    await page.evaluate((to) => {
      history.pushState({ key: Math.random().toString(36), idx: 0 }, '', to);
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    }, to);
    await page.waitForTimeout(350);
  };
  const round = async () => {
    for (const to of ['/case-study', '/method', '/suburb/manly-2095-unit', '/insights', '/']) await visit(to);
  };
  await round();
  await page.waitForTimeout(1500);
  const h0 = await count();
  for (let i = 0; i < 4; i++) await round();
  await page.waitForTimeout(1500);
  const h1After = await count();
  if (cdp) check(who, 'memory is steady after 20 more pages', h1After < h0 * 1.25, `${(h0 / 1e6).toFixed(1)} -> ${(h1After / 1e6).toFixed(1)} MB`);
  // Only the dev server can hand over the module itself.
  if (process.env.DEV) {
    const left = await page.evaluate(async () => {
      const raf = window.requestAnimationFrame;
      let frames = 0;
      window.requestAnimationFrame = (f) => (frames++, raf(f));
      await new Promise((r) => setTimeout(r, 1000));
      return [await (await import('/src/lib/scrollKit.ts')).liveTriggers(), frames];
    });
    check(who, 'no scroll triggers left on the Finder, and no frames drawn at rest', left[0] === 0 && left[1] === 0, left.join(', '));
  }
  if (who === 'iphone') {
    await page.goto(`${base}/?budget=1500000`);
    await page.getByRole('button', { name: /^Filters/ }).click();
    await page.waitForTimeout(500);
    const grip = page.locator('dialog[open] .drawer-grip');
    const box = await grip.boundingBox();
    const [x, y0] = [box.x + 120, box.y + 20];
    const send = (type, dy) => grip.evaluate((n, [type, x, y]) => n.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y })), [type, x, y0 + dy]);
    await page.evaluate(() => (Element.prototype.setPointerCapture = () => {}));
    await send('pointerdown', 0);
    for (const dy of [10, 30, 60]) { await send('pointermove', dy); await page.waitForTimeout(40); }
    const at = (await grip.boundingBox()).y - box.y;
    check(who, 'the sheet follows the finger 1:1', Math.abs(at - 60) < 1, `${at}px for 60px`);
    await page.waitForTimeout(100);
    await send('pointermove', 60);
    await send('pointerup', 60);
    await page.waitForTimeout(700);
    check(who, 'a short pull springs back', Math.abs((await grip.boundingBox()).y - box.y) < 1);
    await send('pointerdown', 0);
    for (const dy of [100, 300, 500]) { await send('pointermove', dy); await page.waitForTimeout(40); }
    await send('pointerup', 500);
    await page.waitForTimeout(500);
    check(who, 'a long pull closes it', (await page.locator('dialog[open]').count()) === 0);
    await page.getByRole('button', { name: /^Filters/ }).click();
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    check(who, 'Escape closes it, and it opens again', (await page.locator('dialog[open]').count()) === 0);
  }
  check(who, 'no errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
}
process.exit(bad ? 1 : 0);
