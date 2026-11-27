// WCAG AA contrast for the theme tokens, with translucent surfaces composited over
// every colour of the background.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Rgba = [number, number, number, number];

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function tokens(selector: ':root' | '.dark'): Record<string, Rgba> {
  const start = css.indexOf(`\n${selector} {`);
  const block = css.slice(start, css.indexOf('\n}', start));
  const out: Record<string, Rgba> = {};
  for (const [, name, value] of block.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    const hex = /^#([0-9a-f]{6})$/i.exec(value!);
    const rgb = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(value!);
    if (hex) out[name!] = [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)).concat(1) as Rgba;
    else if (rgb) out[name!] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), Number(rgb[4])];
  }
  return out;
}

const over = (top: Rgba, bottom: Rgba): Rgba => [0, 1, 2].map((i) => top[i]! * top[3] + bottom[i]! * (1 - top[3])).concat(1) as Rgba;

function luminance([r, g, b]: Rgba): number {
  const f = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([':root', '.dark'] as const)('contrast in %s', (theme) => {
  const t = tokens(theme);
  const get = (name: string): Rgba => {
    const v = t[name];
    if (!v) throw new Error(`missing token --${name}`);
    return v;
  };
  const backdrops = ['bg-base', 'blob-1', 'blob-2', 'blob-3'].map(get);
  // The page background, the same under the large panel, and glass on either.
  const under = [...backdrops, ...backdrops.map((b) => over(get('panel'), b))];
  const cards = [...under.map((b) => over(get('glass'), b)), ...under.map((b) => over(get('glass-strong'), b)), get('solid')];
  const surfaces = [...under, ...cards];
  // Highlighted rows add a tint on top of glass.
  const tinted = under.map((b) => over(get('accent-soft'), over(get('glass'), b)));

  const worst = (name: string, on: Rgba[]) => Math.min(...on.map((s) => contrast(get(name), s)));

  it.each(['text', 'muted', 'accent'])('%s text reaches 4.5:1 on every surface', (name) => {
    expect(worst(name, [...surfaces, ...tinted])).toBeGreaterThanOrEqual(4.5);
  });

  it('button and flag text reaches 4.5:1', () => {
    expect(contrast(get('accent-contrast'), get('accent'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('strong-contrast'), get('strong'))).toBeGreaterThanOrEqual(4.5);
    for (const flag of ['warn', 'info', 'bad']) {
      expect(contrast(get(`flag-${flag}-text`), get(`flag-${flag}-bg`))).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(get('good-text'), get('good-bg'))).toBeGreaterThanOrEqual(4.5);
  });

  it('heatmap text stays readable on the darkest cell', () => {
    const accent = get('accent');
    const darkest = cards.map((s) => over([accent[0], accent[1], accent[2], 0.42], s));
    expect(worst('text', darkest)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['control-line', 'accent', 'accent-light', 'house', 'unit', 'rural', 'low', 'series-1', 'series-2', 'series-3', 'series-4'])(
    '%s marks reach 3:1 on cards',
    (name) => {
      expect(worst(name, cards)).toBeGreaterThanOrEqual(3);
    },
  );
});
