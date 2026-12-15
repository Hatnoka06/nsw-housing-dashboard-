# Lotline redesign: plan

Resume with: "read web/PLAN.md and continue". The brief is `web/REDESIGN_BRIEF.md` (re-read it after any compaction).
Branch `redesign/lotline`. Commit after each phase. Never push. Never touch the Python pipeline, `/data` or `web/public/data`.

## Phases

- [x] P1 Critique and shape → PLAN.md, PRODUCT.md, DESIGN.md (device layouts per page)
- [x] P2 Tokens, fonts, icons, motion primitives, contrast and validator tests
- [ ] P3 Shell: sidebar, rail, bottom tabs, title blocks, command palette, trays, filter bar and phone sheet, onboarding strip
- [ ] P4 Shared components and chart kit (axes, tooltip/tap readout, legend, table view, export, takeaway, skeletons)
- [ ] P5 Finder (budget ladder, results, iPad master–detail)
- [ ] P6 Suburb page and fingerprint
- [ ] P7 Compare
- [ ] P8 Rent vs buy and the tornado
- [ ] P9 Insights and the Atlas
- [ ] P10 Map and bivariate
- [ ] P11 Remaining signature motion
- [ ] P12 Harden, optimize, audit, polish, full device matrix (after an independent subagent critique)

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
