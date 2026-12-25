#!/usr/bin/env python3
"""The near half of each street painting, for walking the camera down it (src/lib/painting.ts).

static/img/depth/street-N-near-W.webp is the same painting with everything but the closest walls, bins and paving
faded out, laid over the painting itself and moved a little faster. Nothing is redrawn: it's Leeko's own pixels with
a soft edge. Run from website/: python3 scripts/make-depth.py (needs Pillow and numpy).
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Where the street runs to, and the outline of the sky and far skyline (kept out of the near half). Per cent.
STREETS = {
    1: ((37, 57), [(16, 0), (26, 10), (31, 20), (31, 57), (45, 50), (58, 42), (80, 28), (92, 18), (100, 12), (100, 0)]),
    2: ((62, 57), [(50, 0), (53, 40), (70, 42), (74, 25), (80, 6), (80, 0)]),
    3: ((36, 58), [(22, 0), (27, 20), (30, 57), (50, 48), (62, 36), (76, 27), (90, 12), (98, 4), (100, 0)]),
    4: ((40, 50), [(36, 0), (42, 15), (42, 51), (70, 45), (100, 28), (100, 0)]),
}
for n, ((vx, vy), sky) in STREETS.items():
    im = Image.open(f'static/img/street-{n}-1672.webp').convert('RGB')
    w, h = im.size
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = x / w * 100, y / h * 100
    side = np.where(x < vx, (vx - x) / vx, (x - vx) / (100 - vx))
    down = np.clip((y - vy) / (100 - vy), 0, 1)
    t = np.clip((np.maximum(side, down) - .34) / .36, 0, 1)
    near = t * t * (3 - 2 * t)
    m = Image.new('L', (w, h), 255)
    ImageDraw.Draw(m).polygon([(a / 100 * w, b / 100 * h) for a, b in sky], fill=0)
    near *= np.asarray(m.filter(ImageFilter.GaussianBlur(9)), np.float32) / 255
    out = im.copy()
    out.putalpha(Image.fromarray((near * 255).astype(np.uint8)))
    for size in (1024, 1672):
        o = out if size == w else out.resize((size, round(size * h / w)), Image.LANCZOS)
        o.save(f'static/img/depth/street-{n}-near-{size}.webp', quality=78, alpha_quality=70, method=6)
