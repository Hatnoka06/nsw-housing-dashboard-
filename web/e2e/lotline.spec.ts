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

test('rent vs buy: answer first, break-even peg, scrub the years and what would flip it', async ({ page }) => {
  await page.goto('/rent-vs-buy?suburb=parramatta-2150-unit');
  await expect(page.getByRole('heading', { level: 1, name: 'Rent or buy?' })).toBeVisible();
  await expect(page.getByText(/comes out \$[\d,]+ ahead on/)).toBeVisible();
  const lines = page.locator('#lines');
  await expect(lines.getByTestId('takeaway')).toContainText(/After \d+ years (buying|renting) is \$[\d,]+ ahead/);
  await expect(lines.locator('.rvb-peg')).toHaveCount(1);
  const scrub = page.getByRole('slider', { name: 'Scrub the years' });
  await scrub.focus();
  await scrub.press('Home');
  await scrub.press('ArrowRight');
  await scrub.press('ArrowRight');
  await expect(scrub).toHaveAttribute('aria-valuetext', /^Year 2: /);
  await expect(page.getByTestId('scrub-text')).toHaveText(/^Year 2: /);
  const flip = page.locator('#flip');
  await expect(flip.getByTestId('takeaway')).toContainText('For Parramatta at $610,000 and $700 a week');
  // At the break-even year the result is close to a tie, so one step must flip it and be named.
  await page.goto('/rent-vs-buy?suburb=parramatta-2150-unit&h=4');
  await expect(page.locator('#flip').getByTestId('takeaway')).toContainText(/would flip it/);
  await expect(page.locator('#flip svg[data-chart]')).toContainText('flips it');
});
