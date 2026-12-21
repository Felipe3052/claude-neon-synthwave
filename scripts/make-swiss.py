"""Draws a Swiss panorama into scene/backdrop.svg: Eiger, Moench and Jungfrau as
seen from the north, at dusk, stylised in the scene's own neon palette.

The skyline is the real one (bern-skyline.json). The wall under it is computed: a
surface with ribs and gullies fanning out from every summit, lit from the sun and
traced into a few tones, with bare rock along the ribs and the Eiger's north face as
one dark wall. The last light sits on the summits, the feet lie in blue. In front: a
nearer ridge, the pre-Alps, evening fog and dark hills with firs.

Everything is seeded, so a run always draws the same picture, and static: plain paths
and gradients with no filter or mask.

Run: python scripts/make-swiss.py   (then scripts/build-scene.py)
To go back to the generated ranges: python scripts/make-mountains.py
"""
import json
import math
import random
import re
import sys
from pathlib import Path

HORIZON = 472
BASE = 482  # below the horizon, where the floor covers the closing edge
SUN_X = 1640
STEP = 8

# The front wall. Peaks are marked: they get a shadow flank and rock ribs.
# The skyline as seen from Bern, its proportions traced from a photo of that view:
# far off, the Alps are a long white wall with small serrations, the summits only
# a little above it. Left to right: the sharp Schreckhorn, the broad Eiger, the
# pointed Moench, the Jungfrau highest, then a long serrated ridge (Gletscherhorn,
# Ebnefluh, Breithorn) that here falls away into the valley the sun sits in.
MAIN = [
    (0, 92), (70, 110), (110, 128), (150, 156),
    (170, 206, 'Schreckhorn'), (190, 170), (220, 138), (275, 150), (335, 162),
    (395, 186), (440, 212), (485, 230, 'Eiger'), (530, 206), (580, 190),
    (625, 198), (665, 220), (700, 244, 'Moench'), (740, 214), (790, 172),
    (850, 156), (895, 164), (940, 196), (985, 214), (1030, 238),
    (1075, 254, 'Jungfrau'), (1110, 234), (1145, 196), (1190, 188), (1235, 196),
    (1280, 186), (1320, 200), (1360, 178), (1400, 168), (1440, 182),
    (1480, 150), (1520, 128), (1560, 96), (1600, 62),
    # valley for the sun
    (1640, 40), (1690, 32), (1740, 50), (1790, 86), (1840, 118), (1880, 132), (1920, 124),
]

# In front of the high Alps: the darker pre-Alps (Stockhorn chain), with streaks of snow.
FORE = [
    (0, 58), (120, 76), (260, 92), (380, 104), (470, 98), (560, 112), (650, 106),
    (760, 116), (870, 108), (980, 112), (1080, 98), (1180, 102), (1290, 88),
    (1390, 80), (1480, 66), (1560, 44), (1620, 20), (1700, 16), (1780, 30),
    (1860, 52), (1920, 60),
]

FAR = [
    (0, 120), (200, 150), (400, 196), (600, 210), (800, 224), (1000, 230),
    (1200, 222), (1400, 196), (1520, 150), (1600, 80), (1650, 30), (1720, 30),
    (1800, 104), (1920, 120),
]


def roughen(keys, seed, rough, step=STEP):
    """Key points joined by jagged lines: each span gets a midpoint displacement
    scaled to its length. Returns points, and the indices of the marked peaks."""
    rng = random.Random(seed)
    out, peaks = [keys[0][:2]], []
    for k0, k1 in zip(keys, keys[1:]):
        (x0, y0), (x1, y1) = k0[:2], k1[:2]
        n = max(1, round((x1 - x0) / step))
        size = 1
        while size < n:
            size *= 2
        h = [0.0] * (size + 1)
        span, amp = size, (x1 - x0) * rough
        while span > 1:
            half = span // 2
            for i in range(half, size, span):
                h[i] = (h[i - half] + h[i + half]) / 2 + rng.uniform(-amp, amp)
            span, amp = half, amp * 0.55
        for k in range(1, n + 1):
            t = k / n
            out.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + h[round(t * size)]))
        if len(k1) > 2:
            peaks.append(len(out) - 1)
    return out, peaks


