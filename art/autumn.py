"""The autumn planet: a crooked windmill on a hill, houses in mushrooms, tall thin trees and round piles of leaves.
    python art/autumn.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. A golden evening from an old picture book. Plaster falls off and shows stone, wood is worn where hands touch it, cloth is patched, and nothing is straight.
 2. The mill is where somebody works: sacks, a bench, a hoist, an old millstone at the wall, flowers in the window, a vine that has turned red.
 3. A leaf is a real leaf: ribs, a fold, a pointed tip. Crowns and piles are sheets with such leaves cut out (`cut`), so the sky shows between them for few triangles.
 4. The light gold of the piles belongs to the piles. Trees are amber, copper and wine.
 5. Every mushroom is another kind of mushroom, not another paint.
 6. The sun is low and behind things, so outlines carry the picture.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sea
from sea import *
from village import _fine, _flat, _beam, stamp, grow

CAP_Y, GAL, GAL_R, AXLE, FRONT = 5.9, 4.42, 2.55, .72, 1.62           # the numbers of src/scene/globe/autumn-sizes.ts
SAIL, SAIL_W, TREE = 3.4, 1.25, 5.6
RAD = math.radians
polar = lambda deg, r, y=0.0: np.array([math.sin(RAD(deg)) * r, y, math.cos(RAD(deg)) * r])


# ------------------------------------------------------------------ leaves

def leaf_form(kind="beech", fine=True):
    """One leaf, 1 m long, foot at the origin, tip along +y, face to +z. A fold along the middle, a tip that bends."""
    if kind == "beech":
        t = np.linspace(0, 1, 12 if fine else 6); w = .33 * np.sin(math.pi * t ** .82) ** .75 * (1 + .10 * np.abs(np.sin(t * 21))) + .008; w[-1] = .004; a = np.linspace(-1, 1, 7)
        p = np.array([(u * w[i], t[i], .30 * abs(u) * w[i] - .16 * t[i] ** 2) for i in range(len(t)) for u in a]); return Geo(p, grid(len(a) - 1, len(t) - 1))
    if kind == "oak":
        t = np.linspace(0, 1, 34); w = .27 * np.sin(math.pi * t ** .80) ** .55 * (1 + .34 * np.sin(t * 25 - 1.2)) + .012; w[-1] = .01; a = np.linspace(-1, 1, 7)
        p = np.array([(u * w[i], t[i], .26 * abs(u) * w[i] + .05 * math.sin(t[i] * 7) - .10 * t[i] ** 2) for i in range(len(t)) for u in a]); return Geo(p, grid(len(a) - 1, len(t) - 1))
    half = [(0, 1.0), (.085, .83), (.185, .855), (.165, .62), (.36, .755), (.385, .655), (.545, .635), (.455, .49), (.52, .405), (.305, .245), (.335, .155), (.05, .125)]; o = np.array(half + [(0, .10)] + [(-x, y) for x, y in half[:0:-1]]); o = np.concatenate([np.stack([a * (1 - t) + b * t for t in (0, .5)]) for a, b in zip(o, np.roll(o, -1, 0))])[::-1]; n = len(o); m = np.array([0, .40])      # five pointed lobes
    v = [(0, .40, 0)] + [(*(m + (p - m) * k), .10 * k * abs(math.sin(math.atan2(p[0], p[1] - .4) * 2.5)) - .30 * (np.linalg.norm(p - m) * k) ** 2) for k in (.5, 1) for p in o]
    return Geo(v, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)])
def leaf_ribs(kind="beech"):
    """The ribs and the stem, a hair over the leaf."""
    def strip(a, b, w, z=.012): a, b = np.array(a, float), np.array(b, float); d = unit(b - a); s = np.array([-d[1], d[0]]) * w; L = lambda p: .30 * abs(p[0]) - .16 * p[1] ** 2 if kind == "beech" else .26 * abs(p[0]) + .05 * math.sin(max(p[1], 0) * 7) - .10 * p[1] ** 2 if kind == "oak" else -.30 * (p[0] ** 2 + (p[1] - .4) ** 2) + .02; m = (a + b) / 2; pts = [a - s, a + s, m + s * .8, b, m - s * .8]; return Geo([(x, y, L((x, y)) + z) for x, y in pts], [(0, 1, 2, 3, 4)][::1]).flip()
    if kind == "beech": out = [strip((0, -.18), (0, .55), .020), strip((0, .5), (0, .98), .014)] + [strip((0, y), (s * .24, y + .20), .010) for y in (.16, .34, .52) for s in (-1, 1)]
    elif kind == "oak": out = [strip((0, -.26), (0, .60), .024), strip((0, .55), (0, .97), .015)] + [strip((0, y), (s * .22, y + .15), .011) for y in (.14, .36, .58) for s in (-1, 1)]
    else: out = [strip((0, -.30), (0, .42), .024)] + [strip((0, .40), (math.sin(a) * r, .40 + math.cos(a) * r), .016) for a, r in ((0, .56), (.98, .52), (-.98, .52), (1.95, .30), (-1.95, .30))]
    g = join(*out); return Geo(g.v, [q if normals_of_face(g, q)[2] > 0 else q[::-1] for q in g.f], [])
LEAF = {k: (leaf_form(k), leaf_ribs(k)) for k in ("beech", "maple", "oak")}


def scatter(st, mat, P, Y, N, size, kind="beech", ribs=True, seed=0):
    """Real leaves at the places P. Y: where the tips point, N: outward."""
    q = np.random.RandomState(seed); N = N / np.linalg.norm(N, axis=1)[:, None]; Y = Y - N * (Y * N).sum(1)[:, None]; Y = Y / np.maximum(np.linalg.norm(Y, axis=1), 1e-6)[:, None]; X = np.cross(Y, N); s = np.asarray(size, float) * np.ones(len(P)); S = np.stack([s, s, s * q.uniform(.6, 1.5, len(P))], 1)
    kinds = [kind] if isinstance(kind, str) else kind; own = q.randint(0, len(kinds), len(P))
    for i, k in enumerate(kinds):
        o = own == i
        if not o.any(): continue
        f, r = LEAF[k]; st.hi(stamp(f, P[o], X[o], Y[o], N[o], S[o]), mat, hard=70)
        if ribs: st.hi(stamp(r, P[o], X[o], Y[o], N[o], S[o]), mat + "rib", hard=70)
def spread(q, n, R, gap):
    """n places in a disc, none too near to another."""
    out = []; tries = 0
    while len(out) < n and tries < 6000:
        tries += 1; a, r = q.uniform(0, TAU), R * math.sqrt(q.uniform(0, 1)); p = np.array([math.cos(a) * r, math.sin(a) * r])
        if all(np.linalg.norm(p - o) > gap for o in out): out.append(p)
    return np.array(out)
def six(R, b, mid=True):
    """The light form of a sheet: six sides, a little like an umbrella."""
    v = [(math.cos(a) * R, math.sin(a) * R, -b) for a in np.arange(6) / 6 * TAU]; return Geo([(0, 0, b)] + v, [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)], [(1, 2)]) if mid else Geo(v, [tuple(range(6))], [(0, 1)])
def sprig(st, mat, seed, n=34, size=.40, R=.76, b=.20, kind="beech", twig="twig", dens=.5, gap=.17, droop=.35, mid=True, cage=.42, loose=0.0):
    """A sheet with a sprig of leaves, 1 m in radius, face to +z, its middle at the origin. Copies of it make a crown."""
    q = np.random.RandomState(seed); p = spread(q, n, R, gap); a = np.arctan2(p[:, 1], p[:, 0]); p = p * (1 - loose * (.5 + .5 * np.sin(a * 3 + seed)) * np.linalg.norm(p, axis=1)[:, None].ravel())[:, None]; r = np.linalg.norm(p, axis=1); out = np.stack([p[:, 0], p[:, 1]], 1) / np.maximum(r, .05)[:, None]; k = len(p)
    P = np.stack([p[:, 0], p[:, 1], b * (1 - 1.6 * r ** 2) + q.uniform(-.06, .10, k)], 1); Y = np.stack([out[:, 0] + q.normal(size=k) * .45, out[:, 1] + q.normal(size=k) * .45 - droop, -.25 * r], 1); N = np.stack([p[:, 0] * .5 + q.normal(size=k) * .30, p[:, 1] * .5 + q.normal(size=k) * .30, np.ones(k)], 1)
    Y = Y / np.linalg.norm(Y, axis=1)[:, None]; s = size * q.uniform(.75, 1.2, k); over = np.linalg.norm(P[:, :2] + Y[:, :2] * s[:, None], axis=1); s *= np.minimum(1, .84 / over); P = P - Y * s[:, None] * .3
    scatter(st, mat, P, Y, N, s, kind, seed=seed + 1)
    if twig:
        for i in range(5): a = i * TAU / 5 + q.uniform(-.3, .3); e = q.uniform(.45, .62); st.hi(sweep(spline([(0, 0, b - .16), (math.cos(a + .2) * e * .5, math.sin(a + .2) * e * .5, b - .14), (math.cos(a) * e, math.sin(a) * e, b * .3 - .10)], 14), np.linspace(.022, .008, 14), 6), twig)
    st.lo(six(.90, b * .72, mid), mat, cage=cage, dens=dens, like=ball(1, 40, 20).move(0, 0, -.8))


# ------------------------------------------------------------------ trees

CROWNS = [  # x, y, z, radius of each cloud of leaves, for a tree of 6.4 m, as in autumn-props.ts
    [(.46, 3.15, .20, .40), (-.44, 3.72, -.16, .50), (.34, 4.45, -.20, .58), (-.30, 5.20, .16, .54), (.08, 5.95, 0, .46)],
    [(-.44, 3.10, .18, .42), (.44, 3.70, -.14, .54), (-.30, 4.45, -.20, .60), (.28, 5.20, .16, .54), (-.06, 5.92, 0, .44)],
    [(.42, 3.20, -.12, .46), (-.42, 3.95, .20, .58), (.30, 4.80, -.16, .60), (-.10, 5.72, .06, .52)]]
BENDS = [(.16, .06), (-.13, -.07), (.11, .10)]
def tall_at(k, y): b = BENDS[k]; return np.array([b[0] * math.sin(y / TREE * 2.6) + .03 * math.sin(y * 2.1 + k), y, b[1] * math.sin(y / TREE * 3.4)])
def tall(st, k, far_=False):
    """A tall thin tree: a bent stem with rough bark, and clouds of leaves with gaps, so that the sky shows between them."""
    q = np.random.RandomState(60 + k); mat, bark = ("leafamber", "leafcopper", "leafwine")[k], ("barkpale", "barkbrown", "barkdark")[k]; f = TREE / 6.4; top = TREE * .93
    def stem(d):
        n = HI(d, 200, 3 if far_ else 6); y = np.linspace(-.25, top, n); y = y if d else y[0] + (y - y[0]) ** 1.0; r = .035 + .105 * (1 - np.maximum(y, 0) / top) ** .9 + .10 * np.exp(-np.maximum(y + .1, 0) / .16); g = sweep(np.array([tall_at(k, v) for v in y]), r, HI(d, 40, 3 if far_ else 5), up=(1, 0, 0), caps=False)
        if d: a = (np.arange(len(g.v)) % 40) / 40 * TAU; c = np.stack([np.cos(a) * 1.3, g.v[:, 1] * (.9 if k else 2.6), np.sin(a) * 1.3], 1); g = push(g, noise(c, 2.4, k) * (.012 if k == 0 else .022) + noise(c, 6, k + 5) * .007)
        return g
    st.both(stem, bark, cage=.11 if far_ else .05, dens=.45 if far_ else .62)
    clouds = [(np.array([x * 1.0, y, z]) * f + tall_at(k, y * f) * [1, 0, 1], r * f * 1.10) for x, y, z, r in CROWNS[k]]
    for i, (c, r) in enumerate(clouds[:-1]):
        if far_: break
        y0 = c[1] - .55 * f - .1 * i * f; a = tall_at(k, y0); g = lambda d: sweep(spline([a, (a + c) / 2 + [0, -.05, 0], c + [0, .05, 0]], HI(d, 20, 2)), np.linspace(.045, .018, HI(d, 20, 2)), HI(d, 14, 3), caps=False); st.both(g, bark, cage=.03, dens=.5)
    first = count(st); places = []
    if far_:
        sprig(st, mat, 300 + k, 46, .60, gap=.155, b=.12, dens=.30, mid=False)
        for i, (c, r) in enumerate(clouds):
            for j in range(2): places.append((frame((0, 0, 0), polar(i * 70 + 90 * j + 20, 1, .15))[0] * r * 1.38, c))
    else:
        sprig(st, mat, 200 + k, 21, .50, gap=.24, b=.06, dens=.56, loose=.30)
        for i, (c, r) in enumerate(clouds):
            m = 4 if r > .42 else 3; t0 = q.uniform(0, 360)
            for j in range(m): d = polar(t0 + j * 360 / m, 1, 0); n = unit(d + q.normal(size=3) * [.30, .55, .30] + [0, .30, 0]); places.append((frame((0, 0, 0), n)[0] @ rot("z", q.uniform(-50, 50)) @ np.diag([1, q.uniform(.80, 1.0), 1]) * r * q.uniform(1.15, 1.45), c + d * r * q.uniform(.15, .75) + [0, q.uniform(-.42, .42) * r, 0]))
    repeat(st, first, places)


# ------------------------------------------------------------------ piles of leaves

def one_leaf(st, mat, kind, places, dens=.8, sizes=(1, 1)):
    """One lying leaf with its stalk, cut out of two triangles, at many places."""
    first = count(st); f, r = LEAF[kind]; st.hi(f, mat, 70); st.hi(r, mat + "rib", 70); w = {"beech": .40, "maple": .66, "oak": .40}[kind]; st.lo(Geo([(-w, -.32, -.02), (w, -.32, -.02), (w, 1.04, -.10), (-w, 1.04, -.10)], [(0, 1, 2, 3)], [(0, 1)]), mat, cage=.34, dens=dens); repeat(st, first, places)
def lie(p, n, turn, size, up=None):
    """A place for a leaf that lies on a slope. Its tip points to any side."""
    M = frame(p, n, (0, 1, 0) if abs(unit(n)[1]) < .95 else (0, 0, 1))[0] @ rot("z", turn); return M * size, np.array(p, float) - M @ np.array([0, .4 * size, 0])
def pile(st, k):
    """A heap that somebody raked together: soft, a little lopsided, all in one clear light gold. Single large leaves lie on it in every direction. It must read from 25 m."""
    q = np.random.RandomState(90 + k); R, H, w0 = 1.09, (1.47, 1.40, 1.52)[k], k * 2.1 + .7; top = np.array([math.sin(w0), 0, math.cos(w0)]) * (.17, .22, .13)[k]
    def at(a, t):
        a, t = np.asarray(a, float), np.asarray(t, float); lob = 1 + .055 * np.sin(a - w0 + 2.6) + .045 * np.sin(a * 2 + k * 2 + .5) + .025 * np.sin(a * 3 + k); r = R * lob * (np.maximum(0, np.cos(t * math.pi / 2)) ** 1.0 + .14 * np.exp(-np.abs(t) / .13) * (1 - np.clip(t, 0, 1)) - .035 * np.sin(np.clip(t, 0, 1) * 9 + a * 2 + k)  * np.sin(np.clip(t, 0, 1) * math.pi)); y = H * np.maximum(0, np.sin(t * math.pi / 2)) ** 1.12 * (1 + .045 * np.sin(a + w0 * 2) * np.sin(np.clip(t, 0, 1) * math.pi)); e = np.clip(t, 0, 1) ** 1.4; return np.stack([np.sin(a) * r + top[0] * e, y, np.cos(a) * r + top[2] * e], -1)
    def out(a, t): e = 1e-3; t = np.clip(t, .004, .985); n = np.cross(at(a + e, t) - at(a - e, t), at(a, t + e) - at(a, t - e)); return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    def body(n, ts, size=1.0): g = lathe([(1, -1)] + [(1, t) for t in ts[:-1]] + [(0, 1)], n); a, t = np.arctan2(g.v[:, 0], g.v[:, 2]), g.v[:, 1]; p = at(a, np.maximum(t, 0)) * size; under = t < -.5; p[under] = p[under] * [1.05, 0, 1.05] + [0, -.16, 0]; return Geo(p, g.f, g.seams)
    st.hi(body(80, np.linspace(0, 1, 30), .94), "pileleaf"); st.lo(body(14, (0, .19, .40, .62, .83, 1)), "pileleaf", cage=.36, dens=.78, like=body(80, np.linspace(0, 1, 30)))
    n = 330; t = np.arcsin(np.clip((np.arange(n) + .5) / n * 1.05 - .05, -.05, 1)) / (math.pi / 2); a = np.arange(n) * 2.39996 + q.uniform(-.3, .3, n); P, N = at(a, t), out(a, t); down = at(a, np.maximum(t - .02, 0)) - at(a, np.minimum(t + .02, 1)); down /= np.linalg.norm(down, axis=1)[:, None]
    side = np.cross(down, N); w = q.normal(size=n) * 1.5; Y = down * np.cos(w)[:, None] + side * np.sin(w)[:, None]; Nn = N + down * -.10 + q.normal(size=(n, 3)) * .06; s = q.uniform(.46, .66, n); scatter(st, "pileleaf", P + N * (q.permutation(n) / n * .16 - .06)[:, None] - Y * s[:, None] * .4, Y, Nn, s, ("beech", "maple", "oak"), seed=5 + k)
    # Loose ones break the outline, and some lie on the grass.
    for j, kind in enumerate(("maple", "oak", "beech")):
        pl = []
        for i in range(9): a_, t_ = (i * 3 + j) * 2.39996 + .4, (.08, .22, .38, .55, .72, .88, .30, .64, .95)[i]; o = out(a_, t_); pl.append(lie(at(a_, t_) + o * .05, unit(o + q.normal(size=3) * .34 + [0, .15, 0]), q.uniform(0, 360), q.uniform(.44, .62)))
        for i in range(5): a_ = (i * 3 + j) * 24 + q.uniform(-9, 9); r = q.uniform(1.30, 1.72); pl.append(lie(polar(a_, r, .05 - r * r / 34), unit([q.normal() * .16, 1, q.normal() * .16]), q.uniform(0, 360), q.uniform(.38, .54)))
        one_leaf(st, "looseleaf", kind, pl, .62)


# ------------------------------------------------------------------ the mill

def wide(y): y = np.asarray(y, float); return 1.75 - .60 * np.clip(y / CAP_Y, 0, 1.05) ** .80 + .03 * np.sin(y * 2.2 + 1)
def sway_(y): t = np.clip(np.asarray(y, float) / CAP_Y, 0, 1); return .24 * np.sin(math.pi * t) + .12 * np.sin(TAU * t), -.10 * np.sin(TAU * t)
def bent(p): x, z = sway_(p[:, 1]); p[:, 0] += x; p[:, 2] += z; return p
def on_mill(deg, y, off=0.0):
    x, z = sway_(y); d = polar(deg, 1); P = lambda h: d * float(wide(h)) + [sway_(h)[0], h, sway_(h)[1]]; up = unit(P(y + .1) - P(y - .1)); side = unit(np.cross(up, d)); n = np.cross(side, up); return np.stack([side, up, n], 1), P(y) + n * off


def mill_window(st, w=.44, h=.62, box_=False):
    """An arched window with bars, a thick frame and shutters that stand open."""
    st.hi(prism(arch(w, h, 24), .02).move(0, 0, .0), "pane"); st.lo(_flat(arch(w, h, 4), .015), "pane", cage=.05, dens=1.5); st.hi(join(bevel(box(.03, h, .04), .006, 2).move(0, h / 2, .015), *[bevel(box(w, .03, .04), .006, 2).move(0, y, .015) for y in (.20, .40)]), "beam")
    st.both(lambda d: frame_ring(arch(w, h, HI(d, 24, 4)), .085, .085, -.06, d, .014), "beam", cage=.04, dens=.9); st.both(lambda d: (soft_box(w + .30, .08, .18, .02, True, 3, .05, .010, 5) if d else no_under(box(w + .30, .08, .18))).move(0, -.05, .06), "beam", cage=.03, dens=.8)
    for s in (-1, 1): st.hi(join(*[bevel(box(.095, h * (.92 if i == 1 else 1.0) - .04 * i * 0, .035), .007, 2).move(s * (w / 2 + .11 + .10 * i), h * .47, .05 + .012 * i) for i in range(2)], *[bevel(box(.20, .05, .02), .005, 2).move(s * (w / 2 + .16), h * y, .085) for y in (.2, .72)]).move(s * .03, 0, 0), "tealwood"); st.lo(Geo([(s * (w / 2 + .08), 0, .10), (s * (w / 2 + .32), 0, .11), (s * (w / 2 + .32), h * .95, .11), (s * (w / 2 + .08), h * .95, .10)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], [(0, 1)]), "tealwood", cage=.08, dens=.9)


def mill(st):
    # Two skins: rough stone, and plaster that dips under the stone where it fell off.
    def stone(p, w, h, deep, seed): a = np.arctan2(p[:, 0], p[:, 2]); row = np.floor(p[:, 1] / h); c = round(TAU * 1.5 / w); u = a / TAU * c + .5 * (row % 2) + .22 * np.sin(row * 2.3 + seed); k = u % 1; e = np.minimum(np.minimum(k, 1 - k) * w, np.minimum(p[:, 1] / h % 1, 1 - p[:, 1] / h % 1) * h); i = np.floor(u) + row * 31; return deep * smoothstep(0, .07, e) + .3 * deep * np.sin(i * 12.9898) + fbm(p, 5, 3, seed) * deep * .3
    Y = np.linspace(.35, 5.95, 480); g = lathe(np.stack([wide(Y) - .075, Y], 1), 460); st.hi(push(g, stone(g.v, .34, .21, .045, 3)).warp(bent), "millstone")
    def plaster(d):
        y = np.linspace(.42, 5.95, 560) if d else np.array([.42, 1.3, 2.3, 3.3, 4.42, 5.2, 5.95]); g = lathe(np.stack([wide(y), y], 1), HI(d, 520, 18))
        if d:
            p = g.v; a = np.arctan2(p[:, 0], p[:, 2]); hole = fbm(p, .85, 3, 11) + .34 * np.exp(-np.maximum(p[:, 1] - .5, 0) / .45) - .06; g = push(g, fbm(p, 1.3, 3, 4) * .035 + fbm(p, 7, 3, 8) * .006 - .13 * smoothstep(.22, .265, hole))
        return g.warp(bent)
    st.both(plaster, "millplaster", cage=.11, dens=.66, smooth=True)
    def foot(d):
        pr = [(1.98, -.85), (2.02, -.30), (2.00, .05), (1.94, .38), (1.80, .60), (1.62, .64)] if not d else spline([(1.98, -.85, 0), (2.02, -.30, 0), (2.00, .05, 0), (1.94, .38, 0), (1.80, .60, 0), (1.62, .64, 0)], 170)[:, :2]; g = lathe(pr, HI(d, 420, 18)); return push(g, stone(g.v, .52, .32, .075, 7) - .03) if d else g
    st.both(foot, "millstone", cage=.10, dens=.58, smooth=True)
    st.both(lambda d: lathe(fillet([(1.10, 5.80), (1.26, 5.80), (1.28, 5.98), (1.10, 6.0)], HI(d, .03, 0), HI(d, 3, 0)), HI(d, 160, 16)), "beam", cage=.04, dens=.55)
    # The gallery: uneven planks on bent knees, a rail that sags.
    q = np.random.RandomState(4); y0 = GAL; ri = float(wide(GAL)) - .10; gx, gz = sway_(GAL); put = lambda g: g.move(gx * .6, 0, gz * .6); n = 46; out = []
    for i in range(n):
        a0, a1 = (i + .04) * 360 / n, (i + .96) * 360 / n; e = GAL_R + q.uniform(-.05, .07); z = q.uniform(-.012, .012); o = [polar(a0, ri), polar(a1, ri), polar(a1, e), polar(a0, e)]; g = Geo([p + [0, y0 - .07 + z, 0] for p in o] + [p + [0, y0 + z, 0] for p in o], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); g = Geo(g.v, g.f if normals_of_face(g, g.f[1])[1] > 0 else [f[::-1] for f in g.f]); out.append(_fine(bevel(g, .012, 2), .16))
    st.hi(put(push(join(*out), lambda p: fbm(p, 2, 2, 5) * .008)), "deckwood"); st.hi(put(lathe([(2.36, y0 - .20), (2.44, y0 - .20), (2.44, y0 - .07), (2.36, y0 - .07)], 90)), "beam")
    st.lo(put(lathe([(ri, y0 - .085), (GAL_R, y0 - .085), (GAL_R + .02, y0), (ri, y0)], 20)), "deckwood", cage=.10, dens=.60)
    first = count(st); knee = [(0, y0 - 1.30, float(wide(y0 - 1.3)) - .05), (0, y0 - .62, 1.72), (0, y0 - .10, 2.34)]; st.both(lambda d: sweep(spline(knee, HI(d, 24, 3)), .062, HI(d, 4, 4), caps=False, shape=(lambda a: 1.2)) if not d else push(_fine(sweep(spline(knee, 24), .075, 4, up=(1, 0, 0)), .06), lambda p: fbm(p, 4, 2, 3) * .010), "beam", cage=.04, dens=.62); repeat(st, first, [(rot("y", i * 40 + 20), np.array([gx * .8, 0, gz * .8])) for i in range(9)])
    first = count(st); st.both(lambda d: sweep(spline([(0, 0, 0), (.010, .34, .006), (0, .70, 0)], HI(d, 16, 2)), .040, HI(d, 16, 4), caps=False), "beam", cage=.03, dens=.75); P = lambda deg: polar(deg, GAL_R - .10) + [gx * .6, y0, gz * .6]; repeat(st, first, [(rot("y", i * 30 + 15) @ rot("x", q.uniform(-5, 7)) @ rot("z", q.uniform(-4, 4)), P(i * 30 + 15)) for i in range(12)])
    sag = lambda deg, h, s: P(deg) + [0, h - s * abs(math.sin(RAD((deg - 15) * 6))), 0]
    for h, r, m, s in ((.64, .036, 24, .045), (.34, .022, 18, .03)): st.both(lambda d: loop([sag(a, h, s) for a in np.arange(HI(d, 180, m)) / HI(d, 180, m) * 360], r, HI(d, 12, 3)), "beam" if h > .5 else "rope", cage=.03, dens=.55)
    door_(st)
    # Windows. Never two at the same height, or the front becomes a face.
    first = count(st); mill_window(st); repeat(st, first, [on_mill(47, 1.95, .0), on_mill(-40, 3.02, .0), on_mill(8, 4.98, .0), on_mill(150, 2.6, .0), on_mill(222, 4.9, .0)])
    flowers(st, after(on_mill(47, 1.95), T(0, (0, -.16, .20)))); bench(st); sacks(st); hoist(st); vine(st)
    # An old millstone leans at the foot.
    W = after(frame(polar(84, 2.22, .14), unit(polar(84, 1, .42))), T(0, (0, 0, 0), roll=20))
    def wheel(d):
        g = lathe([(.10, -.07), (.50, -.08), (.54, -.05), (.54, .06), (.50, .085), (.10, .075), (.09, -.07)] if d else [(.54, -.08), (.54, .08), (0, .08)], HI(d, 160, 12))
        if d: g = _fine(g, .035); a, r = np.arctan2(g.v[:, 0], g.v[:, 2]), np.hypot(g.v[:, 0], g.v[:, 2]); g = push(g, -.020 * (np.abs((a / TAU * 14 + r * 1.2) % 1 - .5) > .42) * (r > .14) * (r < .48) + fbm(g.v, 5, 3, 2) * .012)
        return moved(g.rot("x", 90), W)
    st.both(wheel, "millstone", cage=.06, dens=.75)


def door_(st):
    """The warm round door: planks around a small window, a ring of stones, two steps, a mossy roof on two brackets, a lamp."""
    R, y = .60, 1.02; A = on_mill(-6, y, .02); ring = lambda r, n: [(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU - math.pi / 2]; q = np.random.RandomState(6)
    st.hi(moved(join(*[soft_box(.215, .19, .30, .035, True, 3, .05, .018, i).rot("z", i * 360 / 18).move(math.cos(i * TAU / 18) * (R + .10), math.sin(i * TAU / 18) * (R + .10), .02) for i in range(18)]), A), "trimstone"); st.lo(moved(frame_ring(ring(R, 12), .19, .165, -.14, False), A), "trimstone", cage=.06, dens=.8)
    planks = [];
    for i in range(6): x0, x1 = -R + R / 3 * i + .006, -R + R / 3 * (i + 1) - .006; c = lambda x: math.sqrt(max(0, R * R - x * x)); xs = np.linspace(x0, x1, 7); planks.append(bevel(prism([(x, -c(x)) for x in xs] + [(x, c(x)) for x in xs[::-1]], .06), .010, 2, 50).move(0, 0, .03 + .008 * (i % 2)))
    st.hi(moved(join(*planks), A), "doorred"); st.hi(moved(join(*[bevel(box(R * 1.5, .07, .025), .008, 2).move(-.08, s * .33, .075) for s in (-1, 1)], ball(.05, 20, 12).move(.40, -.04, .11), loop([(math.cos(a) * .185, math.sin(a) * .185 + .06, .08) for a in np.arange(40) / 40 * TAU], .028, 12)), A), "brass"); st.hi(moved(prism(ring(.18, 32), .02).move(0, .06, .068), A), "pane")
    st.lo(moved(Geo([(x, y_, .065) for x, y_ in ring(R, 12)], [tuple(range(12))], [(0, 1)]), A), "doorred", cage=.08, dens=1.1); st.lo(moved(Geo([(x, y_ + .06, .092) for x, y_ in ring(.18, 6)], [tuple(range(6))], [(0, 1)]), A), "pane", cage=.05, dens=1.2)
    for k in range(3): st.both(lambda d: (soft_box(1.30 + .20 * k, .19, .40, .045, True, 3, .06, .03, k + 3) if d else no_under(box(1.30 + .20 * k, .19, .40))).rot("y", -6 + 4 * k).move(*(polar(-6, 2.02 + .30 * k) + [0, .27 - .19 * k, 0])), "millstone", cage=.05, dens=.7)
    # The little roof.
    B = after(on_mill(-6, 1.98, .0), T(0, (0, 0, 0))); W, D, up = .92, .74, .42
    for s in (1, -1):
        L = math.hypot(W, up); an = math.degrees(math.atan2(up, W)); tiles = []
        for r in range(5):
            z = -.04
            while z < D: b = q.uniform(.12, .19); tiles.append(soft_box(L / 5 * 1.5, .035, b - .008, .010, False).rot("z", -5).move((r + .55) * L / 5, .03 + q.uniform(0, .014), z + b / 2)); z += b
        lay = lambda g: moved((g.rot("z", -an) if s > 0 else g.rot("z", -an).scale(-1, 1, 1)).move(0, up, 0).warp(lambda p: p - np.outer(.05 * np.cos(p[:, 2] / D * math.pi) + .0, [0, 1, 0])), B); st.hi(lay(join(*tiles)), "tealshingle", hard=30); st.lo(lay(Geo([(0, .055, -.05), (L * 1.06, .055, -.05), (0, .055, D + .05), (L * 1.06, .055, D + .05), (0, -.03, D + .05), (L * 1.06, -.03, D + .05), (L * 1.06, -.03, -.05), (0, -.03, -.05)], [(0, 2, 3, 1), (2, 4, 5, 3), (1, 3, 5, 6), (7, 6, 5, 4)], [(2, 3), (1, 3), (4, 5)])), "tealshingle", cage=.07, dens=.85)
        a, c = np.array([s * .74, -.62, .02]), np.array([s * .74, .02, .58]); st.hi(moved(_beam(a, c, .07, .07, seed=1), B), "beam"); st.lo(moved(sweep([a, c], .055, 3, caps=False), B), "beam", cage=.03, dens=.6)
    C = after(B, T(0, (0, up - .13, D + .02))); st.hi(moved(sweep([(0, .1, -.10), (0, .02, 0), (0, -.06, 0)], .012, 10), C), "iron"); st.both(lambda d: moved(lantern_form(d).scale(.82).move(0, -.02, 0), C), "lampglass", cage=.03, dens=1.0); st.hi(moved(join(*[lathe([(.0, .02), (.06, 0), (.15, -.09), (.145, -.105), (0, -.08)], 30), lathe([(.0, -.345), (.10, -.335), (.09, -.375), (0, -.385)], 30), *[sweep([polar(a, .137, -.10), polar(a, .143, -.24), polar(a, .09, -.35)], .010, 8) for a in range(0, 360, 60)]]), C), "iron")


def flowers(st, t):
    """A window box with red flowers and leaves that hang over its edge."""
    st.both(lambda d: moved((soft_box(.62, .17, .17, .018, True, 3, .05, .010, 2) if d else no_under(box(.62, .17, .17))), t), "tealwood", cage=.03, dens=.9); q = np.random.RandomState(12)
    first = count(st); n = 46; p = np.stack([q.uniform(-.30, .30, n), q.uniform(-.10, .20, n), q.uniform(-.01, .05, n)], 1); st_ = Via2(st, after(t, T(0, (0, .10, .09), tip=-16))); scatter(st_, "greenleaf", p, np.stack([p[:, 0] * 2 + q.normal(size=n) * .4, q.normal(size=n) * .6 + .1, q.uniform(0, .5, n)], 1), np.array([[0, .2, 1.]] * n) + q.normal(size=(n, 3)) * .3, .12, seed=3)
    for i in range(15): c = np.array([q.uniform(-.29, .29), q.uniform(-.05, .24), .07]); st_.hi(join(*[ball(.024, 10, 6, .6).move(math.cos(a) * .026, math.sin(a) * .026, 0) for a in np.arange(5) / 5 * TAU]).move(*c), "bloom"); st_.hi(ball(.014, 10, 6).move(*(c + [0, 0, .014])), "brass")
    st_.lo(surf(lambda u, v: np.stack([(u - .5) * .84, v * .52 - .22, .05 - .10 * (u - .5) ** 2], 1), 2, 1), "greenleaf", cage=.12, dens=1.5); aside(st, first)
class Via2:
    """Everything goes to another place."""
    def __init__(s, st, t): s.st, s.t = st, t
    def hi(s, g, mat, hard=40): s.st.hi(moved(g, s.t), mat, hard)
    def lo(s, g, mat, **k): k["like"] = moved(k["like"], s.t) if k.get("like") is not None else None; s.st.lo(moved(g, s.t), mat, **k)
    def both(s, make, mat, smooth=False, **k): g = make(True); s.hi(g, mat); s.lo(make(False), mat, like=g if smooth else None, **k)


def bench(st):
    t = (rot("y", 44), polar(44, 2.36, -.02)); st.both(lambda d: moved((soft_box(1.15, .07, .36, .018, True, 3, .05, .014, 4) if d else box(1.15, .07, .36)).move(0, .46, 0), t), "deckwood", cage=.03, dens=.9)
    for s in (-1, 1): st.both(lambda d: moved((soft_box(.09, .56, .30, .015, True, 3, .06, .012, s + 2) if d else box(.09, .56, .30)).move(s * .42, .16, 0), t), "beam", cage=.03, dens=.6)
def sack(d, seed, tris=(9, 5)):
    """A full sack: it bulges, its mouth is tied, two ears stand up."""
    pr = [(0, 0), (.20, .0), (.27, .10), (.27, .30), (.20, .47), (.075, .56), (.12, .66), (.0, .64)]; g = lathe(pr if not d else [(0, 0)] + list(spline([(.20, .0, 0), (.27, .10, 0), (.275, .30, 0), (.20, .47, 0), (.070, .555, 0), (.13, .68, 0)], 90)[:, :2]) + [(.05, .60), (0, .6)], HI(d, 100, 8))
    if not d: return g.scale(1, 1, .85)
    a = np.arctan2(g.v[:, 0], g.v[:, 2]); y = g.v[:, 1]; return push(g, fbm(g.v, 3, 3, seed) * .035 + .012 * np.sin(a * 9 + seed) * np.exp(-((y - .54) / .12) ** 2) + .02 * np.sin(a * 2) * (y > .6)).scale(1, 1, .85)
def sacks(st):
    first = count(st); st.both(lambda d: sack(d, 3), "sack", cage=.05, dens=.85, smooth=True); st.hi(join(*[loop([(math.sin(a) * (.082 + .004 * i), .548 + .018 * i, math.cos(a) * .070) for a in np.arange(40) / 40 * TAU], .012, 8) for i in range(3)]), "rope")
    p = lambda deg, r, y, tip, roll, turn: (rot("y", deg) @ rot("x", tip) @ rot("z", roll) @ rot("y", turn) * 1.12, polar(deg, r, y)); repeat(st, first, [p(-36, 2.20, -.08, -10, 0, 20), p(-49, 2.26, -.10, -8, 7, -40), p(-63, 2.30, -.12, -12, -5, 80)])
def hoist(st):
    """A sack goes up to the gallery on a rope."""
    c = polar(-74, GAL_R + .10) + [.05, 0, 0]; a, b = polar(-74, 1.30, GAL + 1.05), c + [0, GAL + 1.16, 0]; st.both(lambda d: _beam(a, b, .11, .11, seed=2) if d else sweep([a, b], .078, 4), "beam", cage=.04, dens=.6)
    st.both(lambda d: lathe([(.05, -.03), (.11, -.035), (.085, 0), (.11, .035), (.05, .03)] if d else [(.11, -.035), (.11, .035), (0, .035)], HI(d, 40, 7)).rot("x", 90).rot("y", -74 + 90).move(*(c + [0, GAL + .98, 0])), "brass", cage=.03, dens=.8); st.both(lambda d: (rope if d else lambda p, r, d_: sweep(p, r, 3, caps=False))([c + [0, GAL + .95, 0], c + [0, 2.72, 0]], .020, d), "rope", cage=.02, dens=.7)
    st.both(lambda d: sack(d, 9).move(*(c + [0, 2.10, 0])), "sack", cage=.05, dens=.8, smooth=True); st.hi(loop([c + [math.sin(a) * .085, 2.655, math.cos(a) * .072] for a in np.arange(40) / 40 * TAU], .020, 8), "rope")
def vine(st):
    """A vine that has turned red climbs beside the windows."""
    first = count(st); q = np.random.RandomState(31); line = lambda t: (-88 + 52 * t + 9 * math.sin(t * 7), .1 + 3.9 * t); P, Y, N = [], [], []
    for b in range(9):
        t0 = b / 9; d0, y0 = line(t0); side = (-1) ** b; L = q.uniform(.4, 1.0) * (1.1 - .4 * t0); pts = [on_mill(d0 + side * 22 * L * u, y0 + .75 * L * u, .05)[1] for u in np.linspace(0, 1, 7)]; st.hi(sweep(spline(pts, 24), np.linspace(.022, .008, 24), 7), "twig")
        for i in range(17): u = q.uniform(0, 1.05); M, p = on_mill(d0 + side * 22 * L * u + q.normal() * 7, y0 + .75 * L * u + q.normal() * .13, .07 + q.uniform(0, .05)); P.append(p); Y.append(M[:, 1] * -1 + M[:, 0] * q.normal() * .6); N.append(M[:, 2] + q.normal(size=3) * .25)
    st.hi(sweep(spline([on_mill(*line(t), .05)[1] for t in np.linspace(-.05, .92, 14)], 60), np.linspace(.045, .012, 60), 9), "twig")
    for i in range(46): t = q.uniform(0, 1); d0, y0 = line(t); M, p = on_mill(d0 + q.normal() * 6, y0 + q.normal() * .1, .08 + q.uniform(0, .04)); P.append(p); Y.append(M[:, 1] * -1 + M[:, 0] * q.normal() * .6); N.append(M[:, 2] + q.normal(size=3) * .25)
    scatter(st, "vineleaf", np.array(P), np.array(Y), np.array(N), q.uniform(.20, .30, len(P)), "maple", seed=4)
    def f(u, v): c = np.array([on_mill(line(b)[0] + (a - .5) * 74, .0 + b * 4.35, .10)[1] for a, b in zip(u, v)]); return c
    g = surf(f, 4, 5); st.lo(facing(g, 12, on_mill(-60, 2)[0][:, 2]), "vineleaf", cage=.16, dens=.85); aside(st, first)


def cap(st):
    """The round cap: shingles with moss, a collar for the axle, and the long gold arrow that shows where the wind will blow (-z)."""
    prof = [(1.30, .02), (1.37, .10), (1.31, .42), (1.10, .86), (.72, 1.26), (.28, 1.52), (0, 1.60)]; line = spline([(a, b, 0) for a, b in prof], 200)[:, :2]; q = np.random.RandomState(9); d_ = np.gradient(line, axis=0); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); out = []; rows = 10
    for r in range(rows):
        s = L[-1] * (.03 + .93 * r / rows); i = int(np.searchsorted(L, s)); R_, y = line[i]; t = unit([d_[i][0], d_[i][1]]); n = max(6, int(TAU * R_ / .235)); h = L[-1] / rows * 1.62
        for k in range(n):
            a = (k + .5 * (r % 2) + q.uniform(-.08, .08)) / n * 360; o = polar(a, 1); up = o * t[0] + np.array([0, t[1], 0]); side = unit(np.cross(up, o)); nn = np.cross(side, up); w = TAU * R_ / n * q.uniform(.90, .99); g = soft_box(w, h * q.uniform(.92, 1.06), .040, .011, False).rot("z", q.uniform(-3, 3)).rot("x", 7); out.append(moved(g, (np.stack([side, up, nn], 1), o * R_ + [0, y, 0] + up * h * .36 + nn * (.018 + q.uniform(0, .016)))))
    st.hi(join(*out), "tealshingle", hard=30); st.hi(lathe(line.tolist(), 90).scale(.985), "tealshingle"); st.lo(lathe([(1.30, .0), (1.41, .10), (1.35, .42), (1.13, .88), (.74, 1.30), (.27, 1.565), (0, 1.63)], 16), "tealshingle", cage=.09, dens=.80, like=lathe(line.tolist(), 60))
    # Cushions of moss, thick on the side without sun.
    for i in range(16): a = q.uniform(90, 300); j = int(q.uniform(40, 165)); o = polar(a, 1); p = o * line[j][0] + [0, line[j][1], 0]; n_ = unit(o * d_[j][1] + [0, -d_[j][0], 0]); M, _ = frame((0, 0, 0), n_); g = ball(1, 40, 20).scale(q.uniform(.14, .30), q.uniform(.10, .20), .055); st.hi(moved(push(g, fbm(g.v, 9, 3, i) * .035), (M @ rot("z", q.uniform(0, 180)), p + n_ * .03)), "moss")
    st.both(lambda d: lathe([(1.18, -.02), (1.40, -.02), (1.43, .06), (1.38, .12)] if not d else fillet([(1.18, -.02), (1.40, -.02), (1.43, .06), (1.38, .12)], .02, 3), HI(d, 140, 16)), "goldpaint", cage=.03, dens=.55)
    # The collar, a small roofed box, and the axle.
    y = AXLE; st.both(lambda d: (soft_box(.62, .62, .50, .04, True, 3, .06, .016, 7) if d else Geo(*(lambda g: (g.v, [f for f in g.f if normals_of_face(g, f)[2] > -.9]))(box(.62, .62, .50)))).move(0, y + .02, 1.16), "beam", cage=.04, dens=.75)
    st.both(lambda d: sweep([(0, y, 1.2), (0, y, FRONT + .10)], HI(d, .135, .14), HI(d, 40, 8), caps=False), "deckwood", cage=.03, dens=.7); st.hi(join(*[lathe([(.135, -.03), (.155, -.03), (.155, .03), (.135, .03)], 40).rot("x", 90).move(0, y, z) for z in (1.46, 1.62)]), "iron")
    st.both(lambda d: ball(.27, HI(d, 60, 10), HI(d, 30, 5), .82).rot("x", 90).move(0, y, FRONT + .14), "goldpaint", cage=.03, dens=.9)
    # A round window at the back, lit.
    B = frame((0, .70, -1.16), unit([0, .30, -1])); rr = lambda r, n: [(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU]; st.hi(moved(prism(rr(.24, 32), .03).move(0, 0, .09), B), "pane"); st.lo(moved(Geo([(x, y_, .11) for x, y_ in rr(.24, 8)], [tuple(range(8))], [(0, 1)]), B), "pane", cage=.05, dens=1.0); st.both(lambda d: moved(frame_ring(rr(.24, HI(d, 40, 8)), .08, .17, -.12, d, .015), B), "beam", cage=.03, dens=.8); st.hi(moved(join(bevel(box(.03, .48, .03), .005, 2), bevel(box(.48, .03, .03), .005, 2)).move(0, 0, .115), B), "beam")
    # The arrow. Long, thick and clear from every side.
    st.both(lambda d: sweep([(0, 1.5, 0), (0, 2.22, 0)], HI(d, .05, .055), HI(d, 20, 4), caps=False), "iron", cage=.02, dens=.6); st.both(lambda d: ball(.12, HI(d, 32, 6), HI(d, 20, 4)).move(0, 1.70, 0), "goldpaint", cage=.03, dens=.8)
    st.both(lambda d: (_fine(bevel(box(.12, .14, 2.05), .025, 3), .08) if d else box(.12, .14, 2.05)).move(0, 2.24, .12), "arrowgold", cage=.03, dens=.9)
    head = [(-.02, 0), (.34, .42), (.20, .40), (1.0, 0)][::1]
    def tip(d): o = [(-.84, .0), (.10, .46), (-.02, .12), (-.02, -.12), (.10, -.46)]; g = prism([(x, y_) for x, y_ in o][::-1], .16); g = bevel(g, .028, 3, 40) if d else g; return g.rot("y", -90).move(0, 2.24, -.92)
    st.both(tip, "arrowgold", cage=.04, dens=.9)
    def tail(d): o = [(0, 0), (.34, .30), (.72, .30), (.46, 0), (.72, -.30), (.34, -.30)]; g = prism([(x, y_) for x, y_ in o][::-1], .10); g = bevel(g, .02, 3, 40) if d else g; return g.rot("y", -90).move(0, 2.24, .78)
    st.both(tail, "arrowgold", cage=.03, dens=.9)


def sail_(st):
    """One of four sails: a lattice with cloth that has a belly, patches and stitches, and a torn corner."""
    h, w = SAIL, SAIL_W; y0, y1 = .72, h - .06; belly = lambda u, k: -.05 - .25 * np.sin(np.clip(u, 0, 1) * math.pi) * (.45 + .55 * np.sin(np.clip(k, 0, 1) * math.pi))
    st.both(lambda d: sweep(spline([(0, 0, 0), (.015, h * .5, 0), (0, h, 0)], HI(d, 60, 3)), np.linspace(.10, .055, HI(d, 60, 3)), HI(d, 20, 5), up=(1, 0, 0)), "sailwood", cage=.03, dens=.7)
    bars = [y0 + (y1 - y0) * i / 5 for i in range(6)]; first = count(st); st.both(lambda d: _beam((-.16, 0, .02), (w + .07, 0, .02), .05, .05, seed=3) if d else sweep([(-.16, 0, .02), (w + .07, 0, .02)], .034, 4, caps=False), "sailwood", cage=.02, dens=.75); repeat(st, first, [(rot("z", (-1.5, 1, -.5, 2, -1, .5)[i]), np.array([0, y, 0])) for i, y in enumerate(bars)])
    st.both(lambda d: _beam((w + .03, y0 - .06, .01), (w + .02, y1 + .06, .01), .05, .05, seed=4) if d else sweep([(w + .03, y0 - .06, .01), (w + .02, y1 + .06, .01)], .034, 4, caps=False), "sailwood", cage=.02, dens=.75)
    # Its free edge hangs in small bows between the bars, and rope holds it.
    def sheet_(u, v):
        k = np.clip(v, 0, 1); bow = np.abs(np.sin(k * 5 * math.pi)); return np.stack([.02 + u * (w - .05 - .10 * bow * (u > .5) * (u - .5) * 2), y0 + .02 + k * (y1 - y0 - .04), belly(u, k)], 1)
    c = lambda d: surf(sheet_, HI(d, 90, 4), HI(d, 200, 10)); g = facing(c(True), 9000, (0, 0, 1)); st.hi(push(g, fbm(g.v, 2.4, 3, 6) * .022), "sailcloth"); st.lo(facing(c(False), 27, (0, 0, 1)), "sailcloth", cage=.07, dens=.95)
    q = np.random.RandomState(8)
    for i, (u, v, a, b, mat) in enumerate(((.30, .24, .20, .055, "patchteal"), (.68, .80, .17, .06, "patchochre"), (.70, .13, .13, .045, "patchred"), (.24, .88, .13, .04, "patchred"))):
        z = q.uniform(-.25, .25); f = lambda x, y_: sheet_(u + x * a + (y_ * z) * .1, v + y_ * b + x * z * .04) + [0, 0, .030]; g = facing(surf(lambda s, t: f(s * 2 - 1, t * 2 - 1), 20, 20), 200, (0, 0, 1)); st.hi(push(g, fbm(g.v, 6, 2, i) * .008), mat)
        for s in np.linspace(-.85, .85, 7):
            for x, y_, r in ((s, 1.0, 0), (s, -1.0, 0), (1.0, s, 1), (-1.0, s, 1)): p = f(np.array([x]), np.array([y_]))[0]; e = np.array([.004, .035, 0]) if not r else np.array([.035, .004, 0]); st.hi(sweep([p - e + [0, 0, .004], p + [0, 0, .010], p + e + [0, 0, .004]], .0055, 6), "twig")
    st.hi(join(*[sweep(spline([(w - .06, y, -.06), (w + .06, y + .02, .04), (w + .02, y - .05, .05), (w - .06, y - .01, -.05)], 14), .012, 7) for y in bars[1:-1]]), "rope")


# ------------------------------------------------------------------ houses in mushrooms

def rim_lo(outline, width, out, inn):
    """A frame for few triangles: its outside and its front. The inner side is only in the relief."""
    g = frame_ring(outline, width, out, inn, False); n = len(outline); return Geo(g.v[:3 * n], g.f[:2 * n], g.seams[:n] + [(0, n), (n, 2 * n)])
def round_window(st, r=.20):
    rr = lambda q, n: [(math.cos(a) * q, math.sin(a) * q) for a in np.arange(n) / n * TAU]; st.hi(prism(rr(r, 32), .02).move(0, 0, .0), "pane"); st.lo(Geo([(x, y, .02) for x, y in rr(r * 1.24, 7)], [tuple(range(7))], [(0, 1)]), "pane", cage=.10, dens=1.35); st.both(lambda d: frame_ring(rr(r, 40), .065, .085, -.06, True, .014) if d else rim_lo(rr(r, 7), .065, .085, -.03), "beam", cage=.04, dens=1.0); st.hi(join(bevel(box(.025, r * 2, .035), .005, 2), bevel(box(r * 2, .025, .035), .005, 2)).move(0, 0, .015), "beam")


def rings(profile, counts):
    """A lathe whose rings may have half as many corners as the one before: many at the edge, few at the point."""
    v, f, seams, rows = [], [], [], []
    for (r, y), n in zip(profile, counts): rows.append(range(len(v), len(v) + (n if r > 1e-6 else 1))); v += [(r * math.sin(TAU * i / n), y, r * math.cos(TAU * i / n)) for i in range(n)] if r > 1e-6 else [(0, y, 0)]
    for a, b in zip(rows, rows[1:]):
        n, m = len(a), len(b); A, B = lambda i: a[i % n], lambda i: b[i % m]
        if m == 1: f += [(A(i), A(i + 1), b[0]) for i in range(n)]
        elif n == m: f += [(A(i), A(i + 1), B(i + 1), B(i)) for i in range(n)]
        elif n == 2 * m: f += [q for j in range(m) for q in ((A(2 * j), A(2 * j + 1), B(j)), (A(2 * j + 1), B(j + 1), B(j)), (A(2 * j + 1), A(2 * j + 2), B(j + 1)))]
        else: f += [q for j in range(n) for q in ((A(j), B(2 * j + 1), B(2 * j)), (A(j), A(j + 1), B(2 * j + 1)), (A(j + 1), B(2 * j + 2), B(2 * j + 1)))]
        seams.append((a[0], b[0]))
    g = Geo(v, f, seams); return g.flip() if profile[-1][1] < profile[0][1] else g


class Shroom:
    """A stem and a hat. rise: the edge of the hat goes up and down around it, tip: where the point leans."""
    def __init__(s, stem, hat, gill, wave, tip, seed): s.stem, s.hat, s.gill, s.wave, s.tip, s.seed = stem, hat, gill, wave, np.array(tip, float), seed
    def r(s, y): p = np.array(s.stem); return np.interp(y, p[:, 1], p[:, 0])
    def warp(s, p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2]); e = smoothstep(.45, 1, r / s.hat[0][0]); y0 = s.hat[0][1]; t = np.clip((p[:, 1] - y0 - .25) / (s.hat[-1][1] - y0 - .25), 0, 1.1); p[:, 1] += e * (s.wave * 1.2 * np.sin(a * 3 + s.seed) + s.wave * .25 * np.sin(a * 5 + s.seed * 2)); k = 1 + e * .05 * np.sin(a * 4 + s.seed); p[:, 0] = p[:, 0] * k + s.tip[0] * t ** 2.2; p[:, 2] = p[:, 2] * k + s.tip[2] * t ** 2.2; p[:, 1] -= s.tip[1] * t ** 4; return p
    def on(s, deg, y, off=0.0): d = polar(deg, 1); e = .05; P = lambda h: d * float(s.r(h)) + [0, h, 0]; up = unit(P(y + e) - P(y - e)); side = unit(np.cross(up, d)); n = np.cross(side, up); return np.stack([side, up, n], 1), P(y) + n * off
    def skin(s, deg, t):
        """A place on the hat: turn, and t from the edge (0) to the point (1)."""
        L = spline([(a, b, 0) for a, b in s.hat], 200)[:, :2]; f = lambda g, u: s.warp(np.array([polar(g, 1) * L[int(np.clip(u, 0, 1) * 199)][0] + [0, L[int(np.clip(u, 0, 1) * 199)][1], 0]]))[0]; p = f(deg, t); a, b = f(deg + 1, t) - f(deg - 1, t), f(deg, min(1, t + .02)) - f(deg, max(0, t - .02)); return p, unit(np.cross(a, b))


def shroom_body(st, M, hatmat, stemmat, gillmat, warts=26, wart=.12, wartmat="wart", skip=(1, 3), counts=(24, 24, 12, 12, 1), ribs=36):
    sm = lambda pr, d, n=170: spline([(a, b, 0) for a, b in pr], n)[:, :2] if d else np.array(pr)[[i for i in range(len(pr)) if i not in (skip if pr is M.hat else (1, 3))]] if len(pr) > 5 else np.array(pr)
    def stem(d):
        g = lathe(sm(M.stem, d), HI(d, 260, 11))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); c = np.stack([np.cos(a) * 2, g.v[:, 1] * .5, np.sin(a) * 2], 1); g = push(g, noise(c, 5, M.seed) * .014 + noise(c, 12, M.seed + 1) * .006 + fbm(g.v, 1.6, 2, M.seed) * .03)
        return g
    st.both(stem, stemmat, cage=.13, dens=.80, smooth=True)
    def under(d):
        g = lathe(sm(M.gill, d, 60), 720) if d else rings([M.gill[0], M.gill[-1]], (12, 24))
        if d and ribs: a = np.arctan2(g.v[:, 0], g.v[:, 2]); r = np.hypot(g.v[:, 0], g.v[:, 2]); g = Geo(g.v - np.outer(.050 * np.abs(np.sin(a * ribs)) ** .7 * smoothstep(M.gill[0][0], M.gill[0][0] + .2, r) * smoothstep(M.gill[-1][0], M.gill[-1][0] - .06, r), [0, 1, 0]), g.f, g.seams)
        return g.warp(M.warp)
    st.both(under, gillmat, cage=.14, dens=.70)
    def hat(d):
        g = lathe(sm(M.hat, d, 220), 320) if d else rings(sm(M.hat, d), counts); g = push(g, fbm(g.v, 1.5, 3, M.seed) * .045 + fbm(g.v, 6, 3, M.seed + 4) * .010) if d else g; return g.warp(M.warp)
    st.both(hat, hatmat, cage=.22, dens=.80, smooth=True); q = np.random.RandomState(M.seed + 40)
    for i in range(warts):
        t = .10 + .74 * q.uniform(0, 1); p, n = M.skin(i * 137.5 + q.uniform(-14, 14), t); z = wart * q.uniform(.5, 1.25) * (1.15 - .6 * t); g = ball(1, 30, 16).scale(z, z * q.uniform(.7, 1), z * .34); st.hi(moved(push(g, fbm(g.v, 14, 2, i) * .018), (frame((0, 0, 0), n)[0] @ rot("z", q.uniform(0, 180)), p + n * .015)), wartmat)


def round_door(st, M, mat, r=.42, y=.50, deg=0):
    """Planks, a frame of bent wood, a brass knob and a small lit window."""
    A = M.on(deg, y, .03); rr = lambda q, n: [(math.cos(a) * q, math.sin(a) * q) for a in np.arange(n) / n * TAU - math.pi / 2]; pl = []
    for i in range(5): x0, x1 = -r + .4 * r * i + .005, -r + .4 * r * (i + 1) - .005; c = lambda x: math.sqrt(max(0, r * r - x * x)); xs = np.linspace(x0, x1, 7); pl.append(bevel(prism([(x, -c(x)) for x in xs] + [(x, c(x)) for x in xs[::-1]], .05), .008, 2, 50).move(0, 0, .02 + .006 * (i % 2)))
    st.hi(moved(join(*pl), A), mat); st.hi(moved(join(*[bevel(box(r * 1.5, .05, .02), .006, 2).move(-.05, s * r * .55, .055) for s in (-1, 1)], ball(.036, 18, 10).move(r * .68, -.02, .08), loop([(math.cos(a) * .115, math.sin(a) * .115 + .05, .055) for a in np.arange(30) / 30 * TAU], .020, 10)), A), "brass"); st.hi(moved(prism(rr(.11, 24), .02).move(0, .05, .045), A), "pane")
    st.lo(moved(Geo([(x, y_, .045) for x, y_ in rr(r * 1.13, 9)], [tuple(range(9))], [(0, 1)]), A), mat, cage=.14, dens=1.2); st.lo(moved(Geo([(x, y_ + .05, .066) for x, y_ in rr(.11, 6)], [tuple(range(6))], [(0, 1)]), A), "pane", cage=.05, dens=1.3); st.both(lambda d: moved(frame_ring(rr(r, 48), .105, .125, -.12, True, .02) if d else rim_lo(rr(r, 9), .105, .125, -.08), A), "beam", cage=.04, dens=.9)


def letterbox(st, at, turn, mat="doorred"):
    """A small house on a post, with a slot, a letter and a flag."""
    t = (rot("y", turn), np.array(at, float)); post(Via2(st, t), (0, -.15, 0), (.02, .66, 0), .035, "beam", 4, .7, 3, .02); o = [(-.13, 0), (.13, 0), (.13, .15), (0, .27), (-.13, .15)]
    st.both(lambda d: moved((bevel(prism(o, .30), .014, 3) if d else prism(o, .30)).move(.02, .64, 0), t), mat, cage=.03, dens=1.2); st.hi(moved(join(bevel(box(.17, .035, .02), .006, 2).move(.02, .74, .152)), t), "iron"); st.hi(moved(box(.12, .07, .008).rot("z", 9).move(.02, .775, .160), t), "wart"); st.hi(moved(join(*[bevel(box(.19, .022, .35), .006, 2).rot("z", -s * 43).move(.02 + s * .072, .865, 0) for s in (-1, 1)]), t), "tealwood")
    st.both(lambda d: moved((bevel(box(.018, .20, .10), .004, 2) if d else box(.02, .20, .10)).move(.17, .86, -.03), t), "goldpaint", cage=.02, dens=1.0)
def pot_chimney(st, p, h, lean=8, r=.13):
    """Stacked stones with a clay pot, through the hat."""
    t = T(0, p, roll=lean); f = lambda d: lathe([(r * 1.10, -.35), (r * 1.05, h * .72), (r * 1.35, h * .74), (r * 1.35, h * .86), (r * .82, h * .88), (r * .92, h * 1.15), (r * .62, h * 1.15), (r * .5, h * .8)] if d else [(r * 1.12, -.35), (r * 1.08, h * .74), (r * 1.36, h * .80), (r * .84, h * .90), (r * .92, h * 1.15), (0, h * 1.05)], HI(d, 80, 5))
    def g(d):
        q = f(d)
        if d: q = _fine(q, .02); a = np.arctan2(q.v[:, 0], q.v[:, 2]); row = np.floor(q.v[:, 1] / .09); k = (a / TAU * 6 + .5 * (row % 2)) % 1; e = np.minimum(np.minimum(k, 1 - k) * .13, np.minimum(q.v[:, 1] / .09 % 1, 1 - q.v[:, 1] / .09 % 1) * .09); q = push(q, (.016 * smoothstep(0, .02, e) - .006) * (q.v[:, 1] < h * .74) + fbm(q.v, 8, 2, 3) * .006)
        return moved(q, t)
    st.both(g, "trimstone", cage=.04, dens=.9); st.los[-1].stays = False
def doorsteps(st, r, n=3, seed=0, deg=0):
    q = np.random.RandomState(seed + 3)
    for k in range(n): s = (.62 - .08 * k, .13, .34); st.both(lambda d: (soft_box(*s, .04, True, 3, .06, .03, k + seed) if d else no_under(box(*s))).rot("y", deg + q.uniform(-9, 9) * 0 + (-6, 8, -4)[k]).move(*(polar(deg + (-3, 6, -5)[k], r + .24 + .36 * k) + [0, .02 - .06 * k, 0])), "trimstone", cage=.04, dens=.75)
def tuft(st, at, size, seed, turn=0):
    """Grass and small leaves at the foot of a wall. One cut sheet."""
    first = count(st); t = (rot("y", turn) @ rot("x", -18) * size, np.array(at, float)); q = np.random.RandomState(seed); n = 34; x = q.uniform(-.8, .8, n); V = Via2(st, t); scatter(V, "greenleaf", np.stack([x, np.full(n, -.05), q.uniform(-.05, .06, n)], 1), np.stack([x * .5 + q.normal(size=n) * .25, np.ones(n), q.normal(size=n) * .2], 1), np.array([[0, .1, 1.]] * n) + q.normal(size=(n, 3)) * .3, q.uniform(.40, .85, n) * (1.1 - np.abs(x) * .6), "beech", seed=seed); V.lo(Geo([(-1, -.08, 0), (1, -.08, 0), (1, .78, 0), (-1, .78, 0)], [(0, 1, 2, 3)], [(0, 1)]), "greenleaf", cage=.16, dens=.42); aside(st, first)


SHROOMS = {}
def mush1(st):
    """An ink cap: a tall plum hat whose edge rolls up in front, so that the gills show, and whose point has fallen over. A ruffled collar is the roof over the door."""
    M = Shroom([(.86, -.25), (.84, .10), (.73, .55), (.66, 1.05), (.60, 1.55), (.56, 2.05)], [(1.26, 1.84), (1.33, 1.96), (1.22, 2.18), (.94, 2.44), (.66, 2.72), (.44, 3.02), (.27, 3.32), (.12, 3.56), (0, 3.62)], [(.50, 2.08), (.90, 1.94), (1.26, 1.84)], .10, (.72, .40, -.12), 3); SHROOMS["mush1"] = M
    shroom_body(st, M, "hatplum", "stemplum", "gillplum", 30, .13, skip=(2, 4, 6), counts=(24, 24, 12, 12, 6, 1))
    # The collar of the stem.
    def ring(d):
        g = lathe([(.60, 1.30), (.74, 1.27), (.94, 1.10), (.97, 1.12), (.80, 1.30), (.58, 1.40)] if d else [(.60, 1.27), (.96, 1.09), (.60, 1.39)], HI(d, 300, 12)); g = _fine(g, .04) if d else g; a = np.arctan2(g.v[:, 0], g.v[:, 2]); e = smoothstep(.62, .95, np.hypot(g.v[:, 0], g.v[:, 2])); v = g.v.copy(); v[:, 1] += e * (.045 * np.sin(a * 5 + 1) + (.018 * np.sin(a * 23) if d else 0)) ; v[:, 0] *= 1 + e * .04 * np.sin(a * 5 + 1); return Geo(v, g.f, g.seams)
    first = count(st); st.both(ring, "collar", cage=.16, dens=.85); aside(st, first); round_door(st, M, "doorteal", .42, .50)
    first = count(st); round_window(st, .185); repeat(st, first, [M.on(58, .80, .02), M.on(-56, .92, .02), M.on(172, .74, .02), M.on(22, 1.62, .01)])
    p, n = M.skin(128, .42); pot_chimney(st, p, .62, -7); doorsteps(st, .80, 2, 4); letterbox(st, (.98, -.02, .92), 14)
    # Small brothers at the foot, and a lamp beside the door.
    for i, (deg, r, s) in enumerate(((-66, 1.02, .34),)):
        t = (rot("y", deg) @ rot("x", 8) * s, polar(deg, r, -.06)); st.both(lambda d: moved(lathe([(.17, 0), (.13, .5), (.12, .9)], HI(d, 40, 4)) if d else sweep([(0, 0, 0), (0, .85, 0)], .13, 4, caps=False), t), "stemplum", cage=.03, dens=.8); st.both(lambda d: moved(lathe(spline([(.12, .80, 0), (.50, .78, 0), (.46, 1.05, 0), (.22, 1.42, 0), (0, 1.58, 0)], 60)[:, :2].tolist() if d else [(.10, .84), (.52, .78), (.38, 1.20), (0, 1.60)], HI(d, 60, 6)), t), "hatplum", cage=.05, dens=.9, smooth=True)
    C = after(M.on(-31, 1.02, .0), T(0, (0, .10, .20))); st.hi(moved(sweep(spline([(0, .02, -.22), (0, .09, -.10), (0, .06, 0), (0, .0, 0)], 20), .014, 8), C), "iron"); st.lo(moved(sweep([(0, .02, -.22), (0, .09, -.06), (0, 0, 0)], .016, 3, caps=False), C), "iron", cage=.02, dens=.5); st.both(lambda d: moved(lantern_form(True).scale(.62) if d else lathe([(0, -.02), (.10, -.07), (.10, -.19), (0, -.27)], 6), C), "lampglass", cage=.02, dens=1.1); st.hi(moved(lathe([(0, .0), (.05, -.01), (.115, -.07), (.10, -.08), (0, -.05)], 24), C), "iron")
    tuft(st, polar(34, .93, 0), .30, 2, 34); tuft(st, polar(-96, .95, 0), .34, 3, -96); tuft(st, polar(150, .95, 0), .36, 4, 150)


def upward(g): return Geo(g.v, [q if normals_of_face(g, q)[1] > 0 else q[::-1] for q in g.f], g.seams)
def cut_sheet(st, mat, corners, dens=.8, cage=.10):
    """A flat thing with holes for two triangles: what is detailed at the same place is cut out of the sheet. Goes to its own place, so that no wall counts."""
    st.lo(Geo(corners, [(0, 1, 2, 3)], [(0, 1)]), mat, cage=cage, dens=dens)
def ladder(st, a, b, wide=.40):
    """Leans from a (ground) to b."""
    first = count(st); a, b = np.array(a, float), np.array(b, float); up = unit(b - a); L = np.linalg.norm(b - a); side = unit(np.cross([0, 1, 0], unit((b - a) * [1, 0, 1]))); x = side * wide / 2; n = np.cross(side, up)
    for s in (-1, 1): st.hi(_beam(a + x * s * 1.1, b + x * s * .92 + up * .10, .055, .055, seed=5 + s), "beam")
    for i in range(int(L / .26)): p = a + up * (.18 + i * .26); st.hi(_beam(p - x * 1.12, p + x * 1.12, .042, .042, side=True, seed=9 + i), "deckwood")
    e = x * 1.30; cut_sheet(st, "ladderwood", [a - e - up * .02, a + e - up * .02, b + e + up * .14, b - e + up * .14], .72); aside(st, first)
def hang_lamp(st, C):
    """A small lamp on an iron hook."""
    st.hi(moved(sweep(spline([(0, .02, -.22), (0, .09, -.10), (0, .06, 0), (0, .0, 0)], 20), .014, 8), C), "iron"); st.lo(moved(sweep([(0, .02, -.22), (0, .09, -.06), (0, 0, 0)], .016, 3, caps=False), C), "iron", cage=.02, dens=.5); st.both(lambda d: moved(lantern_form(True).scale(.62) if d else lathe([(0, -.02), (.10, -.07), (.10, -.19), (0, -.27)], 6), C), "lampglass", cage=.02, dens=1.1); st.hi(moved(lathe([(0, .0), (.05, -.01), (.115, -.07), (.10, -.08), (0, -.05)], 24), C), "iron")


def mush0(st):
    """The bakery. A penny bun: a fat stem, a hat like a loaf with a cracked crust, sponge under it. Loaves cool on a shelf under a striped awning, and a pretzel hangs over the way."""
    M = Shroom([(1.02, -.25), (1.02, .08), (.93, .50), (.80, .95), (.72, 1.35), (.72, 1.74)], [(1.30, 1.50), (1.43, 1.64), (1.43, 1.90), (1.27, 2.20), (.98, 2.46), (.62, 2.64), (.28, 2.73), (0, 2.75)], [(.62, 1.76), (.98, 1.63), (1.30, 1.50)], .055, (.10, 0, -.06), 7); SHROOMS["mush0"] = M
    shroom_body(st, M, "hatbun", "stembun", "sponge", 0, skip=(2, 4, 6), ribs=0); q = np.random.RandomState(5)
    # Crusts of moss, and leaves that the wind has left on the hat.
    for i in range(9): p, n = M.skin(q.uniform(70, 250), q.uniform(.12, .55)); g = ball(1, 40, 20).scale(q.uniform(.12, .28), q.uniform(.10, .18), .05); st.hi(moved(push(g, fbm(g.v, 9, 3, i) * .03), (frame((0, 0, 0), n)[0] @ rot("z", q.uniform(0, 180)), p + n * .02)), "moss")
    PN = [M.skin(q.uniform(0, 360), q.uniform(.25, .95)) for _ in range(20)]; scatter(st, "vineleaf", np.array([p + n * .035 for p, n in PN]), q.normal(size=(20, 3)), np.array([n for _, n in PN]), q.uniform(.20, .30, 20), ("maple", "oak"), seed=2)
    round_door(st, M, "doorgreen", .43, .50); hang_lamp(st, after(M.on(-42, 1.02, .0), T(0, (0, .10, .20))))
    # The dormer, with its own small roof.
    p, n = M.skin(-24, .40); D = (rot("y", -24), p + polar(-24, -.10, -.14)); o = [(-.25, -.1), (.25, -.1), (.25, .34), (0, .58), (-.25, .34)]; st.both(lambda d: moved((bevel(prism(o, .64), .012, 2) if d else (lambda g: Geo(g.v, [g.f[1], g.f[3], g.f[6]], []))(prism(o, .64))).move(0, 0, -.12), D), "creamwall", cage=.04, dens=.9)
    w, e, h, z0, z1 = .39, .24, .64, -.52, .32; an = math.degrees(math.atan2(h - e, w)); L = math.hypot(w, h - e)
    for s in (1, -1):
        ts = [soft_box(L / 4 * 1.45, .032, q.uniform(.13, .16), .009, False).rot("z", -6).move((r + .55) * L / 4, .02 + q.uniform(0, .01), z0 + .08 + c * .152 + .05 * (r % 2)) for r in range(4) for c in range(5)]; st.hi(moved((lambda g: g if s > 0 else g.scale(-1, 1, 1))(join(*ts).rot("z", -an)).move(0, h, 0), D), "tealshingle", hard=30)
    st.lo(moved(upward(Geo([(-w, e, z0), (0, h + .03, z0), (w, e, z0), (-w, e, z1), (0, h + .03, z1), (w, e, z1)], [(0, 3, 4, 1), (1, 4, 5, 2)], [(0, 1)])), D), "tealshingle", cage=.07, dens=.95)
    first = count(st); round_window(st, .185); repeat(st, first, [M.on(-74, .84, .02), M.on(118, .92, .02), M.on(182, .84, .02), after(D, T(0, (0, .20, .20), size=.84))])
    # The shop window.
    A = M.on(53, .58, .02); V = Via2(st, A); a_ = lambda m: arch(.56, .46, m); V.hi(prism(a_(24), .02), "pane"); V.lo(_flat(grow(a_(3), .05), .02), "pane", cage=.10, dens=1.35); V.hi(frame_ring(a_(24), .07, .085, -.06, True, .014), "beam"); V.lo(rim_lo(a_(3), .07, .085, -.03), "beam", cage=.04, dens=.9); V.hi(join(bevel(box(.025, .46, .035), .005, 2).move(0, .23, .015), bevel(box(.56, .025, .035), .005, 2).move(0, .24, .015)), "beam")
    V.both(lambda d: (soft_box(.86, .05, .32, .014, True, 3, .05, .010, 3) if d else no_under(box(.86, .05, .32))).move(0, -.07, .19), "deckwood", cage=.03, dens=.9)
    for i, x in enumerate((-.25, .02, .27)):
        g = ball(1, 60, 40).scale(.125 if i != 1 else .11, .080, .088); g = Geo(g.v - np.outer(.018 * np.exp(-((np.abs((g.v[:, 0] + .4) * 15 % 1 - .5)) / .12) ** 2) * (g.v[:, 1] > .03), [0, 1, 0]), g.f, g.seams); V.hi(g.move(x, .020, .20 + .03 * (i % 2)), "bread")
    V.lo(sweep([(-.37, .015, .20), (-.12, .018, .21), (.40, .015, .20)], (.070, .082, .066), 5), "bread", cage=.05, dens=1.1)
    aw = lambda u, v: np.stack([(u - .5) * .96, .60 - .24 * v + .05 * np.sin(v * 2.6) - .03 * np.abs(np.sin(u * 7 * math.pi)) * (v > .97), .02 + .40 * v], 1); first = count(st)
    for i in range(7): V.hi(upward(surf(lambda u, v: aw((i + u) / 7, v), 10, 30)), "patchred" if i % 2 == 0 else "sailcream")
    V.lo(upward(surf(aw, 1, 2)), "patchred", cage=.07, dens=1.0); aside(st, first)
    # The sign.
    S = after(M.on(-2, 1.34, .0), T(0, (-.24, .02, .06))); first = count(st); P = spline([(-.09, -.13, .02), (0, 0, .02), (.10, .12, 0), (.19, .06, 0), (.17, -.08, 0), (0, -.17, 0), (-.17, -.08, 0), (-.19, .06, 0), (-.10, .12, 0), (0, 0, -.02), (.09, -.13, .02)], 120); W = after(S, T(0, (0, -.14, .42), size=1.35)); st.hi(moved(sweep(P, .034 + .012 * np.sin(np.linspace(0, math.pi, 120)), 14), W), "bread"); st.hi(moved(join(*[ball(.010, 8, 5).move(*(P[i] + [0, 0, .040])) for i in range(12, 110, 7)]), W), "wart"); st.lo(moved(Geo([(-.25, -.23, .0), (.25, -.23, .0), (.25, .21, .0), (-.25, .21, .0)], [(0, 1, 2, 3)], [(0, 1)]), W), "signbread", cage=.08, dens=1.3); aside(st, first)
    st.both(lambda d: moved(sweep(spline([(0, .16, -.10), (0, .22, .20), (0, .17, .43)], HI(d, 24, 3)), HI(d, .016, .020), HI(d, 10, 3), caps=False), S), "iron", cage=.02, dens=.6)
    # Wood for the oven, and a wide chimney.
    F = (rot("y", -98), polar(-98, 1.18, -.03)); at_ = [(-.27, .09), (-.09, .09), (.10, .09), (.28, .09), (-.18, .25), (.01, .25), (.19, .25), (-.08, .41), (.10, .41)]
    for i, (x, y) in enumerate(at_): r = .088 * q.uniform(.92, 1.05); st.hi(moved(push(lathe([(r, -.19), (r, .19)], 40), lambda v, i=i: fbm(v, 9, 2, i) * .010).rot("x", 90).move(x, y, q.uniform(-.02, .03)), F), "logbark"); st.hi(moved(lathe([(r * .90, .0), (0, .001)], 30).rot("x", 90).move(x, y, .21 + .03 * (i % 2)), F), "logend")
    o = [(-.37, -.06), (.37, -.06), (.38, .14), (.20, .47), (-.16, .47), (-.36, .16)]; st.lo(moved((lambda g: Geo(g.v, [g.f[1]] + g.f[3:], []))(prism(o, .42)), F), "logend", cage=.07, dens=.85)
    p, n = M.skin(150, .52); pot_chimney(st, p, .66, -5, .17); doorsteps(st, 1.0, 2, 1); tuft(st, polar(24, 1.10, 0), .30, 6, 24); tuft(st, polar(-62, 1.12, 0), .36, 7, -62); tuft(st, polar(150, 1.10, 0), .38, 8, 150)


WET = 2.26
def mush2(st):
    """The house of somebody who collects rain. A blue milk cap: its hat is a deep dish with rings, full of rain water. A deck to fish from, a paper boat, and a pipe that fills the barrel."""
    M = Shroom([(.95, -.25), (.93, .08), (.82, .50), (.72, 1.0), (.66, 1.5), (.70, 1.92)], [(1.30, 1.84), (1.54, 2.02), (1.62, 2.24), (1.55, 2.40), (1.38, 2.42), (1.12, 2.31), (.84, 2.08)], [(.58, 1.52), (.86, 1.70), (1.30, 1.84)], .055, (0, 0, 0), 5); SHROOMS["mush2"] = M
    shroom_body(st, M, "hatmilk", "stemmilk", "gillmilk", 0, skip=(2, 5), counts=(24, 24, 24, 24, 12), ribs=36); q = np.random.RandomState(6)
    st.hi(lathe([(1.16, WET), (0, WET + .001)], 60), "roofwater"); st.lo(Geo([polar(i * 30, 1.12, WET) for i in range(12)], [tuple(range(12))], [(0, 1)]), "roofwater", cage=.12, dens=.62)
    # Round leaves on the water, and some that fell in.
    for i, (a, r, s) in enumerate(((95, .62, .20), (118, .80, .15), (74, .84, .13), (200, .55, .16))): w = np.linspace(.35, TAU, 40); c = polar(a, r, WET + .012); v = [c] + [c + np.array([math.cos(t + i) * s, .010 * math.sin(t * 3), math.sin(t + i) * s]) for t in w]; st.hi(upward(Geo(v, [(0, 1 + k, 2 + k) for k in range(39)])), "lilyleaf")
    P = np.array([polar(q.uniform(0, 360), .95 * math.sqrt(q.uniform(0, 1)), WET + .018) for _ in range(9)]); scatter(st, "vineleaf", P, q.normal(size=(9, 3)) * [1, .05, 1], np.array([[0, 1., 0]] * 9) + q.normal(size=(9, 3)) * .08, q.uniform(.17, .25, 9), ("maple", "oak"), seed=3)
    B = (rot("y", 62) * 1.0, polar(35, .46, WET + .01)); f = [(-.13, .10, 0), (0, .13, -.25), (.13, .10, 0), (0, .13, .25), (0, -.02, 0), (0, .34, 0)]; g = Geo(f, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (0, 2, 5)], []); st.hi(moved(g, B), "wart", 10); st.lo(moved(g, B), "wart", cage=.03, dens=1.0, hard=10)
    # The deck, a stool, a rod with a red float, and the ladder.
    dg = -52; K = (rot("y", dg), polar(dg, 1.24, 2.52)); st.hi(moved(join(*[soft_box(.98 + q.uniform(-.05, .05), .045, .115, .010, True, 3, .05, .008, i).rot("y", q.uniform(-2, 2)).move(q.uniform(-.02, .02), q.uniform(0, .008), -.27 + i * .125) for i in range(6)], *[bevel(box(.07, .10, .78), .01, 2).move(x, -.06, .04) for x in (-.36, .36)]), K), "deckwood")
    st.lo(moved(box(1.0, .10, .78).move(0, -.025, .04), K), "deckwood", cage=.05, dens=.85); st.los[-1].stays = False
    U = after(K, T(20, (.10, .02, .02))); st.both(lambda d: moved(lathe([(.0, .0), (.12, .0), (.10, .10), (.13, .20), (0, .22)] if d else [(.11, 0), (.13, .21), (0, .22)], HI(d, 40, 6)), U), "logend", cage=.03, dens=.9)
    a, b = K[0] @ np.array([-.30, .02, .20]) + K[1], polar(150, .10, 3.06); st.both(lambda d: sweep(spline([a, (a + b) / 2 + [0, .10, 0], b], HI(d, 40, 3)), np.linspace(.026, .010, HI(d, 40, 3)), HI(d, 10, 3), caps=False), "sailwood", cage=.02, dens=.6); fl = polar(150, .22, WET + .04); st.lo(sweep([b, fl], .007, 3, caps=False), "wart", cage=.01, dens=.3); st.hi(sweep([b, fl], .007, 6), "wart"); st.both(lambda d: ball(.055, HI(d, 24, 5), HI(d, 14, 3)).move(*fl), "bloom", cage=.02, dens=1.0)
    ladder(st, polar(dg, 2.02, -.10), polar(dg, 1.66, 2.54))
    # The pipe and the barrel.
    pg = 58; path = [polar(pg, 1.30, 2.40), polar(pg, 1.70, 2.44), polar(pg, 1.74, 2.12), polar(pg, 1.30, 1.45), polar(pg, 1.27, .86)]; st.both(lambda d: sweep(spline(path, 60) if d else path, .060, HI(d, 20, 4), caps=False), "copper", cage=.05, dens=.8); st.hi(join(*[sweep([p + d_ * -.02, p + d_ * .02], .072, 20) for p, d_ in ((path[2] + [-.05, -.10, -.03], unit(path[3] - path[2])), (path[4] + [0, .28, 0], np.array([0, 1., 0])))]), "brass")
    c = polar(pg, 1.30, -.08); pr = [(.27, 0), (.35, .38), (.28, .76), (.24, .68), (0, .68)]
    def cask(d):
        g = lathe(pr if not d else [*spline([(.27, 0, 0), (.33, .18, 0), (.35, .38, 0), (.33, .58, 0), (.28, .76, 0)], 40)[:, :2], (.24, .76), (.24, .60)], HI(d, 220, 7))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU * 14 % 1; g = push(g, -.014 * np.exp(-(np.minimum(a, 1 - a) / .05) ** 2) * (np.hypot(g.v[:, 0], g.v[:, 2]) > .25))
        return g.move(*c)
    first = count(st); st.both(cask, "barrelwood", cage=.10, dens=.85); st.hi(join(*[lathe([(r, y - .03), (r + .014, y - .025), (r + .014, y + .025), (r, y + .03)], 60) for r, y in ((.300, .12), (.346, .30), (.346, .48), (.305, .65))]).move(*c), "iron"); st.hi(lathe([(.25, .69), (0, .692)], 40).move(*c), "roofwater"); aside(st, first)
    round_door(st, M, "doorochre", .42, .50); hang_lamp(st, after(M.on(-34, 1.04, .0), T(0, (0, .10, .20)))); first = count(st); round_window(st, .185); repeat(st, first, [M.on(26, 1.22, .02), M.on(-82, .84, .02), M.on(186, .80, .02)])
    # A stovepipe goes around the hat.
    s = 168; path = [polar(s, .60, 1.12), polar(s, 1.62, 1.30), polar(s, 1.74, 1.52), polar(s, 1.74, 2.86)]; st.both(lambda d: sweep(spline(path, 60) if d else path, .085, HI(d, 24, 5), caps=False), "iron", cage=.05, dens=.6); st.both(lambda d: lathe([(.19, 0), (.02, .13)] if d else [(.19, 0), (0, .13)], HI(d, 30, 6)).move(*polar(s, 1.74, 2.92)), "iron", cage=.03, dens=.7)
    doorsteps(st, .90, 2, 2); tuft(st, polar(98, 1.02, 0), .34, 9, 98); tuft(st, polar(-112, 1.02, 0), .36, 10, -112)


def burned(st, name):
    """What the fire leaves: a black stem, ribs of the hat like a broken umbrella, one last piece of it."""
    M = SHROOMS[name]; k = int(name[-1]); q = np.random.RandomState(20 + k); y1 = M.stem[-1][1] - .06; r1 = M.stem[-1][0]; n = 12; tooth = q.uniform(.05, .52, n); tooth[::2] *= .35
    def crown(d):
        m = HI(d, 12, 1); N = n * m; t = np.arange(N) / m; i = np.floor(t).astype(int); f = t - i; h = tooth[i % n] * (1 - f) + tooth[(i + 1) % n] * f; h = h + (noise(np.stack([t * 2, t * 0, t * 0], 1), 2, k) * .06 if d else 0); a = t / n * TAU; ring = lambda r, y: np.stack([np.sin(a) * r, np.broadcast_to(y, N), np.cos(a) * r], 1); return Geo(np.concatenate([ring(r1 + .02, y1 - .12), ring(r1 * 1.05, y1 + h)] + ([ring(r1 * .93, y1 + h), ring(r1 * .9, y1 - .12)] if d else [])), grid(N, 3 if d else 1, True), [(0, N)])
    st.both(crown, "char", cage=.07, dens=.6); st.hi(lathe([(r1, y1 - .04), (0, y1 - .02)], 40), "char"); st.lo(Geo([polar(i * 45, r1, y1 - .04) for i in range(8)], [tuple(range(8))], [(0, 1)]), "char", cage=.05, dens=.5)
    R = M.hat[1][0]; Y = max(h for _, h in M.hat)
    for i in range(6): a = i * 60 + q.uniform(-14, 14); e = q.uniform(.45, 1.0); charred(st, spline([polar(a, r1 * .8, y1 - .08), polar(a + 3, r1 + (R - r1) * .45 * e, y1 + .12 + .20 * e), polar(a + 6, r1 + (R - r1) * .85 * e, y1 + .18 + .52 * e)], 20), .046, 2)
    a0 = 200 + 40 * k; f = lambda u, v: np.stack([np.sin(np.radians(a0 + u * 74)) * (R * (1.0 - .52 * v)), y1 - .02 + min(.6, (Y - y1) * .80) * np.sin(v * 1.5) - .09 * np.abs(np.sin(u * 9)) * (1 - v), np.cos(np.radians(a0 + u * 74)) * (R * (1.0 - .52 * v))], 1); first = count(st); st.both(lambda d: (lambda g: push(g, fbm(g.v, 6, 3, k) * .03) if d else g)(upward(surf(f, HI(d, 60, 4), HI(d, 40, 2)))), "char", cage=.10, dens=.5); aside(st, first)
    A = M.on(0, .50, .05); rr = lambda m: [(math.cos(a) * .43, math.sin(a) * .43) for a in np.arange(m) / m * TAU - math.pi / 2]; st.hi(moved(prism(rr(40), .02), A), "char"); st.lo(moved(_flat(rr(9), .02), A), "char", cage=.03, dens=.5)


def far(st, name):
    """Seen from more than 25 m, painted from the detailed forms of the same model."""
    lo = lambda g, m, cage=.12, dens=.40: st.lo(g, m, cage=cage, dens=dens * (.95 if name == "mill" else .68)); quad = lambda w, h: Geo([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], [(0, 1)])
    if name == "mill":
        lo(lathe([(float(wide(y)), y) for y in (.3, 2.2, 4.3, 5.95)], 10).warp(bent), "millplaster", .16, .42); lo(lathe([(2.02, -.7), (2.0, .15), (1.60, .66)], 10), "millstone", .10); x, z = sway_(GAL); ri = float(wide(GAL)) - .1
        lo(lathe([(ri, GAL - .13), (GAL_R, GAL - .10), (GAL_R, GAL), (ri, GAL)], 14).move(x * .6, 0, z * .6), "deckwood", .10)
        for i in range(9): t = (rot("y", i * 40 + 20), np.array([x * .8, 0, z * .8])); lo(moved(sweep([(0, GAL - 1.30, float(wide(GAL - 1.3)) - .05), (0, GAL - .10, 2.30)], .085, 3, caps=False), t), "beam", .07, .5)
        first = count(st); P = lambda a, h: polar(a, GAL_R - .10, GAL + h) + [x * .6, 0, z * .6]; [st.hi(loop([P(a, h - .04 * abs(math.sin(RAD((a - 15) * 6)))) for a in np.arange(120) * 3], r, 8), m) for h, r, m in ((.64, .050, "beam"), (.34, .034, "rope"))]; [st.hi(sweep([P(i * 30 + 15, -.02), P(i * 30 + 15, .70)], .055, 8), "beam") for i in range(12)]
        w = np.arange(13) * 30.0; st.lo(Geo([P(a, h) for h in (-.02, .72) for a in w], [(i, i + 1, i + 14, i + 13) for i in range(12)], [(0, 13)]), "railcut", cage=.08, dens=.62); aside(st, first)
        lo(moved(quad(1.4, 1.4), on_mill(-6, 1.02, .10)), "doorred", .20, .7); B = on_mill(-6, 1.98); lo(moved(upward(Geo([(-.95, 0, .02), (0, .45, .02), (.95, 0, .02), (-.95, 0, .80), (0, .45, .80), (.95, 0, .80)], [(0, 3, 4, 1), (1, 4, 5, 2)], [])), B), "tealshingle", .24, .6)
        for d_, y in ((47, 2.26), (-40, 3.33), (8, 5.29), (150, 2.91), (222, 5.2)): lo(moved(quad(.42, .60), on_mill(d_, y, .05)), "pane", .08, .8)
        for d_, r, y, tip, roll, turn in ((-36, 2.20, -.08, -10, 0, 20), (-49, 2.26, -.10, -8, 7, -40), (-63, 2.30, -.12, -12, -5, 80)): lo(moved(lathe([(.26, 0), (.27, .32), (.07, .58)], 5), (rot("y", d_) @ rot("x", tip) @ rot("z", roll) @ rot("y", turn) * 1.12, polar(d_, r, y))), "sack", .10, .5)
        c = polar(-74, GAL_R + .10) + [.05, 0, 0]; lo(sweep([polar(-74, 1.30, GAL + 1.05), c + [0, GAL + 1.16, 0]], .09, 3, caps=False), "beam", .05); lo(sweep([c + [0, GAL + 1.0, 0], c + [0, 2.7, 0]], .026, 3, caps=False), "rope", .03); lo(lathe([(.0, 0), (.27, .12), (.24, .40), (.05, .60)], 5).move(*(c + [0, 2.10, 0])), "sack", .08, .5)
        return
    M = SHROOMS[name]; k = int(name[-1]); h = M.hat; stem, gill, hat = (("stembun", "sponge", "hatbun"), ("stemplum", "gillplum", "hatplum"), ("stemmilk", "gillmilk", "hatmilk"))[k]; S = M.stem
    lo(lathe([(S[0][0], -.20), (S[2][0], S[2][1]), (S[-1][0], S[-1][1] + .05)], 6), stem, .14, .5); lo(lathe([M.gill[0], M.gill[-1]], 8).warp(M.warp), gill, .14); rows = ((0, 1, 3, 5, 7), (0, 1, 3, 5, 8), (0, 1, 3, 4, 6))[k]; lo(lathe([h[i] for i in rows], 8).warp(M.warp), hat, .24, .55)
    lo(moved(quad(.30, .30), M.on(0, .55, .10)), "pane", .10, .6); lo(moved(quad(.94, .94), M.on(0, .50, .08)), ("doorgreen", "doorteal", "doorochre")[k], .14, .6)
    for d_, y in (((53, .80), (-74, .84), (182, .84)), ((58, .80), (-56, .92), (172, .74)), ((26, 1.22), (-82, .84), (186, .80)))[k]: lo(moved(quad(.38, .38), M.on(d_, y, .06)), "pane", .10, .8)
    if k == 0: D = after((rot("y", -24), M.skin(-24, .40)[0] + polar(-24, -.10, -.14)), T(0)); lo(moved(upward(Geo([(-.39, .24, -.4), (0, .67, -.4), (.39, .24, -.4), (-.39, .24, .32), (0, .67, .32), (.39, .24, .32)], [(0, 3, 4, 1), (1, 4, 5, 2)], [])), D), "tealshingle", .08); lo(moved(Geo([(-.25, .0, .21), (.25, .0, .21), (.25, .34, .21), (0, .58, .21), (-.25, .34, .21)], [(0, 1, 2, 3, 4)], [(0, 1)]), D), "creamwall", .06); p = M.skin(150, .52)[0]; lo(lathe([(.22, -.2), (.20, .75)], 4).move(*p), "trimstone", .08)
    if k == 1: lo(lathe([(.94, 1.12), (.60, 1.40)], 7), "collar", .12); p = M.skin(128, .42)[0]; lo(lathe([(.17, -.2), (.15, .70)], 4).move(*p), "trimstone", .08)
    if k == 2: lo(Geo([polar(i * 60, 1.08, WET) for i in range(6)], [tuple(range(6))], [(0, 1)]), "roofwater", .14, .5); K = (rot("y", -52), polar(-52, 1.24, 2.55)); lo(moved(upward(Geo([(-.5, 0, -.35), (.5, 0, -.35), (.5, 0, .43), (-.5, 0, .43)], [(0, 1, 2, 3)], [(0, 1)])), K), "deckwood", .06); lo(sweep([polar(168, 1.74, 1.4), polar(168, 1.74, 3.0)], .09, 3, caps=False), "iron", .05)


# ------------------------------------------------------------------ the puffball

PUFF = .50
def puff_r(p):
    """The round skin, a little like a pear that stands on its head."""
    d = p / np.linalg.norm(p, axis=1)[:, None]; return PUFF * (1 + .05 * d[:, 1] - .05 * smoothstep(.2, 1, -d[:, 1]))[:, None] * np.array([1, .93, 1]) * d
EYE_P = lambda s: (np.array([s * .185, .125, .405]), .115)
def puffball(st):
    """A round mushroom with a big nose. The hole in its head is where the leaves come out when it sneezes."""
    st.bone("nose", (0, -.015, .44)); st.bone("mouth", (0, -.20, .43)); st.bone("crown", (0, .44, 0))
    for s, n in ((-1, "L"), (1, "R")): p, r = EYE_P(s); st.bone("lid" + n, p)
    def body(d):
        g = ico(1, 7) if d else ball(1, 20, 10); g = Geo(puff_r(g.v), g.f, g.seams); r = np.hypot(g.v[:, 0], g.v[:, 2]); g.v[:, 1] -= .10 * np.exp(-(r / .10) ** 2) * (g.v[:, 1] > 0)
        if d:
            q = np.random.RandomState(3); s = q.normal(size=(330, 3)); s = s / np.linalg.norm(s, axis=1)[:, None]; f, s2, _ = cells(g.v / np.linalg.norm(g.v, axis=1)[:, None], s); up = smoothstep(-.35, .30, g.v[:, 1]); face = np.exp(-(((g.v[:, 0]) / .30) ** 2 + ((g.v[:, 1] + .02) / .26) ** 2) ** 2) * (g.v[:, 2] > 0); g = push(g, .024 * smoothstep(.10, .0, f) * (.25 + .75 * up) * (1 - face) + fbm(g.v, 4, 3, 3) * .010)
        return g
    st.both(body, "puffskin", cage=.05, dens=1.0, smooth=True)
    def lips(d): g = lathe([(.115, .40), (.150, .455), (.125, .50), (.085, .47), (.060, .38)] if d else [(.150, .42), (.125, .505), (.055, .37)], HI(d, 160, 9)); g = _fine(g, .02) if d else g; a = np.arctan2(g.v[:, 0], g.v[:, 2]); g.v[:, 1] += (.020 * np.sin(a * 5) + .012 * np.sin(a * 8 + 1)) * smoothstep(.42, .50, g.v[:, 1]); return g
    st.both(lips, "pufflip", cage=.03, dens=1.3, bone="crown")
    # Root with three curled threads.
    st.both(lambda d: lathe([(.0, -.60), (.05, -.58), (.10, -.50), (.17, -.42), (.24, -.36)] if d else [(0, -.60), (.10, -.50), (.24, -.36)], HI(d, 60, 7)), "pufflip", cage=.03, dens=.8)
    for i, (a, L) in enumerate(((10, .24), (130, .30), (250, .22))): w = spline([polar(a, .05, -.54), polar(a, .13, -.60 - L * .4), polar(a + 30, .10, -.58 - L), polar(a + 80, .02, -.56 - L * 1.1)], 40); st.hi(sweep(w, np.linspace(.024, .006, 40), 10), "pufflip"); st.lo(sweep(w[[0, 13, 26, 39]], [.026, .022, .016, .006], 3, caps=False), "pufflip", cage=.02, dens=.8)
    # The nose: large, red from the cold, with two nostrils.
    def nose(d):
        g = ball(1, HI(d, 90, 10), HI(d, 60, 7)).scale(.165, .140, .145)
        if d:
            for s in (-1, 1): c = np.linalg.norm((g.v - [s * .062, -.060, .115]) / [.040, .034, .05], axis=1); g = Geo(g.v * (1 - .22 * np.exp(-c ** 4))[:, None], g.f, g.seams)
        return g.move(0, -.015, .525)
    st.both(nose, "nosered", cage=.03, dens=1.9, bone="nose", smooth=True); st.hi(join(*[ball(1, 20, 12).scale(.024, .019, .02).move(s * .060, -.073, .628) for s in (-1, 1)]), "nostril")
    st.both(lambda d: ball(1, HI(d, 40, 8), HI(d, 24, 4)).scale(.070, .038, .040).move(0, -.215, .445), "mouthdark", cage=.02, dens=1.3, bone="mouth")
    for s, n in ((-1, "L"), (1, "R")):
        p, r = EYE_P(s); st.both(lambda d: ball(r, HI(d, 48, 10), HI(d, 30, 6)).rot("x", 90).move(*p), "puffeye", cage=.02, dens=1.8)
        shell = lambda d: Geo(*(lambda g: (g.v, [f for f in g.f if g.v[list(f)].mean(0)[1] > -.004], []))(ball(r * 1.10, HI(d, 60, 10), HI(d, 40, 6)))).rot("x", -34).rot("z", -s * 9).move(*p)
        st.both(shell, "pufflid", cage=.02, dens=1.1, bone="lid" + n)
    # One leaf has landed on it.
    first = count(st); f, r_ = LEAF["maple"]; t = after(frame((-.15, .455, .20), unit([-.25, .75, .72])), T(0, (0, -.12, .035), size=.34, roll=24)); st.hi(moved(f, t), "vineleaf", 70); st.hi(moved(r_, t), "vineleafrib"); st.lo(moved(Geo([(-.62, -.3, -.02), (.62, -.3, -.02), (.62, 1.0, -.10), (-.62, 1.0, -.10)], [(0, 1, 2, 3)], [(0, 1)]), t), "vineleaf", cage=.06, dens=1.0); aside(st, first)


# ------------------------------------------------------------------ the gallery high on the mill

ED, RAIL, LAND, BAYS = 13.4, 13.18, 2.2 - .72 * 1.6, 28          # as in src/scene/cave/gallery.ts: edge of the floor, middle of the rail, foot of the large cap
def gallery(st):
    """All wood and stone of the gallery: the tower that goes down into the mist, struts, a kerb around the slot, the rail with ropes, seven masts with flags. The boards themselves are drawn by the scene, because the shadows of the sails run over them."""
    q = np.random.RandomState(14); T_ = [(3.2, -13), (2.6, -6), (2.05, -1.0), (1.88, 0), (1.80, LAND - .12)]; R_ = lambda y: np.interp(y, [b for _, b in T_], [a for a, _ in T_]); turns = [(rot("y", i * 90), np.zeros(3)) for i in range(4)]
    # A quarter of the tower, four times.
    def wall(y0, y1, nv):
        def f(d):
            g = facing(surf(lambda u, v: np.stack([np.sin((u - .5) * math.pi / 2) * R_(y0 + v * (y1 - y0)), y0 + v * (y1 - y0), np.cos((u - .5) * math.pi / 2) * R_(y0 + v * (y1 - y0))], 1), HI(d, 160, 4), HI(d, 160, nv)), 3, (0, 0, 1))
            return push(g, fbm(g.v, 1.4, 3, 4) * .04 - .10 * smoothstep(.16, .22, fbm(g.v, .8, 3, 12))) if d else g
        return f
    first = count(st); st.both(wall(-3.6, LAND - .12, 2), "gallplaster", cage=.12, dens=.34); st.hi(facing(surf(lambda u, v: np.stack([np.sin((u - .5) * 1.7) * (R_(-3.8 + v * 5) - .05), -3.8 + v * 5, np.cos((u - .5) * 1.7) * (R_(-3.8 + v * 5) - .05)], 1), 80, 80), 3, (0, 0, 1)), "millstone")
    for y, s in ((.50, 1.35), (-2.7, 1.5)): t = (np.eye(3) * s, np.array([0, y, float(R_(y)) + .02])); V = Via2(st, t); rr = lambda r, n: [(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU]; V.hi(prism(rr(.2, 32), .02), "pane"); V.lo(_flat(rr(.2, 7), .02), "pane", cage=.06, dens=.8); V.hi(frame_ring(rr(.2, 40), .07, .10, -.06, True, .014), "beam"); V.lo(rim_lo(rr(.2, 7), .07, .10, -.03), "beam", cage=.05, dens=.6); V.hi(join(bevel(box(.025, .4, .035), .005, 2), bevel(box(.4, .025, .035), .005, 2)).move(0, 0, .015), "beam")
    repeat(st, first, turns); first = count(st); st.lo(wall(-13, -3.6, 2)(False), "gallplaster", cage=.12, dens=.09); st.hi(wall(-13, -3.6, 2)(True), "gallplaster"); repeat(st, first, turns)
    first = count(st); arc = lambda pr, d, n, a=90: facing(surf(lambda u, v: (lambda p: np.stack([np.sin(np.radians((u - .5) * a)) * p[:, 0], p[:, 1], np.cos(np.radians((u - .5) * a)) * p[:, 0]], 1))(np.array(pr)[np.clip(np.round(v * (len(pr) - 1)).astype(int), 0, len(pr) - 1)]), HI(d, 60, n), 0, vs=np.linspace(0, 1, len(pr))), 0, (0, 0, 1))
    collar = [(1.78, LAND - .24), (2.03, LAND - .20), (2.07, LAND - .03), (1.80, LAND)]; st.hi(arc(fillet(collar, .03, 4), True, 4), "beam"); st.lo(arc(collar, False, 4), "beam", cage=.05, dens=.45); st.both(lambda d: arc([(1.86, -.10), (2.04, -.06), (2.04, .10), (1.84, .13)], d, 4), "beam", cage=.05, dens=.45); repeat(st, first, turns)
    first = count(st); rib = [polar(45, float(R_(y)) + .03, y) for y in (-9.0, -4.5, -1.0, LAND - .16)]; st.hi(join(*[_beam(rib[i], rib[i + 1], .17, .15, seed=i) for i in range(3)]), "beam"); st.lo(sweep(rib, .105, 4, caps=False), "beam", cage=.05, dens=.32); repeat(st, first, turns)
    first = count(st); a, b = polar(0, 2.12, -2.55), polar(0, 4.62, -.30); st.hi(_beam(a, b, .20, .18, seed=3), "beam"); st.lo(sweep([a, b], .13, 4, caps=False), "beam", cage=.05, dens=.45); repeat(st, first, [(rot("y", i * 30 + 15), np.zeros(3)) for i in range(12)])
    # The kerb, red and gold blocks, so that nobody walks into the slot.
    first = count(st); S = 4.0; pr = [(S - .02, -.34), (S - .06, .17), (S + .16, .17), (S + .20, .0)]; st.hi(arc(fillet(pr, .03, 3), True, 2, 30), "deckwood"); st.lo(facing(arc(pr, False, 2, 30), 2, (0, 1, 0)), "deckwood", cage=.10, dens=.6)
    for i, s in enumerate((-7.5, 7.5)): st.hi(soft_box(.62, .16, .31, .035, True, 3, .06, .014, i).move(0, .15, S + .07).rot("y", s), "postred" if i else "goldpaint")
    repeat(st, first, [(rot("y", i * 30), np.zeros(3)) for i in range(12)])
    # One bay of the rail: a post, a bar that hands have made smooth, ropes, the edge of the floor.
    step = 360 / BAYS; bays = [(rot("y", i * step), np.zeros(3)) for i in range(BAYS)]; first = count(st); st.hi(push(_fine(bevel(box(.17, 1.16, .17), .025, 3), .06), lambda p: fbm(p, 4, 2, 3) * .014).move(0, .58, RAIL), "beam"); st.lo(sweep([(0, -.02, RAIL), (0, 1.14, RAIL)], .115, 4, caps=False).rot("y", 45).move(*(np.array([0, 0, RAIL]) - rot("y", 45) @ np.array([0, 0, RAIL]))), "beam", cage=.05, dens=.60)
    st.both(lambda d: ball(.135, HI(d, 40, 4), HI(d, 24, 2)).move(0, 1.22, RAIL), "goldpaint", cage=.03, dens=.7); p0, p1 = polar(0, RAIL, 1.02), polar(step, RAIL, 1.02); st.hi(_beam(p0, p1, .13, .10, side=False, seed=6), "deckwood"); st.lo(sweep([p0, p1], .078, 3, caps=False), "deckwood", cage=.05, dens=.62)
    e = [(ED - .55, .035), (ED + .10, .035), (ED + .10, -.42)]; bow = lambda d: facing(surf(lambda u, v: (lambda p: np.stack([np.sin(np.radians(u * step)) * p[:, 0], p[:, 1], np.cos(np.radians(u * step)) * p[:, 0]], 1))(np.array(e)[np.round(v * 2).astype(int)]), HI(d, 30, 1), 0, vs=(0, .5, 1)), 0, (0, 1, 0)); st.hi(push(_fine(bow(True), .12), lambda p: fbm(p, 2.4, 3, 9) * .02), "beam"); st.lo(bow(False), "beam", cage=.05, dens=.45)
    repeat(st, first, bays); first = count(st); mid = lambda k, y: p0 * (1 - k) + p1 * k + [0, y - 1.02, 0]
    for a, b in ((.05, .95), (.95, .05)): st.hi(rope(slack(mid(.02, a), mid(.98, b), .05 if a < b else .03), .026, True), "rope")
    st.hi(rope(slack(mid(.0, .52), mid(1.0, .52), .06), .030, True), "rope"); st.hi(rope(loop([mid(.5, .47) + np.array([math.cos(a) * .05, math.sin(a) * .05, 0]) for a in np.arange(12) / 12 * TAU], .01, 3).v[::3], .018, True), "rope"); cut_sheet(st, "ropenet", [mid(.0, .0), mid(1.0, .0), mid(1.0, .98), mid(.0, .98)], .85, .12); repeat(st, first, bays)
    # Seven masts, and a line of small flags from one to the next.
    first = count(st); st.both(lambda d: sweep([(0, 0, RAIL), (.01, 1.4, RAIL), (0, 2.72, RAIL)] if d else [(0, 0, RAIL), (0, 2.72, RAIL)], HI(d, .085, .10), HI(d, 24, 4), caps=False), "beam", cage=.04, dens=.5); st.both(lambda d: ball(.15, HI(d, 40, 5), HI(d, 24, 3)).move(0, 2.78, RAIL), "goldpaint", cage=.03, dens=.7); sev = [(rot("y", i * 360 / 7), np.zeros(3)) for i in range(7)]; repeat(st, first, sev)
    first = count(st); hang = lambda k: polar(k * 360 / 7, RAIL, 2.6 - 2.6 * k * (1 - k)); st.hi(rope(np.array([hang(k) for k in np.linspace(0, 1, 60)]), .020, True, per=120), "rope")
    for i in range(12): k = (i + .5) / 12; p = hang(k); s = unit(hang(k + .02) - hang(k - .02)); w = .20; g = facing(surf(lambda u, v: p + np.outer((u - .5) * 2 * w * (1 - v * .96), s) + np.outer(v * .44, [0, -1, 0]) + np.outer(.03 * np.sin(v * 4 + i), unit(p * [1, 0, 1])), 12, 16), 0, -p * [1, 0, 1]); st.hi(g, ("patchred", "sailcream", "patchteal", "patchochre")[i % 4])
    st.lo(facing(surf(lambda u, v: np.array([hang(k) + [0, .05 - .53 * w_, 0] for k, w_ in zip(u, v)]), 7, 1), 0, -hang(.5) * [1, 0, 1]), "bunting", cage=.10, dens=.62); repeat(st, first, sev)


def barrel_(st):
    """The rain barrel, 1 is its radius. The water in it is drawn by the scene at 1.07 m."""
    pr = [(.84, 0), (1.02, .50), (1.00, .82), (.88, 1.22), (.79, 1.22), (.80, .98)]
    def f(d):
        g = lathe(pr if not d else [*spline([(.84, 0, 0), (.97, .28, 0), (1.02, .58, 0), (.98, .90, 0), (.88, 1.22, 0)], 60)[:, :2], (.79, 1.22), (.80, .98)], HI(d, 340, 12))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU * 18; i = np.floor(a); k = a % 1; g = push(g, -.035 * np.exp(-(np.minimum(k, 1 - k) / .05) ** 2) + .012 * np.sin(i * 12.9)); y = g.v[:, 1]; g.v[:, 1] += (y > 1.15) * .03 * np.sin(i * 7.7)
        return g
    st.both(f, "barrelwood", cage=.07, dens=.66, smooth=False, hard=60); st.hi(join(*[lathe([(r, y - .065), (r + .028, y - .055), (r + .028, y + .055), (r, y + .065)], 90) for r, y in ((.905, .16), (1.005, .42), (1.005, .78), (.925, 1.06))]), "iron"); q = np.random.RandomState(3)
    st.hi(join(*[ball(.025, 10, 6).move(*polar(20 + i * 90, 1.03, y)) for i, y in enumerate((.42, .78, .42, .78))]), "brass")
    for i in range(7): a = q.uniform(120, 260); g = ball(1, 40, 20).scale(q.uniform(.16, .30), q.uniform(.08, .16), .05); st.hi(moved(push(g, fbm(g.v, 9, 3, i) * .03), frame(polar(a, 1.0, q.uniform(.02, .3)), polar(a, 1))), "moss")
    # A ladle hangs over the rim.
    L = after((rot("y", 28), polar(28, .90, 1.22)), T(0)); w = [(0, -.45, .17), (0, -.05, .15), (0, .06, .06), (0, .02, -.03)]; st.both(lambda d: moved(sweep(spline(w, 30) if d else w, HI(d, .020, .026), HI(d, 10, 3), caps=False), L), "brass", cage=.02, dens=.7); st.both(lambda d: moved(ball(.11, HI(d, 30, 6), HI(d, 20, 3), .8).move(0, -.50, .19), L), "brass", cage=.02, dens=.7)


# ------------------------------------------------------------------ small things of the wood

def plank_(st):
    """A foot bridge of planks, 3 m long along z, with a rope on each side."""
    q = np.random.RandomState(8); H = lambda z: .34 * (1 - (z / 1.6) ** 2); n = 17
    st.hi(join(*[(lambda z: soft_box(1.10 + q.uniform(-.09, .09), .065, .165, .014, True, 3, .06, .012, i).rot("y", q.uniform(-3, 3)).rot("x", math.degrees(math.atan(.425 * z / 1.6))).move(q.uniform(-.03, .03), H(z) + q.uniform(0, .010), z))(-1.46 + i * 2.92 / (n - 1)) for i in range(n)]), "deckwood"); st.hi(join(*[_fine(sweep([(x, H(z) - .09, z) for z in np.linspace(-1.55, 1.55, 24)], .065, 8), .1) for x in (-.38, .38)]), "beam")
    zs = (-1.54, -.8, 0, .8, 1.54); pr = [(-.55, -.13), (.55, -.13), (.55, .04), (-.55, .04)]; v = [(x, H(z) + y, z) for z in zs for x, y in pr]; st.lo(Geo(v, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(4) for j in (1, 2, 3)] + [(0, 3, 2, 1), (16, 17, 18, 19)], []), "deckwood", cage=.07, dens=.75)
    st.los[-1].geo = (lambda g: g if normals_of_face(g, g.f[1])[1] > 0 else g.flip())(st.los[-1].geo); first = count(st); st.hi(push(_fine(sweep([(0, -.35, 0), (.02, .80, 0)], .055, 16), .05), lambda p: fbm(p, 5, 2, 3) * .012), "beam"); st.lo(sweep([(0, -.35, 0), (.02, .80, 0)], .062, 4), "beam", cage=.03, dens=.7); P = [(x * .56, H(z) - .02, z) for x in (-1, 1) for z in (-1.42, 1.42)]; repeat(st, first, [(rot("z", (-1 if x > 0 else 1) * 5) @ rot("y", i * 50), np.array([x, y, z])) for i, (x, y, z) in enumerate(P)])
    first = count(st); ln = slack((.60, H(1.42) + .70, -1.42), (.60, H(1.42) + .70, 1.42), .14); st.hi(rope(ln, .026, True), "rope"); st.lo(sweep(resample(ln, 5), .028, 3, caps=False), "rope", cage=.02, dens=.7); repeat(st, first, [(np.eye(3), np.zeros(3)), (np.diag([-1., 1, 1]), np.zeros(3))])
    PN = [(np.array([q.uniform(-.45, .45), H(z) + .05, z]), np.array([0, 1., 0])) for z in q.uniform(-1.3, 1.3, 7)]; scatter(st, "vineleaf", np.array([p for p, _ in PN]), q.normal(size=(7, 3)), np.array([n_ for _, n_ in PN]), .20, ("maple", "oak"), seed=2)


def lantern_(st):
    """A lamp on a bent stick, as high as a pile. It hangs at x .28."""
    w = [(-.02, -.25, 0), (.02, .55, .02), (-.02, 1.16, 0), (.10, 1.27, 0), (.28, 1.20, 0)]; st.both(lambda d: (lambda g: push(g, fbm(g.v, 7, 2, 2) * .010) if d else g)(sweep(spline(w, 90) if d else w, np.linspace(.036, .022, HI(d, 90, 5)), HI(d, 18, 4), up=(0, 0, 1))), "beam", cage=.03, dens=.8)
    C = T(0, (.28, 1.20, 0)); st.hi(moved(sweep([(0, .0, 0), (0, -.08, 0)], .010, 8), C), "iron"); st.both(lambda d: moved(lathe([(0, -.10), (.10, -.15), (.125, -.24), (.105, -.36), (0, -.38)] if d else [(.09, -.14), (.125, -.24), (.09, -.38)], HI(d, 40, 7)), C), "lampglass", cage=.03, dens=1.2); st.both(lambda d: moved(lathe([(0, -.05), (.05, -.06), (.17, -.15), (.16, -.17), (0, -.13)] if d else [(.18, -.165), (0, -.04)], HI(d, 40, 7)), C), "tealtin", cage=.03, dens=1.1)
    st.both(lambda d: moved(lathe([(0, -.42), (.11, -.41), (.12, -.37), (0, -.36)] if d else [(.09, -.425), (.125, -.37), (0, -.36)], HI(d, 40, 7)), C), "tealtin", cage=.03, dens=.9); st.hi(moved(join(*[sweep([polar(a, .100, -.15), polar(a, .134, -.24), polar(a, .108, -.38)], .009, 8) for a in range(0, 360, 60)]), C), "iron"); st.hi(join(*[loop([(math.sin(a) * .045 + .008, .60 + .02 * i, math.cos(a) * .045 + .01) for a in np.arange(24) / 24 * TAU], .012, 8) for i in range(4)]), "rope")


def rake_(st):
    """A leaf rake with a wide fan. It stands on its teeth and leans to -z."""
    a, b = np.array([0, .42, -.12]), np.array([0, 1.52, -.46]); st.both(lambda d: sweep([a - [0, .12, -.04], (a + b) / 2 + [.012, 0, 0], b], HI(d, .027, .030), HI(d, 16, 4), up=(1, 0, 0)), "sailwood", cage=.02, dens=.9); st.hi(join(*[loop([a + [math.sin(t) * .034, .05 * i - .06, math.cos(t) * .034] for t in np.arange(20) / 20 * TAU], .011, 8) for i in range(4)]), "postred")
    first = count(st); fan = lambda u, v: np.stack([(u - .5) * (.10 + .60 * v), .44 - .40 * v - .05 * np.maximum(v - .85, 0) * 6, -.12 + .13 * v + .30 * np.maximum(v - .80, 0)], 1)
    for i in range(11): u = (i + .5) / 11; v = np.linspace(0, 1, 30); st.hi(sweep(fan(np.full(30, u), v), np.linspace(.012, .015, 30), 8, up=(1, 0, 0)), "goldpaint" if i % 2 else "sailwood")
    for v in (.42, .72): st.hi(sweep(fan(np.linspace(-.02, 1.02, 20), np.full(20, v)) + [0, 0, .012], .013, 8), "postred")
    g = facing(surf(lambda u, v: fan(-.06 + 1.12 * u, v * 1.05), 1, 2, vs=(0, .8, 1)), 0, (0, 0, 1)); st.lo(g, "rakefan", cage=.05, dens=1.5); aside(st, first)


def basket_(st):
    """A basket full of chestnuts and small mushrooms."""
    pr = [(.17, 0), (.25, .16), (.29, .30)]
    def f(d):
        g = lathe([(.17, 0), (.22, .08), (.25, .16), (.275, .24), (.29, .30), (.265, .31), (.25, .24)], 260) if d else lathe(pr, 9)
        if d: g = _fine(g, .012); a = np.arctan2(g.v[:, 0], g.v[:, 2]); row = np.floor(g.v[:, 1] / .034); g = push(g, .012 * np.sin(a * 16 + math.pi * (row % 2)) + .010 * np.sin((g.v[:, 1] / .034 % 1) * math.pi) - .008)
        return g
    st.both(f, "wicker", cage=.05, dens=1.1); st.both(lambda d: sweep(spline([(-.28, .28, 0), (-.22, .54, 0), (0, .64, .02), (.22, .54, 0), (.28, .28, 0)], HI(d, 40, 5)), HI(d, .020, .024), HI(d, 12, 3), up=(0, 0, 1), caps=False), "wicker", cage=.02, dens=1.0); q = np.random.RandomState(2)
    for i in range(24): a, r = i * 137.5, .23 * math.sqrt((i + .5) / 24); c = polar(a, r, .32 + .07 * (1 - r / .23) + q.uniform(0, .02)); s = q.uniform(.055, .07); st.hi(ball(s, 20, 12, .85).move(*c) if i % 3 else lathe(spline([(.02, -.05, 0), (.028, .0, 0), (.075, .01, 0), (.05, .05, 0), (0, .065, 0)], 20)[:, :2].tolist(), 24).rot("x", q.uniform(-40, 40)).rot("z", q.uniform(-40, 40)).move(*c), "nut" if i % 3 else ("bloom" if i % 2 else "wart"))
    st.lo(lathe([(.275, .30), (.15, .41), (0, .45)], 8), "nut", cage=.08, dens=1.1); first = count(st); one_leaf(st, "vineleaf", "maple", [lie(polar(40, .25, .41), unit(polar(40, .6, .8)), 200, .30), lie(polar(230, .20, .43), unit(polar(230, .4, .9)), 20, .26)], .9)


def kite_(st):
    """A kite with a sleepy sun on it. Its string starts at the origin, its tail has five bows."""
    c = [(0, .60, 0), (.44, .12, -.08), (0, -.62, 0), (-.44, .12, -.08), (0, .12, .06)]; g = Geo(c, [(4, 1, 0), (4, 0, 3), (4, 3, 2), (4, 2, 1)], [(0, 1)])
    for i, m in enumerate(("patchochre", "patchteal", "patchochre", "patchteal")): st.hi(push(_fine(Geo(g.v[list(g.f[i])], [(0, 1, 2)]), .03), lambda p: fbm(p, 5, 2, 4) * .006), m)
    st.hi(join(sweep([(0, .61, -.02), (0, .12, .045), (0, -.63, -.02)], .012, 8), sweep([(-.45, .12, -.10), (0, .12, .045), (.45, .12, -.10)], .012, 8)), "sailwood"); z = lambda x, y: .068 - .14 * abs(x) / .44 - .06 * abs(y - .12) / .74; ln = lambda pts, r=.013: sweep(spline([(x, y, z(x, y) + .012) for x, y in pts], 24), r, 8); st.hi(join(ln([(-.17, .16), (-.11, .13), (-.05, .16)]), ln([(.05, .16), (.11, .13), (.17, .16)]), ln([(-.09, .02), (0, -.035), (.09, .02)])), "inkpaint"); st.hi(join(*[ball(.036, 16, 8, .3).rot("x", 90).move(s * .19, .06, z(.19, .06) + .005) for s in (-1, 1)]), "bloom")
    st.lo(g, "patchochre", cage=.05, dens=1.0, hard=20); first = count(st); x = lambda y: .10 * math.sin((-.8 - y) / .26 * 1.1); ys = np.linspace(-.60, -2.25, 40); st.hi(sweep([(x(y), y, 0) for y in ys], .010, 8), "rope")
    for i in range(6): y = -.80 - i * .27; st.hi(join(*[facing(surf(lambda u, v: np.stack([x(y) + s * u * .16, y + (v - .5) * (.03 + .15 * u), .02 * np.sin(v * 6 + i)], 1), 8, 8), 0, (0, 0, 1)) for s in (-1, 1)], ball(.028, 12, 8).move(x(y), y, .01)), ("patchred", "patchochre")[i % 2])
    st.lo(facing(surf(lambda u, v: np.stack([np.array([x(-.62 - 1.66 * k) for k in v]) * .6 + (u - .5) * .44, -.62 - 1.66 * v, 0 * u], 1), 1, 4), 0, (0, 0, 1)), "tailcloth", cage=.06, dens=.85); aside(st, first)


def hedgehog_(st):
    """Rolled up and asleep, with one red leaf as a blanket."""
    B = lambda g: g.scale(.40, .315, .45).move(0, .285, -.05)
    def body(d):
        g = B(ball(1, HI(d, 160, 13), HI(d, 100, 7))); 
        if d: g = push(g, noise(g.v, 26, 3) * .012 * smoothstep(.40, .15, g.v[:, 2]) + fbm(g.v, 4, 2, 2) * .008)
        return g
    st.both(body, "furback", cage=.24, dens=1.0, smooth=True); n = 520; i = np.arange(n); y = 1 - (i + .5) / n * 1.45; a = i * 2.39996; r = np.sqrt(np.maximum(0, 1 - y * y)); N = np.stack([np.sin(a) * r, y, np.cos(a) * r], 1); keep_ = N[:, 2] < .52 + .20 * N[:, 1]; N = N[keep_]; P = N * [.40, .315, .45] + [0, .285, -.05]; T__ = np.array([0, .25, -1.]) - N * (N @ np.array([0, .25, -1.]))[:, None]; Y = unit_rows(N * .55 + T__ * .8); q = np.random.RandomState(4); Y = unit_rows(Y + q.normal(size=Y.shape) * .16); X = unit_rows(np.cross(Y, N)); Z = np.cross(X, Y); L = q.uniform(.13, .19, len(N)); quill = sweep([(0, 0, 0), (0, .55, .02), (0, 1, .0)], (.075, .062, .006), 7)
    st.hi(stamp(quill, P - N * .02, X, Y, Z, np.stack([L, L, L], 1)), "quill")
    # Two rows of quills break the outline.
    first = count(st)
    for z0, le in ((-.02, .17), (-.24, .19)):
        k = math.sqrt(1 - ((z0 + .05) / .45) ** 2); f = lambda u, v: (lambda w: np.stack([np.sin(w) * (.40 * k * .96 + v * le * .75), .285 + np.cos(w) * (.315 * k * .96 + v * le * .75), z0 - v * le * .70], 1))((u - .5) * 3.5)
        for u in np.linspace(.03, .97, 23): p, e = f(np.array([u, u + q.uniform(-.010, .010)]), np.array([-.15, q.uniform(.74, .97)])); st.hi(sweep([p, p * .75 + e * .25, p * .35 + e * .65, e], (.034, .031, .018, .003), 7), "quill")
        st.lo(facing(surf(f, 7, 1), 3, (0, .3, 1)), "quillcut", cage=.07, dens=1.25)
    aside(st, first)
    # The face lies on its paws.
    def face(d): g = lathe([(.255, .16), (.235, .28), (.165, .40), (.085, .50), (0, .535)] if not d else spline([(.255, .16, 0), (.235, .28, 0), (.165, .40, 0), (.085, .50, 0), (.0, .535, 0)], 60)[:, :2].tolist(), HI(d, 80, 9)).rot("x", 90).scale(1, .84, 1).move(0, .215, 0); g.v[:, 1] -= .055 * smoothstep(.3, .53, g.v[:, 2]); return push(g, noise(g.v, 24, 5) * .004) if d else g
    st.both(face, "furface", cage=.04, dens=1.5, smooth=True); st.both(lambda d: ball(.052, HI(d, 30, 6), HI(d, 20, 4)).move(0, .180, .555), "nosedark", cage=.02, dens=1.4)
    on = lambda x, y: float(np.interp(math.hypot(x, (y - .19) / .84), [0, .085, .165, .235], [.535, .50, .40, .28])) + .004; eye_ = lambda s: spline([(s * (.105 + dx), .272 + dy, on(s * (.105 + dx), .272 + dy) - .012) for dx, dy in ((-.045, .012), (-.02, -.012), (.018, -.012), (.045, .010))], 20); st.hi(join(*[sweep(eye_(s), .0095, 8) for s in (-1, 1)], *[sweep([eye_(s)[k], eye_(s)[k] + [s * dx, -.028, .010]], .006, 6) for s in (-1, 1) for k, dx in ((10, .0), (18, .016))]), "inkpaint"); st.hi(sweep(spline([(-.05, .128, .475), (-.02, .112, .500), (.02, .112, .500), (.05, .128, .475)], 20), .007, 8), "inkpaint")
    for s in (-1, 1): st.both(lambda d: ball(1, HI(d, 30, 5), HI(d, 20, 3)).scale(.075, .080, .035).rot("y", s * 25).move(s * .185, .395, .215), "furface", cage=.02, dens=1.0)
    st.hi(join(*[ball(1, 24, 14).scale(.05, .032, .065).move(s * .11, .035, .37) for s in (-1, 1)]), "furface"); one_leaf(st, "vineleaf", "maple", [lie((.05, .675, -.08), unit([.16, 1, .24]), 160, .52)], 1.0)
def unit_rows(a): return a / np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None]


def snail_(st):
    """Its house is a brown mushroom hat with a round window."""
    w = [(0, .045, -.36), (0, .065, -.15), (0, .075, .10), (0, .13, .25), (0, .235, .335)]; st.both(lambda d: (lambda g: push(g, noise(g.v, 22, 2) * .006) if d else g)(sweep(spline(w, 60) if d else w, np.interp(np.linspace(0, 1, HI(d, 60, 5)), [0, .3, .6, .8, 1], [.015, .10, .115, .085, .088]), HI(d, 40, 6), up=(0, 1, 0), shape=(lambda a: 1 + .22 * abs(math.sin(a))))), "snailskin", cage=.04, dens=1.2, smooth=True); st.both(lambda d: ball(.098, HI(d, 40, 7), HI(d, 24, 4)).move(0, .245, .35), "snailskin", cage=.03, dens=1.3, smooth=True)
    h = [(.24, .13), (.335, .16), (.35, .24), (.27, .42), (.12, .53), (0, .55)]; tilt = lambda g: g.rot("x", -8).move(0, -.075, -.10); H = lambda d: tilt((lambda g: push(g, fbm(g.v, 5, 3, 2) * .016))(lathe(spline([(a, b, 0) for a, b in h], 90)[:, :2].tolist(), 140)) if d else rings(h[:1] + h[1:], (12, 12, 12, 6, 6, 1))); st.both(H, "snailhat", cage=.05, dens=1.2, smooth=True); q = np.random.RandomState(3)
    for i in range(13): a, t = i * 137.5, .12 + .8 * q.uniform(0, 1); r = .34 * math.cos(t * 1.45); y = .20 + .35 * math.sin(t * 1.5); s = q.uniform(.026, .05); st.hi(tilt(ball(1, 24, 12).scale(s, s, s * .4).rot("x", -90 * t).rot("y", a).move(*polar(a, r, y))), "wart")
    A = (rot("y", 58) @ rot("x", -22), np.array(polar(58, .325, .205)) + [0, .0, -.10]); rr = lambda r, n: [(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU]; st.hi(moved(prism(rr(.055, 24), .02), A), "pane"); st.lo(moved(_flat(rr(.056, 6), .022), A), "pane", cage=.03, dens=1.4); st.hi(moved(frame_ring(rr(.055, 24), .018, .022, -.03, True, .005), A), "beam")
    for s in (-1, 1):
        a, b = np.array([s * .04, .31, .37]), np.array([s * .085, .475, .41]); st.both(lambda d: sweep([a, (a + b) / 2 + [s * .008, 0, 0], b] if d else [a, b], HI(d, .014, .017), HI(d, 12, 3), caps=False), "snailskin", cage=.01, dens=1.0); st.both(lambda d: ball(.038, HI(d, 24, 8), HI(d, 16, 4)).rot("x", 90).move(*b), "snaileye", cage=.01, dens=1.4)
    st.hi(sweep(spline([(-.045, .222, .435), (-.015, .207, .448), (.015, .207, .448), (.045, .222, .435)], 16), .006, 8), "inkpaint")


# ------------------------------------------------------------------ surfaces

def leaves_(name, cols, rib, sway=1, relief=.35, cut=True, dark=.62, soft=.35, deep="#4a1c0c"):
    """cols: the paints of single leaves. Each leaf has one of them, paler or browner at its edge."""
    s = mats.Surface(name, glass=1 if cut else 0, sway=sway); s.cut = cut; s.soft = soft; i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = cols[0]
    for k, col in enumerate(cols[1:], 1): c = s.mix(s.ramp(i, k / len(cols) - .02, k / len(cols) + .02), c, col)
    n = s.noise(9, 4); c = s.mix(s.mul(s.ramp(n, .50, .75), .35), c, s.mix(.5, c, "#5a2410")); c = s.mix(s.mul(s.ramp(s.noise(4, 3), .52, .30), .30), c, s.mix(.5, c, "#ffe9a0")); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), dark), c, s.mix(.72, c, deep)); s.finish(c, .72, n, relief, .006)
    r = mats.Surface(name + "rib", glass=1 if cut else 0, sway=sway); r.cut = cut; r.soft = soft; r.finish(s_mix(r, rib), .7)
def s_mix(r, rib): return r.mix(r.mul(r.sub(1.0, r.cavity(.10)), .5), rib, "#4a1c10")
def bark(name, pale, deep, pit, k):
    s = mats.Surface(name); v = s.stretch(1, .16, 1); g = s.noise(9, 7, v, rough=.65, warp=.4); f = s.noise(3.2, 5, s.stretch(1, 1.0, 1)); c = s.mix(s.ramp(g, .34, .62), deep, pale)
    if k == 0: b = s.noise(2.4, 4, s.stretch(.9, 7.0, .9)); c = s.mix(s.ramp(b, .60, .68), c, pit); c = s.mix(s.mul(s.ramp(s.axis(1), 1.1, -.1), .8), c, s.mix(s.ramp(g, .4, .6), "#2e2422", "#6a5648"))
    else: c = s.mix(s.mul(s.ramp(s.noise(14, 5, v), .55, .68), .8), c, pit)
    moss = s.mul(s.ramp(s.axis(1), 1.5, .0), s.ramp(s.add(f, s.mul(s.normal(0), -.18)), .46, .60)); c = s.mix(s.mul(moss, .85), c, "#76802e"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .6), c, "#1c1214"); s.finish(c, .85, g, .8, .02)
def warm(s, c, at, r0, r1, power=.9, col="#ffb050"):
    """Lamp light painted on what stands around it."""
    d = [s.sub(s.axis(i), v) for i, v in enumerate(at)]; f = s.math("SQRT", s.add(s.mul(d[0], d[0]), s.add(s.mul(d[1], d[1]), s.mul(d[2], d[2])))); return s.mix(s.mul(s.math("POWER", s.ramp(f, r1, r0), 1.4), power), c, s.mix(.55, c, col, "SCREEN"))
def surfaces():
    leaves_("leafamber", ("#a8541a", "#944616", "#b5641c", "#843a12", "#a04e18"), "#cc8840"); leaves_("leafcopper", ("#b4521e", "#9c3e1a", "#c86a28", "#8a341a", "#a84a20"), "#dc8848"); leaves_("leafwine", ("#94383a", "#7e2e3a", "#a84838", "#702a38", "#9c4032"), "#c87860")
    leaves_("pileleaf", ("#eeb03c", "#ffd466", "#d8942a", "#ffe48e", "#f2bc4c"), "#96561a", sway=0, cut=False, relief=.45, dark=.80, soft=.60, deep="#b0600c"); leaves_("looseleaf", ("#eeb03c", "#ffd466", "#d8942a", "#ffe48e", "#f2bc4c"), "#96561a", sway=0, dark=.60, soft=.60, deep="#b0600c"); leaves_("vineleaf", ("#d4482a", "#ec7034", "#bc3828", "#f49444", "#e05a2c"), "#ffc070", sway=0); leaves_("greenleaf", ("#7c8c34", "#94a03e", "#647a30", "#a8a444"), "#c4c070", sway=0)
    s = mats.Surface("twig"); s.finish(s.mix(s.noise(12, 3), "#4a3024", "#7a5a40"), .85); s.cut = False
    bark("barkpale", "#e2d6c0", "#a08c78", "#3a2c28", 0); bark("barkbrown", "#8a6448", "#4a3026", "#2c1c1a", 1); bark("barkdark", "#6a4c44", "#38262a", "#20161a", 2)
    mats.stone("millstone", "#97897a", "#544c4c", "#d2c2a8", .88, .8, moss="#76802e"); mats.stone("trimstone", "#a8937e", "#5e5250", "#dccab0", .85, .5, moss="#828a36")
    s = mats.Surface("millplaster"); y = s.axis(1); a = s.noise(1.1, 6, warp=.5); b = s.noise(12, 6, rough=.66); e = s.edge(.05); c = s.mix(s.ramp(a, .32, .68), "#d8b684", "#f4dfb4"); c = s.mix(s.mul(s.ramp(b, .55, .72), .28), c, "#b88e60"); run = s.ramp(s.noise(3.6, 5, s.round_y(5.0, .22, 1)), .52, .74)
    c = s.mix(s.mul(run, .32), c, "#a07a54"); c = s.mix(s.mul(s.ramp(s.add(y, s.mul(s.sub(s.noise(2.6, 5), .5), 1.1)), 1.25, .40), .75), c, s.mix(s.ramp(s.noise(7, 4), .4, .6), "#86784a", "#8a6c4c")); c = s.mix(s.mul(s.ramp(y, 3.0, 4.35), .22), c, "#8a5f48"); c = s.mix(s.mul(e, .55), c, "#fff0cc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), .75), c, "#5e4038"); A = on_mill(-6, 2.0, .7)[1]; c = warm(s, c, A, .25, 1.5); s.finish(c, .9, s.add(a, s.mul(b, .4)), .5, .02)
    for nm, a, b, k in (("beam", "#7c5638", "#3c261e", 1.0), ("sailwood", "#a87c52", "#5a3a28", .8), ("deckwood", "#b48a60", "#6a4a34", 1.0)): timber(nm, a, b, (5, 1.0, 5) if nm != "deckwood" else (2.2, 2.2, 2.2), .78, None, k)
    Surface_sway("sailwood")
    for nm, a, b in (("tealwood", "#3c8a80", "#1f544e"), ("doorred", "#c4502c", "#842a1c"), ("doorteal", "#3a8c84", "#1c5450"), ("doorgreen", "#6f8c42", "#3c4e24"), ("doorochre", "#dc9438", "#8e5220")): s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(7, 6, s.stretch(8, 1, 8)); e = s.edge(.02); c = s.mix(s.mul(i, .45), a, b); c = s.mix(s.mul(s.ramp(g, .52, .68), .6), c, b); c = s.mix(s.mul(s.ramp(s.add(s.mul(e, .6), s.sub(s.noise(22, 5), .5)), .34, .42), .85), c, "#c8a078"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.04)), .8), c, "#24120e"); s.finish(c, .55, g, .4, .006)
    s = mats.Surface("tealshingle"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(8, 6, s.stretch(1.4, 1.4, 1.4)); e = s.edge(.02); c = s.mix(i, "#1f5e5a", "#4a968a"); c = s.mix(s.ramp(i, .82, .86), c, "#7aa890"); c = s.mix(s.mul(s.ramp(g, .5, .7), .5), c, "#1c3c3e"); c = s.mix(s.mul(e, .6), c, "#b4d0b8"); m = s.ramp(s.add(s.noise(2.3, 5, warp=.6), s.mul(s.normal(1), .16)), .56, .66); c = s.mix(s.mul(m, .92), c, s.mix(s.ramp(s.noise(14, 4), .35, .65), "#626e24", "#a8a83e")); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .85), c, "#0e2226"); s.finish(c, .8, s.add(g, s.mul(m, .8)), .5, .012)
    s = mats.Surface("moss"); n = s.noise(18, 5); c = s.mix(s.ramp(n, .34, .66), "#5c6a22", "#b0b044"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#28300f"), .95, n, .8, .015)
    mats.steel("brass", "#dca648", .32, (8, 8, 8), "#6a4a20", .75); mats.steel("iron", "#4c4644", .5, (6, 6, 6), "#2a201e", .4); mats.enamel("goldpaint", "#e8a83c", "#7a4a28", .42, .8, "#5a3018", 1.0, "#c8842c"); s = mats.Surface("arrowgold", glow=.22); n = s.noise(5, 5); e = s.edge(.03); c = s.mix(s.ramp(n, .3, .7), "#e8a42c", "#ffcc58"); s.finish(s.mix(s.mul(e, .6), c, "#ffeeb0"), .38, n, .2, .006)
    s = mats.Surface("pane", glow=1.0); s.finish(s.mix(s.noise(3, 4), "#ffb03c", "#ffde88"), .25); s = mats.Surface("lampglass", glow=.85); s.finish(s.mix(s.noise(4, 3), "#ffb84c", "#ffe6a0"), .2)
    for nm, a, b in (("rope", "#d8bf90", "#8f6f4c"),): s = mats.Surface(nm); f = s.noise(26, 4); c = s.mix(s.ramp(f, .3, .7), b, a); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.03)), .85), c, "#4a3024"), .9, f, .4, .005)
    s = mats.Surface("sack"); w = s.add(s.math("SINE", s.mul(s.axis(1), 190)), s.math("SINE", s.mul(s.add(s.axis(0), s.axis(2)), 170))); c = s.mix(s.ramp(s.noise(3, 5), .3, .7), "#b8946a", "#e4cc9c"); c = s.mix(s.mul(s.ramp(w, .2, 1.6), .22), c, "#7c5c3c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .75), c, "#5a3c2c"); s.finish(c, .92, w, .25, .004)
    s = mats.Surface("sailcloth", sway=1); f = s.noise(2.2, 5); y = s.axis(1); c = s.mix(s.ramp(f, .3, .7), "#dcc294", "#f8e8c4"); c = s.mix(s.mul(s.ramp(s.math("ABSOLUTE", s.sub(y, 2.62)), .275, .262), .96), c, s.mix(s.ramp(f, .3, .7), "#a83a26", "#c85a36")); k = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.add(s.mul(s.axis(0), 2.4), .02)), .5)); c = s.mix(s.mul(s.ramp(k, .478, .492), .55), c, "#8a6844"); c = s.mix(s.mul(s.ramp(s.noise(5, 5), .58, .78), .35), c, "#a88458"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#6a4430"); s.finish(c, .88, s.noise(60, 2), .2, .003)
    for nm, a in (("patchteal", "#4a8f88"), ("patchochre", "#dca040"), ("patchred", "#b84c32")): s = mats.Surface(nm, sway=1); f = s.noise(6, 4); s.finish(s.mix(s.mul(s.edge(.02), .5), s.mix(s.ramp(f, .3, .7), s.mix(.35, a, "#3a2018"), a), "#fff0d0"), .88, s.noise(60, 2), .2, .003)
    for nm in ("ladderwood", "signbread", "rakefan", "ropenet", "bunting", "quillcut", "tailcloth", "railcut"): s = mats.Surface(nm, glass=1, sway=1 if nm in ("bunting", "tailcloth") else 0); s.cut = True; s.soft = .3; s.finish(s.mix(0.5, "#a08060", "#a08060"), .8)      # what is cut out of a sheet has its own paint, this is only for the flags
    s = mats.Surface("sailcream", sway=1); f = s.noise(5, 4); s.finish(s.mix(s.ramp(f, .3, .7), "#dcc294", "#f8e8c4"), .9, f, .2, .004)
    s = mats.Surface("gallplaster"); a = s.noise(.8, 6, warp=.5); b = s.noise(7, 6, rough=.66); c = s.mix(s.ramp(a, .32, .68), "#cfa878", "#f0d8ac"); c = s.mix(s.mul(s.ramp(b, .55, .72), .35), c, "#a87c54"); c = s.mix(s.mul(s.ramp(s.axis(1), .3, 1.0), .35), c, "#80543c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.2)), .75), c, "#5e4038"), .9, b, .5, .02)
    s = mats.Surface("wicker"); n = s.noise(12, 4); c = s.mix(s.ramp(n, .3, .7), "#a06a38", "#dcaa68"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.025)), .9), c, "#3c2014"), .8, n, .4, .005); s = mats.Surface("nut"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(i, "#5a2614", "#98502a"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .85), c, "#1e0c08"), .32)
    s = mats.Surface("furback"); n = s.noise(18, 4); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), s.mix(s.ramp(n, .3, .7), "#5a3826", "#8a6040"), "#2a1812"), .9, n, .5, .01); s = mats.Surface("quill"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(i, "#7a5034", "#dcb07c"); c = s.mix(s.mul(s.edge(.012), .8), c, "#f6deb0"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .85), c, "#38201a"), .7)
    s = mats.Surface("furface"); n = s.noise(26, 3, s.stretch(1, 1, .4)); z = s.axis(2); c = s.mix(s.ramp(n, .3, .7), "#dcae78", "#f8dcb0"); ch = s.ramp(s.math("SQRT", s.add(s.math("POWER", s.sub(s.math("ABSOLUTE", s.axis(0)), .150), 2.0), s.math("POWER", s.sub(s.axis(1), .190), 2.0))), .075, .02); c = s.mix(s.mul(ch, .7), c, "#ee7c5c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.04)), .5), c, "#7a4a34"), .9, n, .4, .005)
    mats.plain("inkpaint", "#2a1614", .5); mats.plain("nosedark", "#2c1a1e", .25)
    s = mats.Surface("snailskin"); n = s.noise(20, 4); c = s.mix(s.ramp(n, .3, .7), "#c8946a", "#f0c49a"); c = s.mix(s.ramp(s.axis(1), .07, .01), c, "#8a5a48"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.04)), .5), c, "#6a3c30"), .45, n, .4, .006); s = mats.Surface("snailhat"); n = s.noise(5, 5); c = s.mix(s.ramp(n, .3, .7), "#96502a", "#c47a40"); c = s.mix(s.ramp(s.axis(1), .24, .14), c, "#ecc890"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#38180e"), .5, n, .3, .008)
    s = mats.Surface("snaileye"); s.soft = .6; d = s.math("SQRT", s.add(s.math("POWER", s.sub(s.math("ABSOLUTE", s.axis(0)), .083), 2.0), s.math("POWER", s.sub(s.axis(1), .478), 2.0))); c = s.mix(s.mul(s.ramp(d, .021, .018), s.ramp(s.axis(2), .41, .42)), "#fff8ec", "#1c1012"); s.finish(c, .2)
    s = mats.Surface("char"); n = s.noise(5, 6, rough=.65); k = s.cells(11, "DISTANCE_TO_EDGE"); e = s.edge(.02); c = s.mix(s.ramp(n, .3, .7), "#17120f", "#383030"); c = s.mix(s.mul(s.ramp(k, .05, .015), .7), c, "#080606"); c = s.mix(s.mul(s.mul(s.ramp(s.noise(3, 4), .5, .7), s.add(.25, e)), .7), c, "#857a74"); s.finish(c, .92, s.add(n, s.ramp(k, .0, .08)), .6, .01)
    s = mats.Surface("bloom"); s.finish(s.mix(s.noise(8, 3), "#d83a34", "#ff7a50"), .6)
    # Mushrooms.
    def stem_(name, pale, deep, top):
        """Warm wood-like flesh. Under the hat it lies in shadow, at the foot it is green from moss."""
        s = mats.Surface(name); g = s.noise(7, 6, s.stretch(2.2, .35, 2.2), rough=.62); y = s.axis(1); c = s.mix(s.ramp(g, .32, .66), deep, pale); c = s.mix(s.mul(s.ramp(s.add(y, s.mul(s.sub(s.noise(3, 5), .5), .8)), .55, -.05), .85), c, s.mix(s.ramp(s.noise(8, 4), .4, .6), "#6e7a34", "#8a6a48")); c = s.mix(s.mul(s.math("POWER", s.ramp(y, top - .72, top - .02), .8), .90), c, "#5c2c22"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.16)), .7), c, "#5c3c34"); s.finish(c, .82, g, .5, .012)
    stem_("stemplum", "#f2cf9c", "#b8875a", 2.02); stem_("stembun", "#efc88e", "#b4824e", 1.72); stem_("stemmilk", "#ecd2ac", "#a88a70", 1.80)
    def gill_(name, dark, light, near, ribs=36):
        s = mats.Surface(name); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); a = s.math("ABSOLUTE", s.math("SINE", s.mul(s.math("ARCTAN2", s.axis(0), s.axis(2)), ribs))) if ribs else s.ramp(s.cells(16, "DISTANCE_TO_EDGE"), .02, .22); c = s.mix(s.ramp(a, .15, .85), *((dark, light) if ribs else (light, dark))); c = s.mix(s.mul(s.ramp(r, 1.0, .58), .80), c, near); s.finish(c, .85, a if ribs else s.inv(a), .5, .012)
    gill_("gillplum", "#3e1c26", "#a0685e", "#4a221e"); gill_("sponge", "#5a4018", "#a88a3c", "#4a2c16", 0); gill_("gillmilk", "#22304e", "#7484a0", "#2c2c3c")
    def hat(name, main, deep, rim, streak, freckle):
        s = mats.Surface(name); y = s.axis(1); a = s.noise(1.3, 5, warp=.5); l = s.noise(6, 6, s.round_y(5.0, .5, .5)); e = s.sub(1.0, s.cavity(.10)); c = s.mix(s.ramp(a, .3, .7), deep, main); c = s.mix(s.mul(s.ramp(l, .52, .70), .55), c, streak); c = s.mix(s.ramp(s.add(y, s.mul(s.sub(l, .5), .25)), *rim[:2]), c, rim[2]); c = s.mix(s.mul(s.ramp(s.noise(16, 4), .62, .72), .5), c, freckle); c = s.mix(s.mul(e, .7), c, "#1e0c16"); s.finish(c, s.add(.42, s.mul(l, .25)), l, .35, .010)
    # The crust of a loaf: brown, darker on top, with pale cracks.
    s = mats.Surface("hatbun"); y = s.axis(1); a = s.noise(1.2, 5, warp=.5); k = s.cells(2.6, "DISTANCE_TO_EDGE"); l = s.noise(5, 6); c = s.mix(s.ramp(a, .3, .7), "#7c3a1c", "#a85a2a"); c = s.mix(s.ramp(s.add(y, s.mul(s.sub(l, .5), .3)), 1.98, 1.52), c, "#e2ac68"); c = s.mix(s.mul(s.ramp(s.add(y, s.mul(s.sub(a, .5), .5)), 2.35, 2.75), .55), c, "#5e2814"); w = s.mul(s.ramp(k, .034, .010), s.ramp(s.noise(1.7, 3), .52, .62)); c = s.mix(s.mul(w, .60), c, "#deb078"); c = s.mix(s.mul(s.ramp(s.noise(24, 3), .62, .74), .35), c, "#ecc48c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#2c120c"); s.finish(c, s.add(.40, s.mul(l, .22)), s.sub(l, s.mul(w, .8)), .5, .014)
    # A milk cap: rings of slate blue, green where it was touched.
    s = mats.Surface("hatmilk"); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); n = s.noise(2.2, 5, warp=.4); f = s.noise(9, 5); b = s.math("SINE", s.add(s.mul(s.add(r, s.mul(s.axis(1), .55)), 27), s.mul(n, 1.7))); c = s.mix(s.ramp(b, -.55, .60), "#3a4c70", "#93a6c0"); c = s.mix(s.mul(s.ramp(f, .50, .72), .35), c, "#33456a"); c = s.mix(s.mul(s.ramp(s.noise(3.1, 4), .60, .70), .60), c, "#5f9488"); c = s.mix(s.mul(s.ramp(s.axis(1), 2.14, 1.88), .75), c, "#cbb9ae"); c = s.mix(s.mul(s.mul(s.ramp(s.axis(1), 2.36, 2.24), s.ramp(r, 1.18, 1.04)), .7), c, "#1c2a44"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#141a30"); s.finish(c, s.add(.40, s.mul(f, .25)), s.add(f, s.mul(b, .25)), .4, .010)
    s = mats.Surface("roofwater"); n = s.noise(1.6, 3, warp=.8); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); c = s.mix(s.ramp(n, .38, .62), "#1d5a66", "#3c8c92"); c = s.mix(s.mul(s.ramp(s.noise(2.3, 2, s.stretch(1, 1, 2.6), warp=1.2), .58, .66), .75), c, "#f4c890"); c = s.mix(s.mul(s.ramp(r, .84, 1.06), .6), c, "#123640"); s.finish(c, .50, n, .15, .01)
    s = mats.Surface("lilyleaf"); n = s.noise(9, 3); s.finish(s.mix(s.ramp(n, .3, .7), "#4c7a30", "#8cac48"), .5, n, .2, .005)
    s = mats.Surface("bread"); n = s.noise(7, 5); c = s.mix(s.ramp(n, .3, .7), "#b8662a", "#e09a4a"); c = s.mix(s.mul(s.edge(.02), .6), c, "#f6d49a"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .8), c, "#5e2c14"), .55, n, .4, .008)
    s = mats.Surface("creamwall"); n = s.noise(5, 5); c = s.mix(s.ramp(n, .3, .7), "#d2a878", "#f0d4a4"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .8), c, "#5a3428"), .9, n, .3, .01)
    s = mats.Surface("logend"); n = s.noise(6, 4, s.stretch(1, 1, 1), warp=.6); w = s.noise(26, 2, warp=1.0); c = s.mix(s.ramp(n, .3, .7), "#b88452", "#e2bc84"); c = s.mix(s.mul(s.ramp(w, .52, .62), .45), c, "#8a5a34"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .85), c, "#3c2218"), .85, n, .3, .006); bark("logbark", "#8a664c", "#4c3226", "#2c1c18", 1)
    for nm, a_, b_ in (("barrelwood", "#a87448", "#5a3624"),): timber(nm, a_, b_, (7, .9, 7), .68)
    mats.steel("copper", "#c07a48", .38, (8, 8, 8), "#4e8c7a", .7); mats.enamel("tealtin", "#2f7f78", "#7a5a3c", .45, .8, "#1c3c3c"); mats.enamel("postred", "#b4402a", "#a07850", .5, .9, "#5a1e18")
    hat("hatplum", "#9c4470", "#5c2450", (2.08, 1.86, "#e09a78"), "#46183e", "#d890a0")
    s = mats.Surface("wart"); n = s.noise(9, 4); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), s.mix(s.ramp(n, .3, .7), "#e2c8a0", "#fff2d8"), "#7a4a40"), .85, n, .4, .008); s = mats.Surface("collar"); a = s.noise(9, 4, s.round_y(6, .3, .3)); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); c = s.mix(s.ramp(a, .3, .7), "#d8b48c", "#fbeccc"); c = s.mix(s.ramp(r, .86, .96), c, "#b86878"); s.finish(c, .8, a, .4, .01)
    # The puffball.
    s = mats.Surface("puffskin"); n = s.noise(5, 5); up = s.normal(1); w = s.edge(.02); c = s.mix(s.ramp(n, .3, .7), "#e8cfa4", "#fff0d2"); c = s.mix(s.mul(s.ramp(s.axis(1), .05, .46), .80), c, s.mix(s.ramp(s.noise(13, 4), .35, .65), "#b07848", "#dca870")); ch = lambda q: s.ramp(s.math("SQRT", s.add(s.math("POWER", s.sub(s.math("ABSOLUTE", s.axis(0)), .315), 2.0), s.math("POWER", s.add(s.axis(1), .075), 2.0))), .115, .02); c = s.mix(s.mul(s.mul(ch(0), s.ramp(s.axis(2), .1, .2)), .75), c, "#f07a62"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .55), c, "#8a5038"); s.finish(c, .8, n, .3, .006)
    s = mats.Surface("pufflip"); n = s.noise(9, 5); c = s.mix(s.ramp(n, .3, .7), "#b87c50", "#e4b47c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .6), c, "#3a1c18"); s.finish(c, .85, n, .5, .008)
    s = mats.Surface("nosered"); n = s.noise(5, 3); c = s.mix(s.ramp(s.axis(1), -.12, .10), "#d8483c", "#ff8468"); s.finish(s.mix(s.mul(n, .2), c, "#ffb898"), .32); mats.plain("nostril", "#4a1218", .6); mats.plain("mouthdark", "#4a1820", .5)
    s = mats.Surface("puffeye", glow=.12); s.soft = .8; c = "#fffaf0"
    for sd in (-1, 1):
        p, r = EYE_P(sd); d = s.math("SQRT", s.add(s.math("POWER", s.sub(s.axis(0), float(p[0]) - sd * .018), 2.0), s.math("POWER", s.sub(s.axis(1), float(p[1]) - .012), 2.0))); on = s.ramp(s.mul(s.axis(0), sd), 0, .001); e = s.mix(s.ramp(d, .070, .064), "#fffaf0", "#7a4a20"); e = s.mix(s.ramp(d, .054, .049), e, "#1a0e10")
        for dx, dy, q in ((.022, .026, .017), (-.018, -.020, .008)): e = s.mix(s.ramp(s.math("SQRT", s.add(s.math("POWER", s.sub(s.axis(0), float(p[0]) - sd * .018 + dx), 2.0), s.math("POWER", s.sub(s.axis(1), float(p[1]) - .012 + dy), 2.0))), q, q * .75), e, "#ffffff")
        c = s.mix(on, c, e)
    s.finish(c, .15); s = mats.Surface("pufflid"); n = s.noise(7, 4); s.finish(s.mix(s.ramp(n, .3, .7), "#d8a06c", "#f0c890"), .8, n, .3, .005)
def Surface_sway(name): s = mats.Surface.all[name]; s.flags = (*s.flags[:3], 1)


HOUSES, FAR = ("mush0", "mush1", "mush2"), ("mill", "mush0", "mush1", "mush2")
ALL = {"mill": mill, "mill-cap": cap, "mill-sail": sail_, "gallery": gallery, "barrel": barrel_, "mush0": mush0, "mush1": mush1, "mush2": mush2, **{f"tall{k}": (lambda s, k=k: tall(s, k)) for k in range(3)}, **{f"tall{k}far": (lambda s, k=k: tall(s, k, True)) for k in range(3)}, **{f"pile{k}": (lambda s, k=k: pile(s, k)) for k in range(3)},
       "plank": plank_, "lantern": lantern_, "rake": rake_, "basket": basket_, "kite": kite_, "hedgehog": hedgehog_, "snail": snail_, "puffball": puffball}
VIEW = {"mill": (2.8, 8.6), "mill-cap": (1.1, 4.2), "mill-sail": (1.7, 3.8), "gallery": (0, 30), "barrel": (.6, 2.8), "mush": (1.5, 4.4), "tall": (2.8, 6.4), "pile": (.7, 3.8), "plank": (.3, 3.6), "lantern": (.6, 1.8), "rake": (.7, 1.9), "basket": (.3, .9), "kite": (-.6, 3.2), "hedgehog": (.3, 1.2), "snail": (.25, .95), "puffball": (-.1, 1.6)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("autumn", 1536, ao=.12, margin=.0020); city.st = st
    for i, n in enumerate(names):
        place = ((i % 5) * 32.0, 0, (i // 5) * -32.0); st.model(n, place); ALL[n](st)
        if n in HOUSES: st.model(n + "burned", (place[0], 0, place[2] + 10.0)); burned(st, n); st.share(n, n + "burned", (("stembun", "stemplum", "stemmilk")[int(n[-1])], "trimstone"), w=.5)
        if n in FAR:
            near = [(*h[:3],) for h in st.his if h[3] == n] + KEPT.get(n, []); st.model(n + "far", (place[0], -60.0, place[2])); far(st, n)
            if BAKE: [st.hi(*h) for h in near]
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(60); sys.exit()
    V = []
    for n in names:
        h, w = VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]; c = tuple(st.place[n] + [0, h, 0]); V += [(20, 6, c, w), (205, 16, c, w)] if n not in HOUSES else [(12, 6, c, w), (55, 14, c, w), (-55, 14, c, w), (190, 10, c, w), (10, 52, c, w)]
        if n + "burned" in st.place: V += [(24, 14, tuple(st.place[n + "burned"] + [0, h, 0]), w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/autumn-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=560, sky="#7a8890")
    if BAKE and not MESH: st.bake(tint=(.16, .26, .30), far=.3, ao_strength=.70)
    if BAKE: st.write((56, 48), low=(42, 31))
