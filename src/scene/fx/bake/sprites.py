"""Bakes the sprite atlas and the tiling noise.

maps/sprites.webp: three gray planes below each other, 512 x 512 each, 4 x 4 cells of 128.
  Plane 1 shape, plane 2 order of breaking up (low goes first), plane 3 light from above.
maps/noise.webp: three tiling planes of 256 x 256. Plane 1 soft clouds, 2 long threads along x, 3 cells."""
import sys
import numpy as np
from common import write_gray, tiling_noise, stretch

C, PAD = 128, 4
rng = np.random.default_rng(5)
X, Y = np.meshgrid((np.arange(C) + .5) / C * 2 - 1, 1 - (np.arange(C) + .5) / C * 2)
X = X * C / (C - 2 * PAD); Y = Y * C / (C - 2 * PAD)  # keeps an empty border, so cells never bleed
R = np.hypot(X, Y)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
fine = tiling_noise((C, C), (6, 6), rng, 2.2)


def puff(seed, lobes, flat=1.0):
    """A cloud of lobes with noise, marched with light from above."""
    r = np.random.default_rng(seed); n = C
    g = (np.arange(n) + .5) / n * 2 - 1
    y, x, z = np.meshgrid(-g, g, g, indexing="ij")
    noise = tiling_noise((n, n, n), (4, 4, 4), r, 2.7) - .5
    bumps = tiling_noise((n, n, n), (12, 12, 12), r, 2.6) - .5
    d = np.full((n, n, n), -1.0, np.float32)
    for i in range(lobes):
        a = r.uniform(0, 2 * np.pi); h = r.uniform(-1, 1); k = r.uniform(.25, .52)
        cx, cy, cz = np.cos(a) * np.sqrt(1 - h * h) * k, h * k * flat, np.sin(a) * np.sqrt(1 - h * h) * k
        rad = r.uniform(.24, .40)
        d = np.maximum(d, rad - np.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2))
    d = d + noise * .34 + bumps * .12
    dens = ss(.0, .16, d) * ss(1.0, .8, np.sqrt(x * x + y * y + z * z))
    step = 2 / n
    shade = np.exp(-np.cumsum(dens, 0) * step * 3.4)  # light falls down the y axis
    side = np.exp(-np.cumsum(dens, 2) * step * 5.0)
    w = dens * side
    light = ((w * shade).sum(2) + .02 * (.45 + .4 * Y)) / (w.sum(2) + .02)
    thick = 1 - np.exp(-dens.sum(2) * step * 6.0)
    # Thin outside goes first, the thick middle last. The blur keeps the edge soft while it moves inward.
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2
    body = np.fft.ifft2(np.fft.fft2(dens.sum(2)) * np.exp(-2 * (np.pi * 6) ** 2 * f)).real
    order = stretch(body / body.max() + (tiling_noise((n, n), (3, 3), r, 2.6) - .5) * .22)
    return thick, order, stretch(light, 1, 99)


def drop():
    t = np.clip((Y + 1) / 2, 0, 1)
    half = np.where(Y < -.25, np.sqrt(np.clip(1 - ((Y + .25) / .7) ** 2, 0, 1)), np.clip(1 - (Y + .25) / 1.2, 0, 1) ** 1.3) * .52
    a = ss(0, .10, half - np.abs(X))
    hi = np.exp(-(((X + .16) / .13) ** 2 + ((Y + .12) / .22) ** 2)) + .75 * np.exp(-(((X - .12) / .22) ** 2 + ((Y + .62) / .12) ** 2))
    return a, 1 - t * .5, np.clip(.25 + hi, 0, 1)


