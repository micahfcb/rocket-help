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


# ------------------------------------------------------------------ straw and windows

def strands(st, g, a, mat):
    """Nine strands around a rope, dark, middle and pale in turn: they show as straw where single fibres are too fine to see."""
    k = np.floor(a * 4.5 / math.pi).astype(int) % 3; f = np.array([k[q[0]] for q in g.f])
    for i, m in enumerate((mat, "strawpale", "strawdeep")): st.hi(Geo(g.v, [q for q, j in zip(g.f, f) if j == i], []), m)


def straw_ring(st, r, y, k, seed, a0=0.0, a1=360.0, put=lambda g: g, mat="straw"):
    """One turn of straw rope: long fibres, bramble stitches and a few straws that got loose."""
    q = np.random.RandomState(seed); whole = a1 - a0 >= 360; m = int(max(40, 170 * r * (a1 - a0) / 360)); n = 40; t = np.linspace(math.radians(a0), math.radians(a1), m); path = np.stack([np.sin(t) * r, y + .012 * np.sin(t * 2 + seed), np.cos(t) * r], 1)
    g = sweep(path, k, n, up=(0, 1, 0), caps=not whole); i = np.arange(m * n); s = np.repeat(t * r, n); a = (i % n) / n * TAU + s * .9; w = np.stack([s * 1.1, np.cos(a) * 3.0, np.sin(a) * 3.0], 1); d = noise(w, 1.7, seed) * .026 + np.abs(noise(w, 4.2, seed + 3)) * -.016 + .034 * (np.abs(np.sin(4.5 * (a + .5 / 4.5 * np.sin(s * .7 + seed)))) ** .6 - .7); strands(st, put(push(Geo(g.v[:m * n], [f for f in g.f if max(f) < m * n], []), d)), a + .5 / 4.5 * np.sin(s * .7 + seed), mat)
    step = .50; c = max(3, int((t[-1] - t[0]) * r / step)); out = []
    for j in range(c):
        t0 = t[0] + (j + .5 + q.uniform(-.12, .12)) * (t[-1] - t[0]) / c; al = np.linspace(-1.9, 1.9, 14); out.append(sweep([(math.sin(t0 + .19 / r * x / 1.9) * (r + math.cos(x) * (k + .012)), y + math.sin(x) * (k + .012), math.cos(t0 + .19 / r * x / 1.9) * (r + math.cos(x) * (k + .012))) for x in al], .015, 7))
    st.hi(put(join(*out)), "bramble"); out = []
    for j in range(int(c * 1.4)):
        t0 = q.uniform(t[0], t[-1]); al = q.uniform(-1.1, 1.2); u = np.array([math.sin(t0), 0, math.cos(t0)]); v = np.array([math.cos(t0), 0, -math.sin(t0)]) * q.choice([-1, 1]); p = u * (r + math.cos(al) * k) + [0, y + math.sin(al) * k, 0]; L = q.uniform(.12, .26); out.append(sweep([p - v * .04, p + v * L * .5 + u * .02, p + v * L + u * q.uniform(.02, .06) + [0, q.uniform(-.04, .05), 0]], [.007, .006, .003], 5))
    st.hi(put(join(*out)), "strawlight")


def hex_window(st, put, r, wood="plumwood"):
    """A six-sided window with a wax pane that glows."""
    o, i = HEX(r + .09), HEX(r); ring = lambda d: join(*[(lambda a, b: soft_box(np.linalg.norm(b - a) + .06, .10, .16, .02, d, 3, .05, .008, j) if d else box(np.linalg.norm(b - a) + .04, .10, .16))(np.array(o[j]), np.array(o[(j + 1) % 6])).rot("z", math.degrees(math.atan2(o[(j + 1) % 6][1] - o[j][1], o[(j + 1) % 6][0] - o[j][0]))).move(*((np.array(o[j]) + o[(j + 1) % 6]) / 2), .03) for j in range(6)])
    st.hi(put(ring(True)), wood); ro, ri = HEX(r + .15), HEX(r + .03); v = [(x, y, z) for l, z in ((ro, -.10), (ro, .11), (ri, .08)) for x, y in l]; g = Geo(v, grid(6, 2, True), []); st.lo(put(facing(g, 6, (ro[0][0], ro[0][1], .5))), wood, cage=.04, dens=.9)
    st.hi(put(prism(i, .02).move(0, 0, .015)), "pane"); st.lo(put(_flat(HEX(r + .03), .02)), "pane", cage=.04, dens=1.0); st.hi(put(join(*[bevel(box(.035, 2 * r, .04).rot("z", a).move(0, 0, .035), .008, 2) for a in (0, 60, 120)])), wood)


# ------------------------------------------------------------------ honey that runs

ROUND = dict(across=(-.98, -.84, -.56, -.28, 0, .28, .56, .84, .98), rows=(.12, .28, .48, .68, .84, .94, 1.0), rest=3)          # for honey whose outline stands large against the sky


def pour(st, S, base, runs, shell, sink, mat, cage, dens, seed=0, n=300, wild=.04, rows=(.18, .42, .72, .92, 1.0), rest=0, lift=0.0, across=(-.96, -.62, 0, .62, .96)):
    """Honey poured on a top. It runs down in tongues with round, heavy ends.
    S(a, d, off): the place at the angle a, d metres down from the top, off metres above the skin. runs: (angle in degrees, length, half width in metres). lift: rounds the top of a slim cone. across: the corners of the light form over one tongue."""
    R = lambda d: np.hypot(*S(np.zeros(1), np.full(1, d), 0.0)[0][[0, 2]]); wide = [w / R(base) for _, _, w in runs]; at = [math.radians(c) for c, _, _ in runs]; near_ = lambda a, c: (a - c + math.pi) % TAU - math.pi
    def place(a, t, x, k, d):
        """a: angle at the top, t: way down 0 to 1, x: place across its tongue (-1 to 1, else outside), k: which tongue."""
        inn = np.abs(x) < 1; L = np.where(inn, np.array([r[1] for r in runs])[k], 0.0); end = np.where(inn, np.maximum(0, 1 - np.minimum(1, np.abs(x)) ** 4) ** .25, 0) * (1 if d else 1.02); low = base + (0 if not d else wild * np.sin(a * 5 + seed)) + L * end; D = low * t; u = np.clip((D - base) / np.maximum(L, .01), 0, 1) * inn; c = np.array(at)[k]
        r = np.array([R(q) for q in np.linspace(.01, base + 1.1 * max(q[1] for q in runs), 60)]); rd = np.interp(D, np.linspace(.01, base + 1.1 * max(q[1] for q in runs), 60), r); thin = R(base) / np.maximum(rd, R(base)) * (1 - .36 * np.sin(np.pi * u ** .8) + .34 * np.exp(-((u - .88) / .15) ** 2)); s = 1 + (thin - 1) * smoothstep(0, .2, u) * inn
        shell2 = shell + .10 * np.maximum(0, 1 - D / base); a2 = c + near_(a, c) * s; rim = np.minimum((1 - t) * low * 1.0, np.where(u > .02, (1 - np.abs(x)) * np.array([q[2] for q in runs])[k] * 1.6 + .3 * (1 - smoothstep(.0, .15, u)), 9)); lip = np.sqrt(np.maximum(0, 1 - (1 - np.minimum(1, rim / .24)) ** 2)); return S(np.where(inn, a2, a), D, sink + (shell2 - sink) * lip + shell * .34 * np.exp(-((u - .86) / .15) ** 2) * lip * inn) + np.stack([0 * D, lift * np.exp(-(D / .16) ** 2), 0 * D], 1)
    def form(d):
        if d: a = np.arange(n) / n * TAU; T = np.arange(1, 81) / 80
        else:
            A = []; order = np.argsort([c % TAU for c in at])
            for i, o in enumerate(order): A += [at[o] + wide[o] * x for x in across]; e = at[order[(i + 1) % len(order)]]; g = (e - at[o]) % TAU or TAU; m = 1 if g < 1.6 or not rest else rest; A += [at[o] + wide[o] + (g - wide[o] - wide[order[(i + 1) % len(order)]]) * (j + 1) / (m + 1) for j in range(m)]
            a = np.array(A); T = np.array(rows)
        x_ = np.stack([near_(a, c) / w for c, w in zip(at, wide)]); k = np.argmin(np.abs(x_), axis=0); x = x_[k, np.arange(len(a))]; N = len(a); v = np.concatenate([S(np.zeros(1), np.full(1, .004), shell) * [1 if not lift else 0, 1, 1 if not lift else 0] + [0, lift, 0]] + [place(a, np.full(N, t), x, k, d) for t in T]); f = [(0, 1 + (i + 1) % N, 1 + i) for i in range(N)] + [tuple(1 + q for q in p) for p in grid(N, len(T) - 1, True)]
        g = facing(Geo(v, f, []), 0, (0, 1, 0)); w = facing(Geo(v, f[N:], []), N * (len(T) // 2), v[1 + N * (len(T) // 2)] - [0, v[1 + N * (len(T) // 2)][1] - .3, 0]); g = Geo(v, g.f[:N] + w.f, []); return push(g, fbm(g.v, 1.3, 2, seed) * .03) if d else g
    first = count(st); st.both(form, mat, cage=cage, dens=dens, smooth=True); alone(st, (0, 14, 0), *first)


# ------------------------------------------------------------------ the houses of straw

class Skep:
    """The outline of a hive, from the ground to the top."""
    def __init__(s, shape): s.line = np.array(spline(shape, 400)); s.far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.line, axis=0), axis=1))]); s.end = s.far[-1]; s.top = s.line[-1, 1]
    def reach(s, y): return float(np.interp(y, s.line[:, 1], s.line[:, 0]))
    def skin(s, a, d, off):
        q = s.end - np.asarray(d); r, y = np.interp(q, s.far, s.line[:, 0]), np.interp(q, s.far, s.line[:, 1]); r2, y2 = np.interp(q - .08, s.far, s.line[:, 0]), np.interp(q - .08, s.far, s.line[:, 1]); t = np.stack([r - r2, y - y2]) / np.maximum(np.hypot(r - r2, y - y2), 1e-6); r, y = np.maximum(r + t[1] * off, 0), y - t[0] * off; return np.stack([np.sin(a) * r, y, np.cos(a) * r], 1)
    def wall(s, turn, y):
        """Moves a form from the wall (z outward) to its place on the hive, leaning back as the hive does."""
        lean = math.degrees(math.atan2(s.reach(y - .05) - s.reach(y + .05), .10)); return lambda g: g.rot("x", -lean).move(0, y, s.reach(y) + .10).rot("y", turn)