def pts(points):
    return ' L'.join(f'{x:.0f},{HORIZON - y:.0f}' for x, y in points)


def body(points):
    return rel([(0, HORIZON - BASE)] + list(points) + [(1920, HORIZON - BASE)], True)


def ridge_line(points):
    return 'M' + pts(points)


def resample(points, step=8.0):
    """The ridge at an even spacing, so the snow line moves at an even pace too."""
    out, k = [], 0
    x = points[0][0]
    while x <= points[-1][0]:
        while points[k + 1][0] < x:
            k += 1
        (x0, y0), (x1, y1) = points[k], points[k + 1]
        t = 0.0 if x1 == x0 else (x - x0) / (x1 - x0)
        out.append((x, y0 + (y1 - y0) * t))
        x += step
    return out


def rel(points, close=False):
    """A line through (x, height) points in whole pixels and relative moves."""
    xy = []
    for x, y in points:
        q = (round(x), round(HORIZON - y))
        if not xy or q != xy[-1]:
            xy.append(q)
    d = ' '.join(f'{bx - ax} {by - ay}' for (ax, ay), (bx, by) in zip(xy, xy[1:])).replace(' -', '-')
    return f'M{xy[0][0]} {xy[0][1]}l{d}' + ('z' if close else '')


def at(points, x):
    """Height of a line at x."""
    if x <= points[0][0]:
        return points[0][1]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * ((x - x0) / (x1 - x0) if x1 != x0 else 0)
    return points[-1][1]


def summits(points, prom):
    """Indices of summits, and of the lowest saddle between each pair: a rise only
    counts once the line has come down (or up) by prom on the way."""
    tops, saddles = [], [0]
    hi = lo = 0
    up = True
    for i, (_, y) in enumerate(points):
        if up:
            if y > points[hi][1]:
                hi = i
            elif y < points[hi][1] - prom:
                tops.append(hi)
                up, lo = False, i
        elif y < points[lo][1]:
            lo = i
        elif y > points[lo][1] + prom:
            saddles.append(lo)
            up, hi = True, i
    saddles.append(len(points) - 1)
    return tops, saddles


def snow(points, seed, lo=108.0, hi=150.0):
    """Snow over most of the wall, down to a ragged snow line with a few glacier
    tongues. Steep rock holds less, so the steepest pitches show darker."""
    rng = random.Random(seed)
    points = resample(points)
    line, out, run = (lo + hi) / 2, [], []
    foot = []

    def close(run):
        if len(run) > 2:
            bs = [b for _, _, b in run]
            bs = [sum(bs[max(0, i - 1):i + 2]) / len(bs[max(0, i - 1):i + 2]) for i in range(len(bs))]
            top = [(x, y) for x, y, _ in run]
            for end, i in ((0, 1), (-1, -2)):
                if 0 < run[end][0] < 1912:
                    bs[end] = run[end][1]
                    bs[i] = (bs[i] + run[i][1]) / 2
            bottom = [(x, b) for (x, _, _), b in zip(reversed(run), reversed(bs))]
            out.append(rel(top + bottom, True))
            foot.extend((x, b) for (x, _, _), b in zip(run, bs))

    tongue, depth = 0, 0.0
    for i, (x, y) in enumerate(points):
        line = min(hi, max(lo, line + rng.uniform(-4, 4)))
        if tongue == 0 and rng.random() < 0.035:
            tongue, depth = rng.randint(3, 5), rng.uniform(14, 26)
        low = line - (depth * math.sin(math.pi * tongue / 6) if tongue else 0)
        tongue = max(0, tongue - 1)
        px, py = points[max(0, i - 1)]
        nx, ny = points[min(len(points) - 1, i + 1)]
        slope = abs(ny - py) / max(1.0, nx - px)
        b = max(low, y - (y - low) / (1 + 1.0 * max(0.0, slope - 0.8)))
        if y > low + 4:
            run.append((x, y, b))
        else:
            close(run)
            run = []
    close(run)
    return ' '.join(out), foot


