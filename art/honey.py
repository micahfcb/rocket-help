"""The honey planet: houses of straw, the hill of wax cells with eight lids, sleepy bees, lamp flowers, dew as large as ponds.
    python art/honey.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. Three stuffs that never look alike: wax is milky, thick and thin at its edges; honey is clear, dark in the depth, with sharp lights; straw is dry, pale and frayed.
 2. Wax and honey are painted by thickness, not by color: a thin edge is pale gold, a deep place is dark amber. The game turns that into light (src/scene/honey.ts).
 3. Yellow needs its opposite: violet lamp flowers, turquoise goggles and dew, plum brown wood. Never lemon, never cheese: no holes with sharp round edges, no even yellow.
 4. The hive is a rope of straw laid in rings, sewn with bramble. Rings carry the outline. Loose straws stand off, honey runs over the top.
 5. The hill of cells is the landmark: a mound of wax with two tall tongues of wild comb behind it, and eight large six-sided collars in front.
 6. A lid tells its story without color. Closed: calm, slightly round. Hot: swollen like a bubble, cracked, light in the cracks, melting drips. Open: a torn ring.
 7. Bees are balls of fur that sleep in the air: big goggles, half shut eyes, short wings. A crowd of them costs little.
 8. Everything on the ground goes 0.15 m into it.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import studio
from studio import Studio, say
import mats
import orange as city
from orange import DO, HI, ONLY, OUT, alone, count, flat_sides, gauss, unit
from village import _fine, _flat, arch, soft_box

HEX = lambda r, turn=0.0: [(r * math.cos(math.radians(60 * i + 30 + turn)), r * math.sin(math.radians(60 * i + 30 + turn))) for i in range(6)]
hexed = lambda a, turn=0.0: math.cos(math.pi / 6) / np.cos((np.asarray(a) - math.radians(30 + turn)) % (TAU / 6) - math.pi / 6)          # reach of a six-sided line at angle a, corners at 1


def two_sided(g, back): return join(g, Geo(g.v - np.asarray(back), [q[::-1] for q in g.f], []))
def grid(n, m, wrap=False): return [(j * (n + (not wrap)) + i, j * (n + (not wrap)) + ((i + 1) % n if wrap else i + 1), (j + 1) * (n + (not wrap)) + ((i + 1) % n if wrap else i + 1), (j + 1) * (n + (not wrap)) + i) for j in range(m) for i in range(n)]
def facing(g, i, way): return g if normals(g)[i] @ np.array(way, float) > 0 else g.flip()


def near(p, seeds, weight):
    """The two nearest seeds of every point, large seeds reach further. Gives the distance to the border and the index."""
    e, k = np.empty(len(p)), np.empty(len(p), int)
    for a in range(0, len(p), 4000):
        d = np.linalg.norm(p[a:a + 4000, None] - seeds[None], axis=2) - weight[None]; o = np.argsort(d, axis=1)[:, :2]; r = np.arange(len(d)); k[a:a + 4000] = o[:, 0]; e[a:a + 4000] = d[r, o[:, 1]] - d[r, o[:, 0]]
    return e, k


def split(st, h, kind, mats_, hard=60):
    """Gives each face the surface of its cell."""
    f = np.array([kind[list(q)].min() for q in h.f])
    for i, m in enumerate(mats_):
        if (f == i).any(): st.hi(Geo(h.v, [q for q, k in zip(h.f, f) if k == i], []), m, hard=hard)


# ------------------------------------------------------------------ the house of straw

SHAPE = [(1.24, 0), (1.42, .75), (1.38, 1.55), (1.14, 2.3), (.78, 2.86), (.36, 3.22), (.12, 3.34)]
def reach(y): p = np.array(spline(SHAPE, 80)); return np.interp(y, p[:, 1], p[:, 0])


def straw_ring(st, r, y, k, seed, a0=0.0, a1=360.0, put=lambda g: g):
    """One turn of straw rope: long fibres, bramble stitches and a few straws that got loose."""
    q = np.random.RandomState(seed); whole = a1 - a0 >= 360; m = int(max(40, 170 * r * (a1 - a0) / 360)); n = 26; t = np.linspace(math.radians(a0), math.radians(a1), m); path = np.stack([np.sin(t) * r, y + .012 * np.sin(t * 2 + seed), np.cos(t) * r], 1)
    g = sweep(path, k, n, up=(0, 1, 0), caps=not whole); i = np.arange(m * n); s = np.repeat(t * r, n); a = (i % n) / n * TAU + s * .9; w = np.stack([s * 1.1, np.cos(a) * 3.0, np.sin(a) * 3.0], 1); d = noise(w, 1.7, seed) * .030 + np.abs(noise(w, 4.2, seed + 3)) * -.030; g = push(Geo(g.v[:m * n], [f for f in g.f if max(f) < m * n], []), d); st.hi(put(g), "straw")
    step = .30; c = max(3, int((t[-1] - t[0]) * r / step)); out = []
    for j in range(c):
        t0 = t[0] + (j + .5 + q.uniform(-.12, .12)) * (t[-1] - t[0]) / c; al = np.linspace(-1.9, 1.9, 14); out.append(sweep([(math.sin(t0 + .10 / r * x / 1.9) * (r + math.cos(x) * (k + .004)), y + math.sin(x) * (k + .004), math.cos(t0 + .10 / r * x / 1.9) * (r + math.cos(x) * (k + .004))) for x in al], .017, 7))
    st.hi(put(join(*out)), "bramble"); out = []
    for j in range(int(c * 1.4)):
        t0 = q.uniform(t[0], t[-1]); al = q.uniform(-1.1, 1.2); u = np.array([math.sin(t0), 0, math.cos(t0)]); v = np.array([math.cos(t0), 0, -math.sin(t0)]) * q.choice([-1, 1]); p = u * (r + math.cos(al) * k) + [0, y + math.sin(al) * k, 0]; L = q.uniform(.12, .26); out.append(sweep([p - v * .04, p + v * L * .5 + u * .02, p + v * L + u * q.uniform(.02, .06) + [0, q.uniform(-.04, .05), 0]], [.007, .006, .003], 5))
    st.hi(put(join(*out)), "strawlight")


def wall_at(turn, y):
    """Moves a form from the wall (z outward) to its place on the hive, leaning back as the hive does."""
    e = .05; lean = math.degrees(math.atan2(reach(y - e) - reach(y + e), 2 * e)); return lambda g: g.rot("x", -lean).move(0, y, float(reach(y)) + .10).rot("y", turn)


def hex_window(st, put, r):
    """A six-sided window with a wax pane that glows."""
    o, i = HEX(r + .09), HEX(r); ring = lambda d: join(*[(lambda a, b: soft_box(np.linalg.norm(b - a) + .06, .10, .16, .02, d, 3, .05, .008, j) if d else box(np.linalg.norm(b - a) + .04, .10, .16))(np.array(o[j]), np.array(o[(j + 1) % 6])).rot("z", math.degrees(math.atan2(o[(j + 1) % 6][1] - o[j][1], o[(j + 1) % 6][0] - o[j][0]))).move(*((np.array(o[j]) + o[(j + 1) % 6]) / 2), .03) for j in range(6)])
    st.hi(put(ring(True)), "plumwood"); ro, ri = HEX(r + .15), HEX(r + .03); v = [(x, y, z) for l, z in ((ro, -.10), (ro, .11), (ri, .08)) for x, y in l]; g = Geo(v, grid(6, 2, True), []); st.lo(put(facing(g, 6, (ro[0][0], ro[0][1], .5))), "plumwood", cage=.04, dens=.9)
    st.hi(put(prism(i, .02).move(0, 0, .015)), "pane"); st.lo(put(_flat(HEX(r + .03), .02)), "pane", cage=.04, dens=1.0); st.hi(put(join(*[bevel(box(.035, 2 * r, .04).rot("z", a).move(0, 0, .035), .008, 2) for a in (0, 60, 120)])), "plumwood")


def syrup(st, y_top, low, seed, shell=.20, n=16, mat="honey"):
    """Honey that was poured over the top and ran down in tongues. low(angle) gives the height of the lower edge."""
    def form(d):
        N, M = HI(d, 220, n), HI(d, 60, 4); a = np.arange(N) / N * TAU; v = []
        for j in range(M + 1):
            t = j / M; y = y_top + (low(a) - y_top) * t ** .8; r = np.array([float(reach(min(q, 3.3))) for q in y]) if N < 40 else np.interp(y, *np.array(spline(SHAPE, 80)).T[::-1]); r = r + shell * (1 - max(0, t - .86) / .14 * (.55 if d else .75)) + (.05 * gauss(t, .86, .10)); r = (r + .05 * (1 - t)) * (min(1, .15 + t * 6) if j else 0.02); v += [(math.sin(q) * R, Y, math.cos(q) * R) for q, R, Y in zip(a, r, y)]
        g = facing(Geo(v, grid(N, M, True), []), N * (M // 2), (0, .2, 1)); return push(g, fbm(g.v, 1.4, 2, seed) * .035) if d else g
    first = count(st); st.both(form, mat, cage=.13, dens=1.0); alone(st, (0, 12, 0), *first)


def hive(st):
    """The house of one family: a tall hive, 3.9 m, with honey over the top. Door +z."""
    N, k = 9, .240; line_ = np.array(spline(SHAPE, 400)); far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line_, axis=0), axis=1))]); ys = [float(np.interp(.19 + (far[-1] - .50) * i / (N - 1), far, line_[:, 1])) for i in range(N)]
    for i, y in enumerate(ys): straw_ring(st, float(reach(y)) - .10, y, k, i + 1)
    prof = [(1.30, -.15)]
    for i, y in enumerate(ys): e = .05; n_ = unit([2 * e, float(reach(y - e) - reach(y + e))]); prof += [(float(reach(y)) - .10 + n_[0] * .235, y + n_[1] * .235)] + ([(float(reach((y + ys[i + 1]) / 2)) + .012, (y + ys[i + 1]) / 2)] if i < N - 1 else [(.12, y + .30)])
    st.lo(lathe(prof, 10, start=180), "straw", cage=.20, dens=.72); inner = lathe([(1.2, 0), (1.2, .3), (float(reach(1.6)) - .22, 1.6), (float(reach(2.6)) - .22, 2.6), (.1, 3.2)], 60); st.hi(inner, "strawdark")
    # A door under a hood of rope, and a step of wax.
    zf = 1.60; w, h = .82, 1.30; o = arch(w, h, 30); st.hi(prism(o, .06).move(0, .02, zf - .06), "door"); st.hi(join(*[bevel(box(w / 5 - .012, 1.4, .03), .008, 2).move(-w / 2 + w / 5 * (i + .5), .66, zf - .02) for i in range(5)]), "door"); st.lo(_flat(arch(w, h, 6), 0).move(0, .02, zf - .02), "door", cage=.06, dens=1.1); st.hi(prism(HEX(.15), .05).move(0, .92, zf + .01), "pane"); st.hi(ball(.045, 20, 12).move(.27, .58, zf + .04), "brass"); [st.hi(bevel(box(.05, .28, .05), .01, 2).rot("z", a).move(0, .92, zf + .03), "brass") for a in (30,)]
    jamb = lambda d: (lambda o_: Geo([(x, y + .02, z) for z in (.95, zf + .02) for x, y in o_], grid(len(o_) - 1, 1), []))(arch(w + .10, h + .06, HI(d, 30, 6))[1:] + [arch(w + .10, h + .06, 4)[0]])
    g = jamb(True); st.hi(g, "plumwood"); st.hi(g.flip(), "plumwood")
    line = lambda d: [(-w / 2 - .12, -.10, zf - .02)] + [(x * 1.27, y * 1.10, zf - .02) for x, y in arch(w, h, HI(d, 30, 5))[2:][::-1]] + [(w / 2 + .12, -.10, zf - .02)]; first = count(st)
    P = resample(np.array(line(True)), 90); n = 24; s_ = np.repeat(np.linspace(0, 3.6, 90), n); a = (np.arange(90 * n) % n) / n * TAU + s_ * 1.2; q_ = np.stack([s_ * 1.1, np.cos(a) * 3, np.sin(a) * 3], 1); r_ = sweep(P, .15, n, up=(0, 0, 1)); r_ = push(Geo(r_.v, r_.f[:-2], []), noise(q_, 1.7, 5) * .024 - np.abs(noise(q_, 4.2, 9)) * .024); st.hi(r_, "straw"); st.hi(join(*[sweep([P[i] + (np.cos(x) * np.array([0, 0, 1.]) + np.sin(x) * unit(np.cross(P[min(i + 1, 89)] - P[i - 1], [0, 0, 1.]))) * .150 for x in np.linspace(-1.9, 1.9, 12)], .016, 7) for i in range(5, 88, 7)]), "bramble"); st.lo(sweep(line(False), .16, 5, up=(0, 0, 1), caps=False), "straw", cage=.06, dens=.9); alone(st, (0, 18, 0), *first)
    st.lo(Geo([(x, y, z) for z in (.95, zf - .05) for x, y in ((-w / 2 - .1, 0), (-w / 2 - .1, 1.0), (0, 1.5), (w / 2 + .1, 1.0), (w / 2 + .1, 0))], [(i, i + 1, i + 6, i + 5) for i in range(4)][::1], []).flip(), "plumwood", cage=.06, dens=.4)
    st.both(lambda d: (lambda g: push(g, fbm(g.v, 2, 2, 3) * .012) if d else g)(_fine(bevel(prism(HEX(.66), .34), .06, 4), .06).rot("x", 90).move(0, -.02, zf + .22) if d else flat_sides(Geo(*(lambda p: (p.v, p.f[1:], []))(prism(HEX(.66), .34))).rot("x", -90).move(0, -.02, zf + .22))), "waxstep", cage=.06, dens=.8)
    for t, y, r in ((62, 1.42, .25), (-60, 1.30, .27), (178, 1.35, .28)): hex_window(st, wall_at(t, y), r)
    syrup(st, 3.42, lambda a: 2.72 + .16 * np.sin(a * 2 + .4) - sum(L * gauss((a - c * TAU / 16 + math.pi) % TAU - math.pi, 0, w) for c, L, w in ((1, .62, .30), (4, .34, .26), (7, .80, .30), (10, .42, .26), (13, .95, .32))), 4)
    # The handle on top: a loop of straw with a frayed end.
    first = count(st); loop = [(-.10, 3.30, 0), (-.20, 3.55, 0), (-.08, 3.80, .01), (.12, 3.76, .02), (.15, 3.52, .01), (.07, 3.32, 0)]; st.both(lambda d: (lambda g: push(g, noise(g.v * [1, 1, 1], 16, 2) * .012) if d else g)(sweep(spline(loop, HI(d, 60, 7)), .07, HI(d, 20, 4), up=(0, 0, 1), caps=False)), "straw", cage=.03, dens=1.0)
    q = np.random.RandomState(3); st.both(lambda d: join(*[sweep([(0, 3.36, 0), (math.sin(t) * .16, 3.47 + .05 * c, math.cos(t) * .16), (math.sin(t) * .34, 3.47 + .12 * c, math.cos(t) * .34)], [.030, .022, .004], HI(d, 8, 3), caps=False) for t, c in zip(np.arange(5) / 5 * TAU + .3, (1, -.6, 1.3, -.3, .9))]), "strawlight", cage=.015, dens=.7); alone(st, (0, 24, 0), *first)
    # Straws that stand off the outline.
    def loose(d):
        out = []; q = np.random.RandomState(8)
        for i in range(8): t, y = q.uniform(0, TAU), ys[q.randint(0, 6)] + q.uniform(-.1, .12); u = np.array([math.sin(t), 0, math.cos(t)]); v = np.array([math.cos(t), 0, -math.sin(t)]) * q.choice([-1, 1]); p = u * (float(reach(y)) + .10) + [0, y, 0]; out.append(sweep([p, p + v * .16 + u * .06, p + v * .34 + u * q.uniform(.08, .16) + [0, q.uniform(-.10, .08), 0]], [.018, .014, .003], HI(d, 8, 3), caps=False))
        return join(*out)
    first = count(st); st.both(loose, "strawlight", cage=.015, dens=.6); alone(st, (0, 30, 0), *first)


# ------------------------------------------------------------------ the hill of cells

MID, RAD, COLLAR = np.array([0, -.6, 0]), 5.0, .46
LIDS = [(-76, 23), (-38, 21), (0, 23), (38, 21), (76, 23), (-54, 55), (0, 54), (54, 55)]          # turn around y from +z, height in degrees


def lid_place(i):
    """Middle of the collar's face, and the axes: right, up, out."""
    a, b = map(math.radians, LIDS[i]); n = np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)]); x = unit(np.cross([0, 1., 0], n)); return MID + n * (RAD + COLLAR), np.stack([x, np.cross(n, x), n], 1)


