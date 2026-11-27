import sys, pathlib
import pandas as pd

MIN_N, WINDOW_MONTHS = 20, 24
COMPLETENESS, LAG_MAX_WEEKS = 0.90, 52
SEGMENTS = ["house_urban", "rural_house", "unit"]
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "data/processed/sales_all.parquet")
out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "data/processed/suburb_sales.parquet")
codes = pathlib.Path("data/reference/district_codes.csv")

full = pd.read_parquet(src)
first_reg = pd.to_datetime(full["download_ts"].str[:8], format="%Y%m%d", errors="coerce").min()


def window_end(d):
    reg = pd.to_datetime(d["download_ts"].str[:8], format="%Y%m%d", errors="coerce")
    cut = reg.max()
    lag = (reg - d["contract_date"]).dt.days // 7
    ref = d[d["price_ok"] & lag.between(0, LAG_MAX_WEEKS) & (d["contract_date"] <= cut - pd.Timedelta(weeks=LAG_MAX_WEEKS))]
    cum = lag[ref.index].value_counts().sort_index().cumsum()
    cum = cum / cum.iloc[-1]
    print(f"registration lag, share of contracts registered within N weeks (reference contracts up to {LAG_MAX_WEEKS} weeks before the last registration):")
    print("  " + " | ".join(f"{n}w {cum.get(n, 1):.2f}" for n in (4, 6, 8, 10, 12, 14, 16, 20, 26)))
    L = int(cum[cum >= COMPLETENESS].index.min())
    end = cut - pd.Timedelta(weeks=L)
    end = (end - pd.Timedelta(days=(end.weekday() + 1) % 7)).normalize()
    rule = f"lag_{int(COMPLETENESS * 100)}pct"
    print(f"last registration {cut.date()} | lag for {COMPLETENESS:.0%} complete: {L} weeks | window end (Sunday) {end.date()} | rule: {rule}")
    return end, rule


end, rule = window_end(full.dropna(subset=["contract_date"]).copy())
start = (end - pd.DateOffset(months=WINDOW_MONTHS) + pd.Timedelta(days=1)).normalize()
end = end.normalize()
print(f"window: {start.date()} .. {end.date()} ({WINDOW_MONTHS} months) | max contract_date {full['contract_date'].max().date()}"
      f" | first registration in data {first_reg.date()}")
if start < first_reg:
    print(f"WARNING: window_start < first registration ({first_reg.date()}): contracts before it only include late registrations")
full = full[full["contract_date"].between(start, end) & full["segment"].isin(SEGMENTS)]
print("rows in window:", len(full), "| price_ok:", int(full["price_ok"].sum()))

key = ["suburb", "postcode", "segment"]
df = full[full["price_ok"]].copy()
grp = ["suburb", "segment"]
df["n_group"] = df.groupby(grp)["price"].transform("size")
q1, q3 = (df.groupby(grp)["price"].transform(lambda s: s.quantile(p)) for p in (0.25, 0.75))
iqr = q3 - q1
df["outlier"] = (df["n_group"] >= MIN_N) & ((df["price"] < q1 - 3 * iqr) | (df["price"] > q3 + 3 * iqr))

kept = df[~df["outlier"]]
m = (kept.groupby(key)["price"]
         .agg(n="size", median="median", p25=lambda s: s.quantile(0.25), p75=lambda s: s.quantile(0.75))
         .reset_index())
m["low_sample"] = m["n"] < MIN_N
m.loc[m["low_sample"], ["median", "p25", "p75"]] = pd.NA

m = m.merge(full.groupby(key).size().rename("n_total").reset_index(), on=key, how="left")
m = m.merge(df.groupby(key).size().rename("n_price_ok").reset_index(), on=key, how="left")
dist = full.groupby(key)["district"].agg(lambda s: s.mode().iat[0]).rename("district").reset_index()
m = m.merge(dist, on=key, how="left")
ref = pd.read_csv(codes, dtype=str, keep_default_na=False).set_index("district") if codes.exists() else pd.DataFrame(columns=["lga", "lga_source"])
m["lga"] = m["district"].map(ref["lga"]).replace("", pd.NA)
m["lga_source"] = m["district"].map(ref["lga_source"])
m["window_start"], m["window_end"], m["rule_used"] = start, end, rule
m = m.drop(columns="district")[["suburb", "postcode", "segment", "lga", "lga_source", "n_total", "n_price_ok", "n",
                                "median", "p25", "p75", "low_sample", "window_start", "window_end", "rule_used"]]
out.parent.mkdir(parents=True, exist_ok=True)
m.to_parquet(out, index=False)
print(len(m), "rows ->", out, "| outliers removed:", int(df["outlier"].sum()), "| lga blank:", int(m["lga"].isna().sum()))
