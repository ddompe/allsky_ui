#!/usr/bin/env python3
"""Look for meteors in the pictures Allsky saved at night, and keep the ones that look like it.

Allsky's own meteor module only counts lines; it does not keep a picture. This one compares every
picture with the ones just before and after it. A meteor is a thin straight streak that is there once.
Most satellites and planes go on along the same line in the next picture, a cloud is neither thin nor
straight, and a tree is always there. A plane near the edge or a satellite coming out of the Earth's
shadow still gets through, so the page does not claim that these are all meteors.

Needs numpy and OpenCV: run it with Allsky's own Python, ~/allsky/venv/bin/python3.
"""
import argparse
import fcntl
import json
import math
import os
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

import cv2
import numpy as np

W = 1920                    # sizes below are for a picture this wide; others are scaled to it
MIN_LENGTH = 40             # pixels, or
MIN_BRIGHT = 34             # pixels for a streak that stands out strongly
MAX_LINES = 6               # more streaks than this in one picture is cloud
GAP = timedelta(minutes=4)  # neighbours further apart than this are not compared


def read(path):
    im = cv2.imread(str(path))
    if im is None:
        return None
    if im.shape[1] != W:
        im = cv2.resize(im, (W, round(im.shape[0] * W / im.shape[1])), interpolation=cv2.INTER_AREA)
    return im


def lift():
    """Allsky's own night stretch, 10 at 10%. The limits below were set on pictures that had it."""
    v = 1 / (1 + np.exp(-10 * (np.arange(256) / 255 - .1)))
    return np.round((v - v[0]) / (v[-1] - v[0]) * 255).astype(np.uint8)


