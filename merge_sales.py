import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import pandas as pd
import parse_sales as ps

d = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "data/processed")
files = sorted(d.glob("sales_[0-9][0-9][0-9][0-9].parquet"))
if not files:
    sys.exit(f"Không có sales_<năm>.parquet trong {d}")
df = pd.concat([pd.read_parquet(f) for f in files], ignore_index=True)
n0 = len(df)
df = ps.flag(ps.dedupe(df))
df.to_parquet(d / "sales_all.parquet", index=False)
print(len(files), "files:", [f.stem[-4:] for f in files], "|", n0, "->", len(df), "sales (loai", n0 - len(df), "trung giua cac nam)",
      "| price_ok:", int(df["price_ok"].sum()))
