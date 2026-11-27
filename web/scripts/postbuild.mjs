// 1. Writes dist/method.html with the top of the method page already in it.
// 2. GitHub Pages has no rewrite rules: serving the app as 404.html makes deep links work.
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = (file) => fileURLToPath(new URL(`../dist/${file}`, import.meta.url));
const base = process.env.BASE_PATH ?? '/';

const server = await createServer({ root, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false } });
let markup;
try {
  const { renderMethodShell } = await server.ssrLoadModule('/src/prerender.tsx');
  const meta = JSON.parse(readFileSync(dist('data/meta.json'), 'utf8'));
  markup = renderMethodShell(meta.sources, base);
} finally {
  await server.close();
}

/**
 * The static text must be drawn in the final font. If it were first drawn in a fallback
 * font, the app's copy would be larger and the browser would count it as a new, much later
 * largest paint. So this one page preloads Inter and waits for it before showing text.
 */
function fontFirst() {
  const assets = readdirSync(dist('assets'));
  const font = assets.find((f) => /^inter-latin-wght-normal-[\w-]+\.woff2$/.test(f));
  const css = assets.filter((f) => f.endsWith('.css')).map((f) => readFileSync(dist(`assets/${f}`), 'utf8'));
  const face = css.flatMap((text) => text.match(/@font-face\s*\{[^}]*\}/g) ?? []).find((block) => font && block.includes(font));
  if (!font || !face || !/font-display:\s*swap/.test(face)) throw new Error('the Latin Inter font face was not found in the CSS');
  return (
    `<link rel="preload" href="${base}assets/${font}" as="font" type="font/woff2" crossorigin>` +
    `<style>${face.replace(/font-display:\s*swap/, 'font-display:block')}</style>`
  );
}

/**
 * The method page is already readable without the app, so the app is fetched only after the
 * text has been painted and does not compete with the stylesheet and font for bandwidth.
 * The build's script tags are taken out and added back by a small inline script.
 */
function appAfterPaint(page) {
  const entry = /<script type="module" crossorigin src="([^"]+)"><\/script>\s*/;
  const preload = /<link rel="modulepreload" crossorigin href="([^"]+)">\s*/g;
  const src = page.match(entry)?.[1];
  if (!src) throw new Error('the entry script was not found in index.html');
  const preloads = [...page.matchAll(preload)].map((m) => m[1]);
  const loader = `<script>
(function () {
  var started = false;
  function add(tag, props) {
    var el = document.createElement(tag);
    for (var key in props) el[key] = props[key];
    document.head.appendChild(el);
  }
  function start() {
    if (started) return;
    started = true;
    ${JSON.stringify(preloads)}.forEach(function (href) {
      add('link', { rel: 'modulepreload', crossOrigin: '', href: href });
    });
    add('script', { type: 'module', crossOrigin: '', src: ${JSON.stringify(src)} });
  }
  // A hidden tab paints nothing, so there is nothing to wait for.
  if (document.visibilityState !== 'visible') return start();
  // Never wait long: this is also the fallback if no paint is reported.
  setTimeout(start, 3000);
  var types = window.PerformanceObserver && PerformanceObserver.supportedEntryTypes;
  if (types && types.indexOf('largest-contentful-paint') !== -1) {
    new PerformanceObserver(function (list, observer) {
      observer.disconnect();
      setTimeout(start, 0);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } else {
    document.fonts.ready.then(function () {
      requestAnimationFrame(function () {
        requestAnimationFrame(start);
      });
    });
  }
})();
</script>`;
  return page
    .replace(entry, '')
    .replace(preload, '')
    .replace('</body>', () => `${loader}\n  </body>`);
}

const html = readFileSync(dist('index.html'), 'utf8');
const placeholder = /<!--static-start-->[\s\S]*<!--static-end-->/;
if (!placeholder.test(html)) throw new Error('index.html has lost its static-start and static-end markers');
const methodPage = html
  .replace(placeholder, () => markup)
  .replace('<title>NSW Housing Dashboard</title>', '<title>Method and data quality | NSW Housing Dashboard</title>')
  // After the stylesheet, so this font face wins on this page.
  .replace('</head>', () => `${fontFirst()}</head>`);
writeFileSync(dist('method.html'), appAfterPaint(methodPage));
console.log('dist/method.html written with the top of the method page');

copyFileSync(dist('index.html'), dist('404.html'));
console.log('dist/404.html written for deep links');
