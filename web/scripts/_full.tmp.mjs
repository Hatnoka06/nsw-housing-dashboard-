import { chromium, webkit } from '@playwright/test';
const [out, path, w, h, theme, eng] = process.argv.slice(2);
const engine = eng === 'webkit' ? webkit : chromium;
const browser = await engine.launch(eng === 'webkit' ? {} : { channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, reducedMotion: 'reduce', hasTouch: eng === 'webkit' });
await ctx.addInitScript((t) => { localStorage.setItem('theme', t); localStorage.setItem('onboarded', 'true'); }, theme);
const page = await ctx.newPage();
await page.goto('http://localhost:4319/' + path);
await page.waitForTimeout(1500);
for (let i = 0; i < 30; i++) { const more = await page.evaluate(() => { const n = document.querySelector('[data-lazy="pending"]'); n?.scrollIntoView({ block: 'center' }); return !!n; }); if (!more) break; await page.waitForTimeout(400); }
await page.waitForTimeout(1000);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${out}/${path || 'finder'}-${w}-${theme}-full.png`, fullPage: true });
await browser.close();
