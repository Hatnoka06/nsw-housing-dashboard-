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

## Addendum 1

ADDENDUM 1: "Sydney sketchbook". Pause P5 at a clean commit, then read this whole addendum. Append it verbatim to web/REDESIGN_BRIEF.md under "## Addendum 1", update DESIGN.md and PLAN.md, and continue working continuously (same autonomy rules as the brief). Where this addendum conflicts with the brief, this addendum wins. Everything in the brief that it does not mention still holds: data truth, data principles, palette, Archivo and Martian Mono, icons, devices, tests and Definition of Done.

## A. Art direction: from survey plan to "an architect's sketchbook of Sydney"
The site must feel like a beautifully made field sketchbook: ink linework, survey marks, real photographs printed onto paper, margin annotations. It must NOT feel like a generic dashboard, nor like a cheap "hand-drawn" theme.
- Frame and decoration are sketched; DATA IS NEVER SKETCHED. Charts, axes, numbers and map geometry stay exact and crisp (rough or jittered data marks would mislead and fail dataviz checks). The sketch lives in plates, borders, dividers, illustrations, photo treatments and transitions.
- Ink linework: one consistent pen. Strokes are 1–1.5px with a very slight deterministic wobble (seeded, so it is identical on every render) on decorative lines only, square caps, occasional double-stroke at corners like a draughtsman's overshoot. Build it once as an <InkLine>/<InkRect> primitive (SVG paths generated at build or first render, cached). No rough.js default look.
- Paper: --sheet surfaces get a static paper-fibre texture (one tiny tiling SVG/webp, ≤6KB, ≤4% opacity, disabled under forced-colors and print). No gradients, no glow.
- Annotations: margin notes in Martian Mono with thin leader lines and an arrowhead, pointing at the thing they explain ("n=24 here: treat as rough"). These are how explanations sit on the page. No handwriting fonts (they read as gimmicky).
- REPLACE "liquid glass" with VELLUM: tracing-paper overlays for tooltips, sheets, the command palette and the filter sheet. Flat semi-opaque paper (about 92% opacity of --sheet), a 1px ink edge, paper fibre visible, NO backdrop blur. Under it, content shows faintly like a drawing under tracing paper. Text contrast must still pass the tests (measure against the worst case behind it, or raise opacity).

## B. Real photography (legal, credited, on-theme)
- Write scripts/fetch-photos.mjs (Node, run locally, results committed): for each suburb and LGA, look up its Wikidata item (match by name + "suburb of Sydney"/NSW + postcode or LGA, verify the coordinates fall inside or near the boundary), take the P18 image, and fetch it from Wikimedia Commons with its licence metadata. ACCEPT ONLY public domain, CC0, CC BY and CC BY-SA. Store author, licence, licence URL and source page in public/photos/credits.json. Never take images from Google, realestate.com.au, Domain or any site without a reusable licence. Never use photos showing identifiable people as the focal subject.
- Fill gaps: Sydney-wide scene images for chapter openers may come from the Unsplash API (credit the photographer). If neither source has a photo for a suburb, use its generated SKETCH PLATE (section C), never a random stock photo pretending to be that suburb. Label every photo with its real place and credit.
- Processing (sharp): crop to 3:2 and 4:5, export AVIF + WebP at 400/800/1600w, ≤120KB at 800w, plus a 24px blurred LQIP as a base64 placeholder (the placeholder is the only allowed blur). Lazy-load below the fold, width/height set to avoid CLS, fetchpriority high only for the suburb hero.
- Budget: total photos committed ≤ 60MB. Prioritise suburbs with high-reliability data, then the top-searched/most populous; the rest use sketch plates. Log coverage (how many suburbs have a real photo) in PLAN.md.
- Treatment: photos are "printed into the sketchbook": inset with a 1px ink frame and a mono caption ("CASTLE HILL · photo: J. Smith, CC BY-SA 4.0"). At rest they are a harbour × paper duotone; they bloom to full colour on hover/focus (desktop) or when scrolled into the centre (touch). The credit is always visible on the image or in its caption.

