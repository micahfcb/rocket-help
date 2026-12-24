"""The sky behind the solar map: a nebula with depth, a tile of stars, and the sun. Numpy only.
    python art/ui/sky.py <work folder>"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = sys.argv[1]


def waves(h, w, cells, seed):
    """Soft hills in all directions (gradient noise), 0 to 1. The grid is turned for each seed, so no edge ever runs along the picture."""
    rng = np.random.default_rng(seed)
    turn, (oy, ox) = rng.random() * 6.283, rng.random(2) * 40 + 90
    v, u = np.mgrid[0:h, 0:w].astype("float32")
    v, u = v / h * cells[0], u / w * cells[1]
    y, x = u * np.sin(turn) + v * np.cos(turn) + oy, u * np.cos(turn) - v * np.sin(turn) + ox
    n = 512
    way = rng.random((n, n)) * 6.283
    gy, gx = np.sin(way).astype("float32"), np.cos(way).astype("float32")
    yi, xi = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = y - yi, x - xi
    f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    def corner(dy, dx):
        j, i = (yi + dy) % n, (xi + dx) % n
        return gy[j, i] * (fy - dy) + gx[j, i] * (fx - dx)
    ky, kx = f(fy), f(fx)
    top, low = corner(0, 0) * (1 - kx) + corner(0, 1) * kx, corner(1, 0) * (1 - kx) + corner(1, 1) * kx
    return np.clip((top * (1 - ky) + low * ky) * .95 + .5, 0, 1)


def fbm(h, w, base, seed, octaves=6, gain=.52):
    out, amp, total = 0, 1, 0
    for i in range(octaves):
        out = out + amp * waves(h, w, (base[0] * 2 ** i, base[1] * 2 ** i), seed + i)
        total += amp; amp *= gain
    return out / total


def bend(img, dx, dy, k):
    """`k` is written for a picture that is 900 points wide."""
    h, w = img.shape
    k = k * w / 900
    y, x = np.mgrid[0:h, 0:w]
    return img[np.clip(y + (dy - .5) * k, 0, h - 1).astype(int), np.clip(x + (dx - .5) * k, 0, w - 1).astype(int)]


def nebula(h=2880, w=1920):
    a = bend(fbm(h, w, (4, 3), 3, 8), fbm(h, w, (3, 2), 20), fbm(h, w, (3, 2), 30), 420)
    b = bend(fbm(h, w, (5, 3), 60, 8), fbm(h, w, (4, 3), 70), fbm(h, w, (4, 3), 80), 380)
    dust = bend(fbm(h, w, (6, 4), 110, 8), fbm(h, w, (4, 3), 120), fbm(h, w, (4, 3), 130), 320)
    y, x = np.mgrid[0:h, 0:w]
    y, x = y / h, x / w
    s = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0, 1) ** 1.5
    band = np.exp(-((x - .5 - .26 * np.sin(y * 5.2 + .4)) / .34) ** 2)          # the river of light follows the way
    c = np.zeros((h, w, 3)) + np.array([.010, .016, .050])
    c += s(a, .36, .80)[..., None] * band[..., None] * np.array([.10, .22, .62]) * 1.25
    c += s(b, .44, .82)[..., None] * (.25 + band[..., None]) * np.array([.34, .10, .52]) * .85
    c += (s(a, .56, .82) * s(b, .46, .8) * band)[..., None] * np.array([.75, .62, .85]) * .9
    c += (np.exp(-((x + .05) ** 2 + (y * 1.5 + .02) ** 2) / .16))[..., None] * np.array([.62, .30, .10]) * .55  # the sun's side
    c *= (1 - .78 * s(dust, .50, .78) * (.35 + .65 * band))[..., None]
    c = np.clip(c * .62, 0, None)
    c = c / (1 + c * .55)
    im = (np.clip(c, 0, 1) ** (1 / 2.2) * 255 + np.random.default_rng(1).normal(0, .8, c.shape)).clip(0, 255).astype("uint8")
    Image.fromarray(im).save(os.path.join(OUT, "nebula.png"))


def stars(n=1100):
    rng = np.random.default_rng(12)
    c, a = np.zeros((n, n, 3)), np.zeros((n, n))
    yy, xx = np.mgrid[0:n, 0:n]
    for i in range(150):
        x, y = rng.random(2) * n
        big = rng.random() ** 7
        r, power = (.55 + big * 1.3) * n / 640, .30 + .7 * rng.random() ** 2
        d2 = ((xx - x + n / 2) % n - n / 2) ** 2 + ((yy - y + n / 2) % n - n / 2) ** 2
        k = np.exp(-d2 / (r * r)) * power + (np.exp(-d2 / (r * r * 26)) * .20 * power if big > .25 else 0)
        tint = np.array([(.75, .86, 1), (1, .95, .88), (1, .80, .62)][rng.choice(3, p=[.5, .35, .15])])
        c += k[..., None] * tint; a += k
    a = np.clip(a, 0, 1)
    rgb = np.where(a[..., None] > .002, c / np.maximum(a[..., None], .002), 1)
    Image.fromarray((np.dstack([rgb.clip(0, 1), a]) * 255).astype("uint8"), "RGBA").save(os.path.join(OUT, "stars.png"))


def sun(n=1300):
    """Only its face, from edge to edge and without corners to cut out: the page cuts the round and draws the glow (.sun in src/ui/screens.css)."""
    y, x = np.mgrid[0:n, 0:n] / n * 2 - 1
    r = np.hypot(x, y)
    g = bend(fbm(n, n, (9, 9), 200, 7, .6), fbm(n, n, (12, 12), 250, 4), fbm(n, n, (12, 12), 260, 4), 60)
    g2 = bend(fbm(n, n, (4, 4), 220, 8, .55), fbm(n, n, (3, 3), 230), fbm(n, n, (3, 3), 240), 260)
    threads = 1 - np.abs(bend(fbm(n, n, (5, 5), 270, 6), fbm(n, n, (4, 4), 280), fbm(n, n, (4, 4), 290), 200) - .5) * 9   # thin bright lines, as on a real one
    limb = np.sqrt(np.clip(1 - r * r, 0, 1))
    heat = (.62 + .38 * limb) * (.78 + .60 * (g - .5) + .95 * (g2 - .5) + .13 * np.clip(threads, 0, 1))
    disc = np.dstack([np.interp(heat, [.3, .6, .85, 1.05], q) for q in ((.86, 1, 1, 1), (.16, .46, .76, .95), (.02, .07, .26, .68))])
    Image.fromarray((disc * 255).round().astype("uint8")).save(os.path.join(OUT, "sun.png"))


nebula(); stars(); sun()
