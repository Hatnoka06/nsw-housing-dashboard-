# Build spec: NSW Housing Dashboard (web front end)

Read `docs/DATA_DICTIONARY.md` first. It defines every field. This file says what to build.

## 1. Goal

A portfolio piece for a Business Analytics student applying for data and business analyst roles in Sydney. A buyer or investor enters a budget and what they want, and gets a short list of NSW suburbs with the evidence behind each one: price, rent, gross yield, price to rent, growth, and how reliable each number is. It is a screening tool, not advice.

Primary question: "With this budget and this goal, which NSW suburbs deserve a closer look, and should I rent or buy?"

## 2. Scope

In scope (v1): suburb finder, suburb detail, compare (up to 4), rent vs buy calculator, methodology and data quality page.
Out of scope (v1): map, distance to station, hospital or school, crime, planning supply, per-property listings or addresses, user accounts, any backend. Amenities and a map are v2 and need data that is not in the repo yet; leave room in the layout and the data contract (extra optional fields) but build nothing.

## 3. Data

The app reads only static files from `web/public/data/`:

- `suburbs.json`: array of 3,020 records, fields as in the data dictionary section 4.
- `meta.json`: windows, thresholds, counts, sources.

No other data, no API calls. Load once, filter in the browser. Data refresh is `python export_json.py` from the repo root; do not hard-code numbers, windows or counts anywhere in the UI, read them from `meta.json`.

Use `null` as "not available". Never show 0 or NaN in its place.

## 4. Presentation rules (these protect credibility)

1. Always show `n` next to any median (price: `n_price_12m` when `price_basis` is `12m`, otherwise `n_price_24m`; yield: the smaller of price n and `n_rent`; growth: `n_pairs`).
2. `low_sample_*` rows are never ranked. Show them greyed with "Not enough sales" and the n.
3. Rank on yield only among `rank_eligible_yield`. Rank on growth only among rows where `n_pairs >= 20`. `rank_eligible_growth` governs the secondary "median price change" figure.
4. Primary growth figure is `gain_pa_median` labelled "Typical annual gain on homes resold in the last 2 years". Show `growth_1y` and `growth_3y_cagr` only in the detail page under "Median price change (can be distorted by new developments)", with the `unstable_growth` and `mix_shift` flags explained in a tooltip.
5. `prestige` rows: show a badge "Yield indicative: rented homes here are smaller than homes sold". Exclude from "lowest yield" lists.
6. Label price basis (12m or 24m) in a tooltip. Gross yield is before costs; say so wherever yield appears.
7. Format: AUD with thousands separators, prices above 1,000,000 as "$1.25M", yield and growth to one decimal place, percentage sign.
8. Footer on every page: "Screening tool using historical sales and rental bond data. Not financial advice. Medians are not forecasts." plus data window dates from `meta.json`.

## 5. Pages

### 5.1 Finder (home)
Inputs, in a glass panel, state in the URL query string:
- Budget (max price, slider with number input, AUD 300k to 5M, log or stepped scale).
- Dwelling type: House, Unit, or Both (`house_urban`, `unit`; `rural_house` behind an "Include rural and acreage" toggle, price only).
- Goal: Live in it (weights favour price headroom and growth), Invest (weights favour yield and growth), Custom (three sliders: affordability, yield, growth, summing to 100).
- Optional: LGA multi-select, minimum yield, minimum `n`.

Matching: "Within budget" = `price <= budget`. "Stretch" = `price_p25_24m <= budget < price`, shown separately, meaning about a quarter of sales were still below budget.
Score: percentile rank within the filtered set (0 to 100) of each component, weighted per goal; affordability = lower price relative to budget, yield = `yield_12m`, growth = `gain_pa_median`. Rows missing a component score only on available ones and get a "Partial data" badge; rows with no available component are not ranked. Show the per-component bars so the score is explainable.

Output: ranked table (suburb, LGA, price, weekly rent, yield, price to rent, annual gain, n, badges), sortable, 25 per page, row click opens detail, checkbox adds to compare. Above it, a small chart: yield vs annual gain scatter of the filtered rows (bubble = n), hover tooltip, click selects.