def ropes(st, S, N, k, sides, cut, first=.19, upto=2, dens=.72, start=180, put=lambda g: g):
    """The straw of a hive. Below `cut` rings the surface is `strawbase`: that part stays when the house burns. Gives the height of the cut."""
    ys = [float(np.interp(first + (S.end - .50 * min(1, S.top / 3)) * i / (N - 1), S.far, S.line[:, 1])) for i in range(N)]
    for i, y in enumerate(ys): straw_ring(st, S.reach(y) - .10 - .10 * float(np.interp(y, S.line[:, 1], S.end - S.far) < 1.05), y, k, i + 1, put=put, mat="strawbase" if i < cut else "straw")
    def pro(i): y = ys[i]; e = .05; n_ = unit([2 * e, S.reach(y - e) - S.reach(y + e)]); return (S.reach(y) - .10 + n_[0] * (k - .005), y + n_[1] * (k - .005))
    val = lambda i: (S.reach((ys[i] + ys[i + 1]) / 2) + .012, (ys[i] + ys[i + 1]) / 2); low = [(S.reach(0) + .06, -.15)]; top = [val(cut - 1)] if cut else low
    for i in range(cut): low += [pro(i), val(i)]
    for i in range(cut, N - upto): top += [pro(i)] + ([val(i)] if i < N - upto - 1 else [val(i)] if upto else [(.10, ys[i] + .20)])
    if cut: st.lo(put(lathe(low, sides, start=start)), "strawbase", cage=.20, dens=dens)
    st.lo(put(lathe(top, sides, start=start)), "straw", cage=.20, dens=dens); inner = [(S.reach(y) - .22, y) for y in np.linspace(0, S.top * .86, 8)] + [(.05, S.top - .12)]; st.hi(put(lathe(inner, 60)), "strawdark"); return val(cut - 1)[1] if cut else 0


def doorway(st, zf):
    """A door under a hood of rope, and a step of wax. zf: the plane of the door."""
    w, h = .82, 1.30; o = arch(w, h, 30); back = zf - .65; st.hi(prism(o, .06).move(0, .02, zf - .06), "door"); st.hi(join(*[bevel(box(w / 5 - .012, 1.4, .03), .008, 2).move(-w / 2 + w / 5 * (i + .5), .66, zf - .02) for i in range(5)]), "door"); st.lo(_flat(arch(w, h, 6), 0).move(0, .02, zf - .02), "door", cage=.06, dens=1.1); st.hi(prism(HEX(.15), .05).move(0, .92, zf + .01), "pane"); st.hi(ball(.045, 20, 12).move(.27, .58, zf + .04), "brass"); st.hi(bevel(box(.05, .28, .05), .01, 2).rot("z", 30).move(0, .92, zf + .03), "brass")
    g = (lambda o_: Geo([(x, y + .02, z) for z in (back, zf + .02) for x, y in o_], grid(len(o_) - 1, 1), []))(arch(w + .10, h + .06, 30)[1:] + [arch(w + .10, h + .06, 4)[0]]); st.hi(g, "plumwood"); st.hi(g.flip(), "plumwood")
    line = lambda d: [(-w / 2 - .12, -.10, zf - .02)] + [(x * 1.27, y * 1.10, zf - .02) for x, y in arch(w, h, HI(d, 30, 5))[2:][::-1]] + [(w / 2 + .12, -.10, zf - .02)]; first = count(st)
    P = resample(np.array(line(True)), 90); n = 40; s_ = np.repeat(np.linspace(0, 3.6, 90), n); a = (np.arange(90 * n) % n) / n * TAU + s_ * 1.2; q_ = np.stack([s_ * 1.1, np.cos(a) * 3, np.sin(a) * 3], 1); r_ = sweep(P, .15, n, up=(0, 0, 1)); r_ = push(Geo(r_.v, r_.f[:-2], []), noise(q_, 1.7, 5) * .020 - np.abs(noise(q_, 4.2, 9)) * .014 + .026 * (np.abs(np.sin(4.5 * a)) ** .6 - .7)); strands(st, r_, a, "strawbase"); st.hi(join(*[sweep([P[min(89, max(0, round(i + x * 2.2)))] + (np.cos(x) * np.array([0, 0, 1.]) + np.sin(x) * unit(np.cross(P[min(i + 1, 89)] - P[i - 1], [0, 0, 1.]))) * .158 for x in np.linspace(-1.9, 1.9, 12)], .016, 7) for i in range(6, 86, 11)]), "bramble"); st.lo(sweep(line(False), .16, 5, up=(0, 0, 1), caps=False), "strawbase", cage=.06, dens=.9); alone(st, (0, 18, 0), *first)
    st.lo(Geo([(x, y, z) for z in (back, zf - .05) for x, y in ((-w / 2 - .1, 0), (-w / 2 - .1, 1.0), (0, 1.5), (w / 2 + .1, 1.0), (w / 2 + .1, 0))], [(i, i + 1, i + 6, i + 5) for i in range(4)][::1], []).flip(), "plumwood", cage=.06, dens=.4)
    st.both(lambda d: (lambda g: push(g, fbm(g.v, 2, 2, 3) * .012) if d else g)(_fine(bevel(prism(HEX(.66), .34), .06, 4), .06).rot("x", 90).move(0, -.02, zf + .22) if d else flat_sides(Geo(*(lambda p: (p.v, p.f[1:], []))(prism(HEX(.66), .34))).rot("x", -90).move(0, -.02, zf + .22))), "waxstep", cage=.06, dens=.8)


def handle(st, y, r=.07):
    """A loop of straw with a frayed end, on the top."""
    first = count(st); loop = [(-.10, 0, 0), (-.20, .25, 0), (-.08, .50, .01), (.12, .46, .02), (.15, .22, .01), (.07, .02, 0)]; st.both(lambda d: (lambda g: push(g, noise(g.v * [1, 1, 1], 16, 2) * .012) if d else g)(sweep(spline(loop, HI(d, 60, 7)), r, HI(d, 20, 4), up=(0, 0, 1), caps=False)).move(0, y, 0), "straw", cage=.03, dens=1.0); alone(st, (0, 24, 0), *first)


def loose(st, S, seed, n, y1):
    """Straws that stand off the outline."""
    def form(d):
        out = []; q = np.random.RandomState(seed)
        for i in range(n): t, y = q.uniform(0, TAU), q.uniform(.4, y1); u = np.array([math.sin(t), 0, math.cos(t)]); v = np.array([math.cos(t), 0, -math.sin(t)]) * q.choice([-1, 1]); p = u * (S.reach(y) + .10) + [0, y, 0]; out.append(sweep([p, p + v * .16 + u * .06, p + v * .34 + u * q.uniform(.08, .16) + [0, q.uniform(-.10, .08), 0]], [.018, .014, .003], HI(d, 8, 3), caps=False))
        return join(*out)
    first = count(st); st.both(form, "strawlight", cage=.015, dens=.6); alone(st, (0, 30, 0), *first)


TALL = Skep([(1.24, 0), (1.42, .75), (1.38, 1.55), (1.14, 2.3), (.78, 2.86), (.36, 3.22), (.12, 3.34)])
WIDE = Skep([(1.72, 0), (1.90, .60), (1.78, 1.22), (1.36, 1.80), (.78, 2.18), (.34, 2.36), (.10, 2.40)])
SMALL = Skep([(.80, 0), (.90, .36), (.80, .78), (.52, 1.14), (.22, 1.32), (.07, 1.36)])
SLIM = Skep([(1.12, 0), (1.24, .8), (1.16, 1.9), (1.00, 2.8), (.72, 3.55), (.34, 4.02), (.11, 4.14)])
CUTS = {}          # where a burned house ends


def hive0(st):
    """The house of one family: a tall hive, 3.9 m, with honey over the top. Door +z."""
    S = TALL; CUTS[0] = ropes(st, S, 9, .240, 10, 5); doorway(st, 1.60)
    for t, y, r in ((62, 1.42, .25), (-60, 1.30, .27), (178, 1.35, .28)): hex_window(st, S.wall(t, y), r)
    pour(st, S.skin, 1.38, [(24, .86, .27), (98, .55, .24), (168, .95, .27), (236, .60, .24), (-46, 1.05, .29)], .25, -.04, "honey", .16, 1.0, 4, **ROUND); handle(st, 3.44); loose(st, S, 8, 6, 2.2)


def hive1(st):
    """A wide hive with a small one grown to its side: grandparents and a child. 2.9 m tall, 4.6 m wide. Door +z."""
    S = WIDE; CUTS[1] = ropes(st, S, 7, .245, 11, 4); doorway(st, 2.18); c = (2.30, 0, .45); ropes(st, SMALL, 5, .19, 8, 0, .15, 0, .66, put=lambda g: g.move(*c))
    for t, y, r in ((-56, 1.15, .28), (184, 1.15, .28)): hex_window(st, S.wall(t, y), r)
    w = SMALL.wall(20, .58); hex_window(st, lambda g: w(g).move(*c), .19, "plumhigh")
    pour(st, S.skin, 1.36, [(26, .60, .30), (128, .70, .29), (222, .80, .29), (-42, .98, .32)], .30, -.04, "honey", .16, .95, 7, **ROUND); handle(st, 2.50); loose(st, S, 5, 4, 1.4)


