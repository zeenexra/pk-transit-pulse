#!/usr/bin/env python3
"""Import user-visible, freely licensed real Pakistan transport photographs.
CC BY-SA 4.0 attribution is in assets/IMAGE_CREDITS.md and the homepage.
This script never downloads unverified site content or commits credentials.
"""
from pathlib import Path
from urllib.request import Request, urlopen
from io import BytesIO
from PIL import Image, ImageOps
import time
ROOT = Path(__file__).resolve().parents[1]
PHOTOS = (
 ("national-islamabad.webp","https://upload.wikimedia.org/wikipedia/commons/4/4b/Islamabad_Green_Line_Metrobus.jpg"),
 ("national-lahore.webp","https://upload.wikimedia.org/wikipedia/commons/1/1c/Lahore_Metro_06.jpg"),
 ("national-karachi.webp","https://upload.wikimedia.org/wikipedia/commons/4/40/Greenline_Metro_Station_Karachi.jpg")
)
for filename, url in PHOTOS:
    data = None
    for attempt in range(4):
        try:
            req = Request(url, headers={"User-Agent":"PakistanTransitPulse/1.0 (photographic asset attribution from Wikimedia Commons; https://github.com/zeenexra/pk-transit-pulse)"})
            with urlopen(req,timeout=45) as res:
                if res.status != 200: raise RuntimeError(f"HTTP {res.status}")
                data = res.read(12*1024*1024)
                if len(data) < 25000: raise ValueError("unexpectedly small photo")
            break
        except Exception as exc:
            if attempt == 3: raise
            print(f"{filename} download attempt {attempt + 1}: {exc}")
            time.sleep(3*(attempt+1))
    original = Image.open(BytesIO(data))
    original = ImageOps.exif_transpose(original).convert("RGB")
    w,h=original.size
    if w<1800 or h<1200:
        raise ValueError(f"Source {filename} was not high-resolution: {w}x{h}")
    if w>2400:
        original.thumbnail((2400,1800), Image.Resampling.LANCZOS)
    dest = ROOT / "assets" / filename
    original.save(dest, "WEBP", quality=84, method=6)
    print(f"Photo {filename}: original={w}x{h}, saved={original.size}, bytes={dest.stat().st_size}")
