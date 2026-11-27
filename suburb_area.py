"""Typical land size per suburb x postcode for houses (24 month window). Units are skipped: strata area coverage is about 40%."""
import pandas as pd

MIN_N = 20
ss = pd.read_parquet("data/processed/suburb_sales.parquet")
start, end = pd.to_datetime(ss["window_start"].iloc[0]), pd.to_datetime(ss["window_end"].iloc[0])
a = pd.read_parquet("data/processed/sales_all.parquet")
a = a[a["price_ok"] & a["area_ok"] & a["segment"].isin(["house_urban", "rural_house"]) & ~a["multi_property"].fillna(False)]
d = pd.to_datetime(a["contract_date"], errors="coerce")
a = a[(d >= start) & (d <= end) & a["area_sqm"].between(50, 2_000_000)]
g = a.groupby(["suburb", "postcode", "segment"])["area_sqm"]
out = g.agg(land_median="median", land_p25=lambda s: s.quantile(.25), land_p75=lambda s: s.quantile(.75), n_land="size").reset_index()
out = out[out["n_land"] >= MIN_N].round({"land_median": 0, "land_p25": 0, "land_p75": 0})
out.to_parquet("data/processed/suburb_area.parquet")
print(len(out), "suburb x segment rows | median of medians (house_urban):", out[out.segment == "house_urban"].land_median.median())
