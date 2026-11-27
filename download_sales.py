import re, sys, time, zipfile, pathlib, datetime as dt, urllib.request
from urllib import robotparser
from playwright.sync_api import sync_playwright

BASE = "https://valuation.property.nsw.gov.au"
URL = BASE + "/embed/propertySalesInformation"
UA = "Mozilla/5.0 (compatible; student-research)"
ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "data" / "raw" / "sales"
ZIPS, DOCS = OUT / "_zips", OUT / "docs"
YEARS = {"2021", "2022", "2023", "2024", "2025"}
DOC_RE = [r"current.*format", r"data elements", r"user guide"]
DATE_RE = re.compile(r"(\d{1,2})\s+([A-Za-z]{3})")

JS = """() => {
  let sec = "", i = 0; const out = [];
  for (const el of document.querySelectorAll("*")) {
    if (el.tagName === "A" || el.tagName === "BUTTON") {
      const t = el.innerText.trim(); if (!t) continue;
      el.setAttribute("data-i", i);
      out.push({i, sec, text: t, href: el.getAttribute("href") ? el.href : ""}); i++;
    } else {
      const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(" ");
      const m = own.match(/weekly sales data|annual sales data|documentation/i);
      if (m) sec = m[0].toLowerCase();
    }
  }
  return out;
}"""


def allowed():
    rp = robotparser.RobotFileParser()
    try:
        req = urllib.request.Request(BASE + "/robots.txt", headers={"User-Agent": UA})
        rp.parse(urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "ignore").splitlines())
        return rp.can_fetch(UA, URL)
    except Exception:
        return True


def plan(items):
    jobs = []
    for it in items:
        t, s = it["text"].strip(), it["sec"]
        if "annual" in s and t in YEARS:
            jobs.append(("annual", t, OUT / t, it))
        elif "weekly" in s and (m := DATE_RE.search(t)):
            try:
                d = dt.datetime.strptime(f"{m[1]} {m[2]} 2026", "%d %b %Y").date()
            except ValueError:
                continue
            jobs.append(("weekly", str(d), OUT / str(d), it))
        elif "documentation" in s and any(re.search(p, t, re.I) for p in DOC_RE):
            jobs.append(("doc", re.sub(r"[^\w.-]+", "_", t), DOCS, it))
    return jobs


def fetch(page, ctx, it, dest, magic):
    href = it["href"]
    if href and "#" not in href and not href.startswith("javascript"):
        r = ctx.request.get(href, timeout=180000)
        if not r.ok:
            raise RuntimeError(f"HTTP {r.status}")
        dest.write_bytes(r.body())
    else:
        with page.expect_download(timeout=180000) as d:
            page.locator(f'[data-i="{it["i"]}"]').click()
        d.value.save_as(dest)
    if not dest.read_bytes()[:4].startswith(magic):
        dest.unlink()
        raise RuntimeError("không phải file mong đợi (có thể bị chặn)")


def extract(z, folder):
    folder.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(z) as zf:
        zf.extractall(folder)
    while inner := [p for p in folder.rglob("*") if p.suffix.lower() == ".zip"]:
        for p in inner:
            with zipfile.ZipFile(p) as zf:
                zf.extractall(p.parent)
            p.unlink()


def dats(root):
    return sorted(p for p in root.rglob("*") if p.suffix.lower() == ".dat")


def report(failed):
    by_year = {}
    for p in dats(OUT):
        y = p.relative_to(OUT).parts[0][:4]
        by_year[y] = by_year.get(y, 0) + 1
    print("\nSố file .DAT theo năm:", dict(sorted(by_year.items())))
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"Tổng dung lượng {OUT}: {size / 1e6:.1f} MB")
    files = dats(OUT)
    if files:
        print("\n5 dòng B đầu của", files[0].name)
        n = 0
        with open(files[0], encoding="latin-1") as fh:
            for line in fh:
                if line.startswith("B;"):
                    print(line.rstrip()); n += 1
                    if n == 5:
                        break
    print("\nLỗi / không tải được:", failed or "không có")


def main():
    if not allowed():
        sys.exit("robots.txt không cho phép truy cập trang này. Dừng.")
    OUT.mkdir(parents=True, exist_ok=True); ZIPS.mkdir(exist_ok=True); DOCS.mkdir(exist_ok=True)
    failed = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        ctx = browser.new_context(user_agent=UA, accept_downloads=True)
        page = ctx.new_page()
        resp = page.goto(URL, wait_until="networkidle", timeout=90000)
        body = page.content()
        if (resp and resp.status >= 400) or re.search(r"captcha|access denied|are you a robot", body, re.I):
            sys.exit("Trang chặn bot hoặc yêu cầu xác minh. Dừng, không vượt qua.")
        jobs = plan(page.evaluate(JS))
        if not jobs:
            sys.exit("Không tìm thấy nút tải nào khớp. Kiểm tra lại cấu trúc trang.")
        print(len(jobs), "file cần tải")
        for kind, label, folder, it in jobs:
            try:
                if kind == "doc":
                    dest = DOCS / f"{label}.pdf"
                    if not dest.exists():
                        fetch(page, ctx, it, dest, b"%PDF"); print("saved", dest.name); time.sleep(1.5)
                    continue
                z = ZIPS / f"{label}.zip"
                if not z.exists():
                    fetch(page, ctx, it, z, b"PK"); print("saved", z.name); time.sleep(1.5)
                if not dats(folder):
                    extract(z, folder)
            except Exception as e:
                failed.append(f"{kind} {label}: {e}")
        browser.close()
    report(failed)


if __name__ == "__main__":
    main()