def hills(seed):
    """Dark foreground hills, and firs standing on them away from the road."""
    rng = random.Random(seed)
    keys, x = [], 0
    while x < 1920:
        dip = 1 - 0.95 * math.exp(-(((x - SUN_X) / 150) ** 2))
        keys.append((x, rng.uniform(24, 74) * dip))
        x += rng.randint(90, 180)
    # the Gurten, Bern's wooded hill, rising at the right edge
    keys = [k for k in keys if k[0] < 1780] + [(1800, 20), (1846, 62), (1886, 96), (1920, 112)]
    points, _ = roughen(keys, seed + 1, 0.04, step=10)
    trees = []
    # Forest in patches, as on the Mittelland hills: a slow wave decides where wood
    # stands, the Gurten is wooded almost throughout, the road stays clear.
    phase = rng.uniform(0, 6.3)
    for x, y in points:
        if 1420 <= x <= 1830:
            continue
        wood = 0.5 + 0.5 * math.sin(x / 97.0 + phase) * math.sin(x / 241.0 + 1.3 * phase)
        chance = 0.9 if x > 1830 else 0.08 + 0.55 * wood
        if rng.random() >= chance:
            continue
        for _ in range(rng.randint(1, 3 if wood > 0.5 else 2)):
            tx = x + rng.uniform(-6, 6)
            base = HORIZON - y + 3
            if rng.random() < 0.14 and x < 1420:
                trees.append(broadleaf(rng, tx, base, rng.uniform(11, 20)))
            else:
                trees.append(spruce(rng, tx, base, rng.uniform(13, 32)))
    return points, ' '.join(trees)


def spruce(rng, x, base, h):
    """A spruce in silhouette: a short trunk, tiers of branches that reach out and
    droop at the tips, narrowing to a thin leader at the top. Each side is drawn on
    its own, so the tree is never quite symmetric."""
    w = h * rng.uniform(0.26, 0.33)
    tiers = max(4, int(h / 5.0))
    trunk = max(1.0, h * 0.05)
    crown = base - h * 0.08

    def side(sign):
        pts = [(x + sign * trunk, base), (x + sign * trunk, crown)]
        for i in range(tiers):
            t = i / tiers
            y = crown - (h * 0.86) * t
            reach = w * (1 - t) ** 0.95 * rng.uniform(0.8, 1.1)
            step = h * 0.86 / tiers
            pts.append((x + sign * reach, y + step * 0.18))          # drooping tip
            pts.append((x + sign * reach * 0.35, y - step * 0.55))   # back in, next tier
        pts.append((x, base - h))
        return pts

    left = side(-1)
    right = side(1)[::-1]
    return outline(left + right[1:])


def outline(ring):
    """One closed shape in whole pixels and relative moves. Every tree goes into the
    same path, so every shape turns the same way: where two overlap the fill adds up
    instead of cancelling into a hole."""
    ring = [(round(px), round(py)) for px, py in ring]
    area = sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]))
    if area < 0:
        ring = ring[::-1]
    d = [f'M{ring[0][0]} {ring[0][1]}l']
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        if (bx, by) != (ax, ay):
            d.append(f'{bx - ax} {by - ay}')
    return ' '.join(d).replace('l ', 'l').replace(' -', '-') + 'z'


def broadleaf(rng, x, base, h):
    """A rounded deciduous tree as one outline: a short trunk under a crown made of
    a few overlapping lobes, traced around their outer edge."""
    r = h * 0.36
    cy = base - h + r
    lobes = [(x - r * 0.55, cy + r * 0.25, r * 0.7 * rng.uniform(0.9, 1.1)),
             (x + r * 0.5, cy + r * 0.2, r * 0.75 * rng.uniform(0.9, 1.1)),
             (x, cy, r * rng.uniform(0.92, 1.05))]
    cx0 = x
    cy0 = cy + r * 0.15
    ring = []
    for k in range(20):
        ang = 2 * math.pi * k / 20
        dx, dy = math.cos(ang), math.sin(ang)
        # the farthest crossing of this ray with any lobe is the crown's edge
        far = 0.0
        for lx, ly, lr in lobes:
            ox, oy = cx0 - lx, cy0 - ly
            bq = ox * dx + oy * dy
            disc = bq * bq - (ox * ox + oy * oy - lr * lr)
            if disc >= 0:
                far = max(far, -bq + math.sqrt(disc))
        px, py = cx0 + dx * far, cy0 + dy * far
        if py > cy + r * 0.55 and abs(px - x) < 2.5:
            continue
        ring.append((px, py))
    # open the bottom of the crown for the trunk, between the two lowest points near it
    bottom = max(range(len(ring)), key=lambda i: ring[i][1] - abs(ring[i][0] - x))
    ring = ring[bottom + 1:] + ring[:bottom + 1]
    trunk_top = cy + r * 0.6
    ring += [(x + 1, trunk_top), (x + 1, base), (x - 1, base), (x - 1, trunk_top)]
    return outline(ring)


