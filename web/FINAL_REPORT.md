# Lotline redesign: final report

Branch `redesign/lotline`, from the pre-redesign baseline `42b1a58` to this commit. The data, the maths, the URL
parameters, shareable links and the data contract are unchanged. The Python pipeline, `/data` and `web/public/data`
were not touched. Every figure still shows its n, figures under n=20 are not shown, missing values are never shown as 0,
gross yield always says "before costs", weak figures are never ranked, and there is no time series or forecast.

## What changed, per page and per device

Shell (all pages). Glass cards on a gradient mesh, blue pills and Inter are gone. In their place is a surveyor's plan:
a deep-teal "field" sidebar, a paper "sheet" body, Archivo (wide) for titles, Martian Mono for figures and meta, two
quiet inks plus one loud orange (current suburb, budget line, primary action, focus, signature accents). Pages open
with a title block ("Sheet n / 8") instead of a card. The product has a name and a mark: Lotline. Phone: bottom tabs
plus a More sheet; tablet: a rail; desktop: the full sidebar with the data windows at its foot. A command palette
(`/`), Compare and Shortlist trays with live counts, an ink preloader for route changes, and a plate-turn view
transition between pages.

| Page | Phone (<640) | Tablet (640–1199) | Desktop (≥1200) |
|---|---|---|---|
| Finder | Hero question and log budget ruler first; filters in a bottom sheet behind a Filters button that parks at the end of the filter section and floats after it; result cards | Master–detail: results list with a peek panel; cards lay figures four across in the wide pane | Hero with the NSW dot atlas, contact sheet of the top ten (photo or plate), ranked list with the score make-up bar, peek panel |
| Suburb | Photo masthead with the name, typical price and n; fingerprint verdict; charts one column | Two columns from 820 | Running head, sunset-scroll hero, fingerprint, "Against its neighbours", "Where the money goes", house vs unit |
| Compare | Stacked cards A–D; dot plots one per row | Aligned dot plots with shapes ●○■□ and letters | Dot plots, diverging diff, Spread/Flip, Trace over, year-one waterfall; best/worst cells marked with an ink rule and a badge |
| Rent vs buy | Answer sentence first, inputs after | Inputs beside the answer | Cumulative lines, break-even peg, tornado "What would flip it?", year-by-year table |
| Insights | KPI strip, then the Atlas in four steps, then charts | Two-column charts | Atlas scrollytelling, price vs rent isolines, funnel plot, distance decay, frontier, "What is in view" |
| Map | Map with 44px zoom buttons, filters in the sheet | Map with a side list | Harbour price ramp, size by n, bivariate, value hotspots, amenity layers, Pond ripple on select |
| Shortlist | Cards; Compare is the primary action | Table | Table with evidence; print summary |
| Method | Field notebook with a section rail | Same, rail on top | Notebook with a sticky rail and a reading-progress line; data coverage chart |
| Case study | New page | New page | Paper-cut Sydney hero, analysis and craft passages, measured results |
| 404 | New: "This parcel hasn't been surveyed." | Same | Same |
| Explore | Behind a flag (`?explore=1`, see D59) | Same | Wall of every suburb's plate or photo, zoomable |

Every chart has a takeaway sentence computed from the filtered rows, "How to read this", a table view, PNG export, a
"Too few suburbs" state and a count of what it hides. Motion respects "reduce motion" and the site's own Motion off
switch.

## Critique scores, before and after

P1 rubric (scored by hand, 0–10 per dimension: hierarchy, identity, data form, devices, craft; total /50). "Before"
is the pre-redesign app (PLAN.md, P1). "After" is my own score of this commit on the same rubric. It is not an
independent score.

| Page | Before /50 | After /50 |
|---|---|---|
| Finder | 22 | 39 |
| Insights | 22 | 39 |
| Suburb | 23 | 41 |
| Compare | 22 | 39 |
| Rent vs buy | 24 | 40 |
| Map | 26 | 37 |
| Shortlist | 24 | 35 |
| Method | 30 | 40 |

Independent audit (fresh subagent, read-only, before its fixes; 0–10 per device):

| Page | Phone | Tablet | Desktop |
|---|---|---|---|
| Finder | 4 | 6 | 5 |
| Insights | 4 | 5 | 6 |
| Map | 3 | 5 | 6 |
| Suburb | 6 | 7 | 7 |
| Compare | 5 | 6 | 7 |
| Shortlist | 6 | 6 | 6 |
| Rent vs buy | 6 | 7 | 7 |
| Method | 5 | 6 | 6 |
| Case study | — | — | 6 |
| Explore | 5 | 6 | 6 |
| 404 | 8 | 8 | 8 |