### 5.2 Suburb detail (`/suburb/:id`)
Header with suburb, LGA, postcode, segment toggle (house or unit where both exist).
Cards: Typical price (median with p25 to p75 bar and n), Weekly rent (median, n), Gross yield and price to rent, Annual gain on resales (median with p25 to p75, n pairs, median holding years), Median price change (1y, 3y, with flags). Each card has a reliability badge (High n >= 100, Medium 30 to 99, Low 20 to 29).
"How this compares": position of the suburb's price, yield and gain as percentiles among all NSW and among its LGA (computed client side from `suburbs.json`, same segment, eligible rows only).
Rent vs buy shortcut: prefilled with this suburb's price and rent.

Suburb detail also shows, for house segments where present, "Typical block" (`land_median` with p25 to p75 and `n_land`); never present it as the size of a specific home. Add `land_median` as an optional filter (Advanced) and a column in Compare. Do not invent bedrooms, floor area or photos: the data has none. Instead of listings, add a link "See homes for sale in this suburb" that opens a portal search page prefilled with suburb and price range (opens in a new tab, no scraping).

### 5.3 Compare (`/compare?ids=a,b,c`)
Side by side up to four suburbs, aligned rows, best value per row highlighted (not coloured good or bad when the measure is not directional, such as price). Radar or grouped bars for percentiles of yield, gain, affordability.

### 5.4 Rent vs buy (`/rent-vs-buy`)
Inputs (all editable, defaults are illustrative placeholders, not market data and must be labelled as such): purchase price, weekly rent, deposit %, mortgage rate, loan term (years), annual price growth (prefill from `gain_pa_median` when opened from a suburb, else 3%), rent growth, ownership costs % of price per year (rates, insurance, maintenance), purchase costs % (stamp duty and fees), return on invested deposit when renting, horizon in years.

Compute per year, monthly compounding for the mortgage:
- Buy: cumulative interest paid + cumulative ownership costs + purchase costs; equity at horizon = price x (1+g)^h minus remaining loan; net cost of buying = cumulative costs minus (equity minus deposit).
- Rent: cumulative rent (grown at rent growth) minus the investment gain on (deposit + purchase costs) at the return rate.
Show net position of each over the horizon, break-even year if any, and a line chart of cumulative net cost. Also show the market price to rent ratio and gross yield for the suburb as context. Add a clear note that the result is only as good as the assumptions and ignores tax.

### 5.5 Methodology and data quality (`/method`)
Plain English: sources, windows (from `meta.json`), segment definitions, how yield and annual gain are computed, filters (n >= 20, outlier cut), why growth by median is unreliable, known limitations (copy from data dictionary sections 6 and 7), and a table of counts. Include a short "What I would do next" list (map, amenities); DCJ validation is done, see data dictionary section 7. This page is what recruiters read, so make it good.

### 5.6 Insights dashboard (`/insights`)
A dashboard that answers the questions a buyer asks after "which suburbs fit my budget". Every chart is built from `suburbs.json` only, shares one filter bar (section 5.7), updates instantly when a filter changes, and has a one line plain English takeaway above it that is computed from the filtered data (for example "Among 412 suburbs under $1.2M, units yield 1.0 point more than houses at the median"). Each chart has a small "How to read this" popover with one sentence and an example, a data table toggle, and a PNG export. Where the filtered set has fewer than 10 rows, show "Too few suburbs to chart" instead of a misleading picture.

Cards (KPI strip at the top, each with n): suburbs in view, median price, median yield, median annual gain, median price to rent.

