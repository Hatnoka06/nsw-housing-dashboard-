// WCAG AA contrast for Lotline's tokens on every surface they meet, and the dataviz validator.
// Addendum 3, "two quiet, one loud": paper and harbour ink carry everything; survey-tape orange
// marks only "you are here / do this". Thresholds kept from the brief: text, muted and loud
// text 4.5:1; button text 4.5:1; marks (data ink, loud marks, rules) 3:1.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { barStyle, dotStyle } from '../src/components/charts/colours';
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

  it.each(['text', 'muted', 'accent', 'loud-text'])('%s text reaches 4.5:1 on every paper surface', (name) => {
    expect(worst(name, papers)).toBeGreaterThanOrEqual(4.5);
  });

  it('the one primary button keeps its text at 4.5:1', () => {
    expect(contrast(get('accent-contrast'), get('accent'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('on-loud'), get('loud-text'))).toBeGreaterThanOrEqual(4.5);
  });

  it('quiet ink buttons (ink fill, paper text) reach 4.5:1', () => {
    expect(contrast(sheet, get('text'))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['control-line', 'ink-data', 'ink-data-soft', 'house', 'unit', 'rural', 'low', 'loud', 'seq-4', 'seq-5', 'div-neg', 'div-pos'])(
    '%s marks reach 3:1 on the sheet and the page',
    (name) => {
      expect(worst(name, [sheet, get('bg')])).toBeGreaterThanOrEqual(3);
    },
  );

  it('the focus ring shows on paper and on the field', () => {
    // Two rings, field inside loud: on every surface at least one of them reaches 3:1.
    for (const surface of [...papers, get('field')]) {
      expect(Math.max(contrast(get('field'), surface), contrast(get('loud'), surface))).toBeGreaterThanOrEqual(3);
    }
  });

  describe('on the harbour field', () => {
    const f = getter(onField(theme));
    const field = f('field');
    const fieldSurfaces = [field, over(f('tint'), field), f('highlight-soft')];
    const worstOn = (name: string) => Math.min(...fieldSurfaces.map((s) => contrast(f(name), s)));

    it.each(['text', 'muted', 'accent', 'loud-text', 'on-field', 'on-field-muted'])('%s text reaches 4.5:1', (name) => {
      expect(worstOn(name)).toBeGreaterThanOrEqual(4.5);
    });

    it('the primary button on the field keeps its text at 4.5:1', () => {
      expect(contrast(f('accent-contrast'), f('accent'))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(['control-line', 'ink-data', 'ink-data-soft', 'loud', 'house', 'unit'])('%s marks reach 3:1', (name) => {
      expect(contrast(f(name), field)).toBeGreaterThanOrEqual(3);
    });

    it('uses the dark-theme data and loud values in both themes', () => {
      expect(hex(f('ink-data'))).toBe('#8fb8b4');
      expect(hex(f('loud'))).toBe('#ff6a2b');
    });
  });
});

describe('two quiet, one loud', () => {
  it.each(['light', 'dark'] as const)('only one hue besides the harbour ink exists in %s: the loud one', (mode) => {
    const t = themes[mode];
    // House, unit, rural and every compare slot point at the same ink (or its soft step).
    expect(hex(t.house!)).toBe(hex(t['ink-data']!));
    expect(hex(t.unit!)).toBe(hex(t['ink-data']!));
    expect([hex(t['ink-data']!), hex(t['ink-data-soft']!)]).toContain(hex(t.rural!));
    expect(hex(t.highlight!)).toBe(hex(t.loud!));
  });
});

describe('dataviz palette validator', () => {
  const run = (palette: string[], mode: 'light' | 'dark', surface: string, pairs: 'adjacent' | 'all' = 'adjacent') =>
    validate(palette, { mode, surface, pairs }) as Report;
  const status = (r: Report, check: string) => r.report.find((row) => row[0] === check)?.[1];

  // Intentional decision (Addendum 3, DESIGN.md): two lightness steps of one quiet hue cannot pass
  // the categorical checks, so they are never the only identity cue. This test pins both halves:
  // the steps do fail, and house/unit always differ by shape or texture as well.
  it.each(['light', 'dark'] as const)('ink steps fail as a categorical pair in %s, so shape and hatch are mandatory', (mode) => {
    const t = themes[mode];
    const result = run([hex(t['ink-data']!), hex(t['ink-data-soft']!)], mode, hex(t.sheet!));
    expect(result.ok, JSON.stringify(result.report)).toBe(false);
    expect(dotStyle('house_urban').fill).not.toBe(dotStyle('unit').fill);
    expect(barStyle('house_urban', 'h').fill).not.toBe(barStyle('unit', 'h').fill);
    expect(barStyle('unit', 'h').fill).toBe('url(#h)');
  });

  it.each(['light', 'dark'] as const)('the loud mark stands apart from the data ink in %s', (mode) => {
    const t = themes[mode];
    const result = run([hex(t['ink-data']!), hex(t.loud!)], mode, hex(t.sheet!));
    expect(status(result, 'Normal-vision floor'), JSON.stringify(result.report)).toBe('pass');
    expect(status(result, 'CVD separation'), JSON.stringify(result.report)).not.toBe('fail');
  });

  it.each(['light', 'dark'] as const)('the harbour sequential ramp is one hue and steps evenly in %s', (mode) => {
    const t = themes[mode];
    const ramp = ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'].map((k) => hex(t[k]!));
    const result = validateOrdinal(ramp, { mode, surface: hex(t.sheet!) }) as Report;
    expect(status(result, 'Lightness monotone'), JSON.stringify(result.report)).toBe(true);
    expect(status(result, 'Adjacent ΔL'), JSON.stringify(result.report)).toBe(true);
  });
});
