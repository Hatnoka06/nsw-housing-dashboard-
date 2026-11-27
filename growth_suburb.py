import pathlib
import pandas as pd

MIN_N, IQR_K, WIN = 20, 3, 12
SEGMENTS, P = ["house_urban", "unit"], pathlib.Path("data/processed")
end = pd.read_parquet(P / "suburb_sales.parquet", columns=["window_end"])["window_end"].iloc[0]
ends = {"0": end, "12": end - pd.DateOffset(months=12), "36": end - pd.DateOffset(months=36)}

s = pd.read_parquet(P / "sales_all.parquet", columns=["suburb", "segment", "price", "price_ok", "contract_date", "area_sqm", "area_ok"])
s = s[s["price_ok"] & s["segment"].isin(SEGMENTS)]
k, out = ["suburb", "segment"], None
for tag, e in ends.items():
    w = s[s["contract_date"].between(e - pd.DateOffset(months=WIN) + pd.Timedelta(days=1), e)].copy()
    print(f"end -{tag}m: {(e - pd.DateOffset(months=WIN) + pd.Timedelta(days=1)).date()}..{e.date()} rows {len(w)}")
    n = w.groupby(k)["price"].transform("size")
    q1, q3 = (w.groupby(k)["price"].transform(lambda v: v.quantile(p)) for p in (0.25, 0.75))
    w = w[~((n >= MIN_N) & ((w["price"] < q1 - IQR_K * (q3 - q1)) | (w["price"] > q3 + IQR_K * (q3 - q1))))]
    g = w.groupby(k)["price"].agg(**{f"n_{tag}": "size", f"median_{tag}": "median"}).reset_index()
    a = w[w["area_ok"] & (w["segment"] == "house_urban")].groupby(k)["area_sqm"].median().rename(f"area_{tag}").reset_index()
    g = g.merge(a, on=k, how="left")
    out = g if out is None else out.merge(g, on=k, how="outer")
out = out.dropna(subset=["n_0", "n_12", "n_36"]) if False else out
for c in ("n_0", "n_12", "n_36"):
    out[c] = out[c].fillna(0).astype(int)
out["growth_1y"] = out["median_0"] / out["median_12"] - 1
out["growth_3y_cagr"] = (out["median_0"] / out["median_36"]) ** (1 / 3) - 1
out["low_sample"] = (out[["n_0", "n_12", "n_36"]] < MIN_N).any(axis=1)
out["unstable_growth"] = (out[["n_0", "n_12", "n_36"]] < 30).any(axis=1) | (out["growth_1y"].abs() > 0.40) | (out["growth_3y_cagr"].abs() > 0.25)
out["mix_shift"] = (out["segment"] == "house_urban") & ((out["area_0"] / out["area_36"] - 1).abs() > 0.30)
out["rank_eligible_growth"] = out["growth_1y"].notna() & ~out["unstable_growth"] & ~out["mix_shift"]
out["window_end"] = end
out.to_parquet(P / "growth_suburb.parquet", index=False)
print(len(out), "rows -> growth_suburb.parquet")
ok = out[~out["low_sample"]]
for seg in SEGMENTS:
    g = ok[ok["segment"] == seg]
    print(f"\n{seg}: n suburbs {len(g)} (of {int((out['segment'] == seg).sum())})")
    for c in ("growth_1y", "growth_3y_cagr"):
        print(f"  {c} pctl 5/25/50/75/95:", (g[c].quantile([.05, .25, .5, .75, .95]) * 100).round(1).tolist())
        h = g[(g["n_0"] >= 30) & (g["n_12" if c == "growth_1y" else "n_36"] >= 30)].sort_values(c)
        f = lambda d: ", ".join(f"{r.suburb} {r[c]*100:.1f}% ({r.n_0}/{r['n_12' if c == 'growth_1y' else 'n_36']})" for _, r in d.iterrows())
        print("  top 10:", f(h.tail(10).iloc[::-1]), "\n  bottom 10:", f(h.head(10)))
