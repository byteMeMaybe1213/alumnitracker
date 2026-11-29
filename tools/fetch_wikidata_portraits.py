#!/usr/bin/env python3
"""Fetch Wikimedia Commons portraits for the six schools' alumni.

Matches nflverse names to Wikidata (P54 team, or P69 university plus occupation
American football player), then keeps a Commons file only when its stated
license is CC BY, CC BY-SA, CC0, or public domain (including PD-USGov).
NC, ND, fair use and non-free files are rejected. A YuNet face detector has
to find a face before the file is cropped to a 256px WebP. Author, license,
license URL and file page are copied from Commons. Nothing is invented: a
missing field, a rejected license, or no detectable face means the player
keeps a jersey-number avatar.

Already-reviewed Ohio State credits in assets/img/headshots/CREDITS.json are
kept as-is. The two files in NOT_USED.json stay unused.

    python3 tools/fetch_wikidata_portraits.py
    python3 tools/fetch_wikidata_portraits.py --print-query ohio-state
"""
from __future__ import annotations

import argparse
import html
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

import cv2
import numpy as np
from PIL import Image

UA = "AlumniGridironHeadshotResearch/1.0 (hobby mockup; license audit; https://github.com/byteMeMaybe1213/alumnitracker)"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEAD_DIR = os.path.join(ROOT, "assets", "img", "headshots")
MODEL = os.environ.get("YUNET_MODEL", "/tmp/models/face_detection_yunet_2023mar.onnx")

SCHOOLS = {
    "ohio-state": {"name": "Ohio State", "team": "Q7080909", "university": "Q309331"},
    "michigan": {"name": "Michigan", "team": "Q6837794", "university": "Q230492"},
    "georgia": {"name": "Georgia", "team": "Q5547370", "university": "Q761534"},
    "alabama": {"name": "Alabama", "team": "Q4705216", "university": "Q492318"},
    "penn-state": {"name": "Penn State", "team": "Q7163267", "university": "Q739627"},
    "notre-dame": {"name": "Notre Dame", "team": "Q16147495", "university": "Q178848"},
}

SUFFIX = re.compile(r"\b(jr|sr|ii|iii|iv|v)\b")


def sparql_for(school_id: str) -> str:
    s = SCHOOLS[school_id]
    return f"""
SELECT ?player ?playerLabel ?image ?birth WHERE {{
  {{ ?player wdt:P54 wd:{s['team']}. }}
  UNION {{
    ?player wdt:P69 wd:{s['university']}.
    ?player wdt:P106 wd:Q19204627.
  }}
  OPTIONAL {{ ?player wdt:P18 ?image. }}
  OPTIONAL {{ ?player wdt:P569 ?birth. }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }}
}}
"""


def name_key(n: str) -> str:
    s = (n or "").lower().replace(".", " ").replace("'", "").replace("’", "").replace("-", " ")
    s = SUFFIX.sub(" ", s)
    parts = [p for p in re.split(r"\s+", s) if p]
    out, buf = [], ""
    for p in parts:
        if len(p) == 1:
            buf += p
        else:
            if buf:
                out.append(buf)
                buf = ""
            out.append(p)
    if buf:
        out.append(buf)
    return " ".join(out)


def strip_html(s: str) -> str:
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def get_json(url: str, data: bytes | None = None, headers: dict | None = None, tries: int = 4):
    hdrs = {"User-Agent": UA, "Accept": "application/json"}
    if headers:
        hdrs.update(headers)
    last = None
    for i in range(tries):
        req = urllib.request.Request(url, data=data, headers=hdrs)
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            last = exc
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"request failed: {url} ({last})")


def get_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=90) as resp:
        return resp.read()


def license_name(meta: dict) -> str | None:
    short = strip_html((meta.get("LicenseShortName") or {}).get("value", ""))
    long = strip_html((meta.get("License") or {}).get("value", ""))
    usage = strip_html((meta.get("UsageTerms") or {}).get("value", ""))
    blob = " ".join(x for x in (short, long, usage) if x).lower()
    if not blob:
        return None
    if re.search(r"\bnc\b", blob) or re.search(r"\bnd\b", blob) or "fair use" in blob or "non-free" in blob or "nonfree" in blob or "all rights reserved" in blob:
        return None
    named = short or long or usage
    low = named.lower()
    if low.startswith("cc by") or low.startswith("cc0") or low.startswith("cc-zero") or "public domain" in low or low.startswith("pd-") or low == "pd":
        return named
    if "public domain" in blob or re.search(r"\bcc0\b", blob) or re.search(r"\bcc by\b", blob):
        return named
    return None


def meta_value(meta: dict, *keys: str) -> str:
    for k in keys:
        v = strip_html((meta.get(k) or {}).get("value", ""))
        if v:
            return v
    return ""


