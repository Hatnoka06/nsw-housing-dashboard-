# Lotline redesign: plan

Resume with: "read web/PLAN.md and continue". The brief is `web/REDESIGN_BRIEF.md` (re-read it after any compaction).
Branch `redesign/lotline`. Commit after each phase. Never push. Never touch the Python pipeline, `/data` or `web/public/data`.

## Phases

NEXT: Release (owner-approved): push branch, Vercel preview smoke test, PR, merge commit, production smoke test, README and repo settings, tag v2.0.0 and release. gh needs `gh auth login` first.

Addendums 1–4 (REDESIGN_BRIEF.md) were added after P4. Later wins: Addendum 3 replaces every colour rule (two quiet + one loud).
The owner's scope note keeps the 12-phase plan, data rules, tests, device matrix and DoD; new work slots into it.

- [x] P1 Critique and shape → PLAN.md, PRODUCT.md, DESIGN.md (device layouts per page)
- [x] P2 Tokens, fonts, icons, motion primitives, contrast and validator tests
- [x] P3 Shell: sidebar, rail, bottom tabs, title blocks, command palette, trays, filter bar and phone sheet, onboarding strip
- [x] P4 Shared components and chart kit (axes, tooltip/tap readout, legend, table view, export, takeaway, skeletons)
- [x] P4a Art direction: Addendum 3 colour (tokens, contrast + palette tests, every built component), shape/hatch identity,
      ink primitives (InkLine/InkRect), paper fibre, vellum, photo frame, credits UI, rendered style sheet in DESIGN.md
- [x] P4b Asset pipelines: fetch-photos (Wikidata P18 → Commons, licence-checked), build-sketches (OSM Overpass → SVG plates),
      sharp processing, credits.json, coverage report in PLAN.md; budgets 60 MB photos / 25 MB plates
- [x] P4c Current suburb (?s=, top-bar chip) and the deterministic narrator (src/lib/narrate.ts) with tests
- [x] P5 Finder: budget ladder + ECDF "Share of NSW you can afford", results, iPad master–detail, POUR, narrator panel
- [x] P6 Suburb: fingerprint, Sunset scroll + Ink reveal, Follow text, "Against its neighbours", "Where the money goes"
- [x] P7 Compare: aligned dot plots (shapes ●○■□ + A–D), diverging diff, Spread + Flip, Trace over, waterfall
- [x] P8 Rent vs buy: cumulative lines, break-even peg, tornado, Scrub the years
- [x] P9 Insights: Atlas scrollytelling, price vs rent isolines, funnel plot, distance decay, frontier (Map zoom story → P10, D44)
- [x] P10 Map: harbour ramp, size-by-n, bivariate (lightness × size), Pond ripple, Value hotspots (+ Insights Map zoom story)
- [x] P10b Method field notebook + Data coverage chart; Case study page (/case-study) with Analysis section
- [x] P10c Signature craft: Paper-cut Sydney, kinetic width type, peel the corner, ink preloader, 404, plate turn; Explore wall last
- [x] P11 Remaining signature motion
- [x] P12 Harden, optimize, audit, polish, full device matrix (after an independent subagent critique)

## Baseline (before any change, commit 42b1a58)

- `npm test`: 199 passed. `npm run build` + overflow gate (375 px): 13 passed.
- First-load JS on the Finder route (scripts/check-build.mjs): **223.8 KB gzip**; total first load 679.9 KB.
- Lighthouse (lighthouse/summary-default.json, single run): `/` mobile 91 perf / 100 a11y, desktop 100/100;
  `/insights` 96/100 mobile, 100/100 desktop; `/map` 71/100 mobile, 80/100 desktop; `/shortlist` 98/100, 100/100.
  CLS 0 to 0.007. 3-run medians: `/` mobile 88, `/map` mobile 56, `/method` mobile 100.

## P1 critique (current app, scored by hand; impeccable is not installed, see DECISIONS)

Scale 0–10 per dimension: hierarchy (one focal point, order of tasks), identity (looks like this product and nothing else),
data form (each question in its clearest chart), devices (designed per device, not shrunk), craft (type, spacing, copy, states).

| Page | Hierarchy | Identity | Data form | Devices | Craft | Total /50 |
|---|---|---|---|---|---|---|
| Finder | 4 | 2 | 5 | 5 | 6 | 22 |
| Insights | 4 | 2 | 5 | 5 | 6 | 22 |
| Suburb | 5 | 2 | 5 | 5 | 6 | 23 |
| Compare | 5 | 2 | 4 | 5 | 6 | 22 |
| Rent vs buy | 6 | 2 | 5 | 5 | 6 | 24 |
| Map | 6 | 3 | 6 | 5 | 6 | 26 |
| Shortlist | 6 | 2 | 5 | 5 | 6 | 24 |
| Method | 7 | 3 | 7 | 6 | 7 | 30 |

