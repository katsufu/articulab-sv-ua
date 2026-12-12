"""
Fetch native Swedish & Ukrainian recordings for ALL 80 phoneme example words
(plus complex cluster words) from Wikimedia Commons / Lingua Libre.
- Reuses already-cached files in assets/audio_raw/
- Shares duplicate words (e.g. 'ko', 'nu', 'gå', 'mat', 'мама', 'сон') so each word is downloaded only once
- Batches metadata lookups & paces downloads politely to avoid HTTP 429
"""
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INVENTORY_TS = ROOT / "src" / "data" / "phonemeInventory.ts"
RAW_DIR = ROOT / "assets" / "audio_raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)
RAW_MANIFEST = RAW_DIR / "raw_manifest.json"

HEADERS = {
    "User-Agent": "ArticuLab/1.1 (https://github.com/articulab; L2 pronunciation portfolio) Python-urllib/3"
}


def load_all_word_targets() -> list[dict]:
    src = INVENTORY_TS.read_text(encoding="utf-8")
    targets = []
    spec_pat = re.compile(
        r"id:\s*'([^']+)'[\s\S]*?lang:\s*'(sv|uk)'[\s\S]*?exampleWord:\s*'([^']+)'",
        re.MULTILINE,
    )
    for m in spec_pat.finditer(src):
        pid, lang, word = m.groups()
        clean_word = word.split("/")[-1].strip()
        targets.append({"id": pid, "lang": lang, "word": clean_word})

    seq_pat = re.compile(
        r"id:\s*'(seq_[^']+)'[\s\S]*?lang:\s*'(sv|uk)'[\s\S]*?word:\s*(?:\"([^\"]+)\"|'([^']+)')",
        re.MULTILINE,
    )
    for m in seq_pat.finditer(src):
        pid, lang, w1, w2 = m.groups()
        word = (w1 or w2 or "").strip()
        if "→" in word or not word:
            continue
        targets.append({"id": pid, "lang": lang, "word": word})
    return targets


def urlopen_polite(url: str, timeout: int = 25, retries: int = 4) -> bytes:
    delay = 3.5
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                print(f"    [429 backoff {delay:.1f}s]", flush=True)
                time.sleep(delay)
                delay *= 2.0
                continue
            raise


def api_get(params: dict) -> dict:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    return json.loads(urlopen_polite(url).decode("utf-8"))


def strip_html(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s or "").strip()


def batch_file_info(titles: list[str]) -> dict[str, dict]:
    found = {}
    uniq = list(dict.fromkeys(titles))
    for start in range(0, len(uniq), 45):
        chunk = uniq[start : start + 45]
        data = api_get({
            "action": "query",
            "titles": "|".join(chunk),
            "prop": "imageinfo",
            "iiprop": "url|extmetadata|mime|size",
            "format": "json",
        })
        for p in data.get("query", {}).get("pages", {}).values():
            if "missing" in p or "imageinfo" not in p:
                continue
            info = p["imageinfo"][0]
            meta = info.get("extmetadata", {})
            found[p["title"]] = {
                "title": p["title"],
                "url": info["url"],
                "pageUrl": info.get("descriptionurl", ""),
                "mime": info.get("mime", ""),
                "artist": strip_html(meta.get("Artist", {}).get("value", "Wikimedia contributor")),
                "license": strip_html(meta.get("LicenseShortName", {}).get("value", "CC BY-SA")),
                "licenseUrl": strip_html(meta.get("LicenseUrl", {}).get("value", "")),
            }
        time.sleep(0.9)
    return found


def search_ll_fallback(word: str, lang: str) -> dict | None:
    ll_q = "Q9027" if lang == "sv" else "Q8798"
    prefix = "Sv" if lang == "sv" else "Uk"
    for q in [f'intitle:"LL-{ll_q}" intitle:"{word}"', f'intitle:"{prefix}-{word}"']:
        res = api_get({
            "action": "query",
            "list": "search",
            "srnamespace": 6,
            "srlimit": 8,
            "srsearch": q,
            "format": "json",
        })
        time.sleep(0.9)
        hits = res.get("query", {}).get("search", [])
        pat = re.compile(rf"[-_ ]{re.escape(word)}\.(wav|ogg|oga|flac)$", re.IGNORECASE)
        matched = [h["title"] for h in hits if pat.search(h["title"])]
        if matched:
            infos = batch_file_info(matched[:3])
            if infos:
                return list(infos.values())[0]
    return None