def set_on(i, lift=0.0): p, M = lid_place(i); return lambda g: Geo((g.v + [0, 0, lift]) @ M.T + p, g.f, g.seams)


def collar(d, r0=1.12, r1=.90, deep=.62):
    """The six-sided wall around a lid. Face at z 0."""
    a = np.arange(HI(d, 180, 6)) / HI(d, 180, 6) * TAU + math.radians(30); k = hexed(a) if d else np.ones(6); rows = [(r0 + .10, -.72), (r0, -.12), (r0 - .05, 0), (r1 + .03, .0), (r1, -.10), (r1 - .02, -deep)] if d else [(r0 + .10, -.72), (r0 - .02, 0), (r1 + .02, 0), (r1 - .02, -deep)]
    if d: rows = resample(np.array(rows), 60)
    v = [(math.cos(t) * r * q, math.sin(t) * r * q, z) for r, z in rows for t, q in zip(a, k)]; g = facing(Geo(v, grid(len(a), len(rows) - 1, True), []), 0, (1, .6, 0)); return push(g, fbm(g.v, 1.8, 3, 5) * .035 + np.abs(noise(g.v * [1, 1, .4], 5, 2)) * .012) if d else flat_sides(g)


def mound(p):
    """How far the hill stands out in each direction (unit vectors)."""
    out = .30 * gauss(np.linalg.norm(p - unit([-.75, .35, -.55]), axis=1), 0, .55) * RAD * .35 + .10 * noise(p, 2.2, 3) * RAD * .35
    calm = np.min([np.linalg.norm(p - lid_place(i)[1][:, 2], axis=1) for i in range(8)], axis=0); return out * smoothstep(.18, .42, calm)