def load_players():
    text = open(os.path.join(ROOT, "data", "data.js"), encoding="utf-8").read()
    data = json.loads(text[len("window.DATA = "):-2])
    birth = {}
    players_csv = os.path.join(ROOT, "raw", "players.csv")
    if os.path.exists(players_csv):
        import pandas as pd
        df = pd.read_csv(players_csv, usecols=["gsis_id", "birth_date"], low_memory=False)
        for r in df.itertuples(index=False):
            if isinstance(r.birth_date, str) and len(r.birth_date) >= 4:
                birth[r.gsis_id] = int(r.birth_date[:4])
    out = []
    for p in data["players"]:
        if not p.get("lg"):
            continue
        sid = next((s for s, flags in (p.get("m") or {}).items() if flags & 2), None)
        if not sid:
            continue
        out.append({"id": p["id"], "name": p["n"], "sid": sid, "year": birth.get(p["id"])})
    return out


def query_school(sid: str):
    body = urllib.parse.urlencode({"query": sparql_for(sid), "format": "json"}).encode()
    payload = get_json(
        "https://query.wikidata.org/sparql",
        data=body,
        headers={"Accept": "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded"},
    )
    people = {}
    for row in payload["results"]["bindings"]:
        qid = row["player"]["value"].rsplit("/", 1)[-1]
        label = row.get("playerLabel", {}).get("value", "")
        image = row.get("image", {}).get("value")
        birth = row.get("birth", {}).get("value", "")
        year = int(birth[:4]) if len(birth) >= 4 and birth[:4].isdigit() else None
        rec = people.setdefault(qid, {"qid": qid, "label": label, "year": year, "images": []})
        if year and not rec["year"]:
            rec["year"] = year
        if image and image not in rec["images"]:
            rec["images"].append(image)
    return list(people.values())


def commons_info(titles: list[str]) -> dict:
    out = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        q = urllib.parse.urlencode({
            "action": "query", "format": "json", "prop": "imageinfo",
            "iiprop": "url|extmetadata|mime|size", "iiurlwidth": "900",
            "titles": "|".join(chunk),
        })
        payload = get_json("https://commons.wikimedia.org/w/api.php?" + q)
        for page in (payload.get("query") or {}).get("pages", {}).values():
            title = page.get("title")
            info = (page.get("imageinfo") or [None])[0]
            if title and info:
                out[title] = info
        time.sleep(0.35)
    return out


def file_title(url: str) -> str:
    name = urllib.parse.unquote(url.rsplit("/", 1)[-1])
    return "File:" + name.replace("_", " ")


