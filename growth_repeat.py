import pathlib
import pandas as pd

MIN_N, MIN_HOLD_DAYS, WINDOW_MONTHS = 20, 365, 24
RATIO_LO, RATIO_HI = 0.3, 3.0
SEGMENTS, P = ["house_urban", "unit"], pathlib.Path("data/processed")
end = pd.read_parquet(P / "suburb_sales.parquet", columns=["window_end"])["window_end"].iloc[0]
start = (end - pd.DateOffset(months=WINDOW_MONTHS) + pd.Timedelta(days=1)).normalize()

cols = ["property_id", "suburb", "segment", "price", "price_ok", "contract_date", "partial_interest", "multi_property"]
s = pd.read_parquet(P / "sales_all.parquet", columns=cols)
s = s[s["price_ok"] & s["segment"].isin(SEGMENTS) & ~s["partial_interest"] & ~s["multi_property"] & s["contract_date"].notna()]
s = s.sort_values(["property_id", "contract_date"])
g = s.groupby("property_id")
s["prev_price"], s["prev_date"], s["prev_seg"] = g["price"].shift(), g["contract_date"].shift(), g["segment"].shift()

p = s.dropna(subset=["prev_price"])
p = p[(p["prev_seg"] == p["segment"]) & p["contract_date"].between(start, end)].copy()
p["days"] = (p["contract_date"] - p["prev_date"]).dt.days
p = p[p["days"] >= MIN_HOLD_DAYS]
p["ratio"] = p["price"] / p["prev_price"]
p = p[p["ratio"].between(RATIO_LO, RATIO_HI)]
p["gain_pa"] = p["ratio"] ** (365.25 / p["days"]) - 1
p["hold_years"] = p["days"] / 365.25
print(f"window {start.date()}..{end.date()} | resale pairs used: {len(p)}")

out = (p.groupby(["suburb", "segment"])
         .agg(n_pairs=("gain_pa", "size"), gain_pa_median=("gain_pa", "median"),
              gain_pa_p25=("gain_pa", lambda v: v.quantile(0.25)), gain_pa_p75=("gain_pa", lambda v: v.quantile(0.75)),
              hold_years_median=("hold_years", "median"))
         .reset_index())
out["low_sample"] = out["n_pairs"] < MIN_N
out.loc[out["low_sample"], ["gain_pa_median", "gain_pa_p25", "gain_pa_p75"]] = pd.NA
out["window_start"], out["window_end"] = start, end
out.to_parquet(P / "growth_repeat.parquet", index=False)
ok = out[~out["low_sample"]]
print(len(out), "suburb x segment ->", "growth_repeat.parquet | n_pairs>=20:", ok.groupby("segment").size().to_dict())
for seg in SEGMENTS:
    d = ok[ok["segment"] == seg]
    print(seg, "gain_pa median pctl 5/25/50/75/95:", (d["gain_pa_median"].astype(float).quantile([.05, .25, .5, .75, .95]) * 100).round(1).tolist())
