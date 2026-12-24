"""The vegetable garden of a giant at bright noon: a palm house of glass, houses in pumpkins, cabbages like hills, and moles that know where the fire comes out.
    python art/farm.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. Noon: crisp light and short shadows. Large simple forms first, fine things only where a hand would touch them.
 2. A vegetable is a real one: ribs, veins, cut flesh, dirt at its foot. People moved in with a kitchen knife: every opening shows the thick pale flesh.
 3. The palm house is the outline of the planet: an onion dome with a small lantern on top, two wings, a carrot as wind vane. Its glass is full of leaves that press against it.
 4. Glass is not see-through. The leaves behind it are baked, and the sky on it comes from `src/scene/farm.ts`.
 5. A hole is a dark mound, a ring of pale pebbles, black inside. The giant carrot sits in it like a cork, and it is a whole carrot, because it flies out.
 6. The mole can hardly see, so its glasses are thick. Its hands and its lamp say where to look, also from far away.
 7. Leaves are fresh green with pale veins. Earth is nearly black. Orange belongs to pumpkins and carrots, but fire is brighter.
 8. Big things follow the round ground: 16 m radius.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sea import *
from honey import split
from village import _fine, _flat, stamp

GLOBE = 16.0
RAD = math.radians
polar = lambda deg, r, y=0.0: np.array([math.sin(RAD(deg)) * r, y, math.cos(RAD(deg)) * r])
drop = lambda r: math.sqrt(GLOBE ** 2 - r * r) - GLOBE                    # the round ground beside the middle
def upright(g): return Geo(g.v, [q if normals_of_face(g, q)[1] > 0 else q[::-1] for q in g.f], g.seams)


# ------------------------------------------------------------------ leaves

def curve_w(t, pts): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def lobed(n=90, lobes=5, deep=.34, tooth=.03):
    """Outline of a leaf of a pumpkin: (angle from the tip, radius). The middle is where the stem ends."""
    a = np.linspace(-math.pi, math.pi, n + 1)[:-1]; r = .62 - deep * (1 - np.abs(np.cos(a * lobes / 2)) ** .9) * .75 + tooth * np.sin(a * 23); r *= 1 - .22 * (np.abs(a) / math.pi) ** 2; r *= 1 - .62 * np.exp(-((math.pi - np.abs(a)) / .22) ** 2); return a, r
def lobed_leaf():
    """1.1 m, stem at (0, .30), tip along +y, face to +z."""
    a, r = lobed(); n = len(a); z = lambda q, a_: .20 * q * np.abs(np.sin(a_ * 2.5)) ** 1.4 * -1 + .12 * q - .55 * q ** 2 + .015 * np.sin(a_ * 23) * (q > .3); rings = (.25, .55, .8, 1)
    v = [(0, .30, .0)] + [(math.sin(x) * q * k, .30 + math.cos(x) * q * k, float(z(np.array(q * k), np.array(x)))) for k in rings for x, q in zip(a, r)]
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + j * n + i, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n) for j in range(len(rings) - 1) for i in range(n)]; g = Geo(v, f)
    ribs = []
    for x, L in ((0, .60), (1.257, .50), (-1.257, .50), (2.45, .38), (-2.45, .38)):
        L = min(L, float(np.interp(x, a, r)) * .93)
        q = np.linspace(0, L, 8); p = np.stack([np.sin(x) * q, .30 + np.cos(x) * q, z(q, np.full(8, x)) + .006], 1); ribs.append(sweep(p, np.linspace(.018, .006, 8), 6))
        for s in (-1, 1):
            for k in (3, 5): o = p[k]; m = (q[k] * .30 + .03); ribs.append(sweep([o, o + np.array([math.sin(x + s * .75) * m, math.cos(x + s * .75) * m, -.05 * m])], [.008, .004], 5))
    return facing_z(g), join(*ribs)
def facing_z(g): return Geo(g.v, [q if normals_of_face(g, q)[2] > 0 else q[::-1] for q in g.f], [])
def long_leaf(w=.17, bend=.55, folds=26):
    """A long leaf as of a banana: 1 m, foot at the origin, tip along +y, face to +z."""
    t = np.linspace(0, 1, 44); a = np.linspace(-1, 1, 13); W = w * np.sin(np.clip(t * .96 + .04, 0, 1) ** .8 * math.pi) ** .6; W[-1] = .002
    p = np.array([(u * W[i], t[i], .35 * abs(u) * W[i] - bend * t[i] ** 2 * .5 + .006 * math.sin((t[i] - abs(u) * .12) * folds * TAU / 2)) for i in range(len(t)) for u in a]); g = facing_z(Geo(p, grid(len(a) - 1, len(t) - 1)))
    return g, sweep([(0, y, -bend * y * y * .5 + .004) for y in np.linspace(0, .97, 14)], np.linspace(.014, .003, 14), 6)
def small_leaf(wide=.30):
    t = np.linspace(0, 1, 10); a = np.linspace(-1, 1, 5); W = wide * np.sin(math.pi * np.clip(t * .97 + .03, 0, 1) ** .8) ** .8; p = np.array([(u * W[i], t[i], .28 * abs(u) * W[i] - .25 * t[i] ** 2) for i in range(len(t)) for u in a]); return facing_z(Geo(p, grid(4, 9))), sweep([(0, y, -.25 * y * y + .008) for y in np.linspace(-.1, .95, 8)], np.linspace(.022, .006, 8), 5)
LEAVES = {"lobed": lobed_leaf(), "long": long_leaf(), "small": small_leaf(), "tiny": small_leaf(.24)}


def lay(st, mat, P, Y, N, size, kind="lobed", seed=0, rib=None, hold=None):
    """Real leaves at the places P. Y: where the tips point, N: outward."""
    P, Y, N = (np.asarray(x, float) for x in (P, Y, N)); q = np.random.RandomState(seed); N = N / np.linalg.norm(N, axis=1)[:, None]; Y = Y - N * (Y * N).sum(1)[:, None]; Y = Y / np.maximum(np.linalg.norm(Y, axis=1), 1e-6)[:, None]; X = np.cross(Y, N); s = np.asarray(size, float) * np.ones(len(P)); S = np.stack([s, s, s * q.uniform(.7, 1.3, len(P))], 1)
    f, r = LEAVES[kind]; h = hold or (lambda g: g); st.hi(h(stamp(f, P, X, Y, N, S)), mat, hard=70); st.hi(h(stamp(r, P, X, Y, N, S)), rib or mat + "rib", hard=70)


def tendril(a, way, up, r=.10, turns=3.0, L=.6, n=60):
    """A vine that curls like a spring."""
    a, way, up = np.array(a, float), unit(way), unit(up); side = np.cross(way, up); t = np.linspace(0, 1, n); w = r * smoothstep(0, .35, t) * (1 - .55 * t); return a + np.outer(t * L, way) + np.outer(np.cos(t * turns * TAU) * w - w[0], up) + np.outer(np.sin(t * turns * TAU) * w, side)


# ------------------------------------------------------------------ the palm house

SIDES = 12; EAVE = 3.15; BASE = .62
DOME = [(2.10, EAVE), (2.24, 3.50), (2.24, 3.95), (2.02, 4.50), (1.56, 5.02), (1.05, 5.45), (.70, 5.88), (.50, 6.40)]
WING = [(1.35, BASE), (1.35, 1.72), (1.29, 2.12), (1.05, 2.58), (.62, 2.94), (0, 3.16)]; WING_L = 3.0; WING_AT = 1.74
def ring(prof, i0=0, i1=SIDES, n=SIDES, off=0.0):
    """An open piece of a turned form with flat sides. Corners stand at the ribs. prof: (radius, height) from the foot up."""
    v = [(math.sin(i / n * TAU) * (r + off), y, math.cos(i / n * TAU) * (r + off)) for r, y in prof for i in range(i0, i1 + 1)]; m = i1 - i0
    return Geo(v, grid(m, len(prof) - 1), [(k * (m + 1), (k + 1) * (m + 1)) for k in range(len(prof) - 1)])
def rib_at(prof, i, r, d, n=3, off=.03, fine_=14):
    a = i / SIDES * TAU; p = np.array([(math.sin(a) * (q + off), y, math.cos(a) * (q + off)) for q, y in prof]); return sweep(p, r, HI(d, 10, n), caps=False, up=(math.sin(a), 0, math.cos(a)))
def dense(prof, k=5): return np.array([np.array(a) + (np.array(b) - np.array(a)) * t for a, b in zip(prof, prof[1:]) for t in np.linspace(0, 1, k, endpoint=False)] + [prof[-1]])


def jungle(st, place, height, n, seed, tall_=1.0, hold=None):
    """Plants that press against a pane. place(u, y, depth) gives a point behind the glass, u and y are free numbers 0..1 and metres."""
    q = np.random.RandomState(seed); lo_, hi_ = height
    def at(u, y, depth): return np.array([place(a, b, c) for a, b, c in zip(u, y, depth)])
    u = q.uniform(0, 1, n); y = lo_ + (hi_ - lo_) * q.uniform(0, 1, n) ** 1.5; P = at(u, y, q.uniform(.05, .10, n)); N = P - at(u, y, np.full(n, .5)); up = at(u, y + .05, np.full(n, .05)) - at(u, y, np.full(n, .05)); side = at(u + .02, y, np.full(n, .05)) - at(u, y, np.full(n, .05)); up /= np.linalg.norm(up, axis=1)[:, None]; side /= np.linalg.norm(side, axis=1)[:, None]
    Y = up + side * q.normal(size=n)[:, None] * .75; kinds = q.randint(0, 5, n)
    for k, (kind, mat, size) in enumerate((("long", "inleaf0", .95), ("long", "inleaf1", 1.05), ("lobed", "inleaf1", .55), ("lobed", "inleaf2", .48), ("small", "inleaf2", .30))):
        o = kinds == k
        if o.any(): lay(st, mat, P[o] - Y[o] * size * .3, Y[o], N[o], size * q.uniform(.7, 1.25, o.sum()) * tall_, kind, seed + k, "inrib", hold)
    m = max(2, n // 12); u = q.uniform(.05, .95, m); y = q.uniform(lo_ + .25, lo_ + (hi_ - lo_) * .55, m)
    for p, c in zip(at(u, y, np.full(m, .055)), q.randint(0, 3, m)): st.hi(ball(q.uniform(.05, .085), 16, 10).move(*p), ("infruit", "infruit", "inflower")[c])


def greenhouse(st):
    # The round middle: a third of it is made and used three times.
    K = 4; first = count(st); wall = [(2.10, BASE), (2.10, EAVE)]; full = wall + DOME[1:]
    prof_r = lambda y, off=0.0: float(np.interp(y, [p[1] for p in full], [p[0] for p in full])) + off
    def spot(u, y, depth): f = u * K; i = min(int(f), K - 1); a, b = (np.array([math.sin((i + k) / SIDES * TAU), 0, math.cos((i + k) / SIDES * TAU)]) * (prof_r(y) - depth) for k in (0, 1)); p = a + (b - a) * (f - i); p[1] = y; return p
    st.hi(ring(dense(full), 0, K, off=-.14), "indark"); 
    def inside(g):
        v = g.v.copy(); a = np.arctan2(v[:, 0], v[:, 2]); f = (a / TAU * SIDES) % 1; flat = math.cos(math.pi / SIDES) / np.cos((f - .5) * TAU / SIDES); top = np.interp(v[:, 1], [q[1] for q in full], [q[0] for q in full]) * flat - .035; r = np.hypot(v[:, 0], v[:, 2]); over = r > top; k = np.where(over, (top - .05 * np.tanh((r - top) * 2)) / np.maximum(r, 1e-6), 1); v[:, 0] *= k; v[:, 2] *= k; return Geo(v, g.f)
    jungle(st, spot, (BASE - .1, 4.9), 150, 5, 1.1, inside)
    bars = []
    for y in (1.18, 1.76, 2.34, 2.90, 3.50, 3.95, 4.50, 5.02, 5.45, 5.88): bars.append(sweep([(math.sin(i / SIDES * TAU) * prof_r(y, .004), y, math.cos(i / SIDES * TAU) * prof_r(y, .004)) for i in range(K + 1)], .020, 8, up=(0, 1, 0)))
    for i in range(K):
        for w in (1 / 3, 2 / 3): p = [spot((i + w) / K, y, -.004) for _, y in full if y < 5.1]; bars.append(sweep(p, .017, 8, up=(math.sin((i + w) / SIDES * TAU), 0, math.cos((i + w) / SIDES * TAU))))
    st.hi(join(*bars), "whiteiron"); st.lo(ring(full, 0, K), "glass", cage=.05, dens=.95, hard=8); repeat(st, first, [T(120 * k) for k in range(3)])
    first = count(st); st.both(lambda d: rib_at(dense(full, 4) if d else full, 0, .055, d), "whiteiron", cage=.03, dens=.6); repeat(st, first, [T(30 * k) for k in range(SIDES)])
    # The gutter at the eave carries small iron scrolls and drips of verdigris.
    first = count(st); g = [(2.02, EAVE - .10), (2.24, EAVE - .06), (2.30, EAVE + .05), (2.20, EAVE + .10), (2.08, EAVE + .08)]; st.lo(ring(g, 0, 1), "whiteiron", cage=.08, dens=.8); st.hi(ring(fillet(g, .025, 4), 0, 1), "whiteiron")
    for x in np.linspace(.14, .86, 4): a, b = polar(0, 2.29), polar(30, 2.29); p = a + (b - a) * x; o = unit(p); st.hi(moved(join(*[sweep([(math.cos(t) * .055 * (1 - t / 16) * s + s * .06, math.sin(t) * .055 * (1 - t / 16) - .02, .015) for t in np.linspace(0, 7, 26)], .010, 6) for s in (-1, 1)]), frame(p + [0, EAVE, 0], o)), "gold")
    repeat(st, first, [T(30 * k) for k in range(SIDES)])
    # A small lantern on the dome, an onion of copper, a ball, and a carrot that shows the wind.
    lamp_ = [(.52, 6.36), (.58, 6.42), (.58, 6.50), (.46, 6.52), (.46, 7.00), (.62, 7.03), (.66, 7.10)]; st.both(lambda d: lathe(fillet(lamp_[:4] + [(.40, 6.53)], .02, 4) if d else lamp_[:4], HI(d, 60, 12)), "whiteiron", cage=.03, dens=.7, hard=40)
    first = count(st); st.hi(ring([(.41, 6.50), (.41, 7.02)], 0, 3), "lampin"); st.hi(join(*[sweep([polar(30 * i, .462, 6.5), polar(30 * i, .462, 7.03)], .022, 8) for i in range(4)], *[sweep([polar(30 * i, .462, 6.76) for i in range(4)], .016, 6)]), "whiteiron"); st.lo(ring([(.46, 6.50), (.46, 7.02)], 0, 3), "lampin", cage=.05, dens=.8, hard=8); repeat(st, first, [T(90 * k) for k in range(4)])
    cap = [(.48, 7.0), (.66, 7.02), (.70, 7.10), (.62, 7.24), (.40, 7.44), (.18, 7.68), (.07, 7.98), (0, 8.02)]
    def onion(d):
        g = lathe(fillet(cap, .04, 6) if d else cap[1:2] + cap[2:7] + [(0, 8.0)], HI(d, 144, 12))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); g = push(g, .022 * np.abs(np.cos(a * 6)) ** 10)
        return g
    st.both(onion, "copper", cage=.05, dens=1.0, smooth=True); st.both(lambda d: ball(.095, HI(d, 32, 8), HI(d, 20, 5)).move(0, 8.06, 0), "gold", cage=.02, dens=.9); st.both(lambda d: sweep([(0, 8.0, 0), (0, 8.62, 0)], .020, HI(d, 12, 3), caps=False), "gold", cage=.02, dens=.6)
    vane = lambda g: g.rot("z", 6).rot("y", 24).move(0, 8.52, 0)
    st.both(lambda d: vane(lathe([(0, -.52), (.05, -.36), (.105, -.04), (.13, .20), (.115, .30), (0, .335)] if not d else [(0, -.52), *[(r * (1 + .06 * math.sin(y * 60)), y) for r, y in spline([(.018, -.48, 0), (.05, -.36, 0), (.105, -.04, 0), (.13, .20, 0), (.115, .30, 0), (.05, .335, 0)], 60)[:, :2]], (0, .338)], HI(d, 36, 7)).rot("z", 90)), "carrotgold", cage=.03, dens=1.2)
    for k, a in enumerate((60, 90, 120)): st.both(lambda d: vane(sweep(spline([(-.30, 0, 0), (-.46, math.cos(RAD(a)) * .10, 0), (-.62, math.cos(RAD(a)) * .30, 0)], HI(d, 16, 3)), [.030 * (1 - .5 * t) for t in np.linspace(0, 1, HI(d, 16, 3))], HI(d, 12, 3)).scale(1, 1, 1.6)), "copper", cage=.02, dens=.8)
    # The wall of brick under the glass.
    first = count(st); A, B = polar(0, 2.16), polar(30, 2.16); L = np.linalg.norm(B - A); R, p = frame((A + B) / 2, unit(polar(15, 1))); bricks(st, L, -.55, BASE - .06, lambda g: moved(g, (R, p)), 4); repeat(st, first, [T(30 * k) for k in range(SIDES)])
    st.both(lambda d: ring(fillet([(2.02, BASE), (2.02, BASE + .05), (2.27, BASE + .03), (2.29, BASE - .05), (2.14, BASE - .08)][::-1], .015, HI(d, 3, 0)), 0, SIDES), "sillstone", cage=.03, dens=.6)
    wings(st); porch(st); creeper(st)


def bricks(st, L, y0, y1, put, across, h=.16, mat="brick"):
    """A wall along x, its face to +z at z 0."""
    q = np.random.RandomState(int(L * 100)); out = []; rows = int(round((y1 - y0) / h)); w = L / across
    for r in range(rows):
        for k in range(across + r % 2):
            a, b = max(-L / 2, -L / 2 + (k - .5 * (r % 2)) * w), min(L / 2, -L / 2 + (k + 1 - .5 * (r % 2)) * w)
            if b - a > .05: out.append(_fine(bevel(box(b - a - .018, h - .018, .12), .022, 2), .05).rot("z", q.uniform(-1.2, 1.2)).move((a + b) / 2, y0 + (r + .5) * h, -.05 + q.uniform(-.014, .016)))
    st.hi(put(push_many(out)), mat, hard=50); st.hi(put(box(L, y1 - y0, .06).move(0, (y0 + y1) / 2, -.055)), "mortar"); st.lo(put(Geo([(-L / 2, y0, 0), (L / 2, y0, 0), (L / 2, y1, 0), (-L / 2, y1, 0)], [(0, 1, 2, 3)], [(0, 1)])), mat, cage=.06, dens=.7)
def push_many(gs): return join(*[push(g, fbm(g.v, 5, 3, i) * .010) for i, g in enumerate(gs)])


def wings(st):
    """The left and the right wing: the same one, turned, and the right one is smaller."""
    first = count(st); sides = [T(90, (WING_AT, 0, 0)), (rot("y", -90) * np.array([[.9], [.9], [.9]]) @ np.eye(3), np.array([-WING_AT + .14, 0, 0]))]
    # In its own space a wing runs along z, from 0 at the round middle to WING_L.
    half = WING; both_ = [(x, y) for x, y in half] + [(-x, y) for x, y in half[-2::-1]]; n = len(both_)
    skin = lambda off, zs: Geo([(x + off * (np.sign(x) if y < 1.9 else x / 1.4), y + off * (0 if y < 1.9 else y / 3.2), z) for z in zs for x, y in both_], [q[::-1] for q in grid(n - 1, len(zs) - 1)], [(0, n)])
    outline_ = lambda y: float(np.interp(y, [p[1] for p in half], [p[0] for p in half]))
    def at_(s): d = dense(both_, 12); return d[int(np.clip(s, 0, 1) * (len(d) - 1))]
    def spot(u, y, depth):          # y runs from the foot of one side over the roof, so the plants stand on both sides
        s = u * 2; side = 1 if s < 1 else -1; x = outline_(min(y, 3.1)); k = 1 - depth / 1.3; return np.array([side * x * k, y if y < 1.9 else 1.9 + (y - 1.9) * k, (s % 1) * WING_L])
    g = skin(-.13, np.linspace(0, WING_L, 4)); g = g if normals(g)[0][0] > 0 else g.flip(); st.hi(g, "indark"); 
    def inside(g):
        v = g.v.copy(); v[:, 1] = np.minimum(v[:, 1], 3.08); v[:, 2] = np.minimum(v[:, 2], WING_L - .04); top = np.interp(v[:, 1], [q[1] for q in half], [q[0] for q in half]) - .04; x = np.abs(v[:, 0]); v[:, 0] = np.sign(v[:, 0]) * np.where(x > top, np.maximum(top - .05 * np.tanh((x - top) * 2), 0), x); return Geo(v, g.f)
    jungle(st, spot, (BASE - .1, 2.95), 120, 9, .85, inside); bars = []
    for z in np.linspace(0, WING_L, 10): bars.append(sweep([(x, y, z) for x, y in both_], .016, 8, up=(0, 0, 1)))
    for x, y in [(1.35, 1.18), *half[1:]]:
        for s in ((-1, 1) if x else (1,)): bars.append(sweep([(s * x, y, 0), (s * x, y, WING_L)], .019, 8))
    st.hi(join(*bars), "whiteiron"); lo = skin(0, (0, WING_L)); st.lo(lo if normals(lo)[0][0] > 0 else lo.flip(), "glass", cage=.05, dens=.8, hard=8)
    # The end wall of glass, with bars like a fan.
    end = [(x, y) for x, y in both_]; st.hi(_flat(end, WING_L - .13), "indark"); q = np.random.RandomState(3); m = 34; P = []; 
    while len(P) < m:
        x, y = q.uniform(-1.3, 1.3), BASE + 2.4 * q.uniform(0, 1) ** 1.4
        if abs(x) < outline_(y) - .1: P.append((x, y, WING_L - q.uniform(.05, .10)))
    P = np.array(P); Y = np.stack([q.normal(size=m) * .6, np.ones(m), np.zeros(m)], 1); lay(st, "inleaf0", P[:14] - Y[:14] * .3, Y[:14], np.array([[0, 0, 1.]] * 14), .95, "long", 3, "inrib", inside); lay(st, "inleaf2", P[14:], Y[14:], np.array([[0, 0, 1.]] * (m - 14)), .5, "lobed", 4, "inrib", inside)
    c = (0, 1.72, WING_L); fan = [sweep([c, (x, y, WING_L)], .018, 8) for x, y in both_[2:-2]] + [sweep([(-1.35, y, WING_L), (1.35, y, WING_L)], .020, 8) for y in (1.18, 1.72)] + [sweep([(x, BASE, WING_L), (x, 1.72, WING_L)], .018, 8) for x in (-.9, -.45, 0, .45, .9)] + [sweep([(math.cos(a) * .55, 1.72 + math.sin(a) * .55, WING_L) for a in np.linspace(0, math.pi, 24)], .018, 8)]
    st.hi(join(*fan), "whiteiron"); st.lo(_flat(end, WING_L), "glass", cage=.05, dens=.8)
    repeat(st, first, sides)
    first = count(st); arch_ = lambda d: sweep([(x * 1.02, y + .02, 0) for x, y in (dense(both_, 4) if d else both_)], .052, HI(d, 10, 3), caps=False, up=(0, 0, 1)); st.both(arch_, "whiteiron", cage=.03, dens=.6); repeat(st, first, [after(s, T(0, (0, 0, z))) for s in sides for z in (1.02, 2.0, WING_L)])
    # Ridge with iron points, and the brick wall.
    first = count(st); st.both(lambda d: sweep([(0, 3.19, .12), (0, 3.19, WING_L + .05)], .06, HI(d, 12, 4)), "whiteiron", cage=.03, dens=.6); st.hi(join(*[lathe([(.02, 0), (.035, .05), (.012, .08), (.0, .17)], 10).move(0, 3.22, z) for z in np.arange(.25, WING_L, .2)]), "gold"); st.both(lambda d: lathe([(.03, 0), (.07, .08), (.03, .15), (.0, .36)], HI(d, 24, 5)).move(0, 3.22, WING_L), "gold", cage=.02, dens=.9); repeat(st, first, sides)
    for ln, t_, ac in ((WING_L + .10, [after(s, T(90 * k, (k * 1.40, 0, WING_L / 2 + .05))) for s in sides for k in (1, -1)], 8), (2.80, [after(s, T(0, (0, 0, WING_L + .05))) for s in sides], 8)): first = count(st); bricks(st, ln, -1.0, BASE - .06, lambda g: g, ac); st.both(lambda d: (soft_box(ln + .06, .08, .16, .015, True, 3, .08, .006) if d else no_under(box(ln + .06, .08, .16))).move(0, BASE - .02, .0), "sillstone", cage=.02, dens=.7); repeat(st, first, t_)
    # Open panes: thin frames that stand up from the roof, with black behind them.
    first = count(st); w, h = .92, .50; st.hi(join(*[bevel(box(*s), .01, 2).move(*p) for s, p in (((w, .05, .05), (0, .0, 0)), ((w, .05, .05), (0, h, 0)), ((.05, h, .05), (-w / 2, h / 2, 0)), ((.05, h, .05), (w / 2, h / 2, 0)), ((.03, h, .03), (0, h / 2, 0)))]), "whiteiron"); st.hi(box(w, h, .012).move(0, h / 2, 0), "paneclear"); pl = lambda s: Geo([(-w / 2 - .02, -.02, s * .02), (w / 2 + .02, -.02, s * .02), (w / 2 + .02, h + .02, s * .02), (-w / 2 - .02, h + .02, s * .02)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], [(0, 1)]); st.lo(pl(1), "paneclear", cage=.04, dens=.8); st.lo(pl(-1), "paneclear", cage=.04, dens=.5)
    a = math.degrees(math.atan2(.36, .43)); R_ = lambda turn, tip: rot("y", turn) @ rot("x", tip)
    hang = lambda s, side, z, open_: after(s, (rot("y", 90 * side) @ rot("x", 180 - 62 - open_ + 0), np.array([side * .66, 2.96, z]))); spots_ = [hang(sides[0], 1, 1.5, 34), hang(sides[0], -1, 2.5, 26), hang(sides[1], 1, 2.5, 30), hang(sides[1], -1, .55 + .95, 38)]
    spots_ += [after(T(30 * k + 15), (rot("x", 180 - 40 - 22), np.array([0, 5.02, 1.56]))) for k in (1, 5, 9)]; repeat(st, first, spots_)


def gable_front(w, h, top, dw, dh, n=6):
    """The front of a pointed gable around an arch, in clean quads."""
    c = np.array([0, dh - dw / 2]); a = [math.pi * k / n for k in range(n + 1)]; inner = [(dw / 2, 0)] + [tuple(c + np.array([math.cos(t), math.sin(t)]) * dw / 2) for t in a] + [(-dw / 2, 0)]; outer = [(w, 0), (w, c[1]), (w, h), (w / 2, (h + top) / 2), (0, top), (-w / 2, (h + top) / 2), (-w, h), (-w, c[1]), (-w, 0)]; m = len(inner); return Geo([(x, y, 0) for x, y in inner + outer], [(i, m + i, m + i + 1, i + 1) for i in range(m - 1)], [(0, m)])
def porch(st):
    """The door: a small house of iron and glass before the round middle. One wing of the door stands open."""
    z0, z1, w, h, top = 1.95, 3.02, .82, 1.92, 2.62; first = count(st)
    st.hi(_flat([(-w, .1), (w, .1), (w, h), (0, top), (-w, h)], z1 - .16), "indark"); 
    side = lambda s, o=0.0: Geo([(s * (w - o), BASE - .3, z0), (s * (w - o), BASE - .3, z1), (s * (w - o), h, z1), (s * (w - o), h, z0)], [(3, 2, 1, 0) if s > 0 else (0, 1, 2, 3)], [(0, 1)]); side_ = lambda s, o=0.0: (lambda g: g if normals(g)[0][0] * s > 0 else g.flip())(side(s, o))
    roof = lambda s, o=0.0: (lambda g: g if normals(g)[0][1] > 0 else g.flip())(Geo([(s * (w + .06), h - .06 - o, z0), (s * (w + .06), h - .06 - o, z1 + .08), (0, top - o, z1 + .08), (0, top - o, z0)], [(0, 1, 2, 3)], [(0, 1)]))
    q = np.random.RandomState(8)
    for s in (-1, 1):
        st.hi(side_(s, .10), "indark"); P = np.stack([np.full(12, s * (w - .06)), q.uniform(.4, 1.6, 12), q.uniform(z0, z1, 12)], 1); lay(st, "inleaf1", P, np.stack([np.zeros(12), np.ones(12), q.normal(size=12)], 1), np.array([[s, 0, 0.]] * 12), .5, "lobed", 5, "inrib", lambda g: Geo(np.stack([np.clip(g.v[:, 0], -w + .03, w - .03), np.minimum(g.v[:, 1], h - .05), np.minimum(g.v[:, 2], z1 - .18)], 1), g.f)); st.hi(roof(s, .08), "indark"); st.hi(join(*[sweep([(s * w, y, z0), (s * w, y, z1)], .018, 8) for y in (.75, 1.3, h)], *[sweep([(s * w, .3, z), (s * w, h, z), (0, top, z)], .018, 8) for z in np.linspace(z0 + .1, z1 - .02, 4)]), "whiteiron"); st.lo(side_(s), "glass", cage=.05, dens=.8); st.lo(roof(s), "glass", cage=.07, dens=.8)
    # Front: a pointed gable with an open arch.
    o = [(-w - .05, 0), (w + .05, 0), (w + .05, h), (0, top + .06), (-w - .05, h)]; dw, dh = 1.12, 1.80
    gable = lambda d: boolean(prism(o, .12), prism(arch(dw, dh, HI(d, 24, 6)), .4), "DIFFERENCE")
    g = _fine(gable(True), .06); st.hi(push(g, fbm(g.v, 3, 3, 1) * .008).move(0, 0, z1), "whiteiron", hard=35); st.lo(gable_front(w + .05, h, top + .06, dw, dh).move(0, 0, z1 + .06), "whiteiron", cage=.05, dens=.9); st.lo(join(*[(lambda g: g if normals(g)[0][0] * s < 0 else g.flip())(Geo([(s * dw / 2, 0, z1 - .06), (s * dw / 2, 0, z1 + .06), (s * dw / 2, dh - dw / 2, z1 + .06), (s * dw / 2, dh - dw / 2, z1 - .06)], [(0, 1, 2, 3)], [(0, 1)])) for s in (-1, 1)]), "whiteiron", cage=.03, dens=.7)
    st.hi(join(sweep([(math.cos(a) * .20, 2.14 + math.sin(a) * .20, z1 + .07) for a in np.linspace(0, TAU, 30)], .022, 8), *[sweep([(0, 2.14, z1 + .07), (math.cos(a) * .20, 2.14 + math.sin(a) * .20, z1 + .07)], .014, 6) for a in np.arange(8) * TAU / 8], ball(.05, 16, 10).move(0, 2.14, z1 + .08)), "gold")
    st.both(lambda d: sweep([(-w - .16, h - .14, z1 + .02), (0, top + .10, z1 + .02), (w + .16, h - .14, z1 + .02)], .062, HI(d, 14, 4)), "copper", cage=.03, dens=.7); st.both(lambda d: lathe([(.03, 0), (.08, .09), (.03, .17), (.0, .42)], HI(d, 24, 6)).move(0, top + .10, z1 + .02), "gold", cage=.02, dens=.9)
    # Inside it is dim and green, with a path of warm light.
    st.hi(_flat(arch(dw, dh, 24), 0).move(0, .02, z1 - .10), "doorway"); jl = np.array([(x, y, z1 - .085) for x, y in ((-.42, .1), (-.30, .5), (.40, .1), (.34, .62), (-.44, 1.0), (.42, 1.1), (-.1, 1.42), (.2, 1.5))]); lay(st, "inleaf0", jl, np.stack([-jl[:, 0] * .7, np.where(jl[:, 1] > 1.3, -1, 1), jl[:, 0] * 0], 1), np.array([[0, 0, 1.]] * 8), .75, "long", 6, "inrib"); st.lo(_flat(arch(dw, dh, 6), 0).move(0, .02, z1 - .05), "doorway", cage=.03, dens=.9)
    aside(st, first)
    # Two wings of the door.
    first = count(st); W = dw / 2 - .02
    def leaf_(d):
        o = [(0, .04), (W, .04), (W, dh - .02)] + [(W - math.sin(a) * W, dh - .02 - W + math.cos(a) * W) for a in np.linspace(0, math.pi / 2, HI(d, 16, 4))][1:]; return Geo(prism(o, .06).v, prism(o, .06).f, [])
    st.hi(bevel(leaf_(True), .01, 2), "greenpaint"); st.lo(leaf_(False), "greenpaint", cage=.04, dens=1.0, hard=40)
    for y0, y1 in ((.75, 1.10), (1.16, 1.52)):
        for s in (-1, 1): st.hi(box(W * .64, y1 - y0, .008).move(W * .54, (y0 + y1) / 2, s * .032), "paneclear"); st.hi(join(*[bevel(box(*a_), .006, 2).move(*b_) for a_, b_ in (((W * .70, .03, .02), (W * .54, y0, s * .036)), ((W * .70, .03, .02), (W * .54, y1, s * .036)), ((.022, y1 - y0, .02), (W * .54, (y0 + y1) / 2, s * .036)))]), "greenpaint")
    for s in (-1, 1): st.hi(bevel(box(W * .66, .42, .02), .012, 2).move(W * .52, .40, s * .036), "greenpaint"); st.hi(ball(.032, 16, 10).move(W * .90, .92, s * .055), "gold")
    repeat(st, first, [T(-8, (-dw / 2 + .01, 0, z1 + .02)), after(T(0, (dw / 2 - .01, 0, z1 + .06)), (rot("y", 62) @ np.diag([-1., 1, 1]), np.zeros(3)))])
    for k in range(2): st.both(lambda d: (soft_box(1.7 + .35 * k, .18, .42, .03, True, 3, .06, .015, k) if d else no_under(box(1.7 + .35 * k, .18, .42))).move(0, -.02 - .12 * k, z1 + .24 + .34 * k), "sillstone", cage=.03, dens=.7)
    # Pots at the door, one with a tomato plant.
    pots(st, lambda g: g.move(1.36, -.12, z1 + .22), 0); pots(st, lambda g: g.scale(.8).move(1.80, -.14, z1 - .10), 1); pots(st, lambda g: g.scale(1.15).move(-1.42, -.14, z1 + .10), 2)
    tomato_plant(st, np.array([-1.42, .34, z1 + .10]), 1.55)


def pot_form(d): p = [(0, 0), (.20, 0), (.27, .34), (.31, .34), (.32, .46), (.27, .47), (.24, .40), (0, .38)]; return lathe(fillet(p, .012, 3) if d else p[1:6] + [(0, .40)], HI(d, 60, 9))
def pots(st, put, k): st.both(lambda d: put(pot_form(d)), "terracotta", cage=.03, dens=.9, hard=40)


def cut_sheet(st, mat, build, w, h, places, cage=.30, dens=.7, bend_=.0, rows=1, back=None):
    """A sheet w wide and h high, foot at the origin, with leaves from `build(st)` cut out of it, at several places."""
    first = count(st); build(); v = [(x * w / 2, y * h, -bend_ * (y ** 2) * h - .12 * w * abs(x)) for y in np.linspace(0, 1, rows + 1) for x in (-1, 0, 1)]; f = [(r * 3 + i, r * 3 + i + 1, r * 3 + i + 4, r * 3 + i + 3) for r in range(rows) for i in (0, 1)]; st.lo(Geo(v, f, [(0, 1)]), mat, cage=cage, dens=dens); st.los[-1].like = Geo([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)]); repeat(st, first, places)


def tomato_plant(st, at, h):
    """Leaves on a stick, with three fruits."""
    q = np.random.RandomState(4)
    def build():
        st.hi(sweep(spline([(0, 0, 0), (.03, h * .5, .02), (-.02, h * .98, 0)], 30), .022, 8), "stemcut")
        for i in range(11): y = .14 + (h - .3) * i / 10; s = (-1) ** i; a = np.array([0, y, 0]); w = unit([s * q.uniform(.6, 1), q.uniform(.1, .6), .2]); L = q.uniform(.22, .34) * (1.15 - .5 * i / 10); st.hi(sweep([a, a + w * L], .010, 6), "stemcut"); lay(st, "vineleaf", [a + w * L * .5], [w], [[s * .2, .3, 1]], .52 * (1.2 - .5 * i / 10), "lobed", i)
    cut_sheet(st, "vineleaf", build, .92, h + .1, [T(a, at) for a in (20, 110)], dens=.8, rows=2)
    for a, y in ((30, .55), (200, .75), (300, .95), (110, 1.05)): st.both(lambda d: (tomato_form(d).scale(.105)).move(*(at + polar(a, .15, y))), "tomatoskin", cage=.02, dens=1.0)
def tomato_form(d):
    g = lathe([(0, -.80), (.60, -.68), (.98, -.10), (.92, .42), (.50, .70), (0, .52)] if not d else [(0, -.80), *spline([(.30, -.79, 0), (.70, -.60, 0), (1.0, -.08, 0), (.92, .42, 0), (.55, .68, 0), (.2, .62, 0)], 40)[:, :2], (0, .50)], HI(d, 80, 8))
    if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); r = np.hypot(g.v[:, 0], g.v[:, 2]); g = push(g, -.07 * np.abs(np.cos(a * 2.5 + .4)) ** 8 * smoothstep(-.2, .6, g.v[:, 1]))
    return g


def creeper(st):
    """A squash that climbed out of the left wing's window, over the brick and up a rib. Its leaves are cut from sheets."""
    q = np.random.RandomState(12)
    way = spline([(3.9, -.35, 1.75), (3.7, .3, 1.55), (3.35, 1.1, 1.46), (2.75, 1.75, 1.46), (2.05, 2.3, 1.42), (1.62, 3.0, 1.62), (1.42, 3.7, 1.85), (1.25, 4.3, 1.86)], 60); st.both(lambda d: sweep(way if d else resample(way, 9), np.linspace(.05, .022, HI(d, 60, 9)), HI(d, 12, 3), caps=False), "stem", cage=.03, dens=.6)
    def build():
        n = 11; p = np.stack([q.uniform(-.38, .38, n), q.uniform(.12, .82, n), q.uniform(-.02, .12, n)], 1); lay(st, "vineleaf", p, np.stack([p[:, 0] * 1.4 + q.normal(size=n) * .3, p[:, 1] - .55 + q.normal(size=n) * .3, np.zeros(n)], 1), np.stack([p[:, 0] * .6, q.normal(size=n) * .3, np.ones(n)], 1), q.uniform(.36, .50, n), "lobed", 3)
        for x, y in ((.16, .55),): st.hi((lambda g: Geo(g.v * np.stack([(k := 1 + (.45 * np.abs(np.cos(np.arctan2(g.v[:, 0], g.v[:, 2]) * 2.5)) - .25) * smoothstep(.05, .14, g.v[:, 1])), k * 0 + 1, k], 1), g.f))(lathe([(0, 0), (.02, .02), (.035, .08), (.06, .12), (.14, .14), (.13, .15), (.05, .13), (.0, .04)], 40)).rot("x", 65).move(x, y, .15), "bloom")
    places = []
    for i in range(12): k = int(3 + i * 4.8); p = way[min(k, 59)]; o = unit([.15, .15, 1.0]) if k < 34 else unit([p[0], .2, p[2]]); R, _ = frame(p, unit(o + q.normal(size=3) * .18)); R = R @ rot("z", q.uniform(-70, 70)); s = q.uniform(.75, 1.05) * (1.05 - .3 * i / 12); places.append((R * s, p + o * .10 - R[:, 1] * .45 * s))
    cut_sheet(st, "vineleaf", build, 1.0, 1.0, places, dens=.85)


