// Measures the size-adjust and ascent/descent overrides for the Arial and Courier New stand-ins
// in src/index.css, so swapping to the web fonts moves nothing. node scripts/font-metrics.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (p) => readFileSync(fileURLToPath(new URL(`../node_modules/@fontsource-variable/${p}`, import.meta.url))).toString('base64');
const archivo = file('archivo/files/archivo-latin-wdth-normal.woff2');
const mono = file('martian-mono/files/martian-mono-latin-wdth-normal.woff2');

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
const result = await page.evaluate(async ({ archivo, mono }) => {
  const load = async (family, data, stretch) => {
    const face = new FontFace(family, `url(data:font/woff2;base64,${data})`, { stretch, weight: '100 900' });
    await face.load();
    document.fonts.add(face);
  };
  await load('A', archivo, '62% 125%');
  await load('M', mono, '87.5% 112.5%');
  const sample = 'Castle Hill 2154 · Median $1,250,000 (n=381) · gross yield 3.8% before costs. The quick brown fox jumps over the lazy dog.';
  // The canvas cannot set font-stretch on every browser, so measure with DOM spans.
  const width = (family, stretch, weight) => {
    const span = document.createElement('span');
    span.style.cssText = `font: ${weight} 100px ${family}; font-stretch: ${stretch}; white-space: nowrap; position: absolute`;
    span.textContent = sample;
    document.body.appendChild(span);
    const w = span.getBoundingClientRect().width;
    span.remove();
    return w;
  };
  const ctx = document.querySelector('canvas').getContext('2d');
  const vertical = (family) => {
    ctx.font = `100px ${family}`;
    const m = ctx.measureText('Hg');
    return { ascent: m.fontBoundingBoxAscent / 100, descent: m.fontBoundingBoxDescent / 100 };
  };
  const arial = width('Arial', '100%', 400);
  const courier = width('"Courier New"', '100%', 400);
  return {
    body: width('A', '100%', 450) / arial,
    display: width('A', '125%', 780) / width('Arial', '100%', 700),
    mono: width('M', '87.5%', 450) / courier,
    archivoV: vertical('A'),
    monoV: vertical('M'),
  };
}, { archivo, mono });
await browser.close();

const pct = (v) => `${(v * 100).toFixed(1)}%`;
for (const [name, adjust, v] of [
  ['Archivo body (stretch <=106%)', result.body, result.archivoV],
  ['Archivo display (stretch >106%)', result.display, result.archivoV],
  ['Martian Mono', result.mono, result.monoV],
]) {
  console.log(`${name}: size-adjust ${pct(adjust)}; ascent-override ${pct(v.ascent / adjust)}; descent-override ${pct(v.descent / adjust)}`);
}