def is_dim(paths):
    """Were these pictures saved without the stretch? They are then about a third as bright."""
    some = [read(p) for p in paths[::max(1, len(paths) // 9)]]
    some = [max(cv2.mean(im)[:3]) / 255 for im in some if im is not None]
    return bool(some) and float(np.median(some)) < .4


def flat(im):
    """Brightness with the sky glow taken out."""
    g = im.max(axis=2).astype(np.float32)
    small = cv2.resize(g, None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA)
    glow = cv2.resize(cv2.medianBlur(small.astype(np.uint8), 9).astype(np.float32), (g.shape[1], g.shape[0]))
    return cv2.GaussianBlur(g - glow, (0, 0), 1.1)


def stamps(shape):
    """Allsky prints text, a logo and a compass in the corners."""
    h, w = shape
    m = np.full((h, w), 255, np.uint8)
    m[:170, :430] = 0
    m[h - 120:, :260] = 0
    m[h - 140:, w - 150:] = 0
    m[:100, w - 400:] = 0
    return m


def leaves(others):
    """Where the picture is busy all the time: trees and buildings, unlike a few scattered stars."""
    calmest = np.min(others, axis=0)
    rough = (np.abs(calmest - cv2.blur(calmest, (15, 15))) > 9).astype(np.float32)
    busy = (cv2.blur(rough, (41, 41)) > .22).astype(np.uint8)
    return cv2.dilate(busy, np.ones((9, 9), np.uint8), iterations=8)


def streaks(raw, cur, others, mask):
    """Straight thin things in cur that are in none of the others: (x1, y1, x2, y2, length, strength)."""
    k = np.ones((5, 5), np.uint8)
    base = np.max([cv2.dilate(o, k) for o in others], axis=0)  # stars drift a few pixels between pictures
    d = cur - base
    d[mask == 0] = 0
    ok = d[::4, ::4][mask[::4, ::4] > 0]
    noise = 1.4826 * float(np.median(np.abs(ok - np.median(ok)))) + .5
    glare = cv2.dilate((cv2.blur(raw.min(axis=2), (25, 25)) > 235).astype(np.uint8), np.ones((9, 9), np.uint8), iterations=20)
    d[leaves(others) > 0] = 0
    d[glare > 0] = 0  # the Moon, and the reflections around it
    hot = (d > max(7., 4.5 * noise)).astype(np.uint8)
    if hot.mean() > .004:  # moonlit cloud on the move
        return []
    hot = cv2.morphologyEx(hot, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(hot, connectivity=8)
    keep = np.zeros_like(hot)
    for i in np.nonzero(stat[1:, cv2.CC_STAT_AREA] >= 6)[0] + 1:
        x, y, w, h, _ = stat[i]
        keep[y:y + h, x:x + w] |= (lab[y:y + h, x:x + w] == i).astype(np.uint8)
    found = []
    lines = cv2.HoughLinesP(keep * 255, 1, np.pi / 360, 22, minLineLength=MIN_BRIGHT, maxLineGap=6)
    for x1, y1, x2, y2 in sorted(np.reshape(lines if lines is not None else [], (-1, 4)).tolist(), key=lambda q: -math.hypot(q[2] - q[0], q[3] - q[1])):
        length = math.hypot(x2 - x1, y2 - y1)
        if any(aligned((x1, y1, x2, y2), f, 14) for f in found):
            continue
        t = np.linspace(0, 1, int(length))
        nx, ny = -(y2 - y1) / length, (x2 - x1) / length

        def along(off):
            xs = np.clip(x1 + (x2 - x1) * t + nx * off, 0, d.shape[1] - 1).astype(int)
            ys = np.clip(y1 + (y2 - y1) * t + ny * off, 0, d.shape[0] - 1).astype(int)
            return cur[ys, xs]
        mid = np.max([along(o) for o in (-1, 0, 1)], axis=0)
        side = np.maximum(along(-5), along(5))  # a trail is 2 to 4 pixels wide, the edge of a cloud is not
        filled, thin = float((mid - side > 2 * noise).mean()), float(np.median(mid - side))
        if filled > .8 and thin > (4.5 if length >= MIN_LENGTH else 12) * noise and calm(d, (x1, y1, x2, y2), noise):
            found.append((x1, y1, x2, y2, length, thin / noise))
    return found


def calm(d, s, noise):
    """Is the sky beside the streak quiet? Moving cloud and leaves are not."""
    x1, y1, x2, y2 = s
    X0, X1 = max(0, min(x1, x2) - 45), min(d.shape[1], max(x1, x2) + 45)
    Y0, Y1 = max(0, min(y1, y2) - 45), min(d.shape[0], max(y1, y2) + 45)
    near = np.zeros((Y1 - Y0, X1 - X0), np.uint8)
    cv2.line(near, (x1 - X0, y1 - Y0), (x2 - X0, y2 - Y0), 1, 17)
    around = d[Y0:Y1, X0:X1][near == 0]
    return float((around > 3 * noise).mean()) < .012 and float(np.percentile(around, 95)) < 2.5 * noise


def aligned(a, b, tol):
    """Do both ends of a lie on the endless line through b?"""
    dx, dy = b[2] - b[0], b[3] - b[1]
    n = math.hypot(dx, dy)
    return all(abs((x - b[0]) * dy - (y - b[1]) * dx) / n < tol for x, y in ((a[0], a[1]), (a[2], a[3])))


def goes_on(s, before, after, mask):
    """Is there more of this track, further along the same line, in the picture before or after?"""
    x1, y1, x2, y2, length, _ = s
    ux, uy = (x2 - x1) / length, (y2 - y1) / length
    for pic, ref in (before, after):
        d = pic - ref
        d[mask == 0] = 0
        noise = 1.4826 * float(np.median(np.abs(d[::4, ::4]))) + .5
        for sx, sy, vx, vy in ((x2, y2, ux, uy), (x1, y1, -ux, -uy)):
            r = np.arange(6, 520)
            best = 0
            for tilt in np.radians(np.arange(-6, 6.1, 1.)):  # the lens bends long tracks
                c, q = math.cos(tilt), math.sin(tilt)
                xs, ys = (sx + r * (vx * c - vy * q)).astype(int), (sy + r * (vx * q + vy * c)).astype(int)
                on = (xs >= 1) & (ys >= 1) & (xs < d.shape[1] - 1) & (ys < d.shape[0] - 1)
                if on.sum() < 30:
                    continue
                v = np.max([d[ys[on] + j, xs[on] + i] for i, j in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1))], axis=0)
                run = np.convolve((v > 3.2 * noise).astype(float), np.ones(30) / 30, "valid")
                best = max(best, float(run.max()))
            if best > .72:
                return True
    return False


def night_pictures(folder):
    out = []
    for p in folder.iterdir():
        m = re.fullmatch(r"image-(\d{14})\.(?:jpe?g|png)", p.name)
        if m:
            out.append((datetime.strptime(m[1], "%Y%m%d%H%M%S"), p))
    return sorted(out)


def sun_alt(t, lat, lon, tz):
    d = (t - datetime(2000, 1, 1, 12)).total_seconds() / 86400 - tz / 24
    g = math.radians(357.529 + .98560028 * d)
    q = math.radians(280.459 + .98564736 * d + 1.915 * math.sin(g) + .02 * math.sin(2 * g))
    e = math.radians(23.436)
    ra, de = math.atan2(math.cos(e) * math.sin(q), math.cos(q)), math.asin(math.sin(e) * math.sin(q))
    ha = math.radians(280.46061837 + 360.98564736629 * d + lon) - ra
    la = math.radians(lat)
    return math.degrees(math.asin(math.sin(la) * math.sin(de) + math.cos(la) * math.cos(de) * math.cos(ha)))


def search(pics, where, report):
    """Go through the pictures in order; report(t, path, image, streak) for each that passes."""
    dark = [(t, p) for t, p in pics if sun_alt(t, *where) < -14]
    curve = lift() if is_dim([p for _, p in dark]) else None
    cache = {}

    def get(i):
        if i not in cache:
            im = read(dark[i][1])
            if im is not None and curve is not None:
                im = cv2.LUT(im, curve)
            cache[i] = None if im is None else (im, flat(im))
            for old in [j for j in cache if j < i - 4]:
                del cache[old]
        return cache[i]
    for i in range(1, len(dark) - 1):
        near = [j for j in (i - 2, i - 1, i + 1, i + 2) if 0 <= j < len(dark) and abs(dark[j][0] - dark[i][0]) < GAP]
        if i - 1 not in near or i + 1 not in near:
            continue
        me, others = get(i), {j: get(j) for j in near}
        if me is None or any(v is None or v[1].shape != me[1].shape for v in others.values()):
            continue
        mask = stamps(me[1].shape)
        found = streaks(me[0], me[1], [v[1] for v in others.values()], mask)
        if not found or len(found) > MAX_LINES:
            continue
        k = np.ones((5, 5), np.uint8)
        still = cv2.dilate(me[1], k)
        rest = lambda a: np.maximum(still, cv2.dilate(others[a][1], k)) if a in others else still  # noqa: E731
        before, after = (others[i - 1][1], rest(i + 1)), (others[i + 1][1], rest(i - 1))
        for s in found:
            if not goes_on(s, before, after, mask):
                report(dark[i][0], dark[i][1], me[0], s)


def main():
    ap = argparse.ArgumentParser(description="Keep pictures of possible meteors.")
    ap.add_argument("--allsky", type=Path, default=Path.home() / "allsky")
    ap.add_argument("--site", type=Path, required=True)
    ap.add_argument("--keep", type=int, default=60, help="how many to keep")
    a = ap.parse_args()
    cv2.setNumThreads(1)  # leave the Pi to the camera
    settings = (a.site / "site.js").read_text()
    where = [float(re.search(rf"\b{k}: (-?[\d.]+)", settings)[1]) for k in ("lat", "lon", "tz")]
    out = a.site / "data/meteors"
    out.mkdir(parents=True, exist_ok=True)
    lock = open(out / ".lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return
    book = out / "meteors.json"
    try:
        log = json.loads(book.read_text())
    except (OSError, ValueError):
        log = {"until": "0", "found": []}

    def write():
        log["found"] = sorted(log["found"], key=lambda m: m["t"])[-a.keep:]
        tmp = out / ".meteors.json"
        tmp.write_text(json.dumps(log, separators=(",", ":")))
        os.replace(tmp, book)
        names = {m["f"] for m in log["found"]}
        for old in out.glob("*.jpg"):
            if old.stem not in names:
                old.unlink()

    def report(t, path, im, s):
        x1, y1, x2, y2, length, strength = s
        stamp = f"{t:%Y%m%d%H%M%S}"
        name = f"{stamp}-{sum(m['t'] == stamp for m in log['found']) + 1}"
        h, w = im.shape[:2]
        half = min(h // 2, max(150, int(length * .8)))  # a 3:2 window around the streak
        cx = min(max((x1 + x2) // 2, half * 3 // 2), w - half * 3 // 2)
        cy = min(max((y1 + y2) // 2, half), h - half)
        crop = im[max(0, cy - half):cy + half, max(0, cx - half * 3 // 2):cx + half * 3 // 2]
        crop = cv2.resize(crop, (900, 600), interpolation=cv2.INTER_AREA if half > 300 else cv2.INTER_CUBIC)
        cv2.imwrite(str(out / f"{name}.jpg"), crop, [cv2.IMWRITE_JPEG_QUALITY, 82])
        log["found"].append({"t": stamp, "f": name, "x": (x1 + x2) / 2 / w, "y": (y1 + y2) / 2 / h, "len": round(length), "strength": round(strength, 1)})

    for folder in sorted(p for p in (a.allsky / "images").iterdir() if re.fullmatch(r"\d{8}", p.name)):
        pics = night_pictures(folder)
        if not pics or f"{pics[-1][0]:%Y%m%d%H%M%S}" <= log["until"]:
            continue
        first = next(i for i, (t, _) in enumerate(pics) if f"{t:%Y%m%d%H%M%S}" > log["until"])
        # two pictures of overlap on each side: a picture is judged once its next two exist
        window = pics[max(0, first - 2):]
        done = {m["t"] for m in log["found"]}
        search(window, where, lambda t, p, im, s: f"{t:%Y%m%d%H%M%S}" in done or report(t, p, im, s))
        old_night = datetime.now() - pics[-1][0] > timedelta(minutes=20)
        last = pics[-1] if old_night else pics[max(0, len(pics) - 3)]
        log["until"] = max(log["until"], f"{last[0]:%Y%m%d%H%M%S}")
        write()
        print(folder.name, len(window), "pictures,", len(log["found"]), "kept", file=sys.stderr)


if __name__ == "__main__":
    main()