def tongue(st, at, turn, lean, w, h, seed, thick=.55):
    """A tongue of wild comb: cells on both sides, thin and pale at its edge."""
    q = np.random.RandomState(seed); R_ = lambda x: math.copysign(abs(x) ** .62, x); line = lambda n: [(R_(math.sin(t)) * w * (1 + .09 * math.sin(t * 2 + seed) + .05 * math.sin(t * 3 + seed * 2)), h * .5 - R_(math.cos(t)) * h * .5 * (1 + .07 * math.sin(t + seed)), 0) for t in (np.arange(n) + .5) / n * TAU]; put = lambda g: g.rot("x", lean).rot("y", turn).move(*at)
    ax, ay = np.meshgrid(np.arange(-14, 15), np.arange(-2, 34)); s = .235; seeds = np.stack([(ax + .5 * (ay % 2)).ravel() * s * 1.732, ay.ravel() * s * 1.5, 0 * ax.ravel()], 1).astype(float); kind = q.choice([0, 1, 2], len(seeds), p=[.45, .33, .22]); depth = np.array([.17, .035, -.03])[kind]
    N = 380; o = np.array(line(N))[:, :2]; c = np.array([0, h * .5]); v = []; rows = np.concatenate([np.linspace(.02, 1, 110)])
    for t in rows: v += [(c[0] + (x - c[0]) * t, c[1] + (y - c[1]) * t, thick / 2 * math.sqrt(max(0, 1 - max(0, t - .80) ** 2 / .042))) for x, y in o]
    f = grid(N, len(rows) - 1, True); g = facing(Geo(v, f, []), N * 40, (0, 0, 1)); p = g.v * [1, 1, 0]; e, k = near(p, seeds, np.zeros(len(seeds))); inn = smoothstep(1.0, .86, np.repeat(rows, N)); rim = 1 - smoothstep(.03, .11, e); d = (.03 * rim - depth[k] * (1 - rim)) * inn; g = Geo(g.v + np.stack([0 * d, 0 * d, d], 1), g.f, []); kk = np.where((rim > .35) | (inn < .4), 3, kind[k])
    for z in (1, -1): split(st, put(Geo(g.v * [1, 1, z], g.f if z > 0 else [a[::-1] for a in g.f], [])), kk, ("deepwax", "cellhoney", "capwax", "wax"))
    m = 10; L = np.array(line(m)); a = Geo([(x * .86, c[1] + (y - c[1]) * .90, z * thick / 2) for z in (1, -1) for x, y, _ in L] + [(x, y, 0) for x, y, _ in L], [tuple(range(m)), tuple(range(m, 2 * m))[::-1]] + [(2 * m + i, 2 * m + (i + 1) % m, (i + 1) % m, i) for i in range(m)] + [(m + i, m + (i + 1) % m, 2 * m + (i + 1) % m, 2 * m + i) for i in range(m)], []); st.lo(put(facing(a, 0, (0, 0, 1))), "wax", cage=.17, dens=.62)