Charts and the question each answers:
1. Where is my budget going? Price ladder: histogram of `price` with the budget as a vertical line, split by segment. Shows how many suburbs are affordable and how thin the choice is.
2. Where is the best return? Yield vs growth scatter (x `yield_12m`, y `gain_pa_median`), point size by sample size, colour by segment, quadrant guides at the medians (high yield and high growth, income only, growth only, weak). Click a point to open the suburb. Only rank eligible rows are plotted; low sample rows are hidden with a count shown ("38 hidden, not enough sales").
3. Is it cheaper to rent or buy here? Price to rent bars for the 15 lowest and 15 highest suburbs (rank eligible, prestige excluded from the lowest list), with a link to /rent-vs-buy prefilled with that suburb.
4. How do areas compare? LGA comparison: horizontal range bars per LGA showing median of suburb prices with the p25 to p75 spread across suburbs, sortable by price, yield, or gain; an LGA by segment heatmap of median yield with n in each cell.
5. House or unit? Paired comparison per LGA: dot plot with house and unit yield and gain on the same row, so the gap is visible.
6. How much can I trust it? Reliability view: share of suburbs by sample size band (20 to 29, 30 to 99, 100 plus) and by flag (`low_sample`, `unstable_growth`, `mix_shift`, `prestige`, `suspect_yield`), so users see how much of the data is solid.
7. Top lists: top 10 by yield, by gain, by affordability headroom, and by combined score (the Finder score), each a compact bar list with n.

No chart may imply a time series: the data has windows, not monthly history. Do not draw trend lines or forecasts. No map in this phase.

### 5.7 Filters (shared by Finder, Insights and Compare)
One filter bar, state in the URL query string so views can be shared. Two modes, switched with a toggle that is remembered in localStorage (wrapped in try/catch):
- Simple (default, for first time users): budget, house or unit, goal preset (Live in it, Invest), and an LGA search. Everything else uses safe defaults (rank eligible only, exclude prestige and suspect yield).
- Advanced: all of the above plus segment multi-select incl. rural, LGA multi-select, price range (min and max), yield range, annual gain range, price to rent range, minimum n (sample size slider, default 20), toggles for "include low sample", "include prestige", "include unstable growth", "include suburbs that span several LGAs" (`lga_share < 0.9`), and suburb name search.
Each active filter shows as a removable chip, with a "Reset" button and a live count "412 of 3,020 suburbs". Saved presets (named filter sets) stored in localStorage. Sliders use stepped scales for price (log) and show the value range of the current data. When a filter yields zero rows, say which filter is the most restrictive (the one whose removal gives the most rows).

### 5.8 Map and nearby (phase 2, `/map`)
Needs `lat`, `lon` in `suburbs.json` (present) and, for amenity distances, `km_*` fields and `amenities.json` (present once the phase 2 files are loaded; hide the amenity parts when they are missing).
- **Map page**: MapLibre GL with a light, low contrast basemap (use free vector tiles such as OpenFreeMap or a MapTiler free key; show the required attribution). One circle per suburb at `lat`, `lon` (skip `centroid_rural` suburbs or draw them smaller with a dashed outline), colour by the chosen measure (price, yield, annual gain, km to station), size by sample size, only rows passing the shared filters. Click opens a glass popover card with the key numbers, n and flags, a link to the detail page and an "Add to shortlist" button. The map and the Insights charts share the same filtered set; brushing on a chart highlights the same suburbs on the map.
- **Layers**: toggles for stations, hospitals and government schools from `amenities.json` (small icons, load on toggle).
- **Location filters (Advanced and Simple)**: "Within X km of a station" (slider 0.5 to 10 km), "within X km of a hospital", "at least N government schools within 2 km", and a "Near this station" picker (autocomplete from the station list) that shows suburbs within the chosen radius. All use straight line distance and say so in a tooltip.
- **Suburb detail "Nearby" card**: nearest station, hospital and school with name and km, number of government schools within 2 km, and a mini map centred on the suburb with those points. State "straight line distance, not travel time" and "government schools only".
- **Do not** geocode or store user typed addresses, call third party geocoding, or show individual properties.
- Footer attributions: "Contains data from NSW Valuer General (property sales) and NSW Fair Trading (rental bonds), licensed under CC BY 3.0 Australia; NSW Department of Education (schools) and Transport for NSW (stations), CC BY; ABS ASGS boundaries, CC BY 4.0. Hospital locations: NSW Health / AIHW MyHospitals (licence not specified). Screening tool using historical data. Not financial advice." Where `km_station` is null show "No listed station within 50 km", never "none". Label hospitals as "public hospital sites" and schools as "government schools".