Its two critical findings (loud colour used for ranking in Compare; a masthead price that rounded differently from the
rest of the page) and its important findings were fixed (D61). What was declined or left is listed under "Known
issues".

## Checks

- Unit tests (vitest): 311 passed (baseline 199).
- End-to-end (Playwright, five projects: Android phone, iPhone/WebKit, iPad portrait, iPad landscape, desktop):
  245 passed, 140 skipped (tests that do not apply to a device, plus the one `fixme` below), 0 failed.
- Build gate (`npm run build`: types, build, postbuild, overflow gate from 320 to 1920 px): 40 passed. `check:build` (allowed files, no property-level data, size budgets) passes after its file list
  was brought up to date with the photo, plate and case-study assets and the Archivo font (D66).
- First load on the Finder route, JS and CSS gzipped: 239.8 KB gzipped JavaScript (budget 250 KB); 787.4 KB in all with fonts and data (budget 1,536 KB) (baseline 223.8 KB gzipped JS).

## Lighthouse

Local production build, single run, simulated throttling (the same method as the baseline in
`lighthouse/summary-default.json`).

| Page | Form | Before perf / a11y | After perf / a11y | After LCP | After CLS |
|---|---|---|---|---|---|
| / | mobile | 91 / 100 | 76 / 100 | 6.8 s | 0.005 |
| / | desktop | 100 / 100 | 96 / 100 | 1.3 s | 0.002 |
| /insights | mobile | 96 / 100 | 75 / 100 | 7.8 s | 0 |
| /insights | desktop | 100 / 100 | 95 / 100 | 1.5 s | 0 |
| /map | mobile | 71 / 100 | 61 / 100 | 7.9 s | 0 |
| /map | desktop | 80 / 100 | 96 / 100 | 1.4 s | 0 |
| /shortlist | mobile | 98 / 100 | 79 / 100 | 5.7 s | 0 |
| /shortlist | desktop | 100 / 100 | 98 / 100 | 1.1 s | 0 |

Accessibility is 100 on every page after the Atlas step labels were raised above 4.5:1 (it was 97 on Insights in the
first P12 run). Layout shift was 0.29 on every desktop page in the first P12 run (the footer was pushed down when the
data arrived); it is now 0 to 0.005. Mobile performance is lower than before. The baseline's largest paint was the
static shell text, before any data. Now it is the Finder's title or a filter section that renders after the 408 KB
suburb file. The local preview server sends that file uncompressed. Production serves it compressed, and its numbers
are in the Case study once measured (D63).

## Photo and plate coverage

- Photos: 458 of 1,996 places (22.9%) have a licence-checked Wikimedia Commons photo with a visible credit. On disk
  they take 61.1 MB (58.2 MiB) against a 60 MB budget: over in decimal megabytes, under in binary ones. Every other
  place falls back to its plate.
- Plates: 1,996 of 1,996 places (100%): 40 full OpenStreetMap plates (roads, rail, water, buildings) and 1,956
  boundary-only plates (ABS SAL 2021 boundary, survey line, pegs, north arrow, scale bar), 5.6 MB.

## Known issues and known-failing tests

- The checks above are for the version before the motion polish pass. For that pass, with its numbers and what has not been run, see
  `docs/motion-inventory.md`.
- `e2e/explore.spec.ts`, "the wall draws, pans and zooms within the frame budget": `test.fixme` (D59). The Explore wall
  misses its WebKit budget on iPad (median frame 21–31 ms against 20, worst 130–400 ms against 120) after five
  attempts, so Explore ships behind the `?explore=1` flag.
