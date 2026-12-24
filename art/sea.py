"""The sea planet: a crooked lighthouse, rocky islands with houses made of boats, and a ferry that is a whale.
    python art/sea.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. The ferry is a whale the whole time, and every part of its face is a part of a ship: the cover of a large porthole is the lid, a rope hung around the bow is
    the smile, a round patch of red lead is the cheek, the leeboards are the fins, the rudder board is the tail, the chimney is the blowhole, the round deck is the back.
 2. The lighthouse is thick and crooked. Courses of stone show under chipped paint, rust runs down from the gallery, the foot is wet rock.
 3. The houses are built from what the sea gives: a boat turned over is a roof, a patched sail is a roof, a cask as large as a room. No other planet has such outlines.
 4. The picture is pale, so the dark step is wet stone, tarred hulls and posts. Lamps and windows are the only warm places.
 5. Salt bleaches what stands high, algae grow where the water stands, rust starts at iron.
 6. No straight line: posts lean, ridges sag, planks end unevenly.
 7. An island is part of a ball of 15.7 m, so its rocks follow the round water.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import studio
from studio import Studio, say
import mats
import orange as city
from orange import DO, HI, ONLY, OUT, count, flat_sides, gauss, unit
from honey import facing, grid
from village import _beam, _fine, _flat, arch, frame_ring, soft_box

MESH = "mesh" in DO                 # writes the forms again without new pictures. The layout is only the same if everything stands where it stood for the bake
if MESH and "bake" not in DO: DO.append("bake") if isinstance(DO, list) else DO.add("bake")
BAKE = "bake" in DO
WATER = 15.7                                                       # radius of the water
sink = lambda r2: np.sqrt(np.maximum(1, WATER ** 2 - r2)) - WATER   # height of the water beside an island, by the square of the distance


def alone(st, off, his, los): city.alone(st, off, his, los)
KEPT = {}                       # detailed forms at their true places, for the far versions
def keep(st, g, mat, hard): KEPT.setdefault(st.current, []).append((g, mat, hard))
def aside(st, first):           # its own empty place while baking
    if BAKE: [keep(st, *h[:3]) for h in st.his[first[0]:] if "/" not in h[3]]
    AWAY[0] += 1; alone(st, (0, 30 + 9 * AWAY[0], 0), *first)
def rot(axis, d): return Geo(np.eye(3), []).rot(axis, d).v.T
def T(turn=0.0, at=(0, 0, 0), tip=0.0, roll=0.0, size=1.0): return rot("y", turn) @ rot("x", tip) @ rot("z", roll) * size, np.array(at, float)
def moved(g, t): return Geo(g.v @ t[0].T + t[1], g.f if np.linalg.det(t[0]) > 0 else [q[::-1] for q in g.f], g.seams)
def after(a, b): return a[0] @ b[0], a[0] @ b[1] + a[1]
def frame(p, out, up=(0, 1, 0)):
    """A place whose z looks along `out`."""
    z = unit(out); x = unit(np.cross(up, z)); return np.stack([x, np.cross(z, x), z], 1), np.array(p, float)


AWAY = [0]
def repeat(st, first, places, bones=None):
    """The newest parts stand at several places and share one texture area."""
    h, l = first; new = st.his[h:]
    for p in st.los[l:]: p.copies = [(R, t, (bones[i] if bones else p.bone)) for i, (R, t) in enumerate(places)]
    if BAKE: [keep(st, moved(g, t_), m, hard) for t_ in places for g, m, hard, _ in new]; AWAY[0] += 1; alone(st, (0, 30 + 9 * AWAY[0], 0), *first)
    else: del st.his[h:]; [st.hi(moved(g, t), m, hard) for t in places for g, m, hard, _ in new]


def surf(fn, nu, nv, u0=0.0, u1=1.0, v0=0.0, v1=1.0, us=None, vs=None):
    """An open sheet. fn(u, v) takes flat arrays and gives points."""
    a = np.linspace(u0, u1, nu + 1) if us is None else np.array(us, float); b = np.linspace(v0, v1, nv + 1) if vs is None else np.array(vs, float); V, U = np.meshgrid(b, a, indexing="ij"); return Geo(fn(U.ravel(), V.ravel()), grid(len(a) - 1, len(b) - 1), [(0, 1)])
def middle(g): i = len(g.v) // 2; return i
def rock_form(d, size, seed, flat=.75, tris=70):
    """A boulder with broken sides. The light form is the detailed one with fewer triangles."""
    q = np.random.RandomState(seed); g = ico(1.0, 5); p = g.v.copy()
    for _ in range(9): n = unit(q.normal(size=3) * [1, .7, 1]); c = q.uniform(.62, .90); over = np.maximum(0, p @ n - c); p -= np.outer(over * .86, n)
    p = p * [1, flat, 1] * (1 + fbm(p, 1.1, 2, seed)[:, None] * .16); g = Geo(p, g.f)
    if d: s = np.abs(noise(g.v, 2.2, seed + 1)); g = push(g, fbm(g.v, 3, 4, seed + 2) * .035 - .05 * np.exp(-(s / .06) ** 2)); return g.scale(size)
    return reduce(g, tris).scale(size)
def rocks(st, items, mat="wetrock", dens=.8, cage=.10, away=None):
    """items: (place, size, seed, flatness, triangles, (stretch x, y, z))."""
    for at, size, seed, flat, tris, k in items:
        first = count(st); f = lambda d: rock_form(d, size, seed, flat, tris).scale(*k).move(*at); g = f(True); st.hi(g, mat, hard=50); st.lo(f(False), mat, cage=cage * size, dens=dens, like=g)
def rope(path, r, d, n=5, per=40):
    """Laid rope: three strands that turn around each other."""
    if not d: return sweep(path, r * 1.05, n, caps=False)
    p = np.asarray(path, float); L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); m = int(max(12, L * per)); p = resample(p, m); g = sweep(p, r, 20); i = np.arange(m * 20); a = (i % 20) / 20 * TAU + (i // 20) * L / m / r * .55; return push(g, (np.abs(np.sin(1.5 * a)) ** .6 - .72) * r * .42)
def ropes(st, path, r, mat="rope", steps=8, n=4, cage=.02, dens=.8, bone=None): st.hi(rope(path, r, True), mat); st.lo(rope(resample(np.asarray(path, float), steps + 1), r, False, n), mat, cage=cage, dens=dens, bone=bone)
def slack(a, b, sag, n=14): t = np.linspace(0, 1, n)[:, None]; return np.array(a) * (1 - t) + np.array(b) * t - np.array([[0, 1, 0]]) * sag * 4 * t * (1 - t)
def post(st, a, b, r, mat="darkwood", n=5, dens=.7, seed=0, bend=.03, bone=None):
    """A crooked trunk, thinner at its top."""
    a, b = np.array(a, float), np.array(b, float); q = np.random.RandomState(seed + 5); mid = (a + b) / 2 + q.uniform(-bend, bend, 3) * [1, 0, 1]; f = lambda d: sweep(spline([a, mid, b], HI(d, 40, 3)), [r * (1.08 - .2 * t) for t in np.linspace(0, 1, HI(d, 40, 3))], HI(d, 24, n)); g = f(True); st.hi(push(g, fbm(g.v * [5, 1, 5], 3, 3, seed) * r * .14), mat); st.lo(f(False), mat, cage=.03, dens=dens, bone=bone)


# ------------------------------------------------------------------ the lighthouse

LAMP = 7.35
def reach(y): y = np.asarray(y, float); return 1.22 - .46 * np.maximum(0, y / 6.5) ** .8 + .20 * np.exp(-np.maximum(y, -.6) / .40) + .035 * np.sin(y * 1.9 + .6)
def bend(y): t = np.clip(np.asarray(y, float) / 6.5, 0, 1); return .19 * np.sin(math.pi * t) - .10 * np.sin(TAU * t), .08 * np.sin(TAU * t)
def lean(p): x, z = bend(p[:, 1]); p[:, 0] += x; p[:, 2] += z; return p
def on_tower(deg, y, off=0.0):
    x, z = bend(y); e = .1; a = math.radians(deg); d = np.array([math.sin(a), 0, math.cos(a)]); P = lambda h: d * reach(h) + [bend(h)[0], h, bend(h)[1]]; up = unit(P(y + e) - P(y - e)); side = unit(np.cross(up, d)); return np.stack([side, up, np.cross(side, up)], 1), P(y) + np.cross(side, up) * off


def tower_window(st):
    """Foot of the opening at 0, the wall at z = 0."""
    w, h = .40, .62; q = np.random.RandomState(3); o = arch(w, h, 24); g = np.array(o); stones = []
    for i in range(11): a = math.pi * (i + .5) / 11; r = w / 2 + .075; stones.append(soft_box(.15, .115, .20, .022, True, 3, .04, .012, i).rot("z", math.degrees(a)).move(math.cos(a) * r, h - w / 2 + math.sin(a) * r, .015))
    for s in (-1, 1):
        for k in range(3): stones.append(soft_box(.16 + .03 * (k % 2), .135, .20, .022, True, 3, .04, .012, 20 + k + s).move(s * (w / 2 + .08), .07 + k * .142, .015))
    st.hi(join(*stones), "trimstone"); st.lo(frame_ring(arch(w, h, 4), .15, .115, -.06, False), "trimstone", cage=.05, dens=1.0)
    st.both(lambda d: (soft_box(.72, .10, .26, .025, True, 3, .05, .012, 5) if d else box(.72, .10, .26)).move(0, -.045, .06), "trimstone", cage=.03, dens=.8)
    st.hi(prism(o, .02).move(0, 0, -.02), "pane"); st.hi(join(*[bevel(box(.026, h, .04), .006, 2).move(x, h / 2, .0) for x in (0,)], *[bevel(box(w, .026, .04), .006, 2).move(0, y, .0) for y in (.21, .42)]), "darkwood"); st.lo(_flat(arch(w, h, 4), .0), "pane", cage=.05, dens=1.7)


def lighthouse(st):
    def tower(d):
        n, y = HI(d, 420, 18), np.linspace(-.55, 6.45, 520) if d else np.array([-.55, .05, .45, 1.35, 2.7, 3.95, 5.2, 6.45]); g = lathe(np.stack([reach(y), y], 1), n)
        if d:
            p = g.v; a = np.arctan2(p[:, 0], p[:, 2]); row = np.floor(p[:, 1] / .31); c = 17; k = (a / TAU * c + .5 * (row % 2) + .25 * np.sin(row * 2.3)) % 1; e = np.minimum(np.minimum(k, 1 - k) * TAU / c * reach(p[:, 1]), np.minimum(p[:, 1] / .31 % 1, 1 - p[:, 1] / .31 % 1) * .31); idx = np.floor(a / TAU * c + .5 * (row % 2) + .25 * np.sin(row * 2.3)) + row * 31
            g = push(g, .030 * smoothstep(0, .05, e) + .012 * np.sin(idx * 12.9898) + fbm(p, 1.0, 2, 4) * .05 + fbm(p, 6, 3, 8) * .008)
        return g.warp(lean)
    st.both(tower, "towerpaint", cage=.10, dens=.80, smooth=True)
    rocks(st, [((1.30, -.55, .95), .80, 11, .72, 54, (1.2, 1, 1)), ((-1.55, -.62, .45), .66, 12, .8, 54, (1, 1, 1.1)), ((-1.15, -.60, -1.15), .85, 13, .7, 44, (1.1, 1, 1)), ((.95, -.55, -1.35), .80, 14, .75, 44, (1.2, 1, 1)), ((-1.10, -.66, 1.60), .42, 15, .6, 34, (1.2, 1, 1)), ((2.55, -.62, .9), .62, 16, .6, 44, (1.3, 1, 1)), ((2.75, -.60, -.35), .60, 17, .8, 40, (1, 1, 1.2))], "dryrock")
    # The door: planks under a small roof of copper, three worn steps.
    A = on_tower(-12, .10); first = count(st); w, h = .62, 1.02
    st.hi(moved(join(*[soft_box(.17, .15, .24, .026, True, 3, .05, .015, i).rot("z", 180 * (i + .5) / 9).move(math.cos(math.pi * (i + .5) / 9) * (w / 2 + .085), h - w / 2 + math.sin(math.pi * (i + .5) / 9) * (w / 2 + .085), .04) for i in range(9)], *[soft_box(.20 + .04 * (k % 2), .165, .24, .026, True, 3, .05, .015, 30 + k).move(s * (w / 2 + .10), .08 + k * .17, .04) for s in (-1, 1) for k in range(4)]), A), "trimstone")
    st.lo(moved(frame_ring(arch(w, h, 6), .18, .155, -.06, False), A), "trimstone", cage=.05, dens=.9)
    st.hi(moved(join(*[bevel(box(w / 5 - .008, h, .05), .008, 2).move((i - 2) * w / 5, h / 2, .03 + .004 * (i % 2)) for i in range(5)]), A), "teal"); st.hi(moved(join(*[bevel(box(w * .86, .05, .02), .006, 2).move(0, h * y, .064) for y in (.22, .62)], ball(.036, 16, 10).move(.20, .46, .085)), A), "brass"); st.lo(moved(_flat(arch(w, h, 6), .055), A), "teal", cage=.05, dens=1.2)
    for k in range(3): st.both(lambda d: (soft_box(1.05 + .22 * k, .17, .34, .035, True, 3, .06, .02, k) if d else no_under(box(1.05 + .22 * k, .17, .34))).rot("y", -12 + 3 * k).move(-.32 - .05 * k, .02 - .14 * k, 1.50 + .27 * k), "dryrock", cage=.04, dens=.8)
    L = after(A, T(0, (0, 1.20, .20))); st.hi(moved(lantern_form(True), after(L, T(0, (.44, .10, .10), size=.62))), "lampglass"); st.lo(moved(ball(.125, 6, 4), after(L, T(0, (.44, .015, .10), size=1))), "lampglass", cage=.03, dens=.8)
    # Windows, each a little different in height and turn.
    first = count(st); tower_window(st); repeat(st, first, [on_tower(24, 1.72), on_tower(-34, 3.02), on_tower(16, 4.28), on_tower(150, 2.4), on_tower(212, 4.4), on_tower(-20, 5.40)[:2]][:5])
    # The gallery: brackets, a ring of stone, planks, and a rail that has been bent by storms.
    first = count(st); st.both(lambda d: (soft_box(.15, .36, .34, .03, True, 3, .05, .012, 3).warp(lambda p: np.stack([p[:, 0], p[:, 1] + .30 * np.maximum(0, p[:, 2] + .02) * (p[:, 1] < 0), p[:, 2]], 1)) if d else box(.15, .36, .34).warp(lambda p: np.stack([p[:, 0], p[:, 1] + .30 * np.maximum(0, p[:, 2] + .02) * (p[:, 1] < 0), p[:, 2]], 1))), "trimstone", cage=.03, dens=.8); repeat(st, first, [T(i * 40 + 20, (math.sin(math.radians(i * 40 + 20)) * .90, 6.22, math.cos(math.radians(i * 40 + 20)) * .90)) for i in range(9)])
    def ring(d): g = lathe([(.70, 6.36), (1.13, 6.40), (1.19, 6.46), (1.20, 6.55), (1.15, 6.60), (.60, 6.62)] if not d else fillet([(.70, 6.36), (1.13, 6.40), (1.19, 6.46), (1.20, 6.55), (1.15, 6.60), (.60, 6.62)], .03, 3), HI(d, 160, 18)); return push(g, fbm(g.v, 3, 3, 9) * .02) if d else g
    st.both(ring, "trimstone", cage=.05, dens=.7, smooth=False)
    first = count(st); st.both(lambda d: sweep(spline([(0, 0, 0), (.012, .27, .004), (0, .54, 0)], HI(d, 20, 2)), .024, HI(d, 14, 4), caps=False), "brass", cage=.02, dens=.8); st.both(lambda d: ball(.042, HI(d, 20, 4), HI(d, 12, 2)).move(0, .56, 0), "brass", cage=.02, dens=.7)
    wob = lambda a: .025 * np.sin(a * 3 + .5) + .02 * np.sin(a * 5); repeat(st, first, [T(i * 36, (math.sin(i * TAU / 10) * 1.10, 6.58 + float(wob(i * TAU / 10)), math.cos(i * TAU / 10) * 1.10)) for i in range(10)])
    for y, r in ((.30, .017), (.52, .026)): st.both(lambda d: loop([(math.sin(a) * 1.10, 6.58 + y + float(wob(a)), math.cos(a) * 1.10) for a in np.arange(HI(d, 120, 20)) / HI(d, 120, 20) * TAU], r, HI(d, 12, 3)), "brass", cage=.02, dens=.7)
    # The lamp room: a low wall, eight ribs of brass, a roof like a bell, and a fish that shows the wind.
    st.both(lambda d: lathe([(.70, 6.58), (.69, 6.90), (.73, 6.92), (.73, 6.97), (.52, 6.97), (.50, 6.72), (0, 6.70)] if d else [(.70, 6.58), (.72, 6.97), (.52, 6.97), (0, 6.74)], HI(d, 120, 14)), "creampaint", cage=.03, dens=.8, hard=40)
    first = count(st); st.both(lambda d: soft_box(.05, .92, .06, .012, True, 3, .08, .004, 1) if d else sweep([(0, -.46, 0), (0, .46, 0)], .040, 4, caps=False), "brass", cage=.02, dens=.8); repeat(st, first, [T(i * 45 + 22.5, (math.sin(math.radians(i * 45 + 22.5)) * .63, 7.40, math.cos(math.radians(i * 45 + 22.5)) * .63)) for i in range(8)])
    prof = [(.60, 7.80), (.86, 7.78), (.90, 7.83), (.86, 7.90), (.70, 8.02), (.50, 8.22), (.28, 8.46), (.13, 8.62), (.10, 8.74)]
    def bell(d):
        g = lathe([prof[i] for i in (0, 1, 2, 4, 5, 7, 8)] if not d else fillet(prof, .05, 5), HI(d, 220, 14), 0)
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); k = np.abs((a / TAU * 12) % 1 - .5) * TAU / 12 * np.hypot(g.v[:, 0], g.v[:, 2]); g = push(g, .020 * np.exp(-(((TAU / 24 * np.hypot(g.v[:, 0], g.v[:, 2])) - k) / .018) ** 2) + fbm(g.v, 4, 2, 6) * .012)
        return g
    st.both(bell, "redtin", cage=.04, dens=1.0, smooth=True); st.both(lambda d: ball(.105, HI(d, 32, 8), HI(d, 20, 5)).move(0, 8.80, 0), "brass", cage=.02, dens=.8)
    fish = spline([(-.36, .10, 0), (-.24, .03, 0), (-.08, .10, 0), (.12, .11, 0), (.28, .0, 0), (.12, -.10, 0), (-.08, -.09, 0), (-.24, -.02, 0), (-.36, -.10, 0), (-.31, 0, 0), (-.36, .10, 0)], 60)[:-1]
    vane = lambda d: prism([(x, y) for x, y, _ in (fish if d else fish[::5])], .035).rot("y", 30).move(0, 9.14, 0); st.hi(bevel(vane(True), .008, 2, 50), "brass"); st.lo(vane(False), "brass", cage=.02, dens=.8); st.both(lambda d: sweep([(0, 8.86, 0), (0, 9.1, 0)], .016, HI(d, 10, 3), caps=False), "brass", cage=.02, dens=.6)
    keepers(st)


def no_under(g): return Geo(g.v, [q for q in g.f if normals_of_face(g, q)[1] > -.9], [])
def normals_of_face(g, q): n = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]); return n / max(np.linalg.norm(n), 1e-9)
def loop(path, r, n):
    """A closed ring of tube."""
    p = np.asarray(path, float); m = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; c = p.mean(0); v = []
    for k in range(m): u = p[k] - c; u = unit(u - t[k] * (u @ t[k])); w = np.cross(t[k], u); v += [p[k] + (u * math.cos(a) + w * math.sin(a)) * r for a in np.arange(n) / n * TAU]
    f = [(k * n + i, k * n + (i + 1) % n, (k + 1) % m * n + (i + 1) % n, (k + 1) % m * n + i) for k in range(m) for i in range(n)]; return Geo(v, f, [(0, 1)] + [(k * n, (k + 1) % m * n) for k in range(m)] + [(i, (i + 1) % n) for i in range(n)])
def lantern_form(d):
    """A lamp of brass and glass that hangs under its origin."""
    return lathe(fillet([(0, -.02), (.05, -.03), (.16, -.12), (.17, -.30), (.10, -.42), (0, -.44)], .03, HI(d, 4, 0)), HI(d, 32, 7))


def keepers(st):
    """The keeper's house leans on the tower: white stone, a roof of driftwood, a warm window."""
    x0, z0, w, h, dep = 1.78, .25, 1.55, 1.02, 1.25; put = lambda g: g.rot("y", 6).move(x0, 0, z0)
    def walls(d):
        o = [(-w / 2, -.35), (w / 2, -.35), (w / 2 + .02, h), (0, h + .62), (-w / 2 - .02, h)]; g = prism([(a, b) for a, b in o], dep)
        if not d: return Geo(g.v, g.f[1:2] + g.f[2:3] + [g.f[0], g.f[3], g.f[6]], []) and Geo(g.v, [g.f[0], g.f[1], g.f[3], g.f[6]], [])
        g = _fine(bevel(g, .05, 4), .05); return push(g, fbm(g.v, 2.2, 3, 5) * .035)
    turned = lambda g: g.rot("y", 90)
    st.hi(put(turned(walls(True).scale(dep / w, 1, w / dep))), "whitewash"); st.lo(put(turned(walls(False).scale(dep / w, 1, w / dep))), "whitewash", cage=.06, dens=.8, hard=30)
    # The gable looks along x, the long roof falls to the front.
    slope = math.degrees(math.atan2(.62, dep / 2)); long_ = math.hypot(.62, dep / 2) + .16
    for s in (1, -1):
        q = np.random.RandomState(8 + s); tiles = []
        for r in range(6):
            x = -w / 2 - .16
            while x < w / 2 + .12: b = q.uniform(.14, .24); tiles.append(soft_box(b - .008, .035, long_ / 6 * 1.5, .010, False).rot("x", 7).move(x + b / 2, .035 + q.uniform(0, .015), (r + .5) * long_ / 6 + q.uniform(-.02, .02))); x += b
        lay = lambda g: put(g.rot("x", slope).rot("y", 0 if s > 0 else 180).move(0, h + .66, 0).warp(lambda p: p - np.outer(.07 * np.cos(p[:, 0] / w * math.pi * .9), [0, 1, 0]))); st.hi(lay(join(*tiles)), "driftshingle", hard=30); st.lo(lay(Geo([(x, .06, z) for z in (-.02, long_ + .03) for x in (-w / 2 - .17, 0, w / 2 + .17)] + [(x, -.03, long_ + .03) for x in (-w / 2 - .17, 0, w / 2 + .17)], [(0, 3, 4, 1), (1, 4, 5, 2), (3, 6, 7, 4), (4, 7, 8, 5)], [])), "driftshingle", cage=.07, dens=.9)
    st.both(lambda d: put(sweep(spline([(-w / 2 - .2, h + .70, 0), (0, h + .63, 0), (w / 2 + .2, h + .72, 0)], HI(d, 30, 4)), .05, HI(d, 16, 4))), "darkwood", cage=.03, dens=.7)
    first = count(st); tower_window(st); repeat(st, first, [after((rot("y", 6), np.array([x0, 0, z0])), T(0, (.10, .28, dep / 2 + .01), size=.95)), after((rot("y", 6), np.array([x0, 0, z0])), T(90, (w / 2 + .0, .28, 0), size=.9))])
    # A chimney, a barrel for rain, and a life ring on the wall.
    st.both(lambda d: put((soft_box(.26, .78, .26, .03, True, 3, .06, .02, 2) if d else no_under(box(.26, .78, .26))).move(.45, h + .72, -.24)), "trimstone", cage=.03, dens=.8); st.both(lambda d: put(lathe([(.075, 0), (.09, .17), (.06, .17), (0, .06)], HI(d, 24, 6)).move(.45, h + 1.1, -.24)), "rust", cage=.02, dens=.7)
    barrel(st, lambda g: g.move(1.02, -.1, 1.20), .66); life_ring(st, moved_by(after((rot("y", 6), np.array([x0, 0, z0])), T(0, (-.42, .62, dep / 2 + .05)))), .17)


