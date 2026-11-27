import pathlib
import pandas as pd

MIN_N, IQR_K = 20, 3
PRICE_WINDOW_MONTHS_YIELD, RENT_WINDOW_MONTHS = 12, 12
YIELD_LO, YIELD_HI, SHARE_MIN, PRESTIGE_PRICE = 0.015, 0.12, 0.7, 3_000_000
P = pathlib.Path("data/processed")
PAIRS = {"house_urban": "H", "unit": "F"}

win = pd.read_parquet(P / "suburb_sales.parquet", columns=["window_start", "window_end"]).iloc[0]
start, end = win["window_start"], win["window_end"]
start12 = (end - pd.DateOffset(months=PRICE_WINDOW_MONTHS_YIELD) + pd.Timedelta(days=1)).normalize()
r_end = end.to_period("M")
r_start = r_end - (RENT_WINDOW_MONTHS - 1)
print(f"price 24m: {start.date()}..{end.date()} | price 12m: {start12.date()}..{end.date()} | rent: {r_start}..{r_end}")


def stats(g, by, v="x"):
    return g.groupby(by)[v].agg(n="size", median="median", p25=lambda s: s.quantile(0.25),
                                p75=lambda s: s.quantile(0.75)).reset_index()


s = pd.read_parquet(P / "sales_all.parquet", columns=["suburb", "postcode", "segment", "price", "price_ok", "contract_date"])
s = s[s["price_ok"] & s["segment"].isin(PAIRS) & s["contract_date"].between(start, end)].rename(columns={"price": "x"})
k = ["postcode", "segment"]
n = s.groupby(k)["x"].transform("size")
q1, q3 = (s.groupby(k)["x"].transform(lambda v: v.quantile(p)) for p in (0.25, 0.75))
s = s[~((n >= MIN_N) & ((s["x"] < q1 - IQR_K * (q3 - q1)) | (s["x"] > q3 + IQR_K * (q3 - q1))))]
p24 = stats(s, k)
p12 = stats(s[s["contract_date"] >= start12], k)
sp = p24.merge(p12, on=k, how="left", suffixes=("_24m", "_12m"))
sp["n_12m"] = sp["n_12m"].fillna(0).astype(int)
sp["window_start"], sp["window_end"] = start, end
sp.to_parquet(P / "sales_postcode.parquet", index=False)

b = pd.read_parquet(P / "bonds.parquet")
b = b[b["rent_ok"] & b["beds_ok"] & b["dwelling_type"].isin(PAIRS.values()) & b["lodgement_date"].notna()]
b = b[b["lodgement_date"].dt.to_period("M").between(r_start, r_end)].rename(columns={"weekly_rent": "x"})
kr = ["postcode", "dwelling_type"]
rp = stats(b, kr).rename(columns={"n": "n_rent", "median": "rent_median", "p25": "rent_p25", "p75": "rent_p75"})
h3 = stats(b[(b["dwelling_type"] == "H") & (b["bedrooms"] >= 3)], kr).rename(columns={"n": "n_h3", "median": "rent_median_h3"})
f12 = stats(b[(b["dwelling_type"] == "F") & b["bedrooms"].isin([1, 2])], kr).rename(columns={"n": "n_f12", "median": "rent_median_f12"})

y = sp.copy()
y["dwelling_type"] = y["segment"].map(PAIRS)
for t, c in ((rp, ["n_rent", "rent_median", "rent_p25", "rent_p75"]), (h3, ["n_h3", "rent_median_h3"]), (f12, ["n_f12", "rent_median_f12"])):
    y = y.merge(t[kr + c], on=kr, how="left")
for c in ("n_rent", "n_h3", "n_f12"):
    y[c] = y[c].fillna(0).astype(int)
y = y.rename(columns={"n_12m": "n_price_12m", "median_12m": "price_median_12m", "p25_12m": "price_p25_12m", "p75_12m": "price_p75_12m",
                      "n_24m": "n_price_24m", "median_24m": "price_median_24m", "p25_24m": "price_p25_24m", "p75_24m": "price_p75_24m"})
