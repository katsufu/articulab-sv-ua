import os
import urllib.request
import xml.etree.ElementTree as ET

from pathlib import Path

OUT_DIR = str(Path(__file__).resolve().parent.parent / "assets" / "reference")
os.makedirs(OUT_DIR, exist_ok=True)

FILES = {
    "VocalTract.svg": "https://upload.wikimedia.org/wikipedia/commons/9/9d/VocalTract.svg",
    "Midsagittal_diagram_unlabeled.svg": "https://upload.wikimedia.org/wikipedia/commons/c/c9/Midsagittal_diagram_unlabeled.svg",
    "Places_of_articulation.svg": "https://upload.wikimedia.org/wikipedia/commons/7/75/Places_of_articulation.svg",
}

HEADERS = {"User-Agent": "ArticuLabResearch/1.0 (https://github.com/articulab)"}

for name, url in FILES.items():
    dest = os.path.join(OUT_DIR, name)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = resp.read()
    with open(dest, "wb") as f:
        f.write(data)
    root = ET.fromstring(data)
    ns_strip = lambda t: t.split("}")[-1] if "}" in t else t
    paths = [el for el in root.iter() if ns_strip(el.tag) == "path"]
    groups = [el.attrib.get("id", "") for el in root.iter() if ns_strip(el.tag) == "g" and el.attrib.get("id")]
    print(f"Downloaded {name}: {len(data)} bytes, viewBox={root.attrib.get('viewBox')}, w={root.attrib.get('width')}, h={root.attrib.get('height')}, paths={len(paths)}, groups={groups[:15]}")