def simplify(points, eps):
    """Ramer-Douglas-Peucker: drop points that lie within eps of the line between kept ones."""
    if len(points) < 3:
        return points
    (x0, y0), (x1, y1) = points[0], points[-1]
    dx, dy = x1 - x0, y1 - y0
    norm = math.hypot(dx, dy) or 1.0
    k, far = 0, -1.0
    for i, (x, y) in enumerate(points[1:-1], 1):
        dist = abs(dy * (x - x0) - dx * (y - y0)) / norm
        if dist > far:
            k, far = i, dist
    if far <= eps:
        return [points[0], points[-1]]
    return simplify(points[:k + 1], eps)[:-1] + simplify(points[k:], eps)


# ---------------------------------------------------------------- relief
# The wall is not drawn shape by shape: a surface is computed for it (each summit a cone
# whose ribs fan out down the fall line, gullies where two cones meet, finer ribs on top),
# lit from the sun, and the tones are traced into outlines.

def noise(seed):
    """Smooth value noise over the plane, 0 to 1, the same for the same seed."""
    cache = {}

    def corner(i, j):
        if (i, j) not in cache:
            cache[i, j] = random.Random((i * 73856093) ^ (j * 19349663) ^ (seed * 83492791)).random()
        return cache[i, j]

    def value(x, y):
        i, j = math.floor(x), math.floor(y)
        u, v = x - i, y - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        a = corner(i, j) + (corner(i + 1, j) - corner(i, j)) * u
        b = corner(i, j + 1) + (corner(i + 1, j + 1) - corner(i, j + 1)) * u
        return a + (b - a) * v
    return value


def relief(points, floor, seed, eiger=None, dx=3.0, dy=2.6, prom=3.0, fine=1.0):
    """Light and rock over the wall between the ridge line and floor. Rows follow the
    ridge, so the shapes end exactly on it. Returns the grid and two fields."""
    n1, n2, n3, n4, n5 = (noise(seed + k) for k in range(5))
    tops, _ = summits(points, prom)
    cones = [points[t] for t in tops]
    cols = int(1920 / dx) + 1
    crest = [at(points, i * dx) for i in range(cols)]
    rows = int(max(c - at(floor, i * dx) for i, c in enumerate(crest)) / dy) + 3

    def surface(x, y):
        wx = x + 16 * (n1(x / 34, y / 30) - 0.5) + 6 * (n1(x / 11 + 9, y / 12) - 0.5)
        best = []
        for cx, cy in cones:
            if abs(cx - x) < 190:
                drop = max(0.0, cy - y)
                fan = (wx - cx) / (0.45 + drop / 60)
                best.append((-0.55 * abs(wx - cx) - 0.25 * drop + 0.12 * cy, fan, cx))
        if not best:
            return 0.0, 0.0, 0.0
        top = max(b[0] for b in best)
        z = w = 0.0
        for h, fan, cx in best:
            if h < top - 14:
                continue
            k = math.exp((h - top) / 4)
            r1 = 1 - abs(2 * n2(fan / 15 + cx, y / 90) - 1)
            r2 = 1 - abs(2 * n3(fan / 6.5 + cx, y / 38) - 1)
            z += k * (h + 15 * r1 + 6.5 * r2 * fine)
            w += k
        _, fan, cx = max(best)
        return z / w + 3.2 * fine * n4(x / 5, y / 6), fan, cx

    light, rock = [], []
    for j in range(rows):
        lit_row, rock_row = [], []
        for i in range(cols):
            x = i * dx
            y = crest[i] - j * dy
            if y < at(floor, x) - dy:
                lit_row.append(-1.0)
                rock_row.append(-1.0)
                continue
            _, fan, cone = surface(x, y)
            gx = (surface(x + 2, y)[0] - surface(x - 2, y)[0]) / 4
            gy = (surface(x, y + 2)[0] - surface(x, y - 2)[0]) / 4
            sun = max(-1.0, min(1.0, (SUN_X - x) / 90))
            lit = (-gx * sun * 0.9 - gy * 0.35 + 0.42) / math.sqrt(1 + gx * gx + gy * gy)
            # rock: ribs that run down the fall line, broken by level ledges of snow
            ribs = n2(fan / 5.5 + cone + 31, y / 34)
            ledge = n5(x / 24, y / 4.6 + x / 55)
            r = 0.95 * ribs + 0.42 * ledge + 0.12 * min(math.hypot(gx, gy), 1.7) + 0.0013 * j * dy - 1.0
            if j < 3:
                r -= 0.12
            if eiger:
                # the Nordwand: one dark wall under the summit, wider to its right, with a few snow bands
                ex, ey = eiger
                d = ey - y
                ragged = 9 * (n1(y / 9, 3.3) - 0.5) + 7 * (n4(x / 7, y / 7) - 0.5)
                if d > 6 and -(3 + d * 0.30) < x - ex + ragged < 4 + d * 0.78:
                    r = max(r, 0.30 - 1.6 * max(0.0, n5(x / 15 + 7, y / 4.4 - x / 38) - 0.55))
                    lit -= 0.5
            lit_row.append(lit)
            rock_row.append(r)
        light.append(lit_row)
        rock.append(rock_row)
    return (dx, dy, crest), light, rock