def hive2(st):
    """A slim tall hive that leans a little, with a honey dipper stuck in its top. 5.6 m. Door +z."""
    S = SLIM; CUTS[2] = ropes(st, S, 11, .240, 9, 5); doorway(st, 1.42)
    for t, y, r in ((-52, 1.25, .23), (24, 2.26, .24), (170, 1.6, .26)): hex_window(st, S.wall(t, y), r, "plumhigh" if y > 2 else "plumwood")
    pour(st, S.skin, 1.38, [(80, 1.35, .26), (152, .60, .23), (222, 1.0, .26), (-52, .75, .26)], .25, -.04, "honey", .16, .95, 9, **ROUND)
    first = count(st); put = lambda g: g.rot("z", -15).rot("x", 8).move(0, 4.12, 0); G = [(.075, -.3), (.075, .55)] + [q for i in range(5) for q in ((.075 + .17 * math.sin((i + .6) / 5.2 * math.pi), .60 + i * .15), (.09 + .17 * math.sin((i + .6) / 5.2 * math.pi), .68 + i * .15), (.10, .71 + i * .15))] + [(0, 1.38)]
    st.hi(put(lathe(fillet(G, .018, 3), 60)), "dipper"); st.lo(put(lathe([(.08, -.3), (.08, .56), (.22, .66), (.27, .98), (.21, 1.26), (0, 1.40)], 8)), "dipper", cage=.10, dens=1.0); alone(st, (0, 26, 0), *first); loose(st, S, 11, 4, 2.6)


HIVES = {"hive0": (hive0, TALL, 10), "hive1": (hive1, WIDE, 11), "hive2": (hive2, SLIM, 9)}


def hive_burned(st, name):
    """What the fire leaves: the lower ropes with a black, torn edge, and two bent hoops."""
    k = int(name[-1]); _, S, _ = HIVES[name]; y0 = CUTS[k]; r = S.reach(y0); teeth = np.random.RandomState(k + 3).uniform(.05, .62, 9); teeth[::2] *= .35
    def crown(d):
        n = HI(d, 320, 18); a = np.arange(n) / n * TAU; up = np.interp(a / TAU * 9 % 9, np.arange(10), np.append(teeth, teeth[0])) + (.05 * noise(np.stack([a * 14, 0 * a, 0 * a], 1), 1.0, 2) if d else 0); rows = np.linspace(0, 1, HI(d, 30, 1) + 1)
        shell_ = lambda off, s: facing(Geo(np.concatenate([S.skin(a, S.end - np.interp(y0 - .12 + (up + .12) * t, S.line[:, 1], S.far), off) for t in rows]), grid(n, len(rows) - 1, True), []), 0, (0, 0, s)); o = shell_(.09, 1); i = shell_(-.12, -1); g = join(o, i)
        m = len(o.v); lip = Geo(g.v, [(m - n + j, m - n + (j + 1) % n, len(g.v) - n + (j + 1) % n, len(g.v) - n + j) for j in range(n)], []); lip = facing(lip, 0, (0, 1, 0)); g = join(g, lip); return push(g, fbm(g.v, 5, 3, 2) * .04) if d else g
    st.both(crown, "char", cage=.10, dens=.62); st.both(lambda d: (lambda g: push(g, fbm(g.v, 1.5, 3, 4) * .10) if d else g)(lathe([(r - .10, y0 - .10), (r * .45, y0 - .34), (0, y0 - .26)], HI(d, 90, 9))), "char", cage=.12, dens=.4)
    first = count(st); hoop = lambda t, b: [(math.cos(t) * r * .92 * math.cos(q), y0 - .15 + (S.top - y0) * b * math.sin(q), math.sin(t) * r * .92 * math.cos(q)) for q in np.linspace(0, 1, 9) * math.pi]
    for t, b, stop in ((.4, .80, 9), (1.9, .66, 6)): st.both(lambda d: sweep(spline(hoop(t, b)[:stop], HI(d, 60, 5)), np.linspace(.050, .030, HI(d, 60, 5)), HI(d, 12, 3), up=(0, 1, .3), caps=False), "char", cage=.03, dens=.6)
    alone(st, (0, 9, 0), *first)


def hive_far(st, name):
    """Under 120 triangles."""
    _, S, _ = HIVES[name]; first = count(st); p = [(S.reach(y) + .11, y - (.15 if y == 0 else 0)) for y in np.array([0, .22, .50, .74]) * S.top]; st.lo(lathe(p + [(.10, S.top + .06)], 8 if name == "hive0" else 7, start=180), "straw", cage=.32, dens=.36)
    h = [S.skin(np.zeros(1), np.full(1, d), .24)[0] for d in (1.5, .80, .004)]; st.lo(lathe([(q[2], q[1]) for q in h], 7), "honey", cage=.24, dens=.36); st.los[-1].aside = np.array((0, 14, 0), float) if "bake" in DO else st.los[-1].aside
    zf = {"hive0": 1.60, "hive1": 2.18, "hive2": 1.42}[name]; st.lo(_flat(arch(1.10, 1.42, 4), 0).move(0, 0, zf + .06), "door", cage=.20, dens=.6)
    for t, y, r in {"hive0": ((62, 1.42, .25), (-60, 1.30, .27)), "hive1": ((-56, 1.15, .28),), "hive2": ((-52, 1.25, .23), (36, 2.32, .24))}[name]: st.lo(S.wall(t, y)(_flat(HEX(r + .10), -.05)), "pane", cage=.30, dens=.6)
    if name == "hive1": st.lo(lathe([(SMALL.reach(y) + .09, y) for y in (0, .75)] + [(.05, 1.42)], 5).move(2.30, 0, .45), "straw", cage=.24, dens=.34)
    if name == "hive2": st.lo(lathe([(.08, 0), (.26, .80), (0, 1.4)], 4).rot("z", -15).rot("x", 8).move(0, 4.12, 0), "dipper", cage=.12, dens=.5); st.los[-1].aside = np.array((0, 26, 0), float) if "bake" in DO else st.los[-1].aside


# ------------------------------------------------------------------ the hill of cells

MID, RAD, COLLAR = np.array([0, -.6, 0]), 5.0, .46
LIDS = [(-62, 21), (-31, 20), (0, 21), (31, 20), (62, 21), (-42, 49), (0, 50), (42, 49)]          # turn around y from +z, height in degrees


def lid_place(i):
    """Middle of the collar's face, and the axes: right, up, out."""
    a, b = map(math.radians, LIDS[i]); n = np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)]); x = unit(np.cross([0, 1., 0], n)); return MID + n * (RAD + COLLAR), np.stack([x, np.cross(n, x), n], 1)


def set_on(i, lift=0.0): p, M = lid_place(i); return lambda g: Geo((g.v + [0, 0, lift]) @ M.T + p, g.f, g.seams)


def collar(d, r0=1.12, r1=.90, deep=.62):
    """The six-sided wall around a lid. Face at z 0."""
    a = np.arange(HI(d, 180, 6)) / HI(d, 180, 6) * TAU + math.radians(30); k = hexed(a) if d else np.ones(6); rows = [(r0 + .10, -.72), (r0, -.12), (r0 - .05, 0), (r1 + .03, .0), (r1, -.10), (r1 - .02, -deep)] if d else [(r0 + .10, -.72), (r0 - .02, 0), (r1 + .02, 0), (r1 - .02, -deep)]
    if d: rows = resample(np.array(rows), 60)
    v = [(math.cos(t) * r * q, math.sin(t) * r * q, z) for r, z in rows for t, q in zip(a, k)]; g = facing(Geo(v, grid(len(a), len(rows) - 1, True), []), 0, (1, .6, 0)); return push(g, fbm(g.v, 1.8, 3, 5) * .05 + np.abs(noise(g.v * [1, 1, .4], 5, 2)) * .016) if d else flat_sides(g)


BUMPS = [((0, .80, -.60), .75, .42), ((-.86, .34, -.40), .95, .40), ((.88, .22, -.42), .70, .36), ((-.30, .45, -.84), .60, .40), ((.45, .60, -.66), .55, .34)]
def mound(p):
    """How far the hill stands out in each direction (unit vectors): grown, not turned on a wheel. A skirt at its foot."""
    out = sum(h * gauss(np.linalg.norm(p - unit(c), axis=1), 0, w) for c, h, w in BUMPS) + .16 * noise(p, 2.2, 3) + .30 * np.exp(-np.maximum(p[:, 1] - .08, 0) / .12)
    calm = np.min([np.linalg.norm(p - lid_place(i)[1][:, 2], axis=1) for i in range(8)], axis=0); return out * smoothstep(.20, .56, calm)


def cells_in(p, e, k, kind, inn=1.0):
    """What each point of a comb is: how high it stands, and its surface (0 empty and deep, 1 honey, 2 closed with wax, 3 the wall). The walls are thin and uneven."""
    lo_ = .012 + .030 * np.clip(.5 + noise(p, 1.6, 8), 0, 1); rim = 1 - smoothstep(lo_, lo_ + .055, e); K = kind[k]; depth = np.array([.27, .075, -.045])[K]; full = np.array([1., 1., .55])[K]; bowl = np.array([0, .03, .02])[K] * smoothstep(.02, .22, e)
    return ((.045 + .035 * noise(p, 2.6, 4)) * rim * full - (depth - bowl) * (1 - rim)) * inn, np.where((rim > .42) & (K != 2), 3, K)


def kinds(at, seed, dry=.30, shut=.20):
    """Cells of one sort stand together, as bees fill them."""
    n = noise(np.asarray(at), .85, seed) + np.random.RandomState(seed).uniform(-.28, .28, len(at)); a, b = np.quantile(n, [dry, 1 - shut]); return np.where(n < a, 0, np.where(n > b, 2, 1))


