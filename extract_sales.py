import sys, re, zipfile, shutil, pathlib

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "data/raw/sales")
zips = root / "_zips"
(zips / "_year").mkdir(exist_ok=True)

for yz in sorted(zips.glob("_year/*.zip")):
    out = zips / yz.stem
    out.mkdir(exist_ok=True)
    with zipfile.ZipFile(yz) as z:
        for n in z.namelist():
            if n.lower().endswith(".zip") and not (out / n).exists():
                (out / n).write_bytes(z.read(n))

for wk in sorted(p for p in zips.glob("*/*.zip") if re.fullmatch(r"\d{4}", p.parent.name)):
    out = root / wk.parent.name
    out.mkdir(exist_ok=True)
    with zipfile.ZipFile(wk) as z:
        for n in z.namelist():
            if n.lower().endswith(".dat") and not (out / n).exists():
                (out / n).write_bytes(z.read(n))

for d in sorted(p for p in root.iterdir() if p.is_dir() and re.fullmatch(r"\d{4}", p.name)):
    print(d.name, len(list((zips / d.name).glob("*.zip"))), "zips,", len(list(d.glob("*.DAT"))), "DAT")