Top problems per page:
- **Shell (all pages):** glassmorphism on a blurred gradient mesh, floating rounded-3xl cards with soft shadows, blue filled pills for nav
  and toggles, Inter, a Lucide icon on every nav item and KPI: every section 6 tell at once. The product has no name or mark ("NSW Housing").
  Data window hides in a sidebar card; pages do not state it.
- **Finder:** the first screen is a filter form; the first result sits below the fold on every device (phone: below two screens).
  A scatter chart sits between the filters and the results. Budget is a bare number field plus a slider with no idea of the market
  under it. Results are a dense table; the score is a number with no visible make-up. No onboarding for a first-time user.
- **Insights:** five identical KPI boxes with icon chips and delta pills; a donut for a 2–3 way split; charts stack single-column even
  at 1440 px, with no hero. Reliability is a bar chart of shares rather than the rows themselves.
- **Suburb:** six identical cards that lift on hover; headline numbers have no context until a percentile card far below; the header
  crowds four actions. No sense of where this suburb sits in NSW at a glance.
- **Compare:** grouped bars of percentiles (one colour per suburb, four series in a cluster) are hard to read; the table repeats it.
- **Rent vs buy:** single line chart, no sense of which assumption matters; the answer sentence is far from the inputs on phone.
- **Map:** works, but the legend is tiny, measure switch is a pill row, no bivariate view, selection has no ceremony.
- **Shortlist:** star icon, a table of badges; no route onward to Compare or Rent vs buy beyond one button.
- **Method:** strongest page (good copy); long single column without a reading aid.

## Shape (IA and per-page task)

Path: budget + goal → Finder shortlist → Suburb fingerprint → Compare → Rent vs buy. Every screen hands to the next step.

| Page | The one job | Focal point | Hand-off |
|---|---|---|---|
| Finder `/` | Which suburbs fit my budget and goal? | Budget ladder + first result | Shortlist / Compare tray, open suburb |
| Suburb `/suburb/:id` | Is this one worth a visit? | Title block + fingerprint verdict | Shortlist, Compare, Rent vs buy |
| Compare `/compare` | Which of these is better on what? | Aligned dot plots A–D | Rent vs buy for one |
| Rent vs buy | Should I rent or buy here? | The answer sentence + break-even peg | Tornado: what would change it |
| Insights | What does the market look like under my filters? | The Atlas | Finder with the same filters |
| Map | Where are they? | The map | Suburb |
| Shortlist | My candidates | The list with evidence | Compare these, Rent vs buy |
| Method | Can I trust it? | Reading column | — |

## DECISIONS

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

## P3 notes
- Verified: tsc, 235 unit tests, tells clean, build + overflow gate (phone 375 + width sweep 320–1920), e2e on phone, desktop,
  WebKit iPhone 15, iPad Pro 11 portrait and landscape all pass. Screens checked at 390×844, 820×1180, 1180×820 (WebKit) and
  1440×900 (Chrome), light and dark.
- To do in P12: Method page still uses its prerendered plain header; convert to a title block with the prerender test.
- e2e updated for brief-driven IA: tabs (Map replaces Compare), phone sheet button "Show N suburbs" (was "Apply"), search via the
  palette trigger, shortlist tray is a button.

## P4 notes
- `components/charts/kit.tsx`: Tick (mono), Label, GridLine, AxisLine (ink), RefLine (evidence grammar: solid 2px / dashed /
  dotted), BudgetLine (wattle core in an ink casing, D16), Legend, Skeleton (hairline outlines drawing in). ChartCard: ruled
  takeaway, ghost "How to read this"/PNG/table actions, clip-reveal popover, "Too few suburbs to chart" with n and the minimum.
  ChartTip: hover readout and a bottom-anchored tap readout above the tabs. Card no longer staggers or lifts (brief §6/§9).
  Recharts axes and tooltips follow the same grammar by CSS until P7/P8 replace them. Mark radius capped at 2px.
- D16 A thin wattle line on a light sheet is under 3:1, so the budget line is a 2px wattle core inside a 4px ink casing:
  the casing carries contrast, the wattle carries the "state" meaning.
- Known, fixed by the rebuilds: on phones the Insights price ladder's median label collides with the budget label (P5/P9).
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

## Asset coverage (P4b)

- Photos: 458 of 1,996 suburbs (22.9%) have a licence-checked Wikimedia Commons photo with a visible credit; 57.9 MB
  (budget 60 MB). Every other suburb falls back to its plate.