def lobe(st, w, h, seed, thick=.50, sway=.0, curl=.0, levels=(0, .24, .47, .68, .85, .97), put=lambda g: g, dens=.62, s=.235, flat=.62):
    """A comb that grew free: broad, a little bent, with cells on both sides and a thin pale lip. It stands on y 0 and looks to +z and -z."""
    top = lambda t: np.sqrt(np.maximum(0, 1 - np.maximum(0, (t - flat) / (1 - flat)) ** 2.3)); half = lambda t, side: w * (.80 + .20 * np.sin(np.minimum(1, t * 1.25) * math.pi * .62)) * (1 + .055 * np.sin(t * 6.5 + seed * 2 + side * 1.7) + .03 * np.sin(t * 15 + seed + side)) * top(t)
    bend = lambda v: v + np.stack([sway * h * (v[:, 1] / h) ** 2, 0 * v[:, 0], curl * h * (v[:, 1] / h) ** 2 + .06 * np.sin(v[:, 0] * 1.1 + seed)], 1); flatp = lambda u, t: np.stack([u * np.where(u < 0, half(t, -1), half(t, 1)), t * h, 0 * t], 1)
    nu, nv = 230, 280; U, V = np.meshgrid(np.linspace(-1, 1, nu + 1), 1 - (1 - np.linspace(0, 1, nv + 1)) ** 1.35); p = flatp(U.ravel(), V.ravel()); q = np.linspace(0, 1, 160) ** .6; edge = np.concatenate([flatp(np.full(160, -1.), q), flatp(np.full(160, 1.), q)])
    def away(x): return np.concatenate([np.min(np.linalg.norm(x[i:i + 3000, None, :2] - edge[None, :, :2], axis=2), axis=1) for i in range(0, len(x), 3000)])
    ax, ay = np.meshgrid(np.arange(-14, 15), np.arange(-2, int(h / s / 1.5) + 3)); seeds = np.stack([(ax + .5 * (ay % 2)).ravel() * s * 1.732, ay.ravel() * s * 1.5, 0 * ax.ravel()], 1).astype(float); inside = np.abs(seeds[:, 0]) < np.where(seeds[:, 0] < 0, half(np.clip(seeds[:, 1] / h, 0, 1), -1), half(np.clip(seeds[:, 1] / h, 0, 1), 1)); ok = inside & (away(seeds) > s * 1.75)
    kind = kinds(seeds * [1, 1, 1], seed); kind[~ok] = 2; e, k = near(p, seeds, np.zeros(len(seeds))); ed = away(p); lip = np.sqrt(np.maximum(0, 1 - (1 - np.minimum(1, ed / .26)) ** 2)); whole = ok[k].astype(float); dz, kk = cells_in(p, e, k, kind, whole); kk = np.where(whole > 0, kk, 3); f = grid(nu, nv); z = thick / 2 * lip * (1 + .10 * noise(p, 1.2, seed)) + dz
    for m in (1, -1): split(st, put(facing(Geo(bend(p + np.stack([0 * z, 0 * z, z * m], 1)), f, []), nu * 100 + 100, (0, 0, m))), kk, ("deepwax", "cellhoney", "capwax", "combwax"))
    st.hi(put(sweep(bend(np.concatenate([edge[:160] * [.985, 1, 1], edge[160:][::-1] * [.985, 1, 1]])), .055, 8, up=(0, 0, 1))), "combwax")
    q = np.linspace(0, 1, 90) ** .6 * (1 - .10 / h); rim = np.concatenate([np.stack([-np.maximum(half(q, -1) - .10, 0), q * h], 1), np.stack([np.maximum(half(q, 1) - .10, 0), q * h], 1)[::-1]]); zs = np.linspace(-.36, .36, 9) * thick
    st.hi(put(facing(Geo(bend(np.array([(x, y, z) for z in zs for x, y in rim])), grid(179, 8), []), 180 * 4 + 30, (-1, 0, 0))), "combwax")
    L = np.array(levels); n = len(L); inn = lambda side: np.maximum(half(L, side) - .16, .05); body = np.concatenate([np.stack([-inn(-1), L * h - .10 * (L > .9), 0 * L], 1), np.stack([inn(1), L * h - .10 * (L > .9), 0 * L], 1)]); face = [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)]
    for m in (1, -1): st.lo(put(facing(Geo(bend(body + [0, 0, m * thick * .47]), face, []), 0, (0, 0, m))), "combwax", cage=.12, dens=dens)
    ring = [i for i in range(n)] + [n + i for i in range(n)][::-1]; out = np.concatenate([np.stack([-half(L, -1), L * h, 0 * L], 1), np.stack([half(L, 1), L * h, 0 * L], 1)]); v = np.concatenate([body[ring] + [0, 0, thick * .47], out[ring], body[ring] - [0, 0, thick * .47]]); c = 2 * n; g = Geo(bend(v), [(j * c + i, j * c + i + 1, (j + 1) * c + i + 1, (j + 1) * c + i) for j in (0, 1) for i in range(c - 1)], []); st.lo(put(facing(g, 0, (-1, 0, .5))), "combwax", cage=.26, dens=dens * .8)


def relaxed(small, big):
    """Moves the small cells apart until most of them are six-sided."""
    p = ico(1, 5).v; p = p[p[:, 1] > -.12]; w = np.concatenate([np.full(len(big), .95 / RAD), np.zeros(len(small))])
    for _ in range(60):
        k = near(p, np.concatenate([big, small]), w)[1] - len(big)
        for i in range(len(small)):
            if (k == i).any(): small[i] = unit(p[k == i].mean(0))
    return small


def combhill(st):
    """The landmark: a grown mound of wax cells with eight collars for the lids and three tall combs behind. 11 m wide, 8 m high. The lids look to +z."""
    n_ = [lid_place(i)[1][:, 2] for i in range(8)]; F = 420; i = np.arange(F); y = 1 - (i + .5) / F * 1.25; t = i * 2.39996; small = np.stack([np.cos(t) * np.sqrt(np.maximum(0, 1 - y * y)), y, np.sin(t) * np.sqrt(np.maximum(0, 1 - y * y))], 1); q = np.random.RandomState(5)
    small = small[np.min([np.linalg.norm(small - u, axis=1) for u in n_], axis=0) > .27]; small = np.array([unit(u + w) for u, w in zip(small, q.normal(0, .045, small.shape))]); small = relaxed(small, np.array(n_)); seeds = np.concatenate([n_, small]) * RAD; weight = np.concatenate([np.full(8, .95), q.uniform(-.03, .05, len(small))]); kind = np.concatenate([np.full(8, 2), kinds(small * 3.2, 3, .30, .13)])
    # At the front no cell is an open dark hole: the hot lid must be the only thing there that catches the eye.
    front = np.concatenate([np.zeros(8, bool), small[:, 2] > -.10]); some = np.arange(len(kind)) % 3; kind = np.where(front & (kind == 0), np.where(some == 0, 1, 2), np.where(front & (kind == 1) & (some == 1), 2, kind))
    g = ico(1, 7); keep_ = [f for f in g.f if min(g.v[a][1] for a in f) > -.02]; used = np.unique(np.array(keep_)); back = np.zeros(len(g.v), int); back[used] = np.arange(len(used)); u = g.v[used]; f = [tuple(back[list(a)]) for a in keep_]
    e, k = near(u * RAD, seeds, weight); dz, kk = cells_in(u * RAD, e * 1.0 - .03, k, kind, np.where(k < 8, 0, 1.25)); kk[k < 8] = 3; r = RAD + mound(u) + dz + .02 * noise(u, 9, 1); split(st, Geo(u * r[:, None] + MID, f, []), kk, ("deepwax", "cellhoney", "capwax", "wax"))
    def dome():
        el = [-3, 9, 24, 42, 60, 77]; n = 16; v = []
        for b in el: v += [(math.sin(a) * math.cos(math.radians(b)), math.sin(math.radians(b)), math.cos(a) * math.cos(math.radians(b))) for a in np.arange(n) / n * TAU]
        v = np.array(v + [(0, 1, 0)]); v = v * (RAD + mound(v))[:, None] * 1.008 + MID; m = len(el) - 1; return Geo(v, grid(n, m, True) + [(m * n + i, m * n + (i + 1) % n, len(v) - 1) for i in range(n)], [(0 + j * n, (j + 1) * n) for j in range(m)])
    g = dome(); st.lo(facing(g, 20, g.v[20] - MID), "wax", cage=.42, dens=.50)
    first = count(st)
    for i in range(8): put = set_on(i); st.both(lambda d: put(collar(d)), "waxcollar", cage=.08, dens=.58); bottom = lambda d: _flat(HEX(.90), -.50) if not d else (lambda g: Geo(g.v + np.stack([0 * g.v[:, 0], 0 * g.v[:, 0], .05 * noise(g.v, 2, i)], 1), g.f, []))(_fine(_flat(HEX(.90), -.50), .06)); st.both(lambda d: put(bottom(d)), "cuphoney", cage=.08, dens=.42)
    alone(st, (0, 16, 0), *first)
    for i, (at, turn, lean, w, h, seed, sway, curl) in enumerate((((-1.2, 1.3, -1.7), 8, -6, 2.35, 6.7, 3, -.10, -.10), ((2.2, 1.3, -2.6), -14, -8, 1.85, 5.2, 4, .20, -.12), ((-3.5, .5, -2.4), 26, -8, 1.45, 5.0, 7, -.22, -.10))):
        first = count(st); lobe(st, w, h, seed, .62 if i == 0 else .54, sway, curl, (0, .3, .58, .82, .96) if i else (0, .24, .47, .68, .85, .97), lambda g: g.rot("x", lean).rot("y", turn).move(*at), .56); alone(st, (0, 30 + 12 * i, 0), *first)
    def skin(a, d, off): g_ = np.asarray(d) / RAD; w = np.stack([np.sin(a) * np.sin(g_), np.cos(g_), np.cos(a) * np.sin(g_)], 1); return w * np.reshape(RAD + mound(w) + off, (-1, 1)) + MID
    pour(st, skin, 1.75, [(19, 4.1, .34), (-20, 3.2, .31), (92, 3.4, .40), (-96, 2.6, .38)], .26, -.14, "honey", .22, .62, 3, 420, .10, (.28, .56, .80, .93, 1.0), 2)


