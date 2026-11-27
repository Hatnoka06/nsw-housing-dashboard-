"""Suburb centroid + distance to nearest station, hospital and government school.
Inputs (data/raw/amenities/): schools.csv (NSW public schools master dataset), hospitals.geojson (MyHospitals_Public FeatureServer, f=geojson),
stations.json (Overpass export). Also needs SAL zip and lga_map.parquet. Output: data/processed/amenities_suburb.parquet."""
import json, tempfile, zipfile
from pathlib import Path
import numpy as np, pandas as pd, geopandas as gpd

RAW, A, OUT = Path("data/raw"), Path("data/raw/amenities"), Path("data/processed/amenities_suburb.parquet")
R = 6371.0

def hav(lat, lon, plat, plon):
    """km from each suburb (lat, lon arrays) to every point (plat, plon): matrix [suburbs x points]."""
    la1, lo1, la2, lo2 = map(np.radians, (lat[:, None], lon[:, None], plat[None, :], plon[None, :]))
    h = np.sin((la2 - la1) / 2) ** 2 + np.cos(la1) * np.cos(la2) * np.sin((lo2 - lo1) / 2) ** 2
    return 2 * R * np.arcsin(np.sqrt(h))

def nearest(lat, lon, pts, name_col):
    d = hav(lat, lon, pts["lat"].to_numpy(), pts["lon"].to_numpy())
    i = d.argmin(axis=1)
    return d[np.arange(len(lat)), i], pts[name_col].to_numpy()[i], d

# suburb centroids
d = Path(tempfile.mkdtemp()); zipfile.ZipFile(RAW / "SAL_2021_AUST_GDA94_SHP.zip").extractall(d)
sal = gpd.read_file(next(d.rglob("*.shp")))
sal = sal[sal.STE_NAME21.eq("New South Wales")][["SAL_CODE21", "AREASQKM21", "geometry"]]
pt = sal.geometry.representative_point()
sal["lat"], sal["lon"] = pt.y.to_numpy(), pt.x.to_numpy()
m = pd.read_parquet("data/processed/lga_map.parquet")[["suburb", "postcode", "sal_code"]].dropna(subset=["sal_code"])
m = m.merge(sal.drop(columns="geometry").rename(columns={"SAL_CODE21": "sal_code", "AREASQKM21": "area_km2"}), on="sal_code", how="left")
m = m.dropna(subset=["lat"]).reset_index(drop=True)
lat, lon = m["lat"].to_numpy(), m["lon"].to_numpy()
m["centroid_rural"] = m["area_km2"] > 50  # point is a rough guide for large localities

def load_pts(path, kind):
    if not path.exists():
        print("missing", path); return None
    if kind == "schools":
        s = pd.read_csv(path, dtype=str, encoding="utf-8-sig")
        c = {x.lower(): x for x in s.columns}
        la, lo = c.get("latitude"), c.get("longitude")
        nm = c.get("school_name") or next(v for k, v in c.items() if "name" in k)
        s = s.rename(columns={la: "lat", lo: "lon", nm: "name"})
        s[["lat", "lon"]] = s[["lat", "lon"]].apply(pd.to_numeric, errors="coerce")
        return s.dropna(subset=["lat", "lon"])[["name", "lat", "lon"]]
    if kind == "hospitals":
        g = json.loads(path.read_text(encoding="utf-8"))
        rows = []
        for f in g["features"]:
            p = f["properties"]; x, y = f["geometry"]["coordinates"][:2]
            if str(p.get("operational_status", "")).lower().startswith("clos"): continue
            rows.append({"name": p.get("hospital_name") or p.get("alternative_name"), "lat": y, "lon": x})
        return pd.DataFrame(rows).dropna(subset=["lat", "lon"])
    if kind == "stations" and path.suffix == ".csv":
        s = pd.read_csv(path, dtype=str, encoding="utf-8-sig")
        c = {x.lower().strip(): x for x in s.columns}
        la = next(v for k, v in c.items() if "lat" in k); lo = next(v for k, v in c.items() if "lon" in k)
        nm = next((v for k, v in c.items() if "station" in k and "name" in k), None) or next((v for k, v in c.items() if k in ("station", "name")), None) or next(v for k, v in c.items() if "name" in k)
        s = s.rename(columns={la: "lat", lo: "lon", nm: "name"})[["name", "lat", "lon"]]
        s[["lat", "lon"]] = s[["lat", "lon"]].apply(pd.to_numeric, errors="coerce")
        return s.dropna()
    if kind == "stations":
        j = json.loads(path.read_text(encoding="utf-8"))
        rows = [{"name": e.get("tags", {}).get("name"), "lat": e.get("lat"), "lon": e.get("lon")} for e in j["elements"]]
        s = pd.DataFrame(rows).dropna(subset=["lat", "lon", "name"])
        return s.drop_duplicates("name")

pts_out = {}
for kind, fn in [("stations", "stations.csv" if (A / "stations.csv").exists() else "stations.json"), ("hospitals", "hospitals.geojson"), ("schools", "schools.csv")]:
    p = load_pts(A / fn, kind)
    if p is None: continue
    pts_out[kind] = p.assign(lat=p.lat.round(5), lon=p.lon.round(5)).to_dict("records")
    dist, nm, dm = nearest(lat, lon, p, "name")
    key = {"stations": "station", "hospitals": "hospital", "schools": "school"}[kind]
    m[f"km_{key}"], m[f"{key}_name"] = dist.round(2), nm
    if kind == "schools":
        m["n_school_2km"] = (dm <= 2).sum(axis=1)
    print(kind, len(p), "points | median km to nearest:", float(np.median(dist)).__round__(2))
m.drop(columns="sal_code").to_parquet(OUT)
print(len(m), "suburb rows ->", OUT)
if pts_out: Path("web/public/data/amenities.json").write_text(json.dumps(pts_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("amenities.json:", {k: len(v) for k, v in pts_out.items()})
