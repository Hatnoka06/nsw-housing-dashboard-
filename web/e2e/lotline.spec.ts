// Lotline pages: the Suburb page (P6) and Compare (P7).
import { drawEverything, expect, open, test } from './helpers';

const FOUR = '/compare?ids=castle-hill-2154-house_urban,blacktown-2148-house_urban,orange-2800-unit,dubbo-2830-unit';

test('suburb: fingerprint verdict, neighbours, waterfall and the running head', async ({ page }) => {
  await open(page, '/suburb/parramatta-2150-unit');
  await drawEverything(page);
  await expect(page.getByText(/^Cheaper than \d+% of NSW unit suburbs \(n=[\d,]+\)/)).toBeVisible();
  await expect(page.getByText(/typical price is .* the median of [\d,]+ unit suburbs within 10 km|close to the median/)).toBeVisible();
  await expect(page.getByText(/Illustrative: placeholder rates/)).toBeVisible();
  const head = page.getByRole('navigation', { name: /Sections of Parramatta/ });
  await expect(head).toContainText('n=');
  await head.getByRole('link', { name: 'Costs' }).click();
  await expect(head.getByRole('link', { name: 'Costs' })).toHaveAttribute('aria-current', 'location');
});

test('suburb: a rural-centroid suburb says why there are no neighbours', async ({ page }) => {
  await open(page, '/suburb/goulburn-2580-house_urban');
  await drawEverything(page);
  await expect(page.getByText(/placed at a rural centroid/).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'House or unit here?' })).toBeVisible();
});

test('compare: dots, explanation, difference from A and trace over', async ({ page }) => {
  await open(page, FOUR);
  await drawEverything(page);
  await expect(page.getByText(/D \(Dubbo\) is the cheapest/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Difference from A Castle Hill/ })).toBeVisible();
  await page.getByRole('button', { name: 'Trace over A' }).click();
  await expect(page.getByText(/Traced over, Blacktown:/)).toBeVisible();
  await page.getByRole('button', { name: 'Lift the tracing' }).click();
  await expect(page.getByText(/Traced over/)).toHaveCount(0);
});

test('compare: pages flip on narrow screens and spread on wide ones', async ({ page }) => {
  await open(page, FOUR);
  const wide = page.viewportSize()!.width >= 1180;
  if (wide) {
    await expect(page.locator('.sketch-spread .sketch-page')).toHaveCount(4);
  } else {
    const flip = page.getByRole('region', { name: 'Suburbs, one page at a time' });
    await expect(flip.getByRole('article')).toHaveAttribute('aria-label', 'A: Castle Hill');
    await flip.getByRole('button', { name: 'Next' }).click();
    await expect(flip.getByRole('article')).toHaveAttribute('aria-label', 'B: Blacktown');
    await flip.getByRole('button', { name: /Show D/ }).click();
    await expect(flip.getByRole('article')).toHaveAttribute('aria-label', 'D: Dubbo');
  }
});