def comb0(st):
    """A free comb that leans, 4.2 m tall. Stands beside the hill and in the fields."""
    lobe(st, 1.35, 4.2, 11, .46, .20, -.10, (0, .3, .58, .82, .96), lambda g: g.move(0, -.2, 0), .60)


def comb1(st):
    """A low broad comb, 2.6 m tall."""
    lobe(st, 1.55, 2.8, 14, .46, -.16, .10, (0, .36, .68, .95), lambda g: g.move(0, -.2, 0), .60, flat=.45)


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


def hanging(st, at, L, r, mat, to=(0, 0, 0), dens=1.0, n=6):
    """A string of honey with a round, heavy drop at its end. at: where it leaves the wax, L: its length."""
    at = np.array(at, float); P = np.array([(0, .16, -.05), (0, -.04, .04), (0, -.45 * L, .02), (0, -.80 * L, .01), (0, -.80 * L - r * 1.1, .01), (0, -.80 * L - r * 2.2, .01), (0, -.80 * L - r * 2.8, .01)]) + at + np.outer([0, .2, .7, 1, 1, 1, 1], to); R = [r * .7, r * .95, r * .55, r * 1.05, r * 1.55, r * 1.05, .010]
    st.both(lambda d: sweep(spline(P, 60) if d else P, np.interp(np.linspace(0, 1, HI(d, 60, 7)), np.linspace(0, 1, 7), R), HI(d, 22, n), up=(0, 0, 1), caps=False), mat, cage=.05, dens=dens)


def lid_hot(st):
    """The fire is behind it: swollen like a bubble, cracked, and its edge melts in long drips."""
    h = lambda x, y, t: .70 * (1 - t ** 2.6) + .05 * x - .02
    def form(d):
        g = disc(d, .95, h, 13, 3)
        if d: w = fbm(g.v, 2.4, 3, 6) * .06 + .05 * np.maximum(0, noise(g.v, 3.3, 2)); g = push(g, w)
        return g
    st.both(form, "hotwax", cage=.13, dens=1.25)
    first = count(st)
    for x, L, r in ((-.52, 1.05, .085), (-.10, 1.45, .10), (.30, .85, .075), (.62, 1.20, .085)): hanging(st, (x, -.72 + .12 * abs(x), .24), L, r, "hothoney", (x * .05, 0, -.14), 1.0, 5)
    alone(st, (0, 5, 0), *first)


def lid_open(st):
    """After flame or wheel: a torn ring of wax that curls outward, with strings of honey."""
    q = np.random.RandomState(6); teeth = q.uniform(.50, .84, 14)
    def form(d):
        N, M = HI(d, 260, 14), HI(d, 24, 2); a = np.arange(N) / N * TAU + math.radians(30); k = hexed(a); inn = np.interp(a - a[0], np.arange(15) / 14 * TAU, np.append(teeth, teeth[0])); v = []
        for j in range(M + 1): t = j / M; r = .95 * (1 - t) + inn * t; v += list(np.stack([np.cos(a) * r * (1 + (k - 1) * (1 - t)), np.sin(a) * r * (1 + (k - 1) * (1 - t)), .02 + .30 * t ** 1.6 * (1.4 - inn)], 1))
        g = facing(Geo(v, grid(N, M, True), []), 1, (0, 0, 1)); g = push(g, fbm(g.v, 4, 3, 2) * .025) if d else g; return two_sided(g, (0, 0, .05))
    st.both(form, "lidwax", cage=.05, dens=1.1); first = count(st)
    for x, L in ((-.30, .70), (.16, .95), (.45, .55)): hanging(st, (x, -.70, .10), L, .065, "honey", (0, 0, 0), 1.0, 5)
    alone(st, (0, 5, 0), *first)


def drip(st, hot=False):
    """One string of honey, 1 m long. Origin: where it hangs. Stretch it in y."""
    p = [(.16, .02), (.10, -.06), (.050, -.22), (.036, -.55), (.066, -.76), (.112, -.90), (.086, -1.0), (.03, -1.045), (0, -1.05)]; st.both(lambda d: lathe(spline(p, 70) if d else [p[i] for i in (0, 1, 2, 3, 4, 5, 6, 8)], HI(d, 40, 6)), "hotstring" if hot else "honeystring", cage=.03, dens=1.0)


# ------------------------------------------------------------------ bees

