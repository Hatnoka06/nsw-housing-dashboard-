# Motion inventory

Every animation and transition on the site, what it cost before the motion polish pass (2026-12-16) and what it costs now.

**Vocabulary** (`src/lib/motion.ts`, mirrored as CSS variables). Durations 120 / 200 / 320 / 600 ms. Entrances `--ease-out`, exits
`--ease-in` at about two thirds of the time, changes of state `--ease-in-out`. One spring (420 / 34, no bounce) for things you could
hold: the sheet and the nav marker. Linear only where scroll drives it. Staggers start their last item within 300 ms.

**Off switch.** `prefers-reduced-motion` and the "Motion off" setting turn every row below into an instant change of state.

## Scroll-driven (GSAP ScrollTrigger, loaded only by these routes)

| Moment | Where | Driven by | Animates | Before this pass |
|---|---|---|---|---|
| Sunset + ink reveal | `SuburbHero` | hero leaving the screen; scrub 0.5 phone, 0.8 wider | opacity of two copies printed once on canvas, and of the linework; a clip-path wipe on wider screens | CSS `view()` timeline that recomputed a filter and redrew every road each frame; nothing at all in browsers without it |
| Paper-cut Sydney | `PaperCutSydney` | first half of the hero; separate phone and wide versions | transform of five separate planes | a style variable that redrew all paths |
| Atlas story steps | `AtlasStory` | step passes a line (72% phone, 50% wide) | starts the Atlas morph | positions re-read on every scroll frame |
| Map zoom story steps | `ZoomStory` | same | MapLibre `fitBounds`, 1.2 s | same |
| Reading rule | `NotebookRail` | whole page; scrub 0.5 | `scaleY` | page height read every frame |
| Section highlight | `RunningHead`, `NotebookRail` | line at 35% | state only | same |
| Evidence rules | `ChartCard` | chart first 25% in view (once) | opacity, dash offset, 320 ms | unchanged |

No pins, no smooth-scroll library, no scroll-jacking. Positions are read when the page changes height, never while scrolling.

## Canvas (one shared loop, `src/lib/frameLoop.ts`)

The loop stops when idle, pauses a drawing while it is off screen, and pauses everything in a hidden tab. Pixel ratio is at most 2
(1.5 on low-power devices).

| Moment | Where | Trigger | Duration | Change in this pass |
|---|---|---|---|---|
| Atlas morph | `Atlas` | step or layout button | 600 ms + 300 ms stagger (was 500) | all dots blended into one pixel buffer per frame instead of about 3,000 drawing calls |
| Pour | `Pour` | budget change | gravity | timed in real time (it ran twice as fast on 120 Hz); only falling grains are drawn; buffers reused |
| Pond ripple | `Ripple` | suburb chosen on the map | 900 ms (was 1400) | no size or colour reads per frame; the map filter updates only when a ring reaches someone |
| First-visit rain | `FinderIntro` | first landing on `/` | 700 + 240 ms (was 1400 + 500 + 320), inside the title block, which clips it | counts written straight to the page instead of a React render per frame; any input still skips it |
| Explore wall | `Explore` | drag, pinch, keys, tap | follows the hand; flight 600 ms | a new gesture stops a flight; plates and pictures join a few per frame |
| Rent vs buy lines | `RvbLinesCard` | input change | 320 ms | shared loop |

## Navigation (View Transitions, `src/lib/pageTurn.ts`)

| Moment | Trigger | Duration | Note |
|---|---|---|---|
| Plate turn | page change on tablet and desktop | 220 ms | **Never ran before this pass.** `BrowserRouter` ignores the router's `viewTransition` option; measured 0 transitions in Chrome and WebKit. The app now starts them itself |
| Row to title | opening a Finder row | 220 ms | same; Back reverses it and puts the row back where it stood |
| Theme redraw | theme button | 300 ms (was 520) | clip-path and a scan line |

## Interface

