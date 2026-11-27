// The build fails if any page can be scrolled sideways on a 375 px screen (@overflow).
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

test('@overflow filter sheet in Advanced mode has no horizontal overflow', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The sheet only exists on a phone.');
  await open(page, '/');
  await page.getByRole('button', { name: /^Filters \(\d+\)$/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await sheet.getByRole('button', { name: 'Advanced' }).click();
  await sheet.getByText('Near transport and services').click();
  await sheet.getByRole('searchbox', { name: 'Search council areas' }).click();
  expect(await sheet.evaluate((el) => [...el.querySelectorAll('div')].map((d) => d.scrollWidth - d.clientWidth).filter((v) => v > 1))).toEqual([]);
  expect(await overflow(page)).toEqual({ extra: 0, offenders: [] });
});
