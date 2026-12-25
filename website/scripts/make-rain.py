#!/usr/bin/env python3
"""static/img/fx/rain.webp: a see-through tile of falling rain that repeats every 320 x 640 (static/css/motion.css).
Run from website/: python3 scripts/make-rain.py (needs cairocffi, Pillow and numpy)."""
import random
import cairocffi as cairo
import numpy as np
from PIL import Image
W, H, LEAN = 320, 640, .16
random.seed(8)
s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
c = cairo.Context(s)
c.set_line_cap(cairo.LINE_CAP_ROUND)
for _ in range(74):
    x, y, n, a, w = random.random() * W, random.random() * H, random.uniform(26, 78), random.uniform(.1, .42), random.choice((.7, .9, 1.3))
    for ox in (-W, 0, W):
        for oy in (-H, 0, H):
            g = cairo.LinearGradient(x + ox, y + oy, x + ox - n * LEAN, y + oy + n)
            g.add_color_stop_rgba(0, .8, .84, .9, 0)
            g.add_color_stop_rgba(1, .8, .84, .9, a)
            c.set_source(g); c.set_line_width(w)
            c.move_to(x + ox, y + oy); c.line_to(x + ox - n * LEAN, y + oy + n); c.stroke()
p = np.frombuffer(s.get_data(), np.uint8).reshape(H, W, 4)
al = p[..., 3]
rgb = np.zeros((H, W, 3), np.uint8); rgb[:] = (204, 214, 230)
Image.fromarray(np.dstack([rgb, al]), 'RGBA').save('static/img/fx/rain.webp', quality=60, alpha_quality=60, method=6)