def main():
    existing = json.loads(RAW_MANIFEST.read_text(encoding="utf-8")) if RAW_MANIFEST.exists() else {"words": {}, "phonemes": {}}
    targets = load_all_word_targets()

    # Deduplicate by (lang, word) so shared words only fetch once!
    unique_words: dict[tuple[str, str], list[str]] = {}
    for t in targets:
        key = (t["lang"], t["word"])
        unique_words.setdefault(key, []).append(t["id"])

    print(f"Total entries: {len(targets)} -> Unique (lang, word) pairs: {len(unique_words)}", flush=True)

    # Map already-downloaded (lang, word) from existing manifest
    cached_by_word: dict[tuple[str, str], dict] = {}
    for pid, meta in existing.get("words", {}).items():
        raw_p = Path(meta.get("rawFile", ""))
        if raw_p.exists() and raw_p.stat().st_size > 1000:
            cached_by_word[(meta["lang"], meta["word"])] = meta

    # Batch query direct filenames for uncached unique words
    uncached_keys = [k for k in unique_words if k not in cached_by_word]
    candidate_titles = []
    for lang, word in uncached_keys:
        prefix = "Sv" if lang == "sv" else "Uk"
        candidate_titles.append(f"File:{prefix}-{word}.ogg")
        candidate_titles.append(f"File:{prefix}-{word}.wav")
        candidate_titles.append(f"File:{prefix}-{word.capitalize()}.ogg")

    print(f"Already cached: {len(cached_by_word)} words | Querying {len(uncached_keys)} new words...", flush=True)
    info_map = batch_file_info(candidate_titles) if candidate_titles else {}
    print(f"Direct batch hits: {len(info_map)}", flush=True)

    missed = []
    for lang, word in uncached_keys:
        prefix = "Sv" if lang == "sv" else "Uk"
        info = (
            info_map.get(f"File:{prefix}-{word}.ogg")
            or info_map.get(f"File:{prefix}-{word}.wav")
            or info_map.get(f"File:{prefix}-{word.capitalize()}.ogg")
        )
        if not info:
            try:
                info = search_ll_fallback(word, lang)
            except Exception as exc:
                print(f"  [ERR]  ({lang}) {word}: {exc}", flush=True)
                missed.append((lang, word))
                continue
        if not info:
            print(f"  [MISS] ({lang}) {word}", flush=True)
            missed.append((lang, word))
            continue

        primary_id = unique_words[(lang, word)][0]
        ext = os.path.splitext(info["title"])[1] or ".ogg"
        raw_path = RAW_DIR / f"word_{primary_id}{ext}"
        if raw_path.exists() and raw_path.stat().st_size > 1000:
            tag = "CACHE"
        else:
            try:
                raw_path.write_bytes(urlopen_polite(info["url"]))
                time.sleep(2.4)
                tag = "DL"
            except Exception as exc:
                print(f"  [ERR]  ({lang}) {word}: {exc}", flush=True)
                missed.append((lang, word))
                continue

        cached_by_word[(lang, word)] = {
            "word": word,
            "lang": lang,
            "rawFile": str(raw_path),
            "sourceTitle": info["title"],
            "sourcePage": info["pageUrl"],
            "artist": info["artist"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
        }
        print(f"  [{tag:5s}] ({lang}) {word:14s} -> {info['title']} ({info['license']})", flush=True)

    # Populate all target IDs from cached_by_word
    out_words = {}
    for t in targets:
        key = (t["lang"], t["word"])
        if key in cached_by_word:
            out_words[t["id"]] = {**cached_by_word[key]}

    existing["words"] = out_words
    RAW_MANIFEST.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"\nDone! Covered {len(out_words)}/{len(targets)} word entries "
        f"(unique words covered: {len(cached_by_word)}/{len(unique_words)}, missed: {len(missed)})",
        flush=True,
    )
    if missed:
        print("Missed words:", missed, flush=True)


if __name__ == "__main__":
    main()