def moved_by(t): return lambda g: moved(g, t)
def barrel(st, put, h=.7, bone=None):
    prof = [(.30, 0), (.40, .45), (.30, .90), (.0, .87)]
    def f(d):
        g = lathe(prof if not d else [(0, 0), *spline([(.30, 0, 0), (.375, .22, 0), (.40, .45, 0), (.375, .68, 0), (.30, .90, 0)], 40)[:, :2], (.27, .90), (.26, .84), (0, .84)], HI(d, 220, 8))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU * 14 % 1; g = push(g, -.014 * np.exp(-(np.minimum(a, 1 - a) / .05) ** 2) * (np.hypot(g.v[:, 0], g.v[:, 2]) > .28))
        return put(g.scale(h / .9))
    st.both(f, "barrelwood", cage=.07, dens=.9, hard=50, smooth=False); st.hi(put(join(*[lathe([(r, y - .035), (r + .015, y - .03), (r + .015, y + .03), (r, y + .035)], 60) for r, y in ((.350, .14), (.392, .33), (.392, .57), (.350, .76))]).scale(h / .9)), "iron")
def life_ring(st, put, r, bone=None):
    """White cork with four red wraps. It hangs on a wall, so the light form has no back."""
    ring = lambda a0, a1, n, k, m: sweep([(math.cos(a) * r, math.sin(a) * r, r * .16) for a in np.linspace(a0, a1, n)], r * k, m); st.hi(put(loop([(math.cos(a) * r, math.sin(a) * r, r * .16) for a in np.arange(80) / 80 * TAU], r * .27, 20)), "lifering"); st.hi(put(join(*[ring(a - .26, a + .26, 14, .285, 20) for a in np.arange(4) * TAU / 4 + .5])), "redtin")
    st.lo(put(lathe([(r * 1.27, r * .10), (r * 1.12, r * .42), (r * .86, r * .40), (r * .74, r * .10)], 10).rot("x", 90)), "lifering", cage=.05, dens=1.1, bone=bone)


# ------------------------------------------------------------------ boats

class Boat:
    """A clinker boat along z, its bow at +z. u: -1 stern to 1 bow, t: -1 left rim, 0 keel, 1 right rim."""
    def __init__(s, L, W, H, stern=.45, rise=.30, full=2.4): s.L, s.W, s.H, s.stern, s.rise, s.full = L, W, H, stern, rise, full
    def wide(s, u): bow = np.maximum(0, 1 - np.maximum(u, 0) ** s.full) ** .72; back = 1 - (1 - s.stern) * np.maximum(-u, 0) ** 2.6; return s.W * bow * back
    def rim(s, u): return s.H * (1 + s.rise * np.abs(u) ** 2.2 * np.where(u > 0, 1, .55))
    def keel(s, u): return s.H * (.62 * np.maximum(u, 0) ** 5 + .25 * np.maximum(-u, 0) ** 4)
    def at(s, u, t, off=0.0):
        a = np.abs(t) * math.pi / 2; w = s.wide(u) + off * np.sin(a); k, r = s.keel(u) - off * np.cos(a), s.rim(u); x = np.sign(t) * w * np.sin(a) ** .80; y = k + (r - k) * (1 - np.cos(a)) ** .92; return np.stack([x, y, s.L * u + off * .8 * np.maximum(u, 0) ** 6], 1)