## C. Sketch plates (every suburb gets a drawing)
- Write scripts/build-sketches.mjs: for each suburb boundary, fetch OpenStreetMap roads, rail, water and building footprints within it (Overpass API, cached locally, polite rate limit), simplify, and render a pen-and-ink plate as an SVG: water in a faint harbour hatch, rail as a double line, major roads heavier, buildings as light outlines, the boundary as a survey line with corner pegs, a north arrow, a scale bar, and a title block (suburb, postcode, LGA). Then optimise with svgo. Credit "© OpenStreetMap contributors" on every plate.
- Size budget ≤ 25MB total; if needed, generate full plates for suburbs with data and a lighter boundary-only plate for the rest. Lazy-load per suburb.
- The plate draws itself in (stroke-dashoffset, ordered major roads → minor roads → buildings, about 1.2s) the first time it is seen.

## D. One selected suburb, followed across every tab
- A "current suburb" lives in the URL (?s=<id>) and in the top bar as a small title-block chip with its peg. It is set from search, the Finder, the map or the Atlas, and it persists across tabs.
- Every tab has a "What this means for <Suburb>" panel, written by a deterministic narrator (src/lib/narrate.ts): rule-based sentences built only from the data fields, percentiles and reliability flags. No LLM at runtime, no invented facts, and wording that follows the evidence ("based on 24 sales, so treat this as rough"; "rent data is from the postcode, which also covers X"). Unit-test the narrator for missing values, low n and rural flags. With no suburb selected, the panel explains the tab in general and invites the user to pick one.

## E. Each tab is its own chapter: a distinct representation, explanation and signature effect
Load impeccable `overdrive` and `animate` for each effect, `delight` for the details, and `critique` after each tab. Every effect carries meaning, is skippable, has a reduced-motion static version, runs at 60fps on a mid-range phone, and never delays content.

1. FINDER: "POUR". Suburbs are grains. Dragging the budget ladder pours the matching grains (canvas) down into two vessels, Within budget and Stretch, whose fill levels are the real counts. Then the result list settles in below with FLIP. Explanation: "At $1.5M, 457 suburbs fit; 214 more are a stretch. Your budget is tightest in <LGA>."
2. SUBURB: "SUNSET SCROLL + INK REVEAL". A full-bleed hero with the real photo (or the sketch plate). As you scroll, the photo moves from daylight colour through golden hour to the night-plan duotone (scroll-driven, via CSS filters/blend on a pre-rendered pair, not per-frame JS), while the sketch-plate linework draws over it in ink. Then it settles into the data plates: hero numbers, the fingerprint, house vs unit. FOLLOW TEXT: a slim running head (suburb, segment, median, n) follows the scroll and highlights the section you are reading. Explanation: the narrator's verdict plus margin annotations on each plate.
3. INSIGHTS: "FOLLOW-TEXT SCROLLYTELLING". The Atlas is sticky on one side (on top on phone); narrative steps scroll on the other. Each step morphs the Atlas (geography → price ladder → yield × gain → reliability) and highlights the current suburb ("Castle Hill sits here: cheaper than 38% of its LGA"). The remaining charts follow as plates with annotations.
4. MAP: "POND RIPPLE". Selecting a suburb drops a peg, and ink rings ripple outward across the map at real distances (5, 10 and 20 km), drawn as survey circles. Suburbs light up in wattle as each ring passes, then a "Within 10 km" vellum panel lists the neighbours with price and yield against the selected suburb. The ripple is a cheap shader or canvas ring on top of MapLibre, not a distortion of the whole map.
5. COMPARE: "SKETCHBOOK SPREAD + PAGE FLIP". On desktop and iPad landscape, the suburbs are pages of an open sketchbook spread side by side, each with its photo or plate, aligned dot plots running across the spread. On phone and iPad portrait, swiping flips between suburb pages with a page-turn (CSS 3D, 450ms, shadow from the fold drawn as an ink hatch, not a gradient); the metric rows stay pinned so values remain comparable while you flip. Reduced motion = slide. Explanation: "A is cheaper; B yields more; the gap on growth is within the noise for C (n=31)."
6. RENT vs BUY: "SCRUB THE YEARS". Dragging along the year axis (or the horizon slider) fills the gap between the two lines up to that year like ink spreading, and a follow-text label rides the cursor explaining that year ("Year 9: buying is $41k ahead"). The break-even peg is pinned; the tornado below explains what would flip it, phrased for the current suburb's price and rent.
7. METHOD: "FIELD NOTEBOOK". Reading layout with a margin column; the data pipeline is drawn as an ink diagram that draws in as you read; definitions appear as vellum notes on tap/hover; a scroll-driven reading rule.
8. NEW PAGE, CASE STUDY (/case-study, linked in the footer and the More menu): a portfolio-grade write-up for recruiters. It covers the problem, users and decisions; the data pipeline and how quality is enforced; design principles; before/after screenshots (from docs/images and the old commit); the sketchbook system; accessibility and performance results; and what I'd do next. Mode: Read. Real numbers from the build only.
Effects deliberately NOT used: liquid glass (replaced by vellum; a 2025 template look and costly on phones), parallax, scroll-jacking, cursor trails, and book flips on desktop.