def relaxed(small, big):
    """Moves the small cells apart until most of them are six-sided."""
    p = ico(1, 5).v; p = p[p[:, 1] > -.12]; w = np.concatenate([np.full(len(big), .95 / RAD), np.zeros(len(small))])
    for _ in range(60):
        k = near(p, np.concatenate([big, small]), w)[1] - len(big)
        for i in range(len(small)):
            if (k == i).any(): small[i] = unit(p[k == i].mean(0))
    return small


def combhill(st):
    """The landmark: a mound of wax cells, 10 m wide and 7.6 m high, with eight collars for the lids. The lids look to +z."""
    n_ = [lid_place(i)[1][:, 2] for i in range(8)]; F = 380; i = np.arange(F); y = 1 - (i + .5) / F * 1.25; t = i * 2.39996; small = np.stack([np.cos(t) * np.sqrt(np.maximum(0, 1 - y * y)), y, np.sin(t) * np.sqrt(np.maximum(0, 1 - y * y))], 1); q = np.random.RandomState(5)
    small = small[np.min([np.linalg.norm(small - u, axis=1) for u in n_], axis=0) > .27]; small = relaxed(small, np.array(n_)); seeds = np.concatenate([n_, small]) * RAD; weight = np.concatenate([np.full(8, .95), q.uniform(-.03, .05, len(small))]); kind = np.concatenate([np.zeros(8, int), q.choice([0, 1, 2], len(small), p=[.38, .38, .24])]); depth = np.array([.26, .05, -.05])[kind]; depth[:8] = 0
    g = ico(1, 7); keep_ = [f for f in g.f if min(g.v[a][1] for a in f) > -.02]; used = np.unique(np.array(keep_)); back = np.zeros(len(g.v), int); back[used] = np.arange(len(used)); u = g.v[used]; f = [tuple(back[list(a)]) for a in keep_]
    e, k = near(u * RAD, seeds, weight); rim = 1 - smoothstep(.05, .17, e); r = RAD + mound(u) + .06 * rim - depth[k] * (1 - rim) + .02 * noise(u, 9, 1); kk = np.where(rim > .35, 3, kind[k]); kk[k < 8] = 3; split(st, Geo(u * r[:, None] + MID, f, []), kk, ("deepwax", "cellhoney", "capwax", "wax"))
    # The light form: rings that are closer where the outline shows.
    def dome():
        el = [-3, 14, 30, 46, 62, 77]; n = 14; v = []
        for b in el: v += [(math.sin(a) * math.cos(math.radians(b)), math.sin(math.radians(b)), math.cos(a) * math.cos(math.radians(b))) for a in np.arange(n) / n * TAU]
        v = np.array(v + [(0, 1, 0)]); v = v * (RAD + mound(v))[:, None] * 1.012 + MID; m = len(el) - 1; return Geo(v, grid(n, m, True) + [(m * n + i, m * n + (i + 1) % n, len(v) - 1) for i in range(n)], [(0 + j * n, (j + 1) * n) for j in range(m)])
    g = dome(); st.lo(facing(g, 20, g.v[20] - MID), "wax", cage=.36, dens=.46)
    first = count(st)
    for i in range(8): put = set_on(i); st.both(lambda d: put(collar(d)), "waxcollar", cage=.07, dens=.62); bottom = lambda d: _flat(HEX(.90), -.50) if not d else (lambda g: Geo(g.v + np.stack([0 * g.v[:, 0], 0 * g.v[:, 0], .05 * noise(g.v, 2, i)], 1), g.f, []))(_fine(_flat(HEX(.90), -.50), .06)); st.both(lambda d: put(bottom(d)), "cuphoney", cage=.08, dens=.42)
    alone(st, (0, 16, 0), *first)
    for i, a in enumerate((((-.9, 1.2, -1.5), 6, -5, 2.45, 6.1, 3), ((1.5, 1.4, -2.7), 2, -8, 2.05, 4.3, 4), ((-3.0, .6, -2.6), 14, -9, 1.35, 4.3, 7))): first = count(st); tongue(st, *a); alone(st, (0, 30 + 12 * i, 0), *first)
    # Honey runs from the top between the collars.
    TOP = [(22.5, 1.05), (-22.5, .95), (90, .80), (-90, .9), (146.25, .85), (-146.25, .9), (180, .55)]
    def poured(d):
        N, M = HI(d, 256, 32), HI(d, 70, 4); a = np.arange(N) / N * TAU - math.pi; far = .36 + .05 * np.sin(a * 2 + 1) + sum((L * .95 - .0) * gauss((a - math.radians(c) + math.pi) % TAU - math.pi, 0, .22) for c, L in TOP); v = []
        for j in range(M + 1):
            t = j / M; ang = np.maximum(far * t, .012); w = np.stack([np.sin(a) * np.sin(ang), np.cos(ang), np.cos(a) * np.sin(ang)], 1); r = RAD + mound(w) + .26 * (1 - max(0, t - .88) / .12 * (.75 if d else .95)) + .07 * gauss(t, .87, .10); v += list(w * np.reshape(r, (-1, 1)) + MID)
        g = facing(Geo(v, grid(N, M, True), []), N * 2, (0, 1, 0)); return push(g, fbm(g.v, 1.0, 2, 4) * .04) if d else g
    first = count(st); st.both(poured, "honey", cage=.30, dens=.66); alone(st, (0, 70, 0), *first)


def disc(d, r, height, n=12, m=3):
    """A lid: six-sided at its edge, round in the middle. height(x, y, t) with t from 0 (middle) to 1 (edge)."""
    N, M = HI(d, 200, n), HI(d, 60, m); a = np.arange(N) / N * TAU + math.radians(30); k = hexed(a); v = []
    for j in range(M + 1): t = max(j / M, .004); q = r * t * (1 + (k - 1) * t ** 1.5); x, y = np.cos(a) * q, np.sin(a) * q; v += list(np.stack([x, y, height(x, y, t) + 0 * x], 1))
    v += [(x, y, z - .16) for x, y, z in v[-N:]]; return facing(Geo(v, grid(N, M + 1, True), []), N, (0, 0, 1))


