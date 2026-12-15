// Behaviour that only a real browser can show: acceptance criteria 5 and 7 to 10.
import { statSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { drawEverything, expect, open, seedShortlist, smallTargets, test } from './helpers';

const UNPLACED = (JSON.parse(readFileSync('public/data/suburbs.json', 'utf8')) as { lat: number | null }[]).filter(
  (r) => r.lat === null,
).length;

const countText = (page: Page) => page.getByTestId('live-count').innerText();
const count = async (page: Page) => Number((await countText(page)).split(' of ')[0]!.replace(/,/g, ''));
const takeaways = (page: Page) => page.getByTestId('takeaway').allInnerTexts();

const CHARTS = [
  'Where is my budget going?',
  'Where is the best return?',
  'Is it cheaper to rent or buy here?',
  'How do areas compare?',
  'House or unit?',
  'How much can I trust it?',
  'Highest gross yield (before costs)',
  'Highest resale gain',
  'Most room under budget',
  'Highest combined score',
  // Addendum 4, charts 1–4 (P9).
  'Price against rent, with yield lines',
  'Yield or growth? The best of both',
  'Small samples swing wildly',
  'How far you go for your budget',
];

test('postcode label, price basis tooltip and share warning', async ({ page, isMobile }) => {
  await open(page, '/suburb/castle-hill-2154-house_urban');
  await expect(page.getByTestId('postcode-note')).toHaveCount(2);
  await expect(page.getByTestId('share-warning')).toHaveCount(0);
  const basis = page.getByRole('button', { name: /n=381 . 12m basis/ });
  if (isMobile) await basis.tap();
  else await basis.hover();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Price basis 12m' }).first()).toBeVisible();
  const rows = JSON.parse(readFileSync('public/data/suburbs.json', 'utf8')) as { id: string; share_low: boolean | null; low_sample_price: boolean }[];
  const split = rows.find((r) => r.share_low === true && !r.low_sample_price)!;
  await open(page, `/suburb/${split.id}`);
  await expect(page.getByTestId('share-warning').first()).toBeVisible();
  await page.screenshot({ path: `e2e/screenshots/share-warning-${page.viewportSize()!.width}.png`, fullPage: true });
});

test('small comparison groups show a rank and flagged price changes show low reliability', async ({ page }) => {
  // Castle Hill houses: The Hills has few house suburbs, NSW has many.
  await open(page, '/suburb/castle-hill-2154-house_urban');
  const compare = page.locator('section[aria-labelledby="compare-title"]');
  const [nsw, council] = [compare.getByTestId('position').nth(0), compare.getByTestId('position').nth(1)];
  await expect(nsw).toContainText(/percentile of [\d,]+/);
  await expect(council).toContainText(/The Hills\s*Ranked \d+ of \d+/);
  await expect(council).not.toContainText('percentile');
  await compare.screenshot({ path: `e2e/screenshots/compare-rank-${page.viewportSize()!.width}.png` });

  const rows = JSON.parse(readFileSync('public/data/suburbs.json', 'utf8')) as {
    id: string;
    n_growth: number | null;
    unstable_growth: boolean | null;
    mix_shift: boolean | null;
  }[];
  // A large sample, so only the warning can explain the low level.
  const flagged = rows.find((r) => (r.unstable_growth === true || r.mix_shift === true) && (r.n_growth ?? 0) >= 100)!;
  await open(page, `/suburb/${flagged.id}`);
  const change = page.locator('section:not(.chapter)', { has: page.getByRole('heading', { name: /^Median price change/ }) });
  await expect(change).toContainText('Low reliability');
  await expect(change).toContainText(flagged.unstable_growth ? 'Unstable growth' : 'Mix shift');
  await change.screenshot({ path: `e2e/screenshots/change-low-${page.viewportSize()!.width}.png` });
});

test.describe('desktop', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'mouse layout'));

  test('acceptance 5: a copied Finder URL restores inputs and results', async ({ page, context }) => {
    await open(page, '/?budget=900000&type=house&goal=invest&lga=Newcastle&lga=Lake+Macquarie&sort=price&page=2&miny=3');
    const rows = () => page.locator('tr[data-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
    await expect(page.locator('tr[data-id]').first()).toBeVisible();
    const first = await rows();
    const copy = await context.newPage();
    await open(copy, page.url());
    await expect(copy.locator('tr[data-id]').first()).toBeVisible();
    expect(await copy.locator('tr[data-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))).toEqual(first);
    await expect(copy.locator('#budget')).toHaveValue('900000');
    await expect(copy.getByRole('button', { name: 'Invest', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('acceptance 7: seven chart groups, all updating without a reload', async ({ page }) => {
    await open(page, '/insights');
    await drawEverything(page);
    for (const title of CHARTS) await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.locator('[data-kpi]')).toHaveCount(5);
    await expect(page.locator('svg[data-chart]')).toHaveCount(15);
    await page.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));
    const before = await takeaways(page);
    const kpiBefore = await page.locator('[data-kpi="price"]').innerText();
    await page.locator('#budget').fill('900000');
    await page.locator('#budget').press('Enter');
    await expect(page.locator('[data-kpi="price"]')).not.toHaveText(kpiBefore, { useInnerText: true });
    await expect.poll(async () => (await takeaways(page)).filter((t, i) => t !== before[i]).length).toBeGreaterThanOrEqual(8);
    expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
    // A vertical SVG line has no width, so check it is drawn and labelled rather than "visible".
    await expect(page.getByTestId('budget-line')).toBeAttached();
    await expect(page.getByText('Budget $900,000', { exact: true })).toBeVisible();
  });

  test('acceptance 8: Simple and Advanced share the URL; a zero result is explained', async ({ page }) => {
    await open(page, '/insights');
    await expect(page.getByLabel('Price range, $: minimum')).toHaveCount(0);
    await page.getByRole('button', { name: 'Advanced', exact: true }).click();
    await page.getByLabel('Gross yield, % (before costs): minimum').fill('4');
    await page.getByLabel('Gross yield, % (before costs): minimum').press('Enter');
    await expect(page).toHaveURL(/miny=4/);
    await page.getByRole('button', { name: 'Simple', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove filter: Gross yield at least 4%' })).toBeVisible();
    // The mode is remembered; the filters live in the URL.
    await page.getByRole('button', { name: 'Advanced', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Advanced', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('Gross yield, % (before costs): minimum').fill('50');
    await page.getByLabel('Gross yield, % (before costs): minimum').press('Enter');
    await expect(page.getByTestId('zero-result')).toContainText('Gross yield at least 50%');
    await expect(page.getByTestId('live-count')).toHaveText('0 of 3,020 suburbs');
    await page.getByRole('button', { name: 'Remove that filter' }).click();
    await expect.poll(() => count(page)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page).not.toHaveURL(/miny/);
  });

  test('saved filters are stored and re-applied', async ({ page }) => {
    await open(page, '/?budget=700000&type=unit');
    await page.getByText(/Saved filters/).click();
    await page.getByLabel('Name for the saved filters').fill('Small units');
    await page.getByRole('button', { name: 'Save current' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page).toHaveURL(/budget=1500000/);
    await page.reload();
    await page.getByText(/Saved filters/).click();
    await page.getByRole('button', { name: 'Small units', exact: true }).click();
    await expect(page).toHaveURL(/budget=700000&type=unit/);
  });

  test('dragging on the scatter filters the KPIs, charts, table and map', async ({ page }) => {
    await open(page, '/insights?budget=any');
    await drawEverything(page);
    const chart = page.locator('svg[data-chart]', { has: page.locator('[data-point]') });
    await expect(chart).toBeVisible();
    await chart.scrollIntoViewIfNeeded();
    const before = await count(page);
    const box = (await chart.boundingBox())!;
    // Start on an empty part of the plot and drag across the middle.
    await page.mouse.move(box.x + box.width * 0.8, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.75, { steps: 8 });
    await page.mouse.up();
    await expect(page).toHaveURL(/sel=/);
    await expect.poll(() => count(page)).toBeLessThan(before);
    const selected = await count(page);
    await expect(page.locator('[data-kpi="count"]')).toContainText(`n=${selected.toLocaleString('en-AU')}`);
    await expect(page.getByRole('heading', { name: `Suburbs in the selection (${selected.toLocaleString('en-AU')})` })).toBeVisible();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Map' }).click();
    await expect(page).toHaveURL(/\/map\?.*sel=/);
    // The map highlights the same suburbs, less any of them that have no position.
    const title = await page.getByRole('heading', { name: /in the chart selection/ }).innerText();
    const mapped = Number(/([\d,]+) in the chart selection/.exec(title)![1]!.replace(/,/g, ''));
    expect(mapped).toBeLessThanOrEqual(selected);
    expect(mapped).toBeGreaterThanOrEqual(selected - UNPLACED);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Finder' }).click();
    await expect(page).toHaveURL(/sel=/);
    await expect.poll(() => count(page)).toBe(selected);
  });

  test('a donut slice filters the page and a chart exports as PNG', async ({ page }) => {
    await open(page, '/insights');
    await drawEverything(page);
    await page.getByRole('heading', { name: 'What is in view' }).scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: /^Unit \d/ }).click();
    await expect(page).toHaveURL(/type=unit/);
    await expect
      .poll(async () => {
        const donut = Number((await page.getByTestId('donut-total').textContent())?.replace(/,/g, ''));
        return donut === (await count(page)) && donut < 1000;
      })
      .toBe(true);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download Where is my budget going? as PNG' }).click();
    const file = await (await download).path();
    expect(statSync(file).size).toBeGreaterThan(10_000);
    expect(readFileSync(file).subarray(1, 4).toString()).toBe('PNG');
    await (await download).saveAs('e2e/screenshots/export-price-ladder.png');
  });

  test('the map opens a card from a row, with layers and the station picker', async ({ page }) => {
    await open(page, '/map?budget=any');
    await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true');
    for (const layer of ['Stations', 'Public hospital sites', 'Government schools']) {
      await page.getByRole('button', { name: layer, exact: true }).click();
    }
    await page.getByText('Near transport and services').click();
    await page.getByLabel('Near this station').click();
    await expect(page.locator('datalist option')).not.toHaveCount(0);
    await page.getByLabel('Near this station').fill('Castle Hill');
    await expect(page).toHaveURL(/near=Castle\+Hill/);
    await expect.poll(() => count(page)).toBeLessThan(60);
    await page.getByRole('button', { name: 'Show data table' }).click();
    await page.getByRole('region', { name: 'Suburbs on the map' }).getByRole('button', { name: 'Show' }).first().click();
    const card = page.getByTestId('map-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Typical price');
    await expect(card).toContainText('Annual resale gain');
    await card.getByRole('button', { name: 'Add to shortlist' }).click();
    await expect(page.getByRole('button', { name: 'Shortlist, 1 suburbs' })).toBeVisible();
    await page.screenshot({ path: 'e2e/screenshots/map-1440-popup.png' });
    await card.getByRole('link', { name: 'Open suburb' }).click();
    await expect(page.getByTestId('mini-map')).toBeAttached({ timeout: 20_000 }).catch(async () => {
      await page.locator('#nearby-title').scrollIntoViewIfNeeded();
      await expect(page.getByTestId('mini-map')).toBeVisible();
    });
  });

  test('clicking the map itself opens a card', async ({ page }) => {
    await open(page, '/map?budget=any&q=broken+hill&type=house');
    await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true');
    await page.getByRole('button', { name: 'Fit to results' }).click();
    await page.getByTestId('map').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(1500);
    const box = (await page.getByTestId('map').boundingBox())!;
    // A single result is centred after fitting.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId('map-card')).toContainText('Broken Hill');
  });

  test('the shortlist holds six and prints a summary', async ({ page }) => {
    await seedShortlist(page);
    await open(page, '/shortlist');
    await expect(page.getByTestId('print-summary')).toBeHidden();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('print-summary')).toBeVisible();
    await expect(page.getByTestId('print-summary')).toContainText('Not financial advice');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
    await page.pdf({ path: 'e2e/screenshots/shortlist-summary.pdf', preferCSSPageSize: true });
    expect(statSync('e2e/screenshots/shortlist-summary.pdf').size).toBeGreaterThan(10_000);
  });

  test('keyboard: search shortcut, table rows and compare', async ({ page }) => {
    await open(page, '/');
    await page.keyboard.press('/');
    await expect(page.getByRole('combobox')).toBeFocused();
    await page.keyboard.type('castle hill');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/suburb\/castle-hill-2154/);
    await page.goBack();
    const row = page.locator('tr[data-id]').first();
    await row.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    // The compare tray in the top bar carries the selection (Lotline P5 replaced the sticky bar).
    await expect(page.getByRole('button', { name: 'Compare, 2 suburbs' })).toBeVisible();
  });

  test('first screen JavaScript stays under 250 KB compressed', async ({ page }) => {
    const sizes: [string, number][] = [];
    page.on('requestfinished', async (request) => {
      if (!/\.js$/.test(new URL(request.url()).pathname)) return;
      const s = await request.sizes();
      sizes.push([new URL(request.url()).pathname, s.responseBodySize]);
    });
    await open(page, '/');
    await expect(page.locator('tr[data-id]').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    const total = sizes.reduce((a, [, n]) => a + n, 0);
    console.log(`First screen JavaScript: ${(total / 1024).toFixed(1)} KB in ${sizes.length} files`);
    expect(total).toBeLessThan(250 * 1024);
  });
});

test.describe('phone', () => {
  test.beforeEach(({ viewport }) => test.skip((viewport?.width ?? 0) >= 640, 'phone layout'));

  test('acceptance 10: bottom tab bar and filters as a bottom sheet', async ({ page }) => {
    await open(page, '/');
    const tabs = page.getByTestId('bottom-tabs');
    await expect(tabs).toBeVisible();
    for (const name of ['Finder', 'Insights', 'Map', 'Shortlist', 'More']) await expect(tabs.getByText(name)).toBeVisible();
    await expect(page.locator('aside nav')).toBeHidden();
    await expect(page.locator('#budget')).toHaveCount(0);

    await page.getByRole('button', { name: 'Filters (1)' }).tap();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
    await sheet.locator('#budget').fill('800000');
    await sheet.locator('#budget').blur();
    // Nothing changes until the sheet's button, which says what the draft would show.
    await expect(page).not.toHaveURL(/budget=800000/);
    await sheet.getByRole('button', { name: /^Show [\d,]+ suburbs$/ }).tap();
    await expect(page).toHaveURL(/budget=800000/);
    await page.getByRole('button', { name: /^Filters/ }).tap();
    await sheet.getByRole('button', { name: 'Reset' }).tap();
    await sheet.getByRole('button', { name: /^Show [\d,]+ suburbs$/ }).tap();
    await expect(page).toHaveURL(/budget=1500000/);

    await tabs.getByRole('button', { name: 'More' }).tap();
    await page.getByRole('dialog', { name: 'More' }).getByRole('link', { name: 'Compare' }).tap();
    await expect(page).toHaveURL(/\/compare/);
  });

  test('acceptance 10: every chart can be used by touch', async ({ page }) => {
    await open(page, '/insights');
    await drawEverything(page);
    const card = page.getByTestId('tap-card');
    const close = () => card.getByRole('button', { name: 'Close details' }).tap();
    const tapAndCheck = async (selector: string, expected: RegExp) => {
      const target = page.locator(selector).first();
      await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await target.tap({ force: true });
      await expect(card).toContainText(expected);
      await close();
    };
    await tapAndCheck('[data-bin]', /Median typical price/);
    // The donut is a ring: tap the middle of the house arc, not the hole.
    const ring = page.locator('[data-slice="house_urban"]');
    await ring.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const at = await ring.evaluate((el) => {
      const circle = el as SVGCircleElement;
      const box = circle.ownerSVGElement!.getBoundingClientRect();
      const radius = circle.r.baseVal.value;
      const length = parseFloat(circle.getAttribute('stroke-dasharray')!);
      const angle = -Math.PI / 2 + length / 2 / radius;
      return { x: box.x + 110 + radius * Math.cos(angle), y: box.y + 110 + radius * Math.sin(angle) };
    });
    await page.touchscreen.tap(at.x, at.y);
    await expect(card).toContainText(/Show only house suburbs/);
    await close();
    await tapAndCheck('svg[data-chart] a[href^="/rent-vs-buy"]', /Open rent vs buy/);
    await tapAndCheck('[data-lga]', /Filter to /);
    await tapAndCheck('[data-share="high"]', /100 or more/);
    await tapAndCheck('[data-testid="top-lists"] svg[data-chart] a', /Open suburb/);
    // The dot plot rows.
    const pair = page.locator('section', { has: page.getByRole('heading', { name: 'House or unit?' }) }).locator('svg[data-chart] > g').nth(1);
    await pair.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await pair.tap({ force: true });
    await expect(card).toContainText('Median yield');
    await close();
    // Scatter: a quadrant chip selects an area, and tapping a bubble shows its facts.
    const point = page.locator('[data-point]').nth(5);
    await point.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await point.tap({ force: true });
    await expect(card).toContainText(/Typical price.*Gross yield.*Annual resale gain/s);
    await close();
    const before = await count(page);
    await page.getByRole('button', { name: /^High yield and high gain \(/ }).tap();
    await expect(page).toHaveURL(/sel=/);
    await expect.poll(() => count(page)).toBeLessThan(before);
    await expect(page.getByRole('button', { name: /^Clear selection/ })).toBeVisible();
  });

  for (const [name, path] of [
    ['Finder', '/'],
    ['Insights', '/insights'],
    ['Map', '/map'],
    ['Shortlist', '/shortlist'],
    ['Compare', '/compare?ids=castle-hill-2154-house_urban,castle-hill-2154-unit'],
    ['Suburb', '/suburb/castle-hill-2154-house_urban'],
    ['Rent versus buy', '/rent-vs-buy'],
  ] as const) {
    test(`touch targets are at least 44 px on ${name}`, async ({ page }) => {
      await seedShortlist(page);
      await open(page, path);
      await drawEverything(page);
      expect(await smallTargets(page)).toEqual([]);
    });
  }

  test('touch targets are at least 44 px in the filter sheet', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('button', { name: /^Filters/ }).tap();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await sheet.getByRole('button', { name: 'Advanced' }).tap();
    await sheet.getByText('Near transport and services').tap();
    expect(await smallTargets(page, 'dialog[open]')).toEqual([]);
  });

  test('compare swipes sideways with the measure column fixed', async ({ page }) => {
    await open(page, '/compare?ids=castle-hill-2154-house_urban,blacktown-2148-house_urban,orange-2800-unit,dubbo-2830-unit');
    const swipe = page.getByTestId('compare-swipe');
    expect(await swipe.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    const head = swipe.locator('tbody th').first();
    const x = (await head.boundingBox())!.x;
    await swipe.evaluate((el) => (el.scrollLeft = 200));
    expect(Math.abs((await head.boundingBox())!.x - x)).toBeLessThan(2);
  });
});
