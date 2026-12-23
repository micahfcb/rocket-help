"""Flames for the interface: a still root, a pale core, an orange body, dark tips. Numpy only.
    python art/ui/flame.py <work folder>
Writes flame-strip.png (a loop of 10 frames for the fire button) and tongue-0..5.png (single tongues for the planets)."""
import os, sys
import numpy as np
from PIL import Image


def noise(h, w, cells_y, cells_x, seed):
    """Smooth noise that repeats from top to bottom."""
    g = np.random.default_rng(seed).random((cells_y, cells_x + 2))
    y = np.linspace(0, cells_y, h, endpoint=False)
    x = np.linspace(0, cells_x, w, endpoint=False)
    yi, xi = y.astype(int), x.astype(int)
    f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    fy, fx = f(y - yi)[:, None], f(x - xi)[None]
    a, b = g[yi % cells_y][:, xi], g[yi % cells_y][:, xi + 1]
    c, d = g[(yi + 1) % cells_y][:, xi], g[(yi + 1) % cells_y][:, xi + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


RAMP = np.array([  # heat, then colour (sRGB) and cover
    [0.00, 90, 10, 2, 0], [0.10, 130, 18, 3, .45], [0.24, 205, 44, 4, .88], [0.42, 246, 98, 8, 1],
    [0.62, 255, 150, 22, 1], [0.84, 255, 208, 84, 1], [1.00, 255, 246, 206, 1]])


def flame(h, w, t, seed=1, tongues=3, lean=0.0, sharp=1.0):
    """One picture of a flame, t from 0 to 1 is one loop."""
    y, x = np.mgrid[0:h, 0:w]
    up = 1 - (y + .5) / h                      # 0 at the root, 1 at the top
    x = (x + .5) / w * 2 - 1
    roll = lambda n, k: np.roll(n, -int(round(t * k * h)), axis=0)
    n1 = roll(noise(h, w, 3, 3, seed), 1)
    n2 = roll(noise(h, w, 6, 6, seed + 1), 1)
    n3 = roll(noise(h, w, 12, 11, seed + 2), 2)
    n = n1 * .55 + n2 * .30 + n3 * .15
    # The higher, the more it swings and tears.
    bend = (n1 - .5) * 1.25 * up ** 1.1 + (n2 - .5) * .22 * up + lean * up ** 1.5
    xx = x + bend
    body = 0
    rng = np.random.default_rng(seed + 9)
    for i in range(tongues):
        c = 0 if tongues == 1 else (i / (tongues - 1) - .5) * .82
        top = (.96 if i == tongues // 2 else .62 + .16 * rng.random()) * (.94 + .06 * np.sin(2 * np.pi * (t + i * .37)))
        width = (.52 if i == tongues // 2 else .34) * np.clip(1 - up / top, 0, 1) ** .72 * (.55 + 1.5 * np.sqrt(np.clip(up + .03, 0, 1)) * np.exp(-2.2 * up))
        d = 1 - np.abs(xx - c * (1 - .45 * up)) / np.maximum(width * 1.35, 1e-3)
        body = np.maximum(body, np.clip(d, 0, 1) * np.clip((top - up) * 5, 0, 1))
    # Heat falls off towards the tips, and the turning air eats dark holes into the body.
    heat = body ** 1.15 * (1.12 - .55 * up) * sharp - (n - .36) * (.35 + 1.1 * up ** .7) * np.clip(1.25 - body, .25, 1)
    root = np.clip(1 - (np.abs(xx) / (.62 + 3.2 * up)) ** 4, 0, 1)
    heat = np.clip(heat, 0, 1) * np.clip(body * 7, 0, 1) * root * np.clip(up * 9 + .12, 0, 1)
    out = np.dstack([np.interp(heat, RAMP[:, 0], RAMP[:, k]) for k in (1, 2, 3)] + [np.interp(heat, RAMP[:, 0], RAMP[:, 4]) * 255])
    return Image.fromarray(out.round().astype("uint8"), "RGBA")


if __name__ == "__main__":
    work = sys.argv[1]
    os.makedirs(work, exist_ok=True)
    N, W, H = 10, 288, 320
    strip = Image.new("RGBA", (W * N, H))
    for i in range(N):
        strip.paste(flame(H, W, i / N, 4), (i * W, 0))
    strip.save(os.path.join(work, "flame-strip.png"))
    for i in range(6):
        flame(640, 400, i * .17, 20 + i * 5, (1, 3, 2, 1, 3, 2)[i], (-.2, .1, .25, .15, -.1, 0)[i]).save(os.path.join(work, f"tongue-{i}.png"))