def bee(st, fly=False, yawn=False):
    """A round bee, 0.95 m long, looks to +z. It sleeps: half shut eyes behind the goggles, a collar of fluff. `beefly` hangs in the air with wings out, `bee` has folded wings, `beeyawn` yawns."""
    b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 5).scale(sx, sy, sz).move(x, y, z); P = [b(.37, 0, .36, -.10, 1.0, .95, 1.08), b(.30, 0, .43, .27, 1.05, .97, .95), b(.10, .13, .36, .485, 1, .8, .7), b(.10, -.13, .36, .485, 1, .8, .7)]
    first = count(st); h = smooth_ = melt(P, .016, 6); h = push(h, (noise(h.v, 22, 3) * .012 + np.abs(noise(h.v, 40, 4)) * .012) * (1 - .75 * smoothstep(.25, .42, h.v[:, 2]))); st.hi(h, "beefur"); st.hi(lathe([(.045, 0), (.02, .09), (0, .13)], 20).rot("x", -90).move(0, .34, -.49), "ink")
    # The light form has its corners where the outline shows: twelve around the body, fourteen around the head.
    def shape(n, rows, start): v = [(math.sin(a) * r, y + math.cos(a) * r * .97, z) for r, y, z in rows[:-1] for a in np.arange(n) / n * TAU] + [(0, rows[-1][1], rows[-1][2])]; m = len(rows) - 1; return Geo(v, grid(n, m - 1, True) + [((m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n) for i in range(n)], [])
    head = shape(13, [(.318, .425, .16), (.322, .43, .30), (.235, .42, .47), (0, .41, .565)], 0); st.lo(facing(head, 0, (0, 1, 0)), "beefur", cage=.085, dens=1.35, like=smooth_); body = shape(10, [(.362, .388, .115), (.390, .365, -.02), (.340, .355, -.30), (.190, .352, -.46), (0, .35, -.515)], 0); st.lo(facing(body, 10, (0, 1, 0)), "beefur", cage=.07, dens=1.0, like=smooth_)
    skin = lambda x, y: .010 + max(.27 + .288 * math.sqrt(max(0, 1 - ((y - .43) / .292) ** 2 - (x / .316) ** 2)), .485 + .07 * math.sqrt(max(0, 1 - ((y - .36) / .08) ** 2 - ((abs(x) - .13) / .10) ** 2)))
    if yawn: o = [(math.cos(a) * .072, .285 + math.sin(a) * .088) for a in np.linspace(0, TAU, 40)]; st.hi(Geo([(x, y, skin(x, y) + .006) for x, y in o[:-1]] + [(0, .285, skin(0, .285) + .006)], [(i, (i + 1) % 39, 39) for i in range(39)], []), "ink"); st.hi(ball(.05, 24, 12).scale(1, .8, .3).move(0, .245, skin(0, .245) + .004), "tongue"); st.hi(sweep([(x, y, skin(x, y) + .004) for x, y in o], .010, 8), "ink")
    else: st.hi(join(*[sweep([(s * x, y, skin(x, y)) for x, y in spline([(0, .292), (.05, .288), (.10, .312), (.135, .352)], 24)], .012, 8) for s in (-1, 1)]), "ink")
    alone(st, (0, 3, 0), *first)
    # The collar: tufts that stand off, long and short.
    first = count(st); n = 10; q = np.random.RandomState(6); tip = np.array([.462, .425, .450, .430, .468, .428, .455, .422, .460, .432]); at = np.arange(n) + q.uniform(-.20, .20, n); turn = lambda i, r, z: (math.sin(i / n * TAU) * r, .395 + math.cos(i / n * TAU) * r * .97, z)
    def ruff(d):
        """Ten big tufts. From behind only their tips can be seen, so only the tips have a back."""
        if not d: v = [turn(i + .5, .300, .245) for i in range(n)] + [turn(at[i], tip[i], .06) for i in range(n)] + [turn(i + .5, .372, .12) for i in range(n)]; return Geo(v, [(i, (i + 1) % n, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, 2 * n + i) for i in range(n)] + [(i, 2 * n + i, n + i) for i in range(n)], []), Geo(v, [(n + i, 2 * n + (i - 1) % n, 2 * n + i) for i in range(n)], [])
        m = 640; a = np.arange(m) / m * n; near_ = np.abs((a[:, None] - at[None] + n / 2) % n - n / 2); k = near_.argmin(1); x = near_.min(1) / .5; far = .372 + (tip[k] - .372) * np.maximum(0, 1 - x) ** .85; v = []
        for t in np.linspace(0, 1, 50): comb = np.sin(a / n * TAU * 90 + 3 * np.sin(a * 2.1)); r = .300 + (far - .300) * t; v += [turn(i, R, z) for i, R, z in zip(a, r, .245 - (.125 + .06 * np.maximum(0, 1 - x)) * t + (.006 * comb + .02 * math.sin(math.pi * t)) * (.3 + .7 * t))]
        return Geo(v, grid(m, 49, True), []), None
    g = ruff(True)[0]; st.hi(facing(g, 640 * 20, (0, .6, 1)), "fluff"); f, b_ = ruff(False); st.lo(facing(f, 0, (0, .6, 1)), "fluff", cage=.06, dens=1.3); alone(st, (0, 14, 0), *first); first = count(st)
    st.lo(facing(b_, 0, (0, 0, -1)), "fluff", cage=.06, dens=.8); st.hi(facing(Geo(g.v - [0, 0, .012], g.f, []), 640 * 20, (0, -.6, -1)), "fluff"); alone(st, (0, 17, 0), *first)
    for s in (-1, 1):
        for z in (.14,): st.both(lambda d: (ico(.062, 3) if d else ball(.070, 4, 2)).scale(1, 1.15, 1.1).move(s * .17, .02 if not fly else -.01, z), "ink", cage=.03, dens=.5)
        # Goggles: a brass rim, and glass over the sleepy eye.
        put = lambda g: g.rot("x", 90).rot("x", -4).rot("y", s * 21).move(s * .126, .505, .505); first = count(st); st.hi(put(lathe(fillet([(.140, -.06), (.158, -.02), (.158, .045), (.138, .068), (.112, .060), (.104, .030), (.104, -.02)], .012, 4), 70)), "brass"); eye = put(ball(.110, 50, 26).scale(1, .52, 1).move(0, .012, 0)); line = .517 if not yawn else .40; st.hi(Geo(eye.v, [f for f in eye.f if eye.v[list(f), 1].mean() > line], []), "beelid"); st.hi(Geo(eye.v, [f for f in eye.f if eye.v[list(f), 1].mean() <= line], []), "goggle")
        if not yawn: st.hi(put(ball(.036, 24, 12).scale(1, .5, 1.2).move(s * -.014, .052, .040)), "ink")
        glare = [(math.cos(a) * r_, math.sin(a) * r_) for r_, A in ((.092, np.linspace(1.75, 2.9, 14)), (.070, np.linspace(2.9, 1.75, 14))) for a in A]; st.hi(put(facing(Geo([(x, .0745 - .10 * (x * x + z * z) / .0121 * .35, -z) for x, z in glare], [(i, i + 1, 26 - i, 27 - i) for i in range(13)], []), 3, (0, 1, 0))), "shine"); st.hi(put(ball(.012, 12, 8).move(.050, .058, .052)), "shine")
        st.lo(put(lathe([(.150, -.06), (.156, .045), (.108, .062)], 8)), "brass", cage=.03, dens=1.7); st.lo(put(lathe([(.108, .062), (0, .076)], 8)), "goggle", cage=.03, dens=1.9); alone(st, (0, 5 + s, 0), *first)
        first = count(st); st.both(lambda d: sweep(spline([(s * .07, .67, .33), (s * .11, .83, .42), (s * .18, .88, .53)], HI(d, 24, 3)), .014 if d else .018, HI(d, 10, 3), caps=False), "ink", cage=.012, dens=.6); st.both(lambda d: (ico(.044, 3) if d else ball(.048, 4, 3)).move(s * .185, .89, .54), "ink", cage=.02, dens=.6)
        w = [(.0, 0), (.14, .14), (.36, .18), (.53, .09), (.55, -.05), (.38, -.17), (.13, -.17)]
        def wing(d):
            o = np.array(spline(w + [w[0]], 70)[:-1] if d else w); g = Geo([(x, 0, z) for x, z in o], [(0, i + 1, i) for i in range(1, len(o) - 1)], []); g = facing(g, len(o) // 2 - 1, (0, 1, 0)); g = Geo(g.v * [s, 1, 1], [q[::-1] for q in g.f] if s < 0 else g.f, []); g = (g.rot("z", s * 18).move(s * .17, .66, -.12) if fly else g.rot("y", s * 58).rot("z", s * -24).move(s * .10, .71, -.12)); return two_sided(g, (0, .014, 0))
        st.both(wing, "wing" if fly else "wingrest", cage=.02, dens=.75); alone(st, (0, 8 + s, 0), *first)


def bee_far(st):
    """A bee in the distance, under 100 triangles. Its wings beat too."""
    v = [(math.sin(a) * r, .38 + math.cos(a) * r, z) for r, z in ((.17, .54), (.34, .30), (.42, .09), (.37, -.20), (.18, -.46)) for a in np.arange(7) / 7 * TAU]; st.lo(facing(Geo(v, grid(7, 4, True) + [tuple(range(7))[::-1], tuple(range(28, 35))], []), 0, (0, 1, 0)), "beefur", cage=.09, dens=.5)
    for s in (-1, 1): g = Geo([(s * .08, .68, .02), (s * .62, .86, .10), (s * .50, .80, -.34)], [(0, 1, 2)], []); st.lo(two_sided(facing(g, 0, (0, 1, 0)), (0, .02, 0)), "wing", cage=.10, dens=.4); put = lambda g: g.rot("x", 90).rot("y", s * 21).move(s * .13, .505, .50); st.lo(put(lathe([(.165, -.05), (.14, .05), (0, .07)], 6)), "goggle", cage=.05, dens=.8); st.los[-1].aside = np.array((0, 5 + s, 0), float) if "bake" in DO else st.los[-1].aside


# ------------------------------------------------------------------ flowers, ground, dew

def petals(st, at, size, tilt, n, dens, off, k=""):
    """One violet bell with warm light in it. at: where it hangs."""
    prof = np.array(spline([(.05, 0), (.22, -.08), (.31, -.32), (.36, -.58), (.60, -.78)], 60)) * size; put = lambda g: g.rot("x", tilt[0]).rot("z", tilt[1]).move(*at)
    def bell(d, shrink=0.0):
        N, M = HI(d, 180, n), HI(d, 50, 3); v = []
        for j in range(M + 1):
            t = j / M; r, y = np.interp(t, np.linspace(0, 1, 60), prof[:, 0]), np.interp(t, np.linspace(0, 1, 60), prof[:, 1])
            for i in range(N): a = i / N * TAU; c = math.cos(a * n / 2); R = r * (1 + .16 * c * t ** 3) - shrink; v.append((math.sin(a) * R, y + .07 * size * c * t ** 4 - (.012 * math.cos(a * 36) * t if d else 0), math.cos(a) * R))
        g = facing(Geo(v, grid(N, M, True), []), N, (0, 0, 1)); return push(g, -.020 * np.exp(-(np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * n / 4) / .12) ** 2) + fbm(g.v, 6, 2, 3) * .008) if d else g
    first = count(st); st.both(lambda d: put(bell(d)), "petal" + k, cage=.05, dens=dens); alone(st, (0, off, 0), *first); first = count(st); st.both(lambda d: put(bell(d, .02).flip()), "petalin" + k, cage=.05, dens=dens * .7); alone(st, (0, off + 4, 0), *first); first = count(st); k or st.both(lambda d: put(ball(.17 * size, HI(d, 40, 5), HI(d, 24, 3), 1.35).move(0, -.54 * size, 0)), "lampglow", cage=.03, dens=.9)
    st.both(lambda d: put((lathe([(.10, .06), (.14, -.02), (.05, -.10)] if not d else fillet([(.03, .10), (.10, .06), (.15, -.03), (.05, -.10)], .02, 3), HI(d, 40, 5))).scale(size, size, size)), "stem", cage=.03, dens=.6); alone(st, (0, off + 8, 0), *first)


def leaves(st, which, off):
    for i, (t, L) in enumerate(which):
        def leaf(d):
            n, m = HI(d, 40, 3), HI(d, 12, 2); v = [(s * L * .24 * math.sin(math.pi * min(1, .06 + .94 * u)) ** .8, .10 + .75 * L * math.sin(u * 2.3) * (1 - .35 * u) + .07 * abs(s), .06 + L * u) for u in np.linspace(0, 1, n + 1) for s in np.linspace(-1, 1, m + 1)]; g = facing(Geo(v, grid(m, n), []), 4, (0, 1, -.3)); g = push(g, -.014 * np.abs(np.sin(g.v[:, 2] * 22)) * (np.abs(g.v[:, 0]) > .012)) if d else g; return two_sided(g, (0, .02, 0)).rot("y", t)
        first = count(st); st.both(leaf, "leaf", cage=.06, dens=.75); alone(st, (0, off + i, 0), *first)


def lampflower0(st):
    """A flower that is a street lamp: a violet bell with warm light in it. 2.9 m tall, the bell hangs to +z."""
    line = [(0, -.15, 0), (.04, .8, -.10), (.03, 1.7, -.08), (0, 2.5, .10), (0, 2.86, .48), (0, 2.80, .86), (0, 2.62, 1.0)]; st.both(lambda d: sweep(spline(line, HI(d, 90, 8)), np.interp(np.linspace(0, 1, HI(d, 90, 8)), [0, .6, 1], [.085, .055, .035]), HI(d, 20, 4), up=(1, 0, 0), caps=False), "stem", cage=.03, dens=.6)
    petals(st, (0, 2.64, 1.0), 1.0, (-12, 0), 12, 1.15, 5); leaves(st, ((20, 1.15), (150, 1.0), (265, .95)), 18)


def lampflower1(st):
    """A smaller plant with two bells, 2.2 m tall."""
    for line in ([(0, -.15, 0), (-.10, .7, .02), (-.22, 1.6, .05), (-.50, 2.12, .10), (-.84, 2.02, .14), (-.92, 1.86, .15)], [(0, .2, 0), (.12, .8, .02), (.34, 1.30, .10), (.62, 1.44, .22), (.80, 1.28, .30)]): st.both(lambda d: sweep(spline(line, HI(d, 80, 6)), np.interp(np.linspace(0, 1, HI(d, 80, 6)), [0, .6, 1], [.075, .050, .032]), HI(d, 20, 4), up=(0, 0, 1), caps=False), "stem", cage=.03, dens=.6)
    petals(st, (-.92, 1.88, .15), .80, (0, -10), 8, 1.1, 5, "2"); petals(st, (.80, 1.30, .30), .62, (-10, 12), 8, 1.1, 20, "3"); leaves(st, ((60, .95),), 34)


def lampflower_far(st):
    st.lo(sweep([(0, -.15, 0), (.03, 1.6, -.08), (0, 2.8, .45), (0, 2.62, 1.0)], .07, 3, up=(1, 0, 0), caps=False), "stem", cage=.10, dens=.35); c = lathe([(.60, -.78), (.34, -.45), (.05, .02)], 7).rot("x", -12).move(0, 2.64, 1.0); st.lo(c, "petal", cage=.12, dens=.7); st.los[-1].aside = np.array((0, 5, 0), float) if "bake" in DO else st.los[-1].aside
    d = lathe([(.56, -.76), (0, -.50)], 7).flip().rot("x", -12).move(0, 2.64, 1.0); st.lo(facing(d, 0, (0, -1, 0)), "petalin", cage=.30, dens=.6); st.los[-1].aside = np.array((0, 9, 0), float) if "bake" in DO else st.los[-1].aside


FLOORS = {0: (11, 2.15, (.28, .42, .30)), 1: (23, 2.75, (.20, .62, .18)), 2: (37, 1.35, (.45, .30, .25))}
def cell_floor(st, k=0):
    """Ground of wax cells, bent like the globe: 0 about 5 m wide, 1 about 6.5 m and full of honey, 2 about 3 m."""
    seed, wide, part = FLOORS[k]; s = .60; q = np.random.RandomState(seed); C = [(a, b) for a in range(-6, 7) for b in range(-6, 7) if math.hypot((a + .5 * (b % 2)) * 1.732 * s, b * 1.5 * s) < wide + .55 * noise(np.array([[a * .6, b * .6, k * 3.]]), 1, 2)[0]]; pos = np.array([((a + .5 * (b % 2)) * 1.732 * s, b * 1.5 * s) for a, b in C]); kind = q.choice([0, 1, 2], len(C), p=part); top = q.uniform(.13, .20, len(C))
    bend = lambda v: v - np.stack([0 * v[:, 0], (v[:, 0] ** 2 + v[:, 2] ** 2) / 32, 0 * v[:, 0]], 1); lay = lambda g, y: (lambda h: Geo(bend(h.v), h.f, h.seams))(g.rot("x", -90).move(0, y, 0))
    for (x, z), c, y in zip(pos, kind, top):
        a = np.arange(120) / 120 * TAU + math.radians(30); h = hexed(a); rim = .87 + .03 * noise(np.stack([np.cos(a) + x, np.sin(a) + z, 0 * a], 1), 1.4, 2); rows = resample(np.array([(1.03, -.30), (1.02, y - .05), (.98, y), (.90, y), (.86, y - .05), (.84, y - [.34, .06, .02][c])]), 40); g = facing(Geo([(math.cos(t) * s * r * w * (1 if r > .95 else m / .87), math.sin(t) * s * r * w * (1 if r > .95 else m / .87), Y) for r, Y in rows for t, w, m in zip(a, h, rim)], grid(120, 39, True), []), 0, (1, .5, 0)); g = push(g, fbm(g.v + [x, z, 0], 2, 3, 4) * .025); st.hi(lay(g.move(x, -z, 0), 0), "waxfloor")
        fill = disc(True, s * .90, lambda X, Y, t: y - [.31, .045, .01][c] + (.045 * (1 - t ** 3) if c == 2 else .02 * (t ** 6)) + 0 * X); st.hi(lay(fill.move(x, -z, 0), 0), ("deepwax", "cellhoney", "capwax")[c])
        st.lo(lay(_flat(HEX(s * 1.0), y - .01).move(x, -z, 0), 0), "waxfloor", cage=.12, dens=.55); o = HEX(s)
        for i in range(6):
            m = (np.array(o[i]) + o[(i + 1) % 6]) / 2; n = np.array([x, -z]) + 2 * m; j = np.argmin(np.hypot(pos[:, 0] - n[0], -pos[:, 1] - n[1])); there = math.hypot(pos[j, 0] - n[0], -pos[j, 1] - n[1]) < .3
            if there and top[j] > y - .004: continue
            z0 = top[j] - .02 if there else -.30; A, B = o[i], o[(i + 1) % 6]; st.lo(lay(facing(Geo([(*A, z0), (*B, z0), (*B, y - .01), (*A, y - .01)], [(0, 1, 2, 3)], []), 0, (*m, 0)).move(x, -z, 0), 0), "waxside", cage=.08, dens=.4)


def dewdrop(st):
    """A drop of dew as large as a pond, 3.8 m wide, 1.2 m high. The rocket fills its tank here."""
    p = [(1.72, -.15), (1.90, .22), (1.72, .66), (1.18, 1.03), (.55, 1.17), (0, 1.20)]; st.both(lambda d: (lambda g: push(g, noise(g.v, .9, 2) * .02) if d else g)(lathe(spline(p, 60) if d else p, HI(d, 160, 18))), "dew", cage=.07, dens=.62)
    st.hi(sweep([(1.42 * math.sin(t), .86, 1.42 * math.cos(t)) for t in np.linspace(-1.35, -.55, 40)], .005 + .075 * np.sin(np.linspace(0, math.pi, 40)) ** .7, 14, up=(0, 1, 0)), "shine"); st.hi(ball(.10, 30, 14).scale(1.3, .5, 1).move(-.42 * 1.9, .99, .70), "shine"); q = np.random.RandomState(2); st.hi(join(*[ball(q.uniform(.02, .05), 14, 8).move(math.sin(t) * r, 1.20 - .175 * r ** 2 * 1.02, math.cos(t) * r) for t, r in zip(q.uniform(0, TAU, 16), q.uniform(.3, 1.3, 16))]), "bubble")


def landwax(st):
    """A floating lump of wax with one collar, for the climb: a lid fits on it. The face of the collar is at z 0.55 and looks to +z. Origin in the middle."""
    P = [(.0, .0, -.35, 1.25), (-.75, .35, -.45, .70), (.80, -.25, -.45, .75), (.2, .85, -.5, .60), (-.3, -.85, -.5, .62)]; first = count(st); h = melt([ico(r, 4).scale(1, 1, .72).move(x, y, z) for x, y, z, r in P], .05, 6); st.hi(push(h, fbm(h.v, 1.4, 3, 2) * .10), "wax"); st.lo(reduce(melt([ico(r, 3).scale(1, 1, .72).move(x, y, z) for x, y, z, r in P], .10, 4), 130), "wax", cage=.16, dens=.62); alone(st, (0, 6, 0), *first)
    put = lambda g: g.move(0, 0, .55); first = count(st); st.both(lambda d: put(collar(d)), "waxcollar", cage=.08, dens=.8); st.both(lambda d: put(_flat(HEX(.90), -.50)), "cuphoney", cage=.08, dens=.5); alone(st, (0, 12, 0), *first)
    for i, (x, y, L) in enumerate(((-.85, -.55, .75), (.75, -.85, 1.05))): first = count(st); hanging(st, (x, y, -.42), L, .10, "honey"); alone(st, (0, 18 + 5 * i, 0), *first)


# ------------------------------------------------------------------ surfaces

THROUGH = np.array([.20, .46, 2.0])          # how fast honey swallows red, green and blue. The same numbers stand in src/scene/honey.ts
def deep(d):
    """The color of light after a way through honey: 0.3 a thin edge, 1 a finger, 3 the depth of a pot."""
    c = np.maximum(np.exp(-THROUGH * d - np.array([.011, 0, 0]) * d * d), .010); c = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); return "#" + "".join(f"{int(round(x * 255)):02x}" for x in c)