- The map boundary draw-in for the selected suburb is not built: the data contract has no boundary geometry (D60).
- Audit M7: on Insights, Map and Compare the filter panel comes before the page's main content. Folding it by default
  was tried and reverted because the acceptance tests (the brief's own criteria) use those filters directly.
- The footer's licence credit repeats "not financial advice"; it is the attribution text and was left as written.
- Left for v2 from the audit: a title block on Method, a note when Compare mixes houses and units, an on-the-spot note
  for postcode-based prices, chart text at 10–11 px, inline term and n buttons under 44 px (inline text is exempt
  under WCAG 2.5.8).
- Mobile Lighthouse performance is below the baseline (see above).
- README GIFs are stills: ffmpeg is not installed on this machine (D64).

## Changed microcopy

Strings a reader sees that existed before and now read differently. New components bring new strings; those are
not listed.

- Static placeholder and loading screen: "Which NSW suburbs fit your budget?" → "Which NSW suburbs deserve a closer
  look?" (the Finder's existing title).
- 404: "Page not found" heading → "This parcel hasn't been surveyed." with "Error 404"; "That address does not match any
  page." → "That address does not match any page. Search for a suburb, or go back to the Finder."
- Rent vs buy: "Cumulative net cost" → "Year by year"; new section titles "What would flip it?", "Market context".
- Compare: "Percentile among NSW suburbs of the same type" → "Side by side" / "Every figure".
- Insights page title → "Four ways to read the market".
- Suburb section titles: "The figures", "How it ranks", "In NSW", "Nearby suburbs", "House or unit", "The first year".
- Method section titles: "How the data flows", "Derived measures", "Data coverage", "Photographs and drawn plans".
- Area and house-vs-unit charts: "n=N" for a count of suburbs → "N suburbs"; the LGA takeaway says "(median of N
  suburbs)".
- Top-score takeaway: now says "N suburbs tie for the top combined score…" when they tie, and names a partial-data
  leader.
- Fingerprint: "yield higher than X%" → "yield higher than X% of them" (and "resale gain … of them"); with no price
  clause the first clause says "of NSW {kind} suburbs".
- Donut: now "What is in view" with a takeaway and "How to read this".
- Atlas: "How to read this" text per layout, and a PNG button.
- Shortlist: Compare is the primary button (Print became secondary).
- Footer: a "Case study" link.
- Route loading: "Loading page: {name}…" (screen-reader text of the ink preloader).
- Peel: "Method note for {chart}" (the corner's label); "Fold it back".
- Explore (behind the flag): "Click the wall to zoom with the wheel, or pinch"; "See every suburb's plate on one wall"
  (Insights link); "Explore the wall" (More menu).
- First-visit intro counts: "3,020 suburb rows", "307,546 sales over 24 months", "126 councils".

## DECISIONS log

Copied from PLAN.md, in the order they were logged.

- D1 `impeccable` is not installed (not in ~/.claude/skills or plugins). Its steps (critique, shape, layout, typeset, colorize, clarify,
  onboard, adapt, animate, overdrive, harden, optimize, audit, polish) are run by hand against the brief, section 6 and
  frontend-design; scores above use my own 5×10 rubric. Its detector hook cannot be turned on; I grep for the section 6 tells instead
  (`scripts/tells.mjs`, added in P2).
- D2 `frontend-design` lives in the official plugin marketplace and was read from there.
- D3 The dataviz validator is copied to `web/scripts/dataviz/validate_palette.js` (the skill folder is temporary) so tests can run it.
- D4 Compare palette. Terracotta and any wattle-ochre collapse under deuteranopia unless lightness separates them, and an ink grey
  fails the chroma floor by definition. Searched hex space with the validator (all pairs, because dots overlap):
  light `#C2461B, #00809E, #BE8800, #555552` (CVD ΔE 9.2 pass, normal 15.0 pass, all ≥3:1 on --sheet; chroma floor fails only for
  the deliberately neutral ink slot); dark `#E8703F, #1FA7B2, #926400, #BEC3C1` (CVD 9.7, normal 17.1). Ochre `#BE8800` is 2.78:1 on
  --bg, so compare marks only ever sit on --sheet. A–D letters on every dot are the secondary encoding.
- D5 `scripts/tells.mjs` replaces impeccable's detector hook: greps src/ for every section 6 tell (blur, gradients, soft shadows,
  big radii, pills on controls, Inter, filler copy, emoji, ad-hoc type sizes, hover lifts). Run it each phase; it must print nothing.
- D6 Fallback fonts measured in Chrome by `scripts/font-metrics.mjs`: Arial at 99% (body) and 127.8% (display, font-stretch >106%)
  and Courier New at 108.3% for Martian Mono, with ascent/descent overrides, so the swap does not move text.
- D7 Tailwind's radius scale is capped (2px controls, 4px sheets) and its shadow scale set to none, as a backstop while components
  are rebuilt; `rounded-full` is kept for pegs and dots only (the tells script flags it on controls).
- D8 The type scale is six steps (12/14/16/20/28/44); Tailwind's in-between sizes collapse onto them so no ad-hoc size can appear.
- D9 The old glass `.glass` class becomes `.sheet` (drafting film) and the dialog's `.sheet` becomes `.drawer`; `lib/lowPower.ts`
  now answers "should the Atlas do less" (cores ≤4 or Save-Data) instead of turning blur off.
