// Renders the PNG app icons from the Lotline mark (run by hand after changing the mark):
// node scripts/render-icons.mjs
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
// Maskable icons keep the mark inside the central 80% safe zone.
const mark = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${32 + pad * 2} ${32 + pad * 2}">
<rect x="${-pad}" y="${-pad}" width="${32 + pad * 2}" height="${32 + pad * 2}" fill="#0E2F33"/>
<path d="M5.5 9.5 23 5.5 26.5 25.5 7.5 27Z" fill="none" stroke="#E8EEEA" stroke-width="2.2" stroke-linejoin="miter"/>
<circle cx="23" cy="6.5" r="4.4" fill="#FF6A2B" stroke="#0E2F33" stroke-width="1.6"/></svg>`;

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
for (const [name, size, pad] of [
  ['apple-touch-icon.png', 180, 4],
  ['icon-192.png', 192, 4],
  ['icon-512.png', 512, 8],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${mark(pad)}`);
  await page.screenshot({ path: out(name), omitBackground: false });
  console.log('wrote', name);
}
await browser.close();