def wax(name, thin, thick, rough=.45, glow=0.0, edge=.06, cav=.22, grain=.5, sway=0.0):
    """Milky and thick. Edges let the light through, corners are deep."""
    s = mats.Surface(name, glass=1.0, glow=glow, sway=sway); s.soft = .35; n = s.noise(1.3, 5); m = s.noise(7, 5); c = s.mix(s.ramp(s.add(n, s.mul(s.sub(m, .5), .4)), .30, .70), deep(thin * .7 + thick * .3), deep(thick * .75 + thin * .25)); c = s.mix(s.mul(s.sub(1.0, s.cavity(cav)), .85), c, deep(thick * 1.7)); c = s.mix(s.mul(s.edge(edge), .85), c, deep(thin * .55))
    s.finish(c, s.add(rough, s.mul(s.sub(m, .5), .25)), s.add(n, s.mul(m, .4)), grain, .02); return s


def syrupy(name, thin, thick, glow=0.0, sway=0.0, soft=.5, edge=.12):
    """Clear honey: smooth, dark where it is thick, bubbles that hang in it."""
    s = mats.Surface(name, glass=1.0, glow=glow, sway=sway); s.soft = soft; n = s.noise(1.1, 3); c = s.mix(s.ramp(n, .3, .7), deep(thin * .4 + thick * .6), deep(thick)); c = s.mix(s.mul(s.edge(edge), .95), c, deep(thin)); b = s.cells(9); c = s.mix(s.mul(s.ramp(b, .10, .06), .7), c, deep(thin * .6)); s.finish(c, .045); return s


