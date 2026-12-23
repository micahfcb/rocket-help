"""Bakes the flame: a small fluid simulation, kept as a loop of heat pictures.

Fuel enters at a still root, rises by its own heat and burns at a constant rate, so tongues
end at their own age and their tips tear off. The shader cuts the smooth heat into crisp shapes.
Output: maps/flame.webp, FRAMES pictures of 128 x 256 below each other, root at the bottom of each."""
import sys
import numpy as np
from common import write_gray, tiling_noise

W, H, FRAMES, OVERLAP = 192, 384, 48, 8
SUB, DT = 12, 1 / 240.0
BURN, BUOY, CONF, SWELL, UP, SIDE = (float(k) for k in (sys.argv[2].split(',') if len(sys.argv) > 2 else (2.0, 18, 2.5, 12, 1.3, 90)))
rng = np.random.default_rng(11)

y, x = np.mgrid[0:H, 0:W].astype(np.float32)
u = np.zeros((H, W), np.float32); v = np.zeros_like(u); fuel = np.zeros_like(u)
kx = np.fft.rfftfreq(W) * 2 * np.pi
ky = np.fft.fftfreq(H) * 2 * np.pi
KX, KY = np.meshgrid(kx, ky)
K2 = KX ** 2 + KY ** 2; K2[0, 0] = 1
CALM = np.exp(-(K2 / (2.2 ** 2)) ** 3)  # removes noise at the size of one cell
wob = tiling_noise((256, W), (30, 5), rng, 1.7)  # time x place: where the root burns stronger
push = tiling_noise((256, H, W), (20, 9, 4), rng, 2.4) - 0.5  # draughts from the sides
push -= push.mean(2, keepdims=True)  # they twist the flame and do not blow it over

nx = (x[0] - W / 2) / (W / 2)
NY = y / H


def sample(a, px, py):
    """Bicubic (Catmull-Rom) lookup, clamped to the neighbours, so that shapes stay sharp."""
    px = np.mod(px, W); py = np.clip(py, 0, H - 1.001)
    ix = px.astype(np.int32); iy = py.astype(np.int32)
    fx = px - ix; fy = py - iy
    def w4(f):
        return (-.5 * f + f * f - .5 * f ** 3, 1 - 2.5 * f * f + 1.5 * f ** 3, .5 * f + 2 * f * f - 1.5 * f ** 3, -.5 * f * f + .5 * f ** 3)
    wx, wy = w4(fx), w4(fy)
    out = 0; lo = np.inf; hi = -np.inf
    for j in range(4):
        yy = np.clip(iy + j - 1, 0, H - 1); row = 0
        for i in range(4):
            s = a[yy, (ix + i - 1) % W]
            row = row + s * wx[i]
            if j in (1, 2) and i in (1, 2):
                lo = np.minimum(lo, s); hi = np.maximum(hi, s)
        out = out + row * wy[j]
    return np.clip(out, lo, hi)


def step(n):
    global u, v, fuel
    dt = DT * W
    # The whole column drifts up: a steady draught, which keeps tongues upright.
    px, py = x - u * dt, y - (v + UP * np.clip(NY * 12, 0, 1)) * dt
    u, v, fuel = sample(u, px, py), sample(v, px, py), sample(fuel, px, py)
    t = (n * 0.13) % 256
    a, b = wob[int(t)], wob[(int(t) + 1) % 256]
    w = a + (b - a) * (t % 1)
    width = 0.62
    bed = np.clip(1 - (np.abs(nx) / width) ** 3, 0, 1) * (0.05 + 1.35 * w)
    root = np.exp(-(y / (H * 0.022)) ** 2)
    fuel = np.maximum(fuel, np.clip(root * bed[None, :] * 1.25, 0, 1.15))
    fuel = np.maximum(fuel - BURN * DT * (0.7 + 1.6 * (1 - np.clip(fuel, 0, 1)) ** 2), 0)
    heat = np.clip(fuel, 0, 1) ** 0.8
    v += BUOY * heat * DT
    p = push[int(n * 0.06) % 256]
    u += p * SIDE * DT * np.clip(NY * 4, 0, 1)
    # Vorticity confinement: gives the curls back that the coarse grid loses.
    wz = (np.roll(v, -1, 1) - np.roll(v, 1, 1) - np.roll(u, -1, 0) + np.roll(u, 1, 0)) * 0.5
    m = np.abs(wz)
    gx = (np.roll(m, -1, 1) - np.roll(m, 1, 1)); gy = (np.roll(m, -1, 0) - np.roll(m, 1, 0))
    l = np.sqrt(gx ** 2 + gy ** 2) + 1e-4
    u += CONF * gy / l * wz * DT; v -= CONF * gx / l * wz * DT
    u *= 1 - 1.2 * DT; v *= 1 - 0.8 * DT
    damp = np.clip((NY - 0.86) / 0.14, 0, 1); u *= 1 - damp * .3; v *= 1 - damp * .3
    v[:3] = 0
    fu, fv = np.fft.rfft2(u), np.fft.rfft2(v)
    # Hot gas swells while it burns, which keeps the body wide.
    swell = np.fft.rfft2(SWELL / W * heat * np.exp(-(NY / 0.16) ** 2))
    div = (KX * fu + KY * fv + 1j * swell) / K2
    u = np.fft.irfft2((fu - KX * div) * CALM, s=u.shape).astype(np.float32)
    v = np.fft.irfft2((fv - KY * div) * CALM, s=v.shape).astype(np.float32)


out = []
total = FRAMES + OVERLAP
for f in range(-40, total):
    for k in range(SUB):
        step((f + 40) * SUB + k)
    if f >= 0:
        out.append(fuel.copy())
s = np.stack(out)
loop = s[:FRAMES].copy()
for i in range(OVERLAP):
    w = (i + 0.5) / OVERLAP; w = w * w * (3 - 2 * w)
    # One flame shrinks while the other grows. A plain blend would show ghosts.
    loop[i] = np.maximum(s[i] - (1 - w) ** 2 * 1.1, s[FRAMES + i] - w * w * 1.1)
# 192 x 384 to 128 x 256
def resize(a, h, w):
    yy = (np.arange(h) + .5) * a.shape[0] / h - .5; xx = (np.arange(w) + .5) * a.shape[1] / w - .5
    yy = np.clip(yy, 0, a.shape[0] - 1.001)
    iy, ix = yy.astype(int), xx.astype(int); fy, fx = (yy - iy)[:, None], (xx - ix)[None]
    ix = np.clip(ix, 0, a.shape[1] - 2)
    g = lambda dy, dx: a[iy + dy][:, ix + dx]
    return (g(0, 0) * (1 - fx) + g(0, 1) * fx) * (1 - fy) + (g(1, 0) * (1 - fx) + g(1, 1) * fx) * fy
small = np.clip(np.stack([resize(a, 256, 128) for a in loop]), 0, 1)
env = small.max(0) > 0.08
print("reach", [(round(r / 256, 2), int(np.argmax(env[r])), int(127 - np.argmax(env[r][::-1]))) if env[r].any() else None for r in range(0, 256, 24)])
small = small[:, ::-1]  # pictures are stored top row first
if len(sys.argv) < 3:
    write_gray("flame", small.reshape(-1, 128), 78)
if len(sys.argv) > 1:
    sheet = np.concatenate([np.concatenate(list(small[k:k + 12]), 1) for k in range(0, 48, 12)], 0)
    import common, os; common.MAPS = sys.argv[1]; write_gray("flame-sheet" + (sys.argv[2] if len(sys.argv) > 2 else ""), sheet, 90)