def sheet(seed):
    """Water torn upward: joined at the foot, threads in the middle, drops at the top."""
    r = np.random.default_rng(seed)
    t = np.clip((Y + 1) / 2, 0, 1)
    wide = .34 + .56 * t ** .8
    v = X / wide + (tiling_noise((C, C), (2, 2), r, 3) - .5) * .5 * t
    side = np.interp(v.ravel(), np.linspace(-1.2, 1.2, C), tiling_noise((C, C), (2, 6), r, 2.2)[7]).reshape(C, C)
    br = tiling_noise((C, C), (5, 6), r, 2.6)
    height = (.42 + .62 * side) * np.sqrt(np.clip(1 - v * v, 0, 1))
    f = height - t + (br - .5) * .55 * ss(.15, .6, t)
    a = ss(0, .07, f) * ss(1, .86, np.abs(v)) * ss(0, .05, t)
    for _ in range(26):
        h = r.uniform(.4, .95); cx = r.uniform(-1, 1) * (.34 + .5 * h) * .8; s = r.uniform(.022, .055) * (1.3 - h * .5)
        a = np.maximum(a, ss(1.0, .6, np.hypot((X - cx) / s, (t - h) * 2 / (s * 1.7))))
    light = ss(.22, .0, f) * .7 + side * .45 + ss(.5, .9, t) * .3
    return a, np.clip(1 - t * .75 + (br - .5) * .5, 0, 1), np.clip(light, 0, 1)


def drops(seed, count, tall):
    r = np.random.default_rng(seed); a = np.zeros((C, C)); b = np.zeros((C, C)); g = np.zeros((C, C))
    for _ in range(count):
        q = r.uniform(0, .82) ** .6; w = r.uniform(0, 2 * np.pi); cx, cy = np.cos(w) * q * .9, np.sin(w) * q * .9
        s = r.uniform(.035, .10) * (1.1 - q * .6); dd = np.hypot((X - cx) / s, (Y - cy) / (s * tall)); m = ss(1.0, .7, dd)
        a = np.maximum(a, m); g = np.where(m > .01, r.uniform(.2, 1), g)
        b = np.maximum(b, m * (.35 + .9 * np.exp(-(((X - cx) / s + .3) ** 2 + ((Y - cy) / (s * tall) - .3) ** 2) * 5)))
    return a, g, np.clip(b, 0, 1)


def wisp(seed):
    r = np.random.default_rng(seed)
    bend = tiling_noise((C, C), (1.6, 1.0), r, 3.2) - .5; n = tiling_noise((C, C), (3, 5), r, 2.4)
    t = (Y + 1) / 2; x = X + bend * 1.1 * t
    a = np.zeros((C, C))
    for c, w in ((-.14, .12), (.12, .09), (.02, .15)):
        a += np.exp(-((x - c * (1 + t)) / (w * (.6 + t))) ** 2) * .55
    a *= ss(0, .25, t) * ss(1, .6, t) * (.45 + .8 * n) * ss(1, .8, np.abs(X))
    return np.clip(a, 0, 1), stretch(n * .6 + a * .5), stretch(n + t)


def star():
    """Five straight-sided points with a softly rounded rim."""
    a = np.arctan2(X, Y); k = np.abs(((a * 5 / (2 * np.pi) + .5) % 1) - .5) * 2 * np.pi / 5
    px, py = R * np.cos(k), R * np.sin(k)  # one half point, its tip on the x axis
    ix, iy = .44 * np.cos(np.pi / 5), .44 * np.sin(np.pi / 5)
    ex, ey = ix - .92, iy; l = np.hypot(ex, ey)
    inside = ((px - .92) * -ey + py * ex) / l
    bevel = np.clip(inside / .22, 0, 1)
    return ss(0, .05, inside), 1 - R * .7, np.clip(.35 + .5 * bevel + .3 * Y, 0, 1)