def lid(st):
    """Closed and calm: a skin of wax, slightly round, with folds toward the edge. Origin: middle of the collar's face, looks to +z."""
    h = lambda x, y, t: .20 * (1 - t ** 2.4) - .03
    def form(d):
        g = disc(d, .93, h)
        if d: a = np.arctan2(g.v[:, 1], g.v[:, 0]); t = np.hypot(g.v[:, 0], g.v[:, 1]) / .93; w = np.sin(a * 24 + 2 * noise(g.v, 2, 1)) * .016 * smoothstep(.35, .85, t) + fbm(g.v, 3, 3, 2) * .02 - .035 * gauss(t, .34, .035) - .03 * gauss(t, 0, .12); g = Geo(g.v + np.stack([0 * w, 0 * w, w], 1), g.f, [])
        return g
    st.both(form, "lidwax", cage=.08, dens=1.1)


def lid_hot(st):
    """The fire is behind it: swollen like a bubble, cracked, and its edge melts in long drips."""
    h = lambda x, y, t: .70 * (1 - t ** 2.6) + .05 * x - .02
    def form(d):
        g = disc(d, .95, h, 14, 4)
        if d: w = fbm(g.v, 2.4, 3, 6) * .06 + .05 * np.maximum(0, noise(g.v, 3.3, 2)); g = push(g, w)
        return g
    st.both(form, "hotwax", cage=.13, dens=1.25)
    first = count(st)
    for x, L, r in ((-.52, .95, .085), (-.10, 1.35, .10), (.30, .75, .075), (.62, 1.10, .085)): y0 = -.74 + .12 * abs(x); P = [(x * .9, y0 + .22, .30), (x, y0 - .02, .19), (x * 1.04, y0 - .32, .10), (x * 1.05, y0 - .32 - L * .55, .08), (x * 1.05, y0 - .32 - L, .10), (x * 1.05, y0 - .32 - L - r * 1.1, .10), (x * 1.05, y0 - .32 - L - r * 1.6, .10)]; R = [.05, r, r * .72, r * .62, r * 1.45, r * 1.05, .012]; st.both(lambda d: sweep(spline(P, 50) if d else P, np.interp(np.linspace(0, 1, HI(d, 50, 7)), np.linspace(0, 1, 7), R), HI(d, 20, 5), up=(0, 0, 1)), "hothoney", cage=.08, dens=1.0)
    alone(st, (0, 5, 0), *first)


def lid_open(st):
    """After flame or wheel: a torn ring of wax that curls outward, with strings of honey."""
    q = np.random.RandomState(6); teeth = q.uniform(.50, .84, 14)
    def form(d):
        N, M = HI(d, 260, 14), HI(d, 24, 2); a = np.arange(N) / N * TAU + math.radians(30); k = hexed(a); inn = np.interp(a - a[0], np.arange(15) / 14 * TAU, np.append(teeth, teeth[0])); v = []
        for j in range(M + 1): t = j / M; r = .95 * (1 - t) + inn * t; v += list(np.stack([np.cos(a) * r * (1 + (k - 1) * (1 - t)), np.sin(a) * r * (1 + (k - 1) * (1 - t)), .02 + .30 * t ** 1.6 * (1.4 - inn)], 1))
        g = facing(Geo(v, grid(N, M, True), []), 1, (0, 0, 1)); g = push(g, fbm(g.v, 4, 3, 2) * .025) if d else g; return two_sided(g, (0, 0, .05))
    st.both(form, "lidwax", cage=.05, dens=1.1); first = count(st)
    for x, L in ((-.30, .55), (.16, .8), (.45, .4)): P = [(x, -.62, .10), (x * 1.02, -.92, .14), (x * 1.03, -.95 - L, .10), (x * 1.03, -1.03 - L, .10), (x * 1.03, -1.08 - L, .10)]; st.both(lambda d: sweep(spline(P, 40) if d else P, np.interp(np.linspace(0, 1, HI(d, 40, 5)), [0, .25, .5, .75, 1], [.07, .04, .085, .06, .012]), HI(d, 18, 5), up=(0, 0, 1)), "honey", cage=.07, dens=1.0)
    alone(st, (0, 5, 0), *first)


def drip(st, hot=False):
    """One string of honey, 1 m long. Origin: where it hangs. Stretch it in y."""
    p = [(.16, .02), (.10, -.06), (.050, -.22), (.034, -.55), (.055, -.80), (.095, -.92), (.06, -1.0), (0, -1.02)]; st.both(lambda d: lathe(spline(p, 60) if d else [p[i] for i in (0, 1, 2, 3, 4, 5, 7)], HI(d, 40, 6)), "hotstring" if hot else "honeystring", cage=.03, dens=1.0)


# ------------------------------------------------------------------ bees

def bee(st, fly=False):
    """A round bee, 0.95 m long, looks to +z. It sleeps: half shut eyes behind the goggles. `beefly` hangs in the air with wings out, `bee` has folded wings."""
    b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 4).scale(sx, sy, sz).move(x, y, z); P = [b(.37, 0, .36, -.10, 1.0, .95, 1.08), b(.285, 0, .43, .30, 1.06, .96, .92), b(.10, .13, .36, .50, 1, .8, .7), b(.10, -.13, .36, .50, 1, .8, .7)] + [b(.065, s * .17, .035 if not fly else .0, z, 1, 1.1, 1.1) for s in (-1, 1) for z in (.10, -.22)]
    first = count(st); h = melt(P, .018, 5); lo = reduce(melt([Geo(p.v, p.f) for p in P], .045, 3), 150); h = push(h, noise(h.v * [1, 1, 1], 22, 3) * .012 + np.abs(noise(h.v, 40, 4)) * .010); st.hi(h, "beefur"); st.lo(lo, "beefur", cage=.05, dens=1.15); st.hi(lathe([(.045, 0), (.02, .09), (0, .13)], 20).rot("x", -90).move(0, .34, -.49), "ink")
    skin = lambda x, y: .012 + max(.30 + .262 * math.sqrt(max(0, 1 - ((y - .43) / .274) ** 2 - (x / .302) ** 2)), .50 + .07 * math.sqrt(max(0, 1 - ((y - .36) / .08) ** 2 - ((abs(x) - .13) / .10) ** 2)))
    st.hi(join(*[sweep([(s * x, y, skin(x, y)) for x, y in spline([(0, .292), (.05, .288), (.10, .312), (.135, .352)], 24)], .012, 8) for s in (-1, 1)]), "ink")
    band = lambda y0, w: Geo((v := np.array([(math.sin(t) * .338, y0 + dy, .30 + math.cos(t) * .300) for dy in (-w, w) for t in np.linspace(.95, TAU - .95, 80)])), grid(79, 1), []); g = band(.50, .035); st.hi(facing(g, 40, (0, 0, -1)), "strap"); alone(st, (0, 3, 0), *first)
    for s in (-1, 1):
        put = lambda g: g.rot("x", 90).rot("x", -4).rot("y", s * 21).move(s * .122, .505, .515); first = count(st); st.hi(put(lathe(fillet([(.135, -.05), (.142, .03), (.120, .055), (.098, .035), (.098, -.02)], .010, 4), 60)), "brass"); eye = put(ball(.102, 50, 26).scale(1, .55, 1).move(0, .012, 0)); up = eye.v[:, 1] > .505 + .012; F_ = [f for f in eye.f if eye.v[list(f), 1].mean() > .517]; G_ = [f for f in eye.f if eye.v[list(f), 1].mean() <= .517]; st.hi(Geo(eye.v, F_, []), "beelid"); st.hi(Geo(eye.v, G_, []), "goggle"); st.hi(put(ball(.034, 24, 12).scale(1, .5, 1.2).move(s * -.014, .052, .038)), "ink"); st.hi(put(ball(.014, 12, 8).move(s * -.026, .070, .022)), "shine")
        st.lo(put(lathe([(.140, -.05), (.138, .045), (.085, .050), (0, .066)], 7)), "goggle", cage=.03, dens=1.9); alone(st, (0, 5 + s, 0), *first)
        first = count(st); st.both(lambda d: sweep(spline([(s * .07, .67, .36), (s * .11, .82, .44), (s * .17, .86, .54)], HI(d, 24, 3)), .014 if d else .017, HI(d, 10, 3), caps=False), "ink", cage=.012, dens=.6); st.both(lambda d: (ico(.040, 3) if d else ball(.046, 4, 2)).move(s * .175, .87, .55), "ink", cage=.02, dens=.6)
        w = [(.0, 0), (.13, .13), (.34, .20), (.52, .12), (.50, -.04), (.30, -.10), (.38, -.20), (.24, -.28), (.10, -.18)]
        def wing(d):
            o = np.array(spline(w + [w[0]], 70)[:-1] if d else w); g = Geo([(x, 0, z) for x, z in o] + [(.24, .02, .02)], [((i + 1) % len(o), i, len(o)) for i in range(len(o))], []); g = facing(g, len(o), (0, 1, 0)); g = Geo(g.v * [s, 1, 1], [q[::-1] for q in g.f] if s < 0 else g.f, []); g = (g.rot("z", s * 18).move(s * .17, .66, -.10) if fly else g.rot("y", s * 58).rot("z", s * -24).move(s * .10, .70, -.10)); return two_sided(g, (0, .014, 0))
        st.both(wing, "wing" if fly else "wingrest", cage=.02, dens=.75); alone(st, (0, 8 + s, 0), *first)


