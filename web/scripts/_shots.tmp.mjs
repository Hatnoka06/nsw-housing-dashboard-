// node shots.mjs <outdir> <path,...>
import { chromium, webkit } from '@playwright/test';
const [out, list = '/'] = process.argv.slice(2);
const sizes = [['390x844', webkit, 390, 844, true], ['820x1180', webkit, 820, 1180, true], ['1180x820', webkit, 1180, 820, true], ['1440x900', chromium, 1440, 900, false]];
for (const [name, engine, w, h, touch] of sizes) {
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {});
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, reducedMotion: 'reduce', colorScheme: theme });
    await ctx.addInitScript((t) => { localStorage.setItem('theme', t); localStorage.setItem('onboarded', 'true'); }, theme);
    const page = await ctx.newPage();
    for (const path of list.split(',')) {
      await page.goto('http://localhost:4319/' + path); await page.evaluate(() => document.querySelector('[data-id]')?.closest('section')?.scrollIntoView());
      await page.waitForTimeout(1800);
      const slug = path.replace(/[^a-z0-9]+/gi, '_') || 'finder';
      await page.screenshot({ path: `${out}/${slug}-${name}-${theme}.png` });
    }
    await ctx.close();
  }
  await browser.close();
}
