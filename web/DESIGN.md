# Lotline — design system

Visual world (REDESIGN_BRIEF.md §4 as revised by Addendums 1–3): **an architect's field sketchbook of Sydney**: ink linework,
survey marks, real photographs printed onto paper, margin annotations, in a deep harbour field. The frame and decoration are
sketched; **data is never sketched** (charts, axes, numbers and map geometry stay exact). Not a generic dashboard, not a cheap
hand-drawn theme, not glass, not neon.

## Grammar: evidence is line quality
As on a survey plan, solid = surveyed, dashed = not. Reliability High = solid 2px rule, Medium = dashed 2px, Low = dotted 2px with
muted text. Always beside the word (High / Medium / Low). Used on KPI evidence rules, range bars, chart reference lines, map legend and
the reliability badge. Utility: `.rule-high`, `.rule-medium`, `.rule-low`; kit `RefLine evidence`.

## Colour: two quiet, one loud (Addendum 3)
Quiet 1 is **paper** (sheet, page, light text on the field). Quiet 2 is **harbour ink** (field, text, linework and every data mark,
as lightness steps of one hue). **Loud** is survey-tape orange, the flagging tape tied to a peg to say "this point". The harbour
field still carries about a third of every screen: sidebar/rail, title blocks, the Atlas stage, the footer.

| Token | Light | Dark | Role |
|---|---|---|---|
| --bg / --sheet | #F1F2EE / #FBFBF8 | #0B1A1C / #12262A | page / paper |
| --field | #0E2F33 | #0E2F33 | harbour field |
| --on-field / --on-field-muted | #E8EEEA / #9FB8B5 | same | text on field |
| --text / --muted | #12211F / #4A5650 | #E8EEEA / #9FB8B5 | ink |
| --line | rgb(18 33 31 / .14) | rgb(232 238 234 / .12) | hairlines |
| --ink-data / -soft / -faint | #1F5F66 / #5E8582 / rgb(31 95 102 / .18) | #8FB8B4 / #4E7E7A / rgb(143 184 180 / .20) | all data marks |
| --loud | #E8501A | #FF6A2B | loud fills, large marks, pegs (marks only, ≥3:1) |
| --loud-text (= --accent) | #BA380A | #FF6A2B | loud text, thin loud lines, the primary button fill (≥4.5:1) |
| --on-loud (= --accent-contrast) | #FFFFFF | #0B1A1C | text on the primary button |
| --highlight | = --loud | = --loud | legacy name |
| --house / --unit / --rural / --low | = ink-data / ink-data / ink-data-soft / ink-data-soft | same | segment marks: **same ink, different shape** |

On any field surface the dark-theme data and loud values apply in both themes (`.on-field` resets them). Light `--loud-text` is one
step darker than the addendum's #C43E0C so it still clears 4.5:1 on a hovered row (PLAN D19).

**Where loud is allowed, and nowhere else:** the current suburb (peg, dot, row bar, map outline, Atlas point, top-bar chip,
fingerprint marker); the budget line and handle; the ONE primary action per screen; the focus ring (2px loud outside a 2px field
ring); signature accents (stamp ring, crosshair, the pen in the preloader and 404, the ripple ring that reaches the current suburb,
the Rent vs buy scrub label). Loud covers at most about 5% of a viewport; `src/lib/loudCheck.ts` warns in development when more than
three loud elements (besides `[data-current]`) are visible. Loud never encodes a category, a rank or good/bad.

Quiet states: active nav (paper bar + filled ink peg), pressed toggles (`.btn[aria-pressed]`, ink fill), the segmented underline,
chosen palette option (`.stamp`), strong-but-not-primary actions (`.btn-ink`), badges and flags (ruled box, ink text, icon + word).

**Data identity without colour** (`components/charts/colours.ts`, `kit.tsx`):
- House = filled dot / solid bar; unit = open 1.5px ring / bar with a 45° hatch (`<Hatch>` inside each chart's svg so PNG export
  keeps it); rural = dashed outline on a faint fill. Always with a key, and direct labels where there are ≤4 series.
- **Validated note (intentional):** two lightness steps of one quiet hue fail the dataviz categorical checks (chroma floor;
  normal-vision floor 14.1 < 15), so they are never the only identity cue. `tests/contrast.test.ts` pins both halves: the steps fail
  as a palette, and house/unit always differ in fill/texture.
- Magnitude: one harbour sequential ramp --seq-1..5 (ordinal-validated, monotone lightness). Bivariate yield × gain = harbour
  lightness × dot size (or hatch density), not a second hue.
- Diverging vs median: the same ink both sides, direction carries the sign, a labelled midpoint line, signed values in text.
- Compare A–D: letters plus four shapes (● ○ ■ □) in ink; the suburb chosen first is the loud one. Bars: solid, hatch, outline, dots.
- Reliability: line style plus the word. Status: icon plus text in a ruled box; only a blocking error uses loud text.

No gradients, glow, blur, backdrop-filter or card shadows. Depth = flat fields, 1px hairlines, type weight. Photos rest in a
harbour × paper duotone so they never compete with loud; only the current suburb's hero photo blooms to full colour.

## Shape
2px radius on controls, 0–4px on sheets, no pills (circles only for pegs and dots). Primary = the one loud action per screen
(loud-text fill, paper text). Secondary = 1px ink outline. `.btn-ink` = ink fill for strong quiet actions. Ghost = text, ink underline
on hover. House/Unit = segmented control with a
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

## Design escalation (owner review: "too ordinary")
Bar: a sketchbook that is also a serious analytics tool. Lab variants and scores: PLAN.md D33, screenshots in docs/design-lab/.
- **Scale.** One dominant element per screen: `--fs-mega` (64–160px, Archivo 125% / 800) for the Finder question and the suburb
  price; `--fs-name` for the suburb name, sized to its longest word. Mono labels 11px, body 15px.
- **Chapters, not cards.** `<Chapter>`: full-bleed spreads alternating paper and harbour field, a sheet mark, the title and a
  margin note in a 3-column margin with a leader into the 9-column body. `.sheet.card` is a ruled plate (1.5px ink rule on top,
  no box). Title blocks open each tab as a chapter plate: "Sheet N / 8", the question in display type, an ink drawing.
- **Ink layer.** `lib/illustrations.ts` draws harbour + bridge, terraces, bungalow, units, eucalypt and the coast (from real
  headland coordinates) as two pen layers that draw in once. Headings ≥64px take a static feTurbulence ink bleed (off in
  forced colours and print). Paper grain ≤4% on every paper surface.
- **Drafting tools.** Budget is a scale ruler (ticks every $100k, survey-peg handle, live count above). Segmented controls are
  index-card tabs with a folded corner. Inputs are underline-only; focus draws the line in loud. Checkboxes are pegs.
  Primary button: solid with a 2px offset ink line; secondary: square ink outline.
- **Photos mounted.** Ink photo corners, 1px frame, mono credit; at most a ±0.5° tilt on a few contact-sheet frames, never on charts.
