// The Explore wall ships behind a flag until it meets this budget on the WebKit iPhone and iPad
// projects (Addendum 2 §3, D59): first draw quickly, smooth frames while panning and zooming, and
// a bounded DOM however far in you zoom.
import { expect, open, test } from './helpers';

const FIRST_DRAW_MS = 1500;
const MEDIAN_FRAME_MS = 20;
const WORST_FRAME_MS = 120;
const MAX_TILES = 250;

test('explore: the wall draws, and a card at the current suburb opens it', async ({ page }) => {
  await open(page, '/explore?explore=1');
  const wall = page.getByTestId('explore-wall');
  await expect(wall).toHaveAttribute('data-level', 'map');
  // Let this page's requests finish: WebKit logs a request cut off by the next goto as an error.
  await page.waitForLoadState('networkidle');
  await open(page, '/explore?s=castle-hill-2154-house_urban');
  await expect(wall).toHaveAttribute('data-level', 'cards');
  const card = page.locator('.explore-card.is-current');
  await expect(card).toContainText('Castle Hill');
  await expect(card).toContainText(/n=[\d,]+/);
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/suburb\/castle-hill-2154-house_urban/);
});

// TODO(D59): known-failing. Worst frames on settle run 130–400 ms in WebKit (and Chromium phone)
// when photos and plates mount, and the iPad medians sit at 21–31 ms even with images off. Explore
// stays behind its flag until this passes; do not loosen the numbers to make it pass.
test.fixme('explore: the wall draws, pans and zooms within the frame budget', async ({ page }) => {
  await open(page, '/explore?explore=1');
  const wall = page.getByTestId('explore-wall');
  const started = Date.now();
  // The canvas has ink on it: some pixel is not the paper.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const c = document.querySelector<HTMLCanvasElement>('.explore-canvas');
          const d = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
          if (!d) return false;
          for (let i = 3; i < d.length; i += 4 * 7) if (d[i]! > 0) return true;
          return false;
        }),
      { timeout: FIRST_DRAW_MS },
    )
    .toBe(true);
  expect(Date.now() - started).toBeLessThan(FIRST_DRAW_MS);

  // Frame times while the keyboard pans and zooms (the same code path as drag and pinch), around
  // Parramatta, where the wall is densest: out from cards to the map of plates and back in.
  await open(page, '/explore?s=parramatta-2150-unit');
  await expect(wall).toHaveAttribute('data-level', 'cards');
  await wall.focus();
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: boolean };
    w.__frames = [];
    w.__stop = false;
    let last = performance.now();
    const tick = (now: number) => {
      w.__frames.push(now - last);
      last = now;
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  let maxTiles = 0;
  for (const key of ['ArrowRight', 'ArrowDown', '-', '-', 'ArrowLeft', '-', '-', '-', 'ArrowUp', '+', '+', '+', 'ArrowRight', '+', '+', 'ArrowDown']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(90);
    maxTiles = Math.max(maxTiles, await page.locator('.explore-tile').count());
  }
  await page.waitForTimeout(400);
  maxTiles = Math.max(maxTiles, await page.locator('.explore-tile').count());
  const frames = await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __stop: boolean };
    w.__stop = true;
    return w.__frames.slice(2).sort((a, b) => a - b);
  });
  const median = frames[Math.floor(frames.length / 2)]!;
  const worst = frames[frames.length - 1]!;
  test.info().annotations.push({ type: 'explore-frames', description: `median ${median.toFixed(1)}ms, worst ${worst.toFixed(1)}ms, max tiles ${maxTiles}` });
  expect(median).toBeLessThan(MEDIAN_FRAME_MS);
  expect(worst).toBeLessThan(WORST_FRAME_MS);
  expect(maxTiles).toBeLessThanOrEqual(MAX_TILES);
  // The sequence did reach the DOM layer (otherwise the tile budget proves nothing).
  expect(maxTiles).toBeGreaterThan(0);
});
