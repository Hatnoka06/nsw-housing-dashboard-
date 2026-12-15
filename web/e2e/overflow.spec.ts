// The build fails if any page can be scrolled sideways on a 375 px screen (@overflow), or at
// any width from a small phone to a wide desktop (@overflow sweep).
import { drawEverything, expect, open, overflow, seedShortlist, test } from './helpers';

const PAGES: [string, string][] = [
  ['Finder', '/'],
  ['Finder with every row type', '/?budget=any&type=both&rural=1&low=1&prestige=1&suspect=1'],
  ['Insights', '/insights'],
  ['Map', '/map'],
  ['Shortlist', '/shortlist'],
  ['Compare', '/compare?ids=castle-hill-2154-house_urban,blacktown-2148-house_urban,orange-2800-unit,dubbo-2830-unit'],
  ['Suburb', '/suburb/castle-hill-2154-house_urban'],
  ['Rural suburb', '/suburb/kenthurst-2156-rural_house'],
  ['Rent versus buy', '/rent-vs-buy?suburb=castle-hill-2154-house_urban'],
  ['Method', '/method'],
  ['Case study', '/case-study'],
  ['Empty result', '/insights?miny=50'],
  ['Not found', '/nope'],
];

for (const [name, path] of PAGES) {
  test(`@overflow ${name} has no horizontal overflow`, async ({ page }) => {
    await seedShortlist(page);
    await open(page, path);
    await drawEverything(page);
    // Open every data table and heatmap, which are the widest things on a page.
    // Each click renames its button, so always take the first one still closed.
    const closed = page.getByRole('button', { name: 'Show data table' });
    for (let left = await closed.count(); left > 0; left--) await closed.first().click();
    expect(await overflow(page)).toEqual({ extra: 0, offenders: [] });
  });
}

test('@overflow filter sheet in Advanced mode has no horizontal overflow', async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 0) >= 640, 'The sheet only exists on a phone.');
  await open(page, '/');
  await page.getByRole('button', { name: /^Filters \(\d+\)$/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await sheet.getByRole('button', { name: 'Advanced' }).click();
  await sheet.getByText('Near transport and services').click();
  await sheet.getByRole('searchbox', { name: 'Search council areas' }).click();
  expect(await sheet.evaluate((el) => [...el.querySelectorAll('div')].map((d) => d.scrollWidth - d.clientWidth).filter((v) => v > 1))).toEqual([]);
  expect(await overflow(page)).toEqual({ extra: 0, offenders: [] });
});

const WIDTHS = [320, 375, 390, 430, 768, 820, 1024, 1180, 1366, 1440, 1920];

for (const [name, path] of PAGES) {
  test(`@overflow sweep ${name} at every width`, async ({ page }, info) => {
    // A desktop browser, so the phone emulation's pinch zoom does not skew the larger widths.
    test.skip(info.project.name !== 'desktop', 'one sweep is enough');
    await seedShortlist(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, path);
    await drawEverything(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      // Charts measure their box after a resize, so give them a moment to settle.
      await expect.poll(() => overflow(page), { message: `${name} at ${width}px`, timeout: 3000 }).toEqual({ extra: 0, offenders: [] });
    }
  });
}
