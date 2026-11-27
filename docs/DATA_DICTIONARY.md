# Data dictionary

Generated 2026-11-26 from the pipeline in this repo. Only aggregated outputs are described here. Per-sale data (`data/processed/sales_*.parquet`, `sales_all.parquet`) stays local and is git-ignored.

## 1. Pipeline

| Step | Script | Input | Output |
|---|---|---|---|
| 1 | `extract_sales.py` | Valuer General weekly zips, 2020 to 2026 | `.DAT` files in `data/raw/sales/<year>/` |
| 2 | `parse_sales.py` | `.DAT` | `sales_<year>.parquet` (B records, cleaned, flagged) |
| 3 | `merge_sales.py` | `sales_<year>.parquet` | `sales_all.parquet` (global dedupe, latest `download_ts` kept) |
| 4 | `build_bonds.py` | Fair Trading lodgement xlsx | `bonds.parquet` |
| 5 | `metrics_sales.py` | `sales_all` | `suburb_sales.parquet` (24 month window) |
| 6 | `metrics_rent.py` | `bonds` | `rent_postcode.parquet` (12 month window) |
| 7 | `join_yield.py` | sales + bonds | `sales_postcode`, `yield_postcode`, `suburb_postcode`, `suburb_yield` |
| 8 | `growth_suburb.py` | `sales_all` | `growth_suburb.parquet` (median to median) |
| 9 | `growth_repeat.py` | `sales_all` | `growth_repeat.parquet` (repeat sales) |
| 10 | `export_json.py` | the above | `web/public/data/suburbs.json`, `meta.json` |

Run order after new data: steps 1, 2, 3, 5, 7, 8, 9, 10 (bonds only when new bond files arrive).

## 2. Segments

| segment | meaning | used for |
|---|---|---|
| `house_urban` | Residential house on urban or suburban land (not RU/R5-type acreage, not a development site) | price, yield (rent type H), growth |
| `unit` | Strata unit or apartment | price, yield (rent type F), growth |
| `rural_house` | Rural or acreage house (RU zones, large lots in R5/E3/E4/RU5/blank zoning) | price only |
| `house_other`, `vacant`, `other`, `unit_check` | Development sites, vacant land, non-residential, ambiguous unit/house | excluded from the web data |

Rent type T (townhouse), O and U are not used for yield because a townhouse can be sold either as strata (`unit`) or Torrens (`house_urban`).

## 3. Windows (current build)

| window | value |
|---|---|
| Sales, 24 months | 2024-08-10 to 2026-08-09 |
| Sales, 12 months (yield price) | 2025-08-10 to 2026-08-09 |
| Rent, 12 months | 2025-09 to 2026-08 |
| End of sales window | the latest date at which at least 90% of contracts have been registered (`rule_used = lag_90pct`). Contracts register 6 to 15 weeks after signing; measured share registered within 4/8/12/16/20/26 weeks: 15%/69%/84%/92%/94%/96%. The window ends 15 weeks before the last download. |

Weekly files are by registration date, not contract date. Contracts appear 6 to 8 weeks after signing, so the newest weeks are always incomplete.

## 4. Web data contract

`web/public/data/suburbs.json`: array, one record per suburb and segment (3,020 records; 1,954 `house_urban`, 996 `unit`, 70 `rural_house`). Rows without a reliable price are omitted. `meta.json` holds windows, thresholds and counts.

