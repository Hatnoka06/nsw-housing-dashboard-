# NSW Housing Dashboard

Interactive NSW suburb screening dashboard: price, rent, gross yield, price to rent and growth, built from NSW Valuer General sales and NSW Fair Trading rental bond data.

**Live site: https://nsw-housing-dashboard.vercel.app**

- `docs/DATA_DICTIONARY.md`: pipeline, metric definitions, every field, known limitations
- `docs/BUILD_SPEC.md`: spec for the React front end

![Finder: yield against resale gain for house suburbs under $1.5M](docs/images/finder.jpg)

## How it was built

![Six steps: define, prepare data, build the app, test, speed up and release](docs/images/process.svg)

### Data pipeline

![Data pipeline from six public sources to the dashboard](docs/images/pipeline.svg)

The commands behind each stage are listed under [All stages](#all-stages-from-raw-files-to-the-site).

### Checks

| Check | Result |
|---|---|
| Rent by postcode against DCJ figures, September 2025 quarter | correlation 0.999 (see the data dictionary, section 7) |
| Unit and page tests (`npm test`) | 199 passed |
| Browser tests at 375, 768 and 1440 px (`npm run test:e2e`) | 110 passed, 46 skipped where a test does not apply to a screen size |
| Published data (`npm run check:build`) | no property level field; first screen JavaScript 224 KB of a 250 KB budget |

Lighthouse on mobile, median of three runs on the live site:

| Page | Performance | Accessibility | Largest contentful paint | Total blocking time |
|---|---|---|---|---|
| Method | 100 | 100 | 0.93 s | 10 ms |
| Finder | 88 (single runs 87 to 100) | 100 | 3.9 s | 47 ms |
| Map | 56, below the target of 85 | 100 | 5.5 s | 1.18 s |

The Method page was the focus of the loading work: on a local build it went from 83 (largest paint 4.7 s) to 100 (0.76 s). On the Map page the map library still blocks while it starts.

To measure again, from `web/`: `npm run lighthouse -- --mobile --runs=3 --url=https://nsw-housing-dashboard.vercel.app /method /map /`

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

## Pipeline

Collect: `scrape_bonds.py` (bond xlsx). Sales zips are downloaded manually from the Valuer General site.
Run in order, from the repo root:

```
py extract_sales.py
py parse_sales.py data\raw\sales data\processed
py merge_sales.py data\processed
py metrics_sales.py
py join_yield.py
py growth_suburb.py
py growth_repeat.py
py suburb_area.py
py build_lga_map.py
py export_json.py
```

Bonds (only when new bond files arrive): `py build_bonds.py` then `py metrics_rent.py`.
Output for the web app: `web/public/data/suburbs.json` and `meta.json` (aggregates only).

Raw and per-sale data are not tracked (see `.gitignore`).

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

### Getting the raw data

Raw data is not in this repository. Download it from the pages above into `data/raw/`, using these names:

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

`data/reference/district_codes.csv`, a lookup of Valuer General district codes to council names, is included.

## All stages, from raw files to the site

Python packages: `pandas numpy pyarrow openpyxl geopandas pyogrio requests beautifulsoup4 playwright`.

Run from the repository root, in this order:

| # | Command | What it does | Writes |
|---|---|---|---|
| 1 | `py scrape_bonds.py` | Downloads the bond workbooks | `data/raw/bonds/` |
| 2 | `py build_bonds.py` | Combines and checks bond lodgements | `bonds.parquet` |
| 3 | `py metrics_rent.py` | Rent summary by postcode, dwelling type and bedrooms | `rent_postcode.parquet` |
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

Intermediate files are written to `data/processed/`, which is not tracked. Steps 1 to 3 are only needed when new bond files arrive, but `bonds.parquet` must exist before step 8.

Then build the site, from `web/` (Node.js and Google Chrome are needed, because the build ends with a browser check for horizontal overflow):

```
npm ci
npm test
npm run build
npm run check:build
```

`web/README.md` covers the app, its browser tests and deployment.
