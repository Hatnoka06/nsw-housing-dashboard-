/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';

/** Preloads the two Latin font files that the first screen uses, and nothing else. */
function preloadFonts(): Plugin {
  const wanted = [/archivo-latin-wdth-normal-[\w-]+\.woff2$/, /martian-mono-latin-wdth-normal-[\w-]+\.woff2$/];
  return {
    name: 'lotline-preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const files = Object.keys(ctx.bundle ?? {});
        const base = process.env.BASE_PATH ?? '/';
        const links = wanted.flatMap((re) => {
          const file = files.find((f) => re.test(f));
          if (!file) throw new Error(`font to preload not found: ${re}`);
          return [{ tag: 'link', attrs: { rel: 'preload', href: base + file, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head-prepend' as const }];
        });
        return { html, tags: links };
      },
    },
  };
}

// BASE_PATH is only needed when the site is served from a sub folder,
// for example GitHub Pages: BASE_PATH=/nsw-housing-dashboard/ npm run build
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), preloadFonts()],
  build: {
    sourcemap: false,
    rolldownOptions: {
      // The map library gets its own file, fetched only when a map is about to be shown.
      output: { codeSplitting: { groups: [{ name: 'maplibre', test: /node_modules[\\/]maplibre-gl[\\/]/ }] } },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'] },
});
