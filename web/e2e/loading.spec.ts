// What each page downloads, and the method page drawing its top before the app starts.
import type { Page } from '@playwright/test';
import { expect, open, test } from './helpers';

function requests(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => seen.push(r.url()));
  return seen;
}
const asked = (seen: string[], pattern: RegExp) => seen.some((url) => pattern.test(url));
const SUBURBS = /\/data\/suburbs\.json/;
const MAPLIBRE = /\/assets\/maplibre-(?!gl-worker)[\w-]+\.js/;

const longParagraph = (page: Page) => page.getByText('Location data: NSW government schools');

test('the method page shows its top without any script', async ({ page }) => {
  await page.route(/\.js$/, (route) => route.abort());
  await page.goto('/method');
  await expect(page.getByRole('heading', { level: 1, name: 'Method and data quality' })).toBeVisible();
  await expect(longParagraph(page)).toBeVisible();
});

test('the app takes over the method page without moving or growing its top', async ({ page, browser, viewport }) => {
  // The static page, as it looks before any script runs.
  const still = await browser.newContext({ javaScriptEnabled: false, viewport, reducedMotion: 'reduce' });
  const before = await still.newPage();
  await before.goto('http://localhost:4319/method');
  await before.evaluate(() => document.fonts.ready);
  const first = (await longParagraph(before).boundingBox())!;
  await still.close();

  await open(page, '/method');
  await expect(page.getByRole('heading', { name: 'Time windows' })).toBeVisible();
  await page.waitForTimeout(600);
  const second = (await longParagraph(page).boundingBox())!;
  // A larger paragraph would count as a new, later largest paint.
  expect(second.width * second.height).toBeLessThanOrEqual(first.width * first.height + 1);
  expect(Math.abs(second.x - first.x)).toBeLessThan(2);
});

test('the largest paint on the method page happens before the app runs', async ({ page, browserName }) => {
  // WebKit re-reports an unchanged paragraph as a new candidate once the app replaces it
  // (same box, measured slightly larger), so this Chromium metric is checked in Chromium.
  test.skip(browserName !== 'chromium', 'largest-contentful-paint is measured in Chromium');
  const SCRIPT_DELAY = 2500;
  // Hold the app back, so a paint made by it cannot be confused with the static one.
  await page.route(/\/assets\/.*\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SCRIPT_DELAY));
    await route.continue();
  });
  await page.addInitScript(() => {
    const seen: number[] = [];
    (window as unknown as { paints: number[] }).paints = seen;
    new PerformanceObserver((list) => seen.push(...list.getEntries().map((e) => e.startTime))).observe({
      type: 'largest-contentful-paint',
      buffered: true,
    });
  });
  await page.goto('/method');
  await expect(page.getByRole('heading', { name: 'Time windows' })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(800);
  const { paints, firstScript } = await page.evaluate(() => ({
    paints: (window as unknown as { paints: number[] }).paints,
    // When the first of the app's files arrived; nothing it draws can be earlier.
    firstScript: Math.min(
      ...(performance.getEntriesByType('resource') as PerformanceResourceTiming[])
        .filter((r) => /\/assets\/.*\.js$/.test(r.name))
        .map((r) => r.responseEnd),
    ),
  }));
  expect(paints.length).toBeGreaterThan(0);
  expect(Math.max(...paints)).toBeLessThan(firstScript);
});

test('the method page asks for the app only after its text is painted', async ({ page }) => {
  await page.goto('/method');
  await expect(page.getByRole('heading', { name: 'Time windows' })).toBeVisible();
  const times = await page.evaluate(
    () =>
      new Promise<{ painted: number; requested: number[] }>((resolve) => {
        new PerformanceObserver((list) =>
          resolve({
            painted: list.getEntries()[0]!.startTime,
            requested: performance
              .getEntriesByType('resource')
              .filter((r) => /\/assets\/.*\.js$/.test(r.name))
              .map((r) => r.startTime),
          }),
        ).observe({ type: 'largest-contentful-paint', buffered: true });
      }),
  );
  expect(times.requested.length).toBeGreaterThan(0);
  expect(Math.min(...times.requested)).toBeGreaterThanOrEqual(times.painted);
});

test('the method page still starts the app when opened in a background tab', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' }));
  await page.goto('/method');
  await expect(page.getByRole('heading', { name: 'Time windows' })).toBeVisible();
});

test('the method page never fetches the suburbs or the map until asked', async ({ page }) => {
  const seen = requests(page);
  await open(page, '/method');
  await expect(page.getByRole('heading', { name: 'Time windows' })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(asked(seen, SUBURBS)).toBe(false);
  expect(asked(seen, MAPLIBRE)).toBe(false);
  expect(asked(seen, /openfreemap/)).toBe(false);

  // The search palette is there, and fetches the data when used.
  await page.getByRole('button', { name: 'Search suburbs' }).click();
  const box = page.getByRole('combobox', { name: 'Search all suburbs by name or postcode' });
  await box.fill('castle hill');
  await page.getByRole('option', { name: /Castle Hill/ }).first().click();
  expect(asked(seen, SUBURBS)).toBe(true);
  await expect(page).toHaveURL(/suburb\/castle-hill-2154/);
});

test('moving from the method page to the Finder loads the data', async ({ page }) => {
  await open(page, '/method');
  await expect(page.getByRole('heading', { name: 'Time windows' })).toBeVisible();
  await page.getByRole('link', { name: 'Finder', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByTestId('live-count')).toContainText('of 3,020 suburbs');
});

test('the Finder does not fetch the map library', async ({ page }) => {
  const seen = requests(page);
  await open(page, '/');
  await expect(page.getByTestId('live-count')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(asked(seen, MAPLIBRE)).toBe(false);
  expect(asked(seen, SUBURBS)).toBe(true);
});

test('the map page preconnects, then fetches the map library and the data', async ({ page }) => {
  const seen = requests(page);
  const html = await (await page.request.get('/map')).text();
  expect(html).not.toMatch(/rel="preload"[^>]*suburbs\.json/);
  await open(page, '/map');
  await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('link[rel="preconnect"][href^="https://tiles.openfreemap.org"]')).toHaveCount(1);
  await expect(page.locator('link[rel="preload"][href$="suburbs.json"]')).toHaveCount(0);
  expect(asked(seen, MAPLIBRE)).toBe(true);
  expect(asked(seen, SUBURBS)).toBe(true);
});

test('reaching the map from another page also preconnects', async ({ page }) => {
  await open(page, '/shortlist');
  await expect(page.locator('link[rel="preconnect"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'map', exact: true }).click();
  await expect(page.locator('link[rel="preconnect"][href^="https://tiles.openfreemap.org"]')).toHaveCount(1);
});
