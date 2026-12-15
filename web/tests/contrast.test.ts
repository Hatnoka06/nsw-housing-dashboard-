// WCAG AA contrast for Lotline's tokens on every surface they meet, and the dataviz validator on
// every categorical palette. Thresholds: text, muted and accent text 4.5:1; button and flag text
// 4.5:1; marks 3:1.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript module without types
import { validate, validateOrdinal } from '../scripts/dataviz/validate_palette.js';

type Rgba = [number, number, number, number];
type Report = { report: [string, boolean | string, string][]; ok: boolean };

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function block(selector: string): Record<string, Rgba> {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block in index.css`);
  const body = css.slice(start, css.indexOf('\n}', start));
  const out: Record<string, Rgba> = {};
  for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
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

const hex = (c: Rgba) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

const root = block(':root');
const themes: Record<'light' | 'dark', Record<string, Rgba>> = {
  light: root,
  dark: { ...root, ...block('.dark') },
};
/** A field surface inside either theme: the .on-field block wins over the theme. */
const onField = (theme: Record<string, Rgba>) => ({ ...theme, ...block('.on-field') });

function getter(t: Record<string, Rgba>) {
  return (name: string): Rgba => {
    const v = t[name];
    if (!v) throw new Error(`missing token --${name}`);
    return v;
  };
}

describe.each(Object.entries(themes))('contrast, %s theme', (_, theme) => {
  const get = getter(theme);
  const sheet = get('sheet');
  // Every paper surface text can sit on: page, sheet, a hovered row, a selected row.
  const papers = [get('bg'), sheet, over(get('tint'), sheet), over(get('tint'), get('bg')), get('highlight-soft')];
  const worst = (name: string, on: Rgba[]) => Math.min(...on.map((s) => contrast(get(name), s)));

  it.each(['text', 'muted', 'accent'])('%s text reaches 4.5:1 on every paper surface', (name) => {
    expect(worst(name, papers)).toBeGreaterThanOrEqual(4.5);
  });

  it('button and flag text reaches 4.5:1', () => {
    expect(contrast(get('accent-contrast'), get('accent'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('on-highlight'), get('highlight'))).toBeGreaterThanOrEqual(4.5);
    for (const flag of ['good', 'warn', 'bad', 'info']) {
      expect(contrast(get(`${flag}-text`), get(`${flag}-bg`))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(['control-line', 'house', 'unit', 'rural', 'low', 'cmp-a', 'cmp-b', 'cmp-c', 'cmp-d', 'seq-4', 'seq-5', 'div-neg', 'div-pos'])(
    '%s marks reach 3:1 on the sheet',
    (name) => {
      expect(contrast(get(name), sheet)).toBeGreaterThanOrEqual(3);
    },
  );

  it('the focus ring shows on paper and on the field', () => {
    // Two rings, field inside wattle: on every surface at least one of them reaches 3:1.
    for (const surface of [...papers, get('field')]) {
      expect(Math.max(contrast(get('field'), surface), contrast(get('highlight'), surface))).toBeGreaterThanOrEqual(3);
    }
  });

  describe('on the harbour field', () => {
    const f = getter(onField(theme));
    const field = f('field');
    const fieldSurfaces = [field, over(f('tint'), field), f('highlight-soft')];
    const worstOn = (name: string) => Math.min(...fieldSurfaces.map((s) => contrast(f(name), s)));

    it.each(['text', 'muted', 'accent', 'on-field', 'on-field-muted'])('%s text reaches 4.5:1', (name) => {
      expect(worstOn(name)).toBeGreaterThanOrEqual(4.5);
    });

    it('wattle buttons on the field keep ink text at 4.5:1', () => {
      expect(contrast(f('accent-contrast'), f('accent'))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(['control-line', 'house', 'unit', 'rural', 'low'])('%s marks reach 3:1', (name) => {
      expect(contrast(f(name), field)).toBeGreaterThanOrEqual(3);
    });

    it('uses the dark house and unit values in both themes', () => {
      expect(hex(f('house'))).toBe('#e8703f');
      expect(hex(f('unit'))).toBe('#1fa7b2');
    });
  });
});

describe('dataviz palette validator', () => {
  const run = (palette: string[], mode: 'light' | 'dark', surface: string, pairs: 'adjacent' | 'all' = 'adjacent') =>
    validate(palette, { mode, surface, pairs }) as Report;
  const status = (r: Report, check: string) => r.report.find((row) => row[0] === check)?.[1];
  const field = onField(root);

  it.each([
    ['light sheet', [root.house, root.unit], 'light', root.sheet],
    ['light page', [root.house, root.unit], 'light', root.bg],
    ['dark sheet', [themes.dark.house, themes.dark.unit], 'dark', themes.dark.sheet],
    ['harbour field', [field.house, field.unit], 'dark', root.field],
  ] as const)('house and unit pass every check on the %s', (_, pair, mode, surface) => {
    const result = run(pair.map((c) => hex(c!)), mode, hex(surface!));
    expect(result.ok, JSON.stringify(result.report)).toBe(true);
    expect(result.report.every((row) => row[1] === true || row[1] === 'pass')).toBe(true);
  });

  it.each(['light', 'dark'] as const)('the A–D compare palette separates every pair in %s (the ink slot is neutral by design)', (mode) => {
    const t = themes[mode];
    const palette = ['cmp-a', 'cmp-b', 'cmp-c', 'cmp-d'].map((k) => hex(t[k]!));
    const result = run(palette, mode, hex(t.sheet!), 'all');
    expect(status(result, 'CVD separation')).not.toBe('fail');
    expect(status(result, 'Normal-vision floor')).toBe('pass');
    expect(status(result, 'Contrast vs surface')).toBe('pass');
    // The three hues must still clear the chroma floor and sit in the lightness band.
    const hues = run(palette.slice(0, 3), mode, hex(t.sheet!), 'all');
    expect(status(hues, 'Chroma floor')).toBe(true);
    expect(status(hues, 'Lightness band')).toBe(true);
  });

  it.each(['light', 'dark'] as const)('the harbour sequential ramp is one hue and steps evenly in %s', (mode) => {
    const t = themes[mode];
    const ramp = ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'].map((k) => hex(t[k]!));
    const result = validateOrdinal(ramp, { mode, surface: hex(t.sheet!) }) as Report;
    expect(status(result, 'Lightness monotone'), JSON.stringify(result.report)).toBe(true);
    expect(status(result, 'Adjacent ΔL'), JSON.stringify(result.report)).toBe(true);
  });
});
