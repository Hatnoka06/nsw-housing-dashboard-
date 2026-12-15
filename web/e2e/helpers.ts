import { expect, test as base, type Page } from '@playwright/test';

/**
 * Every test blocks the outside basemap (so results do not depend on the network) and
 * fails on any uncaught page error or application console error.
 */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      if (!process.env.REAL_TILES) await page.route(/openfreemap\.org/, (route) => route.abort());
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('console', (m) => {
        // A blocked basemap request is expected here.
        if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(m.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const SHORTLIST = ['castle-hill-2154-house_urban', 'blacktown-2148-house_urban', 'orange-2800-unit', 'lismore-2480-unit'];

export async function seedShortlist(page: Page, ids: string[] = SHORTLIST) {
  await page.addInitScript((value) => localStorage.setItem('shortlist', value), JSON.stringify(ids));
}

/** Opens a page and waits for its data. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect(page.getByText(/Loading (suburb data|page)/)).toHaveCount(0);
}

/** Scrolls to the bottom in steps so every lazy chart draws, then returns to the top. */
export async function drawEverything(page: Page) {
  for (let i = 0; i < 40; i++) {
    // Rest on the next placeholder, as a reader would, until it starts loading.
    // Found and scrolled in one step, because a placeholder can load at any moment.
    const found = await page.evaluate(() => {
      const next = document.querySelector('[data-lazy="pending"]');
      next?.scrollIntoView({ block: 'center' });
      return next !== null;
    });
    if (!found) break;
    await page.waitForTimeout(150);
  }
  await expect(page.getByText('Loading…', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Loading chart…')).toHaveCount(0);
  await expect(page.getByText('Loading map…')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** Width the page can be scrolled sideways beyond the screen, and what sticks out. */
export async function overflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    // Whether an element sits inside a sideways scroller or clip. Memoised per ancestor: the same
    // rule as walking every chain, without a style lookup per ancestor per element on pages with
    // thousands of chart marks.
    const memo = new Map<Element, boolean>();
    const inClip = (p: Element | null): boolean => {
      if (!p || p === document.body) return false;
      const known = memo.get(p);
      if (known !== undefined) return known;
      const v = ['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX) || inClip(p.parentElement);
      memo.set(p, v);
      return v;
    };
    const clipped = (el: Element) => inClip(el.parentElement);
    // Every element, and every <svg> as a whole, but not the marks inside an svg: they cannot widen
    // the page (the svg's own box does), and a chart can hold thousands of them. `extra` below
    // measures the real sideways scroll either way.
    const offenders = [...document.querySelectorAll('body *:not(svg *)')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 1 && box.right > width + 1 && !clipped(el) && !el.closest('.sr-only,[hidden]');
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.getAttribute('class')).slice(0, 60)} right=${Math.round(el.getBoundingClientRect().right)}`);
    // The layout viewport grows on phones when content is too wide, so compare with the screen too.
    const screen = window.visualViewport?.width ?? width;
    return { extra: Math.max(0, document.documentElement.scrollWidth - Math.min(width, Math.round(screen))), offenders };
  });
}

/** Controls smaller than 44 px in either direction. Text links with an enlarged hit area are exempt. */
export async function smallTargets(page: Page, scope = 'body') {
  return page.evaluate((selector) => {
    const root = document.querySelector(selector)!;
    const found: string[] = [];
    for (const el of root.querySelectorAll('button, a[href], input, select, summary')) {
      const input = el as HTMLInputElement;
      // A checkbox is tapped through its label.
      const target = ['checkbox', 'radio'].includes(input.type) ? (el.closest('label') ?? el) : el;
      if (el.closest('.sr-only,[hidden],svg,.maplibregl-ctrl')) continue;
      if (el.classList.contains('tip-inline') || el.matches('.sr-only, p a, li > p a')) continue;
      const box = target.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || getComputedStyle(target).visibility === 'hidden') continue;
      if (box.height < 43.5 || box.width < 43.5) {
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? input.placeholder ?? '').trim().slice(0, 40);
        found.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
    }
    return [...new Set(found)];
  }, scope);
}
