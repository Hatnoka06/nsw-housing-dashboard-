// Renders the Lotline icon set (light, dark, on the field; 16/20/24px; at rest and active)
// to docs/images/icon-sheet.png for DESIGN.md. node scripts/icon-sheet.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false } });
let html;
try {
  const icons = await server.ssrLoadModule('/src/components/icons/index.tsx');
  const names = ['FinderIcon', 'InsightsIcon', 'MapIcon', 'CompareIcon', 'ShortlistIcon', 'RentBuyIcon', 'MethodIcon', 'DayIcon', 'NightIcon', 'CommandIcon'];
  const row = (size, active) =>
    `<div class="row"><span class="cap">${size}px ${active ? 'active' : 'rest'}</span>` +
    `<span class="logo">${renderToStaticMarkup(h(icons.LogoMark, { size }))}</span>` +
    names.map((n) => `<span>${renderToStaticMarkup(h(icons[n], { size, active }))}</span>`).join('') +
    '</div>';
  const panel = (cls, title) =>
    `<section class="${cls}"><h2>${title}</h2>${[16, 20, 24].map((s) => row(s, false) + row(s, true)).join('')}</section>`;
  const labels = `<div class="row names"><span class="cap"></span><span>Logo</span>${names.map((n) => `<span>${n.replace('Icon', '')}</span>`).join('')}</div>`;
  html = `<!doctype html><style>
  body{margin:0;font:12px Arial;display:grid;gap:0}
  section{padding:16px 20px} h2{margin:0 0 8px;font:600 13px Arial}
  .light{background:#FBFBF8;color:#12211F;--peg-ground:#FBFBF8}
  .dark{background:#12262A;color:#E8EEEA;--peg-ground:#12262A}
  .field{background:#0E2F33;color:#E8EEEA;--peg-ground:#0E2F33}
  .row{display:grid;grid-template-columns:90px repeat(11,64px);align-items:center;height:34px}
  .names span{font-size:10px;color:#4A5650} .cap{font-size:11px;opacity:.75}
  .brand-icon .peg-fill{transform:scale(0)} .brand-icon[data-active] .peg-fill{transform:scale(1)}
  </style><body>${labels}${panel('light', 'Light sheet')}${panel('dark', 'Dark sheet')}${panel('field', 'Harbour field')}</body>`;
} finally {
  await server.close();
}
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 830, height: 900 }, deviceScaleFactor: 2 });
await page.setContent(html);
const out = fileURLToPath(new URL('../../docs/images/icon-sheet.png', import.meta.url));
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log('wrote', out);