# ------------------------------------------------------------------ houses in pumpkins

class Pumpkin:
    """Ribs around a turned form. a: radians from +z, y: metres."""
    def __init__(s, prof, ribs=11, deep=.10, seed=0, rind="rind"): s.prof, s.ribs, s.deep, s.seed, s.rind = prof, ribs, deep, seed, rind; s.line = spline([(r, y, 0) for r, y in prof], 200)[:, :2]
    def r(s, y): i = np.argsort(s.line[:, 1]); return np.interp(y, s.line[i, 1], s.line[i, 0])
    def groove(s, a, k=1.0): c = np.abs(np.cos(np.asarray(a) * s.ribs / 2 + s.seed)); return 1 - s.deep * k * (1 - c ** .55)
    def warp(s, g, bump=0.0):
        v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); k = s.groove(a, 1.0 if bump else .62) * (1 + .025 * np.sin(a * 2 + 1 + s.seed)); g = Geo(v * np.stack([k, k * 0 + 1, k], 1), g.f, g.seams); return push(g, fbm(g.v, 1.5, 2, s.seed) * .02 + fbm(g.v, 9, 3, s.seed) * bump) if bump else g
    def at(s, deg, y, off=0.0, flat_=True):
        """A place on the skin: z looks outward."""
        a = RAD(deg); e = .04; P = lambda h: polar(deg, float(s.r(h) * s.groove(a)), h); up = unit(P(y + e) - P(y - e)); d = polar(deg, 1); side = unit(np.cross(up, d)); n = np.cross(side, up); return np.stack([side, up, n], 1), P(y) + n * off
    def lid(s, st, cut_, t=T(6, (0, .012, 0), 0, 1.2), n=24, rows=4):
        """The cut lid: it lies on the body like a cap, with a rolled edge that follows a soft wave, and a line of pale flesh under it."""
        put = lambda g: moved(g, t); i = np.argmin(np.abs(s.line[:, 1] - cut_) + 9 * (np.arange(len(s.line)) < len(s.line) * .3)); q = s.line[i:]; r0 = float(q[0, 0]); fat = lambda y: 1 + .045 * np.exp(-(np.asarray(y) - cut_) / .16); wave = lambda a: .030 * np.cos(np.asarray(a) * s.ribs + s.seed * 2)
        def form(d):
            k = q[np.linspace(0, len(q) - 1, HI(d, 70, rows + 1)).astype(int)]; edge = [(r0 * .97, cut_ - .055), (r0 * 1.02, cut_ - .075), (r0 * 1.052, cut_ - .045)] if d else [(r0 * .97, cut_ - .085), (r0 * 1.055, cut_ - .085)]; g = lathe([*(fillet(edge + [(r0 * 1.046, cut_ + .02)], .02, 5)[:-1] if d else edge), *[(float(a * fat(b)), float(b)) for a, b in k], (0, float(q[-1, 1]) - .01)], HI(d, 440, n), 180)
            if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); g.v[:, 1] += wave(a) * np.exp(-np.maximum(g.v[:, 1] - cut_ + .05, 0) / .10)
            return s.warp(g, .004 if d else 0)
        st.both(lambda d: put(form(d)), s.rind, cage=.12, dens=.95, smooth=True); a = np.linspace(0, TAU, 200, endpoint=False); k = s.groove(a) * (1 + .025 * np.sin(a * 2 + 1 + s.seed)); st.hi(put(loop(np.stack([np.sin(a) * r0 * 1.036 * k, cut_ - .078 + wave(a), np.cos(a) * r0 * 1.036 * k], 1), .026, 8)), "flesh")
    def body(s, d, y0, y1, n=22, rows=6):
        ys = [y0 + (y1 - y0) * t for t in np.linspace(0, 1, HI(d, 170, rows + 1))]; m = HI(d, 440, n); g = lathe([(float(s.r(y)), y) for y in ys], m, 180); return s.warp(g, .004 if d else 0)


