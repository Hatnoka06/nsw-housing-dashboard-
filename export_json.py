import json, pathlib, re, datetime as dt
import numpy as np
import pandas as pd

P, OUT = pathlib.Path("data/processed"), pathlib.Path("web/public/data")
OUT.mkdir(parents=True, exist_ok=True)
MIN_N = 20

ss = pd.read_parquet(P / "suburb_sales.parquet")
sp = pd.read_parquet(P / "suburb_postcode.parquet")[["suburb", "segment", "primary_postcode", "share", "share_low"]]
sy = pd.read_parquet(P / "suburb_yield.parquet")
gr = pd.read_parquet(P / "growth_suburb.parquet")
rp = pd.read_parquet(P / "growth_repeat.parquet")
yp = pd.read_parquet(P / "yield_postcode.parquet")

ss = ss.merge(sp, on=["suburb", "segment"], how="left")
fallback = ss.sort_values("n_total", ascending=False).drop_duplicates(["suburb", "segment"])
ss["primary_postcode"] = ss["primary_postcode"].fillna(ss["suburb"].map(dict(zip(fallback["suburb"], fallback["postcode"]))))
base = ss[ss["postcode"] == ss["primary_postcode"]].copy()
base = base.sort_values("n_total", ascending=False).drop_duplicates(["suburb", "segment"])

k = ["suburb", "segment"]
ycols = ["price_median_12m", "n_price_12m", "rent_median", "n_rent", "yield_12m", "price_to_rent", "low_sample", "suspect_yield",
         "prestige_flag", "rank_eligible"]
d = base.merge(sy[k + ycols].rename(columns={"low_sample": "low_sample_yield", "rank_eligible": "rank_eligible_yield",
                                              "prestige_flag": "prestige"}), on=k, how="left")
d = d.merge(gr[k + ["n_0", "growth_1y", "growth_3y_cagr", "unstable_growth", "mix_shift", "rank_eligible_growth"]], on=k, how="left")
d = d.merge(rp[k + ["n_pairs", "gain_pa_median", "gain_pa_p25", "gain_pa_p75", "hold_years_median"]], on=k, how="left")

ar = pd.read_parquet(P / "suburb_area.parquet")
d = d.merge(ar, on=["suburb", "postcode", "segment"], how="left")
am = P / "amenities_suburb.parquet"
AM = ["lat", "lon", "centroid_rural", "km_station", "station_name", "km_hospital", "hospital_name", "km_school", "school_name", "n_school_2km"]
if am.exists():
    a = pd.read_parquet(am).drop_duplicates(["suburb", "postcode"])
    d = d.merge(a[["suburb", "postcode"] + [c for c in AM if c in a.columns]], on=["suburb", "postcode"], how="left")
AM = [c for c in AM if c in d.columns]
if "km_station" in d:  # station list covers metro Sydney, Central Coast, Hunter, Illawarra and intercity lines only
    far = d["km_station"] > 50
    d.loc[far, ["km_station", "station_name"]] = np.nan
ok12 = d["price_median_12m"].notna() & (d["n_price_12m"] >= MIN_N)
d["price_median_24m"] = d["median"]
d["price_basis"] = np.where(ok12, "12m", "24m")
d["price"] = np.where(ok12, d["price_median_12m"], d["median"])
d["has_yield"] = d["yield_12m"].notna()
d["id"] = d.apply(lambda r: re.sub(r"[^a-z0-9]+", "-", f"{r['suburb']}-{r['postcode']}".lower()).strip("-") + ("-" + r["segment"]), axis=1)

lm = pd.read_parquet(P / "lga_map.parquet")[["suburb", "postcode", "lga", "lga_source", "lga_share"]].dropna(subset=["lga"])
lm = lm.rename(columns={"lga": "lga_abs", "lga_source": "src_abs"}).drop_duplicates(["suburb", "postcode"])
d = d.merge(lm, on=["suburb", "postcode"], how="left")
d = d[d["suburb"].astype(str).str.strip().ne("") & d["postcode"].astype(str).ne("0000")].copy()
d["lga"] = d["lga_abs"].fillna(d["lga"])
# leftover Valuer General district names: align to ABS spelling (case, "Regional", "Shire")
abs_names = {re.sub(r"\s+(regional|shire|city)$", "", n.casefold()): n for n in lm["lga_abs"].unique()}
fix = d["src_abs"].isna() & d["lga"].notna()
d.loc[fix, "lga"] = d.loc[fix, "lga"].map(lambda n: abs_names.get(re.sub(r"^(city of|the)\s+|\s+(regional|shire|city)$", "", str(n).casefold()), n))
d["lga_source"] = d["src_abs"].fillna(d["lga_source"])
out = d.rename(columns={"n": "n_price_24m", "low_sample": "low_sample_price", "p25": "price_p25_24m", "p75": "price_p75_24m",
                        "n_0": "n_growth"})