| field | type | meaning |
|---|---|---|
| `id` | string | `<suburb>-<postcode>-<segment>` slug, unique |
| `suburb`, `postcode`, `lga` | string | Suburb (upper case), primary postcode (the postcode with most sales in the 12 month window), LGA (ABS 2025 name, mixed case, never null) |
| `lga_source` | string | `abs_sal2021_lga2025` (suburb boundary 2021 intersected with LGA boundary 2025, LGA with the largest area share; 2,935 records), `abs_poa2021_lga2025` (postcode boundary used when the suburb is missing from ABS SAL or sits in Unincorporated NSW; 4 records), `district_code` (Valuer General district, only 3 small localities missing from ABS SAL 2021) |
| `land_median`, `land_p25`, `land_p75`, `n_land` | number or null | Typical land size in square metres of houses sold in the 24 month window (house segments only, `n_land >= 20`, otherwise null; always null for `unit`). Show as "Typical block 811 m2 (middle half 696 to 938 m2)" with n. Not the size of any particular home |
| `lat`, `lon`, `centroid_rural` | number, number, boolean | Representative point inside the ABS suburb boundary (WGS84 approx.). `centroid_rural` is true when the suburb is over 50 km2 and the point is only a rough guide |
| `km_station`, `station_name`, `km_hospital`, `hospital_name`, `km_school`, `school_name`, `n_school_2km` | number or string | Straight line distance in km from the suburb point to the nearest train or metro station, hospital and government school, and the number of government schools within 2 km. Straight line distance from the suburb point (the nearest entrance for stations), not travel time. Stations: NSW train and metro station entrances (Transport for NSW, 2020 file, 351 stations covering Sydney, Central Coast, Hunter, Illawarra and intercity lines); `km_station` and `station_name` are null when the nearest listed station is over 50 km away (regional suburbs, unknown rather than none). Hospitals: NSW public hospital sites only (MyHospital_Sites, 224 sites incl. small facilities), so private hospitals are not counted. Schools: NSW government schools only (2,210), private and Catholic schools are not in the source |
| `lga_share` | number | Share of the suburb area inside the chosen LGA (0 to 1). Below 0.9 means the suburb straddles LGAs (about 195 records); show a "spans LGAs" note and do not rely on the LGA for those. Broken Hill is 0.013 because the ABS locality covers 13,000 km2 of Unincorporated NSW and the city LGA is its postcode LGA |
| `segment` | string | see section 2 |
| `price` | number | AUD. Median sale price. `price_basis` says which window |
| `price_basis` | `12m` or `24m` | 12 month median when it has at least 20 sales, otherwise 24 month |
| `price_median_24m`, `price_median_12m` | number | medians per window (12m only where yield was computed) |
| `price_p25_24m`, `price_p75_24m` | number | interquartile range, 24 month |
| `n_price_24m`, `n_price_12m` | int | number of sales behind each median, after outlier cut (3 x IQR within suburb and segment) |
| `low_sample_price` | bool | fewer than 20 sales |
| `rent_median` | number | AUD per week, median of bond lodgements in the primary postcode, rent type H for `house_urban` and F for `unit`, all bedroom counts |
| `n_rent` | int | bond lodgements behind it |
| `yield_12m` | number | Gross yield = 52 x `rent_median` / `price_median_12m`, as a fraction (0.0444 = 4.44%) |
| `price_to_rent` | number | `price_median_12m` / (52 x `rent_median`) |
| `low_sample_yield` | bool | fewer than 20 sales or 20 bonds |
| `suspect_yield` | bool | yield outside 1.5% to 12% |
| `prestige` | bool | median price above 3,000,000. Yield is indicative only |
| `rank_eligible_yield` | bool | not low sample, not suspect, not prestige. Only these rows may be ranked on yield |
| `growth_1y`, `growth_3y_cagr` | number | Change in the 12 month median price (end of window vs 12 months earlier, vs 36 months earlier). Fractions. Noisy |
| `n_growth` | int | sales in the latest 12 month window |
| `unstable_growth` | bool | any window below 30 sales, or growth_1y beyond +-40%, or 3 year CAGR beyond +-25% |
| `mix_shift` | bool | house only: median lot area changed by more than 30% between the end window and 3 years earlier |
| `rank_eligible_growth` | bool | not unstable and no mix shift |
| `gain_pa_median`, `gain_pa_p25`, `gain_pa_p75` | number | Realised annual price gain of homes that were resold in the 24 month window after being held at least 1 year (same property id, same segment). Fractions. Preferred growth measure |
| `n_pairs` | int | number of resale pairs. Gain is shown only when at least 20 |
| `hold_years_median` | number | median holding period of those pairs |
| `share`, `share_low` | number, bool | share of the suburb's sales that sit in the primary postcode; `share_low` when below 70% |

