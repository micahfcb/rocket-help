"""The garden after a giant's party: one present as large as a hill, houses in teapots and gourds, clover, ferns, lanterns.
    python art/green.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<model folder>]

Checklist, written before the first shape
 1. The present reads as a black shape: a sunk, tilted box with a loose lid and a bow that hangs down to the moss on both sides.
 2. It is three things, one inside the other: ribbon, paper, wooden box. All of them share one origin and one tilt.
 3. The loops of the bow are bridges: planks are sewn on them, with a rope at the side. So a child sees how large it is.
 4. Paper is thick and old: soft edges, creases, a printed pattern that faded, water that climbs from the ground.
 5. Red belongs to ribbon, toadstools and lanterns only. Doors, windows and pots stay blue, clay and ochre.
 6. A teapot is glazed clay: the glaze ran and stopped above the foot, it has fine cracks, and one break was mended with staples.
 7. Leaves are blades with a middle rib, veins and a cup shape that holds water. They are never flat cards.
 8. Ferns have an air gap between the leaflets, and the young ones are rolled like a snail.
 9. Brightest: paper and pot. Darkest: under the lid, under the leaves. Plants stay in the middle.
10. Everything on the ground goes 0.1 to 0.3 m into it. Wide things follow the round planet (16 m).
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import bpy
import studio
from studio import Studio, say
import mats
from village import _beam, _fine, arch, door, no_floor, soft_box, window

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO and not a.startswith("to=")]; studio.MODELS = next((a[3:] for a in sys.argv if a.startswith("to=")), studio.MODELS)
rnd = np.random.RandomState(4)
HI = lambda d, a, b: a if d else b
ARR = lambda *p: np.array(p, float)
GLOBE = 16.0
unit = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(np.asarray(v, float), axis=-1, keepdims=True), 1e-9)


def ground(x, z): return np.sqrt(GLOBE ** 2 - np.asarray(x, float) ** 2 - np.asarray(z, float) ** 2) - GLOBE


# ------------------------------------------------------------------ bands and blades

class Band:
    """A surface along a line: s from -1 to 1 across, t from 0 to 1 along. Ribbons and leaves are made of it.
    side: the direction of s at every control point. width: half width over t. cup: how far the edges rise. fork: how deep the end is notched."""
    def __init__(b, points, side, width, cup=0.0, fork=0.0, wave=None):
        b.p = spline(points, 400); k = np.linspace(0, 1, len(points)); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.asarray(points, float), axis=0), axis=1))]); d /= d[-1]
        side = np.asarray(side, float); side = np.repeat(side[None], len(points), 0) if side.ndim == 1 else side; t = np.linspace(0, 1, 400)
        b.t = unit(np.gradient(b.p, axis=0)); s = np.stack([np.interp(t, d, side[:, i]) for i in range(3)], 1); b.s = unit(s - b.t * (s * b.t).sum(1)[:, None]); b.n = np.cross(b.t, b.s)
        b.w = width if callable(width) else (lambda q: np.full(np.shape(q), float(width))); b.cup, b.fork, b.wave = cup, fork, wave
        b.length = float(np.sum(np.linalg.norm(np.diff(b.p, axis=0), axis=1)))

    def at(b, s, t, lift=0.0):
        s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float)); q = np.clip(t * (1 - b.fork * (1 - np.abs(s)) * smoothstep(.5, 1, t)), 0, 1) * 399
        i = np.clip(q.astype(int), 0, 398); f = (q - i)[..., None]; L = lambda a: a[i] * (1 - f) + a[i + 1] * f; n = unit(L(b.n)); w = b.w(t)
        cup = b.cup(t) if callable(b.cup) else b.cup; h = lift + cup * w * s * s + (b.wave(s, t) if b.wave else 0)
        return L(b.p) + L(b.s) * (w * s)[..., None] + n * np.asarray(h)[..., None]


def steps(b, n):
    """Places along a band for its light form: more of them where the line bends."""
    turn = np.concatenate([[0], np.arccos(np.clip((b.t[1:] * b.t[:-1]).sum(1), -1, 1))]); k = np.cumsum(turn / max(turn.sum(), 1e-6) + .6 / 400); k = (k - k[0]) / (k[-1] - k[0]); return np.interp(np.linspace(0, 1, n + 1), k, np.linspace(0, 1, 400))


def patch(b, S, T, lift=0.0, flip=False):
    """A piece of a band. S and T are tables of the same shape (rows along t, columns along s)."""
    r, c = S.shape; v = b.at(S, T, lift).reshape(-1, 3); f = [(j * c + i, (j + 1) * c + i, (j + 1) * c + i + 1, j * c + i + 1) for j in range(r - 1) for i in range(c - 1)]
    return Geo(v, [q[::-1] for q in f] if flip else f)


def table(ns, nt, s0=-1, s1=1, t0=0, t1=1):
    S, T = np.meshgrid(np.linspace(s0, s1, ns + 1), np.linspace(t0, t1, nt + 1)); return S, T


def thick(b, ns, nt, h, t0=0, t1=1, back=True, relief=None, edge=None):
    """A band as a solid: front, back, and the narrow rim between them. relief(s, t) raises the front (and lowers the back)."""
    S, T = table(ns, nt, t0=t0, t1=t1); r = relief(S, T) if relief is not None else 0.0
    if edge is not None: S = S * (1 + edge(np.sign(S), T) * smoothstep(.8, 1, np.abs(S)))
    a = b.at(S, T, h / 2 + r).reshape(-1, 3); z = b.at(S, T, -h / 2 + (r if np.ndim(r) else 0.0)).reshape(-1, 3); c = ns + 1; n = len(a); f = [(j * c + i, (j + 1) * c + i, (j + 1) * c + i + 1, j * c + i + 1) for j in range(nt) for i in range(ns)]
    if back: f += [tuple(i + n for i in q[::-1]) for q in f]
    rim = [j * c for j in range(nt + 1)] + [nt * c + i for i in range(1, ns + 1)] + [j * c + ns for j in range(nt - 1, -1, -1)] + [i for i in range(ns - 1, 0, -1)]; m = len(rim)
    if h > 0: f += [(rim[i], rim[i] + n, rim[(i + 1) % m] + n, rim[(i + 1) % m]) for i in range(m)]
    seams = [(rim[i] + k, rim[(i + 1) % m] + k) for i in range(m) for k in (0, n)]
    g = Geo(np.vstack([a, z]), f, seams); return g


def two_sided(b, ns, nt, gap=.004, t0=0, t1=1):
    """The light form of a leaf: a front and a back without a rim."""
    S, T = table(ns, nt); T = np.repeat(steps(b, nt)[:, None], ns + 1, 1) if t0 == 0 and t1 == 1 else table(ns, nt, t0=t0, t1=t1)[1]; a = patch(b, S, T, gap); z = patch(b, S, T, -gap, True)
    for g in (a, z): g.seams = [(0, 1)]
    return a, z


# ------------------------------------------------------------------ the giant present

W2, D2, BODY, LID, TOP = 3.55, 3.05, 3.45, 3.25, 4.55          # half width, half depth, top of the body, foot and top of the lid
ROLL, PITCH, SINK = -6.5, 5.0, -.25                             # it leans to the right and toward the village


def lean(g): return g.rot("x", PITCH).rot("z", ROLL).move(0, SINK, 0)
def leaned(*p): return lean(Geo([p], [])).v[0]


def lidded(g): return g.move(0, -LID, 0).rot("z", 1.8).rot("x", -2.2).rot("y", 1.5).move(.03, LID + .10, .02)


def ring(hw, hd, r, side, corner):
    """A rectangle with round corners, seen from above, from the middle of the back over the right side. side, corner: steps."""
    out = []
    for cx, cz, a0, ax in ((1, -1, 180, 0), (1, 1, 90, 1), (-1, 1, 0, 0), (-1, -1, -90, 1)):          # corners, walked around with (sin, cos)
        c = ARR(cx * (hw - r), cz * (hd - r)); out.append([c + r * ARR(math.sin(math.radians(a)), math.cos(math.radians(a))) for a in np.linspace(a0, a0 - 90, corner + 1)])
    pts = []
    for k in range(4):
        a, b = out[k][-1], out[(k + 1) % 4][0]; pts += out[k] + [a + (b - a) * j / side for j in range(1, side)]
    return np.array(pts)[::-1]


def carton(hw, hd, r, rows, side, corner, cap=(), bottom=False):
    """A box from rings. rows: (height, how much wider). cap: shrink factors toward the middle of the top."""
    base = ring(hw, hd, r, side, corner); m = len(base); v, f = [], []; k = 1
    for y, o in rows: q = base * [(hw + o) / hw, (hd + o) / hd]; v += [(x, y, z) for x, z in q]
    y, o = rows[-1]; top = base * [(hw + o) / hw, (hd + o) / hd]
    for c in cap: v += [(x * c, y, z * c) for x, z in top]
    n = len(rows) + len(cap); f = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(n - 1) for i in range(m)]
    if cap: v.append((0, y, 0)); f += [((n - 1) * m + i, (n - 1) * m + (i + 1) % m, n * m) for i in range(m)]
    seams = [(j * m, (j + 1) * m) for j in range(len(rows) - 1)] + [((len(rows) - 1) * m + i, (len(rows) - 1) * m + (i + 1) % m) for i in range(m)]
    corners = [i for i in range(0, m) if i % (side + corner) == 0][1:]; seams += [(j * m + i, (j + 1) * m + i) for i in corners for j in range(len(rows) - 1)]
    return Geo(v, f, seams)


def swell(v, hw, hd, y0, y1, amount=.10, pinch=.10):
    """The soft form of a wrapped box: sides belly out, and the ribbon pulls the middle in."""
    x, y, z = v.T; k = np.clip((y - y0) / (y1 - y0), 0, 1); belly = np.sin(np.clip(k, 0, 1) * math.pi) * amount; nx, nz = np.clip((np.abs(x) - hw + .4) / .4, 0, 1), np.clip((np.abs(z) - hd + .4) / .4, 0, 1); up = np.clip((y - y1 + .06) / .06, 0, 1)
    waist = np.exp(-(x / .75) ** 2) * nz + np.exp(-(z / .75) ** 2) * nx; o = v.copy()
    o[:, 0] += np.sign(x) * nx * (belly * (1 - (z / hd) ** 2 * .6) - pinch * waist); o[:, 2] += np.sign(z) * nz * (belly * (1 - (x / hw) ** 2 * .6) - pinch * waist)
    o[:, 1] += up * (.10 * (1 - (x / hw) ** 2) * (1 - (z / hd) ** 2) - pinch * .8 * np.maximum(np.exp(-(x / .75) ** 2), np.exp(-(z / .75) ** 2)) * (1 - np.maximum(np.abs(x) / hw, np.abs(z) / hd) ** 6)); return o


def creases(p, seed, size=1.0):
    """Paper that was folded and pressed flat again: flat fields with sharp lines between them."""
    out = 0
    for k, (s, a) in enumerate(((.55, .045), (1.3, .022), (3.1, .009))): n = noise(p + fbm(p, .9, 2, seed + 40)[:, None] * .25, s, seed + k); out = out - a * np.exp(-(np.abs(n) / .055) ** 1.3) + a * .8 * n
    return out * size


def gift_paper(st):
    def body(d):
        rows = [(y, 0) for y in np.linspace(-1.7, BODY, HI(d, 110, 4))]; g = carton(W2, D2, HI(d, .26, .24), rows, HI(d, 100, 2), HI(d, 14, 2), cap=(.96,) if not d else tuple(np.linspace(.99, .02, 30)))
        g = Geo(swell(g.v, W2, D2, -.6, BODY + .4), g.f, g.seams)
        if d:
            # The paper is folded in at the top edge and overlaps itself at one side of the front.
            v = g.v; lap = smoothstep(-2.02, -1.98, v[:, 0] + .10 * np.sin(v[:, 1] * 2)) * (v[:, 2] > D2 - .5) * .035; g = push(g, creases(v, 3) + lap)
        return lean(g)
    st.both(body, "paper", cage=.16, dens=.40)
    def lid(d):
        hw, hd = W2 + .27, D2 + .27; rows = [(LID, -.16), (LID - .02, -.03), (LID, 0)] + [(y, 0) for y in np.linspace(LID + .1, TOP - .07, HI(d, 40, 1))] + [(TOP, -.07)] if d else [(LID + .02, -.25), (LID - .02, 0), (TOP - .10, 0), (TOP, -.10)]
        g = carton(hw, hd, HI(d, .20, .20), rows, HI(d, 100, 2), HI(d, 14, 2), cap=tuple(np.linspace(.985, .03, 60)) if d else (.52,)); g = Geo(swell(g.v, hw, hd, LID - .3, TOP, .05, .07), g.f, g.seams)
        if d: g = push(g, creases(g.v + 20, 5))
        return lean(lidded(g))
    st.both(lid, "paper", cage=.14, dens=.42); embers(st, W2 + .15, D2 + .15)


def embers(st, hw, hd):
    """The fire inside shows as a broken line under the lid. It belongs to the paper and to the wooden box."""
    st.both(lambda d: lean(carton(hw, hd, .24, [(LID - .09, 0), (LID + .12, 0)], HI(d, 60, 2), HI(d, 10, 2))), "embers", cage=.05, dens=.5)


def gift_box(st):
    """The wooden box inside: boards with gaps, a frame, iron corners. The fire shows between the boards."""
    q = np.random.RandomState(8); hi = []; hw, hd = W2 - .10, D2 - .10; y = -1.7; k = 0
    while y < BODY - .05:
        h = min(q.uniform(.46, .66), BODY - y); 
        for ax, L, off in (("x", 2 * hw, hd), ("x", 2 * hw, -hd), ("z", 2 * hd, hw), ("z", 2 * hd, -hw)):
            b = _fine(bevel(box(L - .06, h - .045, .12), .022, 2), .16); b = push(b, fbm(b.v * [.35, 2.2, 1] + k * 3.1, 1.6, 3, k) * .02).rot("z", q.uniform(-.35, .35)).move(0, 0, q.uniform(-.015, .015)); k += 1
            hi.append((b.rot("y", 90) if ax == "z" else b).move(off if ax == "z" else 0, y + h / 2, 0 if ax == "z" else off))
        y += h
    st.hi(lean(join(*hi)), "crate"); st.hi(lean(carton(hw - .09, hd - .09, .05, [(-1.7, 0), (BODY - .06, 0)], 1, 1, cap=(.5,))), "ember")
    st.lo(lean(carton(hw + .05, hd + .05, .06, [(-1.7, 0), (.6, 0), (BODY, 0)], 2, 1, cap=(.5,))), "crate", cage=.24, dens=.42)
    post = lambda x, z, d: (_fine(bevel(box(.46, BODY + 1.6, .46), .05, 3), .2) if d else box(.46, BODY + 1.6, .46)).move(x, (BODY - 1.75) / 2, z)
    for x in (-1, 1):
        for z in (-1, 1): st.both(lambda d: lean(post(x * (hw - .10), z * (hd - .10), d)), "crateframe", cage=.05, dens=.42)
    for s in (-1, 1):          # crossed braces on front and back, one on each side
        st.hi(lean(_beam((-hw + .3, -.2 if s > 0 else 2.9, s * (hd + .11)), (hw - .3, 2.9 if s > 0 else -.2, s * (hd + .11)), .42, .12, wob=.02)), "crateframe"); st.hi(lean(_beam((s * (hw + .11), .1, -hd + .3), (s * (hw + .11), 2.9, hd - .3), .42, .12, side=True, wob=.02)), "crateframe")
    def lid(d):
        a, b = W2 + .14, D2 + .14; g = []
        n = 7
        if d:
            for i in range(n): w = 2 * b / n; g.append(push(_fine(bevel(box(2 * a, .15, w - .04), .025, 2), .16), lambda v: fbm(v * [.35, 1, 2.2] + i * 5, 1.6, 3, i) * .02).move(0, TOP - .20, -b + w * (i + .5)))
        else: g.append(no_floor(box(2 * a, .15, 2 * b).move(0, TOP - .20, 0)))
        return lean(lidded(join(*g)))
    st.both(lid, "crate", cage=.08, dens=.42)
    def rim(d):
        a, b = W2 + .17, D2 + .17; h = TOP - .22 - LID; g = []
        for x, z, L, t in ((0, b, 2 * a, 0), (0, -b, 2 * a, 0), (a, 0, 2 * b, 1), (-a, 0, 2 * b, 1)):
            e = box(L + .1, h, .13); e = _fine(bevel(e, .025, 2), .2) if d else e; g.append((e.rot("y", 90) if t else e).move(x, LID + h / 2, z))
        return lean(lidded(join(*g)))
    st.both(rim, "crateframe", cage=.06, dens=.42)
    for x in (-1.9, 1.9): st.both(lambda d: lean(lidded((_fine(bevel(box(.44, .12, 2 * D2 + .3), .03, 2), .2) if d else box(.44, .12, 2 * D2 + .3)).move(x, TOP - .07, 0))), "crateframe", cage=.05, dens=.4)
    for x in (-1, 1): st.hi(lean(lidded(join(*[bevel(box(.62, .5, .03), .01, 2).move(x * (W2 - .06), LID + .45, D2 + .25), *[ball(.045, 14, 8).move(x * (W2 - .06) + a, LID + .45 + b, D2 + .27) for a in (-.2, .2) for b in (-.15, .15)]]))), "iron")


RIBBON = .62          # half width of the ribbon


def ribbon(st, b, light, hi_t=260, solid=True, dens=.42, hide_back=False, seed=0, soft=.05, cage=.09, frame=None):
    """Heavy woven ribbon: a satin face with two pale lines near the edges, waves along it, and worn edges."""
    fix = frame or (lambda g: g)
    folds = lambda s, t: noise(np.stack([s.ravel() * 1.3, t.ravel() * b.length * .55, s.ravel() * 0 + seed], 1), 1.0, seed).reshape(s.shape) * soft + noise(np.stack([s.ravel() * 5, t.ravel() * b.length * .4, s.ravel() * 0 + seed], 1), 1.0, seed + 3).reshape(s.shape) * soft * .3
    fray = lambda s, t: noise(np.stack([t.ravel() * b.length * 7, s.ravel() * 9, t.ravel() * 0], 1), 1.0, seed + 5).reshape(s.shape) * .018
    st.hi(fix(thick(b, 26, hi_t, .05, relief=folds, edge=fray)), "ribbon")
    for a, z in ((-.88, -.79), (.79, .88), (-.73, -.70), (.70, .73)):
        S, T = table(4, hi_t, a, z, .003, .997)
        for side in ((1, -1) if solid else (1,)): g = patch(b, S, T, 0, side < 0); n = patch(b, S, T, 1.0); st.hi(fix(Geo(g.v + (n.v - g.v) * (folds(S, T).reshape(-1, 1) + side * .031), g.f)), "ribbonline")
    ns, nt = light
    if hide_back:          # lies on something: a face and two narrow edges that reach down
        S, T = table(ns, nt); T = np.repeat(steps(b, nt)[:, None], ns + 1, 1); S2 = np.concatenate([S[:, :1], S, S[:, -1:]], 1); T2 = np.concatenate([T[:, :1], T, T[:, -1:]], 1); lift = np.full(S2.shape, .035); lift[:, 0] = lift[:, -1] = -.12
        st.lo(fix(patch(b, S2, T2, lift)), "ribbon", cage=cage, dens=dens); st.los[-1].geo.seams = [(0, 1)]
    else:
        for g in two_sided(b, ns, nt, .02): st.lo(fix(g), "ribbon", cage=cage * .6, dens=dens)


def gift_ribbon(st):
    wide = lambda t: np.full(np.shape(t), RIBBON)
    # Two bands around the box. They go in under the lid, so they are drawn from the ground to the lid and once over the lid.
    def around(ax, half, hl):
        for s in (1, -1):
            P = [(0, -1.5, half + .02), (0, .4, half + .05), (0, 2.2, half + .05), (0, LID + .1, half + .02)]; g = Band(P, (-1, 0, 0), wide)
            ribbon(st, g, (1, 2), 120, dens=.40, hide_back=True, seed=3 + s + (7 if ax else 0), soft=.03, frame=lambda q, s=s: lean(q.rot("y", (0 if s > 0 else 180) + (90 if ax else 0))))
        P = [(0, LID - .03, hl + .02), (0, LID + .5, hl + .05), (0, TOP - .28, hl + .03), (0, TOP - .02, hl - .16), (0, TOP + .00, hl - .7), (0, TOP - .02, 0)]; P = P + [(0, y, -z) for _, y, z in P[-2::-1]]
        ribbon(st, Band(P, (-1, 0, 0), wide), (1, 11), 260, dens=.40, hide_back=True, seed=9 + (7 if ax else 0), soft=.03, frame=lambda q: lean(lidded(q.rot("y", 90 if ax else 0))))
    around(False, D2, D2 + .27); around(True, W2, W2 + .27)
    # The bow. The knot sits on the lid, and the loops hang over the edge down to the moss.
    K = lambda x, y, z: lean(lidded(Geo([(x, TOP + .05 + y, z)], []))).v[0]; g = lambda x, z, up: ARR(x, ground(x, z) + up, z)
    pinch = lambda big: (lambda t: big * (.30 + .70 * smoothstep(.0, .17, t) * smoothstep(1, .83, t)))
    right = [K(.25, .22, 0), K(2.0, .10, .0), K(3.55, .10, .25), K(4.75, -.95, .75), ARR(6.05, .75, 1.35), g(7.0, 1.75, .62), g(8.0, 1.95, .80), ARR(8.15, .75, 1.85), ARR(7.45, 3.05, 1.45), ARR(6.05, 4.75, .95), ARR(4.1, 6.05, .45), ARR(2.1, 6.15, .10), K(.30, .62, 0)]
    left = [K(-.25, .22, 0), K(-2.0, .10, .10), K(-3.6, .10, .30), K(-4.7, -1.0, .65), ARR(-5.7, 1.35, 1.15), g(-6.45, 1.55, .62), g(-7.35, 1.75, .80), ARR(-7.55, 1.10, 1.65), ARR(-7.0, 3.55, 1.25), ARR(-5.8, 5.65, .75), ARR(-4.0, 6.75, .35), ARR(-2.1, 6.75, .05), K(-.30, .62, 0)]
    # The upper half of a loop leans toward the village, so that its face and the planks are seen from there, and not only its edge.
    tip = np.interp(np.arange(13), [0, 3, 6, 8, 10, 12], [.10, .10, .25, .75, .80, .45]); out = np.interp(np.arange(13), [5, 7, 8, 9, 11], [0, .75, .85, .45, 0]); turn = lambda d: np.stack([.10 - out * d, -tip, tip * 0 + 1], 1) * d
    loops = [Band(right, turn(1), pinch(1.24), cup=lambda t: .10), Band(left, turn(-1), pinch(1.18), cup=lambda t: .10)]
    for i, b in enumerate(loops): ribbon(st, b, (2, 30), 300, dens=.42, seed=20 + i, soft=.06, cage=.30); deck(st, b, i)
    # The knot: gathered cloth, wider than deep.
    def knot(d):
        q = ball(1, HI(d, 160, 12), HI(d, 90, 7)); v = np.sign(q.v) * np.abs(q.v) ** .74 * [.98, .66, .86]; q = Geo(v, q.f, q.seams)
        if d: a = np.arctan2(v[:, 1], v[:, 2]); q = push(q, (np.sin(v[:, 0] * 10 + .8 * noise(v, 2, 5)) * .055 + noise(np.stack([v[:, 0] * 5, a * .8, a * 0], 1), 1, 7) * .05) * smoothstep(.0, .35, np.hypot(v[:, 1], v[:, 2])))
        return lean(lidded(q.move(0, TOP + .46, 0)))
    st.both(knot, "ribbon", cage=.20, dens=.5)
    # Two ends. One hangs down in front and runs out over the moss, where the burning ribbons of the land begin.
    f = D2 + .27; long = [K(-.1, .30, .35), K(-.75, .12, 1.4), K(-1.45, .06, 2.6), K(-1.80, -.10, f - .02), K(-1.95, -.75, f + .12), leaned(-2.10, 2.2, f + .02), leaned(-2.35, .7, D2 + .30), g(-2.9, 4.35, .22), g(-2.8, 5.6, .10), g(-3.5, 6.9, .13), g(-3.35, 7.9, .08)]
    short = [K(.1, .30, .35), K(.70, .14, 1.4), K(1.35, .06, 2.6), K(1.68, -.12, f - .02), K(1.85, -.85, f + .12), leaned(2.05, 2.4, f + .05), leaned(1.95, 1.45, D2 + .38)]
    tail = lambda t: .60 * (.45 + .55 * smoothstep(0, .16, t))
    ribbon(st, Band(long, (1, 0, .05), tail, fork=.055), (2, 20), 300, dens=.42, seed=31, soft=.05, cage=.20); ribbon(st, Band(short, (1, 0, -.05), tail, fork=.10), (2, 13), 240, dens=.42, seed=33, soft=.05, cage=.20)


def deck(st, b, k):
    """Planks and a rope on the upper side of a loop, so that people can walk over it."""
    n = 17; planks = []; t0, t1 = .50, .90
    for i in range(n):
        t = t0 + (t1 - t0) * i / (n - 1); S, T = table(6, 2, -.60, .60, t - .0075, t + .0075); lo = b.at(S, T, .04).reshape(-1, 3); up = b.at(S, T, .12).reshape(-1, 3); c = 7; f = [(j * c + a, (j + 1) * c + a, (j + 1) * c + a + 1, j * c + a + 1) for j in range(2) for a in range(6)]
        rim = [0, 7, 14] + list(range(15, 21)) + [13, 6] + list(range(5, 0, -1)); m = len(rim); g = Geo(np.vstack([up, lo]), f + [tuple(a + 21 for a in q[::-1]) for q in f] + [(rim[a], rim[a] + 21, rim[(a + 1) % m] + 21, rim[(a + 1) % m]) for a in range(m)]); planks.append(bevel(g, .016, 2, 50))
    st.hi(join(*planks), "plank")
    posts = np.linspace(t0 + .015, t1 - .01, 5)
    for s in (-1, 1):
        top = []
        for t in posts:
            a, up = b.at(ARR(s * .66), ARR(t), .0).ravel(), b.at(ARR(s * .66), ARR(t), 1.0).ravel(); up = unit(unit(up - a) + ARR(0, .8, 0)); e = a + up * .74; top.append(a + up * .66)
            st.both(lambda d: sweep([a, (a + e) / 2, e] if d else [a, e], HI(d, .052, .058), HI(d, 14, 4), up=(.3, 0, 1)), "plank", cage=.02, dens=.5)
        line = [];
        for p, q in zip(top, top[1:]): line += [p, (p + q) / 2 - ARR(0, .15, 0)]
        line.append(top[-1]); st.both(lambda d: sweep(spline(line, HI(d, 160, 9)), HI(d, .026, .030), HI(d, 10, 3), caps=False, up=(.3, 0, 1)), "rope", cage=.02, dens=.5)


def gift_moss(st):
    """The land that swallowed the present: a thick collar of moss around its foot, higher where it leans. It stays in every state."""
    def form(d):
        n, m = HI(d, 360, 26), HI(d, 60, 3); inner = ring(W2 - .25, D2 - .25, .6, 40, 12); i = np.linspace(0, len(inner), n, endpoint=False); inner = np.stack([np.interp(i, np.arange(len(inner) + 1), np.append(inner[:, k], inner[0, k])) for k in (0, 1)], 1)
        outer = inner * 1.0 + unit(inner) * 2.35; v, f = [], []
        for j in range(m + 1):
            k = j / m; q = inner + (outer - inner) * k; a = np.arctan2(q[:, 0], q[:, 1]); wob = noise(np.stack([np.sin(a) * 2, np.cos(a) * 2, a * 0], 1), 1, 6); e = q + unit(q) * (wob * .5 * k)[:, None]
            h = (.95 + .55 * wob + .35 * np.sin(a - .4)) * (1 - smoothstep(0, 1, k)) ** 1.15 - .45 * k ** 2; y = ground(e[:, 0], e[:, 1]) + h; v += list(np.stack([e[:, 0], y, e[:, 1]], 1))
        f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m) for i in range(n)]; g = Geo(v, f, [(j * n, (j + 1) * n) for j in range(m)]); 
        if d: p = g.v; g = push(g, np.abs(noise(p, 1.1, 3)) * .26 - .06 + np.abs(noise(p, 4.2, 4)) * .07 + noise(p, 13, 5) * .02)
        return g if normals(g)[:, 1].mean() > 0 else g.flip()
    st.both(form, "moss", cage=.30, dens=.42)


# ------------------------------------------------------------------ houses

def leaf(points, side, half, cup=.18, fork=0.0, shape=None, wave=0.0, seed=0):
    prof = shape or (lambda t: np.sin(np.clip(t * .97 + .03, 0, 1) ** .72 * math.pi) ** .75)
    return Band(points, side, lambda t: half * np.maximum(prof(t), .03), cup=cup, fork=fork, wave=(lambda s, t: wave * half * np.sin(t * 9 + seed + np.sign(s) * .8) * np.abs(s) ** 2) if wave else None)


def blade(st, b, mat, light, veins=7, h=.02, dens=.8, cage=.05, mark=None, back=None, nt=90, rib=.03, puff=.02):
    """A thick leaf with a middle rib and side veins. Its two faces are separate light parts."""
    def relief(s, t): a = np.abs(s); vein = np.abs(((t - a * .22) * veins) % 1 - .5) * 2; w = b.w(t); return (puff * (np.sin(np.clip(vein, 0, 1) * math.pi / 2) - 1) * smoothstep(.02, .15, a) * smoothstep(1.0, .8, a) + rib * np.exp(-(a / .05) ** 2) * (1 - .7 * t) - rib * .6 * np.exp(-((a - .11) / .05) ** 2))
    st.hi(thick(b, 44, nt, h, relief=relief), mat)
    if mark: S, T = table(34, 4, -mark[1], mark[1]); T = mark[0] + mark[2] * (1 - (np.abs(S) / mark[1]) ** 1.3) * 1.0 + (T - .5) * mark[3] * (1 - .6 * np.abs(S) / mark[1]); g = patch(b, S, T, 0); n = patch(b, S, T, 1.0); st.hi(Geo(g.v + (n.v - g.v) * (relief(S, T).reshape(-1, 1) + h / 2 + .004), g.f), mat + "mark")
    for k, g in enumerate(two_sided(b, *light, h * .5)): st.lo(g, mat if k == 0 or not back else back, cage=cage, dens=dens * (1 if k == 0 else .55))


def house_teapot(st):
    """House 0: a round old teapot. The spout is the chimney, the lid lies under big leaves."""
    prof = [(.66, -.16), (.66, .05), (.72, .10), (.90, .38), (1.00, .78), (.95, 1.15), (.76, 1.44), (.60, 1.56), (.60, 1.64)]; lo = [(.70, -.16), (.70, .08), (.90, .38), (1.005, .80), (.94, 1.18), (.74, 1.46), (.60, 1.62)]
    def body(d):
        if not d: return lathe(lo, 15, start=180)
        g = lathe(spline(prof, 130), 260); v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); return push(g, fbm(v, 1.5, 2, 4) * .022 + np.sin(v[:, 1] * 62 + np.sin(a) * 1.4) * .0022)
    st.both(body, "glaze", cage=.06)
    st.both(lambda d: lathe(fillet([(.62, 1.55), (.70, 1.58), (.70, 1.66), (.50, 1.86), (.24, 1.97), (0, 1.99)], .03, HI(d, 5, 0)) if d else [(.70, 1.56), (.70, 1.67), (.44, 1.90), (0, 2.0)], HI(d, 120, 10), start=180), "glaze", cage=.04, dens=.6)
    st.both(lambda d: lathe(spline([(.0, 1.95), (.09, 1.98), (.075, 2.07), (.15, 2.17), (.13, 2.29), (0, 2.33)], 40) if d else [(.09, 1.95), (.08, 2.07), (.155, 2.19), (.11, 2.30), (0, 2.33)], HI(d, 50, 6)), "glaze", cage=.05, dens=.8)
    # Spout with a torn lip, and a small iron hat above it.
    sp = [(.80, .52, 0), (1.08, .62, 0), (1.27, .90, 0), (1.36, 1.22, 0), (1.52, 1.47, 0)]; rr = lambda t: np.interp(t, [0, .3, .7, .92, 1], [.27, .20, .125, .125, .155])
    st.both(lambda d: sweep(spline(sp, HI(d, 90, 6)), rr(np.linspace(0, 1, HI(d, 90, 6))), HI(d, 60, 7), up=(0, 0, 1), seam_side=0), "glaze", cage=.05, dens=.9)
    st.hi(sweep([(1.505, 1.445, 0), (1.525, 1.478, 0)], .118, 40, up=(0, 0, 1)), "soot")
    st.both(lambda d: lathe(fillet([(.0, .17), (.10, .11), (.205, .04), (.205, .02), (.0, .05)], .006, HI(d, 3, 0)), HI(d, 50, 6)).rot("z", -14).move(1.555, 1.56, 0), "iron", cage=.04, dens=.7); st.hi(join(*[sweep([(1.52 + .10 * math.cos(a), 1.42, .10 * math.sin(a)), (1.56 + .13 * math.cos(a), 1.62, .13 * math.sin(a))], .010, 8) for a in (.5, 2.6, 4.7)]), "iron")
    # Handle, wrapped with cane.
    hd = spline([(-.84, 1.18, 0), (-1.10, 1.42, 0), (-1.38, 1.36, 0), (-1.47, 1.05, 0), (-1.32, .70, 0), (-1.06, .50, 0), (-.90, .46, 0)], 120)
    st.hi(sweep(hd, .070, 30), "glaze"); 
    wind = np.linspace(22, 88, 900); a = np.linspace(0, TAU * 21, 900); i = wind.astype(int); T = unit(np.gradient(hd, axis=0)); c = hd[i] + (hd[i + 1] - hd[i]) * (wind - i)[:, None]; up = ARR(0, 0, 1); side = np.cross(T[i], up)
    st.hi(sweep(c + (side * np.cos(a)[:, None] + up * np.sin(a)[:, None]) * .082, .024, 8, up=(.3, .2, 1)), "cane")
    st.lo(sweep(resample(hd, 9), .088, 5, caps=False), "glaze", cage=.05, dens=.9)
    # A break that somebody mended with metal staples.
    at = lambda turn, y, o=0.0: (lambda r: ARR(math.sin(turn) * (r + o), y, math.cos(turn) * (r + o)))(float(np.interp(y, [p[1] for p in prof], [p[0] for p in prof])))
    crack = [(.86, 1.40), (.80, 1.22), (.88, 1.08), (.79, .92), (.86, .78), (.80, .62)]; st.hi(sweep(spline([at(t, y, .004) for t, y in crack], 60), .010, 6), "soot")
    st.hi(join(*[sweep(fillet([at(t - .10, y - .02, -.01), at(t - .10, y - .02, .028), at(t + .10, y + .02, .028), at(t + .10, y + .02, -.01)], .015, 3), .015, 8) for t, y in ((.83, 1.30), (.835, 1.10), (.825, .90), (.83, .70))]), "brass")
    put = lambda turn, y, o=0.0, tip=0.0: (lambda g: g.rot("x", tip).move(0, y, float(np.interp(y + .2, [p[1] for p in prof], [p[0] for p in prof])) + o).rot("y", turn))
    door(st, lambda g: g.rot("x", 3).move(0, .10, .985), .52, .88); st.both(lambda d: soft_box(.72, .30, .40, .05, d, 4, .03, .02, 1).move(0, -.03, 1.10), "mossstone", cage=.04, dens=.7)
    window(st, put(-46, .66, .02, -6), .30, .34, True)
    window(st, put(172, .60, .02, -4), .34, .38, True)
    # The roof: leaves laid over the lid like a hat, held by a cord.
    for i, (turn, L, half, dip) in enumerate(((8, 1.30, .50, .0), (64, 1.18, .47, .03), (122, 1.26, .50, .0), (178, 1.20, .48, .02), (236, 1.28, .50, .0), (300, 1.22, .48, .04))):
        f = lambda r, y: ARR(0, y, r); P = [f(.02, 2.10 + .012 * i), f(.34, 2.03 + .014 * i), f(.70, 1.83 + .012 * i), f(.99, 1.55 - dip), f(1.0 + .22 * (L - 1), 1.30 - dip), f(1.20 + .3 * (L - 1), 1.10 - dip)]
        R = Geo(P + [(1, 0, 0)], []).rot("y", turn).v; blade(st, leaf(R[:-1], R[-1], half, cup=-.16, wave=.05, seed=i, shape=lambda t: np.interp(t, [0, .10, .30, .55, .78, .92, 1], [.20, .52, .90, 1.0, .74, .34, .04])), "roofleaf", (2, 4), 7, .024, dens=1.0, cage=.09, back="leafback", rib=.045, puff=.034)


# ------------------------------------------------------------------ plants and lights

def clover(st, k=0):
    """Clover as tall as a house: three heads at three heights, and rain that stays in the leaves."""
    heads = [((.16, 2.15, .10), .98, 14, (10, 0)), ((-.62, 1.52, .30), .80, 62, (14, 12)), ((.52, 1.02, .58), .66, 100, (16, -10))]
    for h, (top, size, turn, tip) in enumerate(heads):
        top = np.array(top); foot = ARR(top[0] * .10, -.15, top[2] * .10 - .05); line = [foot, foot * .6 + ARR(top[0] * .25, top[1] * .38, top[2] * .1), ARR(top[0] * .75, top[1] * .78, top[2] * .7), top]
        st.both(lambda d: sweep(spline(line, HI(d, 50, 3)), np.linspace(.060, .036, HI(d, 50, 3)) * (.7 + .3 * size), HI(d, 20, 3), caps=False, up=(1, 0, 0)), "stem", cage=.03, dens=.5)
        for i in range(3):
            P = Geo([(0, .0, .02), (0, .10, .22), (0, .16, .50), (0, .11, .80), (0, -.02, 1.04), (1, 0, 0)], []).scale(size, size, size).rot("y", 120 * i + turn).rot("x", tip[0]).rot("z", tip[1]).v; side = Geo([(1, 0, 0)], []).rot("y", 120 * i + turn).rot("x", tip[0]).rot("z", tip[1]).v[0]
            b = leaf(P[:-1] + top, side, .54 * size, cup=.26, fork=.17, wave=.05, seed=h * 3 + i, shape=lambda t: np.interp(t, [0, .10, .30, .55, .78, .93, 1], [.08, .30, .72, 1.0, 1.04, .90, .62]))
            blade(st, b, "clover", (2, 4), 8, .018 * size, dens=1.0 if h == 0 else .80, cage=.06, mark=(.36, .84, .20, .17), back="leafback", rib=.030, puff=.022)
            for a, t, q in ((.30, .30, .050), (-.42, .55, .036), (.10, .72, .042), (.55, .62, .024)): st.hi(ball(q * size, 20, 12, .5).move(*b.at(ARR(a), ARR(t), .016).ravel()), "drop")


def fern(st):
    """Six fronds that bend outward from one crown. Between the leaflets is air."""
    for i, (turn, L, up) in enumerate(((10, 1.75, 1.75), (80, 1.45, 1.30), (150, 1.70, 1.60), (222, 1.45, 1.25), (292, 1.65, 1.70))):
        s = lambda r, y: ARR(0, y, r); P = [s(.03, -.12), s(.12, up * .42), s(.36, up * .80), s(.74 * L / 1.3, up * .98), s(L * .84, up * .88), s(L, up * .66)]; R = Geo(P + [(1, 0, 0)], []).rot("y", turn).v
        b = Band(R[:-1], R[-1], lambda t: np.interp(t, [0, .22, .36, .55, .78, 1], [0, 0, .30, .44, .30, .03]), cup=-.22); n = 9
        st.both(lambda d: sweep(b.p[np.linspace(0, 399, HI(d, 60, 6)).astype(int)], np.linspace(.034, .010, HI(d, 60, 6)), HI(d, 12, 3), caps=False, up=(1, 0, 0) if abs(math.cos(math.radians(turn))) > .5 else (0, 0, 1)), "fernrib", cage=.02, dens=.4)
        ts = .28 + .69 * (np.arange(n) / (n - 1)) ** .92; step = np.gradient(ts); front, back, hi = [], [], []
        for t, dt in zip(ts, step):
            for sd in (-1, 1):
                T3, S3 = ARR(t - dt * .46, t + dt * .52, t + dt * .85), ARR(0, 0, sd)          # one leaflet: broad at the rib, pointed, and swept forward
                p = b.at(S3, np.minimum(T3, 1), .0); nrm = unit(b.at(ARR(0), ARR(t), 1.0) - b.at(ARR(0), ARR(t), 0.0))[0]
                q = p if sd > 0 else p[[1, 0, 2]]; tri = [(0, 1, 2)]; c = np.cross(q[1] - q[0], q[2] - q[0]); tri = tri if c.dot(nrm) > 0 else [(0, 2, 1)]
                front.append(Geo(q + nrm * .006, tri)); back.append(Geo(q - nrm * .006, [tri[0][::-1]]))
                mid = q.mean(0); wide = mid + (q - mid) * 1.22; hi.append(Geo(np.vstack([wide + nrm * .0075, wide - nrm * .0075]), [tri[0], tuple(a + 3 for a in tri[0][::-1])]))
                m = 7; K = (np.arange(m) + .4) / m          # the detailed leaflet: two rows of small round lobes on its own rib
                A, B, C = p[0], p[1], p[2]; mid0 = (A + B) / 2
                for e in K:
                    for o, base in ((A, 1), (B, -1)):
                        w = 1.10 * (1 - e) + .10; c0 = mid0 + (C - mid0) * e; edge = c0 + (o - mid0) * w; lob = ball(1, 10, 6); ax = edge - c0; l = np.linalg.norm(ax); along = unit(C - mid0) * np.linalg.norm(C - mid0) / m * .74; hi.append(Geo((c0 + edge) / 2 + lob.v[:, :1] * ax * .56 + lob.v[:, 2:] * along + lob.v[:, 1:2] * nrm * .010, lob.f))
        st.hi(join(*hi), "fern"); st.lo(join(*front), "fern", cage=.03, dens=.85); st.lo(join(*back), "fernback", cage=.03, dens=.5)


def fern_rolled(st):
    """The same plant before it opens: three young fronds, rolled like snails, with brown scales."""
    for i, (turn, H, R0) in enumerate(((20, 1.55, .27), (150, 1.12, .22), (265, .80, .17))):
        a = np.linspace(-.5 * math.pi, 2.15 * TAU - .5 * math.pi, 140); r = R0 * np.exp(-(a + .5 * math.pi) * .135); spiral = np.stack([np.linspace(0, .05, 140), H + r * np.sin(a + .5 * math.pi), .30 - r * np.cos(a + .5 * math.pi)], 1); stalk = spline([(0, -.15, .10), (0, H * .35, .06), (0, H * .75, .02), tuple(spiral[0])], 60)[:-1]; line = np.vstack([stalk, spiral]); rad = np.concatenate([np.linspace(.058, .066, 59), .066 * np.exp(-np.linspace(0, 1.5, 140))]) * (.7 + .3 * H / 1.5)
        fix = lambda g: g.rot("y", turn).move(.10 * math.sin(math.radians(turn)), 0, .10 * math.cos(math.radians(turn)))
        st.hi(fix(sweep(line, rad, 18, up=(1, 0, 0))), "fernrib"); beads = []
        for j in range(62, 196, 3):
            for s in (-1, 1): beads.append(ball(1, 10, 6).scale(rad[j] * .75, rad[j] * .75, rad[j] * .75).move(*(line[j] + ARR(s * rad[j] * .85, 0, 0) + unit(ARR(0, H, .30) - line[j]) * rad[j] * .5)))
        st.hi(fix(join(*beads)), "fern")
        k = np.concatenate([[0, 30], np.linspace(58, 175, 12)]).astype(int); st.lo(fix(sweep(line[k], rad[k] * 1.18, 4, up=(1, 0, 0), shape=None)), "fernrib", cage=.05, dens=.8)


def lantern(st):
    """A red paper lantern on a bent stick. The paper is patched, and its ribs show."""
    line = spline([(0, -.2, 0), (.03, .6, .02), (-.05, 1.35, 0), (.04, 2.05, .01), (.26, 2.42, 0), (.56, 2.44, 0), (.70, 2.30, 0)], HI(True, 120, 8))
    def pole(d):
        k = HI(d, 120, 9); p = resample(line, k); t = np.linspace(0, 1, k); g = sweep(p, np.interp(t, [0, .1, .6, 1], [.075, .058, .046, .024]), HI(d, 30, 5), up=(0, 0, 1))
        if d: v = g.v; g = push(g, fbm(v * [6, 1, 6], 1.4, 3, 2) * .012 + sum(np.exp(-((v[:, 1] - y) / .035) ** 2) for y in (.42, .98, 1.55, 1.98)) * .016)
        return g
    st.both(pole, "stick", cage=.03, dens=.8)
    st.hi(join(*[ball(1, 40, 20).scale(a, b, c).move(x, y, z) for x, y, z, a, b, c in ((.10, .0, .05, .17, .13, .15), (-.11, .0, .07, .14, .11, .13), (.0, .0, -.12, .16, .12, .13))]), "mossstone"); st.lo(lathe([(.27, -.12), (.23, .06), (.05, .14)], 7), "mossstone", cage=.09, dens=.6)
    C = ARR(.70, 1.82, 0); st.both(lambda d: sweep([C + ARR(0, .28, 0), C + ARR(0, .50, 0)], HI(d, .010, .014), HI(d, 8, 3), caps=False), "cane", cage=.012, dens=.5)
    pr = lambda a: (.285 * np.cos(a) ** .72, .30 * np.sin(a))
    def paper(d):
        n = HI(d, 130, 6); a = np.linspace(-1.22, 1.22, n + 1); g = lathe([pr(q) for q in a], HI(d, 150, 10), start=180)
        if d: v = g.v; k = np.arctan2(v[:, 0], v[:, 2]); g = push(g, -np.abs(np.sin((v[:, 1] + .02 * np.sin(k)) * 38)) ** 5 * -.007 + fbm(v, 5, 2, 3) * .010 - .006)
        return g.move(*C)
    st.both(paper, "lanternred", cage=.03, dens=1.5)
    for y, r in ((-.285, .135), (.285, .135)): st.both(lambda d: lathe(fillet([(0, -.035), (r, -.035), (r, .035), (0, .035)], .010, HI(d, 3, 0)), HI(d, 50, 8)).move(*(C + ARR(0, y, 0))), "lacquer", cage=.015, dens=.7)
    st.hi(join(*[sweep(spline([C + ARR(math.sin(a) * r, y, math.cos(a) * r) for y, r in ((-.32, .02), (-.42, .035), (-.56, .045))], 10), .008, 6, up=(1, 0, .3)) for a in np.linspace(0, TAU, 12)[:-1]] + [ball(.034, 20, 12).move(*(C + ARR(0, -.345, 0)))]), "lanterncord")
    st.lo(lathe([(.058, -.24), (.030, -.02), (0, 0)], 5).move(*(C + ARR(0, -.32, 0))), "lanterncord", cage=.03, dens=.6)


# ------------------------------------------------------------------ surfaces

def upright(s):
    """The place as if the present stood straight, so that the print follows the box."""
    n = s.n.new("ShaderNodeVectorRotate"); n.rotation_type = "EULER_XYZ"; n.invert = True; s.l.new(s.pos, n.inputs["Vector"]); n.inputs["Rotation"].default_value = (math.radians(PITCH), 0, math.radians(ROLL)); return n.outputs[0]


def upright_normal(s):
    n = s.n.new("ShaderNodeVectorRotate"); n.rotation_type = "EULER_XYZ"; n.invert = True; s.l.new(s.geo.outputs["Normal"], n.inputs["Vector"]); n.inputs["Rotation"].default_value = (math.radians(PITCH), 0, math.radians(ROLL)); return n.outputs[0]


def mossy(s, c, up, low=None, color=("#2c5230", "#6f9a48")):
    """Moss on what looks up, and moss that climbs from the ground."""
    n = s.noise(1.5, 6, rough=.65); f = s.noise(9, 4); k = s.ramp(s.add(s.mul(s.normal(1), .5), s.add(n, s.mul(f, .25))), 1.18 - up, 1.30 - up)
    if low is not None: k = s.big(k, s.ramp(s.sub(s.add(s.mul(s.sub(n, .5), 2.2), s.mul(s.sub(f, .5), .5)), s.mul(s.axis(1), 1.0)), low, low + .22))
    return s.mix(k, c, s.mix(s.ramp(f, .3, .7), *color)), k


def surfaces():
    s = mats.Surface("paper"); p = upright(s); q = upright_normal(s); x, y, z = (s.axis(i, p) for i in range(3)); flat = s.ramp(s.math("ABSOLUTE", s.axis(1, q)), .6, .8); wob = s.mul(s.sub(s.noise(1.1, 2), .5), .10)
    u = s.add(s.add(x, z), wob); v = s.add(s.mul(y, s.inv(flat)), s.mul(s.sub(x, z), flat)); saw = s.math("PINGPONG", u, .55); broad = s.ramp(saw, .285, .300); thin = s.mul(s.ramp(saw, .205, .215), s.ramp(saw, .245, .235))
    n = s.noise(.9, 5); f = s.noise(8, 5, rough=.65); c = s.mix(s.ramp(n, .3, .7), "#e2cfa6", "#f2e6c8"); fade = s.ramp(s.add(n, s.mul(f, .5)), .50, .95, .92, .45); c = s.mix(s.mul(broad, fade), c, "#4f9a96"); c = s.mix(s.mul(thin, fade), c, "#d39a3c")
    grid = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.add(s.math("DIVIDE", u, 1.1), .5), grid.inputs[0]); s.l.new(s.math("DIVIDE", v, .74), grid.inputs[1]); dot = s.ramp(s.cells(1.0, vec=grid.outputs[0], random=0.0), .115, .095); c = s.mix(s.mul(dot, fade), c, "#f4e6c0")
    edge = s.edge(.06); c = s.mix(s.mul(s.ramp(s.add(s.mul(edge, .7), s.mul(s.sub(f, .5), 1.1)), .32, .52), .85), c, "#fbf4e2"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.35)), .75), c, "#6a5236")
    streak = s.ramp(s.noise(1.0, 4, s.stretch(3.2, .22, 3.2, p)), .52, .74); c = s.mix(s.mul(s.mul(streak, s.inv(flat)), .32), c, "#6f6a4c")
    soak = s.ramp(s.sub(s.add(y, s.mul(s.sub(s.noise(.8, 4, s.stretch(1.6, .5, 1.6, p)), .5), -2.6)), 0.0), 1.7, .5); c = s.mix(s.mul(soak, .50), c, "#7d7448"); lidlow = s.mul(s.ramp(y, 2.55, 3.35), s.ramp(y, 3.50, 3.40)); burnt = s.mul(lidlow, s.ramp(s.add(s.noise(1.1, 4), s.mul(s.ramp(z, 1, 3), .12)), .42, .66)); c = s.mix(s.mul(burnt, .88), c, "#1f1512")
    c, k = mossy(s, c, -.02, .95); s.finish(c, s.add(s.sub(.66, s.mul(soak, .22)), s.mul(k, .2)), s.add(s.mul(f, .5), s.mul(k, s.noise(22, 3))), .4, .03)
    s = mats.Surface("ribbon", glow=.16); s.soft = .15; n = s.noise(.8, 4); f = s.noise(5, 5, rough=.65); weave = s.noise(46, 2); c = s.mix(s.ramp(n, .3, .7), "#a8141c", "#d42a28"); c = s.mix(s.mul(s.ramp(f, .56, .80), .35), c, "#e85a44"); c = s.mix(s.mul(s.edge(.03), .45), c, "#f08a6a"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.30)), .8), c, "#4a0814"); wet = s.ramp(s.noise(1.3, 4, s.stretch(1.5, .5, 1.5)), .50, .66); c = s.mix(s.mul(wet, .30), c, "#6e0c18")
    s.finish(c, s.sub(s.add(.62, s.mul(s.sub(weave, .5), .2)), s.mul(wet, .16)), s.add(weave, s.mul(f, .8)), .35, .014)
    s = mats.Surface("ribbonline"); n = s.noise(6, 4); c = s.mix(s.ramp(n, .35, .7), "#e0b060", "#f6e0a8"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .6), c, "#7a3018"), .5, s.noise(60, 2), .3, .008)
    s = mats.Surface("moss"); s.soft = .15; n = s.noise(.9, 5); f = s.noise(7, 5, rough=.7); i = s.cells(5.5, random=1.0); up = s.normal(1); c = s.mix(s.ramp(n, .3, .7), "#1f3f28", "#3b6a36"); c = s.mix(s.mul(s.ramp(s.add(s.mul(up, .35), f), .62, .98), .6), c, "#6f9548"); c = s.mix(s.mul(s.ramp(i, .45, .15), .25), c, "#a9c674"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.40)), .85), c, "#0e2218"); s.finish(c, .85, s.add(s.noise(20, 4), s.mul(f, .6)), .8, .05)
    for nm, a, b in (("crate", "#b98654", "#7c4f30"), ("crateframe", "#8f6238", "#573620")):
        s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(1.0, 6, s.stretch(1.0, 7, 1.0), rough=.62, warp=.5); f = s.noise(4, 4, s.stretch(1.2, 9, 1.2)); c = s.mix(s.ramp(g, .30, .68), b, a); c = s.mix(s.mul(i, .38), c, b); c = s.mix(s.mul(s.ramp(f, .55, .72), .45), c, b); c = s.mix(s.mul(s.edge(.05), .6), c, "#ecc890"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.22)), .85), c, "#1e100c"); c = s.mix(s.mul(s.ramp(s.noise(.7, 4), .52, .70), .35), c, "#6d7356"); c, k = mossy(s, c, -.02, .75); s.finish(c, .74, s.add(g, s.mul(f, .5)), .6, .03)
    mats.plain("ember", "#ff8a2a", .4, glow=1.0, vary=.35, scale=4, shade=False)
    s = mats.Surface("embers", glow=1.0); s.soft = 1; n = s.noise(1.0, 4); f = s.noise(5, 4); k = s.mul(s.ramp(s.add(n, s.mul(s.sub(f, .5), .5)), .50, .80), s.ramp(s.axis(2), -1.5, 2.0, .35, 1.0)); s.finish(s.mix(s.ramp(k, .5, 1.0), s.mix(k, "#140c0a", "#ff5a14"), "#ffc060"), .7)
    # Glaze that ran down over raw clay.
    s = mats.Surface("glaze"); y = s.axis(1); x = s.axis(0); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); run = s.noise(1.0, 3, s.round_y(3.2, .0, 0)); far = s.ramp(s.math("ABSOLUTE", x), 1.0, 1.05); line = s.add(.16, s.mul(run, .62)); g = s.big(s.ramp(s.sub(y, line), .0, .03), far); thickline = s.mul(s.ramp(s.sub(y, line), .16, .03), g); n = s.noise(2.0, 5); f = s.noise(26, 4)
    raw = s.mix(s.ramp(s.noise(5, 5), .3, .7), "#a8623c", "#cf8e5c"); blue = s.mix(s.ramp(n, .32, .70), "#2f6f94", "#6fb0bc"); pool = s.ramp(s.noise(1.0, 4, s.round_y(5.5, .8, 0)), .42, .72); blue = s.mix(s.mul(pool, .75), blue, "#dfe4cf"); blue = s.mix(s.mul(thickline, .75), blue, "#1f4e78"); blue = s.mix(s.mul(s.ramp(f, .64, .74), .5), blue, "#7a4a30"); crackle = s.ramp(s.cells(9, "DISTANCE_TO_EDGE"), .030, .008); blue = s.mix(s.mul(crackle, .34), blue, "#3a3a3c")
    c = s.mix(g, raw, blue); chip = s.ramp(s.add(s.mul(s.edge(.03), .75), s.mul(s.sub(s.noise(17, 5), .5), 1.2)), .50, .56); c = s.mix(s.mul(chip, .9), c, "#c58a5c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), .75), c, "#2c1f22")
    foot = s.ramp(s.add(y, s.mul(s.sub(s.noise(4, 5), .5), .55)), .16, .04); c = s.mix(s.mul(foot, .85), c, "#5b6f2c"); s.finish(c, s.add(s.add(.22, s.mul(s.inv(g), .58)), s.add(s.mul(chip, .4), s.mul(foot, .5))), s.add(s.mul(g, .8), s.mul(n, .5)), .35, .012)
    mats.plain("soot", "#241a18", .9, vary=.4); mats.steel("iron", "#4a4c58", .5, (8, 8, 8), "#25252e", metal=.6); mats.steel("brass", "#c8923c", .34, (8, 8, 8), "#5a3a18", metal=.8)
    mats.wood("trim", "#d8b47a", "#8a5a34", (7, 1.5, 7), .62); mats.wood("doorwood", "#c08a3a", "#7c5026", (9, 1, 9), .55); mats.wood("plank", "#c69a66", "#7a5234", (3, 3, 3), .75); mats.wood("stick", "#8a6844", "#4c3526", (6, 1, 6), .8); mats.plain("rope", "#dcc08a", .85); mats.plain("cane", "#c8a060", .7, vary=.3); mats.plain("lacquer", "#33221e", .35); mats.stone("mossstone", "#93958a", "#5a5f58", "#c8c8b4", moss="#7f963a")
    p = mats.Surface("pane", glow=1.0, glass=1.0); p.finish(p.mix(p.ramp(p.noise(3, 2), .3, .7), "#ffae48", "#ffd884"), .16, p.noise(14, 2), .05)
    # Leaves: light from above, dark ribs toward the foot, wet.
    for nm, dark, mid, light, r in (("roofleaf", "#27562c", "#548c3a", "#a3c45a", .42), ("clover", "#1a5236", "#3c8646", "#8cc060", .40), ("fern", "#1f5a30", "#4c9440", "#a4cc5c", .55), ("fernback", "#25501f", "#4c7c2e", "#8fae48", .65), ("leafback", "#4a7440", "#7ea45c", "#b8cc88", .62)):
        s = mats.Surface(nm, sway=1); s.soft = .25; n = s.noise(1.8, 4); f = s.noise(5, 3); c = s.mix(s.ramp(n, .3, .7), s.mix(.40, dark, mid), mid); c = s.mix(s.mul(s.ramp(s.add(s.mul(s.normal(1), .3), f), .66, .98), .35), c, light); c = s.mix(s.mul(s.edge(.03), .75), c, light); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .8), c, dark); c = s.mix(s.mul(s.sub(1.0, s.cavity(.16)), .8), c, dark); c = s.mix(s.mul(s.ramp(s.noise(3.1, 5, rough=.7), .66, .74), .55), c, "#b08a3c"); s.finish(c, s.add(r, s.mul(s.sub(f, .5), .3)), s.add(f, n), .3, .012)
    s = mats.Surface("clovermark", sway=1); s.soft = .25; s.finish(s.mix(s.ramp(s.noise(8, 4), .3, .7), "#62a860", "#9cc97e"), .45)
    s = mats.Surface("stem", sway=1); s.finish(s.mix(s.ramp(s.axis(1), .1, 1.6), "#7a5a48", "#6fa24a"), .5, s.noise(8, 3), .2); s = mats.Surface("fernrib", sway=1); s.finish(s.mix(s.ramp(s.add(s.axis(1), s.mul(s.noise(14, 4), .9)), .35, 1.0), "#7a4e2c", "#7fa840"), .6, s.noise(22, 3), .4, .01)
    s = mats.Surface("drop", glass=1.0, sway=1); s.soft = .6; s.finish(s.mix(s.ramp(s.normal(1), -.2, .9), "#4f9a72", "#eafff2"), .05)
    s = mats.Surface("lanternred", glow=.85); s.soft = .3; y = s.axis(1); n = s.noise(5, 4); c = s.mix(s.ramp(n, .3, .7), "#d42a1c", "#f0502c"); mid = s.ramp(s.math("ABSOLUTE", s.sub(y, 1.82)), .28, .02); c = s.mix(s.mul(mid, .55), c, "#ff8a3c"); rib = s.math("POWER", s.math("ABSOLUTE", s.math("SINE", s.mul(y, 38))), 7); c = s.mix(s.mul(rib, .55), c, "#7a1010"); s.finish(c, .6, n, .2)
    mats.plain("lanterncord", "#c22a22", .8, vary=.3)


ALL = {"giftribbon": gift_ribbon, "giftpaper": gift_paper, "giftbox": gift_box, "giftmoss": gift_moss, "teapot0": house_teapot, "clover0": clover, "fern0": fern, "fernroll0": fern_rolled, "lantern0": lantern}
VIEW = {"giftribbon": (2.4, 18), "giftpaper": (2.0, 11), "giftbox": (2.0, 11), "giftmoss": (.0, 13), "teapot0": (1.1, 3.6), "clover0": (1.2, 3.2), "fern0": (.9, 3.4), "fernroll0": (.8, 2.2), "lantern0": (1.25, 3.1)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("green", 1024 if "small" in sys.argv else 2048, ao=.16, margin=.0024); surfaces()
    for i, n in enumerate(names): st.model(n, ((i % 4) * 26.0, 0, (i // 4) * -26.0)); ALL[n](st)
    say(st.triangles()); st.heavy(24)
    if "count" in DO: sys.exit()
    V = []
    for n in names: h, w = VIEW[n]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 16, c, w), (205, 20, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/green-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=520)
    if "bake" in DO: st.bake(tint=(.42, .28, .40))
    if "bake" in DO or "mesh" in DO: st.write((66, 58), low=(54, 42))