def boat_body(st, B, d_us, out, strake, rimmat, inside, put=lambda g: g, dens=.9, ts=(-1, -.72, -.4, 0, .4, .72, 1), bone=None, planks=6, open_=True, cage=.16):
    """The hull with its overlapping planks, the rim, the keel and the inner side."""
    first = count(st)
    def lap(u, t): k = np.abs(t) * planks % 1; return .016 * (1 - k) + .004 * np.sin(u * 23 + t * 9)
    g = surf(lambda u, t: B.at(u, t, lap(u, t)), 200, 170, -1, 1, -1, 1); g = facing(g, 2 + 201 * 85, (0, -1, 0)); top = 1 - 1 / planks
    fs = [[], []]; [fs[int(max(abs(np.linspace(-1, 1, 171)[i // 201]) for i in q) > top + .004)].append(q) for q in g.f]; st.hi(put(Geo(g.v, fs[0], [])), out); st.hi(put(Geo(g.v, fs[1], [])), strake)
    lo = surf(lambda u, t: B.at(u, t, .008), 0, 0, us=d_us, vs=ts); lo = facing(lo, len(d_us) * (len(ts) // 2) + len(d_us) // 2, (0, -1, 0)); st.lo(put(lo), out, cage=cage, dens=dens, like=put(g), bone=bone)
    # Stern board.
    e = [tuple(p) for p in B.at(np.full(41, -1.0), np.linspace(-1, 1, 41))]; st.hi(put(facing(Geo([p for p in e], [tuple(range(41))], []), 0, (0, 0, -1))), out); e2 = B.at(np.full(len(ts), -1.0), np.array(ts)); st.lo(put(facing(Geo(e2, [tuple(range(len(ts)))], [(0, 1)]), 0, (0, 0, -1))), out, cage=cage, dens=dens, bone=bone)
    aside(st, first)
    if open_:
        first = count(st); g = facing(surf(lambda u, t: B.at(u * .975, t * .985, -.035), 100, 80, -1, 1, -1, 1), 101 * 40 + 50, (0, 1, 0)); st.hi(put(g), inside); st.hi(put(join(*[facing(two_way(surf(lambda u, t: B.at(np.full(len(t), c) + (u - .5) * .035, t, -.055), 2, 30, 0, 1, -.96, .96)), 0, (0, 1, 0)) for c in np.linspace(-.82, .78, 9)])), "darkwood"); st.lo(put(facing(surf(lambda u, t: B.at(u * .975, t * .985, -.05), 0, 0, us=d_us, vs=ts), len(d_us) * (len(ts) // 2) + len(d_us) // 2, (0, 1, 0))), inside, cage=cage, dens=dens * .8, bone=bone); aside(st, first)
    def rail(d, s, n): u = np.linspace(-1, .998, n) if d else np.array([*d_us[:-1], .998]); return sweep(B.at(u, np.full(len(u), float(s)), .005) + [0, .012, 0], .042, HI(d, 16, 4), shape=None)
    for s in (-1, 1): st.hi(put(rail(True, s, 80)), rimmat); st.lo(put(rail(False, s, 0)), rimmat, cage=.03, dens=.8, bone=bone)
    keel = lambda d: sweep(np.stack([np.zeros(HI(d, 60, 7)), B.keel(np.linspace(-1, 1, HI(d, 60, 7))) - .035, B.L * np.linspace(-1, 1, HI(d, 60, 7))], 1).tolist() + [[0, float(B.rim(1.0)) + .14, B.L * 1.045]], .045, HI(d, 12, 4)); st.both(lambda d: put(keel(d)), rimmat, cage=.03, dens=.7, bone=bone)
def two_way(g): return join(g, g.flip())


def boat0(st):
    B = Boat(1.42, .62, .50, .52, .42); rocky = lambda g: g.move(0, .02, 0)
    boat_body(st, B, (-1, -.6, -.1, .4, .75, .93, 1), "tar", "coral", "creamwood", "inwood", rocky)
    for z, w in ((-.80, .50), (-.12, .60), (.55, .50)): st.both(lambda d: rocky((soft_box(w * 2 * .93, .05, .24, .012, True, 3, .05, .006, int(z * 9) + 20) if d else no_under(box(w * 2 * .93, .05, .24))).move(0, .40, z)), "inwood", cage=.02, dens=.8)
    # A short mast with a rolled sail, two oars, a coil and a lamp at the stern.
    post(st, (0, .08, .58), (.05, 1.75, .50), .045, "creamwood", 5, .7, 3)
    def sail(d): m = HI(d, 90, 5); p = spline([(.02, 1.52, .44), (.05, 1.46, -.10), (.02, 1.30, -.80)], m); t = np.linspace(0, 1, m); g = sweep(p, .085 * (np.sin(math.pi * np.clip(t * .94 + .03, 0, 1)) ** .5) * (1 + HI(d, .10, 0) * np.cos(t * 44)), HI(d, 40, 5)); return push(g, .010 * np.sin(np.arctan2(g.v[:, 0] - .03, g.v[:, 1] - 1.42) * 7 + g.v[:, 2] * 9)) if d else g
    first = count(st); st.both(sail, "sail", cage=.09, dens=1.0, smooth=True); st.hi(join(*[rope([(math.cos(a) * .088 + .035, 1.45 + dy + math.sin(a) * .088, z) for a in np.linspace(0, TAU, 24)], .011, True) for z, dy in ((.20, .045), (-.05, .015), (-.32, -.05))]), "rope"); aside(st, first); ropes(st, slack((.05, 1.72, .5), (0, .78, 1.45), .03), .011, steps=3, n=3); ropes(st, slack((.02, 1.32, -.78), (0, .60, -1.36), .02), .011, steps=2, n=3)
    for s in (-1, 1):
        a, b = np.array([s * .26, .47, .85]), np.array([s * .40, .47, -1.30]); st.both(lambda d: sweep([a, (a + b) / 2, b], .024, HI(d, 14, 3)), "creamwood", cage=.02, dens=.7); y = unit(b - a); st.both(lambda d: moved((soft_box(.13, .035, .46, .012, True, 3, .05, .004) if d else no_under(box(.13, .035, .46))), frame(b + y * .15, y)), "coral", cage=.02, dens=.8)
    coil(st, (0, .13, 1.0), .15); post(st, (0, .45, -1.36), (0, 1.02, -1.52), .022, "iron", 3, .6, 1, 0); st.both(lambda d: lantern_form(d).scale(.85).move(0, 1.04, -1.56), "lampglass", cage=.02, dens=1.0); st.both(lambda d: lathe([(0, .02), (.09, -.02), (.10, -.06), (0, -.05)], HI(d, 24, 5)).move(0, 1.05, -1.56), "brass", cage=.02, dens=.7)
def coil(st, at, r, k=.03, turns=3, mat="rope"):
    p = [(math.cos(a) * (r - .10 * r * (a / TAU)), a / TAU * k * 1.55, math.sin(a) * (r - .10 * r * (a / TAU))) for a in np.linspace(0, TAU * turns, 40 * turns)]; st.hi(rope(p, k, True, per=70).move(*at), mat); st.lo(lathe([(r + k, -.0), (r + k, turns * k * 1.5), (r - .25 * r - k, turns * k * 1.6), (r - .3 * r - k, 0)], 7).move(*at), mat, cage=.07, dens=.9)


# ------------------------------------------------------------------ islands

SHORE = 3.24                    # where the water meets an island of angle 0.27 and height 1.6, metres from its middle
def isle(st, k):
    """Ledges of wet rock around an island. The gap for the beach and the pier is at +z. Its middle lies at the water, and it follows the round sea."""
    q = np.random.RandomState(60 + k); n = (11, 9, 10)[k]; gap = (34, 46, 40)[k]; items = []
    for i in range(n):
        a = math.radians(gap + (360 - 2 * gap) * (i + .5) / n + q.uniform(-7, 7)); big = q.uniform(.55, 1.0) * (1.25 if i % 4 == k else 1); r = SHORE + q.uniform(-.28, .10); items.append(((math.sin(a) * r, float(sink(r * r)) + .02 * big, math.cos(a) * r), .62 * big, 100 * k + i, q.uniform(.50, .82), int(34 + 22 * big), (1.25, 1, .95)))
    for at, size, seed, flat, tris, s in items:
        a = math.degrees(math.atan2(at[0], at[2])); f = lambda d: rock_form(d, size, seed, flat, tris).scale(*s).rot("x", 8).rot("y", a).move(*at); g = f(True); low = f(False); st.hi(g, "wetrock", 50); st.lo(low, "wetrock", cage=.10 * size, dens=.62, like=g)
    for i in range(5): a = math.radians(q.uniform(gap, 360 - gap)); r = SHORE + q.uniform(.35, .75); f = lambda d: rock_form(d, .20 + .12 * (i % 2), 300 + 10 * k + i, .7, 20).move(math.sin(a) * r, float(sink(r * r)), math.cos(a) * r); g = f(True); st.hi(g, "wetrock", 50); st.lo(f(False), "wetrock", cage=.03, dens=.7, like=g)


# ------------------------------------------------------------------ houses on stilts

FLOOR = .95
def porthole(st, r=.20, ring="brass"):
    """A round window in the wall z = 0."""
    st.hi(loop([(math.cos(a) * r, math.sin(a) * r, .03) for a in np.arange(80) / 80 * TAU], r * .20, 20), ring); st.lo(lathe([(r * 1.22, -.01), (r * 1.10, .03 + r * .19), (r * .84, .03)], 8).rot("x", 90), ring, cage=.03, dens=1.0); n = 8; st.hi(prism([(math.cos(a) * r, math.sin(a) * r) for a in np.arange(40) / 40 * TAU], .02).move(0, 0, .015), "pane"); st.hi(join(*[bevel(box(.024, r * 2, .03), .006, 2).rot("z", a).move(0, 0, .035) for a in (0, 90)]), ring); st.lo(_flat([(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU], .03), "pane", cage=.03, dens=1.5)
    st.hi(join(*[ball(.016, 10, 6).move(math.cos(a) * r, math.sin(a) * r, .03 + r * .20) for a in np.arange(8) / 8 * TAU]), ring)
def boards(st, w, h, mat, put, seed, up=True, dens=.85, gaps=.008, cut=None, cage=.05):
    """A wall of planks, z outward, its foot at 0. cut: height of the wall over x."""
    q = np.random.RandomState(seed); x = -w / 2; out = []; top = cut or (lambda x: h)
    while x < w / 2 - .02:
        b = min(q.uniform(.13, .20), w / 2 - x); b = w / 2 - x if w / 2 - x - b < .07 else b; hh = min(top(x + .01), top(x + b - .01)); g = _fine(bevel(box(b - gaps, hh, .05), .010, 2), .07); out.append(push(g, fbm(g.v, 3, 2, int(x * 90) + seed) * .010).rot("z", q.uniform(-.5, .5)).move(x + b / 2, hh / 2, q.uniform(-.012, .012))); x += b
    st.hi(put(join(*out)), mat); m = [-w / 2, 0, w / 2]; st.lo(put(Geo([(m[0], 0, .025), (m[2], 0, .025), (m[2], top(w / 2 - .001), .025), (0, top(0), .025), (m[0], top(-w / 2 + .001), .025)], [(0, 1, 2, 3, 4)], [(0, 1)])), mat, cage=cage, dens=dens)
def platform(st, w, dep, off, seed, mat="driftwood", edge="driftwood"):
    """The floor on its posts: planks of uneven length, crooked posts with algae, one brace, a rail with ropes, a ladder."""
    q = np.random.RandomState(seed); n = 11; W = w + .7; D = dep + .8; out = []
    for i in range(n): x = -W / 2 + W * (i + .5) / n; e = q.uniform(-.05, .09); g = _fine(bevel(box(W / n - .012, .06, D + e), .012, 2), .10); out.append(push(g, fbm(g.v, 2.4, 2, i + seed) * .010).move(x, FLOOR - .03 + q.uniform(-.008, .008), off + e / 2))
    st.hi(join(*out), mat); st.lo(box(W, .07, D + .05).move(0, FLOOR - .035, off + .02), mat, cage=.05, dens=.72)
    i = 0
    for x in (-1, 1):
        for z in (-1, 1): i += 1; a = (x * (W / 2 - .16) + q.uniform(-.10, .10) + .06 * x, -1.0, off + z * (D / 2 - .18) + .06 * z); b = (x * (W / 2 - .17), FLOOR + (.0 if z < 0 else .56), off + z * (D / 2 - .10)); post(st, a, b, .075, "pile", 5, .55, seed + i)
    st.both(lambda d: _beam((-W / 2 + .1, .12, off + D / 2 - .13), (W / 2 - .1, FLOOR - .12, off + D / 2 - .13), .09, .05, seed=seed) if d else moved(box(math.hypot(W - .2, FLOOR - .24), .09, .05), T(0, (0, (FLOOR) / 2, off + D / 2 - .13), roll=math.degrees(math.atan2(FLOOR - .24, W - .2)))), "pile", cage=.04, dens=.6)
    for s in (0, 1): ropes(st, slack((-(W / 2 - .17), FLOOR + .28 + .22 * s, off + D / 2 - .10), (W / 2 - .17, FLOOR + .28 + .22 * s, off + D / 2 - .10), .06), .017, steps=3, n=3, dens=.6)
    # The ladder at the side.
    x = W / 2 + .16; A, C = np.array([x + .34, -.55, off - .25]), np.array([W / 2 - .02, FLOOR + .02, off - .25])
    for s in (-1, 1): post(st, A + [0, 0, s * .2], C + (C - A) * .22 + [0, 0, s * .2], .035, "driftwood", 4, .5, seed + 9 + s, .01)
    first = count(st); st.both(lambda d: soft_box(.05, .045, .44, .01, True, 2, .06, .004, 1) if d else sweep([(0, 0, -.2), (0, 0, .2)], .032, 4, caps=False), "driftwood", cage=.02, dens=.6); repeat(st, first, [T(0, A + (C - A) * t) for t in (.18, .42, .66, .90)])
def house_door(st, put, w, h, mat="teal"):
    st.hi(put(join(*[bevel(box(w / 4 - .006, h, .05), .008, 2).move((i - 1.5) * w / 4, h / 2, .03 + .006 * (i % 2)) for i in range(4)])), mat); st.hi(put(join(*[bevel(box(w * .9, .05, .02), .006, 2).move(0, h * y, .066) for y in (.2, .8)])), "iron"); st.hi(put(ball(.03, 14, 8).move(w * .34, h * .48, .085)), "brass"); st.lo(put(Geo([(-w / 2, 0, .055), (w / 2, 0, .055), (w / 2, h, .055), (-w / 2, h, .055)], [(0, 1, 2, 3)], [(0, 1)])), mat, cage=.05, dens=1.0)
    for a, b in (((-w / 2 - .04, 0, .04), (-w / 2 - .03, h + .06, .04)), ((w / 2 + .04, 0, .04), (w / 2 + .05, h + .06, .04)), ((-w / 2 - .12, h + .05, .05), (w / 2 + .12, h + .07, .05))): st.hi(put(_beam(a, b, .08, .09, seed=1)), "driftwood")
    st.lo(put(frame_ring([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], .08, .085, .02, False)), "driftwood", cage=.03, dens=.7)


def stilt0(st):
    """Its roof is a boat turned over, with a crooked stove pipe through the planks."""
    w, h, dep = 1.7, 1.15, 1.4; platform(st, w, dep, .10, 1); at = lambda turn, x, z: (lambda g: g.rot("y", turn).move(x, FLOOR, z))
    boards(st, w, h, "wallcream", at(0, 0, dep / 2), 3); boards(st, w, h, "wallcream", at(180, 0, -dep / 2), 4)
    for s in (-1, 1): boards(st, dep, h + .3, "wallcream", at(90 * s, s * w / 2, 0), 6 + s)
    for x in (-1, 1): st.hi(_beam((x * (w / 2 + .01), FLOOR, dep / 2 + .02), (x * (w / 2 + .02), FLOOR + h, dep / 2 + .02), .10, .10, seed=x + 2), "driftwood")
    # The boat: 2.9 m long, its keel up. The bow stands out over the left side.
    B = Boat(1.52, 1.02, .80, .46, .10, 2.2); over = lambda g: g.scale(1, -1, 1).rot("y", -90).rot("z", -5).rot("x", 2).move(0, FLOOR + h + .76, 0)
    boat_body(st, B, (-1, -.55, 0, .5, .8, 1), "tar", "coral", "creamwood", "inwood", over, planks=7, dens=.8, open_=False, ts=(-1, -.7, -.36, 0, .36, .7, 1)); g = lambda d: over(surf(lambda u, t: B.at(u * .97, t * .985, -.05), 0, 0, us=np.linspace(-1, 1, HI(d, 40, 4)), vs=np.linspace(-1, 1, HI(d, 40, 5)))); st.both(lambda d: facing(g(d), HI(d, 820, 10), (0, -1, 0)), "darkwood", cage=.03, dens=.35)
    patch = lambda d: over(facing(surf(lambda u, t: B.at(-.35 + u * .34, .30 + t * .32, HI(d, .035, .034)), HI(d, 30, 1), HI(d, 30, 2)), 0, (1, -1, 0))); st.hi(patch(True), "inwood"); st.lo(patch(False), "inwood", cage=.03, dens=.9)
    house_door(st, at(0, -.42, dep / 2 + .02), .48, .92); first = count(st); porthole(st, .21); repeat(st, first, [T(0, (.38, FLOOR + .62, dep / 2 + .03)), T(90, (w / 2 + .03, FLOOR + .62, .05), size=1.05), T(-90, (-w / 2 - .03, FLOOR + .62, -.1), size=1.0), T(180, (.1, FLOOR + .62, -dep / 2 - .03), size=1.0)])
    pipe = [(.55, FLOOR + 1.6, -.35), (.56, FLOOR + 2.15, -.36), (.62, FLOOR + 2.42, -.36), (.80, FLOOR + 2.50, -.36)]; st.both(lambda d: sweep(fillet(pipe, .08, HI(d, 8, 1)), .075, HI(d, 24, 6)), "rust", cage=.03, dens=.8); st.both(lambda d: sweep([(.78, FLOOR + 2.495, -.36), (.85, FLOOR + 2.52, -.36)], .098, HI(d, 24, 6)), "rust", cage=.02, dens=.7)
    st.both(lambda d: lantern_form(d).scale(.8).move(-.02, FLOOR + 1.06, dep / 2 + .28), "lampglass", cage=.02, dens=1.0); st.both(lambda d: sweep([(-.02, FLOOR + 1.14, dep / 2 + .02), (-.02, FLOOR + 1.12, dep / 2 + .28), (-.02, FLOOR + 1.04, dep / 2 + .28)], .014, HI(d, 10, 3), caps=False), "iron", cage=.02, dens=.6)
    life_ring(st, lambda g: g.rot("y", 0).move(.85, FLOOR + .30, 1.52), .15); coil(st, (-.95, FLOOR, 1.0), .14)


# ------------------------------------------------------------------ the ferry that is a whale

Z0, HALF, WIDE = .60, 3.70, 1.75
class Hull:
    """u: -1 stern to 1 bow. y: height over the water. The bow is blunt like a brow, the stern thin like the root of a tail."""
    mid = .50
    def wide(s, u): u = np.asarray(u, float); return np.where(u > 0, WIDE * np.maximum(0, 1 - np.abs(u) ** 2.7) ** .52, WIDE * (.17 + .83 * np.maximum(0, 1 - np.abs(u) ** 1.9) ** 1.05))
    def rail(s, u): u = np.asarray(u, float); return 1.36 + .52 * np.maximum(u, 0) ** 2 + .06 * np.maximum(-u, 0) ** 2
    def keel(s, u): u = np.asarray(u, float); return -1.55 + .30 * np.maximum(u, 0) ** 6 + 1.15 * np.maximum(-u, 0) ** 2.2
    def side(s, u, y):
        """Half the width at a height."""
        k, r = s.keel(u), s.rail(u); low = np.sqrt(np.maximum(0, 1 - ((s.mid - y) / (s.mid - k)) ** 2)); up = np.sqrt(np.maximum(0, 1 - .24 * ((y - s.mid) / (r - s.mid)) ** 2)); return s.wide(u) * np.where(y < s.mid, low, up)
    def at(s, u, y, side=1, off=0.0):
        u, y = np.broadcast_arrays(np.asarray(u, float), np.asarray(y, float)); p = lambda u, y: np.stack([side * s.side(u, y), y, Z0 + HALF * u + .10 * (y - .5) * np.maximum(u, 0) ** 3], -1)
        if np.ndim(off) == 0 and off == 0: return p(u, y)
        return p(u, y) + s.out(u, y, side) * np.reshape(off, (-1, 1) if np.ndim(off) else ())
    def out(s, u, y, side=1):
        e = 1e-3; p = lambda u, y: np.stack([side * s.side(u, y), y, Z0 + HALF * u + .10 * (y - .5) * np.maximum(u, 0) ** 3], -1); a, b = p(np.minimum(u + e, 1), y) - p(np.minimum(u + e, 1) - 2 * e, y), p(u, y + e) - p(u, y - e); n = np.cross(b, a) * side; return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    def level(s, u, t): """t 0 at the lowest line, 1 at the rail"""; k = s.keel(u) + .01; return k + (s.rail(u) - k) * t
H = Hull()
EYE_U, EYE_Y, EYE_R = .745, 1.00, .40
def eye_place(s): u, y = np.array(EYE_U), np.array(EYE_Y); n = unit(H.out(u, y, s) + [0, .10, .16]); return frame(H.at(u, y, s) - n * .11, n)
US = (-1, -.8, -.55, -.25, .05, .33, .55, .72, .85, .94, .985, 1)
def smile(n, side=None, off=.0):
    """The line of the rope: from cheek to cheek around the bow."""
    k = np.linspace(-1, 1, n) if side is None else np.linspace(0, 1, n) * side; a = np.abs(k); u = 1 - .44 * a ** 1.9; y = .10 + .40 * a ** 2.4; return np.stack([H.at(np.array([p]), np.array([q]), 1 if s >= 0 else -1, off)[0] for p, q, s in zip(u, y, k)])


def ferry(st, name="ferry"):
    for s, l in ((-1, "R"), (1, "L")): R, p = eye_place(s); st.bone("eye" + l, p, R); st.bone("lid" + l, p, R)
    FIN = lambda s: frame(H.at(np.array(.17), np.array(1.02), s, .05), H.out(np.array(.17), np.array(.6), s))
    for s, l in ((-1, "R"), (1, "L")): R, p = FIN(s); st.bone("fin" + l, p, R)
    st.bone("tail", (0, -.05, -2.6)); st.bone("fluke", (0, SUNK, -4.30), None, "tail")
    # The hull. Plates lie over each other, rivets follow them.
    for s in (-1, 1):
        def skin(d):
            if not d: return facing(surf(lambda u, t: H.at(u, H.level(u, t), s, .0), 0, 0, us=US, vs=(0, .12, .30, .50, .66, .82, 1)), len(US) * 3 + 4, (s, 0, 0))
            def f(u, t): y = H.level(u, t); z = u * HALF; row = np.floor(t * 7 + .001); k = (z / 1.15 + .5 * (row % 2)) % 1; e = np.minimum(k, 1 - k) * 1.15; v = np.minimum(t * 7 % 1, 1 - t * 7 % 1) * .4; return H.at(u, y, s, smoothstep(1, .95, u) * (.012 * (row % 2) + .009 * np.exp(-(e / .012) ** 2) + .010 * np.sin(np.floor(z / 1.15 + .5 * (row % 2)) * 3.1 + row * 5) + fbm(np.stack([z, y, z * 0 + s], 1), 1.0, 3, 5) * .028))
            return facing(surf(f, 420, 170, -1, 1), 421 * 85 + 210, (s, 0, 0))
        st.both(skin, "hull", cage=.17, dens=.92, smooth=True)
        riv = []
        for t in (4 / 7, 5 / 7, 6 / 7):
            for u in np.arange(-.95, .94, .028): p = H.at(np.array([u]), H.level(np.array([u]), np.array([t])) + .035, s, .012)[0]; riv.append(p)
        b = ball(.014, 6, 4); st.hi(join(*[b.move(*p) for p in riv]), "hull")
        # Four portholes; the fifth, larger one is the eye.
        first = count(st); porthole(st, .155); repeat(st, first, [frame(H.at(np.array(u), np.array(.86), s, .015), H.out(np.array(u), np.array(.86), s)) for u in (-.62, -.42, -.22, -.02)])
        R, p = eye_place(s); st.both(lambda d: moved(loop([(math.cos(a) * EYE_R * 1.13, math.sin(a) * EYE_R * 1.13, .11) for a in np.arange(HI(d, 90, 20)) / HI(d, 90, 20) * TAU], .062, HI(d, 20, 4)), (R, p)), "hullplain", cage=.06, dens=.9, bone=None)
        first = count(st); eyeball(st, (R, p), "eye" + ("R" if s < 0 else "L")); alone(st, (0, 14 + 4 * s, 0), *first)
        first = count(st); lid(st, (R, p), "lid" + ("R" if s < 0 else "L"), s); alone(st, (0, 26 + 4 * s, 0), *first)
        # The cheek: a round patch of red lead with a ring of rivets.
        cu, cy = np.array(.47), np.array(.78); C = frame(H.at(cu, cy, s, .012), H.out(cu, cy, s)); c = lambda d: moved(lathe([(0, .035), (.20, .030), (.255, .012), (.268, -.03)], HI(d, 60, 14)).rot("x", 90), C); st.both(c, "redlead", cage=.04, dens=1.0); st.hi(moved(join(*[ball(.014, 8, 5).move(math.cos(a) * .215, math.sin(a) * .215, .031) for a in np.arange(14) / 14 * TAU]), C), "redlead")
        first = count(st); leeboard(st, FIN(s), "fin" + ("R" if s < 0 else "L"), s); alone(st, (0, 38 + 5 * s, 0), *first)
        ropes(st, np.concatenate([[H.at(np.array([.545]), np.array([1.52]), s, .03)[0]], smile(2, s)[1:] * [1, 1, 1] + [s * .035, .02, 0]]), .028, steps=1, n=4, dens=.7)
    st.hi(rope(smile(120, off=.05), .078, True, per=60), "ropethick"); st.lo(rope(smile(17, off=.05), .078, False, 5), "ropethick", cage=.04, dens=1.0); st.both(lambda d: join(*[ball(.10, HI(d, 24, 6), HI(d, 14, 4)).move(*smile(3, off=.06)[i]) for i in (0, 2)]), "ropethick", cage=.03, dens=.8)
    # The stern plate and the rudder post.
    y = np.linspace(-.40, float(H.rail(-1.0)), 12); e = np.concatenate([H.at(np.full(12, -1.0), y, 1), H.at(np.full(12, -1.0), y, -1)[::-1]]); st.hi(facing(Geo(e, [tuple(range(24))], []), 0, (0, 0, -1)), "hull"); q = e[[0, 5, 11, 12, 18, 23]]; st.lo(facing(Geo(q, [(0, 1, 4, 5), (1, 2, 3, 4)], [(0, 1)]), 1, (0, 0, -1)), "hull", cage=.06, dens=.8)
    st.both(lambda d: sweep([(0, -.35, -3.17), (0, 1.62, -3.17)], .055, HI(d, 14, 5)), "iron", cage=.03, dens=.6)
    # The rim and the round deck: planks over the back of the whale.
    outline_ = lambda n, k=0.0: np.array([H.at(np.array([u]), np.array([H.rail(u) + k]), s)[0] for s, us in ((1, n), (-1, n[::-1][1:])) for u in us]); fine = np.concatenate([np.linspace(-1, .9, 60), np.linspace(.9, 1, 30)[1:]]); 
    st.hi(sweep(outline_(fine), .062, 18), "creampaint"); st.lo(sweep(outline_(np.array(US)), .066, 5), "creampaint", cage=.03, dens=.8)
    crown = lambda u, x: H.rail(u) - .08 + .40 * (1 - x ** 2) * np.clip((1 - np.abs(u) ** 3), 0, 1) ** .5
    def deck(d):
        f = lambda u, x: np.stack([x * H.side(u, H.rail(u)) * .985, crown(u, x), Z0 + HALF * u + .10 * (H.rail(u) - .5) * np.maximum(u, 0) ** 3], 1); g = surf(f, 0, 0, us=US, vs=(-1, -.5, 0, .5, 1)) if not d else surf(f, 160, 240, -1, 1, -1, 1); g = facing(g, len(g.v) // 2, (0, 1, 0)); 
        if d: x = g.v[:, 0] / .16; k = np.floor(x); e = np.minimum(x % 1, 1 - x % 1) * .16; c = (g.v[:, 2] / 1.4 + .37 * k) % 1; g = Geo(g.v + np.outer(-.020 * np.exp(-(e / .009) ** 2) - .015 * np.exp(-(np.minimum(c, 1 - c) * 1.4 / .008) ** 2) + .006 * np.sin(k * 7.7 + np.floor(g.v[:, 2] / 1.4 + .37 * k) * 3), [0, 1, 0]), g.f, g.seams)
        return g
    st.both(deck, "deckwood", cage=.06, dens=.8, smooth=True)
    cabin(st); chimney(st); 
    first = count(st); tail(st); alone(st, (0, 60, 0), *first)
    # Mast, stays, lamps, rings, a coil and the anchor under the brow.
    post(st, (0, 1.68, 2.12), (0, 4.42, 2.02), .055, "creamwood", 6, .8, 4, .01); post(st, (-.42, 3.62, 2.05), (.42, 3.66, 2.05), .028, "creamwood", 4, .6, 5, .0)
    st.both(lambda d: lantern_form(d).scale(1.0).move(0, 4.80, 2.02), "lampglass", cage=.02, dens=1.0); st.both(lambda d: lathe([(0, .10), (.07, .05), (.13, -.02), (.13, -.06), (0, -.05)], HI(d, 30, 7)).move(0, 4.80, 2.02), "brass", cage=.02, dens=.7)
    for a, b, sag, n in (((0, 4.38, 2.02), (0, 1.76, 4.28), .06, 5), ((0, 4.38, 2.02), (0, 3.70, -.50), .16, 6), ((0, 3.66, -.80), (0, 1.52, -3.02), .10, 5), ((.42, 3.64, 2.05), (1.30, 1.44, 1.2), .02, 2), ((-.42, 3.64, 2.05), (-1.30, 1.44, 1.2), .02, 2)): ropes(st, slack(a, b, sag), .016, "ropedark", steps=n, n=3, dens=.5)
    first = count(st); st.both(lambda d: lathe([(0, 0), (.045, -.01), (.082, -.07), (.086, -.12), (.05, -.19), (0, -.20)] if d else [(0, .0), (.070, -.028), (.090, -.10), (.066, -.172), (0, -.20)], HI(d, 24, 6)), "lampglass", cage=.02, dens=1.0); line = lambda a, b, sag, t: tuple(np.array(a) * (1 - t) + np.array(b) * t - np.array([0, sag * 4 * t * (1 - t), 0])); repeat(st, first, [T(0, line((0, 4.38, 2.02), (0, 1.76, 4.28), .06, t)) for t in (.3, .55, .8)] + [T(0, line((0, 4.38, 2.02), (0, 3.70, -.50), .16, t)) for t in (.25, .5, .75)] + [T(0, line((0, 3.66, -.80), (0, 1.52, -3.02), .10, t)) for t in (.25, .5, .75)])
    for s in (-1, 1): life_ring(st, lambda g: g.rot("y", 90 * s).move(s * .72, 2.22, -.62), .20)
    coil(st, (.55, 1.62, 3.0), .19, .04); coil(st, (-.35, 1.56, -2.2), .17, .035); barrel(st, lambda g: g.move(.62, 1.55, -1.75), .50)
    st.both(lambda d: (soft_box(.46, .36, .46, .02, True, 3, .05, .008, 5) if d else no_under(box(.46, .36, .46))).rot("y", 18).move(-.62, 1.74, -1.62), "inwood", cage=.03, dens=.7); st.hi(join(*[bevel(box(.49, .06, .49), .008, 2).rot("y", 18).move(-.62, y, -1.62) for y in (1.62, 1.88)]), "darkwood")


def eyeball(st, at, bone):
    e = EYE_R * .86; form = lambda d: moved(lathe([(e * math.sin(a), e * math.cos(a)) for a in np.linspace(math.radians(HI(d, 175, 104)), 0, HI(d, 50, 6))], HI(d, 80, 20)).rot("x", 90), at); st.both(form, "eye", cage=.02, dens=1.3, bone=bone, smooth=True); st.los[-1].stays = True
def lid(st, at, bone, s):
    """The cover of the large porthole, shut. Its pole looks outward. A bar with five rivets under it is the closed eye."""
    r = EYE_R
    def dome(d): n, m = HI(d, 120, 14), HI(d, 60, 5); t = np.linspace(0, math.radians(97), m + 1); g = lathe([(r * math.sin(a), r * math.cos(a)) for a in t][::-1], n).rot("x", 90); return moved(g, at)
    st.both(dome, "lidpaint", cage=.03, dens=1.3, bone=bone, smooth=True)
    P = lambda a, k=1.0: r * k * np.array([math.sin(a) * .80, -.20 - .34 * math.cos(a * 1.05), 0]) + [0, 0, 0]; on = lambda q, off: q + [0, 0, math.sqrt(max(0, r * r - q[0] ** 2 - q[1] ** 2)) + off]
    line = np.array([on(P(a), .008) for a in np.linspace(-1.35, 1.35, 30)]); st.hi(moved(sweep(line, .026, 12), at), "lash"); st.hi(moved(join(*[ball(.030, 14, 8).move(*on(P(a) + np.array([math.sin(a) * .055, -.075, 0]), .004)) for a in (-.95, -.48, 0, .48, .95)]), at), "lidpaint"); st.lo(moved(sweep(line[::5].tolist() + [line[-1].tolist()], .030, 4), at), "lash", cage=.02, dens=.8, bone=bone)
def leeboard(st, at, bone, s):
    """The board that hangs at the side of old barges. It turns around the brass bolt at its top."""
    o = spline([(-.10, .16, 0), (.16, .14, 0), (.26, -.10, 0), (.20, -.55, 0), (.02, -1.02, 0), (-.30, -1.22, 0), (-.52, -1.02, 0), (-.48, -.55, 0), (-.28, -.10, 0), (-.10, .16, 0)], 80)[:-1][:, :2] * [-s, 1] * 1.12; o = o if s < 0 else o[::-1]
    f = lambda d: moved(prism(o if d else o[::7], .09).move(0, 0, .055), at); g = _fine(bevel(prism(o, .09), .022, 4, 50), .06); st.hi(moved(g.move(0, 0, .055), at), "hullplain"); st.lo(f(False), "hullplain", cage=.09, dens=.9, bone=bone, hard=60); st.hi(moved(join(*[bevel(box(.9, .05, .02), .006, 2).rot("z", s * 8).move(s * .13, y, .105) for y in (-.35, -.72)]), at), "iron") if False else None
    st.hi(moved(loop([(x * .93 - .012 * s, y * .95 - .03, .098) for x, y in o], .012, 8), at), "creampaint"); st.both(lambda d: moved(lathe([(0, .06), (.06, .05), (.08, .0)], HI(d, 24, 6)).rot("x", 90).move(0, 0, .10), at), "brass", cage=.02, dens=.7, bone=bone)
SUNK = -.86                     # how deep the fluke stands in the water while the ship sleeps
def tail(st):
    """The root of the tail lies in the water behind the ship. The fluke stands on it like a broad rudder board. Awake it rises and folds back."""
    root = lambda d: sweep(spline([(0, .0, -2.45), (0, -.24, -3.0), (0, -.56, -3.7), (0, -.86, -4.30)], HI(d, 40, 4)), [.36 - .19 * t for t in np.linspace(0, 1, HI(d, 40, 4))], HI(d, 36, 8), shape=lambda a: 1 - .22 * abs(math.cos(a))); g = root(True); st.hi(push(g, fbm(g.v, 2, 3, 3) * .02), "hullplain"); st.lo(root(False), "hullplain", cage=.04, dens=.8, bone="tail", like=g)
    half = [(0, -.12), (.18, -.10), (.36, .20), (.90, .66), (1.50, .84), (1.92, .66), (1.86, 1.02), (1.42, 1.38), (.74, 1.52), (.20, 1.32), (0, 1.08)]
    def board(d):
        h = spline([(x, y, 0) for x, y in half], HI(d, 60, 10))[:, :2]; o = np.concatenate([h, (h[1:-1] * [-1, 1])[::-1]]); c = np.array([0, .45]); thick = .085
        if not d: return join(facing(Geo([(x, y, thick * .55) for x, y in o] + [(0, .45, thick)], [(i, (i + 1) % len(o), len(o)) for i in range(len(o))], []), len(o), (0, 0, 1)), facing(Geo([(x, y, -thick * .55) for x, y in o] + [(0, .45, -thick)], [((i + 1) % len(o), i, len(o)) for i in range(len(o))], []), len(o), (0, 0, -1)), facing(Geo([(x, y, z) for z in (-thick * .55, thick * .55) for x, y in o], grid(len(o), 1, True), []), 3, (1, -.5, 0)))
        g = _fine(bevel(prism(o, thick * 1.6), .035, 4, 40), .06); p = g.v; x = np.abs(p[:, 0]); g = push(g, .022 * gauss(x, .0, .10) + fbm(p, 2, 3, 6) * .012 - .012 * np.exp(-(((x / .27 + .5) % 1 - .5) / .05) ** 2)); return g
    put = lambda g: g.rot("x", -8).move(0, SUNK, -4.30); st.hi(put(board(True)), "flukepaint"); st.lo(put(board(False)), "flukepaint", cage=.09, dens=.9, bone="fluke", hard=60)
def cabin(st):
    """Two rooms of white boards, not quite straight, with warm windows. It stands on the round back."""
    y0, y1 = 1.55, 2.60; put = lambda g: g.rot("z", 1.2).move(0, 0, 0); w, l, z = 1.32, 2.0, -.02
    def walls(w, h, l, seed):
        def f(d):
            g = box(w, h, l); 
            if d: g = _fine(bevel(g, .05, 4), .05); k = np.abs((g.v[:, 1] / .115) % 1 - .5); g = push(g, -.010 * np.exp(-((.5 - k) / .06) ** 2) + fbm(g.v, 2, 2, seed) * .010)
            else: g = Geo(g.v, [q for q in g.f if abs(normals_of_face(g, q)[1]) < .5], [])
            return g
        return f
    A = walls(w, y1 - y0, l, 3); st.both(lambda d: put(A(d).move(0, (y0 + y1) / 2, z)), "cabinpaint", cage=.05, dens=.8)
    slab = lambda w, l, t: (lambda d: (soft_box(w, t, l, .03, True, 3, .06, .010, 4) if d else box(w, t, l)).warp(lambda p: np.stack([p[:, 0], p[:, 1] - .10 * (p[:, 0] / (w / 2)) ** 2 * .6, p[:, 2]], 1)))
    st.both(lambda d: put((slab(1.62, 2.30, .10)(d) if d else roof_strip(1.62, 2.30, .10)).move(0, 2.66, z)), "redtin", cage=.05, dens=.8, hard=40)
    C = walls(.98, .72, .92, 5); st.both(lambda d: put(C(d).move(0, 3.02, .50)), "cabinpaint", cage=.05, dens=.8); st.both(lambda d: put((slab(1.26, 1.24, .09)(d) if d else roof_strip(1.26, 1.24, .09)).move(0, 3.42, .50)), "tealtin", cage=.05, dens=.8, hard=40)
    # Windows: four at each side, three in front on both floors, a door behind.
    first = count(st); ship_window(st, .30, .34); s = .0
    repeat(st, first, [after(T(0, roll=1.2), T(90 * k, (k * (w / 2 + .005), 2.22, zz))) for k in (-1, 1) for zz in (-.10, .32, .74)] + [after(T(0, roll=1.2), T(0, (x, 2.22, z + l / 2 + .005))) for x in (-.36, 0, .36)] + [after(T(0, roll=1.2), T(0, (x, 3.05, .965), size=.92)) for x in (-.26, .26)] + [after(T(0, roll=1.2), T(90 * k, (k * .495, 3.05, .50), size=1.0)) for k in (-1, 1)])
    house_door(st, lambda g: put(g.rot("y", 180).scale(1, 1, 1).move(0, 1.58, z - l / 2 - .0)), .42, .84, "teal")
def roof_strip(w, l, t):
    xs = (-w / 2, 0, w / 2); y = [-.06, 0, -.06]; v = [(x, yy + t / 2, zz) for zz in (-l / 2, l / 2) for x, yy in zip(xs, y)] + [(x, yy - t / 2, zz) for zz in (-l / 2, l / 2) for x, yy in zip(xs, y)]
    return Geo(v, [(3, 4, 1, 0), (4, 5, 2, 1), (9, 10, 4, 3), (10, 11, 5, 4), (0, 1, 7, 6), (1, 2, 8, 7), (6, 9, 3, 0), (2, 5, 11, 8), (7, 10, 9, 6), (8, 11, 10, 7)], [])
def ship_window(st, w, h):
    o = lambda d: fillet([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], .07, HI(d, 6, 0), closed=True) if d else np.array([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]); st.both(lambda d: frame_ring(o(d), .040, .045, -.03, d), "brass", cage=.02, dens=1.0); st.hi(prism(o(True), .01), "pane"); st.hi(bevel(box(.018, h, .02), .004, 2).move(0, 0, .01), "brass"); st.lo(_flat(o(False), .012), "pane", cage=.03, dens=1.4)
def chimney(st, at=(0, 0, -.72)):
    """Red with a cream band, a little crooked. Its top is a soft lip. Everybody takes it for a chimney."""
    x, _, z = at; prof = [(.46, 1.60), (.45, 1.80), (.40, 1.86), (.385, 2.55), (.375, 3.05), (.37, 3.40), (.385, 3.62), (.44, 3.70), (.445, 3.80), (.385, 3.84), (.31, 3.78), (.29, 3.30), (.0, 3.25)]
    def f(d): g = lathe(fillet(prof, .03, 5) if d else [prof[i] for i in (1, 2, 3, 5, 6, 8, 9, 10, 12)], HI(d, 160, 12)); g = g.warp(lambda p: np.stack([p[:, 0] + .02 * np.sin(p[:, 1] * 2.2), p[:, 1], p[:, 2] + .05 * (3.8 - p[:, 1])], 1)); return (push(g, fbm(g.v, 2.4, 3, 3) * .016) if d else g).move(x, 0, z)
    st.both(f, "funnel", cage=.05, dens=1.0, smooth=True); st.hi(join(*[loop([(math.cos(a) * r, y, math.sin(a) * r) for a in np.arange(80) / 80 * TAU], .016, 8).move(0, 0, z + .05 * (3.8 - y)) for r, y in ((.395, 2.35), (.385, 3.0))]), "iron")
    st.both(lambda d: sweep(fillet([(.34, 1.9, z + .30), (.40, 3.2, z + .16), (.42, 3.45, z + .14), (.42, 3.58, z + .14)], .05, HI(d, 5, 0)), .032, HI(d, 14, 4)), "brass", cage=.02, dens=.7); st.both(lambda d: lathe([(0, 0), (.055, .01), (.06, .14), (0, .17)], HI(d, 20, 5)).move(.42, 3.56, z + .14), "brass", cage=.02, dens=.7)


def lamp(st):
    """The light of the tower: rings of cut glass around a flame, held by brass. The middle is the origin, it looks to +z."""
    def lens(d): n = HI(d, 80, 14); t = np.linspace(-1, 1, HI(d, 90, 7)); r = .335 * np.sqrt(np.maximum(0, 1 - (t * .86) ** 2)) + (HI(d, .016, 0) * (1 - np.abs(((t * 5.5) % 1) - .5) * 2)); return lathe(np.stack([r, t * .30], 1).tolist(), n)
    st.both(lens, "lens", cage=.03, dens=1.0, smooth=True)
    for s in (-1, 1): st.both(lambda d: lathe([(0, .29), (.20, .29), (.22, .33), (.20, .37), (0, .38)], HI(d, 40, 10)).scale(1, s, 1), "brass", cage=.02, dens=.7)
    first = count(st); st.both(lambda d: sweep([(math.cos(a) * .345, math.sin(a) * .33, 0) for a in np.linspace(-1.2, 1.2, HI(d, 30, 5))], .016, HI(d, 10, 3), caps=False), "brass", cage=.02, dens=.7); repeat(st, first, [T(a) for a in (45, 135, 225, 315)])
    st.both(lambda d: loop([(math.cos(a) * .20, math.sin(a) * .20, .315 - .03) for a in np.arange(HI(d, 60, 12)) / HI(d, 60, 12) * TAU], .022, HI(d, 12, 4)), "brass", cage=.02, dens=.8); st.both(lambda d: lathe([(.05, .03), (.035, -.28), (.10, -.33)], HI(d, 20, 5)).move(0, -.33, 0).scale(1, 1, 1), "brass", cage=.02, dens=.5)


# ------------------------------------------------------------------ the other houses

def blob(parts, voxel, tris, smooth=6): g = melt(parts, voxel, smooth); return lambda d: (g if d else reduce(g, tris)).copy()
def lamp_at(st, at, k=.8, arm=None):
    st.both(lambda d: lantern_form(d).scale(k).move(*at), "lampglass", cage=.02, dens=1.0)
    if arm is not None: st.both(lambda d: sweep([arm, (at[0], at[1] + .06, at[2]), (at[0], at[1] - .01, at[2])], .015, HI(d, 10, 3), caps=False), "iron", cage=.02, dens=.6)


def stilt1(st):
    """The loft for nets: tall, and its roof is a patched sail, pulled over a mast like a tent."""
    w, h, dep = 1.5, 1.45, 1.4; platform(st, w, dep, .10, 21); at = lambda turn, x, z: (lambda g: g.rot("y", turn).move(x, FLOOR, z))
    for turn, x, z, ww, s in ((0, 0, dep / 2, w, 3), (180, 0, -dep / 2, w, 4), (90, w / 2, 0, dep, 5), (-90, -w / 2, 0, dep, 6)): boards(st, ww, h, "wallrose", at(turn, x, z), 10 + s)
    top, eave = FLOOR + h + 1.35, FLOOR + h - .08
    def sail(d):
        n, m = HI(d, 192, 16), HI(d, 60, 4); a = np.arange(n) / n * TAU + math.pi / 4; out = 1 / np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a))); corner = (out - 1) / (math.sqrt(2) - 1); R = 1.02 * out * (.90 + .16 * corner); v = []
        for t in np.linspace(0, 1, m + 1)[1:]:
            y = eave + (top - eave) * (1 - t) ** 1.75 - .20 * corner * t ** 3 + (.03 * np.sin(a * 9 + 1) * t + .012 * np.sin(a * 27) * t if d else 0); v.append(np.stack([np.cos(a) * R * t * .98, y, np.sin(a) * R * t * 1.02], 1))
        return Geo(np.concatenate([[(0, top + .02, 0)]] + v), [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [tuple(1 + q for q in p) for p in grid(n, m - 1, True)], [(0, 1)] + [(1 + k * n, 1 + (k + 1) * n) for k in range(m - 1)])
    up = lambda g: Geo(g.v, facing(Geo(g.v, g.f[:len(g.f) // 2], []), 1, (0, 1, 0)).f + g.f[len(g.f) // 2:], g.seams)
    def fix(g):   # every face looks up
        f = []
        for q in g.f: n = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]); f.append(q if n[1] > 0 else q[::-1])
        return Geo(g.v, f, g.seams)
    first = count(st); st.both(lambda d: fix(sail(d)), "sailroof", cage=.12, dens=.95, smooth=True); hem = fix(sail(True)).v[-192:]; st.hi(loop(hem, .022, 10), "rope"); q = lambda u, v: None
    st.hi(join(*[sweep([(math.cos(a) * r, eave + (top - eave) * (1 - r / 1.05) ** 1.75 + .02, math.sin(a) * r) for r in np.linspace(.08, 1.0, 30)], .012, 8) for a in np.arange(4) * TAU / 4]), "rope"); aside(st, first)
    under = lambda d: Geo([(0, top - .06, 0)] + [(x * .99, eave - .24, z * 1.02) for x, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))] + [(x * .50, eave + .33, z * .50) for x, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))], [(0, 5 + i, 5 + (i + 1) % 4) for i in range(4)] + [(5 + i, 1 + i, 1 + (i + 1) % 4, 5 + (i + 1) % 4) for i in range(4)], []); first = count(st); st.both(lambda d: fix(under(d)).flip(), "darkwood", cage=.12, dens=.3); aside(st, first)
    post(st, (0, FLOOR + h, 0), (.03, top + .55, .0), .05, "creamwood", 5, .7, 2); flag = lambda d: two_way(surf(lambda u, v: np.stack([.04 + u * .62, top + .50 - .10 * u - v * .20 * (1 - u * .9), .05 * np.sin(u * 7) * u], 1), HI(d, 40, 4), HI(d, 12, 1))); first = count(st); st.hi(flag(True), "redtin"); st.lo(flag(False), "redtin", cage=.05, dens=.9); aside(st, first)
    for x in (-1, 1):
        for z in (-1, 1): ropes(st, [(x * 1.02, eave - .20, z * 1.05), (x * (w / 2 + .17), FLOOR + (.5 if z > 0 else .02), .10 + z * (dep / 2 + .30))], .013, steps=1, n=3, dens=.5)
    house_door(st, at(0, .34, dep / 2 + .02), .48, .98, "coral"); first = count(st); porthole(st, .20); repeat(st, first, [T(0, (-.34, FLOOR + .80, dep / 2 + .03)), T(90, (w / 2 + .03, FLOOR + .78, .0), size=1.05), T(-90, (-w / 2 - .03, FLOOR + .78, -.05)), T(180, (.1, FLOOR + .80, -dep / 2 - .03))])
    # Fish that dry on a line, and a round trap.
    first = count(st); st.both(lambda d: dried(d), "driedfish", cage=.02, dens=1.0); repeat(st, first, [T(100, (w / 2 + .22, FLOOR + 1.10, z), roll=0, size=k) for z, k in ((-.42, 1.0), (-.20, .85), (.40, .95))]); ropes(st, slack((w / 2 + .22, FLOOR + 1.17, -.72), (w / 2 + .22, FLOOR + 1.17, .72), .05), .011, steps=2, n=3); lamp_at(st, (-.02, FLOOR + 1.20, dep / 2 + .26), .8, (-.02, FLOOR + 1.28, dep / 2 + .02)); barrel(st, lambda g: g.move(-.86, FLOOR, 1.0), .46)
def dried(d): o = spline([(0, 0, 0), (.055, -.05, 0), (.03, -.10, 0), (.075, -.20, 0), (.03, -.34, 0), (0, -.38, 0), (-.03, -.34, 0), (-.075, -.20, 0), (-.03, -.10, 0), (-.055, -.05, 0), (0, 0, 0)], 50)[:-1][:, :2]; return prism(o if d else o[::9], .03)


CASK = (1.02, 1.72)                    # radius at the ends, length
def stilt2(st):
    """A cask as large as a room, with hoops, a round front and a ship's ventilator on its back."""
    w, h, dep = 1.9, 1.1, 1.5; platform(st, w, dep, .10, 41); cy = FLOOR + .98; R, L = CASK
    bulge = lambda z: R * (.86 + .14 * (1 - (z / (L / 2)) ** 2)); lie = lambda g: g.rot("x", 90).move(0, cy, -.02)
    def staves(d):
        y = np.linspace(-L / 2, L / 2, HI(d, 60, 4) + 1); g = lathe(np.stack([bulge(y), y], 1), HI(d, 380, 16), 180)
        if d: a = (np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU * 26) % 1; g = push(g, -.030 * np.exp(-(np.minimum(a, 1 - a) / .055) ** 2) + .010 * np.sin(np.floor(np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU * 26) * 5.1) + fbm(g.v, 2, 3, 5) * .012)
        return lie(g)
    st.both(staves, "stavepaint", cage=.09, dens=.85, smooth=True)
    hoop = lambda z, d: lie(lathe([(bulge(z - .05) + .0, z - .06), (bulge(z) + .035, z - .05), (bulge(z) + .035, z + .05), (bulge(z + .05) + .0, z + .06)] if d else [(bulge(z) - .02, z - .065), (bulge(z) + .042, z), (bulge(z) - .02, z + .065)], HI(d, 160, 13), 180)); [st.both(lambda d: hoop(z, d), "hoops", cage=.03, dens=.6) for z in (-.66, .0, .66)]
    # The round front and back, set in a little.
    n = 7; r0 = bulge(L / 2) - .02
    for s, seed in ((1, 3), (-1, 4)):
        q = np.random.RandomState(seed); z = s * (L / 2 - .09) - .02; out = []
        for i in range(n):
            x0, x1 = -r0 + 2 * r0 * i / n, -r0 + 2 * r0 * (i + 1) / n; f = lambda x: math.sqrt(max(0, r0 * r0 - x * x)); xs = np.linspace(x0 + .006, x1 - .006, 8); out.append(bevel(prism([(x, -f(x)) for x in xs] + [(x, f(x)) for x in xs[::-1]], .05), .010, 2, 40).move(0, cy, z + q.uniform(-.010, .010)))
        st.hi(join(*out), "wallcream"); o = [(math.cos(a) * r0, math.sin(a) * r0) for a in np.arange(18) / 18 * TAU]; g = _flat(o, .025); st.lo((g if s > 0 else g.rot("y", 180)).move(0, cy, z), "wallcream", cage=.06, dens=.85)
    zf = L / 2 - .09; house_door(st, lambda g: g.move(-.30, FLOOR + .12, zf + .0), .50, .94, "teal"); st.both(lambda d: (soft_box(.7, .10, .34, .02, True, 3, .06, .008, 3) if d else no_under(box(.7, .10, .34))).move(-.30, FLOOR + .06, zf + .14), "driftwood", cage=.03, dens=.7)
    first = count(st); porthole(st, .21); repeat(st, first, [T(0, (.42, cy + .10, zf + .01)), T(180, (0, cy + .15, -zf - .05), size=1.25)] + [after(T(0, (0, cy, -.02)), after(T(0, roll=-s * 72), T(0, (0, bulge(.33) + .01, .33), tip=-90))) for s in (1, -1)])
    # The ventilator: a horn of tin that looks for the wind.
    p = fillet([(.34, cy + R - .10, -.30), (.34, cy + R + .42, -.30), (.34, cy + R + .62, -.02)], .20, 8); vent = lambda d: sweep(p if d else p[[0, 1, 4, 8, 9]], np.interp(np.arange(len(p) if d else 5), [0, (len(p) if d else 5) - 2, (len(p) if d else 5) - 1], [.13, .16, .27]), HI(d, 40, 9), caps=False); first = count(st); st.both(vent, "redtin", cage=.09, dens=.8); aside(st, first); first = count(st); st.both(lambda d: lathe([(.262, .0), (0, -.05)], HI(d, 40, 9)).rot("x", 75).move(.34, cy + R + .62, -.045), "darkwood", cage=.08, dens=.5); aside(st, first)
    lamp_at(st, (.02, FLOOR + 1.52, zf + .36), .8, (.02, FLOOR + 1.62, zf + .02)); coil(st, (.98, FLOOR, .85), .15)


def jagged(st, w, dep, h, seed, z0=0.0, y0=None):
    """Black stumps of the walls."""
    y0 = FLOOR if y0 is None else y0; o = np.array([(-w / 2, -dep / 2), (w / 2, -dep / 2), (w / 2, dep / 2), (-w / 2, dep / 2)]); q = np.random.RandomState(seed); per = 5; pts = np.concatenate([np.linspace(o[i], o[(i + 1) % 4], per, endpoint=False) for i in range(4)]); up = q.uniform(.08, 1.0, len(pts)) ** 1.5 * h; up[::2] *= .4
    def f(d):
        m = HI(d, 14, 1); n = len(pts) * m; t = np.arange(n) / m; i = np.floor(t).astype(int); k = (t - i)[:, None]; p = pts[i % len(pts)] * (1 - k) + pts[(i + 1) % len(pts)] * k; tooth = up[i % len(up)] * (1 - k[:, 0]) + up[(i + 1) % len(up)] * k[:, 0]; tooth = tooth + (.05 * noise(np.stack([t, 0 * t, 0 * t], 1), 3, seed) if d else 0)
        c = p / np.maximum(np.abs(p) / np.array([w / 2, dep / 2]), .001).max(1, keepdims=True) * (1 - .06); v = np.concatenate([np.stack([p[:, 0], np.full(n, y0), p[:, 1]], 1), np.stack([p[:, 0], y0 + tooth, p[:, 1]], 1), np.stack([p[:, 0] * .93, y0 + tooth, p[:, 1] * .93], 1), np.stack([p[:, 0] * .93, np.full(n, y0), p[:, 1] * .93], 1)]); g = Geo(v, grid(n, 3, True), [(0, 1)]); g = facing(g, n // 8, (0, 0, -1)); return Geo(g.v + [0, 0, z0], g.f, g.seams)
    st.both(f, "char", cage=.05, dens=.6)
def charred(st, a, r, steps=4, n=3): st.hi(sweep(a, r, 14), "char"); st.lo(sweep(resample(np.asarray(a, float), steps + 1), r, n, caps=False), "char", cage=.03, dens=.5)
def burned(st, name):
    """What the fire leaves on the platform: stumps of planks, and the bones of the roof."""
    if name == "stilt0":
        jagged(st, 1.7, 1.4, .95, 3); B = Boat(1.52, 1.02, .80, .46, .10, 2.2); over = lambda g: g.scale(1, -1, 1).rot("y", -90).rot("z", -9).rot("x", 2).move(0, FLOOR + 1.15 + .60, 0)
        for u, t0 in ((-.75, 1), (-.30, 1), (.15, .4), (.60, 1)): t = np.linspace(-1, t0, 24); charred(st, over(Geo(B.at(np.full(24, u), t), [])).v, .040, 5)
        charred(st, over(Geo(np.stack([np.zeros(20), B.keel(np.linspace(-1, .8, 20)), 1.52 * np.linspace(-1, .8, 20)], 1), [])).v, .05, 4)
        for x, z in ((-.8, -.6), (.8, .62), (-.8, .62)): charred(st, [(x, FLOOR, z), (x * .99, FLOOR + 1.35, z)], .05, 1)
    elif name == "stilt1":
        jagged(st, 1.5, 1.4, 1.25, 7); charred(st, [(0, FLOOR, 0), (.05, FLOOR + 1.6, .02), (.16, FLOOR + 2.5, .05)], .055, 2, 4)
        for x, z in ((-.7, -.65), (.7, .65)): charred(st, [(x, FLOOR, z), (x * .4, FLOOR + 1.5, z * .4), (.06, FLOOR + 2.0, .02)], .035, 2)
        rag = lambda d: two_way(surf(lambda u, v: np.stack([.10 + u * .75, FLOOR + 2.15 - .9 * u ** .8 - v * (.55 - .25 * np.sin(u * 9)), .08 + .35 * u + .06 * np.sin(v * 5 + u * 6)], 1), HI(d, 40, 4), HI(d, 30, 2))); st.hi(rag(True), "char"); st.lo(rag(False), "char", cage=.02, dens=.5)
    else:
        jagged(st, 1.62, 1.5, .85, 11, -.02); R, L = CASK; cy = FLOOR + .98
        for z, k, a1 in ((-.66, .95, 360), (.0, 1.03, 250), (.66, .95, 300)): a = np.radians(np.linspace(-60, a1 - 60, 40)); charred(st, np.stack([np.cos(a) * R * k + .04 * z, cy + np.sin(a) * R * k * (.96 if z else .9), np.full(40, z - .02 + .05 * np.sin(1))], 1), .035, 9)
        for a in (50, 95, 140): charred(st, [(math.cos(math.radians(a)) * R * .97, cy + math.sin(math.radians(a)) * R * .95, z) for z in (-.70, .0, .64)], .045, 1)
SHARED = ("driftwood", "pile", "rope", "iron")


def quad(w, h): return Geo([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0)], [(0, 1, 2, 3)], [(0, 1)])
def far(st, name):
    """Seen from more than 25 m: about 110 triangles, painted from the detailed forms of the same model."""
    lo = lambda g, m, cage=.12, dens=.4: st.lo(g, m, cage=cage, dens=dens)
    if name.startswith("stilt"):
        k = int(name[-1]); w, h, dep = ((1.7, 1.15, 1.4), (1.5, 1.45, 1.4), (1.62, .9, 1.5))[k]; W, D = (1.7, 1.5, 1.9)[k] + .7, (1.4, 1.4, 1.5)[k] + .8; lo(box(W, .08, D + .05).move(0, FLOOR - .035, .12), "driftwood", .06)
        for x in (-1, 1):
            for z in (-1, 1): lo(sweep([(x * (W / 2 - .13), -1.0, .10 + z * (D / 2 - .15)), (x * (W / 2 - .17), FLOOR, .10 + z * (D / 2 - .12))], .085, 3, caps=False), "pile", .05)
        if k < 2: lo(Geo(box(w, h + .1, dep).v, [q for q in box(w, h + .1, dep).f if abs(normals_of_face(box(w, h + .1, dep), q)[1]) < .5], []).move(0, FLOOR + h / 2 + .05, 0), ("wallcream", "wallrose")[k], .10)
        if k == 0: B = Boat(1.52, 1.02, .80, .46, .10, 2.2); over = lambda g: g.scale(1, -1, 1).rot("y", -90).rot("z", -5).rot("x", 2).move(0, FLOOR + h + .76, 0); us = (-1, -.4, .3, .8, 1); g = surf(lambda u, t: B.at(u, t, .02), 0, 0, us=us, vs=(-1, -.55, 0, .55, 1)); first = count(st); lo(over(facing(g, 12, (0, -1, 0))), "tar", .16, .5); e = B.at(np.full(5, -1.0), np.array((-1, -.55, 0, .55, 1.))); lo(over(facing(Geo(e, [(0, 1, 2, 3, 4)], [(0, 1)]), 0, (0, 0, -1))), "tar", .16)
        if k == 1: g = [(0, FLOOR + h + 1.35, 0)] + [(x * 1.0, FLOOR + h - .16, z * 1.03) for x, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))] + [(x * .42, FLOOR + h + .36, z * .42) for x, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))]; f = [(0, 5 + (i + 1) % 4, 5 + i) for i in range(4)] + [(5 + i, 5 + (i + 1) % 4, 1 + (i + 1) % 4, 1 + i) for i in range(4)]; lo(Geo(g, [q if np.cross(np.array(g[q[1]]) - g[q[0]], np.array(g[q[2]]) - g[q[0]])[1] > 0 else q[::-1] for q in f], []), "sailroof", .40, .5)
        if k == 2: R, L = CASK; cy = FLOOR + .98; lo(lathe([(0, -L / 2 + .05), (R * .87, -L / 2), (R * 1.0, 0), (R * .87, L / 2), (0, L / 2 - .05)], 9, 180).rot("x", 90).move(0, cy, -.02), "stavepaint", .14, .5)
        zf = {0: .75, 1: .75, 2: .82}[k]; lo(quad(.44, .44).move({0: .38, 1: -.34, 2: .42}[k], FLOOR + {0: .40, 1: .58, 2: .86}[k], zf + .03), "pane", .08, .8)
    elif name == "lighthouse":
        g = lathe([(reach(y), y) for y in (-.55, .5, 2.7, 5.2, 6.4)], 9).warp(lean); lo(g, "towerpaint", .14, .45); lo(lathe([(.72, 6.30), (1.20, 6.46), (1.16, 6.60), (.0, 6.62)], 9), "trimstone", .08); lo(lathe([(.62, 6.6), (.62, 7.80)], 8), "lampglass", .02, .3); lo(lathe([(.62, 7.80), (.90, 7.80), (.46, 8.26), (0, 8.80)], 8), "redtin", .06)
        w = 1.55; lo(Geo([(x, y, z) for z in (-.62, .62) for x, y in ((-w / 2, -.35), (w / 2, -.35), (w / 2, 1.02), (-w / 2, 1.02))], [(4, 5, 6, 7), (1, 0, 3, 2), (5, 1, 2, 6)], []).rot("y", 6).move(1.78, 0, .25), "whitewash", .10); lo(Geo([(-w / 2 - .15, .95, .78), (w / 2 + .15, .95, .78), (w / 2 + .15, 1.70, 0), (-w / 2 - .15, 1.70, 0), (-w / 2 - .15, .95, -.78), (w / 2 + .15, .95, -.78)], [(0, 1, 2, 3), (3, 2, 5, 4)], []).rot("y", 6).move(1.78, 0, .25), "driftshingle", .12)
        for d_, y in ((24, 1.72), (-34, 3.02), (16, 4.28)): R_, p_ = on_tower(d_, y, .06); lo(moved(quad(.40, .60), (R_, p_)), "pane", .10, .8)
    elif name == "ferry":
        us = (-1, -.6, -.1, .4, .75, .94, 1)
        for s in (-1, 1): lo(facing(surf(lambda u, t: H.at(u, H.level(u, t), s), 0, 0, us=us, vs=(.30, .60, 1)), 9, (s, 0, 0)), "hull", .16, .5)
        crown = lambda u, x: H.rail(u) - .08 + .36 * (1 - x ** 2) * np.clip(1 - np.abs(u) ** 3, 0, 1) ** .5; lo(facing(surf(lambda u, x: np.stack([x * H.side(u, H.rail(u)), crown(u, x), Z0 + HALF * u], 1), 0, 0, us=us, vs=(-1, 0, 1)), 9, (0, 1, 0)), "deckwood", .10, .5)
        for w, h, l, y, z, m in ((1.34, 1.05, 2.0, 2.10, -.02, "cabinpaint"), (1.0, .72, .92, 3.02, .50, "cabinpaint")): b = box(w, h, l); lo(Geo(b.v, [q for q in b.f if abs(normals_of_face(b, q)[1]) < .5], []).move(0, y, z), m, .08); 
        lo(box(1.62, .16, 2.30).move(0, 2.65, -.02), "redtin", .06); lo(box(1.26, .15, 1.24).move(0, 3.41, .50), "tealtin", .06); lo(lathe([(.44, 1.6), (.38, 2.6), (.38, 3.55), (.45, 3.75), (.0, 3.72)], 7).move(0, 0, -.68), "funnel", .10, .5); lo(sweep([(0, 1.7, 2.12), (0, 4.4, 2.02)], .06, 3, caps=False), "creamwood", .04); lo(ball(.20, 5, 3).move(0, 4.58, 2.02), "lampglass", .05)
        for s in (-1, 1): lo(quad(1.2, .34).rot("y", 90 * s).move(s * .70, 2.05, .32), "pane", .05, .8); [lo(moved(quad(.26, .26), frame(H.at(np.array(u), np.array(.74), s, .04), H.out(np.array(u), np.array(.86), s))), "pane", .06, .8) for u in (-.62, -.42, -.22, -.02)]
    else:
        boat = Boat(1.42, .62, .50, .52, .42) if name == "boat0" else Boat(1.42, .62, .55, .50, .36); m = ("tar", "inwood") if name == "boat0" else ("bluepaint", "inwood"); us, ts = (-1, -.2, .6, 1), (-1, -.55, 0, .55, 1); lo(facing(surf(lambda u, t: boat.at(u, t, .01), 0, 0, us=us, vs=ts), 9, (0, -1, 0)).move(0, .02, 0), m[0], .12, .5); lo(facing(Geo(boat.at(np.full(5, -1.0), np.array(ts, float)), [(0, 1, 2, 3, 4)], [(0, 1)]), 0, (0, 0, -1)).move(0, .02, 0), m[0], .12, .5); lo(facing(surf(lambda u, t: boat.at(u, t, -.03), 0, 0, us=us, vs=(-1, -.55, .55, 1)), 5, (0, 1, 0)).move(0, .02, 0), m[1], .12, .4); lo(sweep([(0, .1, .58 if name == "boat0" else .75), (.05, 1.75, .5 if name == "boat0" else .75)], .045, 3, caps=False), "creamwood", .03)
        if name == "boat0": lo(sweep([(.02, 1.52, .44), (.04, 1.42, -.2), (.02, 1.30, -.80)], [.04, .10, .04], 4), "sail", .05)
        else: b = box(.66, .74, .66); lo(Geo(b.v, [q for q in b.f if normals_of_face(b, q)[1] > -.5], []).move(0, .82, -.25), "creampaint", .08)
        lo(ball(.14, 5, 3).move(0, .92 if name == "boat0" else 1.72, -1.56 if name == "boat0" else .75), "lampglass", .05)


# ------------------------------------------------------------------ on the water

def pier(st):
    q = np.random.RandomState(4); out = []
    for i in range(13): g = _fine(bevel(box(1.0 + q.uniform(-.10, .12), .06, .27), .014, 2), .08); out.append(push(g, fbm(g.v, 3, 2, i) * .012).rot("y", q.uniform(-3, 3)).rot("z", q.uniform(-1.5, 1.5)).move(q.uniform(-.04, .04), .38 - .03 + q.uniform(-.012, .012), i * .31))
    st.hi(join(*out), "driftpier"); n = 5; e = lambda z: .50 + .03 * math.sin(z * 5); v = [(s * e(z), y, z) for z in np.linspace(-.13, 3.85, n) for s, y in ((-1, .30), (-1, .385), (1, .385), (1, .30))]; f = [(k * 4 + i, k * 4 + i + 1, k * 4 + 5 + i, k * 4 + 4 + i) for k in range(n - 1) for i in range(3)] + [(0, 3, 2, 1), (16, 17, 18, 19)]; g = Geo(v, f, []); g = Geo(g.v, [t if (np.array([0, .34, 1.86]) - g.v[list(t)].mean(0)) @ normals_of_face(g, t) < 0 else t[::-1] for t in f], []); st.lo(g, "driftpier", cage=.06, dens=.8)
    for i, (s, z) in enumerate(((-1, .3), (1, .3), (-1, 1.9), (1, 1.9), (-1, 3.5), (1, 3.5))): post(st, (s * .52, -1.0, z), (s * .50, .52 + .14 * (i % 2) + (.0 if i < 4 else .08), z), .075, "pile", 5, .55, 60 + i)
    for z in (.3, 1.9, 3.5): st.hi(join(*[rope([(s * .5 + math.cos(a) * .085, .22 + .03 * a / TAU, z + math.sin(a) * .085) for a in np.linspace(0, TAU * 2, 40)], .015, True) for s in (-1, 1)]), "rope")
    post(st, (.5, .1, 3.75), (.47, 1.95, 3.78), .05, "driftpier", 5, .6, 71); st.both(lambda d: sweep([(.47, 1.90, 3.78), (.50, 1.94, 3.98), (.50, 1.90, 4.02)], .018, HI(d, 10, 3), caps=False), "iron", cage=.02, dens=.6); lamp_at(st, (.50, 1.90, 4.02), .85); coil(st, (-.26, .385, 3.35), .15)
def boat1(st):
    B = Boat(1.42, .62, .55, .50, .36); low = lambda g: g.move(0, .02, 0); boat_body(st, B, (-1, -.6, -.1, .4, .75, .93, 1), "bluepaint", "creampaint", "creamwood", "inwood", low, ts=(-1, -.66, -.33, 0, .33, .66, 1)); b = lambda d: (lambda g: push(g, -.008 * np.exp(-((np.abs((g.v[:, 0] + g.v[:, 2]) / .11 % 1 - .5) - .5) / .08) ** 2) * (np.abs(normals(g)[:, 1]) < .5)))(_fine(bevel(box(.62, .72, .62), .03, 3), .025)) if d else (lambda g: Geo(g.v, [q for q in g.f if abs(normals_of_face(g, q)[1]) < .5], []))(box(.62, .72, .62))
    st.both(lambda d: b(d).move(0, .82, -.25), "creampaint", cage=.04, dens=.9); st.both(lambda d: (soft_box(.80, .09, .82, .025, True, 3, .05, .01, 3) if d else box(.80, .09, .82)).rot("x", -3).move(0, 1.22, -.24), "redtin", cage=.04, dens=.8); first = count(st); ship_window(st, .30, .30); repeat(st, first, [T(0, (0, .90, .065)), T(90, (.315, .90, -.25)), T(-90, (-.315, .90, -.25))])
    st.both(lambda d: sweep(fillet([(.20, 1.24, -.42), (.20, 1.46, -.42), (.20, 1.54, -.52)], .05, HI(d, 6, 0)), .045, HI(d, 16, 5)), "rust", cage=.02, dens=.7); post(st, (0, .1, .75), (0, 1.62, .75), .032, "creamwood", 4, .6, 9, .01); lamp_at(st, (0, 1.76, .75), .75); ropes(st, slack((0, 1.60, .75), (0, .78, 1.44), .03), .010, steps=2, n=3); heap = blob([ball(.20).scale(1.3, .55, 1).move(0, .34, -1.02), ball(.14).scale(1, .7, 1).move(.14, .42, -.92), ball(.12).scale(1, .7, 1).move(-.16, .38, -1.14)], .02, 44); g = heap(True); st.hi(push(g, np.abs(noise(g.v, 14, 3)) * .035 - .01), "netting"); st.lo(heap(False), "netting", cage=.05, dens=.8, like=g)
    first = count(st); st.both(lambda d: (lambda g: push(g, .008 * np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 3 + g.v[:, 1] * 50)) if d else g)(lathe([(0, -.13), (.05, -.11), (.062, 0), (.05, .11), (0, .13)] if d else [(0, -.13), (.062, -.09), (.062, .09), (0, .13)], HI(d, 30, 5))), "rope", cage=.02, dens=.8); repeat(st, first, [T(0, (s * .66, .34, z)) for s in (-1, 1) for z in (.35, -.55)])
def barge(st):
    """A wide barge with nets and crates. Its cargo burns, so the middle of the deck is black."""
    B = Boat(2.6, 1.25, .62, .62, .22, 2.6); boat_body(st, B, (-1, -.7, -.3, .2, .6, .85, .96, 1), "tar", "tealpaint", "creamwood", "inwood", planks=7, dens=.7, open_=False)
    def deck(d): u = np.linspace(-.985, .985, 80) if d else np.array([-.985, -.6, 0, .5, .8, .95]); return facing(surf(lambda u, x: np.stack([x * B.wide(u) * .95, np.full(len(u), .52) + .10 * np.maximum(u, 0) ** 3, 2.6 * u], 1), 0, 0, us=u, vs=np.linspace(-1, 1, HI(d, 90, 2) + 1)), HI(d, 80 * 45 + 40, 8), (0, 1, 0))
    st.both(deck, "bargedeck", cage=.06, dens=.7); us = (-.985, -.6, 0, .5, .8, .95, .985)
    for s in (-1, 1): st.both(lambda d: facing(surf(lambda u, t: B.at(u, s * t, -.045), 0, 0, us=np.linspace(-.985, .985, 80) if d else us, vs=(.70, 1)), 40 if d else 3, (-s, 0, 0)), "inwood", cage=.05, dens=.6)
    e = lambda d: facing(Geo(B.at(np.full(HI(d, 21, 5), -.985), np.linspace(-1, 1, HI(d, 21, 5))), [tuple(range(HI(d, 21, 5)))], [(0, 1)]), 0, (0, 0, 1)); st.both(e, "inwood", cage=.05, dens=.5)
    for (x, y, z), s, t in (((.42, .80, -1.45), .54, 17), ((-.38, .73, -1.50), .40, -12), ((.40, 1.22, -1.42), .32, 40)): put = lambda g: g.rot("y", t).move(x, y, z); st.hi(put(join(soft_box(s * .94, s * .94, s * .94, .012, True, 2, .06, .006, 2), *[bevel(box(*(s * 1.02 if k != a else s * .14 for k in range(3))), .008, 2).move(*(c * s * .44 if k == a else 0 for k in range(3))) for a in (1,) for c in (-1, 1)])), "inwood"); st.lo(put(no_under(box(s, s, s))), "inwood", cage=.04, dens=.8)
    barrel(st, lambda g: g.move(-.80, .52, .95), .55); post(st, (0, .5, 1.75), (.04, 2.42, 1.72), .055, "creamwood", 5, .7, 5); st.both(lambda d: sweep([(.03, 2.36, 1.72), (.02, 2.40, 1.96), (.02, 2.34, 2.0)], .018, HI(d, 10, 3), caps=False), "iron", cage=.02, dens=.5); lamp_at(st, (.02, 2.34, 2.0), .9); ropes(st, slack((.03, 2.34, 1.72), (0, .95, 2.68), .04), .013, steps=2, n=3)
    heap = blob([ball(.34).scale(1.3, .5, 1).move(.60, .60, .55), ball(.22).scale(1, .7, 1).move(.80, .72, .30), ball(.2).scale(1, .7, 1).move(.42, .68, .80)], .03, 60); g = heap(True); st.hi(push(g, np.abs(noise(g.v, 9, 3)) * .05 - .015), "netting"); st.lo(heap(False), "netting", cage=.07, dens=.8, like=g)
    for s in (-1, 1): life_ring(st, lambda g: g.rot("y", 90 * s).move(s * 1.21, .38, .6), .18)


def buoy(st, lit=False):
    """1 is about its radius. The lamp sits at 1.05 in a cage under a small roof."""
    bell = [(.0, -.62), (.42, -.58), (.72, -.36), (.80, -.10), (.78, .10), (.66, .24), (.40, .36), (.28, .60), (.25, .70), (.36, .72), (.36, .79), (0, .80)]
    if not lit:
        f = lambda d: lathe(fillet(bell, .04, 4) if d else [bell[i] for i in (0, 1, 2, 3, 5, 6, 8, 9, 10, 11)], HI(d, 200, 12)); st.both(lambda d: (lambda g: push(g, fbm(g.v, 3, 3, 3) * .025) if d else g)(f(d)), "buoypaint", cage=.12, dens=1.2, smooth=True)
        first = count(st); ring = lambda n: [(math.cos(a) * .84, -.10 + .03 * math.sin(a * 6), math.sin(a) * .84) for a in np.arange(n) / n * TAU]; st.hi(rope(ring(160) + ring(160)[:1], .062, True, per=50), "ropethick"); st.lo(loop(ring(10), .068, 3), "ropethick", cage=.07, dens=.9); aside(st, first)
        first = count(st); st.both(lambda d: sweep(spline([(.33, .76, 0), (.40, 1.05, 0), (.36, 1.40, 0)], HI(d, 24, 3)), .030, HI(d, 14, 3), caps=False), "brass", cage=.02, dens=.9); repeat(st, first, [T(a) for a in (20, 110, 200, 290)])
        st.both(lambda d: lathe([(.40, 1.36), (.46, 1.38), (.30, 1.52), (.08, 1.62), (.05, 1.70), (0, 1.71)], HI(d, 60, 10)), "tealtin", cage=.03, dens=1.0, smooth=True)
    first = count(st); st.both(lambda d: lathe([(0, .80), (.17, .86), (.24, 1.05), (.17, 1.25), (0, 1.32)], HI(d, 60, 9)), "lampglass" if lit else "lampdark", cage=.03, dens=1.0); alone(st, (0, 9, 0), *first)
def paper_lamp(st, k):
    """Hangs under its origin. A ball, a long one and a flat one, with ribs of wire and a wooden cap at both ends."""
    prof = ([(.060, -.045), (.135, -.10), (.160, -.20), (.135, -.30), (.060, -.355)], [(.055, -.045), (.100, -.08), (.120, -.21), (.100, -.34), (.055, -.375)], [(.060, -.075), (.160, -.13), (.190, -.20), (.160, -.27), (.060, -.325)])[k]; y0, y1 = prof[0][1], prof[-1][1]
    def f(d): p = spline([(a, b, 0) for a, b in prof], HI(d, 160, 5))[:, :2] if d else np.array(prof); g = lathe(p.tolist(), HI(d, 60, 9)); return push(g, -.008 * (1 - np.abs(np.sin((g.v[:, 1] - y0) / .042 * math.pi))) ** 2.2 + .002) if d else g
    st.both(f, f"paper{k}", cage=.03, dens=1.8, smooth=True); cap = lambda y, s: (lambda d: lathe([(0, y - .012 * s), (.070, y - .012 * s), (.074, y + .012 * s), (.050, y + .030 * s), (0, y + .034 * s)][::s] if d else [(.074, y - .014 * s), (.066, y + .026 * s), (0, y + .034 * s)][::s], HI(d, 40, 7)))
    for y, s in ((y0, 1), (y1, -1)): st.both(cap(y, s), "darkwood", cage=.02, dens=.8)
    st.both(lambda d: sweep([(0, .01, 0), (0, y0 + .03, 0)], .010, HI(d, 8, 3), caps=False), "iron", cage=.01, dens=.5); st.hi(join(sweep([(0, y1 - .03, 0), (0, y1 - .07, 0)], .008, 8)), "rope")
def cord(st): st.hi(rope([(0, 0, z) for z in np.linspace(-.02, 1.02, 20)], .015, True), "ropedark"); st.lo(sweep([(0, 0, 0), (0, 0, 1)], .016, 3, caps=False), "ropedark", cage=.01, dens=.8)
def pole(st): post(st, (0, -.1, 0), (.03, 1.86, .01), .062, "pile2", 5, .9, 81, .03); st.hi(join(*[rope([(math.cos(a) * .070 + .02, y + .03 * a / TAU, math.sin(a) * .070) for a in np.linspace(0, TAU * 3, 60)], .014, True) for y in (1.62,)]), "rope"); st.both(lambda d: lathe([(.055, 1.83), (.075, 1.86), (.05, 1.92), (0, 1.93)], HI(d, 30, 5)).move(.03, 0, .01), "driftpier", cage=.02, dens=.8)
def net(st):
    """A net hung up to dry between two posts, with floats of cork."""
    for i, x in enumerate((-.75, .75)): post(st, (x, -.12, 0), (x * 1.02, 1.36, 0), .05, "pile2", 5, .7, 91 + i)
    P = lambda x, y: (x, .20 + y * 1.0 - (.16 - .10 * y) * (1 - (x / .75) ** 2), .07 * math.sin(x * 4 + y * 2) * (1 - (x / .75) ** 2)); n, m = 8, 6
    for i in range(1, n): x = -.75 + 1.5 * i / n; ropes(st, [P(x, y) for y in np.linspace(0, 1, 9)], .0085, "netrope", steps=2, n=3, dens=.6)
    for j in range(m + 1): ropes(st, [P(x, j / m) for x in np.linspace(-.75, .75, 21)], .0085 if 0 < j < m else .016, "netrope", steps=4, n=3, dens=.6)
    first = count(st); st.both(lambda d: ball(.062, HI(d, 24, 5), HI(d, 14, 3), .8), "coral", cage=.025, dens=.8); repeat(st, first, [T(0, P(x, 1)) for x in (-.5, -.18, .16, .5)])
def loose_rock(st, k): g = lambda d: rock_form(d, .96, 501 + 7 * k, (.72, .92)[k], 84); a = g(True); st.hi(a, "stackrock", 50); st.lo(g(False), "stackrock", cage=.12, dens=.55, like=a)


# ------------------------------------------------------------------ small life

def gull(st, fly=False):
    """White and round, with a look as if it had just stolen something."""
    if not fly:
        body = blob([ball(.12).scale(1, .95, 1.35).move(0, .20, -.02), ball(.09).move(0, .24, .10), ball(.085).move(0, .36, .14), ball(.06).scale(.8, .5, 1.6).move(0, .20, -.20)], .012, 74); g = body(True); st.hi(push(g, fbm(g.v, 14, 2, 3) * .005), "feather"); st.lo(body(False), "feather", cage=.03, dens=1.2, like=g)
        for s in (-1, 1): w = lambda d: (ball(.10, 24, 12) if d else ball(.10, 6, 4)).scale(.35, .75, 1.75).rot("x", 14).move(s * .105, .215, -.07); st.both(w, "wing", cage=.02, dens=1.1); st.both(lambda d: sweep([(s * .045, .10, .0), (s * .045, .0, .02), (s * .05, .0, .08)], .010, HI(d, 8, 3)), "beak", cage=.01, dens=.8); st.hi(ball(.016, 12, 8).move(s * .062, .385, .195), "lash")
        st.both(lambda d: lathe([(.030, 0), (.026, .06), (0, .115)], HI(d, 16, 5)).rot("x", 98).move(0, .355, .205), "beak", cage=.015, dens=1.0); return
    body = blob([ball(.12).scale(1, .9, 1.7), ball(.09).move(0, .04, .22), ball(.06).scale(1.1, .4, 1.8).move(0, .0, -.24)], .014, 56); g = body(True); st.hi(g, "feather"); st.lo(body(False), "feather", cage=.03, dens=1.0, like=g); st.both(lambda d: lathe([(.034, 0), (.028, .07), (0, .14)], HI(d, 16, 5)).rot("x", 92).move(0, .035, .29), "beak", cage=.015, dens=1.0)
    for s in (-1, 1):
        st.hi(ball(.018, 12, 8).move(s * .065, .065, .275), "lash"); f = lambda u, v: np.stack([s * (.06 + u * .92), .05 + .17 * np.sin(u * 2.3) - .02 * u, .13 - .06 * u - v * (.26 - .10 * u) - .16 * np.maximum(0, u - .55)], 1); w = lambda d: (lambda g: join(facing(g, len(g.v) // 2, (0, 1, 0)).move(0, .012, 0), facing(g, len(g.v) // 2, (0, -1, 0)).move(0, -.012, 0)))(surf(f, HI(d, 50, 4), HI(d, 20, 1))); st.hi(w(True), "wing"); st.lo(w(False), "wing", cage=.02, dens=1.0)
def fish(st):
    """Round, orange, very surprised. It looks to +z."""
    prof = [(0, -.42), (.045, -.40), (.10, -.22), (.17, .02), (.165, .20), (.10, .34), (.05, .40), (0, .41)]; f = lambda d: (lambda g: push(g, .006 * np.sin(g.v[:, 2] * 70) * np.sin(np.arctan2(g.v[:, 0], g.v[:, 1]) * 9)) if d else g)(lathe(spline([(a, b, 0) for a, b in prof], 60)[1:-1, :2].tolist() if d else prof[1:-1], HI(d, 60, 8)).rot("x", 90).scale(.82, 1.08, 1)); st.both(f, "fishskin", cage=.03, dens=1.4)
    fin = lambda o, put: (st.hi(put(bevel(prism(spline([(*p, 0) for p in o + o[:1]], 40)[:-1, :2], .03), .008, 2, 50)), "fishfin"), st.lo(put(two_way(_flat(o, 0))), "fishfin", cage=.03, dens=1.0)); fin([(0, 0), (.20, .20), (.15, .02), (.20, -.20)][::-1], lambda g: g.rot("y", 90).move(0, 0, -.36)); fin([(.16, .0), (-.02, .16), (-.16, .13), (-.14, .0)], lambda g: g.rot("y", 90).move(0, .16, 0))
    for s in (-1, 1): fin([(0, .03), (.15, -.03), (.13, -.11), (0, -.04)], lambda g: (g if s > 0 else g.rot("y", 180)).rot("y", s * 30).move(s * .12, -.04, .10)); st.both(lambda d: ball(.055, HI(d, 24, 6), HI(d, 14, 4)).scale(.7, 1, 1).move(s * .122, .06, .24), "fisheye", cage=.015, dens=1.4); st.hi(ball(.030, 14, 8).scale(.6, 1, 1).move(s * .155, .062, .252), "lash")
    st.hi(loop([(math.cos(a) * .040, -.01 + math.sin(a) * .050, .39) for a in np.arange(24) / 24 * TAU], .016, 8), "fishfin")
def paperboat(st):
    """Folded from one sheet, with a candle in it."""
    a = [(0, .30, .46), (0, .30, -.46), (.20, .17, 0), (-.20, .17, 0), (.10, .0, .20), (.10, 0, -.20), (-.10, 0, .20), (-.10, 0, -.20), (0, .46, 0), (.06, .10, .16), (-.06, .10, .16), (.06, .10, -.16), (-.06, .10, -.16)]; f = [(0, 4, 2), (4, 5, 2), (5, 1, 2), (0, 3, 6), (6, 3, 7), (7, 3, 1), (0, 6, 4), (1, 5, 7), (9, 11, 8), (10, 8, 12), (9, 8, 10), (11, 12, 8), (0, 2, 9), (2, 1, 11), (2, 11, 9), (0, 10, 3), (3, 12, 1), (3, 10, 12), (0, 9, 10), (1, 12, 11)]
    g = Geo(a, f, []); st.hi(flat_sides(g).scale(1.0), "paper"); lo = flat_sides(g); st.lo(join(lo, Geo(lo.v, [q[::-1] for q in lo.f], [])), "paper", cage=.012, dens=1.0, hard=10); first = count(st); st.both(lambda d: lathe([(.040, 0), (.040, .10), (0, .11)], HI(d, 24, 5)).move(0, .16, .24), "feather", cage=.01, dens=1.0); st.both(lambda d: lathe([(0, 0), (.040, .035), (.022, .09), (0, .14)], HI(d, 24, 5)).move(0, .265, .24), "lampglass", cage=.01, dens=1.0); alone(st, (0, 6, 0), *first)
def parasol(st):
    """The stick of the small umbrella: a hook like a nose, a brass cap."""
    st.both(lambda d: sweep(fillet([(0, .72, 0), (0, -.88, 0), (.02, -1.06, 0), (.18, -1.12, 0), (.33, -1.04, 0), (.34, -.88, 0)], .08, HI(d, 6, 0)), .036, HI(d, 20, 5)), "varnish", cage=.02, dens=1.0); st.both(lambda d: lathe([(.05, .66), (.055, .74), (.025, .80), (.018, .92), (0, .93)], HI(d, 24, 6)), "brass", cage=.02, dens=1.0); st.both(lambda d: lathe([(.045, -.62), (.06, -.60), (.06, -.55), (.045, -.53)], HI(d, 24, 6)), "brass", cage=.02, dens=.8)
def parasol_hat(st, k):
    """Its cloth, open. Eight pieces and two shy eyes under the hem in front (-z). Scale x and z to close it."""
    def cloth(d, inside=False):
        n, m = HI(d, 256, 16), HI(d, 60, 2 if inside else 4); a = np.arange(n) / n * TAU; w = np.abs(np.cos(a * 4)); v = []
        for t in np.linspace(.0, 1, m + 1)[1:]: r = .97 * t * (1 - .075 * (1 - w ** .7) * t); y = .70 * (1 - t ** 2.1) + .02 - .045 * (1 - w) * t + (.010 * np.sin(a * 24) * t * t if d else 0); v.append(np.stack([np.sin(a) * r, y, np.cos(a) * r], 1))
        f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [tuple(1 + q for q in p) for p in grid(n, m - 1, True)]; g = Geo(np.concatenate([[(0, .72, 0)]] + v), f, [(0, 1)] + [(1 + j * n, 1 + (j + 1) * n) for j in range(m - 1)]); f = [q if np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]])[1] > 0 else q[::-1] for q in g.f]; g = Geo(g.v, f, g.seams); return g.flip().move(0, -.03, 0) if inside else g
    first = count(st); st.both(cloth, f"cloth{k}", cage=.05, dens=1.2, smooth=True); st.hi(join(*[sweep([(math.sin(a) * .97 * t, .70 * (1 - t ** 2.1) + .025, math.cos(a) * .97 * t) for t in np.linspace(.05, 1, 30)], .011, 8) for a in np.arange(8) * TAU / 8]), "hem"); alone(st, (0, 5, 0), *first)
    first = count(st); st.both(lambda d: cloth(d, True), "lining", cage=.05, dens=.7); st.hi(join(*[sweep([(math.sin(a) * .97 * t, .70 * (1 - t ** 2.1) - .03, math.cos(a) * .97 * t) for t in np.linspace(.05, 1, 30)], .013, 8) for a in np.arange(8) * TAU / 8]), "brass"); alone(st, (0, 9, 0), *first)
    first = count(st); st.both(lambda d: ball(.030, HI(d, 20, 4), HI(d, 12, 2)), "brass", cage=.02, dens=.7); repeat(st, first, [T(0, (math.sin(a) * .97, .02, math.cos(a) * .97)) for a in np.arange(8) * TAU / 8])
    for s in (-1, 1):
        n = unit([s * .20, .42, -.82]); R, p = frame((s * .19, .335, -.665), n); half = lambda g: Geo(g.v, [q for q in g.f if g.v[list(q), 2].mean() > -.012], []); e = lambda d: moved(half(ball(.105, HI(d, 40, 8), HI(d, 24, 5)).rot("x", 90)), (R, p)); st.both(e, "shyeye", cage=.02, dens=1.6); st.los[-1].stays = True; look = unit([s * .10 + .16, -.10, 1.0]); st.hi(moved(ball(.056, 24, 14).move(*(look * .062)), (R, p)), 'lash'); st.hi(moved(ball(.016, 12, 8).move(*(unit([s * .10 + .32, .14, 1.0]) * .106)), (R, p)), 'shyeye'); c = lambda d: moved(lathe([(.112 * math.sin(t), .112 * math.cos(t)) for t in np.linspace(math.radians(80), 0, HI(d, 24, 3))], HI(d, 40, 8)).rot("x", 2), (R, p + np.array([0, .006, 0]))); st.both(c, f"cloth{k}", cage=.02, dens=1.0)
        st.both(lambda d: moved(ball(.05, HI(d, 20, 6), HI(d, 12, 3)).scale(1.3, .8, .45), frame((s * .40, .225, -.735), [s * .45, .5, -.8])), "blush", cage=.02, dens=1.0)
SHY = {s: frame((s * .19, .36, -.70), unit([s * .20, .42, -.82])) for s in (-1, 1)}


# ------------------------------------------------------------------ surfaces

def height(s, fall=True):
    """Metres over the round water, for things that lie around an island."""
    y = s.axis(1); return s.add(y, s.mul(s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2))), 1 / (2 * WATER))) if fall else y
def weather(s, c, r, low, high, mould="#3f6a4c", wet="#1a2a30", y=None):
    """Algae and wetness from `low` up to `high`."""
    y = y or s.axis(1); n = s.noise(3.2, 4); a = s.ramp(s.add(y, s.mul(s.sub(n, .5), .45 * (high - low) + .1)), high, low); c = s.mix(s.mul(a, .72), c, s.mix(s.ramp(s.noise(9, 4), .35, .65), wet, mould)); return c, s.sub(r, s.mul(a, .42))
def painted(name, bands, stone="#8f8b88", wear=1.0, rough=.62, rust=(), algae=None, scale=1.0, relief=.35, axis=1, grime="#4a3c38", glow=0.0):
    """Old paint in bands over something harder: chipped at the edges and where the wind comes from. bands: (height, color) from the foot up; rust: heights where rust starts to run down."""
    s = mats.Surface(name, glow=glow); y = s.add(s.axis(axis), s.mul(s.sub(s.noise(5, 3), .5), .05)); c = bands[0][1]
    for h, col in bands[1:]: c = s.mix(s.ramp(y, h - .012, h + .012), c, col)
    cloud = s.noise(1.3 / scale, 5, rough=.6); c = s.mix(s.mul(s.ramp(cloud, .45, .75), .16), c, "#ffe8c8"); c = s.mix(s.mul(s.ramp(cloud, .55, .28), .30), c, grime)
    e = s.edge(.03 * scale); n = s.noise(11 / scale, 7, rough=.68); big = s.ramp(s.noise(1.1 / scale, 3), .40, .62); k = s.add(s.mul(e, .42), s.add(s.sub(n, .5), s.mul(big, .11 * wear))); chip = s.ramp(k, .205, .22); prime = s.ramp(k, .165, .185)
    c = s.mix(s.mul(prime, .8), c, "#d8c8b0"); c = s.mix(chip, c, s.mix(s.noise(6, 4), stone, s.mix(.5, stone, "#ffffff")))
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.10 * scale)), .75), c, grime); r = s.add(rough, s.mul(chip, .2))
    for h, L in rust: run = s.mul(s.ramp(s.axis(axis), h - L, h), s.mul(s.ramp(s.axis(axis), h + .02, h - .01), s.ramp(s.noise(4.2, 5, s.round_y(4.0, .22, 1)), .50, .70))); c = s.mix(s.mul(run, .75), c, "#8a4a26")
    if algae: c, r = weather(s, c, r, *algae)
    return s.finish(c, r, s.sub(s.mul(s.noise(8, 5), .5), s.mul(chip, .7)), relief, .012)