def flesh_ring(st, put, outline_hi, outline_lo, wide=.09, out=.06, mat="flesh", dens=1.0, deep=-.20):
    """The thick cut edge around an opening."""
    st.hi(put(push_ring(frame_ring(outline_hi, wide, out, deep, True, .02))), mat); st.lo(put(frame_ring(outline_lo, wide, out, deep, False)), mat, cage=.05, dens=dens)
def push_ring(g): return push(g, fbm(g.v, 7, 3, 2) * .010)
def star_(r, r2, n=5, turn=90): return [(math.cos(RAD(turn + i * 180 / n)) * (r if i % 2 == 0 else r2), math.sin(RAD(turn + i * 180 / n)) * (r if i % 2 == 0 else r2)) for i in range(2 * n)]
def round_(r, n): return [(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU]


def hole_window(st, t, kind="round", r=.24, shutter=0, rind="rind"):
    """A window cut with a knife. The piece that was cut out hangs beside it as a shutter."""
    put = lambda g: moved(g, t); hi_o, lo_o = (round_(r, 40), round_(r, 8)) if kind == "round" else (arch(r * 1.7, r * 2.1, 24), arch(r * 1.7, r * 2.1, 4)); hi_o, lo_o = ([(x, y - (0 if kind == "round" else r)) for x, y in o] for o in (hi_o, lo_o))
    flesh_ring(st, put, hi_o, lo_o, .075, .055); st.hi(put(_flat(hi_o, -.02)), "pane"); st.hi(put(join(*[bevel(box(*s), .007, 2) for s in ((.032, r * 2, .05), (r * 2, .032, .05))])), "darkwood"); st.lo(put(_flat(lo_o, .0)), "pane", cage=.06, dens=1.3)
    if shutter:
        o = [(x * .98, y * .98) for x, y in hi_o]; o2 = [(x, y) for x, y in lo_o]; q = lambda g, s=shutter: put(g.move(s * r, 0, 0).rot("y", s * 24).move(s * (r + .10), 0, .085)); st.hi(q(bevel(prism(o, .075), .014, 2, 50)), rind); st.hi(q(prism([(x * .95, y * .95) for x, y in o], .03).move(0, 0, -.04)), "flesh"); st.lo(q(prism(o2, .08)), rind, cage=.04, dens=.9, hard=40)


def plank_door(st, t, w, h, mat, mark="heart"):
    put = lambda g: moved(g, t); hi_o, lo_o = arch(w, h, 30), arch(w, h, 6); flesh_ring(st, put, hi_o, lo_o, .12, .10, deep=-.50); n = 5; pl = []
    for k in range(n):
        x0, x1 = -w / 2 + w * k / n, -w / 2 + w * (k + 1) / n; top = lambda x: h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x)); pl.append(bevel(prism([(x0 + .005, .0), (x1 - .005, .0), (x1 - .005, top(x1 - .005)), ((x0 + x1) / 2, top((x0 + x1) / 2)), (x0 + .005, top(x0 + .005))], .04), .008, 2, 50).move(0, 0, .02 + .006 * (k % 2)))
    st.hi(put(join(*pl)), mat); st.hi(put(prism(round_(.105, 30), .02).move(0, h * .68, .045)), "pane"); st.hi(put(lathe([(.10, 0), (.135, .0), (.13, .03), (.10, .03)], 36).rot("x", 90).move(0, h * .68, .045)), "gold"); st.hi(put(join(*[bevel(box(w * .72, .045, .016), .005, 2).move(-w * .10, h * y, .052) for y in (.16, .46)], ball(.036, 18, 12).move(w * .34, h * .36, .085))), "gold"); st.lo(put(_flat(lo_o, .045)), mat, cage=.05, dens=1.3)


