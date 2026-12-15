# NSW Housing Dashboard

Interactive NSW suburb screening dashboard: price, rent, gross yield, price to rent and growth, built from NSW Valuer General sales and NSW Fair Trading rental bond data.

**Live site: https://nsw-housing-dashboard.vercel.app**

A Python pipeline turns about 1.4 million sale records and 1.9 million rental bond records into one row per suburb and dwelling type. A static React app then answers one question: **with a given budget and goal, which New South Wales suburbs deserve a closer look, and should you rent or buy?**

![Finder: yield against resale gain for house suburbs under $1.5M](docs/images/finder.jpg)

| 3,020 | 126 | 2,948 | 24 months | 0 |
|:---:|:---:|:---:|:---:|:---:|
| suburb and dwelling rows | council areas | rows with a gross yield | sales window | individual sales published |

## Contents

- [What it is and what it is not](#what-it-is-and-what-it-is-not)
- [Screens](#screens)
- [Pages and features](#pages-and-features)
- [The data at a glance](#the-data-at-a-glance)
- [How the numbers are made](#how-the-numbers-are-made)
- [When a figure is shown or ranked](#when-a-figure-is-shown-or-ranked)
- [Rent versus buy model](#rent-versus-buy-model)
- [Data contract](#data-contract)
- [Front end architecture](#front-end-architecture)
- [Performance](#performance)
- [Testing and quality](#testing-and-quality)
- [Run it yourself](#run-it-yourself)
- [Deploy](#deploy)
- [Shareable links](#shareable-links)
- [Known limitations](#known-limitations)
- [What I would do next](#what-i-would-do-next)
- [Data and licences](#data-and-licences)
- [How it was built](#how-it-was-built)
- [Licence](#licence)

## What it is and what it is not

| It is | It is not |
|---|---|
| A screening tool that narrows thousands of suburbs to a short list | A property valuation |
| A view of historical sales and new rental bonds | A forecast of prices or rents |
| Explicit about how much evidence sits behind each number | Financial advice |
| Aggregated figures by suburb, postcode and council | A listing site: it holds no properties for sale |

Principles that run through the pipeline and the app:

1. **Every median travels with its sample size (`n`).** Below 20 records the figure is not shown.
2. **A missing value is never turned into 0.** It is shown as unavailable, with the reason.
3. **Weak figures are never ranked.** Low sample, implausible and prestige yields are excluded from rankings.
4. **Gross yield is labelled "before costs"** wherever it appears.
5. **No individual sale is published.** Raw and per sale data stay on the machine that runs the pipeline.

## Screens

| Insights | Map |
|---|---|
| ![Insights charts](docs/images/insights.jpg) | ![Suburbs on the map, coloured by typical price](docs/images/map.jpg) |

| Suburb page | Compare |
|---|---|
| ![Castle Hill suburb page](docs/images/suburb.jpg) | ![Three suburbs side by side](docs/images/compare.jpg) |

| Rent or buy | Method and data quality |
|---|---|
| ![Rent versus buy calculator](docs/images/rent-vs-buy.jpg) | ![Method page](docs/images/method.jpg) |

| Phone: Finder | Phone: Suburb | Phone: Insights |
|---|---|---|
| ![Finder on a phone](docs/images/phone-finder.jpg) | ![Suburb page on a phone](docs/images/phone-suburb.jpg) | ![Insights on a phone](docs/images/phone-insights.jpg) |

| Peel the corner | Paper-cut Sydney | Explore (behind a flag) |
|---|---|---|
| ![A chart with its corner peeled back to show the method note](docs/images/craft-peel.jpg) | ![Case study hero: Sydney as cut-paper planes](docs/images/craft-paper-cut.jpg) | ![The Explore wall zoomed in on Castle Hill](docs/images/craft-explore.jpg) |

Every chart has a folded corner; peel it (click, Enter, or drag it down and left) for the method note: source, basis, window, sample and formula. Explore, a wall of every suburb's plate laid out by geography, is off by default until it meets its frame budget on WebKit; open `/explore?explore=1` to try it (remembered on that browser), or build with `VITE_EXPLORE=1`.

## Pages and features

| Page | Address | Question it answers |
|---|---|---|
| [Finder](#finder) | `/` | Which suburbs fit my budget and goal? |
| [Suburb](#suburb-page) | `/suburb/:id` | What is behind the numbers for this suburb? |
| [Insights](#insights) | `/insights` | What does the filtered market look like? |
| [Map](#map) | `/map` | Where are the matching suburbs, and what is nearby? |
| [Compare](#compare) | `/compare` | How do up to four suburbs differ? |
| [Shortlist](#shortlist) | `/shortlist` | Which suburbs am I keeping an eye on? |
| [Rent vs buy](#rent-vs-buy) | `/rent-vs-buy` | On my assumptions, which costs less? |
| [Method](#method-and-data-quality) | `/method` | How much can I trust this? |

### Shared filters

The Finder, Insights, Map and Compare pages use one filter set, kept in the page address.

- **Simple mode:** budget (AUD 300,000 to 5,000,000 on a log scale), house, unit or both, goal preset, council search.
- **Advanced mode:** dwelling segments including rural, several councils, price, yield, resale gain, price to rent and land size ranges, minimum sample size, suburb name or postcode, distance to a station or public hospital, government schools within 2 km, and "near this station" with a radius of 0.5 to 10 km.
- **Data quality switches:** include low sample, prestige or suspect yield suburbs (off by default); include unstable growth and suburbs spanning several councils (on by default, because no ranked figure depends on them).
- Each chosen filter appears as a removable chip, with a live "x of 3,020 suburbs" count and a reset button.
- Rows hidden by the quality defaults are counted and explained, never silently dropped.
- When nothing matches, the page names the single filter whose removal would bring back the most suburbs.
- Filter sets can be saved by name on the device (up to 20).

### Finder

- Chart of gross yield against annual resale gain, with quadrant guides at the medians. Drag across it, or pick a quadrant, to filter the table and every other page.
- Ranked table with price, weekly rent, yield, price to rent, resale gain and sample size, sortable on each column, 25 rows per page.
- **Within budget** and **Stretch** lists. A stretch suburb has a typical price above the budget but at least a quarter of its sales below it.
- A [score](#finder-score) from 0 to 100 with a bar for each component.
- Tick suburbs to compare them, star them for the shortlist, or copy a link to the exact search.

### Suburb page

- Cards for typical price (with the middle half of sales), weekly rent, gross yield and price to rent, annual gain on resales (with holding period), typical block size for houses, and the median price change.
- A reliability badge on each card.
- **Nearby:** nearest station, public hospital site and government school, the number of government schools within 2 km and a small map. All distances are straight lines, not travel times.
- **How this compares:** where the suburb sits among suburbs of the same type, across NSW and within its council.
- Switch between house and unit, and open a pre filled search on domain.com.au for current listings. The link carries the suburb, dwelling type and a price range; nothing is fetched or scraped.

### Insights

A strip of five headline figures (suburbs in view, and median price, yield, resale gain and price to rent compared with NSW), a segment donut that filters the page, and these charts:

| Chart | Question |
|---|---|
| Price ladder | Where is my budget going? |
| Yield against gain scatter | Where is the best return? |
| Price to rent, 15 lowest and 15 highest | Is it cheaper to rent or buy here? |
| Council ranges and a council by segment heatmap | How do areas compare? |
| Paired house and unit dots | House or unit? |
| Sample size bands and flags | How much can I trust it? |
| Top 10 lists | Highest yield, highest resale gain, most room under budget, highest score |

Each chart has a one sentence takeaway computed from the filtered rows, a "How to read this" note, a data table and a PNG export. With fewer than 10 suburbs a chart says "Too few suburbs to chart". A council median needs at least 3 suburbs. No chart draws a time series, because the data holds windows, not monthly history.

### Map

- One dot per suburb, coloured by typical price, gross yield, resale gain or distance to a station, and sized by sample size.
- Large rural localities are drawn smaller with a dashed outline, because their point is only a rough guide.
- Switchable layers for stations, public hospital sites and government schools.
- Click a dot for its key figures, flags, a link to its page and a shortlist button.
- The same data is available as a table.

### Compare

Up to four suburbs side by side: type, council, postcode, price, middle half of sales, rent, yield, price to rent, resale gain, holding period, block size and distances. The highest or lowest value in a row is marked; it is only styled as better where the direction means better (yield, resale gain). A chart shows each suburb's percentile among NSW suburbs of the same type for yield, gain and affordability.

### Shortlist

Up to six suburbs, saved on the device only, with reliability levels and flags. It can be printed or saved as a PDF with the data windows and the disclaimer, and sent to Compare.

### Rent vs buy

A calculator with editable assumptions, optionally pre filled from a suburb. It shows the net cost of each choice over the chosen horizon, the break even year and a chart of cumulative net cost. See [the model](#rent-versus-buy-model).

### Method and data quality

Sources, time windows, segment definitions, metric rules, validation against published figures, known limitations and next steps. Windows, thresholds and counts are read from `meta.json`, so they follow the data.

### Across the app

- Phone, tablet and desktop layouts. Phones get a bottom tab bar and filters in a bottom sheet.
- Light and dark themes.
- Search any suburb or postcode; press `/` or `Ctrl+K`.
- Touch targets of at least 44 px on phones, keyboard use for search, tables and comparison, and colour contrast tested against WCAG AA.

## The data at a glance

### Time windows (current build)

| Window | From | To | Used for |
|---|---|---|---|
| Sales, 24 months | 10 Aug 2024 | 9 Aug 2026 | suburb medians, price ranges, resale pairs, block size |
| Sales, latest 12 months | 10 Aug 2025 | 9 Aug 2026 | 12 month price and yield |
| Rental bonds, 12 months | Sep 2025 | Aug 2026 | weekly rent |

### Coverage

| | Houses (urban and suburban) | Units | Rural houses |
|---|---:|---:|---:|
| Rows | 1,954 | 996 | 70 |
| Rows that can be ranked | 1,295 | 588 | 70 (price only) |
| Median typical price across ranked suburbs | \$1,101,000 | \$785,000 | \$1,463,750 |
| Median gross yield across ranked suburbs | 3.39% (1,210) | 3.93% (588) | not published |
| Median annual resale gain across ranked suburbs | 7.17% (618) | 4.80% (333) | not published |

Figures in brackets are the number of suburbs behind the median. These are medians **of suburb figures**, so they are not market medians.

The 3,020 rows cover 2,001 suburb names, 527 postcodes and 126 council areas.

### How much of it is solid

| Sample behind the price | Rows |
|---|---:|
| High (100 or more sales) | 1,480 |
| Medium (30 to 99) | 431 |
| Low (20 to 29) | 142 |
| Not enough (price not shown) | 967 |

| Flag | Rows | Meaning |
|---|---:|---|
| Low sample (price or yield) | 1,067 | fewer than 20 sales or bonds; never ranked |
| Unstable growth | 1,826 | the median price change is noisy |
| Mix shift | 276 | typical lot size sold changed by more than 30% |
| Spans several councils | 204 | less than 90% of the suburb's area is in the council shown |
| Prestige | 101 | median above \$3,000,000; yield is indicative only |
| Low postcode share | 13 | less than 70% of the suburb's sales are in its main postcode |
| Suspect yield | 7 | outside 1.5% to 12% |
| No listed station within 50 km | 967 | unknown, which does not mean there is none |
| Rough map point | 474 | locality larger than 50 km² |
| No map position | 8 | not drawn on the map |

Rows can carry more than one flag.

## How the numbers are made

![Data pipeline from six public sources to the dashboard](docs/images/pipeline.svg)

### 1. Collect

| Source | What is read |
|---|---|
| NSW Valuer General | weekly and yearly zips of sale records (`.DAT`), registrations from January 2020 to November 2026 |
| NSW Fair Trading | rental bond lodgement workbooks, January 2021 to October 2026 |
| Australian Bureau of Statistics | suburb (SAL 2021), council (LGA 2025) and postal area (POA 2021) boundaries |
| Transport for NSW | train and metro station entrances (351 stations) |
| NSW Department of Education | government schools (2,210) |
| NSW Health / AIHW | public hospital sites (224) |

### 2. Clean the sales

`parse_sales.py` reads the sale lines, removes duplicates (the latest download wins), assigns a segment and flags prices that should not be used. `merge_sales.py` repeats the check across years.

| Rule | Records flagged | Why |
|---|---:|---|
| More than one property in a dealing | 22,678 | one price covers several properties |
| Partial interest | 4,335 | only a share of the property changed hands |
| Missing or impossible date | 347 | cannot be placed in a window |
| Price repeated in a dealing (2 to 4 rows) | 24,779 | one row is kept |
| Bulk sale (5 or more rows at one price in a dealing) | 10,354 | not a market price per property |
| Price below \$100,000 | 23,844 | unlikely to be a market sale |

A record can match several rules. Of **1,375,569** records after de-duplication, **1,306,758** have a usable price. In the 24 month window, **325,402** usable sales fall in the three segments the app shows.

| Segment | Meaning | Used for |
|---|---|---|
| `house_urban` | house on urban or suburban land | price, yield, growth |
| `unit` | strata unit or apartment | price, yield, growth |
| `rural_house` | rural zone (RU1, RU2, RU4, RU6) or a lot over 2 hectares | price only |
| `house_other`, `vacant`, `other`, `unit_check` | development sites, vacant land, non residential, unclear | not published |

### 3. Clean the bonds

`build_bonds.py` combines yearly and monthly workbooks, preferring the monthly files where a yearly file disagrees with them by more than 2% and for 2026 onwards. Weekly rents outside \$50 to \$5,000 are excluded. Of 1,908,219 rows, 1,852,409 pass the rent and bedroom checks; 274,901 house and unit bonds fall in the rent window.

### 4. Choose the sales window

Contracts take weeks to be registered, so the newest weeks of any download are incomplete. Instead of using the last date in the file, `metrics_sales.py` measures the registration delay and ends the window at the latest date by which at least **90%** of contracts are registered.

| Registered within | 4 weeks | 8 weeks | 12 weeks | 16 weeks | 20 weeks | 26 weeks |
|---|---:|---:|---:|---:|---:|---:|
| Share of contracts | 15% | 69% | 84% | 92% | 94% | 96% |

In the current build the window ends 15 weeks before the last download.

### 5. Prices

- Outliers are removed beyond 3 interquartile ranges, within each suburb or postcode and segment that has at least 20 sales.
- The 24 month median and the 25th and 75th percentiles come from the suburb's own sales in its main postcode.
- The 12 month median is computed for the **whole main postcode**.
- The published `price` is the 12 month figure when it has at least 20 sales, otherwise the 24 month one. `price_basis` records which, and the app says so beside the number.
- The main postcode is the one with most of the suburb's sales in the latest 12 months.

### 6. Rent, yield and price to rent

```
gross yield   = 52 x median weekly rent / 12 month median sale price
price to rent = 12 month median sale price / (52 x median weekly rent)
```

Rent is the median of all bonds lodged in the main postcode over 12 months (houses for `house_urban`, flats for `unit`, all bedroom counts). A yield needs at least 20 sales **and** 20 bonds.

### 7. Two measures of growth

| Measure | How | Role |
|---|---|---|
| **Annual gain on resales** | homes sold again in the 24 month window after at least 365 days, same segment, price ratio between 0.3 and 3.0. Gain a year = `(price2 / price1) ^ (365.25 / days) - 1`; the median is published when there are at least 20 pairs (63,817 pairs in total) | the main growth figure |
| Median price change | change in the 12 month median against 12 and 36 months earlier | shown only on the suburb page, with warnings |

The second measure moves by tens of percent when a new estate or apartment block changes which homes sell, without any home changing in value. It is flagged `unstable_growth` when a window has fewer than 30 sales, the 1 year change is beyond 40% either way, or the 3 year annual change is beyond 25%.

### 8. Block size and places

- Typical block: median land area (and middle half) of houses sold, with at least 20 usable records.
- Council: suburb boundaries are overlaid on council boundaries and the largest area share wins, with the postal area as a fallback.
- Distances: great circle distance from one representative point inside the suburb to the nearest station, hospital site and school. A station more than 50 km away is left unknown.

### 9. Publish

`export_json.py` writes `suburbs.json` and `meta.json`; `build_amenities.py` writes `amenities.json`. These hold aggregates and public places only.

### Validation against published figures (DCJ, September 2025 quarter)

| Measure | Sample | Result |
|---|---|---|
| Median weekly rent by postcode | 277 house and 197 unit postcodes, 30 or more bonds | correlation 0.999; median absolute difference 0.0%; 90th percentile 1.7% (house), 2.2% (unit) |
| Median sale price by contract date, Jul to Sep 2025 | non strata and strata sales | correlation 0.9995 (non strata), 0.985 (strata); median absolute difference 0.6% and 0.8%. Grouping by settlement date does not match (3%) |
| Gross yield from DCJ medians against this pipeline | 226 house and 141 unit postcodes | correlation 0.97 and 0.91; median gap 0.04 and 0.09 percentage points |

## When a figure is shown or ranked

All of these decisions live in `web/src/lib/`, so pages cannot disagree.

| Figure | Shown when | Ranked when |
|---|---|---|
| Typical price | at least 20 sales | not low sample |
| Weekly rent | at least 20 bonds | not low sample |
| Gross yield, price to rent | at least 20 sales and 20 bonds | also not prestige and not suspect |
| Annual resale gain | at least 20 pairs | same |
| Typical block | at least 20 records, houses only | used as a filter and comparison, not scored |

**Reliability badges:** High from 100 records, Medium 30 to 99, Low 20 to 29. A median price change flagged as unstable or mix shift is shown as Low whatever its sample size.

**How this compares:** a percentile (0 lowest, 100 highest) among eligible suburbs of the same type. Where fewer than 30 suburbs can be compared, a rank is shown instead ("Ranked 3 of 12", 1 being the highest value).

### Finder score

Each suburb gets a percentile rank within the filtered list for three components, with cheaper counting as better for affordability. The score is the weighted average of the components it has.

| Goal | Affordability | Gross yield | Resale gain |
|---|---:|---:|---:|
| Live in it | 50% | 10% | 40% |
| Invest | 15% | 50% | 35% |
| Custom | three sliders that always total 100 | | |

A suburb missing a weighted component is scored on the rest and badged "Partial data". Ties go to the cheaper suburb.

## Rent versus buy model

```
Buying   net cost = interest + ownership costs + purchase costs - change in home value
Renting  net cost = rent paid - investment gain on (deposit + purchase costs)
```

- The loan is repaid monthly with the standard amortisation formula; interest stops once the loan is repaid.
- Principal repaid is cash out that comes back as equity, so it is not counted twice.
- Home value and rent grow once a year; ownership costs are a share of the home's value at the start of each year.
- The break even year is the first year in which buying has cost no more than renting. The page also says if renting becomes cheaper again later.

| Assumption | Default | Allowed range |
|---|---:|---|
| Purchase price | \$900,000 | 10,000 to 100,000,000 |
| Weekly rent | \$700 | 0 to 50,000 |
| Deposit | 20% | 0 to 100% |
| Mortgage rate | 6% | 0 to 25% |
| Loan term | 30 years | 1 to 40 |
| Price growth a year | 3% | -20 to 25% |
| Rent growth a year | 3% | -20 to 25% |
| Ownership costs a year | 1.5% of value | 0 to 15% |
| Purchase costs | 5% of price | 0 to 25% |
| Return on money kept invested | 5% | -20 to 25% |
| Horizon | 10 years | 1 to 40 |

**These defaults are illustrative placeholders, not market data.** Opened from a suburb, price, rent and price growth are filled from that suburb where the sample is large enough. The model ignores tax, and the renter invests only the deposit and purchase costs, not any monthly difference in outgoings.

## Data contract

`web/public/data/suburbs.json` is an array with one record per suburb and dwelling segment. It is validated with Zod when the app loads. Missing values are `null`.

<details>
<summary><strong>All 51 fields of <code>suburbs.json</code></strong></summary>

| Field | Meaning |
|---|---|
| `id` | `<suburb>-<postcode>-<segment>`, unique |
| `suburb`, `postcode` | suburb name and main postcode |
| `lga`, `lga_source`, `lga_share` | council area, how it was found, share of the suburb's area inside it |
| `segment` | `house_urban`, `unit` or `rural_house` |
| `price`, `price_basis` | median sale price and its window (`12m` or `24m`) |
| `price_median_24m`, `price_median_12m` | medians for each window |
| `price_p25_24m`, `price_p75_24m` | middle half of sales over 24 months |
| `n_price_24m`, `n_price_12m` | sales behind each median |
| `low_sample_price` | fewer than 20 sales |
| `rent_median`, `n_rent` | median weekly rent and bonds behind it |
| `yield_12m`, `price_to_rent` | gross yield (0.0444 means 4.44%) and price to annual rent |
| `low_sample_yield`, `suspect_yield`, `prestige` | yield warnings |
| `rank_eligible_yield` | may be ranked on yield |
| `growth_1y`, `growth_3y_cagr`, `n_growth` | median price change and sales in the latest window |
| `unstable_growth`, `mix_shift`, `rank_eligible_growth` | warnings for the median price change |
| `gain_pa_median`, `gain_pa_p25`, `gain_pa_p75` | annual gain on resales |
| `n_pairs`, `hold_years_median` | resale pairs and median years held |
| `share`, `share_low` | share of sales in the main postcode |
| `land_median`, `land_p25`, `land_p75`, `n_land` | typical block in square metres, houses only |
| `lat`, `lon`, `centroid_rural` | representative point; rough for large localities |
| `km_station`, `station_name` | nearest station |
| `km_hospital`, `hospital_name` | nearest public hospital site |
| `km_school`, `school_name`, `n_school_2km` | nearest government school and the number within 2 km |

</details>

| File | Holds |
|---|---|
| `meta.json` | generation time, time windows, thresholds, row counts, segment names, sources |
| `amenities.json` | name and position of each station, hospital site and school, for the map |

Full definitions are in [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md).

## Front end architecture

The site is static: there is no server and no database. The only outside request is for map tiles (OpenFreeMap, with OpenStreetMap data); without them the dots are still drawn.

```mermaid
flowchart LR
    J["JSON files in public/data"] --> W["Web worker: parse and validate with Zod"]
    W --> L["src/lib: pure functions for filters, scores, insights"]
    U["Page address: filters and selections"] --> L
    L --> P["React pages"]
    P --> C["SVG charts"]
    P --> M["MapLibre, loaded only when a map is shown"]
    S["Local storage: shortlist, saved filters, theme"] --> P
```

| Area | Choice |
|---|---|
| Language and UI | TypeScript 7 (strict), React 19, React Router 7 |
| Build | Vite 8 |
| Styling | Tailwind CSS 4, Inter variable font, lucide icons |
| Motion | framer-motion 14, features loaded after first paint |
| Charts | hand written SVG with d3-scale and d3-brush; Recharts 3 for Compare and rent vs buy |
| Map | MapLibre GL 6 |
| Validation | Zod 4 |
| Tests | Vitest 5, Playwright 1.65, Lighthouse 13 |

<details>
<summary><strong>Repository layout</strong></summary>

```
.
├── *.py                     data pipeline (15 scripts)
├── data/reference/          district code lookup (raw and processed data are not tracked)
├── docs/
│   ├── DATA_DICTIONARY.md   metric definitions, every field, limitations
│   ├── BUILD_SPEC.md        front end specification
│   └── images/              diagrams and screenshots
├── web/
│   ├── public/data/         the published JSON files
│   ├── src/
│   │   ├── lib/             pure logic: what may be shown or ranked, filters, scoring, insights
│   │   ├── components/      UI, charts/ and map/
│   │   ├── pages/           one file per page
│   │   ├── hooks/           data, filters, compare, shortlist
│   │   ├── content/         fixed text of the method page
│   │   └── types/           data contract
│   ├── scripts/             post build, build check, overflow gate, Lighthouse
│   ├── tests/               Vitest
│   ├── e2e/                 Playwright
│   └── vercel.json
├── LICENSE
└── README.md
```

</details>

## Performance

Lighthouse on mobile, median of three runs on the live site:

| Page | Performance | Accessibility | Largest contentful paint | Total blocking time |
|---|---|---|---|---|
| Method | 100 | 100 | 0.93 s | 10 ms |
| Finder | 88 (single runs 87 to 100) | 100 | 3.9 s | 47 ms |
| Map | 56, below the target of 85 | 100 | 5.5 s | 1.18 s |

The Method page was the focus of the loading work: on a local build it went from 83 (largest paint 4.7 s) to 100 (0.76 s). On the Map page the map library still blocks while it starts.

To measure again, from `web/`: `npm run lighthouse -- --mobile --runs=3 --url=https://nsw-housing-dashboard.vercel.app /method /map /`

What the app does to load quickly:

- The top of the Method page is rendered into its own HTML file at build time. Its font is preloaded and the app's scripts are requested only after the text has been painted.
- The large data file is parsed and validated in a web worker, off the main thread.
- The map library is a separate file, fetched only when a map is about to be shown, and the map page connects to the tile server early.
- Pages and charts are split into their own files; charts are drawn as they scroll into view.
- Blur effects are reduced on slow devices.

## Testing and quality

| Check | Result |
|---|---|
| Unit and page tests (`npm test`) | 199 passed |
| Browser tests at 375, 768 and 1440 px (`npm run test:e2e`) | 110 passed, 46 skipped where a test does not apply to a screen size |
| Published data (`npm run check:build`) | no property level field; first screen JavaScript 224 KB of a 250 KB budget; 680 KB of 1,536 KB for the whole first load |

| Unit test file | Tests | Covers |
|---|---:|---|
| `pages.test.tsx` | 44 | what each page shows, including footer, method page and comparison rules |
| `insights.test.ts` | 34 | takeaway figures recomputed from the filtered rows, linked brushing, thin results |
| `contrast.test.ts` | 32 | colour contrast of both themes |
| `data.test.ts` | 19 | data contract, sample thresholds, aggregates only, formatting |
| `filters.test.ts` | 19 | every filter, safe defaults, "most restrictive" message, address state |
| `score.test.ts` | 18 | percentiles, Finder score and ranking, comparison positions |
| `rentVsBuy.test.ts` | 15 | amortisation, edge cases, break even, defaults |
| `location.test.ts` | 12 | distances, wording about places, listing links, saved state |
| `finderParams.test.ts` | 6 | Finder address state |

| Browser test file | What it checks |
|---|---|
| `acceptance.spec.ts` | links restore a search, charts update, brushing, map cards, shortlist and print, keyboard use, touch targets, phone layout |
| `loading.spec.ts` | the order in which the Method and Map pages load things |
| `overflow.spec.ts` | no page scrolls sideways (the phone run is part of every local build) |
| `screenshots.spec.ts` | screenshots of every page at each size, including dark mode |

## Run it yourself

### The web app

Needs Node.js (built and tested with 26.13) and Google Chrome, which the build and browser tests use (`PW_CHANNEL=msedge` for Edge). The published data is included, so no pipeline run is needed.

```
git clone https://github.com/Hatnoka06/nsw-housing-dashboard-.git
cd nsw-housing-dashboard-/web
npm ci
npm run dev
```

| Command (in `web/`) | Does |
|---|---|
| `npm run dev` | local development server |
| `npm test` | unit and page tests |
| `npm run build` | type check, build into `dist/`, fail on sideways scrolling |
| `npm run preview` | serve the built site |
| `npm run check:build` | allowed files, no property level data, size budgets |
| `npm run test:e2e` | all browser tests (needs a build) |
| `npm run lighthouse` | performance and accessibility scores (needs a build, or `--url=`) |

### Rebuilding the data

Raw data is not in this repository. Download it from the pages under [Data and licences](#data-and-licences) into `data/raw/`, using these names:

| Put it here | What |
|---|---|
| `data/raw/sales/_zips/_year/<year>.zip` | Valuer General yearly sales files |
| `data/raw/sales/_zips/<year>/<yyyymmdd>.zip` | Valuer General weekly sales files for the current period |
| `data/raw/bonds/Rental_bond_lodgement_data_-_*.xlsx` | Bond lodgement workbooks (`py scrape_bonds.py` saves them there) |
| `data/raw/SAL_2021_AUST_GDA94_SHP.zip` | ABS suburb and locality boundaries |
| `data/raw/LGA_2025_AUST_GDA94.zip` | ABS council boundaries |
| `data/raw/POA_2021_AUST_GDA94_SHP.zip` | ABS postal area boundaries |
| `data/raw/amenities/schools.csv` | Public schools master dataset |
| `data/raw/amenities/stations.csv` | Station entrance locations |
| `data/raw/amenities/hospitals.geojson` | Public hospital sites, exported as GeoJSON |

`data/reference/district_codes.csv`, a lookup of Valuer General district codes to council names, is included. `download_sales.py` is an optional helper for fetching sales files; check that they end up in the layout above.

Python packages: `pandas numpy pyarrow openpyxl geopandas pyogrio requests beautifulsoup4 playwright`.

#### All stages, from raw files to the site

Run from the repository root, in this order:

| # | Command | What it does | Writes |
|---|---|---|---|
| 1 | `py scrape_bonds.py` | Downloads the bond workbooks | `data/raw/bonds/` |
| 2 | `py build_bonds.py` | Combines and checks bond lodgements | `bonds.parquet` |
| 3 | `py metrics_rent.py` | Side summary of rent by postcode, dwelling type and bedrooms | `rent_postcode.parquet` |
| 4 | `py extract_sales.py` | Unpacks the sales zips | `data/raw/sales/<year>/` |
| 5 | `py parse_sales.py data\raw\sales data\processed` | Reads sale records, removes duplicates, assigns segments, flags unusable prices | `sales_<year>.parquet` |
| 6 | `py merge_sales.py data\processed` | Merges the years and removes duplicates across them | `sales_all.parquet` |
| 7 | `py metrics_sales.py` | Sets the sales window from the registration lag and computes suburb medians | `suburb_sales.parquet` |
| 8 | `py join_yield.py` | Joins sales and rents by postcode: gross yield and price to rent | `sales_postcode`, `yield_postcode`, `suburb_postcode`, `suburb_yield` |
| 9 | `py growth_suburb.py` | Median to median price change, with warning flags | `growth_suburb.parquet` |
| 10 | `py growth_repeat.py` | Annual gain from homes sold more than once | `growth_repeat.parquet` |
| 11 | `py suburb_area.py` | Typical land size of houses sold | `suburb_area.parquet` |
| 12 | `py build_lga_map.py` | Maps each suburb to a council | `lga_map.parquet` |
| 13 | `py build_amenities.py` | Straight line distance to stations, hospitals and schools | `amenities_suburb.parquet`, `web/public/data/amenities.json` |
| 14 | `py export_json.py` | Publishes the aggregates the site reads | `web/public/data/suburbs.json`, `meta.json` |

Intermediate files are written to `data/processed/`, which is not tracked. Steps 1 to 3 are only needed when new bond files arrive, but `bonds.parquet` must exist before step 8. Then rebuild the site (`npm run build` and `npm run check:build` in `web/`).

Reproducibility notes: package versions are not pinned, the pipeline has not been re-run end to end from a fresh checkout, and `build_amenities.py` expects the three file names above, which differ from those described in the data dictionary.

## Deploy

The live site runs on Vercel, deployed from `web/`:

```
npx vercel          # preview
npx vercel --prod   # production
```

| `web/vercel.json` sets | Value |
|---|---|
| Build | `npm run build`, output `dist/` |
| Rewrites | `/method` to the pre rendered `method.html`; every other page address to `index.html`; `/data` and `/assets` are never rewritten |
| `/assets/*` caching | one year, immutable |
| `/data/*` caching | five minutes, then revalidate |
| Security headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` |

The overflow check needs a browser, so it is skipped on Vercel's build machine; run `npm run build` locally first. Netlify is covered by `public/_redirects`. For GitHub Pages in a sub folder, set `BASE_PATH=/<repository>/` before building.

## Shareable links

Everything chosen on a page is kept in its address, so a link reproduces the view. Examples:

- [Houses under \$900k for investing in Newcastle](https://nsw-housing-dashboard.vercel.app/?budget=900000&type=house&goal=invest&lga=Newcastle)
- [Castle Hill house](https://nsw-housing-dashboard.vercel.app/suburb/castle-hill-2154-house_urban)
- [Compare three suburbs](https://nsw-housing-dashboard.vercel.app/compare?ids=castle-hill-2154-house_urban,blacktown-2148-unit,orange-2800-house_urban)

<details>
<summary><strong>Address parameters</strong></summary>

| Parameter | Meaning |
|---|---|
| `budget` | maximum typical price, or `any` |
| `type`, `rural` | `house`, `unit`, `both` or `none`; `rural=1` adds rural houses |
| `goal`, `w` | `live`, `invest` or `custom`; custom weights as `affordability-yield-gain` |
| `lga` | council name, repeatable |
| `q` | suburb name or postcode |
| `pmin`, `pmax` | price range |
| `miny`, `maxy` | gross yield range, percent |
| `ming`, `maxg` | resale gain range, percent |
| `minr`, `maxr` | price to rent range |
| `minland`, `maxland` | typical block, square metres |
| `minn` | minimum sales |
| `kms`, `kmh`, `schools` | maximum km to a station or hospital; minimum schools within 2 km |
| `near`, `nearkm` | within a radius of a named station |
| `sel` | chart selection: `yieldMin_yieldMax_gainMin_gainMax` |
| `low`, `prestige`, `suspect`, `unstable`, `spanning` | `1` includes, `0` excludes |
| `sort`, `dir`, `page`, `sp`, `up` | Finder table order and page numbers |
| `ids` | Compare: up to four suburb ids |
| `suburb`, `price`, `rent`, `dep`, `rate`, `term`, `g`, `rg`, `own`, `fees`, `ret`, `h` | Rent vs buy inputs |

</details>

## Known limitations

1. The newest contracts are still being registered; the sales window ends early on purpose.
2. The 12 month price, the rent and the yield describe the suburb's **main postcode**, so suburbs sharing a postcode show the same values.
3. Suburbs are keyed by name. Name clashes are resolved by postcode, and split suburbs are flagged. Resale gains and median price changes are grouped by suburb name.
4. District codes 081 and 101 are assigned to The Hills Shire and Shoalhaven from suburb names, not from an official source. District 902 (Far West, 97 sales) is unmapped.
5. Rent is the rent on **new** bonds, which runs above rents already in place.
6. Gross yield mixes dwelling sizes, because sales data has no bedroom count. It is before rates, insurance, strata and vacancy.
7. Typical block describes houses sold, not any particular home, and is not reported for units.
8. Distances are straight lines from one point per suburb. The station list covers Sydney, the Central Coast, the Hunter, the Illawarra and intercity lines.
9. Hospitals are public sites only and schools are government schools only.
10. The hospital location source states no licence.
11. Some figures in [`docs/BUILD_SPEC.md`](docs/BUILD_SPEC.md) come from an earlier data build; the current figures are in `meta.json` and on this page.

## What I would do next

- Compute the 12 month price for each suburb, and group growth by suburb and postcode.
- Add crime and planning supply by area. This needs new data.
- Replace straight line distances with travel times.
- Confirm the licence of the hospital location data.
- Make the Map page quicker to start on phones.

## Data and licences

> Contains data from NSW Valuer General (property sales) and NSW Fair Trading (rental bonds), licensed under CC BY 3.0 Australia; NSW Department of Education (schools) and Transport for NSW (stations), CC BY; ABS ASGS boundaries, CC BY 4.0. Hospital locations: NSW Health / AIHW MyHospitals (licence not specified). Screening tool using historical data. Not financial advice.

| Data | Publisher | Licence | Home page |
|---|---|---|---|
| Property sales | NSW Valuer General | CC BY 3.0 Australia | [Property sales information](https://valuation.property.nsw.gov.au/embed/propertySalesInformation) |
| Rental bonds | NSW Fair Trading | CC BY 3.0 Australia | [Rental bond data](https://www.nsw.gov.au/housing-and-construction/rental-forms-surveys-and-data/rental-bond-data) |
| Government school locations | NSW Department of Education | CC BY | [Public schools master dataset](https://data.nsw.gov.au/data/dataset/nsw-education-nsw-public-schools-master-dataset) |
| Train station entrances | Transport for NSW | CC BY | [Train station entrance locations](https://opendata.transport.nsw.gov.au/data/dataset/train-station-entrance-locations) |
| Suburb, postcode and council boundaries | Australian Bureau of Statistics | CC BY 4.0 | [ASGS digital boundary files](https://www.abs.gov.au/statistics/standards/australian-statistical-geography-standard-asgs-edition-3/jul2021-jun2026/access-and-downloads/digital-boundary-files) |
| Public hospital locations | NSW Health / AIHW MyHospitals | **No licence specified** | [MyHospitals](https://www.aihw.gov.au/reports-data/myhospitals) |

The hospital location source does not state a licence. Treat its reuse as unconfirmed.

The MIT licence in `LICENSE` covers the source code only. The files in `web/public/data/` are derived from the sources above and remain subject to their terms.

## How it was built

![Six steps: define, prepare data, build the app, test, speed up and release](docs/images/process.svg)

| Document | Read it for |
|---|---|
| [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md) | pipeline, metric definitions, every field, known limitations, validation |
| [`docs/BUILD_SPEC.md`](docs/BUILD_SPEC.md) | presentation rules, pages, design and acceptance criteria |
| [`web/README.md`](web/README.md) | the app: commands, layout, loading, choices made |

## Licence

Source code: [MIT](LICENSE), © 2026 Kayden (Nam Khanh) Hoang. Data: see [Data and licences](#data-and-licences).
