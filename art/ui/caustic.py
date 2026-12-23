"""The net of light that a moving surface throws into water, as a tile that repeats. Numpy only.
    python art/ui/caustic.py <work folder>"""
import os, sys
import numpy as np
from PIL import Image

N, K = 192, 5
rng = np.random.default_rng(5)
y, x = np.mgrid[0:N, 0:N] / N * K
# Bend the plane first, so that the cells become soft and unequal.
bx = x + .22 * np.sin(2 * np.pi * (y / K * 2 + .1)) + .12 * np.sin(2 * np.pi * (x + y) / K * 3)
by = y + .22 * np.sin(2 * np.pi * (x / K * 2 + .6)) + .12 * np.cos(2 * np.pi * (x - y) / K * 3)
pts = [(i + rng.uniform(.1, .9), j + rng.uniform(.1, .9)) for i in range(K) for j in range(K)]
d = []
for px, py in pts:
    dx = np.abs((bx - px + K / 2) % K - K / 2)
    dy = np.abs((by - py + K / 2) % K - K / 2)
    d.append(np.sqrt(dx * dx + dy * dy))
d = np.sort(np.array(d), axis=0)
line = np.exp(-((d[1] - d[0]) * 5.2) ** 1.25)
knot = np.exp(-((d[2] - d[0]) * 3.4) ** 2)
v = np.clip(line * .62 + knot * .75, 0, 1) ** 1.3
out = np.dstack([np.full_like(v, 190), np.full_like(v, 240), np.full_like(v, 255), v * 255]).round().astype("uint8")
Image.fromarray(out, "RGBA").save(os.path.join(sys.argv[1], "caustic.png"))