# ------------------------------------------------------------------ flowers, ground, dew

def lampflower(st, k=0):
    """A flower that is a street lamp: a violet bell with warm light in it. 2.9 m tall, the bell hangs to +z."""
    line = [(0, -.15, 0), (.04, .8, -.10), (.03, 1.7, -.08), (0, 2.5, .10), (0, 2.86, .48), (0, 2.80, .86), (0, 2.62, 1.0)]; st.both(lambda d: sweep(spline(line, HI(d, 90, 8)), np.interp(np.linspace(0, 1, HI(d, 90, 8)), [0, .6, 1], [.085, .055, .035]), HI(d, 20, 4), up=(1, 0, 0), caps=False), "stem", cage=.03, dens=.6)
    at = (0, 2.64, 1.0); prof = np.array(spline([(.05, 0), (.22, -.08), (.31, -.32), (.36, -.58), (.60, -.78)], 60))
    def bell(d, shrink=0.0):
        N, M = HI(d, 180, 12), HI(d, 50, 3); v = []
        for j in range(M + 1):
            t = j / M; r, y = np.interp(t, np.linspace(0, 1, 60), prof[:, 0]), np.interp(t, np.linspace(0, 1, 60), prof[:, 1])
            for i in range(N): a = i / N * TAU; c = math.cos(a * 6); R = r * (1 + .16 * c * t ** 3) - shrink; v.append((math.sin(a) * R, y + .07 * c * t ** 4 - (.012 * math.cos(a * 36) * t if d else 0), math.cos(a) * R))
        g = facing(Geo(v, grid(N, M, True), []), N, (0, 0, 1)); return push(g, -.020 * np.exp(-(np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 3) / .12) ** 2) + fbm(g.v, 6, 2, 3) * .008) if d else g
    first = count(st); st.both(lambda d: bell(d).rot("x", -12).move(*at), "petal", cage=.05, dens=1.15); alone(st, (0, 5, 0), *first); first = count(st); st.both(lambda d: bell(d, .02).flip().rot("x", -12).move(*at), "petalin", cage=.05, dens=.8); alone(st, (0, 9, 0), *first); first = count(st); st.both(lambda d: ball(.17, HI(d, 40, 6), HI(d, 24, 4), 1.35).move(0, 2.10, 1.10), "lampglow", cage=.03, dens=.9)
    st.both(lambda d: lathe([(.10, .06), (.14, -.02), (.05, -.10)] if not d else fillet([(.03, .10), (.10, .06), (.15, -.03), (.05, -.10)], .02, 3), HI(d, 40, 5)).move(*at), "stem", cage=.03, dens=.6); alone(st, (0, 12, 0), *first)
    for i, (t, L) in enumerate(((20, 1.15), (150, 1.0), (265, .95))):
        def leaf(d):
            n, m = HI(d, 40, 3), HI(d, 12, 2); v = [(s * L * .24 * math.sin(math.pi * min(1, .06 + .94 * u)) ** .8, .10 + .75 * L * math.sin(u * 2.3) * (1 - .35 * u) - .06 * abs(s) * 0 + .07 * abs(s), .06 + L * u) for u in np.linspace(0, 1, n + 1) for s in np.linspace(-1, 1, m + 1)]; g = facing(Geo(v, grid(m, n), []), 4, (0, 1, -.3)); g = push(g, -.014 * np.abs(np.sin(g.v[:, 2] * 22)) * (np.abs(g.v[:, 0]) > .012)) if d else g; return two_sided(g, (0, .02, 0)).rot("y", t)
        first = count(st); st.both(leaf, "leaf", cage=.06, dens=.75); alone(st, (0, 15 + i, 0), *first)


