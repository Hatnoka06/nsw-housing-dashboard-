import re, sys, pathlib
import pandas as pd

SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "data/raw/bonds")
OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "data/processed/bonds.parquet")
EXPECT = ["Lodgement Date", "Postcode", "Dwelling Type", "Bedrooms", "Weekly Rent"]
TOL, MONTHLY_FROM = 0.02, 2026

files = {}
for p in sorted(SRC.glob("Rental_bond_lodgement_data_-_*.xlsx")):
    m = re.search(r"-_(year_)?(?:[A-Za-z]+_)?(\d{4})_XLSX", p.name)
    files[p.name] = (int(m[2]), bool(m[1]), p)
print(len(files), "lodgement files")

data = {}
for name, (year, is_year, p) in files.items():
    df = pd.read_excel(p, skiprows=2)
    if list(df.columns) != EXPECT:
        print("COLUMN MISMATCH", name, list(df.columns))
        df = df.iloc[:, :5].set_axis(EXPECT, axis=1)
    data[name] = df

rows = {n: len(d) for n, d in data.items()}
yr = {y: rows[n] for n, (y, i, _) in files.items() if i}
mo = {}
for n, (y, i, _) in files.items():
    if not i:
        mo.setdefault(y, []).append(n)
print("\nyear  year_file  sum_12_months  months  diff%")
use_monthly = set()
for y in sorted(set(yr) | set(mo)):
    s = sum(rows[n] for n in mo.get(y, []))
    if y in yr and mo.get(y):
        d = (yr[y] - s) / s
        flag = "  <-- >2%" if abs(d) > TOL else ""
        if abs(d) > TOL:
            use_monthly.add(y)
        print(f"{y}  {yr[y]:9d}  {s:13d}  {len(mo[y]):6d}  {d:+.2%}{flag}")
    else:
        print(f"{y}  {yr.get(y, '-')!s:>9}  {s or '-'!s:>13}  {len(mo.get(y, [])):6d}  n/a")

pick = []
for y in sorted(set(yr) | set(mo)):
    if y >= MONTHLY_FROM or y in use_monthly or y not in yr:
        pick += mo[y]
    else:
        pick += [n for n, (yy, i, _) in files.items() if i and yy == y]
print("\nmonthly used for years:", sorted({files[n][0] for n in pick if not files[n][1]}),
      "| year file used for:", sorted({files[n][0] for n in pick if files[n][1]}))

df = pd.concat([data[n].assign(source_file=n) for n in pick], ignore_index=True)
df = df.rename(columns=dict(zip(EXPECT, ["lodgement_date", "postcode", "dwelling_type", "bedrooms", "weekly_rent"])))
df["lodgement_date"] = pd.to_datetime(df["lodgement_date"], errors="coerce")
df["postcode"] = pd.to_numeric(df["postcode"], errors="coerce").astype("Int64").astype("string").str.zfill(4)
df["dwelling_type"] = df["dwelling_type"].astype("string").str.strip().str.upper()
df["bedrooms"] = pd.to_numeric(df["bedrooms"], errors="coerce")
df["weekly_rent"] = pd.to_numeric(df["weekly_rent"], errors="coerce")
df["rent_ok"] = df["weekly_rent"].between(50, 5000)
df["beds_ok"] = df["bedrooms"].between(0, 10)
df["year_month"] = df["lodgement_date"].dt.to_period("M").astype("string")
df = df[["lodgement_date", "postcode", "dwelling_type", "bedrooms", "weekly_rent", "rent_ok", "beds_ok", "source_file", "year_month"]]
OUT.parent.mkdir(parents=True, exist_ok=True)
df.to_parquet(OUT, index=False)

print("\nrows:", len(df))
print("by year:", df["lodgement_date"].dt.year.value_counts().sort_index().to_dict())
print("dwelling_type %:", (df["dwelling_type"].value_counts(dropna=False, normalize=True) * 100).round(2).to_dict())
print("distinct postcodes:", df["postcode"].nunique(), "| rent_ok False:", int((~df["rent_ok"]).sum()),
      "| beds_ok False:", int((~df["beds_ok"]).sum()), "| null dates:", int(df["lodgement_date"].isna().sum()))
print("dates:", df["lodgement_date"].min().date(), "..", df["lodgement_date"].max().date())
print("postcodes not starting with 2:", int((~df["postcode"].str.startswith("2", na=False)).sum()), "rows,",
      df.loc[~df["postcode"].str.startswith("2", na=False), "postcode"].nunique(), "postcodes")