## 6. Design

Glassmorphism on a soft gradient background: translucent cards (backdrop blur, 1px light border, subtle shadow), generous spacing, rounded corners, one accent colour plus a neutral scale, semantic colours only for flags. Light and dark modes. framer-motion for page transitions, number count-up on cards, and list reordering (keep durations under 300 ms, respect `prefers-reduced-motion`). English UI, Australian spelling, AUD.

Accessibility: WCAG AA contrast on glass surfaces (verify, add a solid fallback when blur is unsupported), keyboard navigation for table and compare, charts have text alternatives (a data table toggle), focus rings visible.

### 6.1 Visual reference: desktop admin dashboard style
The app must look and feel like a desktop admin dashboard (reference: a glass "Admin Dashboard V2" with a sidebar, top bar, greeting header and card grid). Concretely:
- **App shell, desktop first** (design at 1440 px, then adapt down): a floating glass sidebar on the left (logo block, grouped nav with icons, active item as a filled accent pill, a small status card pinned at the bottom showing the data window from `meta.json`); a floating glass top bar (global suburb search with a keyboard hint, theme toggle, shortlist button with count badge). Content sits in one large rounded glass panel.
- **Page header**: a large title ("Good afternoon" style greeting is optional; for this app use a title such as "Market overview") with a one line subtitle of the active filter summary, and action buttons on the right (a quiet secondary button and a dark primary button).
- **Background**: soft blurred gradient mesh (teal to deep blue in dark mode, pale blue to white in light mode) with 2 or 3 large blurred blobs; no busy patterns.
- **Cards**: `rounded-3xl`, translucent white at 55 to 70% in light mode, `backdrop-blur-xl`, 1px inner light border, soft shadow, 24 px padding. On hover lift 5 px with a spring (`whileHover={{ y: -5 }}`). Small circular icon chip at the top left of each KPI card, large bold number, small label, one muted line of context, a coloured delta pill at the top right when relevant.
- **Grid**: a wide main chart card beside a narrower donut card on the first row, then a 4 column KPI grid, then further chart cards; consistent 20 px gaps.
- **Charts**: soft rounded bars in one light accent with the latest or selected bar in the strong accent, no heavy gridlines, muted small axis labels, segmented time or segment toggles above the chart (pill group with the active option filled dark), donut with the total in the centre and an interactive legend where clicking a slice filters the rest of the page. Tooltips are glass cards.
- **Typography**: Inter or Geist, bold tight headings, `tabular-nums` for all figures, muted secondary text at 60% opacity.
- **Motion**: number count-up on KPI cards, bars growing from the baseline on first render, cards fading and rising with a 40 ms stagger, sidebar active pill sliding between items (`layoutId`).
- **Icons**: lucide-react.
This reference sets the visual language only. The content, rules and data limits in sections 4, 5 and 8 still apply.