def timber(name, pale, deep, along, rough=.8, wet=None, scale=1.0, curve=False):
    """Wood that lay in the sun and the salt: silver ridges, dark cracks along the grain."""
    s = mats.Surface(name); v = s.stretch(*along); g = s.noise(5 / scale, 7, v, rough=.66, warp=.3); f = s.noise(20 / scale, 4, v); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; e = s.edge(.02 * scale)
    c = s.mix(s.ramp(g, .30, .66), deep, pale); c = s.mix(s.mul(i, .38), c, s.mix(.5, deep, pale)); c = s.mix(s.mul(s.ramp(f, .56, .68), .55), c, deep); c = s.mix(s.mul(e, .55), c, s.mix(.5, pale, "#ffffff")); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07 * scale)), .8), c, s.mix(.7, deep, "#100c14")); r = s.add(rough, s.mul(s.sub(g, .5), .2))
    if wet: c, r = weather(s, c, r, *wet)
    return s.finish(c, r, s.add(g, s.mul(f, .6)), .55, .012 * scale)


def planked(name, pale, deep, wide, long_):
    """Planks along z whose joints are filled with tar. The same places as in the form."""
    s = mats.Surface(name); x = s.mul(s.axis(0), 1 / wide); k = s.math("FLOOR", x); fx = s.math("FRACT", x); z = s.add(s.mul(s.axis(2), 1 / long_), s.mul(k, .37)); fz = s.math("FRACT", z); e = s.mul(s.low(fx, s.inv(fx)), wide); ez = s.mul(s.low(fz, s.inv(fz)), long_); own = s.math("FRACT", s.mul(s.math("SINE", s.add(s.mul(k, 12.99), s.mul(s.math("FLOOR", z), 78.23))), 43.7)); g = s.noise(6, 6, s.stretch(6, 1, .6), rough=.66)
    c = s.mix(s.ramp(g, .32, .66), deep, pale); c = s.mix(s.mul(own, .55), c, s.mix(.35, deep, pale)); c = s.mix(s.mul(s.ramp(s.noise(1.2, 4), .52, .75), .4), c, "#c8bcae"); c = s.mix(s.big(s.ramp(e, .013, .007), s.ramp(ez, .012, .006)), c, "#241a1e"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .8), c, "#2a1c20"); return s.finish(c, s.add(.66, s.mul(g, .15)), g, .4, .006)