def trace(grid, field, level, least=16.0, eps=0.7):
    """Outlines around everything above level (marching squares), as one path."""
    dx, dy, crest = grid
    rows, cols = len(field), len(field[0])
    pad = -9.0

    def val(i, j):
        return field[j][i] if 0 <= i < cols and 0 <= j < rows else pad

    def place(i, j):
        i = max(0.0, min(cols - 1.0, i))
        j = max(0.0, j)
        k = min(cols - 2, int(i))
        return i * dx, crest[k] + (crest[k + 1] - crest[k]) * (i - k) - j * dy

    follow = {}

    def cut(i0, j0, i1, j1):
        a, b = val(i0, j0), val(i1, j1)
        t = (level - a) / (b - a)
        return i0 + (i1 - i0) * t, j0 + (j1 - j0) * t

    for j in range(-1, rows):
        for i in range(-1, cols):
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            on = [val(*q) > level for q in c]
            if all(on) or not any(on):
                continue
            ins, outs = [], []
            for k in range(4):
                a, b = c[k], c[(k + 1) % 4]
                if on[k] != on[(k + 1) % 4]:
                    key = (min(a, b), max(a, b))
                    (outs if on[k] else ins).append((key, cut(*key[0], *key[1])))
            if len(outs) == 2 and sum(val(*q) for q in c) / 4 > level:
                ins.reverse()
            for (ka, pa), (kb, pb) in zip(outs, ins):
                follow[ka] = (kb, pa)
    shapes = []
    while follow:
        key = next(iter(follow))
        ring = []
        while key in follow:
            key, q = follow.pop(key)
            ring.append(place(*q))
        area = abs(sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]))) / 2
        if area < least or len(ring) < 4:
            continue
        half = len(ring) // 2
        ring = simplify(ring[:half + 1], eps)[:-1] + simplify(ring[half:] + ring[:1], eps)[:-1]
        if len(ring) > 2:
            shapes.append(rel(ring, True))
    return ''.join(shapes)


