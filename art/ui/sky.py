"""The sky behind the solar map: a nebula with depth, a tile of stars, and the sun. Numpy only.
    python art/ui/sky.py <work folder>"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = sys.argv[1]


def value(h, w, cells, seed, wrap=False):
    cy, cx = cells
    g = np.random.default_rng(seed).random((cy + 2, cx + 2))
    if wrap:
        g[cy] = g[0]; g[:, cx] = g[:, 0]
    y, x = np.linspace(0, cy, h, endpoint=False), np.linspace(0, cx, w, endpoint=False)
    yi, xi = y.astype(int), x.astype(int)
    f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    fy, fx = f(y - yi)[:, None], f(x - xi)[None]
    return (g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx) * (1 - fy) + (g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx) * fy


def fbm(h, w, base, seed, octaves=6, gain=.52):
    out, amp, total = 0, 1, 0
    for i in range(octaves):
        out = out + amp * value(h, w, (base[0] * 2 ** i, base[1] * 2 ** i), seed + i)
        total += amp; amp *= gain
    return out / total


def bend(img, dx, dy, k):
    h, w = img.shape
    y, x = np.mgrid[0:h, 0:w]
    return img[np.clip(y + (dy - .5) * k, 0, h - 1).astype(int), np.clip(x + (dx - .5) * k, 0, w - 1).astype(int)]


def nebula(h=1350, w=900):
    a = bend(fbm(h, w, (4, 3), 3), fbm(h, w, (3, 2), 20), fbm(h, w, (3, 2), 30), 420)
    b = bend(fbm(h, w, (5, 3), 60), fbm(h, w, (4, 3), 70), fbm(h, w, (4, 3), 80), 380)
    dust = bend(fbm(h, w, (6, 4), 110), fbm(h, w, (4, 3), 120), fbm(h, w, (4, 3), 130), 320)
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


def stars(n=640):
    rng = np.random.default_rng(12)
    c, a = np.zeros((n, n, 3)), np.zeros((n, n))
    yy, xx = np.mgrid[0:n, 0:n]
    for i in range(150):
        x, y = rng.random(2) * n
        big = rng.random() ** 7
        r, power = .55 + big * 1.3, .30 + .7 * rng.random() ** 2
        d2 = ((xx - x + n / 2) % n - n / 2) ** 2 + ((yy - y + n / 2) % n - n / 2) ** 2
        k = np.exp(-d2 / (r * r)) * power + (np.exp(-d2 / (r * r * 26)) * .20 * power if big > .25 else 0)
        tint = np.array([(.75, .86, 1), (1, .95, .88), (1, .80, .62)][rng.choice(3, p=[.5, .35, .15])])
        c += k[..., None] * tint; a += k
    a = np.clip(a, 0, 1)
    rgb = np.where(a[..., None] > .002, c / np.maximum(a[..., None], .002), 1)
    Image.fromarray((np.dstack([rgb.clip(0, 1), a]) * 255).astype("uint8"), "RGBA").save(os.path.join(OUT, "stars.png"))


def sun(n=900):
    y, x = np.mgrid[0:n, 0:n] / n * 2 - 1
    r = np.hypot(x, y) / .60
    g = fbm(n, n, (14, 14), 200, 5)
    g2 = bend(fbm(n, n, (7, 7), 220, 5), fbm(n, n, (5, 5), 230), fbm(n, n, (5, 5), 240), 150)
    limb = np.sqrt(np.clip(1 - r * r, 0, 1))
    heat = (.62 + .38 * limb) * (.80 + .55 * (g - .5) + .85 * (g2 - .5))
    disc = np.dstack([np.interp(heat, [.3, .6, .85, 1.05], q) for q in ((.86, 1, 1, 1), (.16, .46, .76, .95), (.02, .07, .26, .68))])
    ang = np.arctan2(y, x)
    ray = value(1, 720, (1, 26), 9)[0][((ang + np.pi) / (2 * np.pi) * 719).astype(int)]
    out = np.clip(r - 1, 0, None)
    corona = np.exp(-out * 5.2) * (.70 + .5 * ray) * .8 + np.exp(-out * 22) * .55
    fade = np.clip((1.62 - r) / .5, 0, 1)
    inside = np.clip((1.004 - r) * 120, 0, 1)
    a = np.clip(inside + (1 - inside) * corona * fade, 0, 1)
    air = np.dstack([np.full_like(r, 1.0), .42 + .34 * np.exp(-out * 9), .08 + .30 * np.exp(-out * 14)])
    c = disc * inside[..., None] + air * (1 - inside[..., None])
    Image.fromarray((np.dstack([c.clip(0, 1), a]) * 255).round().astype("uint8"), "RGBA").save(os.path.join(OUT, "sun.png"))


nebula(); stars(); sun()