- D10 Phone bottom tabs are Finder · Insights · Map · Shortlist · More (brief §5); Compare, Rent vs buy, Method and settings live
  in the More sheet. Shortlist tray is hidden on phones because its tab already carries the count.
- D11 Both navs (sidebar/rail and bottom tabs) are always rendered and switched by CSS at 640px, so the prerendered method page
  matches the app at every width (rendering by `usePhone()` made the app replace the static top on phones).
- D12 The LCP-before-app test runs in Chromium only: WebKit re-reports the unchanged paragraph (identical box) as a new, slightly
  larger candidate after React replaces it. Lighthouse, the brief's metric, is Chromium.
- D13 The width sweep (320–1920) runs in desktop Chromium; under phone emulation, resizing to 1440 leaves pinch-zoom state that
  inflates scrollWidth with no element out of bounds. The 375 px phone gate still runs with phone emulation.
- D14 Onboarding: two steps (budget presets, then goal with the real weights shown), on a bare `/` visit only, localStorage
  `onboarded`; Skip or any change made through the filter bar ends it.
- D15 The theme switch uses the plotter redraw (View Transition, clip-path scan with a wattle edge, 520 ms); without View
  Transitions or with motion off the theme simply changes.
- D16 A thin wattle line on a light sheet is under 3:1, so the budget line is a 2px wattle core inside a 4px ink casing:
  the casing carries contrast, the wattle carries the "state" meaning.
- D17 Addendums 1–4 adopted (2026-12-15). WIP P5 committed as 538b42c first. Brief §4 palette, wattle, terracotta/harbour
  series and the wattle focus ring are superseded by Addendum 3; D4 (compare palette), D16 (wattle budget line) are void.
