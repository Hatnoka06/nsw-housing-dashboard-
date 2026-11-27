import sys, pathlib
import pandas as pd

MIN_N, MONTHS, RATIO, LOOKBACK = 20, 12, 0.7, 3
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "data/processed/bonds.parquet")
out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "data/processed/rent_postcode.parquet")

df = pd.read_parquet(src)
df = df[df["rent_ok"] & df["beds_ok"] & df["lodgement_date"].notna()].copy()
cnt = df.groupby("year_month").size()
cnt.index = pd.PeriodIndex(cnt.index, freq="M")
last = cnt.index.max()
prev = cnt[(cnt.index < last)].tail(LOOKBACK)
end = last - 1 if cnt[last] < RATIO * prev.median() else last
start = end - (MONTHS - 1)
print(f"last month {last}: {cnt[last]} rows vs median prior {LOOKBACK} = {prev.median():.0f} -> window {start}..{end}"
      f" ({'last month dropped' if end != last else 'last month kept'})")

df = df[df["lodgement_date"].dt.to_period("M").between(start, end)]
df["bed_group"] = pd.cut(df["bedrooms"], [-1, 1, 2, 3, 99], labels=["0-1", "2", "3", "4+"]).astype("string")
g = (df.groupby(["postcode", "dwelling_type", "bed_group"])["weekly_rent"]
       .agg(n="size", median="median", p25=lambda s: s.quantile(0.25), p75=lambda s: s.quantile(0.75)).reset_index())
g["low_sample"] = g["n"] < MIN_N
g["window_start"], g["window_end"] = start.to_timestamp(), end.to_timestamp(how="end").normalize()
out.parent.mkdir(parents=True, exist_ok=True)
g.to_parquet(out, index=False)

print(len(df), "rows in window |", len(g), "groups ->", out)
ok = g[~g["low_sample"]]
print("postcodes with >=1 group n>=20, by dwelling_type:", ok.groupby("dwelling_type")["postcode"].nunique().to_dict())
tot = g.groupby(["dwelling_type", "postcode"])["n"].sum().reset_index()
for t in ("H", "F"):
    print(f"top 10 postcodes by n ({t}):", tot[tot["dwelling_type"] == t].nlargest(10, "n")[["postcode", "n"]].to_dict("records"))