def leaf_roof(st, t, size, mat="bigleaf", dens=.9, grid_=(4, 4), cup=.10, sag=.35):
    """One large leaf of the pumpkin, solid and with thick veins, for roofs over doors. Its stem end is at the origin, the tip along +y of the place."""
    f, r = LEAVES["lobed"]; first = count(st)
    bend_ = lambda g: g.warp(lambda v: np.stack([v[:, 0], v[:, 1] - .30, v[:, 2] - cup * v[:, 0] ** 2 - sag * np.maximum(v[:, 1] - .30, 0) ** 2 + .10], 1)); put = lambda g: moved(g.scale(size), t)
    g = bend_(f); st.hi(put(g), mat, 70); st.hi(put(g.move(0, 0, -.015).flip()), "leafback", 70); st.hi(put(bend_(r.scale(1, 1, 1)).warp(lambda v: v)), mat + "rib")
    a, rr = lobed(20, 5, .20, 0); n = len(a); z = lambda q, x: -.55 * q ** 2 + .12 * q - .06 * q; v = [(0, .30, .01)] + [(math.sin(x) * q * k * 1.02, .30 + math.cos(x) * q * k * 1.02, float(z(q * k, x))) for k in (.55, 1) for x, q in zip(a, rr)]; lf = facing_z(Geo(v, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)], [(0, 1)])); st.lo(put(bend_(lf)), mat, cage=.09 * size, dens=dens, like=put(g)); aside(st, first)


