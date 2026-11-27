"""Suburb -> LGA from ABS boundaries (SAL 2021, LGA 2025, POA 2021). Needs: pip install geopandas pyogrio.
Input: zips in data/raw. Output: data/processed/lga_map.parquet (one row per SAL_NAME key + postcode)."""
import re, zipfile, tempfile
from pathlib import Path
import geopandas as gpd, pandas as pd

RAW, OUT = Path("data/raw"), Path("data/processed/lga_map.parquet")
CRS, MIN_SHARE, MULTI_SHARE = 3308, 0.005, 0.05
ZIPS = {"lga": "LGA_2025_AUST_GDA94.zip", "sal": "SAL_2021_AUST_GDA94_SHP.zip", "poa": "POA_2021_AUST_GDA94_SHP.zip"}

def load(key):
    d = Path(tempfile.mkdtemp())
    zipfile.ZipFile(RAW / ZIPS[key]).extractall(d)
    g = gpd.read_file(next(d.rglob("*.shp")))
    return g[g["STE_NAME21"].eq("New South Wales")] if "STE_NAME21" in g and key != "poa" else g

def overlap(g, idc, namec, lga):
    g = g.to_crs(CRS)[[idc, namec, "geometry"]].copy()
    g["geometry"] = g.geometry.make_valid()
    ov = gpd.overlay(g, lga, how="intersection", keep_geom_type=True)
    ov["oa"] = ov.area
    ov["share"] = ov.oa / ov.groupby(idc).oa.transform("sum")
    return ov[ov.share >= MIN_SHARE].sort_values([idc, "oa"], ascending=[True, False])

def clean(x): return re.sub(r"\s*\(NSW\)$", "", str(x)).strip()
def key(x): return re.sub(r"\s*\([^)]*\)$", "", str(x)).strip().upper().replace("’", "'")

lga = load("lga").to_crs(CRS)[["LGA_CODE25", "LGA_NAME25", "geometry"]]
sal = overlap(load("sal"), "SAL_CODE21", "SAL_NAME21", lga)
poa = overlap(load("poa"), "POA_CODE21", "POA_NAME21", lga)
sal["key"] = sal["SAL_NAME21"].map(key)
poa_lgas = poa.groupby("POA_CODE21")["LGA_CODE25"].apply(set).to_dict()
poa_top = poa[poa.LGA_NAME25 != "Unincorporated NSW"].groupby("POA_CODE21").head(1).set_index("POA_CODE21")[["LGA_CODE25", "LGA_NAME25", "share"]]

rows = []
for code, g in sal.groupby("SAL_CODE21"):
    rows.append({"SAL_CODE21": code, "key": g.key.iloc[0],
                 "lga_codes": g.LGA_CODE25.tolist(), "lga_names": g.LGA_NAME25.map(clean).tolist(),
                 "shares": g.share.round(3).tolist(), "area": g.oa.sum()})
m = pd.DataFrame(rows)

def pick(r):
    names, shares = r.lga_names, r.shares
    i = next((k for k, n in enumerate(names) if n != "Unincorporated NSW"), 0)
    return pd.Series({"lga": names[i], "lga_code": r.lga_codes[i], "lga_share": shares[i], "lga_n": sum(x >= MULTI_SHARE for x in shares)})

m = pd.concat([m, m.apply(pick, axis=1)], axis=1)
ss = pd.read_parquet("data/processed/suburb_sales.parquet")[["suburb", "postcode"]].drop_duplicates()
ss["key"] = ss.suburb.map(key)
out = []
for r in ss.itertuples():
    c = m[m.key == r.key]
    if len(c) > 1:
        near = c[c.lga_codes.map(lambda L: bool(set(L) & poa_lgas.get(str(r.postcode), set())))]
        c = near if len(near) else c
        c = c.sort_values("area", ascending=False)
    if len(c):
        x = c.iloc[0]
        out.append({"suburb": r.suburb, "postcode": r.postcode, "lga": x.lga, "lga_code": x.lga_code,
                    "lga_share": x.lga_share, "lga_n": x.lga_n, "sal_code": x.SAL_CODE21, "sal_candidates": len(c)})
    else:
        out.append({"suburb": r.suburb, "postcode": r.postcode, "lga": None})
res0 = out
res = pd.DataFrame(out)
res["lga_source"] = res.lga.map(lambda v: "abs_sal2021_lga2025" if isinstance(v, str) else None)
# No SAL match, or SAL falls in Unincorporated NSW (e.g. Broken Hill locality 13,000 km2): use the postcode LGA
for i, r in res.iterrows():
    pc = str(r.postcode)
    if pc not in poa_top.index: continue
    t = poa_top.loc[pc]
    if (not isinstance(r.lga, str) and t.share >= 0.9) or r.lga == "Unincorporated NSW":
        res.loc[i, ["lga", "lga_code", "lga_share", "lga_source"]] = [clean(t.LGA_NAME25), t.LGA_CODE25, t.share, "abs_poa2021_lga2025"]

res.to_parquet(OUT)
print(res.lga_source.value_counts(dropna=False).to_dict())
print("suburb x postcode:", len(res), "| mapped:", int(res.lga.notna().sum()), "| unmapped:", int(res.lga.isna().sum()),
      "| lga_share<0.9:", int((res.lga_share < 0.9).sum()), "| ambiguous SAL:", int((res.sal_candidates > 1).sum()))