Missing values are `null`.

## 5. Metric definitions

- Gross yield uses the median weekly rent of all bond lodgements and the median price of all sales, so it mixes dwelling sizes on both sides. Bedroom counts are not in the sales data. Controls with 3+ bedroom houses and 1 to 2 bedroom units were tested and did not change the picture in expensive postcodes, where rented stock is smaller and older than sold stock.
- Gross yield is before rates, insurance, strata and vacancy. It is not a net return.
- `gain_pa_median` = median of (price_2 / price_1)^(365.25 / days) - 1 over resale pairs. It measures what owners who sold recently realised, not a market index, and depends on holding period. It is much more stable than the median to median change, which swings by tens of percent in small suburbs when the mix of sales changes (new apartments, new estates).

## 6. Known limitations

1. Recent contracts are still being registered, so the newest weeks are incomplete by design; the window end is set by the 90% lag rule above.
2. Suburbs are keyed by name. Name clashes across towns exist; the LGA map resolves them by postcode, and `share_low` flags the rest. Treat `id` as the stable key.
3. Yield is computed per postcode and attached to the suburb through its primary postcode.
4. District codes 081 and 101 are assigned to The Hills Shire and Shoalhaven from suburb names, not from an official source. District 902 (Far West, 97 sales) is unmapped.
5. Bond data is weekly rent at lodgement of new bonds, not the stock of rents. New lettings run above in-place rents.
6. Valuer General sales and Fair Trading bond data are used under CC BY 3.0 Australia, and only aggregated statistics are published. The hospital location source states no licence (see BUILD_SPEC section 9).

## 7. Validation against DCJ (Sep 2025 quarter)

- Rent, postcode level, 277 house and 197 unit postcodes with n >= 30: correlation 0.999, median absolute difference 0.0%, 90th percentile 1.7% (house) and 2.2% (unit). Bond cleaning reproduces DCJ.
- Sales by contract date Jul to Sep 2025: median price correlation 0.9995 (non strata) and 0.985 (strata), median absolute difference 0.6% and 0.8%. Settlement date does not match (3%), contract date does.
- Gross yield from DCJ medians vs ours: house 226 postcodes, correlation 0.97, median gap 0.04 pp; unit 141 postcodes, correlation 0.91, median gap 0.09 pp. Largest unit gaps (2008, 2144, 2027) come from small sale samples (n 35 to 47) or mix, so keep the n and low-sample flags visible.

## 8. LGA mapping (build_lga_map.py)

Inputs in `data/raw`: ABS ASGS Edition 3 `SAL_2021_AUST_GDA94_SHP.zip`, `LGA_2025_AUST_GDA94.zip`, `POA_2021_AUST_GDA94_SHP.zip`. Needs `pip install geopandas pyogrio`. Overlay in EPSG:3308, largest area share wins, Unincorporated NSW skipped when another LGA exists. The 128 LGAs in the DCJ Sep 2025 sales table match ABS names except wording (Western Plains Regional = Dubbo, Gundagai = Cootamundra-Gundagai). Records with postcode 0000 or a blank suburb are dropped from the JSON.

## 9. Amenities (build_amenities.py, phase 2)
Inputs in `data/raw` (names auto-detected): `master_dataset.csv` (NSW public schools master dataset, CC BY), a MyHospital_Sites export (json or zip; licence not specified in the catalogue), `stationentrances*.csv` (Train Station Entrance Locations, Transport for NSW, CC BY). Output `data/processed/amenities_suburb.parquet` and `web/public/data/amenities.json` (points for the map: stations, hospitals, schools with name, lat, lon). Distances are haversine from the suburb point; suburbs over 50 km2 are flagged `centroid_rural`.