def from_peakfinder():
    """The real skyline seen from the Gurten above Bern, from PeakFinder's vector
    export (scripts/bern-skyline.json: the upper envelope of every ridge line, one
    sample per 0.1 degree of azimuth). Azimuth 120.3 (just left of the Wetterhorn)
    to about 154.3 (past the Bluemlisalp) spans the scene; the sun sits in the real
    gap at 149.6 between the Gspaltenhorn and the Bluemlisalp, deepened so the disc
    shows. One degree is about 57 px across and 80 px up: close to the true shape,
    lifted a little so the range does not read as a strip."""
    data = json.loads((Path(__file__).parent / 'bern-skyline.json').read_text(encoding='utf-8'))
    a0, step, deg = data['azimuth_start'], data['azimuth_step'], data['elevation_deg']
    left, sun_az = 120.3, 149.6
    per_deg = SUN_X / (sun_az - left)

    def x_of(az):
        return (az - left) * per_deg

    # a light smoothing over three samples (0.3 degrees) takes out the sub-pixel jitter
    deg = [(deg[max(0, i - 1)] + 2 * d + deg[min(len(deg) - 1, i + 1)]) / 4 for i, d in enumerate(deg)]

    out = []
    for i, d in enumerate(deg):
        x = x_of(a0 + i * step)
        if -10 <= x <= 1930:
            h = 92 + d * 80
            dip = math.exp(-((x - SUN_X) / 78.0) ** 2)
            out.append((round(x, 1), round(h - (h - 36) * 0.8 * dip, 1)))
    out = simplify(out, 0.7)
    peaks = []
    for name, az in data['peaks_azimuth'].items():
        if name in ('Niesen', 'Stockhorn', 'Breithorn'):
            continue
        x = x_of(az)
        near = [k for k, (px, _) in enumerate(out) if abs(px - x) < 0.7 * per_deg]
        if near:
            peaks.append(max(near, key=lambda k: out[k][1]))
    return out, sorted(set(peaks))


main, peaks = from_peakfinder()
far, _ = roughen(FAR, 5, 0.04, step=12)
fore, _ = roughen(FORE, 17, 0.03, step=10)
near, firs = hills(42)
eiger = max((q for q in main if 570 < q[0] < 650), key=lambda q: q[1])[0]

# A nearer ridge of rock and snow between the high wall and the pre-Alps: the overlap
# is what reads as distance.
MID = [
    (0, 66), (90, 96), (170, 132), (240, 104), (330, 126), (420, 158), (500, 118), (590, 100),
    (680, 138), (760, 170), (830, 128), (920, 108), (1000, 150), (1090, 178), (1160, 134),
    (1250, 112), (1330, 142), (1400, 118), (1470, 92), (1560, 48), (1640, 18), (1720, 16),
    (1800, 46), (1870, 70), (1920, 74),
]
mid, _ = roughen([(x, 34 + (h - 34) * 0.7) for x, h in MID], 23, 0.07, step=16)
grid, light, rock = relief(main, [(x, h - 8) for x, h in mid], 31, (eiger, at(main, eiger)))
lit_main, high_main, rock_main = trace(grid, light, 0.36), trace(grid, light, 0.74), trace(grid, rock, 0.0)
grid_mid, light_mid, _ = relief(mid, [(x, h - 8) for x, h in fore], 77, dx=5.0, dy=4.0, prom=6.0, fine=0.5)
dim_main = trace(grid, light, 0.12, 90.0, 1.5)
lit_mid = trace(grid_mid, light_mid, 0.5, 40.0, 1.0)
print('eiger', eiger, 'chars', len(lit_main), len(high_main), len(rock_main), len(lit_mid))

