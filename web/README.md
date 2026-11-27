# NSW Housing Dashboard: web app

Static React app built to `docs/BUILD_SPEC.md`. It reads only `public/data/suburbs.json`, `meta.json` and `amenities.json`. The map background is the one outside request (OpenFreeMap vector tiles); without it the dots are still drawn.

## Run

Needs Node.js (built and tested with 26.13). The browser tests and Lighthouse use the installed Google Chrome (`PW_CHANNEL=msedge` for Edge); no browser is downloaded.

```
npm install
npm run dev            # local development
npm test               # Vitest: logic, static page rendering, theme contrast
npm run build          # type check, build into dist/, then fail on horizontal overflow at 375 px
npm run test:e2e       # all Playwright tests; screenshots go to e2e/screenshots/ (needs a build)
npm run check:build    # allowed files, no property level data, first load and script budgets
npm run lighthouse     # mobile and desktop scores for the main pages (needs a build)
npm run preview        # serve dist/
```

`npm run lighthouse -- /map` checks one page. Reports are written to `lighthouse/`.

After a data refresh, rebuild. Windows, thresholds and counts are read from `meta.json`.

## Layout

- `src/lib/`: pure functions (what may be shown or ranked, shared filters, scoring, insights and their takeaways, rent versus buy, map data, URL state), covered by tests
- `src/types/data.ts`: the data contract, validated with Zod when the app loads (suburbs are checked in a web worker)
- `src/components/charts/`: the Insights charts, drawn in SVG so they can be saved as PNG
- `src/components/map/`: MapLibre, loaded only on the map page and the suburb "Nearby" card
- `src/content/method.ts`: fixed method page text; update it by hand when the dictionary changes
- `tests/`: Vitest; `e2e/`: Playwright

## Loading

- `npm run build` writes `dist/method.html` with the top of the method page already drawn (`src/prerender.tsx`), so it needs no script or data to appear. That page also preloads the Inter font, draws its text once in the final font, and fetches the app's scripts only after that paint (`scripts/postbuild.mjs`).
- `suburbs.json` is preloaded only by pages that show it at once. The method page fetches it only if the search box is used.
- MapLibre is a file of its own, fetched when a map is about to be shown (the map page, or the Nearby card on a suburb page).

## Choices the spec leaves open

- The 12 month price, the rent and the yield come from the suburb's main postcode. The app says so beside prices and yields, explains `price_basis` in a tooltip and warns when `share_low` is true.
- Safe filter defaults hide low sample, prestige and suspect yield suburbs. Unstable median growth and suburbs spanning several LGAs are included, because no ranked figure depends on them.
- Insights area medians need 3 suburbs and leave out suburbs spanning several LGAs.
- The budget line chart ignores the budget filter, and the house or unit chart ignores the dwelling filter, so both have something to compare.

## Deploy

Data licences: the sales and rental bond data are used under CC BY 3.0 Australia (every source is listed in the root `README.md`, and the footer of every page credits them). The hospital location source states no licence.

Vercel: run `npx vercel` (preview) or `npx vercel --prod` from `web/`. `vercel.json` sets the build, the rewrites and the cache and security headers. The overflow check is skipped on Vercel's build machine, so run `npm run build` locally first.

Netlify (`public/_redirects`) and Vercel (`vercel.json`) handle deep links. For GitHub Pages in a sub folder set `BASE_PATH=/<repo>/` before `npm run build`; `404.html` serves deep links.
