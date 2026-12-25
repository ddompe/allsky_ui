#!/usr/bin/env python3
"""Prepare what the page shows, from the files Allsky already writes. Reads Allsky, never changes it.

Run every minute from cron (install.sh sets that up). It writes to <site>/data:
  status.json   time and size of the newest picture, a few camera readings, lists of frames and nights
  live.jpg      a link to Allsky's newest picture
  frames/       one reduced picture per quarter hour, for the last 24 hours
  strip.jpg     the last 24 hours as one strip, a column per minute
  nights/       reduced keograms and startrails, for the days Allsky still keeps
and adds to status.json what bin/meteors.py found.

Only the readings named in READINGS are published. Allsky's own files hold paths, settings and keys.
"""
import argparse
import fcntl
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path

from PIL import Image

HOURS, STEP = 24, 15                     # length of the timeline, minutes between its frames
MINUTES, STRIP_H = HOURS * 60, 90
READINGS = {                             # Allsky variable -> name in status.json, type
    "AS_EXPOSURE_US": ("exposure_us", float),
    "AS_GAIN": ("gain", float),
    "AS_TEMPERATURE_C": ("sensor_c", float),
    "AS_CPUTEMP": ("cpu_c", float),
    "AS_DISKFREE": ("disk_free", str),
    "AS_CAMERA_TYPE": ("make", str),
    "AS_CAMERA_MODEL": ("model", str),
    "AS_FLIP": ("flip", str),
}


