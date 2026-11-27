import re, time, pathlib, requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin

INDEX = "https://www.nsw.gov.au/housing-and-construction/rental-forms-surveys-and-data/rental-bond-data"
OUT = pathlib.Path("data/raw/bonds"); OUT.mkdir(parents=True, exist_ok=True)
H = {"User-Agent": "student-research"}

html = requests.get(INDEX, headers=H, timeout=30).text
for a in BeautifulSoup(html, "html.parser").find_all("a", href=True):
    if ".xlsx" not in a["href"].lower():
        continue
    url = urljoin(INDEX, a["href"])
    name = re.sub(r"[^\w.-]+", "_", a.get_text(strip=True)) + ".xlsx"
    dest = OUT / name
    if dest.exists():
        continue
    dest.write_bytes(requests.get(url, headers=H, timeout=60).content)
    print("saved", name)
    time.sleep(1.5)
