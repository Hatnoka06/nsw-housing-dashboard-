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

test('map: yield × gain key, value hotspots and the within-10-km panel after the ripple', async ({ page }) => {
  await open(page, '/map?budget=any&s=parramatta-2150-unit');
  await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true');
  await page.getByRole('button', { name: 'Yield × gain', exact: true }).click();
  const key = page.getByRole('table', { name: 'Suburbs in each yield and gain band' });
  await expect(key).toBeVisible();
  await expect(key.locator('td')).toHaveCount(9);
  await page.getByRole('button', { name: 'Value hotspots', exact: true }).click();
  await expect(page.getByTestId('hotspot-key')).toContainText(/Value hotspot \(\d+ here\)/);
  await expect(page.getByTestId('ripple')).toBeAttached();
  const panel = page.getByTestId('within-panel');
  await expect(panel).toContainText('Within 10 km of Parramatta');
  await expect(panel.locator('tbody tr').first()).toBeVisible();
  await expect(panel).toContainText('Gross yield, before costs');
});

test('insights: the map zoom story runs from NSW to the current suburb', async ({ page }) => {
  await open(page, '/insights?budget=any&s=castle-hill-2154-house_urban');
  await expect(page.getByRole('link', { name: 'Skip to the charts' })).toHaveAttribute('href', '#analysis');
  const map = page.getByTestId('zoom-map');
  await map.scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'Castle Hill (houses)', level: 3 })).toBeAttached();
  // Read on, as a reader scrolls, until the last step takes over (the trigger line differs by device).
  await expect
    .poll(async () => {
      await page.evaluate(() => window.scrollBy(0, 240));
      return map.getAttribute('data-step');
    }, { timeout: 20_000 })
    .toBe('suburb');
  await expect(map).toHaveAttribute('aria-label', /typical price \$[\d.,]+[MK]?, from [\d,]+ sales/);
});

test('peel the corner: Enter lifts the method note, Escape folds it back', async ({ page }) => {
  await open(page, '/insights?budget=any');
  const plate = page.getByRole('region', { name: 'Key figures' });
  const corner = plate.getByRole('button', { name: 'Method note for the key figures' });
  await corner.focus();
  await page.keyboard.press('Enter');
  await expect(corner).toHaveAttribute('aria-expanded', 'true');
  const note = plate.locator('.peel-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Gross yield = 52 × weekly rent ÷ price, before costs.');
  await note.getByRole('button', { name: 'Fold it back' }).focus();
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
  await expect(corner).toBeFocused();
});

test('case study: paper-cut hero, analysis shots and the 404 survey', async ({ page }) => {
  await open(page, '/case-study');
  await expect(page.getByRole('heading', { level: 1, name: /Lotline: screening NSW suburbs/ })).toBeVisible();
  await expect(page.locator('.pc-plane')).not.toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Analysis', level: 2 })).toBeAttached();
  await open(page, '/no-such-parcel');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("This parcel hasn't been surveyed.");
  await expect(page.getByRole('link', { name: 'Go to the Finder', exact: true })).toBeVisible();
});