def crop_face(blob: bytes, detector) -> bytes | None:
    arr = np.frombuffer(blob, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None:
        return None
    h, w = bgr.shape[:2]
    scale = 900 / max(h, w) if max(h, w) > 900 else 1.0
    small = cv2.resize(bgr, (int(w * scale), int(h * scale))) if scale < 1 else bgr
    detector.setInputSize((small.shape[1], small.shape[0]))
    _, faces = detector.detect(small)
    if faces is None or len(faces) == 0:
        return None
    face = max(faces, key=lambda f: float(f[2]) * float(f[3]))
    if float(face[-1]) < 0.6:
        return None
    fw = float(face[2]) / scale
    if fw < w * 0.08:
        return None  # a tiny face in a group or wide action frame
    x, y = float(face[0]) / scale, float(face[1]) / scale
    fh = float(face[3]) / scale
    cx, cy = x + fw / 2, y + fh / 2 + fh * 0.55
    side = max(fw, fh) * 2.8
    left, top = int(cx - side / 2), int(cy - side / 2)
    right, bottom = int(left + side), int(top + side)
    left, top = max(0, left), max(0, top)
    right, bottom = min(w, right), min(h, bottom)
    if right - left < 64 or bottom - top < 64:
        return None
    rgb = cv2.cvtColor(bgr[top:bottom, left:right], cv2.COLOR_BGR2RGB)
    im = Image.fromarray(rgb).resize((256, 256), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=78, method=4)
    return buf.getvalue()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--print-query", metavar="SCHOOL")
    args = ap.parse_args()
    if args.print_query:
        print(sparql_for(args.print_query))
        return
    if not os.path.exists(MODEL):
        sys.exit(f"YuNet model missing at {MODEL}")
    os.makedirs(HEAD_DIR, exist_ok=True)
    credits_path = os.path.join(HEAD_DIR, "CREDITS.json")
    existing = json.load(open(credits_path, encoding="utf-8")) if os.path.exists(credits_path) else []
    kept = {r["id"]: r for r in existing if r.get("file") and os.path.exists(os.path.join(ROOT, r["file"]))}
    rejected_ids = set()
    not_used_path = os.path.join(HEAD_DIR, "NOT_USED.json")
    if os.path.exists(not_used_path):
        rejected_ids = {r["id"] for r in json.load(open(not_used_path, encoding="utf-8")) if r.get("id")}
    players = [p for p in load_players() if p["id"] not in kept and p["id"] not in rejected_ids]
    print(f"keeping {len(kept)} reviewed portraits; looking up {len(players)} alumni", flush=True)
    by_school = {}
    for p in players:
        by_school.setdefault(p["sid"], []).append(p)

    detector = cv2.FaceDetectorYN.create(MODEL, "", (320, 320), 0.6, 0.3, 5000)
    new_credits = []
    gaps = []
    for sid, group in by_school.items():
        print(f"query {sid} ({len(group)} alumni)", flush=True)
        try:
            people = query_school(sid)
        except Exception as exc:
            print(f"  SPARQL failed: {exc}", flush=True)
            for p in group:
                gaps.append({"id": p["id"], "name": p["name"], "school": sid, "reason": "wikidata query failed"})
            continue
        time.sleep(1)
        by_key = {}
        for person in people:
            by_key.setdefault(name_key(person["label"]), []).append(person)
        chosen = []
        for p in group:
            hits = by_key.get(name_key(p["name"]), [])
            if p["year"]:
                year_hits = [h for h in hits if h["year"] and abs(h["year"] - p["year"]) <= 1]
                if year_hits:
                    hits = year_hits
                else:
                    hits = [h for h in hits if not h["year"] or abs(h["year"] - p["year"]) <= 1]
            if len(hits) != 1:
                gaps.append({"id": p["id"], "name": p["name"], "school": sid, "reason": "no unique Wikidata name match" if not hits else "ambiguous Wikidata name"})
                continue
            person = hits[0]
            images = person["images"]
            if not images:
                gaps.append({"id": p["id"], "name": p["name"], "school": sid, "qid": person["qid"], "reason": "Wikidata item has no P18 image"})
                continue
            chosen.append((p, person, images))
        titles = []
        for _, _, images in chosen:
            for url in images:
                titles.append(file_title(url))
        info = commons_info(titles) if titles else {}
        for p, person, images in chosen:
            saved = None
            last_reason = "no file passed the license and face check"
            for url in images:
                title = file_title(url)
                meta_info = info.get(title)
                if not meta_info:
                    last_reason = "Commons returned no metadata"
                    continue
                mime = meta_info.get("mime") or ""
                if not mime.startswith("image/") or mime == "image/svg+xml":
                    last_reason = f"not a photograph ({mime or 'unknown type'})"
                    continue
                meta = meta_info.get("extmetadata") or {}
                lic = license_name(meta)
                if not lic:
                    last_reason = "license is missing or not CC BY, CC BY-SA, CC0 or public domain"
                    continue
                author = meta_value(meta, "Artist", "Credit", "Attribution")
                lic_url = meta_value(meta, "LicenseUrl")
                if not author or not lic_url:
                    last_reason = "Commons did not state an author or a license URL"
                    continue
                thumb = meta_info.get("thumburl") or meta_info.get("url")
                try:
                    blob = get_bytes(thumb)
                    time.sleep(0.2)
                except Exception as exc:
                    last_reason = f"download failed ({exc})"
                    continue
                webp = crop_face(blob, detector)
                if not webp:
                    last_reason = "face detector found no usable headshot"
                    continue
                dest = os.path.join(HEAD_DIR, p["id"] + ".webp")
                with open(dest, "wb") as f:
                    f.write(webp)
                page = "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))
                saved = {
                    "id": p["id"], "name": p["name"], "school": sid, "qid": person["qid"],
                    "file": "assets/img/headshots/" + p["id"] + ".webp",
                    "author": author, "license": lic, "licenseUrl": lic_url, "sourceUrl": page,
                    "commonsTitle": title, "crop": "yunet", "bytes": len(webp),
                }
                break
            if saved:
                new_credits.append(saved)
                print(f"  photo {p['name']} ({sid})", flush=True)
            else:
                gaps.append({"id": p["id"], "name": p["name"], "school": sid, "qid": person["qid"], "reason": last_reason})
    all_credits = list(kept.values()) + new_credits
    all_credits.sort(key=lambda r: (r.get("school") or "", r["name"]))
    with open(credits_path, "w", encoding="utf-8") as f:
        json.dump(all_credits, f, indent=2, ensure_ascii=False)
        f.write("\n")
    portraits = {}
    for r in all_credits:
        portraits[r["id"]] = {k: r[k] for k in ("id", "name", "qid", "file", "author", "license", "licenseUrl", "sourceUrl") if k in r}
    with open(os.path.join(ROOT, "assets", "js", "portraits.js"), "w", encoding="utf-8") as f:
        f.write("window.PORTRAITS = " + json.dumps(portraits, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(os.path.join(HEAD_DIR, "GAPS.json"), "w", encoding="utf-8") as f:
        json.dump(gaps, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"portraits {len(portraits)} (new {len(new_credits)}), gaps {len(gaps)}", flush=True)


if __name__ == "__main__":
    main()