cols = ["id", "suburb", "postcode", "lga", "lga_source", "lga_share", "segment", "price", "price_basis", "price_median_24m", "price_median_12m",
        "price_p25_24m", "price_p75_24m", "n_price_24m", "n_price_12m", "low_sample_price", "rent_median", "n_rent", "yield_12m",
        "price_to_rent", "low_sample_yield", "suspect_yield", "prestige", "rank_eligible_yield", "growth_1y", "growth_3y_cagr",
        "n_growth", "unstable_growth", "mix_shift", "rank_eligible_growth", "gain_pa_median", "gain_pa_p25", "gain_pa_p75",
        "n_pairs", "hold_years_median", "share", "share_low",
        "land_median", "land_p25", "land_p75", "n_land"] + AM
out = out[cols]
out = out[out["price"].notna()].copy()
bools = [c for c in cols if out[c].dtype == bool or c in ("low_sample_yield", "suspect_yield", "prestige", "rank_eligible_yield",
                                                          "unstable_growth", "mix_shift", "rank_eligible_growth", "share_low")]
for c in bools:
    out[c] = out[c].map({True: True, False: False})
ints = ["n_land", "n_price_24m", "n_price_12m", "n_rent", "n_growth", "n_pairs"]
rnd = {"price": 0, "price_median_24m": 0, "price_median_12m": 0, "price_p25_24m": 0, "price_p75_24m": 0, "rent_median": 0,
       "yield_12m": 4, "price_to_rent": 1, "growth_1y": 4, "growth_3y_cagr": 4, "gain_pa_median": 4, "gain_pa_p25": 4,
       "gain_pa_p75": 4, "hold_years_median": 2, "share": 3, "lga_share": 3, "land_median": 0, "land_p25": 0, "land_p75": 0, "lat": 5, "lon": 5, "km_station": 1, "km_hospital": 1, "km_school": 1}
for c, r in rnd.items():
    if c not in out: continue
    out[c] = out[c].astype(float).round(r)
for c in [x for x in ints + ["n_school_2km"] if x in out]:
    out[c] = out[c].astype("Int64")

records = json.loads(out.to_json(orient="records"))
for r in records:
    for kk, v in list(r.items()):
        if v is None:
            continue
    r["low_sample_price"] = bool(r["low_sample_price"])
(OUT / "suburbs.json").write_text(json.dumps(records, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

w0, w1 = ss["window_start"].min(), ss["window_end"].max()
meta = {
    "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "sales_window": {"start": str(w0.date()), "end": str(w1.date()), "months": 24, "rule_used": str(ss["rule_used"].iloc[0])},
    "rent_window": {"start": str(yp["rent_start"].iloc[0].date()), "end": str(yp["rent_end"].iloc[0].date()), "months": 12},
    "thresholds": {"min_n": MIN_N, "yield_suspect_range": [0.015, 0.12], "prestige_price": 3000000,
                   "growth_unstable": {"min_n": 30, "max_abs_1y": 0.4, "max_abs_3y_cagr": 0.25, "mix_shift_area": 0.3}},
    "counts": {"rows": len(records), "by_segment": out["segment"].value_counts().to_dict(),
               "with_yield": int(out["yield_12m"].notna().sum()), "lgas": int(out["lga"].nunique())},
    "segments": {"house_urban": "House (urban/suburban)", "unit": "Unit / apartment (strata)", "rural_house": "Rural / acreage house"},
    "sources": ["NSW Valuer General bulk property sales", "NSW Fair Trading rental bond lodgements"],
}
(OUT / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
size = (OUT / "suburbs.json").stat().st_size
print(f"{len(records)} records, suburbs.json {size/1e6:.2f} MB, meta.json written | rows by segment {meta['counts']['by_segment']}")