class Lit(mats.Surface):
    """Paint and wood near the lamp of a house take its light: the lamp hangs in front of the door."""
    def finish(s, color, rough, height=None, strength=.3, depth=.01):
        d = [s.sub(s.axis(i), at) for i, at in enumerate((-.05, FLOOR + 1.0, 1.05))]; far_ = s.math("SQRT", s.add(s.mul(d[0], d[0]), s.add(s.mul(d[1], d[1]), s.mul(d[2], d[2])))); near = s.math("POWER", s.ramp(far_, 1.85, .10), 1.3); return super().finish(s.mix(s.mul(near, .95), color, s.mix(1.0, s.mix(.35, color, "#ffb050", "MULTIPLY"), "#e07818", "SCREEN")), rough, height, strength, depth)
def lit(make, name, *a, **k):
    """The same surface under the light of a house lamp."""
    old = mats.Surface; mats.Surface = Lit
    try: make(name, *a, **k)
    finally: mats.Surface = old
def surfaces():
    RED, CREAM, TEAL, NAVY = "#dc3c20", "#faeed2", "#34909a", "#2f5a76"
    painted("towerpaint", [(-9, RED), (1.35, CREAM), (2.7, RED), (3.95, CREAM), (5.2, RED)], "#8b8a8c", 1.0, .66, ((6.42, .9), (1.72, .7), (3.02, .8), (4.28, .8)), (-.35, .30)); painted("whitewash", [(-9, "#efe6d6")], "#8b8a8c", 1.1, .8, (), (-.35, .22)); painted("creampaint", [(-9, CREAM)], "#8a6a50", .5, .45, scale=.5); painted("redtin", [(-9, "#dc3e24")], "#6a4a42", .5, .42, scale=.5); painted("tealtin", [(-9, "#2f7a84")], "#6a4a42", .5, .42, scale=.5)
    painted("cabinpaint", [(-9, "#f2e6cc")], "#8f7a68", .7, .55, ((2.10, .5), (2.60, .4)), scale=.6); painted("funnel", [(-9, "#4a5c66"), (1.83, RED), (2.62, CREAM), (3.14, RED)], "#6a4a42", .5, .42, ((3.70, .5), (2.35, .4)), scale=.5); painted("redlead", [(-9, "#f4785a")], "#7a4a3a", .5, .5, scale=.4); painted("coral", [(-9, "#d85a38")], "#8f7a68", .7, .55, scale=.5); painted("teal", [(-9, TEAL)], "#8f7a68", .7, .55, scale=.5); lit(painted, "wallcream", [(-9, "#eadcc0")], "#94887c", 1.2, .72, scale=.6)
    # The hull: deep blue over the water, a cream line, red below. Rust under the portholes, barnacles and weed at the water.
    for nm in ("hull", "hullplain", "flukepaint", "lidpaint"):
        s = mats.Surface(nm); y = s.axis(1); wav = s.add(y, s.mul(s.sub(s.noise(4, 3), .5), .03)); cloud = s.noise(1.1, 5, rough=.6); blue = s.mix(s.ramp(cloud, .32, .70), NAVY, "#4c84a2"); c = blue
        if nm == "hull": c = s.mix(s.ramp(wav, .235, .215), c, "#f0dfc0"); c = s.mix(s.ramp(wav, .135, .115), c, "#d8442c"); g = s.math("FRACT", s.mul(y, 9.0)); c = s.mix(s.mul(s.mul(s.ramp(s.math("ABSOLUTE", s.sub(g, .5)), .10, .02), s.ramp(y, .10, .04)), .65), c, "#7c2018")
        e = s.edge(.03); n = s.noise(12, 7, rough=.68); big = s.ramp(s.noise(.9, 3), .42, .62); k = s.add(s.mul(e, .40), s.add(s.sub(n, .5), s.mul(big, .09))); chip = s.ramp(k, .25, .27); c = s.mix(s.mul(s.ramp(k, .20, .24), .55), c, "#7d98a4"); c = s.mix(chip, c, s.mix(s.noise(8, 4), "#7a3a20", "#b0683a"))
        run = s.mul(s.ramp(s.noise(3.4, 5, s.stretch(2.6, .30, 2.6)), .53, .70), s.mul(s.ramp(y, .10, .62), s.ramp(y, .80, .70))); c = s.mix(s.mul(run, .62 if nm == "hull" else 0.0), c, "#8a4a26"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#141c26"); r = s.add(.44, s.add(s.mul(chip, .3), s.mul(cloud, .12)))
        if nm == "hull": c, r = weather(s, c, r, -.45, .10); b = s.cells(17); shell = s.mul(s.ramp(b, .30, .22), s.mul(s.ramp(y, .16, .02), s.ramp(s.noise(1.6, 3), .50, .58))); c = s.mix(shell, c, "#d8d2c4")
        s.finish(c, r, s.sub(s.mul(s.noise(9, 4), .4), chip), .30, .010)
    for nm in ("wetrock", "dryrock"):
        s = mats.Surface(nm); y = height(s); a = s.noise(1.6, 7, warp=.5); b = s.noise(9, 6, rough=.65); e = s.edge(.06); up = s.ramp(s.normal(1), .15, .85); n = s.noise(2.6, 5); c = s.mix(s.ramp(a, .3, .7), "#3c4658", "#7e8898"); c = s.mix(s.mul(s.ramp(b, .55, .75), .4), c, "#a4acb8"); c = s.mix(s.mul(up, .45), c, "#b4c0d0"); c = s.mix(s.mul(e, .85), c, "#e2eaf4"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.16)), .9), c, "#0e1420")
        moss = s.mul(s.ramp(s.normal(1), .30, .75), s.mul(s.ramp(n, .47, .56), s.ramp(y, .10, .26))); c = s.mix(s.mul(moss, .92), c, s.mix(s.noise(16, 4), "#3e5c22", "#9cb048"))
        alg = s.mul(s.ramp(s.add(y, s.mul(s.sub(n, .5), .4)), .20, -.02), s.ramp(s.noise(7, 5), .30, .50)); c = s.mix(s.mul(alg, .9), c, s.mix(s.noise(14, 4), "#17352c", "#3c6a3c")); r = s.sub(.80, s.mul(s.ramp(y, .32, .02), .52)); s.finish(c, r, s.add(a, s.add(s.mul(b, .5), s.mul(moss, .5))), .7, .03)
    mats.stone("trimstone", "#a09a96", "#6c6872", "#d8d2c8", .82, .5); mats.shingle("driftshingle", "#8f8a8c", "#5a5864", "#cfc8c0", .7)
    timber("driftpier", "#b9aca0", "#6b5f60", (5, 5, .8), .84); lit(timber, "driftwood", "#b9aca0", "#6b5f60", (5, 5, .8), .84); planked("deckwood", "#b8906c", "#74503f", .16, 1.4); timber("inwood", "#c08e60", "#74503c", (6, 6, .9), .7); timber("creamwood", "#d8bf98", "#8a6c54", (4, 1.2, 4), .62); timber("darkwood", "#5c4c4c", "#2c2430", (4, 1.2, 4), .75); timber("barrelwood", "#a0704c", "#5a3a30", (7, .9, 7), .65); timber("pile", "#6e625f", "#322a34", (6, .8, 6), .82, (.0, .55))
    s = mats.Surface("tar"); g = s.noise(5, 6, s.stretch(1.2, 7, 1.2)); e = s.edge(.02); c = s.mix(s.ramp(g, .3, .7), "#17191f", "#2f343c"); c = s.mix(s.mul(e, .55), c, "#77808a"); c = s.mix(s.mul(s.ramp(s.noise(2.2, 5), .58, .76), .45), c, "#7d8288"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#05060a"); s.finish(c, s.add(.40, s.mul(g, .25)), g, .4, .008)
    for nm, a, b in (("rope", "#d8bf90", "#8f6f4c"), ("ropethick", "#e0c898", "#8a6844"), ("ropedark", "#6a5a50", "#3a3034")): s = mats.Surface(nm); f = s.noise(26, 4); c = s.mix(s.ramp(f, .3, .7), b, a); c = s.mix(s.mul(s.sub(1.0, s.cavity(.03)), .85), c, s.mix(.6, b, "#1a1214")); s.finish(c, .9, f, .4, .005)
    mats.steel("brass", "#dca648", .30, (8, 8, 8), "#6a4a20", .75); mats.steel("iron", "#4c5058", .5, (6, 6, 6), "#2a2228", .4); s = mats.Surface("rust", metal=.2); n = s.noise(7, 6); s.finish(s.mix(s.ramp(n, .35, .65), "#5a3626", "#a86a40"), .75, n, .4, .008); mats.plain("lash", "#141a24", .5)
    s = mats.Surface("lifering"); a = s.math("ARCTAN2", s.normal(1), s.normal(0)); s.finish(CREAM, .5)
    s = mats.Surface("sail"); f = s.noise(3, 5); c = s.mix(s.ramp(f, .3, .7), "#c07a34", "#e8ac5c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#5a3020"), .85, s.noise(40, 2), .2, .003)
    s = mats.Surface("pane", glow=1.0); s.finish(s.mix(s.noise(3, 4), "#ffb03c", "#ffde88"), .25); s = mats.Surface("lampglass", glow=.85); s.finish(s.mix(s.noise(4, 3), "#ffb84c", "#ffe6a0"), .2); s = mats.Surface("lens", glow=1.0); y = s.axis(1); k = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.add(y, 3.0), 5.5 / .30 / 1.0)), .5)); s.finish(s.mix(s.ramp(k, .30, .5), "#fff4cc", "#ffc058"), .1)
    # The rest of the islands and of the water.
    lit(painted, "wallrose", [(-9, "#d99a86")], "#94887c", 1.2, .72, scale=.6); painted("stavepaint", [(-9, "#5f9f96")], "#94806c", 1.1, .62, scale=.7); painted("bluepaint", [(-9, "#2f86a0")], "#6a5a50", .7, .5, scale=.5); painted("tealpaint", [(-9, "#2f86a0")], "#6a5a50", .7, .5, scale=.5); painted("buoypaint", [(-9, "#dc3e24"), (.0, "#fbf0d8"), (.22, "#dc3e24")], "#7a5a48", .8, .5, ((.70, .35),), (-.62, -.22), scale=.5)
    timber("pile2", "#7c6e68", "#3a3038", (6, .8, 6), .82); mats.steel("hoops", "#565a60", .55, (6, 6, 6), "#6a4630", .4); timber("varnish", "#b8743c", "#6a3a24", (5, .9, 5), .4)
    s = mats.Surface("sailroof"); f = s.noise(2.4, 5); c = s.mix(s.ramp(f, .3, .7), "#cf8a42", "#f0bc70"); own = s.cells(1.9, random=0.0, out=1); c = s.mix(s.ramp(own, .66, .67), c, "#e8d4ac"); c = s.mix(s.ramp(own, .82, .83), c, "#c8604a"); a = s.math("FRACT", s.mul(s.math("ARCTAN2", s.axis(0), s.axis(2)), 16 / TAU)); c = s.mix(s.mul(s.ramp(s.math("ABSOLUTE", s.sub(a, .5)), .455, .485), .55), c, "#6a3a26"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .8), c, "#5a3020"); s.finish(c, .85, s.noise(40, 2), .25, .004)
    s = mats.Surface("bargedeck"); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.mul(s.axis(2), s.axis(2)), .55))); x = s.math("FRACT", s.mul(s.axis(0), 1 / .17)); g = s.noise(6, 6, s.stretch(6, 1, .6), rough=.66); c = s.mix(s.ramp(g, .32, .66), "#6e5348", "#b0927a"); c = s.mix(s.ramp(s.low(x, s.inv(x)), .07, .03), c, "#241a1e"); burn = s.ramp(s.add(r, s.mul(s.sub(s.noise(3.2, 5), .5), .5)), .92, .62); c = s.mix(s.mul(burn, .92), c, s.mix(s.ramp(s.cells(9), .1, .5), "#4a4448", "#141216")); s.finish(c, .8, g, .4, .006)
    s = mats.Surface("char"); n = s.noise(5, 6, rough=.65); k = s.cells(11, "DISTANCE_TO_EDGE"); e = s.edge(.02); c = s.mix(s.ramp(n, .3, .7), "#16131a", "#332c32"); c = s.mix(s.mul(s.ramp(k, .05, .015), .7), c, "#08070a"); c = s.mix(s.mul(s.mul(s.ramp(s.noise(3, 4), .5, .7), s.add(.25, e)), .7), c, "#7a7076"); s.finish(c, .92, s.add(n, s.ramp(k, .0, .08)), .6, .01)
    s = mats.Surface("netting"); a = s.math("FRACT", s.mul(s.add(s.axis(0), s.add(s.axis(1), s.mul(s.axis(2), .4))), 15.0)); b = s.math("FRACT", s.mul(s.sub(s.axis(0), s.sub(s.axis(2), s.mul(s.axis(1), .5))), 15.0)); m = s.big(s.ramp(s.math("ABSOLUTE", s.sub(a, .5)), .33, .42), s.ramp(s.math("ABSOLUTE", s.sub(b, .5)), .33, .42)); c = s.mix(m, s.mix(s.noise(5, 3), "#1f4a50", "#2f6a68"), "#9ad0bc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .7), c, "#0c1a22"); s.finish(c, .9, m, .5, .01)
    s = mats.Surface("netrope"); s.finish(s.mix(s.noise(20, 3), "#8fc4b8", "#d0e4d4"), .9); mats.stone("stackrock", "#6e7788", "#39435a", "#ced6e2", .7, .8, moss="#7f9440")
    s = mats.Surface("driedfish"); n = s.noise(14, 4); c = s.mix(s.ramp(s.axis(1), -.06, -.12), "#8a9aa8", "#d8b088"); s.finish(s.mix(s.mul(s.ramp(n, .45, .7), .5), c, "#6a5a5c"), .5, n, .3, .004)
    s = mats.Surface("feather"); c = s.mix(s.ramp(s.normal(1), -.2, -.8), "#fdf8ee", "#c8ccd4"); s.finish(s.mix(s.mul(s.noise(18, 4), .15), c, "#b8bcc8"), .75, s.noise(24, 4), .2, .003)
    s = mats.Surface("wing"); c = s.mix(s.ramp(s.math("ABSOLUTE", s.axis(0)), .66, .74), "#a9b4c4", "#2a3040"); c = s.mix(s.ramp(s.axis(2), -.17, -.21), c, "#2a3040"); g = s.math("FRACT", s.mul(s.add(s.axis(2), s.mul(s.math("ABSOLUTE", s.axis(0)), .25)), 16)); s.finish(s.mix(s.mul(s.ramp(g, .22, .05), .5), c, "#5a6478"), .75)
    mats.plain("beak", "#f29a2c", .5); mats.plain("lampdark", "#3a4c5c", .15); mats.plain("hem", "#ffe6bc", .8); mats.plain("shyeye", "#fbf6ea", .15); mats.plain("blush", "#f08a78", .8); mats.plain("paper", "#fbf2de", .8)
    s = mats.Surface("fishskin"); y = s.axis(1); z = s.axis(2); c = s.mix(s.ramp(s.add(y, s.mul(s.sub(s.noise(6, 3), .5), .06)), -.09, .0), "#ffe2b4", "#ff8a30"); c = s.mix(s.ramp(y, .09, .17), c, "#e85a24"); band = lambda a, w: s.ramp(s.math("ABSOLUTE", s.sub(z, a)), w, w - .012); c = s.mix(s.big(band(.12, .030), band(-.14, .026)), c, "#fff4dc"); s.finish(c, .3, s.cells(38), .3, .004)
    mats.plain("fishfin", "#f0622c", .4); mats.plain("fisheye", "#fffdf4", .12)
    for k, (deep, warm, core) in enumerate((("#f07a24", "#ffa744", "#ffe9a8"), ("#ea5236", "#ff7a58", "#ffd6ac"), ("#f0b860", "#ffdc9c", "#fffbe6"))):
        s = mats.Surface(f"paper{k}", glow=.85); y = s.axis(1); far_ = s.math("ABSOLUTE", s.add(y, .205)); c = s.mix(s.ramp(far_, .015, .085), core, warm); c = s.mix(s.ramp(far_, .080, .165), c, deep); top = (.045, .045, .075)[k]; g = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.add(y, top), 1 / .042)), .5)); s.finish(s.mix(s.mul(s.ramp(g, .36, .48), .55), c, s.mix(.25, deep, "#5a1c08")), .8)
    for k, (a, b) in enumerate((("#e0604a", "#ee7c5c"), ("#2f8a9c", "#48a8b0"))): s = mats.Surface(f"cloth{k}"); f = s.math("FLOOR", s.mul(s.add(s.math("ARCTAN2", s.axis(0), s.axis(2)), 4 * TAU), 8 / TAU)); o = s.math("MODULO", f, 2.0); c = s.mix(o, a, b); c = s.mix(s.ramp(s.axis(1), .085, .070), c, "#ffe6bc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#4a2028"); s.finish(c, .8, s.noise(60, 2), .15, .002)
    s = mats.Surface("lining"); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); s.finish(s.mix(s.ramp(r, .1, .9), "#d8886a", "#ffd0a4"), .8)
    eye()