def pumpkin0(st):
    """A wide orange pumpkin. The lid lies on it like a cap; its stalk is the chimney."""
    P = Pumpkin([(.95, -.22), (1.28, .12), (1.52, .62), (1.50, 1.12), (1.22, 1.56), (.86, 1.80), (.42, 1.90), (.16, 1.84)], 12, .13, 0); cut_ = 1.50; L = lambda g: g
    st.both(lambda d: P.body(d, -.22, cut_, 24, 5), "rind", cage=.13, dens=.95, smooth=True)
    P.lid(st, cut_)
    # Stalk: five edges, twisted, hollow at the top.
    path = spline([(0, 1.80, 0), (.03, 2.08, .01), (-.04, 2.36, .03), (-.20, 2.62, .05)], HI(True, 60, 5)); f5 = lambda a: 1 + .20 * abs(math.cos(a * 2.5)) ** 1.5
    def stalk(d):
        p = path if d else resample(path, 5); t = np.linspace(0, 1, len(p)); r = np.interp(t, [0, .14, .4, .92, 1], [.36, .21, .165, .175, .20]); g = sweep(p, r, HI(d, 80, 7), up=(1, 0, 0), shape=f5 if d else None); return push(g, fbm(g.v * [3, .7, 3], 3, 3, 2) * .012) if d else g
    st.both(lambda d: L(stalk(d)), "stalk", cage=.06, dens=.9); e = unit(path[-1] - path[-5]); st.hi(L(moved(lathe([(0, .012), (.135, .012), (.15, -.02)], 40).rot("x", 90), frame(path[-1], e))), "soot")
    # Door, step, windows. The door looks to +z.
    D = P.at(0, .50, -.03); base = (rot("x", -4), np.array([0, -.06, 1.60])); plank_door(st, base, .74, 1.14, "tealwood"); st.both(lambda d: (lathe(fillet([(0, .14), (.62, .14), (.64, .0), (.60, -.2)][::-1], .03, 4) if d else [(.62, -.2), (.64, .13), (0, .14)], HI(d, 90, 11)).scale(1, 1, .68)).move(0, -.10, 1.92), "stumptop", cage=.04, dens=.9, hard=40)
    hole_window(st, P.at(-60, .92, .045), "round", .235, -1); hole_window(st, P.at(60, .86, .06), "round", .265, 1); hole_window(st, P.at(150, .92, .045), "arch", .25, 0); hole_window(st, P.at(-150, .86, .075), "round", .24, 1)
    # A leaf keeps the rain off the door. The vine lies over the lid and down one side.
    leaf_roof(st, (frame((0, 0, 0), unit([.06, .95, .30]), (0, -.3, 1))[0], np.array([.0, 1.34, 1.30])), 1.12, sag=.22); [post(st, (x * 1.12, -.2, 2.22), (x, 1.24, 2.02), .034, "stem", 4, .7, 2) for x in (-.52, .52)]
    vine = spline([(.05, 1.98, .10), (.42, 1.96, -.05), (.92, 1.86, -.25), (1.36, 1.50, -.42), (1.60, .95, -.52), (1.68, .35, -.55), (1.95, -.02, -.40), (2.25, -.02, .05)], 90); st.both(lambda d: sweep(vine if d else resample(vine, 11), np.linspace(.055, .030, HI(d, 90, 11)), HI(d, 14, 4), caps=False), "stem", cage=.03, dens=.6)
    for i, (k, size, tip) in enumerate(((24, .80, 15), (47, .95, 40), (88, .85, 78))): p = vine[k]; o = unit([p[0], .35, p[2]]) if i < 2 else np.array([.1, 1, .25]); leaf_roof(st, after(frame(p + o * .10, o, (0, -1, .2) if i < 2 else (1, 0, .5)), T(0, (0, 0, 0), 0, (25, -30, 10)[i])), size, dens=.75)
    ropes(st, tendril(vine[33], (.4, -.2, 1), (0, 1, 0), .10, 3.2, .55), .014, "stem", 12, 3, .03, .5); ropes(st, tendril(vine[60], (.2, .3, 1), (1, 0, 0), .09, 2.6, .45), .012, "stem", 10, 3, .03, .5)
    # A lamp by the door, a garland of pumpkin seeds, and what was scooped out.
    c = np.array([.52, 1.16, 2.03]); lp = c + [.27, -.10, .04]; st.both(lambda d: sweep(fillet([c - [.05, 0, 0], c + [.27, .06, .04], lp + [0, .06, 0]], .06, HI(d, 6, 1)), .018, HI(d, 10, 3)), "gold", cage=.02, dens=.7); st.both(lambda d: lantern_form(d).scale(.78).move(*lp), "lampglass", cage=.02, dens=1.0); st.both(lambda d: lathe([(0, .03), (.10, -.03), (.12, -.07), (0, -.05)], HI(d, 24, 6)).move(*lp), "gold", cage=.02, dens=.7)
    A, B = P.at(-28, 1.36, .10)[1], P.at(-94, 1.30, .10)[1]; ln = slack(A, B, .10, 24); ln = ln + unit((A + B) / 2 * [1, 0, 1]) * (np.sin(np.linspace(0, math.pi, 24)) * .32)[:, None]; st.both(lambda d: sweep(ln if d else resample(ln, 6), .010, HI(d, 8, 3), caps=False), "stem", cage=.02, dens=.5)
    first = count(st); seed = lambda d: ball(1, HI(d, 24, 6), HI(d, 14, 3)).scale(.055, .09, .022).move(0, -.085, 0); st.both(seed, "seed", cage=.02, dens=1.3); repeat(st, first, [after(frame(p, unit(p * [1, 0, 1])), T(0, (0, 0, 0), 0, z)) for p, z in zip(ln[2:-1:3], (8, -6, 4, -9, 6, -3, 7))])


# ------------------------------------------------------------------ cabbage

CAB_R, CAB_Y = 1.72, .96
ROLL, LIM = .15, .80
def disc(s, t, roll=.11):
    """A square to a round leaf: across, along (0 at the foot, 1 at the rim), how near the rim is, and how high the rolled rim stands over the leaf (metres)."""
    s, t = np.asarray(s, float), np.asarray(t, float); u = 2 * t - 1; e = np.maximum(np.abs(s), np.maximum(u, -1)); th = np.clip((e - LIM) / (1 - LIM), 0, 1) * math.pi * .60; k = np.where(e > LIM, (LIM + roll * np.sin(th)) / np.maximum(e, 1e-6), 1); s, u = s * k, np.where(u > 0, u * k, u); x = s * np.sqrt(1 - np.maximum(u, -.35) ** 2 * .42); z = u * np.sqrt(1 - s * s * .30); return x * 1.12, (z * 1.12 + 1) / 2, e, ROLL * (1 - np.cos(th))
def cab_sheet(a0, wide, phi0, phi1, off, curl, seed, ruffle=.07, lean_=0.0, R=CAB_R, H=1.18):
    """One leaf that wraps the head. s: -1 to 1 across, t: 0 at the foot to 1 at the rim. phi: degrees from straight down, over the top."""
    q = np.random.RandomState(seed); w0, w1 = q.uniform(0, TAU, 2)
    def fn(s, t):
        x, z, e, up = disc(s, t); z = np.maximum(z, 0); lat = x * RAD(wide) * (.72 + .28 * smoothstep(0, .5, z)); ph = np.radians(phi0 + (phi1 - phi0) * z); way = np.arctan2(x, z - .4); r = R + off + curl * smoothstep(.62, 1.0, e) ** 1.7 + ruffle * smoothstep(.55, 1, e) * (np.sin(way * 7 + w0) + .6 * np.sin(way * 13 + w1)) - .10 * (1 - z) + up
        px, py, pz = np.sin(lat), -np.cos(lat) * np.cos(ph), np.cos(lat) * np.sin(ph); px, py = px * math.cos(lean_) - py * math.sin(lean_), px * math.sin(lean_) + py * math.cos(lean_); return np.stack([px * r, CAB_Y + py * r * H * .92, pz * r], 1)
    return lambda s, t: Geo(fn(s, t), []).rot("y", a0).v