| Moment | Where | Duration | Animates |
|---|---|---|---|
| Button press | `.btn` | 120 ms | transform |
| Press on chips, tabs, links | `.chip`, `.choice`, `.seg`, bottom tabs | at once, 120 ms out | opacity (new: touch had no press state here) |
| Bottom sheet | `Sheet` | 320 ms in, 180 ms out | transform, opacity; now follows the finger 1:1 by its header and settles with the spring |
| Nav marker | sidebar, bottom tabs | spring | transform |
| Table reorder | `ResultsTable` (not phones) | 200 ms | transform |
| Count-up | `BigNumber` | 280 ms | text; the final width is held so nothing moves |
| Chart bars | five chart cards | 200 ms | `scaleX` / `scaleY`, on first view only |
| Stamp | shortlist, compare | 600 ms + 320 ms | transform, opacity |
| Compare page turn | phones | 300 ms (was 450) | transform |
| Peel the corner | chart cards | 160 ms, 220 ms | transform (was width and height), clip-path |
| Plate and drawing draw-in | `Plate`, `Drawing` | 550 ms + 280 ms; 0.9–1.1 s | dash offset |
| Photo bloom | contact sheet | 600 ms | filter, opacity; hover devices only |
| Width type | suburb name, row names | removed | the change of letter width re-laid text on every frame; it is now an instant state |

## How it was measured