DEFS = """    <!-- Mountains: the Bernese Alps from Bern at dusk, the pre-Alps, fog, hills and firs -->
    <linearGradient id="mtnFar" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#4a2c86" />
      <stop offset="100%" stop-color="#21134a" />
    </linearGradient>
    <linearGradient id="mtnMid" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#3a1f6a" />
      <stop offset="100%" stop-color="#160c33" />
    </linearGradient>
    <linearGradient id="mtnFore" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#2b1a5c" />
      <stop offset="100%" stop-color="#140c30" />
    </linearGradient>
    <linearGradient id="mtnNear" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#100822" />
      <stop offset="100%" stop-color="#06040d" />
    </linearGradient>
    <!-- Alpenglow: the last light catches the summits, the feet already lie in blue -->
    <linearGradient id="alpenglow" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="430">
      <stop offset="0%" stop-color="#ffabb8" />
      <stop offset="35%" stop-color="#ee9fd0" />
      <stop offset="65%" stop-color="#8f78d2" />
      <stop offset="100%" stop-color="#6a4fa8" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="snowShade" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="440">
      <stop offset="0%" stop-color="#8558b8" />
      <stop offset="60%" stop-color="#46389a" />
      <stop offset="100%" stop-color="#2b1a5c" />
    </linearGradient>
    <linearGradient id="rock" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="430">
      <stop offset="0%" stop-color="#4a2068" stop-opacity="0.85" />
      <stop offset="60%" stop-color="#241656" stop-opacity="0.75" />
      <stop offset="100%" stop-color="#241656" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="glint" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="370">
      <stop offset="0%" stop-color="#ffe6d2" stop-opacity="0.8" />
      <stop offset="100%" stop-color="#ffc2ea" stop-opacity="0" />
    </linearGradient>
    <radialGradient id="rimLight" gradientUnits="userSpaceOnUse" cx="1640" cy="330" r="1200">
      <stop offset="0%" stop-color="#fff1dc" />
      <stop offset="30%" stop-color="#ffc2ea" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#c4b5fd" stop-opacity="0.3" />
    </radialGradient>
    <linearGradient id="ridgeFade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1920" y2="0">
      <stop offset="0%" stop-color="#d9b8f5" />
      <stop offset="60%" stop-color="#ffc2ea" />
      <stop offset="74%" stop-color="#ffc2ea" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="fogBand" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#c79bff" stop-opacity="0" />
      <stop offset="55%" stop-color="#e3b2ff" stop-opacity="0.35" />
      <stop offset="100%" stop-color="#ff6ec7" stop-opacity="0.12" />
    </linearGradient>
"""

BODY = f"""  <!-- Far range: none, from Bern nothing shows above the high Alps -->
  <!-- The high Alps from Bern: Schreckhorn, Eiger, Moench, Jungfrau and the ridge beyond -->
  <path d="{body(main)}" fill="url(#snowShade)" />
  <path d="{dim_main}" fill="url(#alpenglow)" fill-rule="evenodd" opacity="0.3" />
  <path d="{lit_main}" fill="url(#alpenglow)" fill-rule="evenodd" />
  <path d="{high_main}" fill="url(#glint)" fill-rule="evenodd" />
  <path d="{rock_main}" fill="url(#rock)" fill-rule="evenodd" />
  <path d="{rel(main)}" fill="none" stroke="url(#rimLight)" stroke-width="1.2" />
  <!-- Haze in the valleys, then the nearer ridge -->
  <rect x="0" y="330" width="1920" height="150" fill="url(#fogBand)" opacity="0.8" />
  <path d="{body(mid)}" fill="url(#mtnFar)" />
  <path d="{lit_mid}" fill="#a884dc" fill-rule="evenodd" opacity="0.3" />
  <path d="{rel(mid)}" fill="none" stroke="url(#ridgeFade)" stroke-width="1" opacity="0.55" />
  <!-- Pre-Alps in front, darker, with streaks of snow -->
  <rect x="0" y="300" width="1920" height="180" fill="url(#fogBand)" opacity="0.7" />
  <path d="{body(fore)}" fill="url(#mtnFore)" />
  <path d="{snow(fore, 23, 84.0, 96.0)[0]}" fill="url(#alpenglow)" opacity="0.28" />
  <path d="{rel(fore)}" fill="none" stroke="url(#ridgeFade)" stroke-width="1" opacity="0.45" />
  <!-- Evening fog at the foot of the mountains -->
  <rect x="0" y="392" width="1920" height="84" fill="url(#fogBand)" />
  <!-- Foothills and firs -->
  <path d="{body(near)}" fill="url(#mtnNear)" />
  <path d="{firs}" fill="#06040d" />
"""


def run():
    svg = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent / 'scene' / 'backdrop.svg')
    s = svg.read_text(encoding='utf-8')
    s, n = re.subn(r'    <!-- Mountains[^\n]*-->\n.*?(?=\n    <!-- Floor)', DEFS.rstrip('\n'), s, count=1, flags=re.S)
    assert n == 1, 'mountain gradients not found'
    s, n = re.subn(r'  <!-- Far range.*?(?=  <!-- Horizon laser line -->)', BODY + '\n', s, count=1, flags=re.S)
    assert n == 1, 'mountain ranges not found'
    svg.write_text(s, encoding='utf-8')
    print(f'wrote {svg}')


run()
