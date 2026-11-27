// Screenshots of the four main pages at 375, 768 and 1440 px, saved to e2e/screenshots.
import type { Page } from '@playwright/test';
import { drawEverything, expect, open, overflow, seedShortlist, test } from './helpers';

/** Chrome cannot paint more than about 8,000 px in one image, so tall pages are saved in parts. */
const PART = 7600;

async function capture(page: Page, name: string) {
  const { width } = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const parts = Math.ceil(height / PART);
  for (let i = 0; i < parts; i++) {
    await page.screenshot({
      path: `e2e/screenshots/${name}${parts > 1 ? `-part${i + 1}` : ''}.png`,
      fullPage: true,
      clip: { x: 0, y: i * PART, width, height: Math.min(PART, height - i * PART) },
    });
  }
}

const PAGES: [string, string][] = [
  ['finder', '/?budget=1500000&type=both&goal=invest'],
  ['insights', '/insights?budget=1500000'],
  ['map', '/map?budget=1500000'],
  ['shortlist', '/shortlist'],
];

for (const [name, path] of PAGES) {
  test(`screenshot ${name}`, async ({ page }) => {
    await seedShortlist(page);
    await open(page, path);
    await drawEverything(page);
    if (name === 'map') await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true');
    await page.waitForTimeout(600);
    const width = page.viewportSize()!.width;
    await capture(page, `${name}-${width}`);
    await page.screenshot({ path: `e2e/screenshots/${name}-${width}-top.png` });
    expect((await overflow(page)).extra).toBe(0);
  });
}

test('screenshot dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, '/insights?budget=1500000');
  await drawEverything(page);
  await page.waitForTimeout(600);
  await capture(page, `insights-${page.viewportSize()!.width}-dark`);
});