`node scripts/motion-measure.mjs <url> <out.json>` on a production build. Three runs per moment, the one with the middle median kept.
- The old and new builds are alternated run by run. An earlier attempt measured them in two blocks; the machine had slowed down in
  between (the old build's iPhone Finder scroll went from 61 to 109 ms), so it was thrown out.
- Playwright's WebKit has no CPU throttling and, on Windows, no graphics card. So the 4x slowdown runs on a Chromium phone, and WebKit
  runs at full speed but draws in software. A real iPhone draws faster than these WebKit figures; compare before with after, not with 16 ms.
- The control row scrolls a page of plain text: the floor for each browser on this machine.
- Chromium runs at 120 Hz here, so its ideal frame is 8.3 ms. "Dropped" counts missed 60 Hz frames. Long tasks and layout counts
  exist only in Chromium.

## Before → after

Before is commit `de7a1e6`.

### iPhone, WebKit (full speed, drawn in software)

| Moment | Median ms | Worst ms | Dropped frames |
|---|---|---|---|
| control: plain scroll | 15 → 15 | 17 → 30 | 0 → 1 |
| intro rain | 31 → 16 | 171 → 139 | 111 → 77 |
| budget ruler, odometer, pour | 16 → 16 | 121 → 115 | 58 → 49 |
| finder scroll | 100 → 25 | 123 → 59 | 129 → 46 |
| row to title | 20 → 31 | 83 → 83 | 24 → 27 |
| sunset scroll | 54 → 30 | 73 → 65 | 85 → 61 |
| plate draw-in | 32 → 21 | 98 → 67 | 76 → 49 |
| atlas morph | 73 → 40 | 344 → 312 | 213 → 168 |
| map zoom story | 65 → 37 | 97 → 66 | 206 → 154 |
| evidence rules | 129 → 38 | 276 → 150 | 134 → 98 |
| paper-cut scroll | 47 → 26 | 62 → 32 | 78 → 39 |
| reading rule | 46 → 30 | 105 → 77 | 108 → 75 |
| pond ripple | 16 → 15 | 198 → 298 | 79 → 71 |
| explore pan and zoom | 16 → 16 | 117 → 109 | 66 → 52 |
| theme switch | 21 → 16 | 141 → 59 | 39 → 16 |
| filter sheet | 30 → 16 | 147 → 99 | 41 → 28 |
| compare page turn | 64 → 28 | 92 → 62 | 61 → 37 |
| rent vs buy lines | 16 → 15 | 45 → 30 | 5 → 4 |

### Phone, Chromium, CPU slowed 4x

| Moment | Median ms | Worst ms | Dropped frames | Long tasks | Layouts | Style recalcs |
|---|---|---|---|---|---|---|
| control: plain scroll | 8.3 → 8.3 | 9.2 → 9.1 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| intro rain | 8.4 → 8.4 | 500 → 467 | 65 → 63 | 6 → 6 | 100 → 59 | 102 → 142 |
| budget ruler, odometer, pour | 8.3 → 8.3 | 209 → 225 | 82 → 74 | 13 → 13 | 27 → 26 | 12 → 10 |
| finder scroll | 8.3 → 8.3 | 33 → 150 | 3 → 12 | 0 → 2 | 0 → 2 | 6 → 7 |
| row to title | 8.3 → 8.4 | 167 → 150 | 12 → 23 | 2 → 3 | 67 → 40 | 77 → 60 |
| sunset scroll | 8.3 → 8.3 | 17 → 9.0 | 0 → 0 | 0 → 0 | 23 → 0 | 264 → 154 |
| plate draw-in | 8.3 → 8.3 | 258 → 233 | 40 → 23 | 4 → 3 | 39 → 33 | 161 → 160 |
| atlas morph | 8.4 → 8.4 | 175 → 183 | 30 → 45 | 3 → 6 | 13 → 13 | 148 → 82 |
| map zoom story | 8.3 → 8.4 | 67 → 167 | 4 → 68 | 0 → 6 | 38 → 20 | 156 → 119 |
| evidence rules | 8.4 → 8.4 | 350 → 375 | 42 → 65 | 5 → 7 | 12 → 23 | 142 → 77 |
| paper-cut scroll | 8.3 → 8.3 | 17 → 9.0 | 0 → 0 | 0 → 0 | 133 → 0 | 133 → 249 |
| reading rule | 8.3 → 8.3 | 108 → 100 | 11 → 8 | 1 → 1 | 13 → 9 | 167 → 404 |
| pond ripple | 8.4 → 8.3 | 142 → 133 | 40 → 30 | 7 → 6 | 34 → 34 | 275 → 159 |
| explore pan and zoom | 8.3 → 8.3 | 83 → 42 | 5 → 3 | 0 → 0 | 10 → 4 | 108 → 9 |
| theme switch | 8.3 → 8.3 | 50 → 42 | 2 → 2 | 0 → 0 | 7 → 7 | 109 → 45 |
| filter sheet | 8.3 → 8.3 | 200 → 150 | 24 → 13 | 1 → 1 | 8 → 8 | 44 → 46 |
| compare page turn | 8.3 → 8.3 | 66 → 42 | 9 → 4 | 0 → 0 | 8 → 8 | 165 → 156 |
| rent vs buy lines | 8.3 → 8.3 | 25 → 9.0 | 0 → 0 | 0 → 0 | 3 → 3 | 97 → 46 |

### iPad, WebKit (full speed, drawn in software)

| Moment | Median ms | Worst ms | Dropped frames |
|---|---|---|---|
| control: plain scroll | 15 → 15 | 21 → 27 | 0 → 1 |
| intro rain | 21 → 16 | 266 → 234 | 111 → 71 |
| budget ruler, odometer, pour | 16 → 16 | 131 → 120 | 72 → 53 |
| finder scroll | 36 → 25 | 102 → 39 | 89 → 49 |
| row to title | 16 → 31 | 89 → 250 | 25 → 32 |
| sunset scroll | 85 → 44 | 105 → 95 | 94 → 80 |
| plate draw-in | 30 → 18 | 101 → 87 | 81 → 58 |
| atlas morph | 82 → 43 | 360 → 263 | 221 → 182 |
| map zoom story | 95 → 59 | 126 → 113 | 231 → 201 |
| evidence rules | 133 → 60 | 247 → 160 | 139 → 115 |
| paper-cut scroll | 62 → 33 | 80 → 48 | 88 → 58 |
| reading rule | 61 → 30 | 99 → 47 | 113 → 67 |
| pond ripple | 16 → 16 | 337 → 215 | 179 → 115 |
| explore pan and zoom | 16 → 16 | 132 → 101 | 66 → 25 |
| theme switch | 22 → 15 | 140 → 61 | 39 → 18 |
| rent vs buy lines | 16 → 16 | 87 → 43 | 20 → 14 |

### Desktop, Chromium

| Moment | Median ms | Worst ms | Dropped frames | Long tasks | Layouts | Style recalcs |
|---|---|---|---|---|---|---|
| control: plain scroll | 8.3 → 8.3 | 9.3 → 9.5 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| intro rain | 8.3 → 8.3 | 108 → 108 | 10 → 6 | 1 → 1 | 159 → 77 | 173 → 162 |
| budget ruler, odometer, pour | 8.4 → 8.4 | 33 → 33 | 2 → 3 | 0 → 0 | 27 → 27 | 7 → 7 |
| finder scroll | 8.3 → 8.3 | 9.8 → 9.6 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| row to title | 8.3 → 8.3 | 50 → 50 | 2 → 5 | 1 → 0 | 75 → 78 | 90 → 90 |
| sunset scroll | 8.3 → 8.3 | 9.6 → 9.7 | 0 → 0 | 0 → 0 | 40 → 3 | 282 → 218 |
| plate draw-in | 8.3 → 8.3 | 75 → 67 | 3 → 4 | 1 → 1 | 42 → 44 | 205 → 161 |
| atlas morph | 8.3 → 8.3 | 58 → 49 | 3 → 3 | 0 → 0 | 15 → 15 | 215 → 169 |
| map zoom story | 8.3 → 8.3 | 50 → 33 | 3 → 1 | 0 → 0 | 42 → 46 | 249 → 300 |
| evidence rules | 8.3 → 8.3 | 384 → 275 | 46 → 42 | 2 → 2 | 7 → 15 | 108 → 73 |
| paper-cut scroll | 8.3 → 8.3 | 9.5 → 25 | 0 → 0 | 0 → 0 | 158 → 7 | 521 → 350 |
| reading rule | 8.3 → 8.3 | 17 → 9.6 | 0 → 0 | 0 → 0 | 34 → 26 | 370 → 388 |
| pond ripple | 8.3 → 8.3 | 58 → 50 | 4 → 7 | 0 → 0 | 45 → 42 | 148 → 131 |
| explore pan and zoom | 8.3 → 8.3 | 25 → 17 | 0 → 0 | 0 → 0 | 5 → 6 | 149 → 12 |
| theme switch | 8.3 → 8.4 | 25 → 25 | 0 → 0 | 0 → 0 | 7 → 7 | 112 → 45 |
| rent vs buy lines | 8.3 → 8.4 | 9.1 → 9.5 | 0 → 0 | 0 → 0 | 44 → 44 | 128 → 38 |

## Changed after that run

Three changes followed it and have only been measured on the moments they touch, not in a full second run:
- **Charts are built 300 px ahead instead of 900.** The table shows the slowed phone getting worse on the map zoom story (worst 67 → 167 ms)
  and the Finder scroll (33 → 150). Afterwards, old against new: zoom story 126 → 117, Finder scroll 25 → 25.
- **The Atlas visits only inked pixels.** iPhone WebKit 73 → 39 ms median. The slowed Chromium phone is level on the median (17 → 17) but
  drops more frames (55 → 73), so the morph is still somewhat heavier there than before.
- **The intro moved inside the title block.** Not measured again.

## Against the targets

- **Desktop median ≤ 16 ms: met everywhere** (8.3–8.4).
- **Slowed phone median ≤ 20 ms: met everywhere** in Chromium. WebKit, which draws in software here, is over it on most scroll-driven moments.
- **Worst frame ≤ 50 ms: not met** wherever a page or a chart is being built: the intro, opening a row, the Atlas, the evidence charts, the
  pond ripple. These stalls are building the page, not the animation.
- **Row to title** has a higher median in WebKit than before (iPhone 20 → 31, iPad 16 → 31) because the morph now really plays.
- **Interaction delay < 200 ms: met, narrowly**, on the slowed phone: budget ruler 192, filter sheet 184, opening a row 128. Only these
  interactions and a few others were measured, not every page.
- **Layout shift** on the slowed phone: the Insights analysis section went from 0.99 to 0.004; Method on desktop from 0.19 to 0.
- **Explore keeps its flag**: median 16 ms, but the worst frame is still about 100 ms on the WebKit iPhone and iPad.

## Not done

The end-to-end tests, the 320–1920 px overflow gate, the size check, Lighthouse and the reduced-motion pass have not been run on this
version: the machine ran out of memory. No screen captures were saved.