def cab_leaf(st, F, mat="cabbage", dens=.55, cage=.13, veins=8, thick=.05, vein_w=1.0, light=True, k=1.0, vein="cabvein"):
    """Detailed: a thick sheet, blistered between its veins, with a pale rolled rim. Light: the leaf and its rim as two sheets, because the rim shows the other face."""
    edge = np.linspace(LIM, 1, 24); a = np.concatenate([-edge[::-1], np.linspace(-LIM, LIM, 92)[1:-1], edge]); b = np.concatenate([np.linspace(0, .90, 92)[:-1], np.linspace(.90, 1, 24)]); U, V = np.meshgrid(a, b, indexing="xy"); s, t = U.ravel(), V.ravel(); g = Geo(F(s, t), grid(len(a) - 1, len(b) - 1)); n = normals(g); mid = (len(b) // 2) * len(a) + len(a) // 2; c = np.array([0, CAB_Y * .6, 0]) * k; good = n[mid] @ (g.v[mid] - c) > 0; g = g if good else g.flip(); n = normals(g); e = disc(s, t)[2]
    row = (t * veins - np.abs(s) * 1.35) % 1; blister = np.sin(np.clip(row, 0, 1) * math.pi) ** .7 * smoothstep(.03, .2, np.abs(s)) * smoothstep(LIM, .62, e); zone = (e > LIM - .03).astype(int); split(st, Geo(g.v + n * ((.030 * blister + .012 * noise(g.v / k, 7, 3)) * k)[:, None], g.f), zone, (mat, mat), 80); split(st, Geo(g.v - n * thick * k, g.f).flip(), zone, (mat + "back", mat + "back"), 80)
    tip = [i for i in range(len(s)) if t[i] == 1 or (abs(s[i]) == 1 and t[i] > .1)]; tip = sorted(tip, key=lambda i: math.atan2(s[i], t[i] - .45)); st.hi(sweep((g.v - n * thick * k * .5)[tip], thick * k * .56, 8), mat + "edge")
    N = lambda ss, tt: (lambda p, a, b: (lambda q: q * np.sign((q * (p - c)).sum(1))[:, None])((lambda q: q / np.maximum(np.linalg.norm(q, axis=1), 1e-9)[:, None])(np.cross(a - p, b - p))))(F(ss, tt), F(ss + 1e-3, tt), F(ss, tt + 1e-3)); vs_ = []; w = vein_w * k
    tt = np.linspace(.08, .88, 40); ss = np.zeros(40); vs_.append(sweep(F(ss, tt) + N(ss, tt) * .02 * k, np.interp(tt, [0, .3, .9], [.120, .066, .012]) * w, 12))
    for j in range(1, veins):
        for sd in (-1, 1):
            u = np.linspace(0, 1, 18); ss = sd * u * .76; tt = .05 + (j - .45) / veins + (u * .9 + .55 * u * u) * 1.3 / veins * .90
            if tt[-1] >= .89: continue
            vs_.append(sweep(F(ss, tt) + N(ss, tt) * .034 * k, np.linspace(.036, .006, 18) * w, 8))
            for b_ in (.30, .48, .66, .82) if veins > 5 else (): i = int(b_ * 17); q_ = np.linspace(0, 1, 6); s2 = ss[i] + sd * q_ * .10; t2 = np.minimum(tt[i] + q_ * (.62 if b_ in (.30, .66) else -.30) / veins, .88); vs_.append(sweep(F(s2, t2) + N(s2, t2) * .036 * k, np.linspace(.015, .003, 6) * w, 6))
    st.hi(join(*vs_), vein); q = np.random.RandomState(int(abs(F(np.zeros(1), np.zeros(1) + .5)[0, 0]) * 999)); m = 20; s3, t3 = q.uniform(-.7, .7, m), q.uniform(.35, .85, m); P, Q = F(s3, t3), N(s3, t3); st.hi(join(*[ball(r * k, 14, 8).scale(1, .75, 1).move(*(p + n_ * (.045 + r * .3) * k)) for p, n_, r in zip(P, Q, q.choice([.022, .030, .042, .055], m))]), "dew")
    if not light: return
    a, b = np.array([-1, -.90, -LIM, -.3, .3, LIM, .90, 1]), np.array([0, .3, .6, .90, .95, 1.0]); U, V = np.meshgrid(a, b, indexing="xy"); lo = Geo(F(U.ravel(), V.ravel()), grid(7, 5), []); lo = lo if good else lo.flip(); inner = lambda i: 2 <= i % 7 <= 4 and i // 7 <= 2
    st.lo(Geo(lo.v, [f for i, f in enumerate(lo.f) if inner(i)], [(0, 1)]), mat, cage=cage * k, dens=dens); st.lo(Geo(lo.v, [f[::-1] for i, f in enumerate(lo.f) if not inner(i)], [(18, 26), (21, 29)]), mat + "back", cage=.12 * k, dens=dens * .8)


def cabbage(st):
    """A hill to fly over: a tight pale head, wrapping leaves that open, and a skirt of dark old leaves on the ground."""
    st.hi(ball(CAB_R * .97, 60, 40).scale(1, 1.05, 1).move(0, CAB_Y, 0), "cabbagein")
    for i, (a, w, p0, p1, off, curl) in enumerate(((200, 60, 52, 200, .0, -.02), (318, 58, 50, 192, .03, .0), (75, 58, 50, 186, .06, .02))): cab_leaf(st, cab_sheet(a, w, p0, p1, off, curl, 20 + i, .015, (0, .1, -.1)[i]), "cabbage", light=False)
    st.lo(Geo(*(lambda g: (g.v, [q for q in g.f if g.v[list(q)][:, 1].mean() > .75], []))(ball(CAB_R * 1.04, 14, 10).scale(1, 1.08, 1).move(0, CAB_Y, 0))), "cabbage", cage=.20, dens=.9)
    for i, (a, w, p0, p1, off, curl, ln, ruf) in enumerate(((150, 54, 44, 132, .16, .18, .0, .09), (275, 54, 44, 128, .22, .18, .06, .10), (28, 56, 44, 124, .28, .20, -.05, .10), (330, 52, 42, 108, .40, .30, .0, .12), (92, 52, 42, 110, .46, .30, .05, .12), (212, 52, 42, 106, .52, .30, 0, .12))): cab_leaf(st, cab_sheet(a, w, p0, p1, off, curl, 23 + i, ruf, ln), "cabbagemid", dens=.50)
    # Old leaves lie on the round ground: two kinds, used ten times.
    for k in range(2):
        first = count(st); cab_leaf(st, skirt(k), "cabbageout", .60, .16, 7, .06, 1.25); repeat(st, first, [(rot("y", a + (0, 36)[k]) * z, np.zeros(3)) for a, z in ((5, 1.0), (78, .95), (150, 1.04), (222, .98), (293, 1.02))])
def skirt(k):
    """A leaf that rises from the foot, bends outward and ends on the earth."""
    L = (3.30, 2.95)[k]; W = (1.22, 1.30)[k]; hi_ = (.98, 1.34)[k]; w0 = k * 2.1
    def F(s, t):
        x, z, e, up = disc(s, t); z = np.maximum(z, 0); way = np.arctan2(x, z - .4); X = x * W * (.62 + .38 * smoothstep(0, .55, z)); Z = 1.05 + (L - 1.05) * z; y = .02 + hi_ * np.sin(np.clip(z * 1.02 + .08, 0, 1) ** .85 * math.pi) ** .8 * (1 - .25 * x * x) + .26 * np.abs(x) ** 2.4 * (1 - .5 * z) + smoothstep(.55, 1, e) * (.10 + .13 * (np.sin(way * 7 + w0) + .6 * np.sin(way * 13 + w0 * 2))); return np.stack([X, y + up - (X * X + Z * Z) / (2 * GLOBE), Z], 1)
    return F


# ------------------------------------------------------------------ the mole and its hole

HOLE_R = .86
def clod(d, seed, r, at, tris=16):
    """A soft lump of loose earth."""
    f = lambda: push(ball(1, 34, 22), noise(ball(1, 34, 22).v * 1.2, 1, seed) * .30 + fbm(ball(1, 34, 22).v, 2.6, 3, seed + 9) * .16).scale(r, r * .72, r); return (f() if d else reduce(f(), tris)).rot("y", seed * 47).move(*at)
def hole(st):
    """A mound of fresh dark earth that crumbles away softly, a ring of pale round stones, black inside. Its middle is open for whoever comes out."""
    y = lambda r: .62 * np.exp(-((np.maximum(r, HOLE_R + .15) - HOLE_R - .15) / .62) ** 1.7) - .10; level = lambda r: float(y(r) + drop(r) * .9 - .24 * smoothstep(1.95, 2.35, r))
    def mound(d):
        rr = np.linspace(HOLE_R - .05, 2.35, HI(d, 110, 6)); rr = rr if d else np.array([.82, 1.02, 1.35, 1.80, 2.35]); g = lathe([(r, level(r)) for r in rr], HI(d, 300, 20)).flip(); a = np.arctan2(g.v[:, 0], g.v[:, 2]); r = np.hypot(g.v[:, 0], g.v[:, 2]); k = 1 + smoothstep(1.1, 2.3, r) * (.03 * np.sin(a * 2 + .6) + .02 * np.sin(a * 3)); g = Geo(g.v * np.stack([k, k * 0 + 1, k], 1), g.f, g.seams); g = g if normals(g)[len(g.v) // 2][1] > 0 else g.flip()
        if d: g = push(g, (.06 * fbm(g.v, 2.2, 4, 3) + .05 * np.maximum(noise(g.v, 5.0, 5), 0) + .02 * noise(g.v, 14, 6)) * smoothstep(.95, 1.25, r) * smoothstep(2.35, 1.9, r))
        return g
    st.both(mound, "earth", cage=.16, dens=.75, smooth=True); q = np.random.RandomState(6); crumbs = []
    for i in range(260): a, r = q.uniform(0, 360), 1.22 + 1.0 * q.uniform() ** .8; z = q.uniform(.02, .085); crumbs.append(clod(True, i % 9, z, polar(a, r, level(r) + z * .3)))
    st.hi(join(*crumbs), "earth"); first = count(st)
    for i in range(3): at = polar(i * 20 - 22, (1.84, 1.52, 1.96)[i], 0); at[1] = level(math.hypot(at[0], at[2])) - .01; g = clod(True, 20 + i, (.20, .15, .15)[i], at); st.hi(g, "earth"); st.lo(clod(False, 20 + i, (.20, .15, .15)[i], at, 22), "earth", cage=.05, dens=.5, like=g)
    repeat(st, first, [T(a) for a in (10, 71, 128, 190, 250, 311)])
    # The throat, black after half a metre.
    st.both(lambda d: (lambda g: push(g, fbm(g.v, 3, 3, 2) * .03) if d else g)(lathe([(HOLE_R * .93, .55), (HOLE_R * .86, .20), (HOLE_R * .78, -.30), (0, -.45)][::-1], HI(d, 120, 14)).flip()), "throat", cage=.05, dens=.5)
    # Eleven pale pebbles, each another one.
    n = 11; w = [q.uniform(.85, 1.15) for _ in range(n)]; at_ = np.cumsum([0] + w)[:-1] / sum(w) * 360
    for i in range(n):
        size = np.array([.30, .24 + .03 * ((i * 5) % 3), .25]) * w[i]; g = lambda d: (lambda b: push(b, noise(b.v * 1.1, 1, 60 + i) * .10 + (noise(b.v, 2.6, 80 + i) * .035 if d else 0)))(ball(1, HI(d, 50, 7), HI(d, 32, 4))).scale(*size).rot("x", 14).rot("y", at_[i] + 16 * w[i]).move(*polar(at_[i] + 180 / n * w[i], HOLE_R + .14, .50 + .03 * ((i * 7) % 3 - 1)))
        f = g(True); st.hi(f, "palestone", 60); st.lo(g(False), "palestone", cage=.10, dens=.8, like=f)


def mole(st):
    """1.5 m with its helmet. Front +z. Its feet are at the origin, so sink it to hide it in the hole. Bones: head, armL, armR, lamp."""
    st.bone("head", (0, .80, .02)); st.bone("armL", (.36, .74, .10), parent=None); st.bone("armR", (-.36, .74, .10), parent=None); st.bone("lamp", (0, 1.36, .30), parent="head")
    fur = lambda g, k=.012: push(g, k * noise(g.v * [1, .35, 1], 22, 3) + .006 * noise(g.v, 9, 8)); V = lambda t: tuple(t)
    body = [(.0, .0), (.36, .02), (.47, .22), (.47, .48), (.40, .72), (.30, .90), (.0, .98)]; bod = lambda d: lathe([(0, 0), *spline([(r, y, 0) for r, y in body[1:-1]], 90)[:, :2], (0, .96)] if d else body[1:-1] + [(0, .96)], HI(d, 200, 12)).scale(1, 1, .92); st.hi(fur(bod(True)), "fur"); st.lo(bod(False), "fur", cage=.05, dens=1.0, like=bod(True))
    bel = lambda d: ball(1, HI(d, 80, 9), HI(d, 50, 5)).scale(.35, .37, .20).move(0, .44, .28); st.hi(fur(bel(True), .008), "belly"); st.lo(Geo(bel(False).v, [q for q in bel(False).f if normals_of_face(bel(False), q)[2] > -.1], []), "belly", cage=.04, dens=.9, like=bel(True))
    for s in (-1, 1):
        ft = lambda d: ball(1, HI(d, 50, 8), HI(d, 30, 4)).scale(.17, .09, .25).rot("y", s * 16).move(s * .21, .06, .30); st.both(ft, "paw", cage=.03, dens=.8, smooth=True); st.hi(join(*[ball(1, 16, 10).scale(.045, .045, .07).rot("y", s * 16).move(s * .21 + s * .07 * math.cos(0) + (k - 1) * .095, .06, .52 - .02 * abs(k - 1)) for k in range(3)]), "claw")
    # Neckerchief.
    st.both(lambda d: lathe([(.30, .80), (.40, .76), (.42, .82), (.33, .90)] if not d else fillet([(.28, .80), (.40, .75), (.43, .82), (.33, .91)], .03, 5), HI(d, 120, 10)).scale(1, 1, .95), "scarf", cage=.04, dens=.9, smooth=True); st.both(lambda d: (soft_box(.24, .24, .06, .02, True, 3, .04, .02, 1) if d else box(.24, .24, .05)).rot("z", 45).move(.0, .70, .43), "scarf", cage=.03, dens=.8)
    # Head: a long soft snout, a big pink nose, thick round glasses.
    B = "head"; head_f = lambda d: melt([ball(.36, 40, 24).scale(1.04, .92, .95).move(0, 1.06, .03), ball(.25, 40, 24).scale(1, .84, 1.0).move(0, .99, .30), ball(.16, 30, 20).move(0, .99, .48)], .022, 8); hd = head_f(True); st.hi(fur(hd, .009), "fur"); st.lo(reduce(hd, 170), "fur", bone=B, cage=.05, dens=1.05, like=hd)
    nose = lambda d: ball(.125, HI(d, 48, 8), HI(d, 30, 5)).scale(1.08, .88, .92).move(0, 1.02, .665); st.both(nose, "nosepink", bone=B, cage=.03, dens=1.2, smooth=True); st.hi(join(*[ball(.028, 14, 10).scale(1, .8, 1).move(s * .045, .965, .765) for s in (-1, 1)]), "nostril")
    st.both(lambda d: (soft_box(.15, .11, .04, .015, True, 3, .03, .004) if d else box(.15, .11, .04)).move(0, .855, .60), "tooth", bone=B, cage=.02, dens=1.0); st.hi(box(.008, .11, .02).move(0, .855, .622), "nostril")
    mouth = lambda d: ball(1, HI(d, 40, 8), HI(d, 24, 4)).scale(.15, .075, .12).move(0, .86, .48); st.both(mouth, "mouthdark", bone=B, cage=.03, dens=.7)
    for s in (-1, 1):
        R, p = frame((s * .165, 1.16, .335), unit([s * .20, .10, 1])); rim = lambda d: moved(lathe([(.115, -.03), (.165, -.02), (.170, .035), (.118, .045)] if not d else fillet([(.115, -.03), (.165, -.02), (.170, .035), (.118, .045)], .012, 4), HI(d, 60, 9)).rot("x", 90), (R, p)); st.both(rim, "gogglerim", bone=B, cage=.03, dens=1.0, hard=50)
        glass_ = lambda d: moved(ball(1, HI(d, 60, 9), HI(d, 40, 4)).scale(.128, .128, .062), (R, p)); ge = glass_(False); st.hi(glass_(True), "moleeye"); st.lo(Geo(ge.v, [q for q in ge.f if ((ge.v[list(q)].mean(0) - p) @ R)[2] > -.005], []), "moleeye", bone=B, cage=.02, dens=2.0, like=glass_(True))
        ear = lambda d: ball(1, HI(d, 30, 6), HI(d, 20, 4)).scale(.075, .08, .05).move(s * .365, 1.10, -.02); st.both(ear, "paw", bone=B, cage=.03, dens=.8)
    st.both(lambda d: sweep([(-.05, 1.17, .40), (0, 1.185, .41), (.05, 1.17, .40)], .018, HI(d, 10, 4)), "gogglerim", bone=B, cage=.02, dens=.7)
    # Helmet with a rim, a ridge and the lamp.
    hl = lambda d: lathe([(.355, 1.27), (.47, 1.25), (.475, 1.275), (.375, 1.30), (.35, 1.42), (.25, 1.53), (0, 1.58)] if not d else [*fillet([(.34, 1.27), (.47, 1.245), (.48, 1.27), (.385, 1.30), (.36, 1.42), (.26, 1.53), (.10, 1.575)], .025, 6), (0, 1.582)], HI(d, 140, 14)).scale(1, 1, 1.02).move(0, .025, -.03).warp(lambda p: p + np.stack([p[:, 0] * 0, -.10 * p[:, 2] * -1 * 1.0 * (p[:, 1] > 0) * .9, p[:, 0] * 0], 1)); st.both(hl, "helmet", bone=B, cage=.03, dens=1.1, hard=60); st.both(lambda d: sweep([(0, 1.41 + .0, -.36), (0, 1.55, -.20), (0, 1.60, 0), (0, 1.565, .20), (0, 1.46, .34)] if not d else spline([(0, 1.36, -.36), (0, 1.53, -.20), (0, 1.60, 0), (0, 1.57, .20), (0, 1.44, .36)], 30), .035, HI(d, 14, 4)), "helmet", bone=B, cage=.03, dens=.8)
    lt = frame((0, 1.44, .37), unit([0, .02, 1])); cup = lambda d: moved(lathe([(.05, -.10), (.11, -.04), (.135, .07), (.125, .09), (.105, .06)] if not d else fillet([(.05, -.10), (.11, -.04), (.14, .07), (.125, .095), (.105, .06)], .01, 4), HI(d, 60, 10)).rot("x", 90), lt); st.both(cup, "gold", bone="lamp", cage=.03, dens=1.0, hard=50); lens_ = lambda d: moved(ball(1, HI(d, 40, 10), HI(d, 24, 4)).scale(.115, .115, .05), after(lt, T(0, (0, 0, .055)))); le = lens_(False); st.hi(lens_(True), "lampglass"); st.lo(Geo(le.v, [q for q in le.f if normals_of_face(le, q)[2] > -.2], []), "lampglass", bone="lamp", cage=.02, dens=1.3)
    # Arms hang down from their bones. The right one ends in a pointing hand.
    for s in (-1, 1):
        A = np.array([s * .36, .74, .10]); E, W_ = A + [s * .17, -.20, .06], A + [s * .20, -.36, .20]; bn = "armL" if s > 0 else "armR"; arm = lambda d: sweep(spline([A + [-s * .05, .04, 0], E, W_], HI(d, 30, 4)), np.interp(np.linspace(0, 1, HI(d, 30, 4)), [0, .4, 1], [.115, .115, .09]), HI(d, 40, 7)); st.hi(fur(arm(True), .008), "fur"); st.lo(arm(False), "fur", bone=bn, cage=.04, dens=.9)
        hand(st, W_, s, bn, pointing=s < 0)


def hand(st, w, s, bone, pointing):
    """A digging hand as large as the face. Fingers forward and a little down."""
    R, p = frame(w + np.array([0, -.03, .06]), unit([s * .10, -.35, 1]), (0, 1, 0)); put = lambda g: moved(g, (R, p)); parts_, claws = [ball(1, 36, 22).scale(.15, .075, .15).move(0, 0, .05)], []
    fing = [(x, .20 - .28 * abs(x) ** 1.2, x * 62) for x in (-.115, -.04, .04, .115)] if not pointing else [(-s * .045, .36, 0)]
    for x, L, a in fing: d = np.array([math.sin(RAD(a)), 0, math.cos(RAD(a))]); o = np.array([x, 0, .12]); parts_.append(sweep([o - d * .05, o + d * L * .6, o + d * L], [.050, .046, .036], 16)); parts_.append(ball(.036, 14, 10).move(*(o + d * L))); claws.append(lathe([(0, -.02), (.034, 0), (.026, .04), (0, .085)], 14).rot("x", 90).rot("y", a).move(*(o + d * L)))
    if pointing:
        for k, x in enumerate((s * .03, s * .09, s * .135)): parts_.append(ball(1, 20, 14).scale(.046, .055, .06).move(x, -.035, .17 - .02 * k))
    parts_.append(sweep([(-s * .10, .0, .02), (-s * .19, .02, .10), (-s * .21, .03, .15)], [.05, .045, .034], 14)); claws.append(lathe([(0, -.02), (.030, 0), (.022, .03), (0, .07)], 14).rot("x", 90).rot("y", -s * 14).move(-s * .212, .03, .15))
    g = melt(parts_, .012, 5); st.hi(put(g), "paw"); st.lo(put(reduce(g, 104)), "paw", bone=bone, cage=.03, dens=1.1, like=put(g))
    for c in claws: st.hi(put(c), "claw"); st.lo(put(reduce(c, 6)), "claw", bone=bone, cage=.02, dens=.8)


# ------------------------------------------------------------------ carrot

def carrot(st):
    """The cork of a hole, and the sign of this planet. It wiggles and then it flies, so it is whole: 1.6 m stand out of the earth, 2.4 m are in it. Same origin as `hole`."""
    prof = [(.0, -2.42), (.07, -2.22), (.17, -1.75), (.33, -1.15), (.51, -.55), (.69, .05), (.84, .62), (.93, 1.08), (.90, 1.38), (.70, 1.56), (.42, 1.60), (.20, 1.50), (0, 1.46)]
    def root(d):
        if not d: return lathe([prof[0], *prof[2:-2], (0, 1.48)], 14, 180)
        p = spline([(r, y, 0) for r, y in prof], 330)[:, :2]; g = lathe([(0, prof[0][1]), *p[2:-2], (0, 1.46)], 300); y, a = g.v[:, 1], np.arctan2(g.v[:, 0], g.v[:, 2]); wob = .05 * np.sin(a * 2 + 1) + .02 * np.sin(a * 5); rings = sum(np.exp(-((y - h - wob * .8 - .03 * np.sin(a * k + h * 9)) / .020) ** 2) * smoothstep(-.35, .25, np.sin(a * m + h * 23)) for h, k, m in ((-2.0, 1, 1), (-1.7, 2, 2), (-1.42, 1, 1), (-1.1, 2, 2), (-.85, 3, 1), (-.55, 2, 3), (-.3, 2, 1), (0, 2, 1), (.22, 3, 2), (.42, 2, 1), (.60, 3, 2), (.78, 2, 3), (.95, 3, 1), (1.12, 2, 2), (1.30, 4, 1))); thin = np.clip(np.hypot(g.v[:, 0], g.v[:, 2]) / .5, 0, 1); return push(g, (fbm(g.v, 1.2, 2, 5) * .05 - .035 * rings + .008 * noise(g.v * [1, 5, 1], 3, 2)) * thin)
    st.both(root, "carrot", cage=.08, dens=.85, smooth=True); h0 = np.array([0, .44, 0]); q = np.random.RandomState(3)
    st.hi(join(*[sweep(spline([(o := np.array([math.sin(a) * r, y, math.cos(a) * r])), o + unit([math.sin(a), -.3, math.cos(a)]) * .10, o + unit([math.sin(a), -.9, math.cos(a)]) * .20], 8), np.linspace(.012, .003, 8), 6) for y in q.uniform(-2.0, -.2, 26) for a in [q.uniform(0, TAU)] for r in [float(np.interp(y, [p[1] for p in prof[:-3]], [p[0] for p in prof[:-3]])) * .97]]), "carrot")
    # Stems, and two kinds of feathery leaves cut from sheets.
    q = np.random.RandomState(9); stems = []
    for i in range(9): a = i * 40 + q.uniform(-10, 10); r = .10 + .12 * (i % 2); L = q.uniform(1.0, 1.35); tip = polar(a, .30 + .55 * (i % 3) / 2 + .12, 1.05 + L); stems.append((polar(a, r, 1.02) + h0, polar(a, r + .08, 1.45) + h0, tip + h0, a))
    st.both(lambda d: join(*[sweep(spline([p0, p1, p2], HI(d, 24, 3)), np.interp(np.linspace(0, 1, HI(d, 24, 3)), [0, .1, 1], [.085, .060, .026]), HI(d, 14, 3), caps=False) for p0, p1, p2, _ in stems]), "stem", cage=.03, dens=.6)
    def frond(k):
        def build():
            n = 7; mid = spline([(0, 0, 0), (.02, .5, .03), (0, 1.0, 0)], 40); st.hi(sweep(mid, np.linspace(.020, .006, 40), 8), "stemcut")
            for i in range(n):
                y = .12 + .84 * i / (n - 1); L = .50 * math.sin(math.pi * (.20 + .74 * (1 - y))) ** .8 * (.9 + .15 * k)
                for s in (-1, 1):
                    w = unit([s, .62, 0]); o = mid[int(y * 39)]; st.hi(sweep([o, o + w * L], [.012, .006], 6), "stemcut")
                    for j in range(4):
                        m = o + w * L * (.22 + .21 * j); l2 = L * (.30 - .035 * j)
                        for s2 in (-1, 1): d_ = unit(w + s2 * np.array([-w[1], w[0], 0]) * 1.1 + [0, 0, .2 * s2]); lay(st, "frond", [m], [d_], [[0, 0, 1]], l2, "tiny", i + j)
                    lay(st, "frond", [o + w * L * .92], [w], [[0, 0, 1]], L * .22, "tiny", i)
        return build
    pl = [[], []]
    for i, (p0, p1, p2, a) in enumerate(stems):
        way = unit(p2 - p1); out = polar(a, 1); R, _ = frame((0, 0, 0), unit(np.cross(np.cross(way, out), way)), way)
        for j, (tw, s, back_) in enumerate(((0, 1.25, .55), (75, 1.0, .85))): x = R @ rot("y", tw + q.uniform(-20, 20)); pl[(i + j) % 2].append((x * s, p1 + (p2 - p1) * back_))
    for k in range(2): cut_sheet(st, "frond", frond(k), .92, 1.05, pl[k], dens=.75, bend_=.22, rows=2)


# ------------------------------------------------------------------ surfaces

def leafy(name, a, b, dark, rib, cut=False, sway=1, rough=.42, vein=None, gloss=.10, scale=1.0, foot=None, net_=.34):
    """A leaf: soft patches, a fine net of veins, darker toward the stem and in folds. Every leaf has its own tone."""
    s = mats.Surface(name, glass=1 if cut else 0, sway=sway); s.cut = cut; s.soft = .15; i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; n = s.noise(2.2 / scale, 5, warp=.4); f = s.noise(13 / scale, 4); net = s.cells(9 / scale, "DISTANCE_TO_EDGE", random=.95)
    c = s.mix(s.ramp(n, .30, .70), a, b); c = s.mix(s.mul(i, .30), c, dark); c = s.mix(s.mul(s.ramp(net, .10, .02), net_), c, vein or rib); c = s.mix(s.mul(s.ramp(f, .55, .75), .16), c, "#f4f8b0")
    if foot: c = s.mix(s.mul(s.ramp(s.axis(1), foot[1], foot[0]), .8), c, foot[2])
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.16 * scale)), .80), c, s.mix(.7, dark, "#06180e")); s.finish(c, s.add(rough, s.mul(f, gloss)), s.add(s.mul(s.ramp(net, 0, .16), min(.6, net_ * 2)), n), .45, .012 * scale)
    r = mats.Surface(name + "rib", glass=1 if cut else 0, sway=sway); r.cut = cut; r.soft = .15; r.finish(r.mix(r.mul(r.sub(1.0, r.cavity(.08)), .5), rib, dark), .5)