glow = np.clip(1 - R, 0, 1) ** 3.2
ring = np.exp(-((R - .84) / np.where(R > .84, .03, .085)) ** 2)  # sharp outside, soft inside: a wave that runs
flare_n = tiling_noise((4, C), (1, 9), rng, 1.6)[0]
ang = ((np.arctan2(X, Y) / (2 * np.pi)) % 1) * C
rays = np.interp(ang, np.arange(C + 1), np.append(flare_n, flare_n[0]))
flash = ss(0, .35, .28 + .66 * rays ** 1.6 - R)
k6 = ((np.arctan2(X, Y) * 6 / (2 * np.pi) + .5) % 1 - .5) * np.pi / 3
fx, fy = R * np.cos(k6), np.abs(R * np.sin(k6))
arm = ss(.075, .03, fy) * ss(.95, .88, fx)
for q, l in ((.36, .30), (.60, .22)):
    along = (fx - q) * .5 + fy * .866; off = np.abs((fx - q) * .866 - fy * .5)
    arm = np.maximum(arm, ss(.065, .025, off) * ss(l, l - .06, along) * ss(-.03, .0, along))
flake = np.maximum(arm, ss(.16, .10, R))
splat_e = np.interp(ang, np.arange(C + 1), np.append(rays[0] * 0 + flare_n, flare_n[0]))
splat = ss(0, .07, .42 + .5 * splat_e ** 2 - R)
beam = np.exp(-(X / .16) ** 2) * ss(1, .8, np.abs(Y))
bow = np.clip((R - .60) / .30, 0, 1); bow_a = ss(0, .18, bow) * ss(1, .82, bow) * ss(-.05, .35, Y)
ember = np.clip(np.exp(-((X / .30) ** 2 + (Y / .55) ** 2) * 1.6), 0, 1) * ss(1, .8, R)

CELLS = [
    puff(1, 13), puff(2, 15), puff(3, 11), puff(4, 14),
    puff(8, 12, .6), wisp(6), wisp(7), (glow, glow, np.ones_like(glow)),
    drop(), sheet(9), sheet(10), drops(12, 22, 1.7),
    star(), (np.clip(ring, 0, 1), fine, np.ones_like(ring)),
    (flash, fine, np.ones_like(flash)), (np.maximum(ember, 0), 1 - R, np.ones_like(R)),
]
# The last row again with the rarer shapes: they share one extra row below the 16 cells.
EXTRA = [(flake, 1 - R * .8, np.ones_like(R)), (splat, 1 - R * .6 + fine * .2, ss(-.6, .9, Y - R * .3 + splat_e * .3)), (beam, fine, np.exp(-(X / .07) ** 2)), (bow_a, np.ones_like(bow), bow)]
CELLS += EXTRA


def planes(cells):
    rows = [np.concatenate([np.stack(c) for c in cells[k:k + 4]], 2) for k in range(0, len(cells), 4)]
    return np.concatenate(rows, 1)  # plane, y, x


p = planes(CELLS)
print("atlas", p.shape)
write_gray("sprites", np.concatenate(list(p), 0), 82)

N = 256
cloud = tiling_noise((N, N), (4, 4), rng, 2.3)
raw = tiling_noise((N, N), (13, 2.0), rng, 2.6)
thread = stretch(1 - np.abs(raw * 2 - 1) ** .8) * .65 + tiling_noise((N, N), (28, 4), rng, 2.4) * .35
pts = rng.uniform(0, N, (38, 2)); yy, xx = np.mgrid[0:N, 0:N]
dist = np.sort(np.stack([np.hypot((yy - a + N / 2) % N - N / 2, (xx - b + N / 2) % N - N / 2) for a, b in pts]), 0)
cells = stretch(1 - (dist[1] - dist[0]))
write_gray("noise", np.concatenate([cloud, stretch(thread), cells], 0), 84)
if len(sys.argv) > 1:
    import common; common.MAPS = sys.argv[1]
    write_gray("sprites-sheet", np.concatenate([p[0], p[1], p[2]], 1), 90)
    write_gray("noise-sheet", np.concatenate([cloud, stretch(thread), cells], 1), 90)