### 6.2 Responsive behaviour (phone and desktop are both first class)
Breakpoints: phone below 640 px, tablet 640 to 1023 px, desktop 1024 px and above. Test at 375, 768, 1440 px.
- **Desktop**: the shell in 6.1 (floating sidebar, top bar, multi column card grid, hover effects).
- **Tablet**: sidebar collapses to an icon rail; grids drop to 2 columns.
- **Phone**: sidebar becomes a bottom tab bar (Finder, Insights, Compare, Shortlist, More); top bar shrinks to a search icon and the theme toggle; all grids become 1 column (KPI cards 2 per row); the filter bar becomes a bottom sheet opened from a floating "Filters (n)" button, with Apply and Reset; tables become stacked cards; the compare view becomes a horizontally swipeable set of columns with the first column sticky.
- **Charts on phone**: keep the same data but simplify: no hover (tap shows the tooltip in a bottom card), at most 5 direct labels, legends become tappable chips, scatter brush becomes a tap on a quadrant or a "zoom to area" control, horizontal bar lists instead of wide grouped charts, minimum chart height 220 px, no horizontal page scroll anywhere.
- **Touch**: tap targets at least 44 px, no feature that requires hover, `backdrop-filter` blur reduced on low power phones (use a solid translucent fallback when `prefers-reduced-transparency` or when frame rate drops), respect safe areas (iOS notch and home bar), sliders operable by thumb with a number input fallback.
- **Performance**: lazy load each page and each chart, virtualise long lists (over 100 rows), debounce filter input 150 ms, memoise the filtered set once per filter change and share it across charts. Target Lighthouse mobile performance above 85 and accessibility above 90; JS for the first screen under 250 KB gzipped.
- Add Playwright screenshots at 375, 768 and 1440 px for Finder, Insights and Shortlist, and fail the build on horizontal overflow at 375 px.

## 7. Tech

Vite, React, TypeScript (strict), Tailwind, framer-motion, Recharts (or visx if a custom chart is needed), React Router, Zod to validate the JSON at load (fail visibly, not silently). No state library beyond React state and URL params. Pure functions for scoring, percentiles and the rent vs buy model, in `src/lib/`, with Vitest unit tests. Static build, deploy to GitHub Pages, Netlify or Vercel. Target: first load under 1.5 MB transferred (the JSON is about 2 MB raw and compresses well; lazy load detail components), Lighthouse performance and accessibility above 90 on desktop (mobile targets in 6.2).

Suggested layout:
```
web/
  public/data/{suburbs.json,meta.json}
  src/{lib/,components/,pages/,hooks/,types/}
  tests/
```

## 8. Acceptance criteria

1. With budget 1,500,000, House, Invest: results show only rows with `price <= 1500000`, ranked by weighted percentile score, no row with `low_sample_yield` or `suspect_yield` or `prestige` ranked on yield.
2. For `castle-hill-2154-house_urban` the detail page shows price $2.53M, rent $950 per week, yield 1.96%, matching `suburbs.json` exactly.
3. Every displayed median has an `n` next to it. Rows with `n` below 20 show no median.
4. Rent vs buy: with 0% growth, 0% ownership costs, 0% rent growth and 0% investment return, the buy and rent paths differ only by interest and purchase costs. Unit tests cover this and at least four other cases, including a break-even case.
5. URL state round trips: copying a Finder URL into a new tab restores inputs and results.
6. The `/method` page values (windows, counts) come from `meta.json`; changing `meta.json` changes the page.
7. `/insights` renders all seven chart groups and the KPI strip from `suburbs.json`; changing any filter updates every chart and the one line takeaways without a page reload; the takeaway numbers match a unit test that recomputes them from the filtered rows.
8. Simple and Advanced filter modes both work, share one URL state, and the live count "x of 3,020 suburbs" is correct. A zero result names the most restrictive filter.
9. Charts exclude low sample and flagged rows by default and show how many were hidden; none draws a trend line or forecast.
10. At 375, 768 and 1440 px there is no horizontal page overflow; on phone the filters open as a bottom sheet and navigation is a bottom tab bar; every chart is usable by touch alone.
11. No page or file in the build contains a street address, property id, or individual sale price.

## 9. Before any public deployment

Do not make the site public until these are done and recorded in `/method` and the README:
- Reuse terms for publishing aggregated statistics: confirmed as CC BY 3.0 Australia for the NSW Valuer General bulk sales data and the Fair Trading rental bond data, with the attribution text in the footer of every page and in the README. The hospital location source states no licence.
- Keep `data/raw` and `data/processed` out of git (already in `.gitignore`); only the two JSON files under `web/public/data/` are published.
- Footer disclaimer present on all pages.

## 10. Notes for the data side

Pending on the pipeline: key growth by suburb and postcode, then amenities. When any of these change `suburbs.json` fields, the data dictionary and `src/types/` change together.
