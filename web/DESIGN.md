# Lotline — design system

Visual world (pinned in REDESIGN_BRIEF.md §4): **a NSW deposited plan in ink on drafting film, set in a deep harbour field**, with
terracotta roofs, harbour glass and wattle gold. Not a blueprint, not cream editorial, not glass, not neon, not SaaS.

## Grammar: evidence is line quality
As on a survey plan, solid = surveyed, dashed = not. Reliability High = solid 2px rule, Medium = dashed 2px, Low = dotted 2px with
muted text. Always beside the word (High / Medium / Low). Used on KPI evidence rules, range bars, chart reference lines, map legend and
the reliability badge. Utility: `.rule-high`, `.rule-medium`, `.rule-low`; component `<EvidenceRule level>`.

## Colour
COMMITTED strategy: the harbour **field** (#0E2F33) carries about a third of every screen in both themes: sidebar/rail, title blocks,
the Atlas stage, the footer.

| Token | Light | Dark | Role |
|---|---|---|---|
| --bg | #F1F2EE | #0B1A1C | page |
| --sheet | #FBFBF8 | #12262A | drafting film: cards, charts, tables |
| --field | #0E2F33 | #0E2F33 | harbour field |
| --on-field / --on-field-muted | #E8EEEA / #9FB8B5 | same | text on field |
| --text / --muted | #12211F / #4A5650 | #E8EEEA / #9FB8B5 | ink |
| --line | rgb(18 33 31 / .14) | rgb(232 238 234 / .14) | hairlines |
| --accent / --accent-contrast | #0E2F33 / #FFF | #F4C430 / #0B1A1C | primary action |
| --highlight / --on-highlight | #F4C430 / #12211F | #F4C430 / #0B1A1C | **wattle = state** |
| --house | #C2461B | #E8703F | terracotta |
| --unit | #00809E | #1FA7B2 | harbour |
| --rural / --low | #6B726E / #7D8580 | #9AA59F / #87928C | rural homes, low reliability |

Rules: on any field surface the dark house/unit values are used in both themes (`.on-field` resets the tokens). Wattle is state only
(active nav, selected suburb, budget line and card, crosshair, focus ring, stamp ring, odometer flash); on light surfaces it is a fill
with ink text, never a thin line or text. Text never takes a series colour.

Palettes (all validated with `scripts/dataviz/validate_palette.js`, see tests/contrast.test.ts):
- Segments: house/unit above, rural grey with dashed outline (secondary encoding).
- Sequential: harbour, one hue, --sheet → #0E2F33 (5 steps, ordinal-validated).
- Bivariate yield × gain: harbour × wattle 3×3.
- Diverging vs median: ochre ↔ harbour, grey midpoint; never on a chart that also shows house/unit.
- Compare A–D: light #C2461B #00809E #BE8800 #555552 · dark #E8703F #1FA7B2 #926400 #BEC3C1, always with A–D letters.
- Status good / warn / bad: field-green ink, ochre, brick — tinted fills with ink text, always icon + label.

No gradients, glow, blur, backdrop-filter or card shadows. Depth = flat fields, 1px hairlines, type weight.

## Shape
2px radius on controls, 0–4px on sheets, no pills (circles only for pegs and dots). Primary = field fill, white text (on a field:
wattle fill, ink text). Secondary = 1px ink outline. Ghost = text, wattle underline on hover. House/Unit = segmented control with a
springing underline.

**Title block** (every page header): a ruled box on --field; big Archivo 125% title left; Martian Mono cells right (data window,
count, segment). Faint 24px survey grid (5%) behind it. Suburb title block = lot/DP reference box: suburb, LGA, postcode, dwelling type
as ruled cells. Phone: two rows (title, then a horizontally scrolling strip of cells).

## Type
- Archivo variable (wdth 62–125, wght 100–900). Display: 125% stretch, 750–800, -0.03em, lh 1.02 (h1, logo, suburb name).
  KPI numbers: 112%. Units (M, %, /wk) 400 at 0.6em on the baseline.
- UI/body: Archivo 100%, 400/500/600, 16px/1.55, max 65ch. Dense tables/Compare grid: 87.5% at 14px.
- Martian Mono 87.5%, 11–12px, uppercase labels +0.04em: only evidence and codes (n=, postcode, basis, window, ticks, title cells).
- Scale tokens 12/14/16/20/28/44; desktop h1 clamp(32px, 4vw, 52px). tabular-nums wherever numbers stack.
- Two latin woff2 preloaded; metric-matched Arial fallbacks (size-adjust, ascent/descent override) so swapping causes no shift.

## Spacing
4px base. Tight inside groups (4/8), generous between (24/40). Sheets are not all padded alike: data sheets 16/20, title blocks 20/28,
reading column 24/32.

## Motion (src/lib/motion.ts)
120/200/320/600ms; ease-out cubic-bezier(.16,1,.3,1); spring 420/34, no bounce; exits faster. `useMotionOK()` = reduced motion +
"Motion off" setting. Signature moments: Atlas morph, odometer, shared-element title block, plotter theme switch, stamp, map survey,
live charts, evidence rules drawing in. Banned: parallax, scroll-jacking, cursor trails, particles, stagger on every section.

## Devices
Tiers: Phone <640 · Tablet 640–1199 · Desktop ≥1200 · Wide ≥1600. Container queries inside components.

| Page | Phone | iPad portrait (rail) | iPad landscape / desktop (sidebar) | Wide |
|---|---|---|---|---|
| Shell | top bar (logo, search, trays) + bottom tabs Finder · Insights · Map · Shortlist · More | 72px field rail, icons + short labels | 248px field sidebar, grouped nav, data window cell | content max 1440, sidebar 264 |
| Finder | title block 2 rows; onboarding strip; budget ladder full width; filters in bottom sheet with sticky "Show n suburbs"; result cards (bullet + score bars) | ladder + filter bar; result list rows | **master–detail ≥1180**: results left (min 420), selected fingerprint right, no page jump | same, wider detail |
| Suburb | title block cells scroll; hero numbers 2-up; fingerprint rows stacked, labels above strips | hero 3-up; fingerprint rows label-left | hero 5-up asymmetric (price large); fingerprint 8 cols + verdict 4 cols | same |
| Compare | swipeable metric rows, A–D dots, sticky metric name | dot plots full width, 4 columns of values | dot plots 8 cols + legend/picker 4 cols, all four side by side | same |
| Rent vs buy | answer first, then inputs in a disclosure, chart, tornado | inputs left 5 cols, answer + chart right | inputs 4 cols / chart 8 cols, tornado below | same |
| Insights | Atlas 4:5; KPI ledger as one ruled list; charts single column, phone forms (horizontal bars, direct labels) | Atlas full; charts 1–2 col | 12-col grid: Atlas full-bleed, charts 8/4 asymmetric | 8/4 with more air |
| Map | map 60svh + measure select + bottom readout | map + side legend | map 8 cols + legend/readout 4 | same |
| Shortlist | stacked rows with evidence; actions sticky | table | table + actions | same |
| Method | reading column, reading rule static | reading column + contents | 65ch column + sticky contents + scroll-driven reading rule | same |

Touch: ≥44×44 targets; hover only adds (never required) under `(hover:hover) and (pointer:fine)`; inputs ≥16px; safe-area insets;
dvh/svh only.

## Icons
Custom set in `src/components/icons/` (24 grid, 1.5 stroke, square caps, miter joins, currentColor). One survey peg per brand icon,
hollow at rest, wattle-filled with the spring when active. Utility icons: Lucide only through `<Icon>` (1.5 absolute stroke, square
caps, miter joins). Pixel snapping: straight edges sit on 0.75 + 1.5n, which at 16px (×⅔) puts a 1px stroke on a whole pixel; at
20px and 24px the strokes are 1.25px and 1.5px and stay sharp on those lines. Re-render with `node scripts/icon-sheet.mjs`.

![Icon sheet: light sheet, dark sheet and harbour field at 16, 20 and 24px, at rest and active](../docs/images/icon-sheet.png)

## Section 6 tells: none allowed
Checked each phase by `node scripts/tells.mjs` (greps for blur, gradients, shadows, pills, rounded-2xl/3xl, emoji, Inter, filler copy)
and by eye on screenshots.
