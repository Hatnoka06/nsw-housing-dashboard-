// Before/after screenshots for docs/design-lab/phone-fix. Usage: node scripts/phone-fix-shots.mjs <base-url> <before|after> [page,page]
// Phone = WebKit iPhone 15 (390 wide); desktop = Chrome at 1440.
import { chromium, devices, webkit } from '@playwright/test';

const [base, set, only] = process.argv.slice(2);
const pages = {
  finder: '/',
  suburb: '/suburb/blacktown-2148-house_urban',
  insights: '/insights',
  map: '/map',
  compare: '/compare',
  rvb: '/rent-vs-buy',
  shortlist: '/shortlist',
  method: '/method',
  'case-study': '/case-study',
};
const ids = process.env.IDS ?? '';
const targets = [
  ['390', webkit, { ...devices['iPhone 15'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }],
  ['1440', chromium, { viewport: { width: 1440, height: 900 } }],
];
for (const [width, engine, options] of targets) {
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {});
  const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const [name, path] of Object.entries(pages)) {
    if (only && !only.split(',').includes(name)) continue;
    await page.goto(base + path + (name === 'compare' && ids ? `?ids=${ids}` : ''), { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    for (const [i, y] of [0, 0.9, 2].entries()) {
      await page.evaluate((top) => window.scrollTo(0, top * innerHeight), y);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `docs/design-lab/phone-fix/${set}/${name}-${width}-${i + 1}.jpg`, type: 'jpeg', quality: 72 });
    }
  }
  await browser.close();
}