def cell_floor(st, k=0):
    """Ground of wax cells, about 5 m wide, bent like the globe. Its cells hold honey, wax or nothing."""
    s = .60; q = np.random.RandomState(11 + k); C = [(a, b) for a in range(-4, 5) for b in range(-4, 5) if math.hypot((a + .5 * (b % 2)) * 1.732 * s, b * 1.5 * s) < 2.15 + .55 * noise(np.array([[a * .6, b * .6, k * 3.]]), 1, 2)[0]]; pos = np.array([((a + .5 * (b % 2)) * 1.732 * s, b * 1.5 * s) for a, b in C]); kind = q.choice([0, 1, 2], len(C), p=[.28, .42, .30]); top = q.uniform(.13, .20, len(C))
    bend = lambda v: v - np.stack([0 * v[:, 0], (v[:, 0] ** 2 + v[:, 2] ** 2) / 32, 0 * v[:, 0]], 1); lay = lambda g, y: (lambda h: Geo(bend(h.v), h.f, h.seams))(g.rot("x", -90).move(0, y, 0))
    for (x, z), c, y in zip(pos, kind, top):
        a = np.arange(120) / 120 * TAU + math.radians(30); h = hexed(a); rows = resample(np.array([(s * 1.03, -.30), (s * 1.02, y - .05), (s * .97, y), (s * .86, y), (s * .82, y - .05), (s * .80, y - [.26, .07, .02][c])]), 40); g = facing(Geo([(math.cos(t) * r * w, math.sin(t) * r * w, Y) for r, Y in rows for t, w in zip(a, h)], grid(120, 39, True), []), 0, (1, .5, 0)); g = push(g, fbm(g.v + [x, z, 0], 2, 3, 4) * .025); st.hi(lay(g.move(x, -z, 0), 0), "waxfloor")
        fill = disc(True, s * .83, lambda X, Y, t: y - [.24, .055, .01][c] + (.045 * (1 - t ** 3) if c == 2 else .02 * (t ** 6)) + 0 * X); st.hi(lay(fill.move(x, -z, 0), 0), ("deepwax", "cellhoney", "capwax")[c])
        st.lo(lay(_flat(HEX(s * 1.0), y - .01).move(x, -z, 0), 0), "waxfloor", cage=.12, dens=.55); o = HEX(s)
        for i in range(6):
            m = (np.array(o[i]) + o[(i + 1) % 6]) / 2; n = np.array([x, -z]) + 2 * m; j = np.argmin(np.hypot(pos[:, 0] - n[0], -pos[:, 1] - n[1])); there = math.hypot(pos[j, 0] - n[0], -pos[j, 1] - n[1]) < .3
            if there and top[j] > y - .004: continue
            z0 = top[j] - .02 if there else -.30; A, B = o[i], o[(i + 1) % 6]; st.lo(lay(facing(Geo([(*A, z0), (*B, z0), (*B, y - .01), (*A, y - .01)], [(0, 1, 2, 3)], []), 0, (*m, 0)).move(x, -z, 0), 0), "waxfloor", cage=.08, dens=.4)


def dewdrop(st):
    """A drop of dew as large as a pond, 3.8 m wide, 1.2 m high. The rocket fills its tank here."""
    p = [(1.72, -.15), (1.90, .22), (1.72, .66), (1.18, 1.03), (.55, 1.17), (0, 1.20)]; st.both(lambda d: (lambda g: push(g, noise(g.v, .9, 2) * .02) if d else g)(lathe(spline(p, 60) if d else p, HI(d, 160, 18))), "dew", cage=.07, dens=.62)
    st.hi(sweep([(1.42 * math.sin(t), .86, 1.42 * math.cos(t)) for t in np.linspace(-1.35, -.55, 40)], .005 + .075 * np.sin(np.linspace(0, math.pi, 40)) ** .7, 14, up=(0, 1, 0)), "shine"); st.hi(ball(.10, 30, 14).scale(1.3, .5, 1).move(-.42 * 1.9, .99, .70), "shine"); q = np.random.RandomState(2); st.hi(join(*[ball(q.uniform(.02, .05), 14, 8).move(math.sin(t) * r, 1.20 - .175 * r ** 2 * 1.02, math.cos(t) * r) for t, r in zip(q.uniform(0, TAU, 16), q.uniform(.3, 1.3, 16))]), "bubble")


# ------------------------------------------------------------------ surfaces

THROUGH = np.array([.20, .46, 2.0])          # how fast honey swallows red, green and blue. The same numbers stand in src/scene/honey.ts
def deep(d):
    """The color of light after a way through honey: 0.3 a thin edge, 1 a finger, 3 the depth of a pot."""
    c = np.maximum(np.exp(-THROUGH * d), .010); c = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); return "#" + "".join(f"{int(round(x * 255)):02x}" for x in c)


def wax(name, thin, thick, rough=.45, glow=0.0, edge=.06, cav=.22, grain=.5, sway=0.0):
    """Milky and thick. Edges let the light through, corners are deep."""
    s = mats.Surface(name, glass=1.0, glow=glow, sway=sway); s.soft = .35; n = s.noise(1.3, 5); m = s.noise(7, 5); c = s.mix(s.ramp(s.add(n, s.mul(s.sub(m, .5), .4)), .30, .70), deep(thin * .7 + thick * .3), deep(thick * .75 + thin * .25)); c = s.mix(s.mul(s.sub(1.0, s.cavity(cav)), .85), c, deep(thick * 1.7)); c = s.mix(s.mul(s.edge(edge), .85), c, deep(thin * .55))
    s.finish(c, s.add(rough, s.mul(s.sub(m, .5), .25)), s.add(n, s.mul(m, .4)), grain, .02); return s


def syrupy(name, thin, thick, glow=0.0, sway=0.0, soft=.5):
    """Clear honey: smooth, dark where it is thick, bubbles that hang in it."""
    s = mats.Surface(name, glass=1.0, glow=glow, sway=sway); s.soft = soft; n = s.noise(1.1, 3); c = s.mix(s.ramp(n, .3, .7), deep(thin * .4 + thick * .6), deep(thick)); c = s.mix(s.mul(s.edge(.12), .9), c, deep(thin)); b = s.cells(9); c = s.mix(s.mul(s.ramp(b, .10, .06), .7), c, deep(thin * .6)); s.finish(c, .045); return s