## F. Revised phases (mark P1–P4 done; resume from here)
P4a Art direction: ink primitives, paper, vellum, photo frame component, credits UI; update DESIGN.md with a rendered style sheet.
P4b Asset pipelines: fetch-photos, build-sketches, image processing, credits.json, coverage report (run them, commit the assets within budget).
P4c Current-suburb context and the narrator, with tests.
Then continue P5 Finder (with Pour), P6 Suburb (Sunset scroll, Ink reveal, Follow text), P7 Compare (Spread and Flip), P8 Rent vs buy (Scrub), P9 Insights (Atlas scrollytelling), P10 Map (Pond ripple), P10b Method field notebook + Case study page, P11 remaining motion, P12 harden, optimize, audit, polish, and the full device matrix.
Add to the Definition of Done: every photo has a valid licence and visible credit; OSM attribution on plates and the map; image and plate budgets met; Lighthouse mobile performance still ≥ the current build (photos must not cost it); every tab passes impeccable critique with no template tells; the narrator never states a number that the page doesn't show.

## Addendum 2

ADDENDUM 2: "Signature craft". Read this after Addendum 1. Append it verbatim to web/REDESIGN_BRIEF.md under "## Addendum 2", add the items to PLAN.md (P10c below), and keep working continuously. Everything in the brief and Addendum 1 still holds, including data truth, reduced-motion fallbacks, device tiers, budgets and the bans. Load impeccable `overdrive`, `animate` and `delight` for each item, and run `critique` after each.

Every item below must (1) carry meaning for this product, (2) be skippable and have a reduced-motion static version, (3) hold 60fps on a mid-range phone, (4) be designed separately for portrait and landscape where layout matters, and (5) never delay content or LCP.

1. PAPER-CUT SYDNEY (Case study hero + first-visit intro backdrop): a scroll-driven "pop-up book". Layered cut-paper planes of Sydney (harbour water, sandstone cliffs, terrace rows, the CBD skyline, the Blue Mountains ridge) are drawn as flat SVG shapes in the palette, with ink edges and a paper texture. On scroll they separate in depth and slide (translate/scale only, scroll-driven) to reveal the title. Compose it twice, once for portrait and once for landscape, so it never just crops. Static fallback: the composed final frame.

2. KINETIC WIDTH TYPE (proprietary effect, uses the Archivo width axis): suburb names in lists and the Atlas readout widen from 87.5% to 125% on hover/focus (desktop) or when they become the current suburb (touch), over 200ms. The suburb page h1 narrows from 125% to 100% as it docks into the running head on scroll. One effect, used consistently; nowhere else.

3. INFINITE SKETCHBOOK WALL (new "Explore" view, reached from the More menu and a link on Insights): a pannable, zoomable canvas in all directions holding every suburb's plate (photo or sketch plate) laid out by real geography. Zoomed out, it reads as an ink map of NSW made of tiny plates; zooming in turns them into readable cards (name, median, n, reliability rule); tap opens the suburb. Use pinch, trackpad and wheel zoom, drag to pan, keyboard arrows and +/-. Virtualise: render only visible tiles, using low-res plate thumbnails until zoomed. This is the portfolio "art piece"; it must stay fast.