- D18 Favicon and app icons keep a survey-tape peg (#FF6A2B on the field): they live outside the page, where the brand needs its
  one point of colour at 16px. Inside the app the logo peg is quiet ink (loud is reserved for the current suburb and actions).
- D19 Light --loud-text is #BA380A, one step darker than Addendum 3's #C43E0C: #C43E0C is 4.1–4.5:1 on a hovered row (tint over
  paper), below the kept 4.5:1 threshold. Row tints were also lightened (light #EEF3F1, dark #163034, field #133438, field tint .035).
  The loud hue itself is unchanged.
- D20 Primary audit (one loud action per screen): Finder desktop = "Open suburb" in the detail pane; phone = "Show N suburbs" in
  the sheet (the Filters button is `.btn-ink`); zero results = "Remove that filter". Readout/tap-card actions, tray actions, map
  "fit", suburb segment switch and the portal link became quiet.
- D21 Interim, until their phases rebuild them: the Insights donut (P9) hatches the unit arc; the Compare recharts bars (P7) use
  solid / hatch / outline / dots textures with A–D names; map markers for stations, hospitals and schools still use hues (P10).
- D22 Photo priority: high-reliability suburbs (a dwelling type with n ≥ 100 sales) first, then by 24-month sales volume as
  the stand-in for population, which the data does not hold.
- D23 Photo encoding (owner's P4b fix): one 3:2 crop (no page uses 4:5; it is added only where a page needs it), AVIF at
  400/800/1600w plus a single WebP 800w fallback, AVIF 800w ≤ 42 KB, ≤ 160 KB a suburb. Two photos with people as the subject
  were rejected by eye on a contact sheet (Edmondson Park, Lane Cove).
- D24 Plates (owner's P4b fix): FULL plates (OSM roads, rail, water, buildings) only for suburbs with no real photo and
  high-reliability data, capped at 400, Overpass ≥ 2 s apart and cached; every other suburb gets a boundary-only plate drawn
  locally from the ABS SAL 2021 boundaries (no network). Boundary-only plates credit ABS (CC BY 4.0); OSM plates credit
  "© OpenStreetMap contributors".
- D25 The current-suburb setter does nothing once its page has unmounted: MapLibre fires a popup "close" during teardown,
  which would otherwise rewrite the URL back to /map after "Open suburb".
- D26 Suburb fingerprint pools only figures that may be ranked (the same eligibility as "How this compares"); weekly
  rent is a postcode figure and is placed whenever it is shown. The peg states its percentile (share of the pool below);
  the LGA band is drawn only when at least 4 suburbs of the council have the figure.
- D27 "Against its neighbours" (Addendum 4 item 6) is titled "How does it compare with suburbs nearby?": the same
  dwelling type within 10 km by haversine distance; rural-centroid rows are excluded on both sides because their point
  is not where their homes are. Its band is the suburb's own p25–p75 of sales (the IQR the brief asks for).
- D28 "Where the money goes" (item 7) is year one only, from simulateRentVsBuy with the calculator defaults (suburb
  price/rent/gain where reliable, placeholders otherwise). Opportunity cost = return on deposit + fees; stamp duty is
  spread over the horizon; principal and any change in value are left out. The title says "(illustrative)".
- D29 Sunset scroll is CSS scroll-driven (animation-timeline: view()) on the hero only; without support, or with
  reduced motion / motion off, the hero stays in daylight colour and the ink overlay is hidden. Follow text is a sticky
  running head whose active link is the last section whose top passed 35% of the viewport.
- D30 Compare (P7): the dot plot scale per metric is the span of the chosen suburbs (+12% padding), not NSW, so small
  differences stay visible; NSW context is the traced fingerprint below. Overlapping marks step up and are labelled
  beside themselves. The takeaway names each suburb once and calls out resale gains with n < 30 as rough.
- D31 Difference from A: per cent for money and ratios, percentage points for yield and gain; lower-than-A bars are
  hatched so direction never rests on colour. The old recharts percentile chart is removed (the dots replace it).
- D32 Trace over is a toggle button (press-and-hold is not discoverable on touch); traced marks are open squares on a
  55% vellum strip. ChartCard gained `minRows` for charts of a chosen few (Compare ≥2, waterfall ≥1).
- D33 Design escalation lab (owner: "too ordinary"). impeccable `bolder`/`overdrive`/`critique` and frontend-design are not
  installed; scored by hand with the unslop rubric instead. Scores out of 5 (hierarchy / distinctiveness / sketchbook feel /
  data clarity, at 1440 and 390; screenshots in docs/design-lab/):
  finder-a paper split + atlas panel 4/3/4/4 = 15 (question broke one word per line in its column);
  finder-b one harbour-field chapter, mega question, atlas behind, full-width ruler 5/5/4/4 = 18 (chosen);
  finder-c contact sheet first 3/4/4/3 = 14 (results pushed down, budget below the fold on phone);
  suburb-a mounted full-bleed photo, name crossing its edge, dominant price 5/5/5/4 = 19 (chosen);
  suburb-b field panel + tilted photo 4/4/3/4 = 15 (name split mid-word on desktop);
  suburb-c plate first + title block 3/4/5/3 = 15 (price below the fold, name split mid-word).
  Losing variants and the /lab route deleted.
- D34 The masthead name is sized to its longest word (container query, `--chars`) so a suburb name never breaks inside a
  word; the photo credit moves into the photo's top edge so the crossing name never covers it.
- D35 Contact sheet: suburbs with neither photo nor plate show the ink drawing of their dwelling type (bungalow, units,
  eucalypt), never an empty frame. One link per frame stretched over it; the photo credit sits above (no nested links).
- D36 Finder order: hero chapter (question, ruler, count, filters in words + yield caveat, share actions) → contact sheet →
  filters and results → "Explore the numbers" chapter (narrator, ECDF, scatter). Suburb: masthead → running head →
  chapters (figures, In NSW, House or unit, Nearby, Ranks, Costs) with margin notes. Compare: pages → chapters.
- D37 Results table 768–1199px: short headers (Price, Rent, Yield*, P/R, Gain†, n) with the full label kept as the
  accessible name and a footnote; Archivo 87.5%; shortlist peg icon-only off the phone (aria-label + tooltip).
- D38 Phone hero dark block: credits.json (holds the LQIPs) is preloaded from index.html on Finder/Suburb/Compare, kept in a
  module cache so later mounts paint the LQIP on the first frame, and the hero's backing is paper, not field.
- D39 Rent vs buy (P8): answer first as a field chapter with the gap as the one mega figure; assumptions beside the lines
  (5/7 tablet, 4/8 desktop, the chart sticky while the long inputs scroll; a disclosure on phone); tornado chapter; market
  context and caveats last. The recharts line chart is replaced by a d3/SVG chart (recharts now unused in the app).
- D40 Gap fill diverging pair: solid ink-data tint where buying is ahead, ink-data-soft hatch where renting is ahead, so
  direction never rests on colour. Break-even = the loud peg on the year axis with a loud-text hairline. Scrub: the fill is
  clipped to the scrubbed year and a label rides it; a "Scrub the years" range gives the same to keyboards (aria-valuetext),
  and the text under it is not a live region (it would chatter on mouse move).
- D41 Tornado steps (one each way, others held): price and rent ±10%; mortgage rate ±0.5 pt; price growth, rent growth,
  return, purchase costs ±1 pt; deposit ±5 pt; ownership costs ±0.25 pt. A step "flips it" when the winner changes (ties
  under $1 are not flips). The flipping bar's label is loud-text: it is the decision's signature fact.
- D42 Atlas nearest-dot search is a linear scan over ~3,000 points (< 0.1 ms a pointer move) instead of a quadtree: no new
  dependency, same behaviour. Atlas layouts: geography, price ladder (lanes by type), yield × gain, evidence (sales behind the
  price, lanes by reliability). Missing or below-minimum figures go to a labelled tray, never to 0. Phone: shorter sticky
  Atlas on top; the step trigger line sits below it (72% down) so a step never changes behind the Atlas.
- D43 Funnel bands: centre ± z·√(τ² + k/n). Resale gain takes k from the pooled within-suburb IQR (σ = IQR/1.349, k =
  (1.2533σ)²) because a regression on 1/n gave k = 0 (flat bands that teach nothing); yield has no per-sale spread, so k and
  τ² are fitted on 1/n. Only shown figures (n ≥ 20) are used. Distance decay claims "halves every N km" only when R² ≥ 0.3
  within 80 km (houses yes, about 40 km statewide; units no). Frontier eligibility = rankable yield + rank-eligible gain of
  high reliability (n ≥ 100, not unstable). Hover on the new charts is a native title per mark plus the data table (v2:
  shared tap readout).
- D44 The Insights Map zoom story (Addendum 2 §4) moves to P10: it needs the MapLibre view P10 rebuilds.
- D45 KPIs are one ruled plate: the median typical price dominates (sized to its column by container query), the other four
  run beside it as a ruled ledger with n and the NSW comparison. Icons dropped (decoration).
- D46 Plates: Overpass answered 502 to most requests (about 10 fetched plates in 15 minutes), so this run caps FULL plates
  at 40 (owner's cap ≤ 400 stands); every other suburb gets a boundary-only plate drawn locally. The builder is resumable
  from .cache/osm: `node scripts/build-sketches.mjs --full 400` adds more when Overpass recovers (v2 backlog). The builder
  now skips Overpass for the rest of a run after three suburbs in a row fail (owner's rule).
- D47 Value hotspots (Addendum 4, chart 8) are hatched ink rings, not outlines of boundaries (the map has points, not
  polygons); method on the Method page (#hotspots); 68 statewide on the current data. Bivariate yield × gain = harbour
  lightness thirds × dot size thirds, validated as an ordinal ramp (#7aa6a8 / #3d7a80 / #0e2f33, light end 2.42:1). The
  existing five-step magnitude ramp starts at --sheet by the brief's own rule (light end 1.20:1); every dot keeps a 0.75px
  ink outline as the relief, and the data table carries the same values.
- D48 Pond ripple: survey rings at 5, 10 and 20 km on a canvas over MapLibre; suburbs light up with an ink ring (Addendum 3
  moved "wattle" to the two quiet inks; loud stays the current suburb's peg). Rural-centroid suburbs are neither the
  centre nor lit. "Within 10 km" is a vellum panel under the map (not over it), so the map stays usable on phones.
- D49 Overflow gate harness: `overflow()` now skips the marks inside an <svg> (each svg is still measured as a whole) and
  memoises the scroller lookup. With the analysis charts, Insights holds thousands of SVG marks and one sample took 1.7 s
  under parallel load, so the 3 s poll timed out on a page that had already settled. Same rule, same thresholds; the
  page's real sideways scroll (`extra`) is measured exactly as before.
- D50 Chart marks carry their label in a data-tip attribute instead of a <title> node; ChartCard shows one readout on
  hover (mouse) or tap (touch). It removed about 5,100 nodes from Insights and gives the analysis charts the tap readout
  the brief asks for (resolves the v2 note in D43). Keyboard and screen-reader users have the data table, as before.
- D51 A chart card's measured box has `contain: inline-size` and `overflow-x: clip`, and a chart far from the viewport
  defers its re-render after a resize until it comes near (useWidth deferOffscreen). A rotation then redraws only the
  charts on screen, and a chart awaiting its redraw is cut at its card edge instead of widening the page. Found by the
  overflow gate under full-matrix load (Insights held 12,672 SVG nodes).
- D52 Scrollytelling steps (Atlas and the Map zoom story) are chosen by scroll position: the last step whose top has passed
  the trigger line (50% of the viewport; 72% on phones, below the pinned figure). An IntersectionObserver band let a fast
  scroll skip the last step.
- D53 The Method page still loads only meta.json up front; the Data coverage chart asks for the suburb rows when it comes
  near (lib/needSuburbs.ts) and says "Loading the suburb rows…" until then. The prerendered shell renders the notebook
  rail too, so nothing moves when the app takes over.
- D54 Case study: figures come from the data at runtime; measured results (Lighthouse, test counts, devices) live in
  src/content/caseStudyResults.ts, filled in P12 from real runs, and nothing is shown while a value is null. Before
  shots are copies of the pre-redesign docs/images; after and analysis shots are taken from the build.
- D55 Explore ships behind a flag (src/lib/features.ts: VITE_EXPLORE=1, or ?explore=1 for a visit, remembered); the 404
  links to it only when on. Kinetic width type is applied to suburb names in the results table, the contact sheet, the
  view tables and the Atlas readout (widen on hover/focus, or when current on touch), and the suburb h1 narrows from
  125% to 100% as it scrolls up to the running head; nowhere else.
- D56 Ink preloader is the route Suspense fallback, hidden by CSS for the first 300 ms (no timer, no fake delay) and
  drawn once (static with motion off). It keeps the "Loading page" status text that screen readers and the e2e
  open() helper rely on. Plate turn uses React Router's viewTransition on the sidebar links only (tablet/desktop
  navigation); phones and reduced motion get no animation, and html.plotting keeps the theme-switch transition.
- D57 Peel the corner is on every ChartCard and the Insights key-figures plate. Note content is rendered only while
  open (no duplicate text when closed), the toggle keeps one name ("Method note for …") with aria-expanded, and
  closing returns focus to the corner. The hint shows on the first plate a visitor meets until they peel once.
- D58 Paper-cut Sydney ships as the Case study hero only (landscape and portrait compositions; scroll opens the planes
  by translate/scale; static with motion off). The first-visit backdrop on the Finder is moved to the v2 backlog:
  the Finder's first screen is the results, and a backdrop would compete with them.
- D59 Explore stays behind its flag (known-failing budget test, e2e/explore.spec.ts, test.fixme with a TODO). My
  budget: first draw < 1.5 s, median frame < 20 ms, worst frame < 120 ms, ≤ 250 DOM tiles. After five attempts
  (cached inks, hiding the DOM layer while zooming so the canvas carries the motion, centre-first image batches of
  8 a frame, memoised cards), panning and zooming meet the median on phone, iPhone and desktop, but settles still
  spike to 130–400 ms and the iPad medians sit at 21–31 ms, even with images off. Next step (v2): pre-rasterised
  plate thumbnails and a canvas-drawn thumbnail level. The functional test (map level, cards at the current suburb,
  Enter opens it) runs on every project. Wheel zoom needs the wall engaged (pressed or focused) or a pinch, so the
  wall never traps page scroll; a hint says so. A zoom that hides the layer hands focus to the wall.
- D60 P11 audit against §9: shipped before P11 were the Atlas (P9), odometer counts (FilterBar; KPIs count up on change
  via useCountUp), plotter theme switch, live chart tweens and FLIP rows, the Method reading rule and the
  micro-interactions. Added in P11: (a) the first-visit intro on "/" (landing only: the navigation entry must be "/"
  with no search; motion on; once per browser; any input skips; overlays the title block, the page renders beneath).
  Its counts are real: 3,020 suburb rows, 307,546 sales over 24 months (sum of each row's own 24-month sales) and 126
  councils. The brief's example "1.4M sales · 1.9M rental bonds" is not used: bond counts are per postcode and would
  double count when summed. (b) The stamp: one loud ring plus a ghost of the name flying to the visible tray count, on
  add only. (c) The shared-element morph: Finder row name → suburb title (view-transition-name set on the clicked
  row only), on every tier; the page itself still swaps at once on phones. Back does not reverse the morph (popstate
  navigations don't start view transitions in React Router); logged for v2. (d) Evidence rules: dashed and dotted lines
  in a chart fade and settle in once, after the solid marks, when the chart is first seen; print and motion off show
  them at once. Not built: (e) the map boundary drawing in wattle, because the data contract has no suburb geometry
  and must not change. The ripple's loud peg and rings mark the selection instead. Also fixed: the selected Finder
  row's 4px bar covered the first letters of its cells in the stacked layout.
- D61 Independent audit (fresh subagent, read-only; scores and findings go in FINAL_REPORT). Fixed: C1 Compare's
  highest/lowest cells use an ink rule plus badge, not loud. C2 the masthead price rounded with toFixed ($2.52M)
  where every other figure says $2.53M; it now rounds like formatPrice. M1 area and house-vs-unit counts said "n="
  for a count of suburbs; now "N suburbs" (the n≥20 sales rule is per suburb and unchanged). M2 the score maths is
  unchanged; the top-list sentence now says when the top is a tie and when the leaders are missing a part (Partial
  data). M3 the donut is a full ChartCard (takeaway, how to read, table, PNG, too-few, hidden count). M4 the Atlas
  gets "How to read this" (per layout) and PNG (canvas export with the same title, takeaway and footer). M5 the phone
  Filters button sits at the end of the filter section while it is on screen and floats only after; a fixed slot
  keeps the page from shifting. M6 wide master-pane result cards lay figures four across. M8 mini-map amenities are
  ink (shape tells them apart); the suburb itself is loud. M9 Explore photos are duotone; the current one blooms.
  M10 decay ticks are short ($500k, $1M); narrow frontier labels flip left near the edge; the ruler's end labels
  respect their anchors; the waterfall rent label moves inside its bar near the buy line; the ruler readout stays
  inside at $5M. M11 "yield higher than 2%" now says "of them" (a percentile). m1 map zoom is 44px on touch. m2 the
  Shortlist's primary is Compare; the paper-cut cliffs are quiet ink. m7 the notebook rail picks the section by
  position (it could mark the last one at the top). M7 partly: the Finder hero's minimum height is 64svh (was 80vh)
  so results show on a laptop. Declined: collapsing filters by default on Insights, Map and Compare. The original
  acceptance criteria (and their e2e tests) use those filters directly on desktop. Kept as decided: the Tornado's
  loud flipping label (D-earlier, the decision's key fact); the repeated "not financial advice" line in the footer
  credit (licence attribution text). Left for v2: Method title block (m9), unlike-for-like note in Compare (m5),
  on-the-spot basis note for postcode prices (m6), off-scale chart font sizes (m8), inline term/n buttons under 44px
  (inline text is exempt under WCAG 2.5.8).
- D62 Phone Filters button (full e2e, iPhone): a tap right after a scroll could be lost on WebKit. The observer's "park"
  update, queued by the scroll, committed between pointerdown and click, so the click landed on the section. The
  park/float answer now settles for 120 ms and waits while a press on the button is in progress. 16/16 repeats pass.
- D63 Lighthouse (P12): desktop layout shift was 0.29 on every page (the footer sat on screen while data loaded, then
  moved); the page body is now at least a screen tall (CLS 0 to 0.005, desktop 95–98). On "/" the loading screen is the
  hero's own field and question, so nothing moves when data arrives. The Atlas's dimmed steps go from 0.55 to 0.8
  opacity (4.92:1). Mobile performance (61–79) stays below the baseline (71–98): the largest paint now waits for the
  408 KB suburb file, which the local preview sends uncompressed; production is measured after deploy and its numbers go
  in the Case study. The Lighthouse script gains `--all` (best practices and SEO) for that table.
- D64 Screenshots: the pre-redesign images move to docs/images/before/; docs/images/ holds the new desktop, iPad and phone
  shots. README "GIFs" are stills: ffmpeg is not installed.
- D65 Release: the owner approved pushing once the Definition of Done passes and FINAL_REPORT.md is committed (normal
  push, PR, merge commit, tag v2.0.0, release). `gh` is not logged in on this machine, so the steps that need it wait for
  `gh auth login`.
- D66 `check:build` was stale: its file list predated the photos, plates and case-study images, and it looked for the
  Inter font replaced in P2. The list now names those asset folders by pattern and the check looks for Archivo. The
  property-data checks and size budgets are unchanged (first-load JS 239.8 KB of 250 KB).

## v2 backlog

- Boundary geometry in the data contract (with the owner's agreement), for the map draw-in and real suburb shapes.
- Explore wall on WebGL or OffscreenCanvas to meet the iPad frame budget, then remove the flag.
- Reverse morph on Back; shared-element transitions between Compare and Suburb.
- Method title block; mixed-type note in Compare; postcode-basis note beside each affected price.
- Chart text on the type scale (no 10–11 px); larger inline n and term buttons.
- Mobile LCP: paint the Finder's results shell before the data, or split the suburb file by region.
- More licence-checked photos (now 22.9% of places).
- README GIFs once ffmpeg is available.
