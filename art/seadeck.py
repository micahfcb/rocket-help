"""The deck of the ferry, where the last fire of the sea planet burns. The same ship as in sea.py, large, because the rocket flies over its planks.
    python art/seadeck.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. It is the ship of sea.py: blue plates, a cream line, a red belly, a rope as the smile, porthole covers as lids, leeboards as fins, a chimney with a soft lip.
 2. The middle of the deck is flat and empty. The fires stand there. All things stand at the edge.
 3. The deck is what the eye sees all the time: wide planks with tar between them, uneven, pale where the salt dried. It gets the most texture.
 4. The chimney is open. Fires and water come out of it, and its inside is black.
 5. Bow at +z, origin on the planks in the middle, water one metre below. The game turns it around.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sea
from sea import *
from village import _fine, _flat

A, B, WATER_Y = 4.5, 8.5, -1.0
HOLE, HOUSE = 4.4, 6.75            # chimney and wheelhouse, on the way to the bow
EYE_K, EYE_H, BIG = .745, -.52, 2.15
COVER = {"hull": "bighull", "flukepaint": "bigblue", "hullplain": "bigblue", "lidpaint": "bigblue"}


class Side:
    """The hull around the deck. k: angle from the bow, y: height over the planks."""
    def reach(s, y): return 1.36 * np.sqrt(np.maximum(1e-4, 1 - ((np.asarray(y, float) + 2.0) / 2.75) ** 2))
    def at(s, k, y, off=0.0):
        k, y = np.asarray(k, float), np.asarray(y, float); r = s.reach(y); p = np.stack(np.broadcast_arrays(np.sin(k) * A * r, y, np.cos(k) * B * r), -1)
        return p if np.ndim(off) == 0 and off == 0 else p + s.out(k, y) * (np.reshape(off, (-1, 1)) if np.ndim(off) else off)
    def out(s, k, y):
        e = 1e-3; k, y = np.asarray(k, float), np.asarray(y, float); n = np.cross(s.at(k + e, y) - s.at(k - e, y), s.at(k, y + e) - s.at(k, y - e)); return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
S = Side()
def spot(k, y, off=0.0): return frame(S.at(k, y, off), S.out(k, y))
def level(k, y, up): o = S.out(k, y) * [1, 0, 1]; return unit(unit(o) + [0, up, 0])         # outward, but not up along the round hull
def fin_place(s): return frame(S.at(s * 1.62, -.42, .26), level(s * 1.62, -.42, .66))
def big_eye(s): n = unit(level(s * EYE_K, EYE_H, .42) + [0, 0, .20]); return frame(S.at(s * EYE_K, EYE_H) - n * .02 + [0, .12, 0], n)
class Via:
    """Everything that a function of sea.py makes gets another place and size, and the paint of this ship."""
    def __init__(s, st, t): s.st, s.t = st, t
    def __getattr__(s, n): return getattr(s.st, n)
    def hi(s, g, mat, hard=40): s.st.hi(moved(g, s.t), COVER.get(mat, mat), hard)
    def lo(s, g, mat, cage=.02, like=None, **k): s.st.lo(moved(g, s.t), COVER.get(mat, mat), cage=cage * BIG, like=None if like is None else moved(like, s.t), **k)
    def both(s, make, mat, smooth=False, **k): g = make(True); s.hi(g, mat); s.lo(make(False), mat, like=g if smooth else None, **k)
def turned(st, first): repeat(st, first, [T(0), T(180)])
def outline(k, r=1.0): return np.stack([np.sin(k) * A * r, 0 * k, np.cos(k) * B * r], -1)


def deckship(st):
    for s, l in ((-1, "R"), (1, "L")): R, p = big_eye(s); st.bone("eye" + l, p, R); st.bone("lid" + l, p, R); R, p = fin_place(s); st.bone("fin" + l, p, R)
    tail_at = (np.eye(3) * 2.2, np.array([0, -1.55, -9.9 + 2.9 * 2.2])); go = lambda p: np.array(p, float) * 2.2 + tail_at[1]; st.bone("tail", go((0, -.05, -2.6))); st.bone("fluke", go((0, sea.SUNK, -4.30)), None, "tail")
    planks(st); hull(st)
    for s, l in ((-1, "R"), (1, "L")):
        R, p = big_eye(s); at = (R * BIG, p); v = Via(st, (np.eye(3), np.zeros(3))); e = sea.EYE_R
        st.both(lambda d: moved(loop([(math.cos(a) * e * 1.10, math.sin(a) * e * 1.10, -.02) for a in np.arange(HI(d, 90, 20)) / HI(d, 90, 20) * TAU], .050, HI(d, 20, 5)), at), "bigblue", cage=.10, dens=.8)
        first = count(st); sea.eyeball(v, at, "eye" + l); alone(st, (0, 24 + 5 * s, 0), *first); first = count(st); sea.lid(v, at, "lid" + l, s); alone(st, (0, 44 + 5 * s, 0), *first)
        F = fin_place(s); first = count(st); sea.leeboard(v, (F[0] * 2.0, F[1]), "fin" + l, s); alone(st, (0, 64 + 6 * s, 0), *first)
    # The cheeks, the portholes and the rope that is the smile.
    first = count(st); c = lambda d: lathe([(0, .08), (.42, .07), (.54, .03), (.57, -.08)], HI(d, 80, 14)).rot("x", 90); st.both(c, "redlead", cage=.08, dens=.8); st.hi(join(*[ball(.028, 8, 5).move(math.cos(a) * .46, math.sin(a) * .46, .072) for a in np.arange(14) / 14 * TAU]), "redlead"); repeat(st, first, [spot(s * 1.18, -.62, .03) for s in (-1, 1)])
    first = count(st); porthole(st, .30); repeat(st, first, [spot(s * k, -.58, .02) for s in (-1, 1) for k in (2.02, 2.26, 2.50, 2.74)])
    k = np.linspace(-1, 1, 160); line = lambda k: S.at(k * 1.02, -1.50 + .72 * np.abs(k) ** 2.3, .08); g = rope(line(k), .15, True, per=34); st.hi(g, "ropethick"); st.lo(rope(line(np.linspace(-1, 1, 25)), .15, False, 5), "ropethick", cage=.07, dens=.8)
    st.both(lambda d: join(*[ball(.20, HI(d, 24, 6), HI(d, 14, 4)).move(*p) for p in line(np.array([-1.0, 1.0]))]), "ropethick", cage=.05, dens=.7)
    first = count(st); sea.tail(Via(st, tail_at)); alone(st, (0, 90, 0), *first)
    rail(st); chimney(st); house(st); cargo(st)


def planks(st):
    """Half of the deck. The other half is the same, turned around."""
    q = np.random.RandomState(8); n, out = 30, []; w = 2 * A / n; end = lambda x: B * math.sqrt(max(0, 1 - (x / A) ** 2))
    for i in range(n):
        x0, x1 = -A + i * w + .011, -A + (i + 1) * w - .011; cuts = [0.0, *sorted(q.uniform(.16, .84, 2)), 1.0]; far_ = max(end(x0), end(x1))
        for a, b in zip(cuts, cuts[1:]):
            z = lambda x, t, g: min(t * far_ + g, end(x)); c = [(x0, z(x0, a, .008 if a else -.2)), (x1, z(x1, a, .008 if a else -.2)), (x1, z(x1, b, -.008)), (x0, z(x0, b, -.008))]
            if c[2][1] - c[1][1] < .08 or c[3][1] - c[0][1] < .08: continue
            g = _fine(bevel(prism([(x, -zz) for x, zz in c][::-1], .09), .014, 2, 40), .22).rot("x", -90); up = q.uniform(-.007, .007); g = push(g, fbm(g.v, 1.6, 3, i) * .010); out.append(g.move(0, -.045 + up, 0))
    first = count(st); st.hi(join(*out), "deckplank"); k = np.linspace(-math.pi / 2, math.pi / 2, 60); st.hi(facing(Geo(np.concatenate([outline(k, .999) - [0, .035, 0], [[0, -.035, -.3]]]), [tuple(range(61))], []), 5, (0, 1, 0)), "tar")
    k = np.linspace(-math.pi / 2, math.pi / 2, 17); v = np.concatenate([[[0, 0, 0]], outline(k, .52), outline(k, 1.0)]); f = [(0, 1 + i, 2 + i) for i in range(16)] + [(1 + i, 18 + i, 19 + i, 2 + i) for i in range(16)]; st.lo(facing(Geo(v, f, [(1, 0), (0, 17)]), 24, (0, 1, 0)), "deckplank", cage=.05, dens=1.0); turned(st, first)


def hull(st):
    """Plates that lie over each other. Half of it, twice."""
    rows = 6; y0, y1 = -3.5, -.20
    def skin(d):
        if not d: return facing(surf(lambda k, y: S.at(k, y), 0, 0, us=np.linspace(0, math.pi, 21), vs=(-3.3, -2.5, -1.7, -1.05, -.55, -.20)), 21 * 3 + 9, (1, 0, 0))
        def f(k, y): t = (y - y0) / (y1 - y0); row = np.floor(t * rows + .001); a = (k * 3.4 + .5 * (row % 2)) % 1; e = np.minimum(a, 1 - a) * 2.0; own = np.sin(np.floor(k * 3.4 + .5 * (row % 2)) * 3.1 + row * 5); p = S.at(k, y); return S.at(k, y, .022 * (row % 2) + .020 * np.exp(-(e / .022) ** 2) + .018 * own + fbm(p, .7, 3, 5) * .05)
        return facing(surf(f, 760, 240, 0, math.pi, y0, y1), 761 * 200 + 300, (1, 0, 0))
    first = count(st); st.both(skin, "bighull", cage=.22, dens=.72, smooth=True); b = ball(.026, 6, 4); riv = [S.at(k, y0 + (y1 - y0) * j / rows + .06, .024) for j in (3, 4, 5) for k in np.arange(.02, math.pi, .034)] + [S.at((c + .5 * ((j + 1) % 2)) / 3.4 + .024, y0 + (y1 - y0) * (j + t) / rows, .034) for j in (3, 4, 5) for c in range(11) for t in (.25, .5, .75)]; st.hi(join(*[b.move(*p) for p in riv]), "bighull"); turned(st, first)
    prof = [(1.050, -.30), (1.066, -.10), (1.064, .10), (1.045, .17), (1.012, .17), (.992, .10), (.992, -.05)]
    def rim(d):
        n = HI(d, 260, 20); k = np.linspace(0, math.pi, n + 1); pr = fillet([(r, y, 0) for r, y in prof], .012, 4)[:, :2] if d else np.array([prof[i] for i in (0, 2, 3, 4, 6)]); v = np.concatenate([outline(k, r) + np.stack([0 * k, y + 0 * k, 0 * k], -1) for r, y in pr]); g = facing(Geo(v, grid(n, len(pr) - 1), [(0, 1)]), (n + 1) * (len(pr) // 2) + n // 2, (0, 1, 0)); return push(g, fbm(g.v, 1.5, 3, 4) * .012) if d else g
    first = count(st); st.both(rim, "creampaint", cage=.05, dens=.62); turned(st, first)


def rail(st):
    """Twelve posts with a rope from one to the next. Paper lamps stand on them: `decklantern`."""
    ks = (np.arange(12) + .5) / 12 * TAU; P = [outline(np.array(k), 1.028) for k in ks]; first = count(st); post(st, (0, .02, 0), (0, 1.31, 0), .070, "pile2", 6, .9, 3, .015); st.hi(rope([(math.cos(a) * .072, 1.10 + .03 * a / TAU, math.sin(a) * .072) for a in np.linspace(0, TAU * 3, 60)], .016, True), "rope"); st.both(lambda d: lathe([(.05, 1.28), (.12, 1.31), (.12, 1.35), (0, 1.36)], HI(d, 30, 7)), "brass", cage=.02, dens=.8); repeat(st, first, [T(math.degrees(k), p) for k, p in zip(ks, P)])
    def between(i): a, b = P[i], P[(i + 1) % 12]; L = np.linalg.norm(b - a); R = frame(a, b - a)[0]; return R @ np.diag([1, 1, L]), a
    line = [(0, 1.18 - 1.3 * t * (1 - t), t) for t in np.linspace(0, 1, 30)]; g = rope([(0, y, z * 3.4) for _, y, z in line], .034, True, per=70); first = count(st); st.hi(Geo(g.v * [1, 1, 1 / 3.4], g.f, []), "rope"); st.lo(sweep(np.array(line)[[0, 5, 10, 15, 19, 24, 29]], .038, 3, caps=False), "rope", cage=.03, dens=.5); repeat(st, first, [between(i) for i in range(12)])
    first = count(st); life_ring(st, lambda g: g, .27); repeat(st, first, [after(T(math.degrees(ks[i]) + 180, P[i] * [.985, 1, .985]), T(0, (0, .66, .06))) for i in (2, 5, 7, 10)])


def chimney(st):
    """Short and wide, a little crooked, with a soft lip. The water of the whale comes out here."""
    prof = [(1.34, -.02), (1.31, .16), (1.06, .30), (.93, .36), (.87, 1.05), (.84, 1.62), (.86, 1.80), (.96, 1.88), (.98, 2.00), (.90, 2.07), (.78, 2.03), (.73, 1.88)]
    lean_ = lambda p: np.stack([p[:, 0] + .03 * np.sin(p[:, 1] * 1.9), p[:, 1], p[:, 2] + HOLE], 1)
    f = lambda d: (lambda g: push(g, fbm(g.v, 1.6, 3, 3) * .03) if d else g)(lathe(fillet([(r, y, 0) for r, y in prof], .06, 5)[:, :2].tolist() if d else [prof[i] for i in (0, 1, 3, 4, 5, 7, 8, 10, 11)], HI(d, 240, 18))).warp(lean_)
    st.both(f, "bigfunnel", cage=.10, dens=.95, smooth=True); first = count(st); st.both(lambda d: lathe([(.745, 1.90), (.72, 1.60), (.70, .60)], HI(d, 80, 14)).warp(lean_), "soot", cage=.05, dens=.25); st.both(lambda d: _flat([(math.cos(a) * .74, math.sin(a) * .74) for a in np.arange(HI(d, 60, 12)) / HI(d, 60, 12) * TAU], 0).rot("x", -90).move(0, .62, HOLE), "soot", cage=.05, dens=.2); alone(st, (0, 110, 0), *first)
    st.hi(join(*[loop([(math.cos(a) * r, y, math.sin(a) * r) for a in np.arange(120) / 120 * TAU], .024, 8).warp(lean_) for r, y in ((.905, .80), (.875, 1.40))]), "iron"); st.hi(join(*[ball(.05, 14, 8).move(math.cos(a) * 1.20, .23, math.sin(a) * 1.20 + HOLE) for a in np.arange(16) / 16 * TAU]), "iron")
    pipe = lambda d: sweep(fillet([(.95, .1, HOLE - .62), (.98, .9, HOLE - .52), (.90, 2.0, HOLE - .42), (.92, 2.32, HOLE - .44)], .1, HI(d, 6, 0)), .055, HI(d, 18, 5)); st.both(pipe, "brass", cage=.04, dens=.7); st.both(lambda d: lathe([(0, 0), (.09, .02), (.10, .20), (.05, .28), (0, .30)], HI(d, 24, 7)).move(.92, 2.28, HOLE - .44), "brass", cage=.03, dens=.8)


def house(st):
    """The wheelhouse on the way to the bow. The pilot sees its stern side."""
    W = lambda g: g.rot("z", -1.4).move(0, 0, HOUSE)
    def walls(w, h, l, seed):
        def f(d):
            g = box(w, h, l)
            if not d: return Geo(g.v, [q for q in g.f if abs(normals_of_face(g, q)[1]) < .5], [])
            g = _fine(bevel(g, .07, 4), .06); k = np.abs((g.v[:, 1] / .17) % 1 - .5); return push(g, -.014 * np.exp(-((.5 - k) / .05) ** 2) + fbm(g.v, 1.6, 2, seed) * .016)
        return f
    slab = lambda w, l, t: (lambda d: (soft_box(w, t, l, .04, True, 3, .08, .014, 4).warp(lambda p: np.stack([p[:, 0], p[:, 1] - .06 * (p[:, 0] / (w / 2)) ** 2, p[:, 2]], 1)) if d else sea.roof_strip(w, l, t)))
    st.both(lambda d: W(walls(2.5, 1.74, 1.5, 3)(d).move(0, .85, 0)), "housepaint", cage=.06, dens=.95); st.both(lambda d: W(slab(2.90, 1.92, .16)(d).move(0, 1.79, 0)), "redtin", cage=.08, dens=.8, hard=40)
    st.both(lambda d: W(walls(1.7, .82, 1.0, 5)(d).move(0, 2.20, .05)), "housepaint", cage=.06, dens=.9); st.both(lambda d: W(slab(2.10, 1.42, .15)(d).move(0, 2.68, .05)), "tealtin", cage=.08, dens=.8, hard=40)
    first = count(st); sea.ship_window(Via(st, (np.eye(3) * 1.55, np.zeros(3))), .30, .34); V = lambda turn, x, y, z, k=1.0: after(T(0, (0, 0, HOUSE), roll=-1.4), T(turn, (x, y, z), size=k))
    repeat(st, first, [V(180, x, 1.10, -.76) for x in (-.80, .80)] + [V(90 * s, s * 1.26, 1.10, z) for s in (-1, 1) for z in (-.34, .34)] + [V(0, x, 1.10, .76) for x in (-.72, 0, .72)] + [V(180, x, 2.22, -.46, .92) for x in (-.52, 0, .52)] + [V(90 * s, s * .86, 2.22, .05, .92) for s in (-1, 1)] + [V(0, x, 2.22, .56, .92) for x in (-.40, .40)])
    house_door(st, lambda g: W(g.scale(1.42).rot("y", 180).move(0, .06, -.76)), .46, .92, "teal"); first = count(st); life_ring(st, lambda g: g, .22); repeat(st, first, [V(90 * s, s * 1.28, .50, 0) for s in (-1, 1)])
    # Two horns of tin that look for the wind, and a mast with a lamp.
    first = count(st); p = fillet([(0, 0, 0), (0, .66, 0), (0, .96, .34)], .30, 8); st.both(lambda d: sweep(p if d else p[[0, 1, 4, 8, 9]], np.interp(np.arange(len(p) if d else 5), [0, (len(p) if d else 5) - 2, (len(p) if d else 5) - 1], [.17, .21, .36]), HI(d, 48, 9), caps=False), "redtin", cage=.06, dens=.8); st.both(lambda d: lathe([(0, -.05), (.32, .0)], HI(d, 40, 9)).rot("x", 50).move(0, .93, .29), "soot", cage=.05, dens=.3); repeat(st, first, [T(180 - 20 * s, (s * 2.05, .0, HOUSE - .55)) for s in (-1, 1)])
    post(st, (0, 2.6, HOUSE + .15), (.03, 4.05, HOUSE + .15), .055, "creamwood", 5, .7, 6, .01); st.both(lambda d: lantern_form(d).scale(1.25).move(.03, 4.52, HOUSE + .15), "lampglass", cage=.03, dens=.9); st.both(lambda d: lathe([(0, .10), (.09, .05), (.17, -.03), (.17, -.08), (0, -.07)], HI(d, 30, 7)).move(.03, 4.52, HOUSE + .15), "brass", cage=.03, dens=.7)


def cargo(st):
    """Barrels, crates and rope at the edge. The middle stays free."""
    first = count(st); barrel(st, lambda g: g, .86); repeat(st, first, [T(20 * i, (x, 0, z), size=k) for i, (x, z, k) in enumerate(((3.25, 3.5, 1), (3.65, 2.75, .85), (-3.6, -3.0, 1), (-2.9, -6.1, .9)))])
    first = count(st); s = .85; st.hi(join(soft_box(s * .94, s * .94, s * .94, .012, True, 2, .06, .006, 2), *[bevel(box(s * 1.03, s * .15, s * 1.03), .010, 2).move(0, c * s * .43, 0) for c in (-1, 1)], *[bevel(box(.12, s * .95, .02), .006, 2).rot("z", 45).move(0, 0, s * .475).rot("y", t) for t in (0, 90, 180, 270)]).move(0, s / 2, 0), "crate"); st.lo(no_under(box(s, s, s)).move(0, s / 2, 0), "crate", cage=.05, dens=.95); repeat(st, first, [T(t, (x, 0, z), size=k) for x, z, k, t in ((-3.3, 3.2, 1.0, 17), (-3.75, 2.35, .71, -12), (3.55, -3.6, 1.06, 28), (2.7, -6.2, .82, 6))])
    first = count(st); coil(st, (0, .0, 0), .40, .075); repeat(st, first, [T(0, (3.7, 0, -.3)), T(90, (-2.0, 0, -7.0))])


PAPER = (([(.10, .02), (.225, .11), (.265, .245), (.225, .38), (.10, .47)]), ([(.09, .02), (.17, .09), (.205, .27), (.17, .45), (.09, .52)]), ([(.11, .02), (.26, .09), (.300, .19), (.26, .29), (.11, .36)]))
def decklantern(st, k):
    """A paper lamp that stands on a post: its foot is the origin, its middle about 0.24 above. Ribs, and a cap at both ends."""
    prof = PAPER[k]; y0, y1 = prof[0][1], prof[-1][1]
    def f(d): p = spline([(a, b, 0) for a, b in prof], HI(d, 160, 5))[:, :2] if d else np.array(prof); g = lathe(p.tolist(), HI(d, 60, 12)); return push(g, -.012 * (1 - np.abs(np.sin((g.v[:, 1] - y0) / .064 * math.pi))) ** 2.2 + .003) if d else g
    st.both(f, f"standpaper{k}", cage=.05, dens=1.8, smooth=True); r = prof[0][0]
    st.both(lambda d: lathe([(r * 1.12, y1 - .018), (r * 1.12, y1 + .03), (.035, y1 + .05), (.03, y1 + .11), (0, y1 + .115)], HI(d, 40, 8)), "darkwood", cage=.03, dens=.8); st.both(lambda d: lathe([(.06, -.03), (r * 1.12, .0), (r * 1.12, y0 + .018)], HI(d, 40, 8)), "darkwood", cage=.03, dens=.7)


def paints():
    sea.surfaces(); M = mats.Surface; RED, CREAM = "#dc3c20", "#faeed2"
    for nm in ("bighull", "bigblue"):
        s = M(nm); y = s.sub(s.axis(1), WATER_Y); wav = s.add(y, s.mul(s.sub(s.noise(2.4, 3), .5), .04)); cloud = s.noise(.7, 5, rough=.6); c = s.mix(s.ramp(cloud, .32, .70), "#2f5a76", "#4c84a2")
        if nm == "bighull": c = s.mix(s.ramp(wav, .20, .17), c, "#f0dfc0"); c = s.mix(s.ramp(wav, .06, .03), c, "#d8442c"); g = s.math("FRACT", s.mul(y, 4.0)); c = s.mix(s.mul(s.mul(s.ramp(s.math("ABSOLUTE", s.sub(g, .5)), .08, .02), s.ramp(y, .0, -.1)), .65), c, "#7c2018")
        e = s.edge(.05); n = s.noise(7, 7, rough=.68); k = s.add(s.mul(e, .40), s.add(s.sub(n, .5), s.mul(s.ramp(s.noise(.6, 3), .42, .62), .09))); chip = s.ramp(k, .25, .27); c = s.mix(s.mul(s.ramp(k, .20, .24), .55), c, "#7d98a4"); c = s.mix(chip, c, s.mix(s.noise(5, 4), "#7a3a20", "#b0683a"))
        run = s.mul(s.ramp(s.noise(2.0, 5, s.stretch(2.6, .30, 2.6)), .53, .70), s.mul(s.ramp(y, .0, .45), s.ramp(y, .84, .70))); c = s.mix(s.mul(run, .5 if nm == "bighull" else 0.0), c, "#8a4a26"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.14)), .7), c, "#141c26"); r = s.add(.44, s.add(s.mul(chip, .3), s.mul(cloud, .12)))
        if nm == "bighull": c, r = sea.weather(s, c, r, -.9, -.05, y=y); b = s.cells(9); shell = s.mul(s.ramp(b, .30, .22), s.mul(s.ramp(y, .0, -.15), s.ramp(s.noise(1.0, 3), .50, .58))); c = s.mix(shell, c, "#d8d2c4")
        s.finish(c, r, s.sub(s.mul(s.noise(6, 4), .4), chip), .30, .016)
    s = M("deckplank"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(3.2, 7, s.stretch(5, 5, .7), rough=.66, warp=.3); f = s.noise(12, 4, s.stretch(5, 5, .7)); c = s.mix(s.ramp(g, .30, .68), "#7c5540", "#c0936c"); c = s.mix(s.mul(i, .42), c, s.mix(.4, "#6a4636", "#c89c78")); c = s.mix(s.mul(s.ramp(f, .57, .70), .5), c, "#5a3c30"); c = s.mix(s.mul(s.ramp(s.noise(.55, 5), .50, .74), .42), c, "#d2c4b4"); c = s.mix(s.mul(s.edge(.02), .4), c, "#e0c8a8"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .85), c, "#1e1418"); s.finish(c, s.add(.62, s.mul(g, .18)), s.add(g, s.mul(f, .5)), .45, .010)
    painted("bigfunnel", [(-9, "#4a6474"), (.34, RED), (1.05, CREAM), (1.52, RED)], "#6a4a42", .6, .42, ((1.88, .5), (.80, .3)), scale=.9); painted("housepaint", [(-9, "#f2e6cc")], "#8f7a68", .7, .55, ((1.75, .5), (2.62, .4)), scale=.8); timber("crate", "#c49a6c", "#7a5640", (1.2, 6, 6), .75, scale=1.4); timber("driftwood", "#b9aca0", "#6b5f60", (5, 5, .8), .84)
    s = M("soot"); s.finish(s.mix(s.noise(4, 4), "#0a0809", "#1c1618"), .95)
    for k, (deep, warm, core) in enumerate((("#f07a24", "#ffa744", "#ffe9a8"), ("#ea5236", "#ff7a58", "#ffd6ac"), ("#f0b860", "#ffdc9c", "#fffbe6"))):
        s = M(f"standpaper{k}", glow=.85); y = s.axis(1); mid, half = (PAPER[k][0][1] + PAPER[k][-1][1]) / 2, (PAPER[k][-1][1] - PAPER[k][0][1]) / 2; far_ = s.math("ABSOLUTE", s.sub(y, mid)); c = s.mix(s.ramp(far_, half * .12, half * .55), core, warm); c = s.mix(s.ramp(far_, half * .52, half), c, deep); g = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.sub(y, .02), 1 / .064)), .5)); s.finish(s.mix(s.mul(s.ramp(g, .36, .48), .55), c, s.mix(.25, deep, "#5a1c08")), .8)
    s = M("eye", glow=.22); s.soft = .8; c = "#f8f2e6"
    for side in (1, -1):
        R, p = big_eye(side); q = [s.mul(s.sub(s.axis(i), float(p[i])), 1 / BIG) for i in range(3)]; dot = lambda v: s.add(s.add(s.mul(q[0], float(v[0])), s.mul(q[1], float(v[1]))), s.mul(q[2], float(v[2]))); x, y, z = dot(R[:, 0]), dot(R[:, 1]), dot(R[:, 2]); a = s.math("ARCTAN2", s.math("SQRT", s.add(s.mul(x, x), s.mul(y, y))), z)
        iris = s.mix(s.ramp(a, .34, .66), "#7fd8cc", "#1f6f86"); col = s.mix(s.ramp(a, .72, .68), "#f8f2e6", "#123444"); col = s.mix(s.ramp(a, .66, .62), col, iris); col = s.mix(s.ramp(a, .42, .39), col, "#0a1018")
        for dx, dy, r in ((.12, .13, .062), (-.09, -.10, .030)): d = s.math("SQRT", s.add(s.mul(s.sub(x, dx), s.sub(x, dx)), s.mul(s.sub(y, dy), s.sub(y, dy)))); col = s.mix(s.mul(s.ramp(d, r, r * .8), s.ramp(z, 0, .05)), col, "#ffffff")
        c = s.mix(s.ramp(s.mul(s.axis(0), side), 0, .001), c, col)
    s.finish(c, .12)


ALL = {"deckship": deckship, "decklantern0": lambda s: decklantern(s, 0), "decklantern1": lambda s: decklantern(s, 1), "decklantern2": lambda s: decklantern(s, 2)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("seadeck", 1536, ao=.22, margin=.0022); city.st = st
    for i, n in enumerate(names): st.model(n, (i * 34.0, 0, 0)); ALL[n](st)
    paints(); say(st.triangles())
    if "count" in DO: st.heavy(40); sys.exit()
    V = []
    for n in names: c = tuple(st.place[n] + [0, .4 if n == "deckship" else .25, 0]); w = 22 if n == "deckship" else .9; V += [(180, 26, tuple(st.place[n] + [0, .8, 1.5]), 14), (35, 12, c, w), (-20, 6, c, w), (180, 62, c, w)] if n == "deckship" else [(20, 8, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/seadeck-{what}.png", V, clay=what == "clay", samples=20, size=700)
    if "bake" in DO: st.bake(tint=(.20, .24, .30), far=.5, ao_strength=.66)
    if "bake" in DO or "mesh" in DO: st.write((60, 50), low=(50, 38))