4. MAP ZOOM STORY (Insights scrollytelling, after the Atlas steps): a pan-and-zoom sequence from all of NSW → Greater Sydney → the current suburb's LGA → the suburb, with one annotation per step drawn in ink ("Most suburbs under your budget sit west of here"). Scroll drives it; a "Skip to the charts" link sits above it.

5. PEEL THE CORNER: every data plate (KPI, fingerprint row, chart) has a small folded corner. Peeling it (drag, or tap/Enter) lifts the corner to show the method note underneath on vellum: source, basis, window, n and formula. It is the same content as "How to read this"; this is just a delightful way in. It must be discoverable (shown with a hint once) and keyboard accessible.

6. TRACE OVER (Compare): press-and-hold (or a toggle button) lays suburb B's fingerprint over suburb A's on tracing vellum, aligned on the same scales, so differences read instantly. Release to lift it.

7. INK PRELOADER AND ROUTE LOADS: while a heavy route (Map, Explore, Atlas) loads, the Lotline parcel mark and the destination's name are drawn in one continuous ink line, then the content takes over. Show it only if loading takes longer than 300ms; never a fake delay.

8. CREATIVE 404 "UNSURVEYED LAND": an empty plate with a survey boundary drawn halfway and a pen still drawing, plus the copy "This parcel hasn't been surveyed." Add search and links back to Finder and Explore.

9. PLATE TURN ON PAGE CHANGE (tablet and desktop): for route changes between chapters, the outgoing page lifts like a sketchbook sheet (a fast 260ms rotateX with an ink-hatched fold shadow) when the View Transition is supported; otherwise use the crossfade. Not on phone (keep phone navigation instant and native-feeling).

Still banned: liquid/frosted glass, parallax on content, scroll-jacking, cursor trails, decorative particles, autoplay video with sound, and any effect that hides or delays data.

P10c (insert before P11): build items 1, 2, 4, 5, 6, 7, 8 and 9, then item 3 (Explore) last, behind a feature flag, until it meets performance budgets on the WebKit iPhone and iPad projects. Add screenshots and GIFs of the Paper-cut intro, Explore wall and Peel the corner to the README and the Case study page.

## Addendum 3

ADDENDUM 3: "Two quiet, one loud". This replaces EVERY colour instruction in the brief and Addendums 1–2 (terracotta, harbour-blue series, wattle, jacaranda: all gone). Append it verbatim to web/REDESIGN_BRIEF.md under "## Addendum 3", update the tokens, tests, DESIGN.md and every component already built, then continue working continuously.

## Principle
The whole site uses two QUIET colours and one LOUD colour. Quiet colours carry the structure and all the data. The loud colour marks only the one thing the user should look at right now. If everything is quiet, the loud mark is impossible to miss: that is the point.

QUIET 1 · PAPER: the sheet, the page and the light text on the field.
QUIET 2 · HARBOUR INK: the field, text, linework, and ALL data marks (as lightness steps of one hue).
LOUD · SURVEY TAPE ORANGE: the fluoro flagging tape surveyors tie to a peg to say "this point". It is used for nothing else.

## Tokens
Light: --bg #F1F2EE, --sheet #FBFBF8, --field #0E2F33, --on-field #E8EEEA, --on-field-muted #9FB8B5, --text #12211F, --muted #4A5650, --line rgb(18 33 31 / 0.14), --ink-data #1F5F66, --ink-data-soft #5E8582, --ink-data-faint rgb(31 95 102 / 0.18), --loud #E8501A (fills, large marks, pegs; 3.3–3.6:1, marks only), --loud-text #C43E0C (loud text and thin lines; 5.0:1 on --sheet), --on-loud #FFFFFF (5.2:1 on --loud-text).
Dark: --bg #0B1A1C, --sheet #12262A, --field #0E2F33, --on-field #E8EEEA, --on-field-muted #9FB8B5, --text #E8EEEA, --muted #9FB8B5, --line rgb(232 238 234 / 0.12), --ink-data #8FB8B4, --ink-data-soft #4E7E7A, --ink-data-faint rgb(143 184 180 / 0.20), --loud #FF6A2B, --loud-text #FF6A2B (5.0–6.2:1 on field, bg and sheet), --on-loud #0B1A1C (6.2:1).
On any --field surface, use the dark-theme data and loud values, even in light theme.
Keep the existing token NAMES the tests use where possible (map --accent → --loud-text, --accent-contrast → --on-loud, --highlight → --loud), and remove --house/--unit hues.