def surfaces():
    for nm, lo_, hi_ in (("straw", "#d09c48", "#f2d078"), ("strawbase", "#d09c48", "#f2d078"), ("strawpale", "#ecc468", "#fff0b4"), ("strawdeep", "#a87434", "#d4a04c")): s = mats.Surface(nm); i = s.noise(1.4, 4); f = s.noise(9, 5, s.round_y(1.4, 7, 7)); c = s.mix(s.ramp(f, .30, .68), lo_, hi_); c = s.mix(s.mul(s.ramp(i, .45, .75), .25), c, "#d8a850"); c = s.mix(s.mul(s.ramp(s.noise(22, 4, s.round_y(1, 9, 9)), .56, .70), .6), c, "#fff0c4"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .60), c, "#8a5626"); s.finish(c, .88, f, .5, .02)
    mats.plain("strawlight", "#f0d8a0", .8, vary=.3); mats.plain("strawdark", "#96642e", .95, vary=.2); mats.wood("bramble", "#b87838", "#8a5426", (3, 3, 3), .6); mats.wood("plumwood", "#7a4450", "#4a2438", (3, 3, 3), .55); mats.wood("plumhigh", "#7a4450", "#4a2438", (3, 3, 3), .55); mats.wood("door", "#2f7f86", "#1c5060", (8, 1, 8), .5); mats.steel("brass", "#d0983c", .32, (8, 8, 8), "#5a3a18", metal=.85)
    s = mats.Surface("pane", glow=1.0); s.finish(s.mix(s.noise(3, 4), "#ffb23c", "#ffdc80"), .3)
    wax("wax", 1.7, 5.0, edge=.03, cav=.35); wax("combwax", .8, 3.0, cav=.004); wax("waxcollar", 1.6, 4.6, .45, edge=.05, cav=.4); wax("capwax", 1.5, 3.8, .55); wax("deepwax", 3.4, 7.0, .5, edge=.02, cav=.4); wax("waxfloor", 1.1, 3.6, .45, edge=.03); wax("waxside", 1.2, 3.4, .42); wax("waxstep", 1.1, 3.4, .45); wax("lidwax", 1.2, 3.4, .52, edge=.05, cav=.10)
    syrupy("honey", .8, 4.8, edge=.10); syrupy("cellhoney", 1.3, 4.8, soft=.3); syrupy("cuphoney", 2.0, 6.0); syrupy("honeystring", .8, 2.8, sway=1.0)
    # The hot lid: dark, and light in its cracks. The glow is the square of the paint, so only the cracks shine.
    s = mats.Surface("hotwax", glass=1.0, glow=1.0); s.soft = .3; w = s.n.new("ShaderNodeVectorMath"); w.operation = "ADD"; o = s.n.new("ShaderNodeCombineXYZ"); j = s.sub(s.noise(3, 4), .5); s.l.new(s.mul(j, .45), o.inputs[0]); s.l.new(s.mul(j, -.35), o.inputs[1]); s.l.new(s.pos, w.inputs[0]); s.l.new(o.outputs[0], w.inputs[1]); e = s.cells(1.9, "DISTANCE_TO_EDGE", w.outputs[0]); patch = s.ramp(s.noise(1.1, 2), .36, .52); r_ = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(1), s.axis(1)))); line = s.mul(s.ramp(e, .045, .018), s.mul(patch, s.ramp(r_, .92, .72))); halo = s.mul(s.ramp(e, .20, .02), s.ramp(r_, .95, .7))
    c = s.mix(s.ramp(s.noise(2, 5), .3, .7), deep(5.2), deep(8.0)); c = s.mix(s.mul(halo, .6), c, deep(2.0)); c = s.mix(line, c, "#fff0b0"); s.finish(c, .22, s.mul(line, -1.0), .6, .03); syrupy("hothoney", 1.1, 2.8, glow=.45, sway=0.0); syrupy("hotstring", .9, 2.4, glow=.45, sway=1.0)
    s = mats.Surface("beefur"); z = s.add(s.axis(2), s.mul(s.sub(s.noise(9, 4), .5), .07)); f = s.noise(34, 4); c = s.mix(s.ramp(f, .3, .7), "#e89a2c", "#ffd070"); stripe = s.mul(s.big(s.mul(s.ramp(z, -.06, -.04), s.ramp(z, .08, .06)), s.mul(s.ramp(z, -.33, -.31), s.ramp(z, -.18, -.20))), 1.0); c = s.mix(s.ramp(z, .10, .16), c, "#ffd88a"); c = s.mix(stripe, c, s.mix(f, "#2c1826", "#5a3440")); c = s.mix(s.ramp(s.axis(1), .10, .03), c, "#3a2030"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#6a3018")
    cheek = s.ramp(s.math("SQRT", s.add(s.mul(s.sub(s.math("ABSOLUTE", s.axis(0)), .235), s.sub(s.math("ABSOLUTE", s.axis(0)), .235)), s.mul(s.sub(s.axis(1), .35), s.sub(s.axis(1), .35)))), .065, .03); c = s.mix(s.mul(cheek, s.mul(s.ramp(s.axis(2), .3, .42), .7)), c, "#f08058"); s.finish(c, .92, f, .4, .008)
    mats.plain("strap", "#6a3440", .6, vary=.2); mats.plain("tongue", "#e88a5c", .5, vary=.1); mats.wood("dipper", "#b87440", "#80482c", (4, 4, 4), .5); mats.plain("beelid", "#f0a84c", .6, vary=.1, shade=False); s = mats.Surface("fluff"); f = s.noise(30, 4); r_ = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.sub(s.axis(1), .395), s.sub(s.axis(1), .395)))); c = s.mix(s.ramp(r_, .31, .42), "#f0b85c", "#fff6dc"); s.finish(s.mix(s.mul(s.ramp(s.noise(16, 4), .5, .75), .35), c, "#fffbe6"), .95, f, .25, .006); s = mats.Surface("char"); f = s.noise(5, 5); c = s.mix(s.ramp(f, .35, .7), "#1c1216", "#4a363a"); s.finish(s.mix(s.mul(s.edge(.03), .6), c, "#8a7470"), .9, f, .5, .02); s = mats.Surface("goggle"); s.finish(s.mix(s.ramp(s.axis(1), .42, .52), "#7af0e4", "#1c9aa8"), .06); mats.plain("ink", "#20121c", .35, shade=False); mats.plain("shine", "#f8fffc", .1, glow=.4, vary=.02, shade=False); mats.plain("bubble", "#c8f4ff", .1, glow=.25, vary=.1, shade=False)
    for nm, g in (("wing", .30), ("wingrest", .0)): s = mats.Surface(nm, glass=g); s.soft = .6; e = s.cells(5, "DISTANCE_TO_EDGE"); s.finish(s.mix(s.ramp(e, .05, .02), "#dff4f4", "#8fb4c4"), .15)
    for k, top, low, mx, mz in (("", 2.55, 1.85, 0, 1.05), ("2", 1.80, 1.25, -.92, .15), ("3", 1.25, .82, .80, .30)):
        s = mats.Surface("petal" + k, sway=1.0, glow=.30); s.soft = .4; y = s.axis(1); a = s.math("ABSOLUTE", s.math("SINE", s.mul(s.math("ARCTAN2", s.sub(s.axis(0), mx), s.sub(s.axis(2), mz)), 3))); c = s.mix(s.ramp(y, top, low), "#5a54c8", "#b49cf4"); c = s.mix(s.mul(s.ramp(a, .16, .04), .6), c, "#3c3490"); s.finish(s.mix(s.mul(s.edge(.03), .8), c, "#e4d4ff"), .5, s.noise(12, 4), .2, .006)
        s = mats.Surface("petalin" + k, sway=1.0, glow=.70); s.soft = .6; s.finish(s.mix(s.ramp(s.axis(1), low - .05, low + .4), "#8f7cf0", "#ffc060"), .5)
    s = mats.Surface("lampglow", sway=1.0, glow=1.0); s.finish(s.mix(s.noise(4, 3), "#ffd070", "#fff0b8"), .3)
    s = mats.Surface("stem", sway=1.0); s.finish(s.mix(s.ramp(s.noise(5, 4, s.stretch(4, .5, 4)), .3, .7), "#2f6a62", "#5fa088"), .5); s = mats.Surface("leaf", sway=1.0); s.soft = .3; c = s.mix(s.ramp(s.noise(2, 4), .3, .7), "#24645e", "#4f9a84"); s.finish(s.mix(s.mul(s.edge(.02), .7), c, "#a8d8b0"), .42, s.noise(9, 3), .2, .006)
    s = mats.Surface("dew", sway=1.0, glow=.16); y = s.axis(1); c = s.mix(s.ramp(y, -.05, .55), "#b8f4e4", "#3cb8bc"); c = s.mix(s.ramp(y, .45, 1.20), c, "#1f7a98"); rip = s.math("ABSOLUTE", s.sub(s.noise(1.1, 2), .5)); s.finish(s.mix(s.mul(s.mul(s.ramp(rip, .04, .0), .5), s.ramp(y, .75, .15)), c, "#eafffa"), .05)


ALL = {**{n: v[0] for n, v in HIVES.items()}, "combhill": combhill, "comb0": comb0, "comb1": comb1, "lid": lid, "lidhot": lid_hot, "lidopen": lid_open, "drip": drip, "driphot": lambda s: drip(s, True), "bee": bee, "beefly": lambda s: bee(s, True), "beeyawn": lambda s: bee(s, False, True),
       "lampflower0": lampflower0, "lampflower1": lampflower1, "cellfloor0": cell_floor, "cellfloor1": lambda s: cell_floor(s, 1), "cellfloor2": lambda s: cell_floor(s, 2), "dewdrop": dewdrop, "landwax": landwax}
VIEW = {"hive": (1.9, 5.8), "combh": (3.4, 14), "comb": (1.8, 5), "lid": (0, 2.6), "lidh": (-.4, 3.8), "lido": (-.2, 3.2), "drip": (-.5, 1.4), "bee": (.42, 1.4), "lamp": (1.5, 4.2), "cell": (0, 7), "dewd": (.4, 4.6), "land": (-.2, 4.4)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("honey", 1536, ao=.14, margin=.0022); city.st = st
    for i, n in enumerate(names):
        st.model(n, ((i % 5) * 18.0, 0, (i // 5) * -28.0)); ALL[n](st)
        if n in HIVES: st.model(n + "burned", st.place[n] + [0, 0, 12.0]); hive_burned(st, n); st.share(n, n + "burned", ("strawbase", "door", "plumwood", "waxstep"), w=.5); st.model(n + "far", st.place[n]); hive_far(st, n)
        if n == "beefly": st.model("beefar", st.place[n]); bee_far(st)
        if n == "lampflower0": st.model(n + "far", st.place[n]); lampflower_far(st)
        if n.startswith("cellfloor"): st.model(n + "far", st.place[n]); st.share(n, n + "far", ("waxfloor",), w=0)
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(24); sys.exit()
    V = []
    for n in names: h, w = VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 12, c, w), (-30 if "lid" in n or "comb" in n else 205, 24, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/honey-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=420)
    if "bake" in DO: st.bake(tint=(.20, .34, .30), far=.4)
    if "bake" in DO or "mesh" in DO: st.write((68, 58), low=(54, 42))
