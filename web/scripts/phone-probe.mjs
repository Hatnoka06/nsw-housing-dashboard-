// Quick phone look while working: node scripts/phone-probe.mjs <base> <out-prefix> <path> [screens…]
// Draws a fake iOS status bar by setting --safe-top, which Playwright's WebKit cannot emulate.
import { chromium, devices, webkit } from '@playwright/test';

const [base, out, path, ...ys] = process.argv.slice(2);
const wide = process.env.WIDE;
const browser = await (wide ? chromium : webkit).launch(wide ? { channel: 'chrome' } : {});
const context = await browser.newContext(
  wide
    ? { viewport: { width: Number(wide), height: 900 }, reducedMotion: 'reduce', colorScheme: process.env.DARK ? 'dark' : 'light' }
    : { ...devices['iPhone 15'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: process.env.DARK ? 'dark' : 'light' },
);
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(base + path);
if (process.env.SAFE) await page.addStyleTag({ content: `:root{--safe-top:${process.env.SAFE}px!important}` });
await page.waitForTimeout(3500);
for (const y of ys) {
  await page.evaluate((n) => window.scrollTo(0, n * innerHeight), Number(y));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}-${y}.jpg`, type: 'jpeg', quality: 75 });
}
await browser.close();