y["yield_12m"] = 52 * y["rent_median"] / y["price_median_12m"]
y["price_to_rent"] = y["price_median_12m"] / (52 * y["rent_median"])
y["yield_24m"] = 52 * y["rent_median"] / y["price_median_24m"]
y["yield_h3_12m"] = 52 * y["rent_median_h3"] / y["price_median_12m"]
y["yield_f12_12m"] = 52 * y["rent_median_f12"] / y["price_median_12m"]
y["low_sample"] = (y["n_price_12m"] < MIN_N) | (y["n_rent"] < MIN_N)
y["suspect_yield"] = y["yield_12m"].notna() & ~y["yield_12m"].between(YIELD_LO, YIELD_HI)
y["prestige_flag"] = y["price_median_12m"] > PRESTIGE_PRICE
y["rank_eligible"] = ~y["low_sample"] & ~y["suspect_yield"] & ~y["prestige_flag"]
y["rent_start"], y["rent_end"] = r_start.to_timestamp(), r_end.to_timestamp()
y.to_parquet(P / "yield_postcode.parquet", index=False)

ok = y[~y["low_sample"]]
for seg, t in PAIRS.items():
    g, a = ok[ok["segment"] == seg], y[y["segment"] == seg]
    print(f"{seg} x {t}: n>=20 both {len(g)} | sale w/o rent {int(a['rent_median'].isna().sum())}/{len(a)} | suspect {int(a['suspect_yield'].sum())}"
          f" | yield pctl 5/25/50/75/95: {(g['yield_12m'].quantile([.05, .25, .5, .75, .95]) * 100).round(2).tolist()}")


def cmp(seg, pcs, ctrl, nctrl):
    d = y[(y["segment"] == seg) & y["postcode"].isin(pcs)].set_index("postcode").loc[pcs]
    print(f"\n{seg}: main vs control ({ctrl})")
    print(pd.DataFrame({"price12": d["price_median_12m"], "n_p": d["n_price_12m"], "rent": d["rent_median"], "n_r": d["n_rent"],
                        "yield%": (d["yield_12m"] * 100).round(2), "rent_ctrl": d["rent_median_h3" if seg == "house_urban" else "rent_median_f12"],
                        "n_c": d[nctrl], "ctrl_yield%": (d[ctrl] * 100).round(2)}).to_string())


cmp("house_urban", ["2023", "2027", "2028", "2061", "2135"], "yield_h3_12m", "n_h3")
cmp("unit", ["2020", "2150", "2160", "2008"], "yield_f12_12m", "n_f12")

c = s[s["contract_date"] >= start12].groupby(["suburb", "segment", "postcode"]).size().rename("c").reset_index()
tot = c.groupby(["suburb", "segment"])["c"].transform("sum")
c["share"] = c["c"] / tot
sub = c.sort_values("c", ascending=False).drop_duplicates(["suburb", "segment"]).rename(columns={"postcode": "primary_postcode", "c": "n_primary"})
sub["n_total"] = sub["n_primary"] / sub["share"]
sub["n_total"] = sub["n_total"].round().astype(int)
sub["share_low"] = sub["share"] < SHARE_MIN
sub[["suburb", "segment", "primary_postcode", "share", "share_low", "n_primary", "n_total"]].to_parquet(P / "suburb_postcode.parquet", index=False)
print(f"\nsuburb x segment (12m): {len(sub)} | share_low (<{SHARE_MIN}): {int(sub['share_low'].sum())}"
      + "".join(f" | {sg}: {int(g['share_low'].sum())}/{len(g)}" for sg, g in sub.groupby("segment")))
sy = sub.merge(y.drop(columns=["dwelling_type"]), left_on=["primary_postcode", "segment"], right_on=["postcode", "segment"], how="left")
sy = sy.drop(columns="postcode")
sy.to_parquet(P / "suburb_yield.parquet", index=False)
print(len(sy), "rows -> suburb_yield.parquet | yield missing:", int(sy["yield_12m"].isna().sum()), "| low_sample:", int(sy["low_sample"].fillna(True).sum()))
