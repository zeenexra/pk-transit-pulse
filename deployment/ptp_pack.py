#!/usr/bin/env python3
"""Validate and package only public static files for Pakistan Transit Pulse."""
import argparse
import html.parser
import json
import sys
import zipfile
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = ["index.html", "map.html", "cities.json", "lahore.json",
            "assets/home.css", "assets/home.js", "assets/green-bus.webp"]
ASSET_SUFFIXES = {".css", ".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".woff", ".woff2", ".ico"}
class Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        for key in ("src", "href"):
            if d.get(key):
                self.links.append(d[key])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--output", default="dist/ptp-site.zip")
    args = ap.parse_args()
    errors = []
    for name in REQUIRED:
        if not (ROOT / name).is_file():
            errors.append("Required file missing: " + name)
    files = [p for p in ROOT.glob("*.html") if p.is_file()]
    files += [p for p in ROOT.glob("*.json") if p.is_file()]
    files += [p for p in (ROOT / "assets").rglob("*") if p.is_file() and p.suffix.lower() in ASSET_SUFFIXES]
    files = sorted(set(files))
    for p in files:
        rel = p.relative_to(ROOT).as_posix()
        if p.suffix.lower() == ".json":
            try:
                json.loads(p.read_text(encoding="utf-8-sig"))
            except Exception as exc:
                errors.append(f"Bad JSON {rel}: {exc}")
        if p.suffix.lower() == ".html":
            parser = Links()
            try:
                parser.feed(p.read_text(encoding="utf-8-sig"))
            except Exception as exc:
                errors.append(f"Bad HTML read {rel}: {exc}")
                continue
            for value in parser.links:
                if not value or value.startswith(("#", "//", "data:", "tel:", "mailto:", "javascript:")):
                    continue
                parsed = urlsplit(value)
                if parsed.scheme or parsed.netloc:
                    continue
                target = unquote(parsed.path).lstrip("/")
                if not target or "{" in target:
                    continue
                destination = (p.parent / target).resolve()
                if not destination.is_relative_to(ROOT.resolve()) or not destination.is_file():
                    errors.append(f"Missing local reference in {rel}: {value[:160]}")
    if errors:
        for err in errors:
            print("ERROR:", err, file=sys.stderr)
        raise SystemExit(1)
    output = Path(args.output)
    if not output.is_absolute():
        output = ROOT / output
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for p in files:
            z.write(p, p.relative_to(ROOT).as_posix())
    print(f"Validated {len(files)} public files; package: {output} ({output.stat().st_size} bytes)")
if __name__ == "__main__":
    main()