- Plates: 1,996 of 1,996 suburbs (100%); 40 full OSM plates (roads, rail, water, buildings), 1,956 boundary-only plates
  (ABS SAL 2021 boundary, survey line, pegs, north arrow, scale bar); 5.6 MB (budget 25 MB). See D46.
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

### Phone and visual fix (2026-12-16)
- D67 Root causes. Clipped count and crooked double frame: the parked Filters button was `position: static`, so its offset
  `::after` frame measured itself against the whole filter block. Text under the clock: sticky heads stopped at the top of the
  screen while the top bar scrolled away. Both fixed at the cause: offset frames are gone everywhere, and the top bar is sticky,
  solid and includes `--safe-top`.
- D68 Round button half off-screen: no round or off-screen fixed element exists in our pages (checked on all nine). It is most
  likely the Vercel toolbar, which only preview deployments show. CSS hides `vercel-live-feedback` on touch screens; that element
  name is not confirmed on the live preview. The sure switch is the project's toolbar setting in the Vercel dashboard.
  Our own floating Filters button is removed too.
- D69 Quieter language: hairlines and tint fills instead of 1.5–2px ink boxes, 4px control radius (was 2px), underlined tabs, no
  index-card tabs, photo corners, tilts or ink bleed. This replaces parts of Addendum 3's escalation; the owner's newer brief wins.
- D70 Contact sheet: the best ranked suburbs are mostly small towns without a reusable photo, so the first screen showed outlines.
  It now shows the best ranked suburbs that have one, titled "Best ranked with a photograph", each with its real rank, n and
  credit. The ranking itself is unchanged.
- D71 Suburb masthead: the name no longer overlaps the drawing; the price is the one big number.
- D72 Critique was done in one context by the author, without separate reviewers, so its scores are self-scored.
- D73 The owner asked for a dev server for the whole session; this overrides "stop the dev server". `postbuild.mjs` gets its own Vite
  cache folder, because sharing one broke lazy routes on the running dev server after each build.
- D74 GSAP without `@gsap/react`: that package imports GSAP up front. `src/lib/scrollKit.ts` loads GSAP and ScrollTrigger on demand,
  builds scenes in a `gsap.context()`, reverts them on unmount, and switches ScrollTrigger off when no scene is left (once loaded it
  asks for a frame for ever).
- D75 Paper grain is now a small PNG (`scripts/fibre.mjs`) instead of a live SVG filter, and only where there is a mouse. With the
  sticky bars, Safari repainted the whole screen on every scroll step; the tiles alone took a Finder scroll from 16 to 61 ms a frame.
  Phones and tablets get flat paper.
- D76 The plate turn and the row-to-title morph had never played: `BrowserRouter` ignores the router's `viewTransition` option, and
  a check found 0 transitions in Chrome and WebKit. An earlier report listed them as done; that was wrong. `src/lib/pageTurn.ts`
  now starts them, reverses the morph on Back and puts the opened row back where it stood.
- D77 Removed: the letter-width animation on suburb names (it laid out text on every frame). Shortened: the first-visit rain, the
  ripple, the theme switch and the compare page turn.
- D78 Sunset scroll: the two later lights are printed once on a canvas from the photo already loaded, then only faded. No filter runs
  while scrolling.
- D79 Atlas: dots are blended into one pixel buffer per frame instead of about 3,000 drawing calls. No worker: OffscreenCanvas was
  not needed once that was done, and it would have complicated the theme and the hit test.
- D80 Chart placeholders are as tall as the real chart on phones and wider screens, and charts are built one at a time.
- D81 Playwright's WebKit has no CPU throttling, so the 4x slowdown is measured on a Chromium phone and WebKit runs at full speed.
- D82 Motion numbers are compared by alternating the old and new builds run by run. Measured in two blocks, the old build itself came
  out up to twice as slow the second time, so the first "after" block was thrown out.
- D83 Owner's follow-up, ranking: a row that misses a weighted measure ranks after every complete row, whatever its score, and its score
  is marked "partial" in lists. Prestige rows have no ranked yield, so they always follow.
- D84 Owner's follow-up, buttons: the default button is a hairline with no fill, everywhere. On a suburb page "Add to shortlist" is the
  one loud action; "Open rent vs buy" at the foot became a hairline so there is no second one.
- D85 The first-visit intro lives inside the Finder's title block, which clips it. It no longer opens taller than the block.
- D86 Photo authors are cleaned by `scripts/photo-author.mjs`; `fetch-photos.mjs --authors only` applies it without the network. "Assumed
  author" and "uploader" are kept as short notes, because Commons does not confirm those people as the author.
- D87 The top bar names the current suburb on phones. Under 368 px the word "Lotline" gives way to it; the logo mark stays.