def eye():
    """White, a sea-green ring, a large black pupil and two lights. It is painted around the direction in which each eye looks."""
    s = mats.Surface("eye", glow=.22); s.soft = .8; c = "#f8f2e6"
    for side in (1, -1):
        R, p = eye_place(side); q = [s.sub(s.axis(i), float(p[i])) for i in range(3)]; dot = lambda v: s.add(s.add(s.mul(q[0], float(v[0])), s.mul(q[1], float(v[1]))), s.mul(q[2], float(v[2]))); x, y, z = dot(R[:, 0]), dot(R[:, 1]), dot(R[:, 2]); a = s.math("ARCTAN2", s.math("SQRT", s.add(s.mul(x, x), s.mul(y, y))), z); on = s.ramp(s.mul(s.axis(0), side), 0, .001)
        ray = s.noise(6, 4, None); iris = s.mix(s.ramp(a, .34, .66), "#7fd8cc", "#1f6f86"); col = s.mix(s.ramp(a, .72, .68), "#f8f2e6", "#123444"); col = s.mix(s.ramp(a, .66, .62), col, iris); col = s.mix(s.ramp(a, .42, .39), col, "#0a1018")
        for dx, dy, r in ((.12, .13, .062), (-.09, -.10, .030)): d = s.math("SQRT", s.add(s.mul(s.sub(x, dx), s.sub(x, dx)), s.mul(s.sub(y, dy), s.sub(y, dy)))); col = s.mix(s.mul(s.ramp(d, r, r * .8), s.ramp(z, 0, .05)), col, "#ffffff")
        c = s.mix(on, c, col)
    s.finish(c, .12)