## Where LOUD is allowed (and nowhere else)
1. The current suburb: its peg, dot, row bar, map outline, Atlas point, chip in the top bar, its marker in the fingerprint.
2. The budget line and budget handle.
3. The ONE primary action per screen (filled button). All other buttons are quiet.
4. Keyboard focus ring (2px loud outside a 2px field ring).
5. Signature-moment accents: stamp ring, crosshair, the pen in the ink preloader and 404, the pond-ripple ring that reaches the current suburb, the scrub label in Rent vs buy.
Budget: loud may cover at most about 5% of any viewport. Add a dev-only check that warns if more than about 3 separate loud elements are visible at once (besides the current suburb's).
Loud never encodes a data category, a ranking or "good/bad"; it only means "you are here / do this".

## Data identity without colour (dataviz rules)
- House vs unit: same harbour ink, different SHAPE and TEXTURE. House = filled dot / solid bar; unit = open ring (1.5px stroke) / bar with a 45° hatch. Always with a legend and direct labels where ≤4 series. Never colour alone.
- Validated note: two lightness steps of one quiet hue FAIL the dataviz categorical checks (chroma floor, normal-vision floor 14.1 < 15), so they are NOT used as the only identity cue anywhere. Record this in DESIGN.md and in the palette test as an intentional decision with mandatory secondary encoding (shape/hatch/labels).
- Magnitude (map, heatmap, bivariate): one sequential harbour ramp from --sheet to --field (validate monotonic lightness). Bivariate yield × gain becomes harbour lightness × dot size (or a hatch density), not a second hue.
- "Vs median" diverging: harbour ink on both sides, differing by direction, with a labelled midpoint line and signed values in text. No second hue.
- Compare A–D: letter markers plus four distinct shapes (●, ○, ■, □) in harbour ink; the suburb the user selected first is the loud one.
- Reliability stays line style (solid/dashed/dotted) plus a label.
- Status (warnings, errors): an icon plus text in ink, inside a ruled box. No status colours. Errors that block the user use loud-text with an icon (this counts as "do this").

## Photos and illustrations
Photos stay in the harbour × paper duotone at rest, so they never compete with loud. Only the current suburb's hero photo blooms to full colour (on scroll into view or focus). Sketch plates are harbour ink on paper; the current suburb's boundary on its plate is loud.

## Update and verify
Rewrite tests/contrast.test.ts and the palette test for these tokens (keep all thresholds; loud as a mark ≥3:1, loud-text ≥4.5:1). Re-screenshot every finished page in light and dark on phone, iPad and desktop, and check that on each screen the eye goes to the loud element first. Run impeccable `colorize` and `critique` with this rule, and fix any screen where something quiet competes with the loud element or where loud is used for decoration.

## Addendum 4

ADDENDUM 4: "Analysis depth". Append verbatim to web/REDESIGN_BRIEF.md under "## Addendum 4". The data analysis and the charts are the core of this portfolio piece; effects must never take time away from them.

## Work in progress
Before applying any addendum, commit the current P5 work as "wip(P5): before addendums" (even if incomplete) so nothing is lost. After applying the addendums, re-open P5 from that commit and finish it under the new rules. Never discard uncommitted work.

## Rule for adding a chart
Add a chart only when it answers a question a buyer or investor actually asks and that a single number or sentence can't answer. For every chart: name its question in the title ("Where does your budget buy the most rent?"), follow the dataviz 7-step procedure, show n and the data window, give a computed takeaway, a table view, export, and a "How to read this" note. Use only the quiet + loud palette rules (Addendum 3); identity by shape/hatch/labels.

## Derived analysis is allowed, the data is not changed
New metrics may be DERIVED in the client from existing fields (for example distance to the Sydney CBD from lat/lon, or yield isolines). Each derived metric gets: a pure function in src/lib/analysis/, unit tests with edge cases (missing, low n, rural centroid), a line on the Method page explaining the formula and its limits, and a "derived" label wherever it appears. Never fit a trend over time (there is no time series). Any fitted line is labelled as descriptive, never as a forecast.

## Charts to add (in the pages named)
1. INSIGHTS: "Price vs rent, with yield lines". A scatter of median price (x, log) against median weekly rent (y), with diagonal isolines at 2%, 3%, 4% and 5% gross yield before costs. Yield becomes visible geometry: suburbs above a line beat that yield. The current suburb is loud. House = filled, unit = ring.
2. INSIGHTS: "Small samples swing wildly" (a funnel plot). Each suburb's metric (yield or annual gain) against its sample size n, with funnel bands showing how much variation you'd expect from sample size alone (derived from the NSW spread; method on the Method page). Points outside the funnel are genuinely unusual; extremes at small n are labelled as noise. This teaches why the reliability rules exist, and it is the most analyst-impressive chart on the site.
3. INSIGHTS: "How far you go for your budget" (distance decay). Median price against distance to the CBD (derived, km), with a descriptive LOESS line, faceted house/unit (small multiples, same y-scale). The takeaway is computed, for example "Typical house price halves about every N km out", only if the fit supports it; otherwise say there is no clear pattern.
4. INSIGHTS: "Yield or growth? The best of both" (frontier). Yield × annual gain scatter where suburbs not beaten on both measures by any other high-reliability suburb are joined by a thin frontier line. Only high-reliability rows are eligible (data principle: weak figures are never ranked); the others are shown faint and excluded from the frontier. Within budget only, if a budget is set.
5. FINDER: "Share of NSW you can afford". A cumulative curve (ECDF) on the budget ladder: % of eligible suburbs at or below each price, with the budget line reading off the % for the user's budget. Toggle house/unit.
6. SUBURB: "Against its neighbours". A dot plot of this suburb vs suburbs within 10 km (derived distance) on price, rent, yield and gain, with the median of the neighbours marked. Next to it, the price range: the IQR (p25–p75) as a band, if the data has it, so the spread is visible, not just the median.
7. SUBURB and COMPARE: "Where the money goes" for Rent vs buy context: a year-1 cost waterfall for buying (deposit opportunity cost, interest, stamp duty amortised, rates, strata or maintenance) against renting (rent), using the Rent vs buy defaults, clearly labelled as illustrative.
8. MAP: "Value hotspots". Optional layer: suburbs whose price-to-rent is notably lower than their neighbours' (derived local comparison), shown as hatched outlines with a legend, and with the method on the Method page. Only high-reliability rows.
9. METHOD: "Data coverage". A unit chart or bars of how many suburbs fall in each reliability band and why rows were excluded (n<20, missing rent, rural centroid), so the limits are visible.

## Quality bar for the analysis
- Run the dataviz anti-pattern check on every chart; no dual axes, no rainbow, no unlabelled scales, log scales labelled as log.
- Each takeaway sentence is computed from the data on screen and unit-tested for at least one real suburb, a low-n suburb and a missing-data suburb.
- Add an "Analysis" section to the Case study page describing these methods (isolines, funnel plot, distance decay, frontier, neighbour comparison), with one screenshot each and what a recruiter should notice.
- Add these charts to the phase plan: items 1–4 in P9, 5 in P5, 6–7 in P6, 8 in P10, 9 in P10b. Performance: lazy-load each chart; canvas for >1,000 points.

## Owner's scope note (with the addendums)
Scope note: the addendums change only visual design, effects and the added charts. The original 12-phase plan, data rules, tests, device matrix and Definition of Done all stay as they are. Insert the new work into the existing phases, finish P5, then continue P6 → P12 in order without stopping.