def straight(name, a, b, along, rough=.8, dark="#1c1410", glow=0.0): timber(name, a, b, along, rough)


def surfaces_farm():
    # Glass: what is behind it is painted. The flag .3 tells the game to put the sky on it.
    def behind(name, col, col2, dark=.75, soft=.92, rough=.05, tint_=.55):
        s = mats.Surface(name, glass=.3); s.soft = soft; n = s.noise(3, 4); y = s.axis(1); c = s.mix(s.ramp(n, .3, .7), col, col2); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(s.mul(i, .35), c, "#0c3a34"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), dark), c, "#04201f"); s.finish(c, rough); return s
    s = mats.Surface("indark", glass=.3); s.soft = .95; y = s.axis(1); n = s.noise(1.6, 5); c = s.mix(s.ramp(s.add(y, s.mul(s.sub(n, .5), 1.4)), .8, 5.2), "#0a2c26", "#6fb4b8"); s.finish(c, .05); s = mats.Surface("glass", glass=.3); s.soft = .95; s.finish("#6fb4b8", .05)
    behind("inleaf0", "#2f7a34", "#5fae3c"); behind("inleaf1", "#1f6638", "#3f9448"); behind("inleaf2", "#7ab83c", "#a8d454"); behind("inrib", "#a4cc6c", "#c8e08c", .5); behind("infruit", "#e0402a", "#f47a2c", .4); behind("inflower", "#f4d86a", "#fff4c0", .4)
    s = mats.Surface("paneclear", glass=.3); s.soft = .9; s.finish(s.mix(s.noise(2, 3), "#7cc0cc", "#a8dcdc"), .05); s = mats.Surface("lampin", glass=.3); s.soft = .9; s.finish(s.mix(s.noise(5, 3), "#7cc0cc", "#c8ecdc"), .05)
    s = mats.Surface("doorway"); y = s.axis(1); r = s.noise(3, 4); s.finish(s.mix(s.ramp(s.add(y, s.mul(s.sub(r, .5), .5)), .1, 1.5), "#d8c878", "#1f4a34"), .9)
    s = mats.Surface("whiteiron"); n = s.noise(9, 6, rough=.66); y = s.axis(1); e = s.edge(.02); c = s.mix(s.ramp(s.noise(1.6, 4), .3, .7), "#e6eee2", "#fffdf2"); run = s.ramp(s.noise(4.5, 5, s.stretch(3, .35, 3)), .54, .72); c = s.mix(s.mul(run, .38), c, "#7fb8a4"); chip = s.ramp(s.add(s.mul(e, .35), s.sub(n, .5)), .24, .27); c = s.mix(chip, c, "#8a5a40"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .7), c, "#4c6e66"); s.finish(c, .45, s.sub(s.mul(n, .3), chip), .25, .006)
    s = mats.Surface("copper"); n = s.noise(5, 6, rough=.6); y = s.axis(1); c = s.mix(s.ramp(n, .32, .68), "#2f9a86", "#7cd4b8"); c = s.mix(s.ramp(s.noise(3.2, 5, s.stretch(3, .5, 3)), .60, .74), c, "#b4683c"); c = s.mix(s.mul(s.edge(.03), .7), c, "#d4f4e0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#0e4640"); s.finish(c, .5, n, .3, .008)
    mats.steel("gold", "#f0b83c", .26, (8, 8, 8), "#8a5a20", .75); s = mats.Surface("carrotgold", metal=.35); n = s.noise(6, 4); s.finish(s.mix(s.ramp(n, .3, .7), "#f07820", "#ffa63c"), .3, n, .2, .004)
    s = mats.Surface("brick"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; n = s.noise(8, 6); e = s.edge(.02); c = s.mix(i, "#a8543c", "#d88a64"); c = s.mix(s.ramp(i, .80, .84), c, "#7c4a48"); c = s.mix(s.mul(s.ramp(n, .5, .7), .4), c, "#e8b48c"); c = s.mix(s.mul(e, .5), c, "#f4c8a4"); m = s.mul(s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(2.6, 5), .5), .9)), .22, -.20), .7); c = s.mix(m, c, s.mix(s.ramp(s.noise(12, 4), .35, .65), "#3c6a2c", "#7fa040")); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#3a2228"); s.finish(c, .85, n, .5, .010)
    s = mats.Surface("mortar"); s.finish(s.mix(s.noise(9, 4), "#8a7c70", "#b0a290"), .95); mats.stone("sillstone", "#cfc4ae", "#9a9088", "#f6eeda", .8, .5)
    for nm, a, b in (("greenpaint", "#2f9468", "#1c6048"), ("tealwood", "#2f9aa0", "#1a5c68")): s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(7, 6, s.stretch(8, 1, 8)); e = s.edge(.02); c = s.mix(s.mul(i, .45), a, b); c = s.mix(s.mul(s.ramp(g, .52, .68), .6), c, b); c = s.mix(s.mul(s.ramp(s.add(s.mul(e, .6), s.sub(s.noise(22, 5), .5)), .34, .42), .85), c, "#e8d8a8"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.04)), .8), c, "#0a2a28"); s.finish(c, .5, g, .4, .006)
    s = mats.Surface("terracotta"); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#c06a40", "#e09a68"); c = s.mix(s.mul(s.ramp(s.noise(6, 5), .52, .72), .5), c, "#f0d8bc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .8), c, "#4a2418"); s.finish(c, .85, n, .3, .006)
    # Leaves.
    leafy("vineleaf", "#3f9a34", "#7cc63e", "#1c6430", "#cfe88c", cut=True); leafy("bigleaf", "#3a9434", "#74c03c", "#1a5c2c", "#d4ec94", scale=.8); mats.Surface.all["bigleafrib"]; s = mats.Surface("leafback", sway=1); s.finish(s.mix(s.noise(3, 4), "#5a9a4c", "#94c46c"), .7)
    leafy("frond", "#3fa038", "#86d044", "#1a6a30", "#a8dc60", cut=True, scale=.5)
    leafy("cabbage", "#b0d668", "#e2f2a8", "#6aa83c", "#f8fce0", scale=1.3, rough=.52, vein="#eef8c4", net_=.12); leafy("cabbagemid", "#4e9436", "#7cba4c", "#235c2a", "#d8ecac", scale=1.3, rough=.52, vein="#def0ac", net_=.13); leafy("cabbageout", "#1c5c38", "#3f863e", "#0c3626", "#bcdc94", scale=1.3, rough=.52, vein="#9ccc7c", net_=.16)
    for nm, a, b in (("cabbageback", "#c4e08c", "#e4f4b8"), ("cabbagemidback", "#a4d468", "#ccec94"), ("cabbageoutback", "#5ea458", "#94c878"), ("cabbageedge", "#d4ec98", "#f0f8c8"), ("cabbagemidedge", "#8cc452", "#b8e07c"), ("cabbageoutedge", "#4c9048", "#8cc068")): s = mats.Surface(nm, sway=1); c = s.mix(s.noise(2, 4), a, b); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.2)), .6), c, "#3a7a40"), .5)
    s = mats.Surface("cabvein", sway=1); y = s.axis(1); c = s.mix(s.noise(3, 3), "#dcedb0", "#f4fbd8"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .55), c, "#7cb054"), .35, s.noise(6, 3), .15, .006); s = mats.Surface("cabbagein"); s.finish(s.mix(s.noise(2, 3), "#4c8c34", "#7cb04c"), .6)
    s = mats.Surface("dew", sway=1); s.soft = 0; c = s.mix(s.ramp(s.normal(1), -.2, .9), "#7cc8a8", "#ffffff"); s.finish(c, .04)
    for nm, cu in (("stem", False), ("stemcut", True)): s = mats.Surface(nm, glass=1 if cu else 0, sway=1 if cu else 0); s.cut = cu; n = s.noise(7, 4); c = s.mix(s.ramp(n, .3, .7), "#5a9a3c", "#a4cc5c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .6), c, "#1f4a24"), .6, n, .3, .005)
    # Pumpkins and other fruit.
    s = mats.Surface("rind"); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); gr = s.math("ABSOLUTE", s.math("COSINE", s.mul(a, 6.0))); y = s.axis(1); n = s.noise(1.6, 5, warp=.5); st_ = s.noise(6, 5, s.round_y(4.5, .30, .3), rough=.62); c = s.mix(s.ramp(n, .3, .7), "#ee6c14", "#ff9a2c"); c = s.mix(s.mul(s.ramp(gr, .55, .08), .60), c, "#a83c10"); c = s.mix(s.mul(s.ramp(st_, .55, .74), .32), c, "#ffcc6a"); c = s.mix(s.mul(s.ramp(s.noise(16, 4), .64, .72), .35), c, "#fff0b8"); c = s.mix(s.mul(s.ramp(s.add(y, s.mul(s.sub(s.noise(3, 5), .5), .5)), .30, -.15), .75), c, "#6a3a1c"); c = s.mix(s.mul(s.ramp(s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))), .62, .25), .55), c, "#8a9a34"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#5a1c10"); s.finish(c, s.add(.34, s.mul(n, .12)), s.add(n, s.mul(st_, .6)), .25, .010)
    for nm, gl in (("flesh", 0.0), ("fleshlit", .35)): s = mats.Surface(nm, glow=gl); n = s.noise(12, 5, s.stretch(1, 1, 1), rough=.7); c = s.mix(s.ramp(n, .3, .7), "#ffc45c", "#ffe8a0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .6), c, "#e07a20"); s.finish(c, .6, n, .5, .010)
    s = mats.Surface("stalk"); g = s.noise(6, 6, s.stretch(3, .35, 3), rough=.62); c = s.mix(s.ramp(g, .30, .68), "#4a7430", "#a4b45c"); c = s.mix(s.mul(s.edge(.05), .6), c, "#dcdc94"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.09)), .8), c, "#22341a"); s.finish(c, .75, g, .5, .012); mats.plain("soot", "#1c1614", .95); mats.plain("seed", "#fbeec8", .5)
    s = mats.Surface("tomatoskin"); up = s.normal(1); s.finish(s.mix(s.noise(3, 3), "#e0321e", "#ff5a30"), .16); s = mats.Surface("bloom", glass=1, sway=1); s.cut = True; s.finish(s.mix(s.noise(8, 3), "#ffb01c", "#ffe05a"), .6)
    s = mats.Surface("carrot"); y = s.axis(1); n = s.noise(1.8, 5, warp=.5); l = s.noise(5, 5, s.stretch(1, 6, 1), rough=.6); c = s.mix(s.ramp(n, .3, .7), "#f06a14", "#ff9630"); c = s.mix(s.mul(s.ramp(l, .55, .72), .35), c, "#c84c10"); top = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); c = s.mix(s.mul(s.ramp(s.add(top, s.mul(s.sub(n, .5), .3)), .62, .30), s.mul(.85, s.ramp(y, 1.2, 1.4))), c, "#6c8c34"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .85), c, "#7a2c0c"); c = s.mix(s.mul(s.ramp(s.add(y, s.mul(s.sub(s.noise(4, 5), .5), .5)), .35, -.25), .55), c, "#5a3420"); s.finish(c, .42, s.add(n, l), .3, .010)
    s = mats.Surface("earth"); s.soft = .5; n = s.noise(2.4, 6, rough=.6); f = s.noise(16, 4); c = s.mix(s.ramp(n, .32, .68), "#3c2312", "#65412a"); c = s.mix(s.mul(s.ramp(f, .50, .75), .28), c, "#7a5236"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .7), c, "#1c0f0a"); s.finish(c, .97, n, .30, .015); s = mats.Surface("throat"); y = s.axis(1); s.finish(s.mix(s.ramp(y, .10, .55), "#020101", "#1c100c"), .95)
    mats.stone("palestone", "#dcc49a", "#a88c68", "#f8ead0", .78, .5)
    s = mats.Surface("stumptop"); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.math("POWER", s.sub(s.axis(2), 1.92), 2.0), 2.16))); k = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.add(r, s.mul(s.noise(3, 4), .05)), 14.0)), .5)); c = s.mix(s.ramp(k, .28, .46), "#e8c088", "#a87444"); c = s.mix(s.ramp(r, .54, .58), c, "#5a3a26"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#2a1a14"); s.finish(c, .8, k, .3, .006)
    # The mole.
    s = mats.Surface("fur"); n = s.noise(26, 4, s.stretch(1, .4, 1), rough=.6); b = s.noise(2.4, 4); c = s.mix(s.ramp(b, .3, .7), "#54406c", "#7a6090"); c = s.mix(s.mul(s.ramp(n, .45, .75), .5), c, "#b094c0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .8), c, "#24142e"); s.finish(c, .85, n, .5, .010); s = mats.Surface("belly"); n = s.noise(26, 4, s.stretch(1, .4, 1)); c = s.mix(s.ramp(n, .3, .7), "#c8b8d8", "#efe4f0"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .6), c, "#5a4c78"), .85, n, .4, .008)
    s = mats.Surface("paw"); n = s.noise(5, 4); c = s.mix(s.ramp(n, .3, .7), "#f08a80", "#ffb4a0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .75), c, "#a83c50"); s.finish(c, .5, n, .15, .004); s = mats.Surface("nosepink"); up = s.normal(1); s.finish(s.mix(s.ramp(up, -.4, .8), "#f0486a", "#ff8a94"), .18); mats.plain("nostril", "#5a1830", .6); mats.plain("gogglerim", "#3a2438", .35); mats.plain("tooth", "#fffdf0", .25); mats.plain("mouthdark", "#4a1428", .6); mats.plain("claw", "#fff0d8", .35)
    s = mats.Surface("scarf"); n = s.noise(4, 4); k = s.cells(9.0, random=.25); c = s.mix(s.ramp(n, .3, .7), "#d8342c", "#f05c40"); c = s.mix(s.ramp(k, .26, .22), c, "#fff4dc"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .7), c, "#5a1018"), .8, s.noise(40, 2), .2, .003)
    mats.enamel("helmet", "#ffc42c", "#a87830", .24, .7, "#7a4418", .7, "#f0a01c")
    s = mats.Surface("moleeye"); s.soft = .9; c = "#f4fbff"
    for sd in (-1, 1):
        R, p = frame((sd * .165, 1.16, .335), unit([sd * .20, .10, 1])); q = [s.sub(s.axis(i), float(p[i])) for i in range(3)]; dot = lambda v: s.add(s.add(s.mul(q[0], float(v[0])), s.mul(q[1], float(v[1]))), s.mul(q[2], float(v[2]))); x, y = dot(R[:, 0]), dot(R[:, 1]); x = s.add(x, sd * .018); d = s.math("SQRT", s.add(s.mul(x, x), s.mul(y, y))); on = s.ramp(s.mul(s.axis(0), sd), 0, .001); e = s.mix(s.ramp(d, .078, .072), "#f4fbff", "#5a3420"); e = s.mix(s.ramp(d, .064, .058), e, "#140c14")
        for dx, dy, r in ((-.024, .028, .020), (.022, -.022, .009)): e = s.mix(s.ramp(s.math("SQRT", s.add(s.math("POWER", s.sub(x, dx), 2.0), s.math("POWER", s.sub(y, dy), 2.0))), r, r * .75), e, "#ffffff")
        c = s.mix(on, c, e)
    s.finish(c, .08)


ALL = {"greenhouse": greenhouse, "pumpkin0": pumpkin0, "cabbage0": cabbage, "hole": hole, "mole": mole, "carrot": carrot}
VIEW = {"greenhouse": (3.9, 11.0), "pumpkin": (1.45, 5.4), "cabbage0": (.9, 7.4), "hole": (.1, 5.0), "mole": (.8, 1.9), "carrot": (.6, 7.2)}

if __name__ == "__main__":
    import farmyard as yard
    ALL.update(yard.ALL); VIEW.update(yard.VIEW); only = [n for n in ONLY if n in ALL]; names = [n for n in ALL if not only or n in only]; st = Studio("farm", 1536, ao=.12, margin=.0022); city.st = st
    for i, n in enumerate(names):
        place = ((i % 5) * 18.0, 0, (i // 5) * -28.0); st.model(n, place); ALL[n](st)
        if n in yard.FAR:
            near_ = [(*h[:3],) for h in st.his if h[3] == n] + KEPT.get(n, []); st.model(n + "far", (place[0], -60.0, place[2])); yard.far(st, n)
            if BAKE and n != "beans": [st.hi(*h) for h in near_]     # the far beans have a picture of their own
    surfaces(); surfaces_farm(); yard.surfaces_yard(); say(st.triangles())
    if "count" in DO: st.heavy(40); "holes" in sys.argv and st.holes(lowest=5); sys.exit()
    V = []
    for n in names: h, w = VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 10, c, w), (205, 22, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/farm-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=700, light=1.6, sky="#4c86d8")
    if BAKE and not MESH: st.bake(tint=(.26, .22, .30), far=.3, ao_strength=.66)
    if BAKE: st.write((60, 52), low=(30, 20))
