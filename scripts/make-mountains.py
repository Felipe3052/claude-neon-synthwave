"""Draws the backdrop's three mountain ranges into scene/backdrop.svg.

The ridges come from midpoint displacement with a fixed seed, so a run always
draws the same mountains. Three layers give depth: a hazy far range, a darker
middle range and sharp foothills. A valley keeps the sun (x 1640) in view.
Each ridge is lit from the sun: its rim stroke runs pink near the sun and
fades to a dim cyan away from it. Everything is static, plain paths and
gradients with no filter or mask, so it costs nothing per frame.

Run: python scripts/make-mountains.py   (then scripts/build-scene.py)
"""
import math
import random
import re
import sys
from pathlib import Path

HORIZON = 472
BASE = 482  # below the horizon, where the floor covers the closing edge
SUN_X = 1640
WIDTH = 1920


def ridge(seed, peak, rough, valley_depth, valley_width, step=10, lift=0.0, shape=1.0):
    """Heights above the horizon for x = 0, step, ..., WIDTH."""
    rng = random.Random(seed)
    n = 1
    while n * step < WIDTH:
        n *= 2
    h = [0.0] * (n + 1)
    h[0], h[n] = rng.uniform(0.4, 0.8), rng.uniform(0.4, 0.8)
    size, amp = n, 1.0
    while size > 1:
        half = size // 2
        for i in range(half, n, size):
            h[i] = (h[i - half] + h[i + half]) / 2 + rng.uniform(-amp, amp)
        size, amp = half, amp * rough
    lo, hi = min(h), max(h)
    out = []
    for i in range(0, WIDTH // step + 1):
        x = i * step
        v = (h[i] - lo) / (hi - lo)
        v = lift + (1 - lift) * v ** shape
        dip = 1 - valley_depth * math.exp(-(((x - SUN_X) / valley_width) ** 2))
        out.append((x, peak * v * dip))
    return out


def path(points):
    d = f'M0,{BASE} ' + ' '.join(f'L{x},{HORIZON - y:.0f}' for x, y in points)
    return d + f' L{WIDTH},{BASE} Z'


def line(points):
    return 'M' + ' L'.join(f'{x},{HORIZON - y:.0f}' for x, y in points)


def facets(points, window):
    """Sun-lit rock faces: from each peak, the slope that faces the sun, down to its
    valley, closed through a point lower down the mountain."""
    ys = [y for _, y in points]
    out = []
    for i, (x, y) in enumerate(points):
        lo, hi = max(0, i - window), min(len(points), i + window + 1)
        if y < 70 or y < max(ys[lo:hi]):
            continue
        side = 1 if x < SUN_X else -1
        j, path_pts = i, []
        while 0 <= j + side < len(points) and (ys[j + side] <= ys[j] or len(path_pts) < 2):
            j += side
            path_pts.append(points[j])
            if len(path_pts) > window * 2:
                break
        if len(path_pts) < 3:
            continue
        vx, vy = path_pts[-1]
        inner = (x + (vx - x) * 0.2, vy * 0.35)
        pts = [(x, y)] + path_pts + [inner]
        out.append('M' + ' L'.join(f'{px:.0f},{HORIZON - py:.0f}' for px, py in pts) + ' Z')
    return ' '.join(out)


far = ridge(seed=7, peak=290, rough=0.5, valley_depth=0.8, valley_width=230, lift=0.08, shape=1.7)
mid = ridge(seed=21, peak=170, rough=0.52, valley_depth=0.88, valley_width=180, lift=0.06, shape=1.6)
near = ridge(seed=42, peak=62, rough=0.6, valley_depth=0.9, valley_width=130, step=8, shape=1.3)

DEFS = """    <!-- Mountains: three ranges, hazier with distance, rim-lit by the sun -->
    <linearGradient id="mtnFar" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#3d2275" />
      <stop offset="60%" stop-color="#26144d" />
      <stop offset="100%" stop-color="#1a0f38" />
    </linearGradient>
    <linearGradient id="mtnMid" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#241243" />
      <stop offset="100%" stop-color="#110a26" />
    </linearGradient>
    <linearGradient id="mtnNear" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#140b2a" />
      <stop offset="100%" stop-color="#07050f" />
    </linearGradient>
    <radialGradient id="rimLight" gradientUnits="userSpaceOnUse" cx="1640" cy="360" r="1100">
      <stop offset="0%" stop-color="#ff8ad8" />
      <stop offset="22%" stop-color="#ff4da6" />
      <stop offset="50%" stop-color="#22d3ee" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0.18" />
    </radialGradient>
    <radialGradient id="faceLight" gradientUnits="userSpaceOnUse" cx="1640" cy="330" r="1300">
      <stop offset="0%" stop-color="#ff7ad1" stop-opacity="0.42" />
      <stop offset="35%" stop-color="#c084fc" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.1" />
    </radialGradient>
    <linearGradient id="valleyHaze" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ff2e93" stop-opacity="0" />
      <stop offset="100%" stop-color="#ff2e93" stop-opacity="0.16" />
    </linearGradient>
"""

BODY = f"""  <!-- Far range: hazy, its sun-facing slopes lit -->
  <path d="{path(far)}" fill="url(#mtnFar)" />
  <path d="{facets(far, 9)}" fill="url(#faceLight)" />
  <path d="{line(far)}" fill="none" stroke="url(#rimLight)" stroke-width="1.6" opacity="0.75" />
  <!-- Haze between the ranges -->
  <rect x="0" y="330" width="1920" height="150" fill="url(#valleyHaze)" />
  <!-- Middle range -->
  <path d="{path(mid)}" fill="url(#mtnMid)" />
  <path d="{facets(mid, 8)}" fill="url(#faceLight)" opacity="0.8" />
  <path d="{line(mid)}" fill="none" stroke="url(#rimLight)" stroke-width="1.4" opacity="0.85" />
  <!-- Foothills -->
  <path d="{path(near)}" fill="url(#mtnNear)" />
  <path d="{line(near)}" fill="none" stroke="url(#rimLight)" stroke-width="1.1" opacity="0.6" />
"""


def main():
    svg = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent / 'scene' / 'backdrop.svg')
    s = svg.read_text(encoding='utf-8')
    s, n = re.subn(r'    <!-- Mountains[^\n]*-->\n.*?(?=\n    <!-- Floor)', DEFS.rstrip('\n'), s, count=1, flags=re.S)
    assert n == 1, 'mountain gradients not found'
    s, n = re.subn(r'(  <g transform="translate\(680, 0\)">\n  <!-- Distant.*?|  <!-- Far range.*?)(?=  <!-- Horizon laser line -->)', BODY + '\n', s, count=1, flags=re.S)
    assert n == 1, 'mountain ranges not found'
    svg.write_text(s, encoding='utf-8')
    print(f'wrote {svg}')


main()