HOUSES = ("stilt0", "stilt1", "stilt2")
FAR = ("lighthouse", "stilt0", "stilt1", "stilt2", "ferry", "boat0", "boat1")
ALL = {"lighthouse": lighthouse, "ferry": ferry, "sealamp": lamp, "isle0": lambda s: isle(s, 0), "isle1": lambda s: isle(s, 1), "isle2": lambda s: isle(s, 2), "stilt0": stilt0, "stilt1": stilt1, "stilt2": stilt2, "pier": pier, "boat0": boat0, "boat1": boat1, "barge": barge, "buoy": buoy,
       "sealantern0": lambda s: paper_lamp(s, 0), "sealantern1": lambda s: paper_lamp(s, 1), "sealantern2": lambda s: paper_lamp(s, 2), "cord": cord, "post": pole, "net": net, "searock0": lambda s: loose_rock(s, 0), "searock1": lambda s: loose_rock(s, 1),
       "gull": gull, "gullfly": lambda s: gull(s, True), "fish": fish, "paperboat": paperboat, "parasol": parasol, "parasolhat0": lambda s: parasol_hat(s, 0), "parasolhat1": lambda s: parasol_hat(s, 1)}
VIEW = {"lighthouse": (4.3, 11), "sealamp": (0, 1.2), "isle": (0, 8), "stilt": (1.5, 5.4), "ferry": (1.7, 9.5), "boat": (.7, 3.6), "pier": (.6, 4.8), "barge": (1.0, 6.4), "buoy": (.5, 2.7), "sealantern": (-.2, .6), "cord": (0, 1.3), "post": (.9, 2.4), "net": (.7, 2.2), "searock": (.3, 2.4), "gull": (.25, .8), "gullfly": (.1, 2.1), "fish": (0, 1.0), "paperboat": (.2, 1.1), "parasol": (0, 2.4), "parasolhat": (.35, 2.2)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("sea", 1536, ao=.12, margin=.0022); city.st = st
    for i, n in enumerate(names):
        place = ((i % 5) * 18.0, 0, (i // 5) * -28.0); st.model(n, place); ALL[n](st)
        if n in HOUSES: st.model(n + "burned", (place[0], 0, place[2] + 10.0)); burned(st, n); st.share(n, n + "burned", SHARED, w=.5)
        if n == "buoy": st.model("buoylit", (place[0], 0, place[2] + 10.0)); buoy(st, True)      # only the bright bulb, at the same place
        if n in FAR:
            near = [(*h[:3],) for h in st.his if h[3] == n] + KEPT.get(n, []); st.model(n + "far", (place[0], -60.0, place[2])); far(st, n)
            if BAKE: [st.hi(*h) for h in near]
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(60); sys.exit()
    V = []
    for n in names:
        h, w = VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 10, c, w), (-52 if n == "ferry" else 205, 22, c, w)] + ([(42, 8, tuple(st.place[n] + [0, .9, 3.0]), 4.2), (-150, 14, c, w)] if n == 'ferry' else [])
        if n + "burned" in st.place: V += [(24, 14, tuple(st.place[n + "burned"] + [0, h, 0]), w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/sea-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=560)
    if BAKE and not MESH: st.bake(tint=(.20, .24, .30), far=.3, ao_strength=.66)
    if BAKE: st.write((56, 47), low=(38, 26))
