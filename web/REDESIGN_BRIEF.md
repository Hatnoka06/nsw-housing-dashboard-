You are a senior product designer, data-visualisation designer, motion designer and front-end engineer. Rebuild this NSW Housing Dashboard (React 19 + Vite + Tailwind v4 + Recharts + d3 + MapLibre + framer-motion, in /web) into the best suburb-screening tool a Sydney buyer or investor has ever used: a distinctive identity nobody has seen before, every dataset shown in the clearest form for its question, a few unforgettable motion moments, and first-class on iPhone, iPad and desktop.

Work CONTINUOUSLY from start to finish in this session. Do not stop to ask me anything. Stop only when the Definition of Done (section 13) passes.

## 0. Start here
1. Save this entire brief verbatim to `web/REDESIGN_BRIEF.md`. Re-read it whenever your context is compacted or you resume.
2. Create branch `redesign/lotline`. Commit after every phase. Never push. Never touch the Python pipeline, `/data`, or `web/public/data`.
3. Create `web/PLAN.md` with the phases from section 12 as checkboxes, plus a `DECISIONS` log. Tick items as you go so any new session can resume with "read web/PLAN.md and continue".
4. Autonomy rule: when a skill asks for a user decision (impeccable's concept roll, decision page, overdrive directions, build path, or any AskUserQuestion), do NOT ask. Use the pinned choice in this brief. If the brief does not cover it, choose what best serves the user's task, log it in DECISIONS with one line of reasoning, and continue. The only things you must never do without me are: push, delete data files, or change the data contract.

## 1. Skills (in ~/.claude/skills): use each one for its job, at the step named
- karpathy-guidelines: read first and apply all session (surgical changes, verifiable success criteria, no over-engineering).
- impeccable: run its context step once. Sequence: `critique` the current app (scores plus the top problems per page; save to PLAN.md) → `shape` (IA and per-page tasks) → the visual world in sections 3–5 is PINNED (skip the concept roll; the brief wins) → read reference/craft-floor.md before every UI edit → `layout` → `typeset` → `colorize` (within the palette) → `clarify` → `onboard` → `adapt` → `animate` + `overdrive` (directions already chosen in section 9) → `harden` → `optimize` → `audit` → `polish`. Turn on its design detector hook (`/impeccable hooks on`) and fix what it flags. Write PRODUCT.md and DESIGN.md as impeccable expects.
- dataviz: load before writing ANY chart. Follow its 7-step procedure for every chart, run `scripts/validate_palette.js` on every categorical or bivariate palette in light AND dark (with --surface set to the real surface), and check every chart against references/anti-patterns.md.
- frontend-design: for composition and typographic decisions where impeccable is silent.

## 2. Non-negotiables (product truth)
- Data, maths, URL params, shareable links and the data contract do not change. Factual and method claims do not change. UI microcopy may be improved; list every changed string in the final report.
- Data principles stay visible everywhere: every median shows its n; below 20 it is not shown; missing is never 0 and never plotted at 0; gross yield always says "before costs"; weak figures are never ranked or highlighted, by any element or animation; no chart implies a time series, trend or forecast; no individual sales.
- Keep prerender, the no-flash theme script, keyboard access and screen-reader labels. Every chart has a computed one-line takeaway, a "How to read this" popover, a table view and PNG export, and shows "Too few suburbs to chart" below 10 rows.
- tests/contrast.test.ts: rewrite it for the new surfaces (including every text-on-field pair) but keep every threshold: text/muted/accent ≥4.5:1, button and flag text ≥4.5:1, marks ≥3:1. Add a test that runs the dataviz validator on the house/unit pairs.
- `npm run build`, `npm test` and `npm run test:e2e` pass. Lighthouse performance and accessibility ≥ current on mobile and desktop. No animation delays LCP or blocks a task.

## 3. Brand
- Name **Lotline**, descriptor "NSW suburb screening". Update the title, meta, OG tags, lockup and README (keep "NSW Housing Dashboard" as the README subtitle).
- Logo mark: custom inline SVG of an irregular four-sided land parcel (about 1.6px ink outline, miter joins) with a filled wattle (#F4C430) survey peg on the top-right corner. It must read at 16px. Also make the favicon (SVG plus a 180px apple-touch-icon) and a web manifest icon. On first load the outline draws itself (stroke-dashoffset, 600ms) and the peg drops in last.

## 4. Visual world: "survey plan × Sydney rooftops" (pinned)
The interface is a NSW deposited plan in ink on drafting film, set in a deep harbour field, with terracotta roofs, harbour glass and wattle gold. NOT a blueprint, NOT cream editorial, NOT glassmorphism, NOT neon-on-black, NOT a generic SaaS dashboard.

Signature grammar: evidence = line quality, as in survey plans (solid = surveyed, dashed = not). High reliability = solid 2px rule, medium = dashed, low = dotted plus muted text. Use it on KPI evidence rules, range bars, chart reference lines, map legend and badges, always together with the text label.

Colour strategy: COMMITTED. A deep harbour field carries about 30–35% of every screen (sidebar or rail, page title blocks, the Atlas stage, the footer), in both themes.
Light: --bg #F1F2EE, --sheet #FBFBF8, --field #0E2F33, --on-field #E8EEEA, --on-field-muted #9FB8B5, --text #12211F, --muted #4A5650, --line rgb(18 33 31 / 0.14), --accent #0E2F33, --accent-contrast #FFFFFF, --highlight #F4C430, --on-highlight #12211F, --house #C2461B (terracotta), --unit #00809E (harbour), --rural #6B726E, --low #7D8580.
Dark: --bg #0B1A1C, --sheet #12262A, --field #0E2F33, --on-field #E8EEEA, --on-field-muted #9FB8B5, --text #E8EEEA, --muted #9FB8B5, --accent #F4C430, --accent-contrast #0B1A1C, --highlight #F4C430, --on-highlight #0B1A1C, --house #E8703F, --unit #1FA7B2, --rural #9AA59F, --low #87928C.
Rules:
- On any --field surface, ALWAYS use the dark-theme house/unit values (#E8703F, #1FA7B2), even in light theme. Both pairs are already validated; re-run the validator in tests.
- Wattle means state, never data identity: active nav, selected suburb, budget line and budget card, crosshair, focus ring (2px wattle outside a 2px field ring), stamp ring, odometer flash. On light surfaces wattle is only a FILL with --on-highlight text, never a thin line or text on its own.
- Text never takes a series colour; identity comes from marks, legends and labels.
- Sequential = harbour, one hue from --sheet to #0E2F33. Bivariate yield × gain map = harbour × wattle 3×3. Diverging "vs median" = wattle-ochre ↔ harbour with a grey midpoint; never on a chart that also shows house/unit colours. Compare (up to 4): terracotta, harbour, a dark wattle-ochre that passes 3:1, and ink grey, plus A–D letter markers; validate it. Status good/warn/bad: derived from this world, distinct from the categorical slots, always with an icon plus label.
- No glow, no gradients, no blur, no backdrop-filter, no card shadows. Depth comes from flat fields, 1px hairlines and type weight.

Shape: 2px radius on controls, 0–4px on sheets, no pills anywhere (only true circles: pegs, dots). Primary button = field fill with white text (wattle fill with ink text on dark field); secondary = 1px ink outline; ghost = text with a wattle underline on hover. House/Unit is a segmented control. Every page header is a survey-plan TITLE BLOCK: a ruled box on --field with the big title on the left and Martian Mono context cells on the right (data window, count, segment). The suburb title block shows suburb, LGA, postcode and dwelling type as ruled cells, like a lot/DP reference box. A faint 24px survey grid (about 5% opacity) is allowed only on the field behind title blocks and the Atlas.

## 5. Type and icons (pinned)
Fonts: install @fontsource-variable/archivo and @fontsource-variable/martian-mono and import their `wdth.css` entries (width and weight axes). Remove Inter.
- Display (logo, h1, suburb name, KPI numbers): Archivo, font-stretch 125% for h1 and logo, 112% for KPI numbers; weight 750–800; letter-spacing -0.03em; line-height 1.0–1.05. Units (M, %, /wk) in weight 400 at about 60% size on the baseline.
- UI and body: Archivo 100%, weights 400/500/600, body 15–16px, line-height 1.55, max 65ch.
- Dense tables and the Compare grid: Archivo 87.5% at 13–14px (the width axis lets more columns fit without shrinking the size).
- Martian Mono, font-stretch 87.5%, 11–12px, ONLY for evidence and codes (n=, postcode, basis, data window, axis ticks, title-block cells), with uppercase labels and +0.04em tracking.
- tabular-nums wherever numbers stack or update. Scale tokens: 12/14/16/20/28/44, desktop h1 clamp(32px, 4vw, 52px). No ad-hoc sizes.
- Preload only the two latin woff2 files above the fold, font-display: swap, and fallback @font-face with size-adjust/ascent-override tuned to Arial so the swap causes zero layout shift.
Icons: a custom set in src/components/icons/ (24px grid, 1.5px stroke, square caps, miter joins, currentColor). Each brand icon carries ONE survey peg that is hollow at rest and fills wattle with the spring when active. Draw: Logo; Finder (three ruled rows, peg on the first); Insights (L-axis, three rising dots, the top one the peg); Map (two adjoining irregular parcels, shared corner pegged, one dashed edge); Compare (two parcels over a dimension line with end ticks); Shortlist (survey peg: circle head on a post with a ground line; replaces the star, and the "Shortlist" label always stays visible next to it); Rent vs buy (gable house split by a dashed centre line); Method (plan sheet with a title-block corner and a parcel inside); Day/Night; Command palette (magnifier with a crosshair). Pixel-snap each icon at 16/20/24px. Utility icons (close, chevrons, external, download, copy, info, sort) use Lucide only through one <Icon> wrapper that enforces strokeWidth 1.5, absoluteStrokeWidth, square caps and miter joins. Icons only where they speed recognition; never decorating headings. Put a rendered icon sheet (light, dark, on field) in DESIGN.md.

## 6. Must not look template-made or AI-made
Ban and actively hunt for these tells (impeccable's detector plus your own review at every phase): glassmorphism or blurred blobs; purple or blue gradients, gradient text or gradient buttons; glowing borders and neon; rounded-2xl cards with soft shadows in identical grids; three equal feature cards; centred hero with a pill badge above the title; generic Lucide icons on every label; emoji; Inter/shadcn default look; "Welcome back" or marketing filler copy; badges on everything; identical padding on every container; decorative stagger on every section; stock illustrations; dashboard KPIs as four identical boxes.
Positive craft to replace them: a 4px spacing system with deliberately varied rhythm (tight inside groups, generous between); asymmetric compositions driven by content (title blocks, ruled indexes, data-first layouts); optical alignment (numbers right-aligned on the decimal, hanging units, icons optically centred); real data in every empty, loading and error state; one clear focal point per screen; copy that sounds like a sharp local analyst, not a SaaS template.

## 7. Information architecture and UX
The user arrives with a budget and a goal and leaves with a shortlist and a rent-or-buy answer. Every screen moves them one step along that path.
- First run (impeccable onboard): Finder opens with an inline two-step strip, not a modal: Budget → Goal (Live in it / Invest / Custom). Results update live behind it. It is skippable, never shown again once a filter is set, and deep links bypass it.
- Persistent journey: Shortlist (n) and Compare (n) trays in the top bar with one-tap "Compare these" and "Rent vs buy for this".
- Global search (/ and ⌘K) becomes a command palette: suburbs, postcodes, LGAs and pages, with keyboard navigation and recent items.
- Filters: one bar with Simple/Advanced as specified in BUILD_SPEC 5.7. Zero results name the most restrictive filter, with a one-tap "Remove it".
- Every number is traceable: hover or tap shows median, n, basis and window. Every page shows the data window in its title block.

## 8. Data representation (dataviz procedure for each)
1. BUDGET LADDER (Finder input): the budget slider sits on a live histogram of suburb prices for the current filters (log scale, house and unit as two thin layers). Left of the handle is filled, "Within budget" and "Stretch (p25 ≤ budget)" zones are labelled, and the count rolls while dragging.
2. FINDER RESULTS: Within budget and Stretch as two separate groups. Each row has a bullet bar (IQR band in the dwelling colour, median tick, budget line) and the score as a stacked bar of its weighted components (affordability, yield, growth as three ink lightnesses with 2px gaps and a legend). A "Partial data" row shows the missing part as an empty dotted segment. A sortable table view toggle stays.
3. SUBURB FINGERPRINT: under the hero numbers, one row per metric (price, weekly rent, gross yield before costs, price to rent, annual gain): all eligible NSW suburbs of the segment as a faint strip/beeswarm, the LGA range as a band, and this suburb as a large peg with its percentile. Plus a computed verdict sentence ("Cheaper than 62% of NSW house suburbs; yield higher than 71%").
4. COMPARE: aligned dot plots, one row per metric on a common scale, suburbs as lettered A–D dots, best value marked only for directional measures, n beside every value. Then a difference view against the first suburb as diverging bars. No radar.
5. RENT vs BUY: cumulative net-cost lines with the gap filled in diverging colour and a wattle break-even peg on the year axis. Add a SENSITIVITY TORNADO: how far ±1 step of each assumption moves the result, sorted, with the one that would flip the decision called out in a sentence. Defaults stay labelled as illustrative.
6. INSIGHTS (BUILD_SPEC 5.6 questions, best form for each): price histogram with a budget line; yield × gain scatter with median quadrants in the reliability grammar; price-to-rent as a ranked dot plot; LGA range bars plus a yield heatmap with n per cell; house vs unit dumbbells per LGA; reliability as a unit chart of all 3,020 rows (one square per suburb-segment, grouped by sample band and flag); top lists as compact bar lists with n.
7. MAP: circles on the harbour sequential ramp, size by n, rural centroids dashed. Add a BIVARIATE "Yield × gain" mode (validated 3×3 with a square legend). Brushing in Insights highlights the same suburbs on the map.
Every chart: ink axes, mono ticks, a recessive grid, a hover/tap layer (crosshair or per-mark tooltip with median, n, basis), hit targets bigger than the marks, a legend for ≥2 series, text in text tokens, and a texture fallback for forced colours and print.

## 9. Motion and signature moments (pinned)
Tokens in src/lib/motion.ts: 120/200/320/600ms; ease-out cubic-bezier(0.16,1,0.3,1); one spring (stiffness about 420, damping about 34); no bounce; exits faster than entrances. A `useMotionOK()` hook covers reduced motion plus a "Motion off" setting. Animate only transform, opacity, clip-path and stroke-dashoffset in the DOM; mass point animation goes in canvas.
1. THE ATLAS (hero): a canvas 2D component drawing every suburb row as a dot on --field (DPR capped at 2, typed arrays, quadtree, a rAF loop that sleeps when idle and pauses offscreen). Layouts: GEOGRAPHY (lat/lon, forming NSW), YIELD × GAIN, PRICE LADDER. Switching morphs every dot with a distance-based stagger (≤1100ms). Missing values glide into a labelled "Not enough data" tray, never to 0. Filtered-out dots dim and shrink. Hover or touch shows a wattle survey crosshair snapping to the nearest dot with a mono readout (name, value, n). Tap or click opens the suburb; arrow keys and Enter work. It sits at the top of Insights. On the first visit to "/" only (no deep link, no reduced motion, once per browser), the Finder title block opens tall while dots rain into the NSW shape (about 1.4s) and "3,020 suburbs · 1.4M sales · 1.9M rental bonds" counts up, then folds away. Content renders underneath from frame one; any input skips it.
2. ODOMETER NUMBERS: KPIs and counts roll digit by digit when a filter or slider changes their value (320ms), never on idle re-renders.
3. SHARED-ELEMENT NAVIGATION (same-document View Transitions with a fallback): a Finder row or Atlas dot morphs into the suburb title block; Back reverses it. Other routes get a 160ms crossfade with title-block rules drawing out from the corner.
4. PLOTTER REDRAW theme switch: the new theme is revealed by a scan line sweeping down (clip-path, 520ms) with a wattle edge.
5. STAMP: shortlist and compare actions fill the peg with the spring, send out one wattle ink ring, and fly a ghost of the name (FLIP) into the tray count.
6. MAP SURVEY: selecting a suburb runs flyTo, its boundary draws in wattle, a peg drops with one ring, and metric switches crossfade.
7. LIVE CHARTS: Rent vs buy lines, gap fill and break-even peg tween on input change; Finder bars and Compare dots tween on filter change; table rows reorder with FLIP (cap 40 rows).
8. EVIDENCE RULES draw in once when first seen (dashed and dotted segment by segment). The Method page gets a scroll-driven reading rule (animation-timeline with a static fallback).
Micro-interactions: buttons press 1px; the segmented underline springs; tooltips clip-reveal from their anchor; skeletons are hairline outlines drawing in plotter-style.
Banned: parallax, scroll-jacking, cursor trails, decorative particles, a stagger on every section, and animating numbers that did not change.

## 10. iPhone, iPad and desktop (all first-class; design each, don't just shrink)
Use container queries for components and these layout tiers: Phone <640, Tablet 640–1199 (iPad portrait, iPad Split View, small laptops), Desktop ≥1200, Wide ≥1600.
- PHONE (thumb-first): bottom tab bar with the custom icons and labels (Finder, Insights, Map, Shortlist, More); filters in a bottom sheet with a sticky "Show 412 suburbs" button; title blocks compress to two rows; Finder rows become stacked cards with the bullet and score bars kept; tables keep a sticky first column with horizontal scroll and a visible scroll cue; Compare becomes swipeable metric rows with the A–D dots; charts switch to phone forms (horizontal bars instead of vertical, fewer ticks, direct labels instead of legends where possible); tooltips open on tap as a bottom-anchored readout, not a floating box; the Atlas uses tap-and-drag to scrub the crosshair and keeps page scroll working (touch-action tuned).
- iPAD: portrait = icon rail plus content; landscape = a full sidebar. In landscape, Finder becomes MASTER–DETAIL: results list on the left, the selected suburb's fingerprint on the right, no page jump. Compare shows all four suburbs side by side. Must work in Split View and Slide Over widths (about 320, 507, 694 and 981px) without breaking. Support both touch (no hover dependence; every hover reveal has a tap equivalent) and trackpad/pointer (@media (hover:hover) and (pointer:fine) adds hover states). Keyboard shortcuts work with a Magic Keyboard.
- DESKTOP/WIDE: full sidebar; Insights in a 12-column grid using real width (Atlas full-bleed across the top, charts in an asymmetric 8/4 rhythm); keyboard shortcuts (/, ⌘K, g f / g i / g m for pages, [ ] to switch segment) listed in a "?" overlay.
- All devices: touch targets ≥44×44px; safe-area insets (viewport-fit=cover, env(safe-area-inset-*)) for the notch and home indicator; use 100dvh/svh, not 100vh; no horizontal overflow at any width from 320px up (extend the existing overflow gate to 320, 375, 390, 430, 768, 820, 1024, 1180, 1366, 1440 and 1920); inputs ≥16px so iOS Safari doesn't zoom; respect prefers-reduced-motion, prefers-color-scheme, forced-colors and text zoom up to 200%.
- Safari: everything must work in iOS/iPadOS Safari. Feature-detect View Transitions, scroll-driven animations and @property, and always ship a static fallback. Add Playwright projects for WebKit iPhone 15, WebKit iPad Pro 11 (portrait and landscape) and Chromium desktop, and run the e2e and screenshot suites on all of them.
- Performance per device: the Atlas reduces dot count detail and stagger on low-power devices (hardwareConcurrency ≤4 or Save-Data); MapLibre and the Atlas lazy-load below the fold; the JS for each route is split; total transferred JS on the Finder route on mobile stays at or below the current build.

## 11. Accessibility
WCAG 2.2 AA: contrast as tested; visible focus (wattle and field double ring); logical tab order; skip link; aria-live for result counts (polite, throttled); charts expose their table view and a text summary; the Atlas has a keyboard mode and a "View as list" alternative; colour is never the only signal (letters, line styles, labels); all motion can be turned off.

## 12. Phases (run them all, in order, without stopping; commit and tick PLAN.md after each)
P1 Critique and shape → PLAN.md, PRODUCT.md, DESIGN.md (including the device layouts for each page).
P2 Tokens, fonts, icons, motion primitives, contrast and validator tests.
P3 Shell: sidebar, rail and bottom tabs, title blocks, command palette, trays, filter bar and phone sheet, onboarding strip.
P4 Shared components and the chart kit (axes, tooltip/tap readout, legend, table view, export, takeaway, skeletons).
P5 Finder (budget ladder, results, iPad master–detail).
P6 Suburb page and fingerprint.
P7 Compare.
P8 Rent vs buy and the tornado.
P9 Insights and the Atlas.
P10 Map and bivariate.
P11 The remaining signature motion.
P12 Harden, optimize, audit, polish, and the full device matrix.
Verification is bounded per phase: build and test, then screenshot the affected pages at 390×844, 820×1180, 1180×820 and 1440×900 in light and dark (browser automation, WebKit for the iOS sizes); fix everything found in one batch; re-check once; move on. Before P12, spawn a fresh subagent that has not seen the work to run an independent critique and audit against this brief and section 6, then fix its findings.

## 13. Definition of Done
- All phases ticked in PLAN.md; build, unit, e2e (Chromium + WebKit iPhone + WebKit iPad) and the overflow gate pass.
- Lighthouse mobile and desktop: performance and accessibility ≥ the current build, CLS < 0.05.
- Reduced-motion, keyboard-only, 200% text zoom and forced-colors passes done.
- Impeccable's critique score improved on every page versus P1, and none of the section 6 tells remain.
- docs/images replaced with new screenshots (desktop and phone), and README updated with GIFs of the Atlas morph and shared-element navigation, plus an iPad master–detail screenshot.
- Final report to me: what changed per page and per device, before/after critique scores, Lighthouse numbers, the DECISIONS log, every changed microcopy string, and anything you could not do and why.