def save(im, path, **kw):
    """Write next to the target and swap, so a visitor never gets half a file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name("." + path.name)
    im.save(tmp, **kw)
    os.replace(tmp, path)


def save_text(text, path):
    tmp = path.with_name("." + path.name)
    tmp.write_text(text)
    os.replace(tmp, path)


def shrink(src, dst, size, quality=74):
    with Image.open(src) as im:
        im.draft("RGB", size)
        im = im.convert("RGB")
        im.thumbnail(size, Image.LANCZOS)
        save(im, dst, format="JPEG", quality=quality, optimize=True)


def readings(allsky):
    out = {}
    try:
        text = (allsky / "tmp/overlaydebug.txt").read_text(errors="replace")
    except OSError:
        return out
    for line in text.splitlines():
        key, _, value = line.partition(" ")
        if key in READINGS and value.strip():
            name, kind = READINGS[key]
            try:
                out[name] = kind(value.strip())
            except ValueError:
                pass
    return out


def pictures(allsky, since, until):
    """Saved pictures, oldest first, as (datetime, path). A folder runs from one morning to the next."""
    out = []
    for back in range(HOURS // 24 + 1, -1, -1):
        folder = allsky / "images" / (until - timedelta(days=back)).strftime("%Y%m%d")
        if not folder.is_dir():
            continue
        for p in folder.iterdir():
            m = re.fullmatch(r"image-(\d{14})\.(?:jpe?g|png)", p.name)
            if m:
                t = datetime.strptime(m[1], "%Y%m%d%H%M%S")
                if since <= t <= until:
                    out.append((t, p))
    return sorted(out)


def update_frames(pics, folder):
    """The first picture of each quarter hour."""
    slots = {}
    for t, p in pics:
        slots.setdefault(t.replace(minute=t.minute - t.minute % STEP, second=0), (t, p))
    names = {}
    for t, p in slots.values():
        dst = folder / f"{t:%Y%m%d%H%M%S}.jpg"
        if not dst.exists():
            try:
                shrink(p, dst, (1280, 1280), 72)
            except (OSError, SyntaxError) as e:
                print(f"skipped {p.name}: {e}", file=sys.stderr)
                continue
        names[dst.name] = dst.stem
    for old in folder.glob("*.jpg"):
        if old.name not in names:
            old.unlink()
    return sorted(names.values())


def update_strip(pics, data):
    """Slide the strip left and add the columns that are new. strip.png is the exact working copy."""
    now = pics[-1][0].replace(second=0)
    work, note = data / "strip.png", data / "strip.txt"
    strip, last = Image.new("RGB", (MINUTES, STRIP_H)), None
    try:
        was = datetime.strptime(note.read_text().strip(), "%Y%m%d%H%M")
        shift = int((now - was).total_seconds() // 60)
        if 0 <= shift < 5:
            return was
        if shift < MINUTES:
            with Image.open(work) as old:
                if old.size == strip.size:
                    strip.paste(old.convert("RGB"), (-shift, 0))
                    last = was
    except (OSError, ValueError):
        pass
    x0 = None
    for t, p in pics:
        if last and t.replace(second=0) <= last:
            continue
        x = MINUTES - 1 - int((now - t.replace(second=0)).total_seconds() // 60)
        try:
            with Image.open(p) as im:
                im.draft("RGB", (im.width // 4, im.height // 4))
                im = im.convert("RGB")
                mid = im.width // 2
                col = im.crop((mid - 2, 0, mid + 2, im.height)).resize((1, STRIP_H), Image.BOX)
        except (OSError, SyntaxError):
            continue
        # bridge the minutes since the previous picture, unless the camera was off
        start = MINUTES - 1 - int((now - last).total_seconds() // 60) + 1 if last and x0 is None else (x0 or x - 1) + 1
        start = start if x - start < 10 else x
        strip.paste(col.resize((max(1, x - start + 1), STRIP_H)), (max(0, start), 0))
        x0 = x
    save(strip, work, format="PNG")
    save(strip, data / "strip.jpg", format="JPEG", quality=82, optimize=True)
    save_text(now.strftime("%Y%m%d%H%M"), note)
    return now


def update_nights(web, folder):
    out, keep = [], set()
    for k in sorted((web / "keograms").glob("keogram-*.jpg")):
        m = re.fullmatch(r"keogram-(\d{8})\.jpg", k.name)
        if not m:
            continue
        d = m[1]
        trails, video = web / f"startrails/startrails-{d}.jpg", web / f"videos/allsky-{d}.mp4"
        strip, full, st = (folder / f"{n}-{d}.jpg" for n in ("strip", "keogram", "startrails"))
        try:
            if not strip.exists():
                with Image.open(k) as im:
                    im = im.convert("RGB")
                    # leave out the hours and date Allsky prints along the bottom
                    band = im.crop((0, int(im.height * .1), im.width, int(im.height * .72)))
                    save(band.resize((1440, 90), Image.BOX), strip, format="JPEG", quality=80)
            if not full.exists():
                shrink(k, full, (1200, 1200))
            if trails.exists() and not st.exists():
                shrink(trails, st, (1200, 1200))
        except (OSError, SyntaxError) as e:
            print(f"skipped {k.name}: {e}", file=sys.stderr)
            continue
        keep |= {strip.name, full.name, st.name}
        out.append({"d": d, "startrails": st.exists(), "video": video.exists()})
    if folder.is_dir():
        for old in folder.glob("*.jpg"):
            if old.name not in keep:
                old.unlink()
    return out


def main():
    ap = argparse.ArgumentParser(description="Prepare the camera page's data from Allsky's files.")
    ap.add_argument("--allsky", type=Path, default=Path.home() / "allsky", help="Allsky folder")
    ap.add_argument("--site", type=Path, required=True, help="folder the page is installed in")
    a = ap.parse_args()
    data = a.site / "data"
    data.mkdir(parents=True, exist_ok=True)
    (data / "frames").mkdir(exist_ok=True)

    lock = open(data / ".lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return  # the previous run is still busy

    live = a.allsky / "tmp/image.jpg"
    link = data / "live.jpg"
    if not link.is_symlink() or os.readlink(link) != str(live):
        link.unlink(missing_ok=True)
        link.symlink_to(live)

    status = {"updated": int(time.time() * 1000)}
    newest = datetime.now()
    try:
        taken = live.stat().st_mtime
        with Image.open(live) as im:
            status["image"] = {"t": int(taken * 1000), "w": im.width, "h": im.height}
        newest = datetime.fromtimestamp(taken)
    except OSError as e:
        print(f"no live picture: {e}", file=sys.stderr)
    status["camera"] = readings(a.allsky)

    pics = pictures(a.allsky, newest - timedelta(hours=HOURS), newest + timedelta(minutes=2))
    if pics:
        status["frames"] = update_frames(pics, data / "frames")
        status["strip"] = update_strip(pics, data).strftime("%Y%m%d%H%M")
    status["nights"] = update_nights(a.allsky / "html/allsky", data / "nights")
    try:
        found = json.loads((data / "meteors/meteors.json").read_text())["found"]
        status["meteors"] = [{k: m[k] for k in ("t", "f", "x", "y")} for m in found]
    except (OSError, ValueError, KeyError):
        pass
    save_text(json.dumps(status, separators=(",", ":")), data / "status.json")


if __name__ == "__main__":
    main()
