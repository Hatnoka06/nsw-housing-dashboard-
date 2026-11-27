import re, sys, pathlib
import numpy as np
import pandas as pd

COLS = ["district", "property_id", "sale_counter", "download_ts", "property_name",
        "unit_no", "house_no", "street", "suburb", "postcode", "area", "area_type",
        "contract_date", "settlement_date", "price", "zoning", "nature", "purpose",
        "strata_lot", "comp_code", "sale_code", "interest", "dealing_no"]
KEY = ["property_id", "dealing_no", "contract_date", "price",
       "unit_no", "strata_lot", "house_no", "street"]


def parse_dat(path):
    rows, short = [], 0
    with open(path, encoding="latin-1") as fh:
        for line in fh:
            if line.startswith("B;"):
                f = line.rstrip("\r\n").split(";")[1:24]
                short += len(f) < 23
                rows.append(f + [""] * (len(COLS) - len(f)))
    df = pd.DataFrame(rows, columns=COLS)
    df["source_file"] = pathlib.Path(path).name
    df.attrs["short"] = short
    return df


def blank(s):
    return s.fillna("").str.strip() == ""


def prep(df):
    for c in ("contract_date", "settlement_date"):
        df[c] = pd.to_datetime(df[c], format="%Y%m%d", errors="coerce")
    df["price"] = pd.to_numeric(df["price"], errors="coerce")
    area = pd.to_numeric(df["area"], errors="coerce")
    df["area_sqm"] = np.select([df["area_type"] == "M", df["area_type"] == "H"],
                               [area, area * 10000], default=np.nan)
    df["area_ok"] = df["area_type"].isin(["M", "H"]) & (area > 0)
    df["postcode"] = df["postcode"].str.zfill(4)
    return df[df["price"] >= 100]


def dedupe(df):
    return (df.sort_values("download_ts", kind="stable")
              .drop_duplicates(KEY, keep="last").reset_index(drop=True))


def flag(df):
    df = df.reset_index(drop=True)
    df["multi_property"] = df.groupby("dealing_no")["property_id"].transform("nunique") > 1
    interest = pd.to_numeric(df["interest"], errors="coerce")
    df["partial_interest"] = interest.notna() & ~interest.isin([0, 100])

    year, bad = pd.Timestamp.now().year, pd.Series(False, index=df.index)
    for c in ("contract_date", "settlement_date"):
        y = df[c].dt.year
        b = df[c].isna() | (y < 1990) | (y > year)
        bad |= b
        df.loc[b, c] = pd.NaT
    df["bad_date"] = bad

    res, strata, unit = df["nature"] == "R", ~blank(df["strata_lot"]), ~blank(df["unit_no"])
    df["dwelling"] = np.select(
        [res & strata, res & ~strata & unit, res & ~strata & ~unit,
         df["nature"] == "V", df["nature"] == "3"],
        ["unit", "unit_check", "house", "vacant", "other"], default="unknown")

    zone = df["zoning"].fillna("").str.strip().str.upper()
    house, big = df["dwelling"] == "house", df["area_ok"] & (df["area_sqm"] > 20000)
    dev = big & zone.str.startswith(("R1", "R2", "R3", "R4", "B"))
    df["segment"] = np.select(
        [house & zone.str.startswith(("IN", "SP", "W")), house & dev,
         house & (zone.isin(["RU1", "RU2", "RU4", "RU6"]) | big), house],
        ["house_other", "house_other", "rural_house", "house_urban"],
        default=df["dwelling"].to_numpy())

    k = ["dealing_no", "price"]
    size = df.groupby(k)["price"].transform("size")
    score = ((~df["purpose"].isin(["CARSPACE", "STORAGE"])).astype(int) * 4
             + res.astype(int) * 2 + (~blank(df["unit_no"]) | ~blank(df["house_no"])).astype(int))
    mid = size.between(2, 4)
    rep = score[mid].sort_values(ascending=False, kind="stable").groupby([df.loc[mid, c] for c in k]).head(1).index
    df["repeated_price"] = mid & ~df.index.isin(rep)
    df["bulk_sale"] = size >= 5

    df["price_ok"] = (~df["multi_property"] & ~df["partial_interest"] & ~df["bad_date"]
                      & ~df["repeated_price"] & ~df["bulk_sale"] & (df["price"] >= 100000))
    return df


def clean(df):
    return flag(dedupe(prep(df)))


def year_dirs(src):
    out = {}
    for d in sorted(src.iterdir()):
        m = re.fullmatch(r"(\d{4})(?:-\d{2}-\d{2})?", d.name)
        if d.is_dir() and m:
            out.setdefault(m[1], []).append(d)
    return out


if __name__ == "__main__":
    src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "data/raw/sales")
    out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "data/processed")
    out.mkdir(parents=True, exist_ok=True)
    for year, dirs in year_dirs(src).items():
        files = sorted(p for d in dirs for p in d.rglob("*") if p.is_file() and p.suffix.lower() == ".dat")
        if not files:
            continue
        parts = [parse_dat(p) for p in files]
        short = sum(d.attrs["short"] for d in parts)
        raw = sum(len(d) for d in parts)
        df = clean(pd.concat(parts, ignore_index=True))
        df["file_year"] = int(year)
        df.to_parquet(out / f"sales_{year}.parquet", index=False)
        print(year, len(files), "files,", raw, "B rows,", short, "short rows,", len(df), "sales after dedupe/prep", df[["repeated_price", "bulk_sale", "price_ok"]].sum().to_dict())