def surfaces():
    s = mats.Surface("straw"); i = s.noise(1.4, 4); f = s.noise(9, 5, s.round_y(1.4, 7, 7)); c = s.mix(s.ramp(f, .30, .68), "#b08448", "#f0d48c"); c = s.mix(s.mul(s.ramp(i, .45, .75), .40), c, "#c09258"); c = s.mix(s.mul(s.ramp(s.noise(22, 4, s.round_y(1, 9, 9)), .56, .70), .6), c, "#fff0c4"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .75), c, "#5a3440"); s.finish(c, .88, f, .5, .02)
    mats.plain("strawlight", "#f0d8a0", .8, vary=.3); mats.plain("strawdark", "#7a5038", .95, vary=.2); mats.wood("bramble", "#8a4a34", "#4c2630", (3, 3, 3), .6); mats.wood("plumwood", "#7a4450", "#4a2438", (3, 3, 3), .55); mats.wood("door", "#2f7f86", "#1c5060", (8, 1, 8), .5); mats.steel("brass", "#d0983c", .32, (8, 8, 8), "#5a3a18", metal=.85)
    s = mats.Surface("pane", glow=1.0); s.finish(s.mix(s.noise(3, 4), "#ffb23c", "#ffdc80"), .3)
    wax("wax", .55, 2.4, cav=.35); wax("waxcollar", .35, 1.9, .40, edge=.12, cav=.4); wax("capwax", .35, 1.3, .55); wax("deepwax", 2.0, 4.6, .5, cav=.4); wax("waxfloor", .6, 2.5, .42); wax("waxstep", .4, 1.4, .40); wax("lidwax", .18, .85, .52, edge=.05, cav=.10)
    syrupy("honey", .7, 3.8); syrupy("cellhoney", 1.2, 4.2, soft=.3); syrupy("cuphoney", 2.0, 5.6); syrupy("honeystring", .5, 1.8, sway=1.0)
    # The hot lid: dark, and light in its cracks. The glow is the square of the paint, so only the cracks shine.
    s = mats.Surface("hotwax", glass=1.0, glow=1.0); s.soft = .3; w = s.n.new("ShaderNodeVectorMath"); w.operation = "ADD"; o = s.n.new("ShaderNodeCombineXYZ"); j = s.sub(s.noise(3, 4), .5); s.l.new(s.mul(j, .45), o.inputs[0]); s.l.new(s.mul(j, -.35), o.inputs[1]); s.l.new(s.pos, w.inputs[0]); s.l.new(o.outputs[0], w.inputs[1]); e = s.cells(1.9, "DISTANCE_TO_EDGE", w.outputs[0]); patch = s.ramp(s.noise(1.1, 2), .36, .52); r_ = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(1), s.axis(1)))); line = s.mul(s.ramp(e, .045, .018), s.mul(patch, s.ramp(r_, .92, .72))); halo = s.mul(s.ramp(e, .20, .02), s.ramp(r_, .95, .7))
    c = s.mix(s.ramp(s.noise(2, 5), .3, .7), deep(4.2), deep(6.6)); c = s.mix(s.mul(halo, .6), c, deep(2.0)); c = s.mix(line, c, "#fff0b0"); s.finish(c, .22, s.mul(line, -1.0), .6, .03); syrupy("hothoney", 1.1, 2.8, glow=.45, sway=0.0); syrupy("hotstring", .9, 2.4, glow=.45, sway=1.0)
    s = mats.Surface("beefur"); z = s.add(s.axis(2), s.mul(s.sub(s.noise(9, 4), .5), .07)); f = s.noise(34, 4); c = s.mix(s.ramp(f, .3, .7), "#e89a2c", "#ffd070"); stripe = s.mul(s.big(s.mul(s.ramp(z, -.06, -.04), s.ramp(z, .08, .06)), s.mul(s.ramp(z, -.33, -.31), s.ramp(z, -.18, -.20))), 1.0); c = s.mix(s.ramp(z, .10, .16), c, "#ffe2a0"); c = s.mix(stripe, c, s.mix(f, "#2c1826", "#5a3440")); c = s.mix(s.ramp(s.axis(1), .10, .03), c, "#3a2030"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#6a3018")
    cheek = s.ramp(s.math("SQRT", s.add(s.mul(s.sub(s.math("ABSOLUTE", s.axis(0)), .235), s.sub(s.math("ABSOLUTE", s.axis(0)), .235)), s.mul(s.sub(s.axis(1), .35), s.sub(s.axis(1), .35)))), .065, .03); c = s.mix(s.mul(cheek, s.mul(s.ramp(s.axis(2), .3, .42), .7)), c, "#f08058"); s.finish(c, .92, f, .4, .008)
    mats.plain("strap", "#6a3440", .6, vary=.2); mats.plain("beelid", "#f0a84c", .6, vary=.1, shade=False); s = mats.Surface("goggle"); s.finish(s.mix(s.ramp(s.axis(1), .42, .52), "#7af0e4", "#1c9aa8"), .06); mats.plain("ink", "#20121c", .35, shade=False); mats.plain("shine", "#f8fffc", .1, glow=.4, vary=.02, shade=False); mats.plain("bubble", "#c8f4ff", .1, glow=.25, vary=.1, shade=False)
    for nm, g in (("wing", .30), ("wingrest", .0)): s = mats.Surface(nm, glass=g); s.soft = .6; e = s.cells(5, "DISTANCE_TO_EDGE"); s.finish(s.mix(s.ramp(e, .05, .02), "#dff4f4", "#8fb4c4"), .15)
    s = mats.Surface("petal", sway=1.0, glow=.30); s.soft = .4; y = s.axis(1); a = s.math("ABSOLUTE", s.math("SINE", s.mul(s.math("ARCTAN2", s.axis(0), s.sub(s.axis(2), 1.05)), 3))); c = s.mix(s.ramp(y, 2.55, 1.85), "#5a54c8", "#b49cf4"); c = s.mix(s.mul(s.ramp(a, .16, .04), .6), c, "#3c3490"); s.finish(s.mix(s.mul(s.edge(.03), .8), c, "#e4d4ff"), .5, s.noise(12, 4), .2, .006)
    s = mats.Surface("petalin", sway=1.0, glow=.70); s.soft = .6; s.finish(s.mix(s.ramp(s.axis(1), 1.80, 2.25), "#c08cf0", "#ffc060"), .5); s = mats.Surface("lampglow", sway=1.0, glow=1.0); s.finish(s.mix(s.noise(4, 3), "#ffd070", "#fff0b8"), .3)
    s = mats.Surface("stem", sway=1.0); s.finish(s.mix(s.ramp(s.noise(5, 4, s.stretch(4, .5, 4)), .3, .7), "#2f6a62", "#5fa088"), .5); s = mats.Surface("leaf", sway=1.0); s.soft = .3; c = s.mix(s.ramp(s.noise(2, 4), .3, .7), "#24645e", "#4f9a84"); s.finish(s.mix(s.mul(s.edge(.02), .7), c, "#a8d8b0"), .42, s.noise(9, 3), .2, .006)
    s = mats.Surface("dew", sway=1.0, glow=.16); y = s.axis(1); c = s.mix(s.ramp(y, -.05, .55), "#b8f4e4", "#3cb8bc"); c = s.mix(s.ramp(y, .45, 1.20), c, "#1f7a98"); rip = s.math("ABSOLUTE", s.sub(s.noise(1.1, 2), .5)); s.finish(s.mix(s.mul(s.mul(s.ramp(rip, .04, .0), .5), s.ramp(y, .75, .15)), c, "#eafffa"), .05)


ALL = {"hive0": hive, "combhill": combhill, "lid": lid, "lidhot": lid_hot, "lidopen": lid_open, "drip": drip, "driphot": lambda s: drip(s, True), "bee": bee, "beefly": lambda s: bee(s, True), "lampflower0": lampflower, "cellfloor0": cell_floor, "dewdrop": dewdrop}
VIEW = {"hive0": (1.8, 5), "combhill": (3.4, 14), "lid": (0, 2.6), "lidhot": (-.4, 3.8), "lidopen": (-.2, 3.2), "drip": (-.5, 1.4), "driphot": (-.5, 1.4), "bee": (.42, 1.4), "beefly": (.42, 1.5), "lampflower0": (1.5, 4.2), "cellfloor0": (0, 6), "dewdrop": (.4, 4.6)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("honey", 1536, ao=.14, margin=.0022); city.st = st
    for i, n in enumerate(names): st.model(n, ((i % 5) * 18.0, 0, (i // 5) * -24.0)); ALL[n](st)
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(24); sys.exit()
    V = []
    for n in names: h, w = VIEW[n]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 12, c, w), (-30 if "lid" in n or "comb" in n else 205, 24, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/honey-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=420)
    if "bake" in DO: st.bake(tint=(.20, .34, .30), far=.4)
    if "bake" in DO or "mesh" in DO: st.write((68, 58), low=(54, 42))
