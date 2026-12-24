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

BAKE = "bake" in DO
WATER = 15.7                                                       # radius of the water
sink = lambda r2: np.sqrt(np.maximum(1, WATER ** 2 - r2)) - WATER   # height of the water beside an island, by the square of the distance


def alone(st, off, his, los): city.alone(st, off, his, los)
def aside(st, first): AWAY[0] += 1; alone(st, (0, 30 + 9 * AWAY[0], 0), *first)          # its own empty place while baking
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
    if BAKE: AWAY[0] += 1; alone(st, (0, 30 + 9 * AWAY[0], 0), *first)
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
    st.lo(put(lathe([(r * 1.27, r * .10), (r * 1.12, r * .42), (r * .86, r * .40), (r * .74, r * .10)], 12).rot("x", 90)), "lifering", cage=.05, dens=1.1, bone=bone)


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
    p = [(math.cos(a) * (r - .10 * r * (a / TAU)), a / TAU * k * 1.55, math.sin(a) * (r - .10 * r * (a / TAU))) for a in np.linspace(0, TAU * turns, 40 * turns)]; st.hi(rope(p, k, True, per=70).move(*at), mat); st.lo(lathe([(r + k, -.0), (r + k, turns * k * 1.5), (r - .25 * r - k, turns * k * 1.6), (r - .3 * r - k, 0)], 9).move(*at), mat, cage=.07, dens=.9)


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
    st.hi(loop([(math.cos(a) * r, math.sin(a) * r, .03) for a in np.arange(80) / 80 * TAU], r * .20, 20), ring); st.lo(lathe([(r * 1.22, -.01), (r * 1.10, .03 + r * .19), (r * .84, .03)], 10).rot("x", 90), ring, cage=.03, dens=1.0); n = 10; st.hi(prism([(math.cos(a) * r, math.sin(a) * r) for a in np.arange(40) / 40 * TAU], .02).move(0, 0, .015), "pane"); st.hi(join(*[bevel(box(.024, r * 2, .03), .006, 2).rot("z", a).move(0, 0, .035) for a in (0, 90)]), ring); st.lo(_flat([(math.cos(a) * r, math.sin(a) * r) for a in np.arange(n) / n * TAU], .03), "pane", cage=.03, dens=1.5)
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
    for s in (0, 1): ropes(st, slack((-(W / 2 - .17), FLOOR + .28 + .22 * s, off + D / 2 - .10), (W / 2 - .17, FLOOR + .28 + .22 * s, off + D / 2 - .10), .06), .017, steps=5, n=3, dens=.6)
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
    def keel(s, u): u = np.asarray(u, float); return -1.05 + .75 * np.maximum(u, 0) ** 5 + 1.05 * np.maximum(-u, 0) ** 2.2
    def side(s, u, y):
        """Half the width at a height."""
        k, r = s.keel(u), s.rail(u); low = np.sqrt(np.maximum(0, 1 - ((s.mid - y) / (s.mid - k)) ** 2)); up = np.sqrt(np.maximum(0, 1 - .24 * ((y - s.mid) / (r - s.mid)) ** 2)); return s.wide(u) * np.where(y < s.mid, low, up)
    def at(s, u, y, side=1, off=0.0):
        u, y = np.broadcast_arrays(np.asarray(u, float), np.asarray(y, float)); p = lambda u, y: np.stack([side * s.side(u, y), y, Z0 + HALF * u + .10 * (y - .5) * np.maximum(u, 0) ** 3], -1)
        if np.ndim(off) == 0 and off == 0: return p(u, y)
        return p(u, y) + s.out(u, y, side) * np.reshape(off, (-1, 1) if np.ndim(off) else ())
    def out(s, u, y, side=1):
        e = 1e-3; p = lambda u, y: np.stack([side * s.side(u, y), y, Z0 + HALF * u + .10 * (y - .5) * np.maximum(u, 0) ** 3], -1); a, b = p(np.minimum(u + e, 1), y) - p(np.minimum(u + e, 1) - 2 * e, y), p(u, y + e) - p(u, y - e); n = np.cross(b, a) * side; return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    def level(s, u, t): """t 0 at the lowest line, 1 at the rail"""; k = np.maximum(s.keel(u) + .02, -.62); return k + (s.rail(u) - k) * t
H = Hull()
EYE_U, EYE_Y, EYE_R = .555, .98, .40
def eye_place(s): u, y = np.array(EYE_U), np.array(EYE_Y); n = unit(H.out(u, y, s) + [0, .10, .16]); return frame(H.at(u, y, s) - n * .11, n)
US = (-1, -.8, -.55, -.25, .05, .33, .55, .72, .85, .94, .985, 1)
def smile(n, side=None, off=.0):
    """The line of the rope: from cheek to cheek around the bow."""
    k = np.linspace(-1, 1, n) if side is None else np.linspace(0, 1, n) * side; a = np.abs(k); u = 1 - .30 * a ** 1.8; y = .12 + .50 * a ** 2.2; return np.stack([H.at(np.array([p]), np.array([q]), 1 if s >= 0 else -1, off)[0] for p, q, s in zip(u, y, k)])


def ferry(st, name="ferry"):
    for s, l in ((-1, "R"), (1, "L")): R, p = eye_place(s); st.bone("eye" + l, p, R); st.bone("lid" + l, p, R)
    FIN = lambda s: frame(H.at(np.array(.17), np.array(1.02), s, .05), H.out(np.array(.17), np.array(.6), s))
    for s, l in ((-1, "R"), (1, "L")): R, p = FIN(s); st.bone("fin" + l, p, R)
    st.bone("tail", (0, -.05, -2.6)); st.bone("fluke", (0, SUNK, -3.62), None, "tail")
    # The hull. Plates lie over each other, rivets follow them.
    for s in (-1, 1):
        def skin(d):
            if not d: return facing(surf(lambda u, t: H.at(u, H.level(u, t), s, .0), 0, 0, us=US, vs=(0, .30, .56, .80, 1)), len(US) * 2 + 4, (s, 0, 0))
            def f(u, t): y = H.level(u, t); z = u * HALF; row = np.floor(t * 5 + .001); k = (z / 1.15 + .5 * (row % 2)) % 1; e = np.minimum(k, 1 - k) * 1.15; v = np.minimum(t * 5 % 1, 1 - t * 5 % 1) * .4; return H.at(u, y, s, .012 * (row % 2) + .009 * np.exp(-(e / .012) ** 2) + .010 * np.sin(np.floor(z / 1.15 + .5 * (row % 2)) * 3.1 + row * 5) + fbm(np.stack([z, y, z * 0 + s], 1), 1.0, 3, 5) * .028)
            return facing(surf(f, 420, 170, -1, 1), 421 * 85 + 210, (s, 0, 0))
        st.both(skin, "hull", cage=.09, dens=.92, smooth=True)
        riv = []
        for t in (.2, .4, .6, .8):
            for u in np.arange(-.95, .97, .028): p = H.at(np.array([u]), H.level(np.array([u]), np.array([t])) + .035, s, .012)[0]; riv.append(p)
        b = ball(.014, 6, 4); st.hi(join(*[b.move(*p) for p in riv]), "hull")
        # Four portholes; the fifth, larger one is the eye.
        first = count(st); porthole(st, .155); repeat(st, first, [frame(H.at(np.array(u), np.array(.86), s, .015), H.out(np.array(u), np.array(.86), s)) for u in (-.62, -.42, -.22, -.02)])
        R, p = eye_place(s); st.both(lambda d: moved(loop([(math.cos(a) * EYE_R * 1.13, math.sin(a) * EYE_R * 1.13, .11) for a in np.arange(HI(d, 90, 20)) / HI(d, 90, 20) * TAU], .062, HI(d, 20, 4)), (R, p)), "brass", cage=.06, dens=.9, bone=None)
        first = count(st); eyeball(st, (R, p), "eye" + ("R" if s < 0 else "L")); alone(st, (0, 14 + 4 * s, 0), *first)
        first = count(st); lid(st, (R, p), "lid" + ("R" if s < 0 else "L"), s); alone(st, (0, 26 + 4 * s, 0), *first)
        # The cheek: a round patch of red lead with a ring of rivets.
        cu, cy = np.array(.395), np.array(.52); C = frame(H.at(cu, cy, s, .012), H.out(cu, cy, s)); c = lambda d: moved(lathe([(0, .035), (.20, .030), (.255, .012), (.268, -.03)], HI(d, 60, 14)).rot("x", 90), C); st.both(c, "redlead", cage=.04, dens=1.0); st.hi(moved(join(*[ball(.014, 8, 5).move(math.cos(a) * .215, math.sin(a) * .215, .031) for a in np.arange(14) / 14 * TAU]), C), "redlead")
        first = count(st); leeboard(st, FIN(s), "fin" + ("R" if s < 0 else "L"), s); alone(st, (0, 38 + 5 * s, 0), *first)
        ropes(st, np.concatenate([[H.at(np.array([.72]), np.array([1.68]), s, .03)[0]], smile(2, s)[1:] * [1, 1, 1] + [s * .035, .02, 0]]), .028, steps=1, n=4, dens=.7)
    st.hi(rope(smile(120, off=.05), .078, True, per=60), "ropethick"); st.lo(rope(smile(17, off=.05), .078, False, 5), "ropethick", cage=.04, dens=1.0); st.both(lambda d: join(*[ball(.10, HI(d, 24, 6), HI(d, 14, 4)).move(*smile(3, off=.06)[i]) for i in (0, 2)]), "ropethick", cage=.03, dens=.8)
    # The stern plate, and the stem that joins both sides at the bow.
    y = np.linspace(-.40, float(H.rail(-1.0)), 12); e = np.concatenate([H.at(np.full(12, -1.0), y, 1), H.at(np.full(12, -1.0), y, -1)[::-1]]); st.hi(facing(Geo(e, [tuple(range(24))], []), 0, (0, 0, -1)), "hull"); q = e[[0, 5, 11, 12, 18, 23]]; st.lo(facing(Geo(q, [(0, 1, 4, 5), (1, 2, 3, 4)], [(0, 1)]), 1, (0, 0, -1)), "hull", cage=.06, dens=.8)
    st.both(lambda d: sweep(np.stack([np.zeros(HI(d, 40, 5)), np.linspace(-.62, 1.66, HI(d, 40, 5)), Z0 + HALF + .10 * (np.linspace(-.62, 1.66, HI(d, 40, 5)) - .5) - .01], 1), .052, HI(d, 14, 4), caps=False), "hull", cage=.03, dens=.7)
    st.both(lambda d: sweep([(0, -.7, -3.17), (0, 1.62, -3.17)], .055, HI(d, 14, 5)), "iron", cage=.03, dens=.6)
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
    line = np.array([on(P(a), .008) for a in np.linspace(-1.35, 1.35, 30)]); st.hi(moved(sweep(line, .026, 12), at), "lash"); st.hi(moved(join(*[ball(.030, 14, 8).move(*on(P(a) + np.array([math.sin(a) * .055, -.075, 0]), .004)) for a in (-.95, -.48, 0, .48, .95)]), at), "brass"); st.lo(moved(sweep(line[::5].tolist() + [line[-1].tolist()], .030, 4), at), "lash", cage=.02, dens=.8, bone=bone)
def leeboard(st, at, bone, s):
    """The board that hangs at the side of old barges. It turns around the brass bolt at its top."""
    o = spline([(-.10, .16, 0), (.16, .14, 0), (.26, -.10, 0), (.20, -.55, 0), (.02, -1.02, 0), (-.30, -1.22, 0), (-.52, -1.02, 0), (-.48, -.55, 0), (-.28, -.10, 0), (-.10, .16, 0)], 80)[:-1][:, :2] * [-s, 1] * 1.12; o = o if s < 0 else o[::-1]
    f = lambda d: moved(prism(o if d else o[::7], .09).move(0, 0, .055), at); g = _fine(bevel(prism(o, .09), .022, 4, 50), .06); st.hi(moved(g.move(0, 0, .055), at), "hullplain"); st.lo(f(False), "hullplain", cage=.09, dens=.9, bone=bone, hard=60); st.hi(moved(join(*[bevel(box(.9, .05, .02), .006, 2).rot("z", s * 8).move(s * .13, y, .105) for y in (-.35, -.72)]), at), "iron") if False else None
    st.hi(moved(loop([(x * .93 - .012 * s, y * .95 - .03, .098) for x, y in o], .012, 8), at), "creampaint"); st.both(lambda d: moved(lathe([(0, .06), (.06, .05), (.08, .0)], HI(d, 24, 6)).rot("x", 90).move(0, 0, .10), at), "brass", cage=.02, dens=.7, bone=bone)
SUNK = -.86                     # how deep the fluke stands in the water while the ship sleeps
def tail(st):
    """The root of the tail lies in the water behind the ship. The fluke stands on it like a broad rudder board. Awake it rises and folds back."""
    root = lambda d: sweep(spline([(0, .0, -2.45), (0, -.22, -2.9), (0, -.52, -3.3), (0, -.86, -3.62)], HI(d, 40, 4)), [HI(d, .34, .34) - .20 * t for t in np.linspace(0, 1, HI(d, 40, 4))], HI(d, 36, 8), shape=lambda a: 1 - .22 * abs(math.cos(a))); g = root(True); st.hi(push(g, fbm(g.v, 2, 3, 3) * .02), "hullplain"); st.lo(root(False), "hullplain", cage=.04, dens=.8, bone="tail", like=g)
    half = [(0, -.12), (.18, -.10), (.36, .20), (.84, .58), (1.36, .74), (1.70, .62), (1.62, .92), (1.22, 1.22), (.64, 1.34), (.18, 1.20), (0, 1.00)]
    def board(d):
        h = spline([(x, y, 0) for x, y in half], HI(d, 60, 10))[:, :2]; o = np.concatenate([h, (h[1:-1] * [-1, 1])[::-1]]); c = np.array([0, .45]); thick = .085
        if not d: return join(facing(Geo([(x, y, thick * .55) for x, y in o] + [(0, .45, thick)], [(i, (i + 1) % len(o), len(o)) for i in range(len(o))], []), len(o), (0, 0, 1)), facing(Geo([(x, y, -thick * .55) for x, y in o] + [(0, .45, -thick)], [((i + 1) % len(o), i, len(o)) for i in range(len(o))], []), len(o), (0, 0, -1)), facing(Geo([(x, y, z) for z in (-thick * .55, thick * .55) for x, y in o], grid(len(o), 1, True), []), 3, (1, -.5, 0)))
        g = _fine(bevel(prism(o, thick * 1.6), .035, 4, 40), .06); p = g.v; x = np.abs(p[:, 0]); g = push(g, .022 * gauss(x, .0, .10) + fbm(p, 2, 3, 6) * .012 - .012 * np.exp(-(((x / .27 + .5) % 1 - .5) / .05) ** 2)); return g
    put = lambda g: g.rot("x", -8).move(0, SUNK, -3.62); st.hi(put(board(True)), "flukepaint"); st.lo(put(board(False)), "flukepaint", cage=.09, dens=.9, bone="fluke", hard=60)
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


def surfaces():
    RED, CREAM, TEAL, NAVY = "#dc3c20", "#faeed2", "#34909a", "#2f5a76"
    painted("towerpaint", [(-9, RED), (1.35, CREAM), (2.7, RED), (3.95, CREAM), (5.2, RED)], "#8b8a8c", 1.0, .66, ((6.42, .9), (1.72, .7), (3.02, .8), (4.28, .8)), (-.35, .30)); painted("whitewash", [(-9, "#efe6d6")], "#8b8a8c", 1.1, .8, (), (-.35, .22)); painted("creampaint", [(-9, CREAM)], "#8a6a50", .5, .45, scale=.5); painted("redtin", [(-9, "#dc3e24")], "#6a4a42", .5, .42, scale=.5); painted("tealtin", [(-9, "#2f7a84")], "#6a4a42", .5, .42, scale=.5)
    painted("cabinpaint", [(-9, "#f2e6cc")], "#8f7a68", .7, .55, ((2.10, .5), (2.60, .4)), scale=.6); painted("funnel", [(-9, "#4a5c66"), (1.83, RED), (2.62, CREAM), (3.14, RED)], "#6a4a42", .5, .42, ((3.70, .5), (2.35, .4)), scale=.5); painted("redlead", [(-9, "#f4785a")], "#7a4a3a", .5, .5, scale=.4); painted("coral", [(-9, "#d85a38")], "#8f7a68", .7, .55, scale=.5); painted("teal", [(-9, TEAL)], "#8f7a68", .7, .55, scale=.5); painted("lidpaint", [(-9, "#4a7f9c")], "#7a5a48", .4, .40, scale=.4); painted("wallcream", [(-9, "#eadcc0")], "#94887c", 1.2, .72, scale=.6)
    # The hull: deep blue over the water, a cream line, red below. Rust under the portholes, barnacles and weed at the water.
    for nm in ("hull", "hullplain", "flukepaint"):
        s = mats.Surface(nm); y = s.axis(1); wav = s.add(y, s.mul(s.sub(s.noise(4, 3), .5), .03)); cloud = s.noise(1.1, 5, rough=.6); blue = s.mix(s.ramp(cloud, .32, .70), NAVY, "#4c84a2"); c = blue
        if nm == "hull": c = s.mix(s.ramp(wav, .235, .215), c, "#f0dfc0"); c = s.mix(s.ramp(wav, .135, .115), c, "#d8442c")
        e = s.edge(.03); n = s.noise(12, 7, rough=.68); big = s.ramp(s.noise(.9, 3), .42, .62); k = s.add(s.mul(e, .40), s.add(s.sub(n, .5), s.mul(big, .09))); chip = s.ramp(k, .25, .27); c = s.mix(s.mul(s.ramp(k, .20, .24), .55), c, "#7d98a4"); c = s.mix(chip, c, s.mix(s.noise(8, 4), "#7a3a20", "#b0683a"))
        run = s.mul(s.ramp(s.noise(3.4, 5, s.stretch(2.6, .30, 2.6)), .53, .70), s.mul(s.ramp(y, .10, .62), s.ramp(y, .80, .70))); c = s.mix(s.mul(run, .62 if nm == "hull" else 0.0), c, "#8a4a26"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#141c26"); r = s.add(.44, s.add(s.mul(chip, .3), s.mul(cloud, .12)))
        if nm == "hull": c, r = weather(s, c, r, -.45, .10); b = s.cells(17); shell = s.mul(s.ramp(b, .30, .22), s.mul(s.ramp(y, .16, .02), s.ramp(s.noise(1.6, 3), .50, .58))); c = s.mix(shell, c, "#d8d2c4")
        s.finish(c, r, s.sub(s.mul(s.noise(9, 4), .4), chip), .30, .010)
    for nm in ("wetrock", "dryrock"):
        s = mats.Surface(nm); y = height(s) if nm == "wetrock" else s.add(s.axis(1), 1.0); a = s.noise(1.6, 7, warp=.5); b = s.noise(9, 6, rough=.65); e = s.edge(.05); c = s.mix(s.ramp(a, .3, .7), "#2c3444", "#59606e"); c = s.mix(s.mul(s.ramp(b, .55, .75), .4), c, "#838894"); c = s.mix(s.mul(e, .5), c, "#98a0ac"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.15)), .8), c, "#10141e"); n = s.noise(2.6, 5); top = s.mul(s.ramp(s.normal(1), .45, .85), s.ramp(n, .44, .60)); c = s.mix(s.mul(s.mul(top, s.ramp(y, .10, .32)), .6), c, "#a49c74")
        alg = s.mul(s.ramp(s.add(y, s.mul(s.sub(n, .5), .5)), .34, .04), s.ramp(s.noise(7, 5), .34, .56)); c = s.mix(s.mul(alg, .85), c, s.mix(s.noise(14, 4), "#28583c", "#7d9a48")); r = s.sub(.80, s.mul(s.ramp(y, .45, .05), .52)); s.finish(c, r, s.add(a, s.mul(b, .5)), .7, .03)
    mats.stone("trimstone", "#a09a96", "#6c6872", "#d8d2c8", .82, .5); mats.shingle("driftshingle", "#8f8a8c", "#5a5864", "#cfc8c0", .7)
    timber("driftwood", "#b9aca0", "#6b5f60", (5, 5, .8), .84); planked("deckwood", "#b8906c", "#74503f", .16, 1.4); timber("inwood", "#c08e60", "#74503c", (6, 6, .9), .7); timber("creamwood", "#d8bf98", "#8a6c54", (4, 1.2, 4), .62); timber("darkwood", "#5c4c4c", "#2c2430", (4, 1.2, 4), .75); timber("barrelwood", "#a0704c", "#5a3a30", (7, .9, 7), .65); timber("pile", "#6e625f", "#322a34", (6, .8, 6), .82, (.0, .55))
    s = mats.Surface("tar"); g = s.noise(5, 6, s.stretch(1.2, 7, 1.2)); e = s.edge(.02); c = s.mix(s.ramp(g, .3, .7), "#17191f", "#2f343c"); c = s.mix(s.mul(e, .55), c, "#77808a"); c = s.mix(s.mul(s.ramp(s.noise(2.2, 5), .58, .76), .45), c, "#7d8288"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#05060a"); s.finish(c, s.add(.40, s.mul(g, .25)), g, .4, .008)
    for nm, a, b in (("rope", "#d8bf90", "#8f6f4c"), ("ropethick", "#e0c898", "#8a6844"), ("ropedark", "#6a5a50", "#3a3034")): s = mats.Surface(nm); f = s.noise(26, 4); c = s.mix(s.ramp(f, .3, .7), b, a); c = s.mix(s.mul(s.sub(1.0, s.cavity(.03)), .85), c, s.mix(.6, b, "#1a1214")); s.finish(c, .9, f, .4, .005)
    mats.steel("brass", "#dca648", .30, (8, 8, 8), "#6a4a20", .75); mats.steel("iron", "#4c5058", .5, (6, 6, 6), "#2a2228", .4); s = mats.Surface("rust", metal=.2); n = s.noise(7, 6); s.finish(s.mix(s.ramp(n, .35, .65), "#5a3626", "#a86a40"), .75, n, .4, .008); mats.plain("lash", "#141a24", .5)
    s = mats.Surface("lifering"); a = s.math("ARCTAN2", s.normal(1), s.normal(0)); s.finish(CREAM, .5)
    s = mats.Surface("sail"); f = s.noise(3, 5); c = s.mix(s.ramp(f, .3, .7), "#c07a34", "#e8ac5c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#5a3020"), .85, s.noise(40, 2), .2, .003)
    s = mats.Surface("pane", glow=1.0); s.finish(s.mix(s.noise(3, 4), "#ffb03c", "#ffde88"), .25); s = mats.Surface("lampglass", glow=1.0); s.finish(s.mix(s.noise(4, 3), "#ffb84c", "#ffe6a0"), .2); s = mats.Surface("lens", glow=1.0); y = s.axis(1); k = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.add(y, 3.0), 5.5 / .30 / 1.0)), .5)); s.finish(s.mix(s.ramp(k, .30, .5), "#fff4cc", "#ffc058"), .1)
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


ALL = {"lighthouse": lighthouse, "sealamp": lamp, "isle0": lambda s: isle(s, 0), "stilt0": stilt0, "ferry": ferry, "boat0": boat0}
VIEW = {"lighthouse": (4.3, 11), "sealamp": (0, 1.2), "isle": (0, 8), "stilt": (1.5, 5.4), "ferry": (1.7, 9.5), "boat": (.7, 3.6)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("sea", 1536, ao=.12, margin=.0022); city.st = st
    for i, n in enumerate(names): st.model(n, ((i % 5) * 18.0, 0, (i // 5) * -28.0)); ALL[n](st)
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(40); sys.exit()
    V = []
    for n in names: h, w = VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 10, c, w), (-52 if n == "ferry" else 205, 22, c, w)] + ([(42, 8, tuple(st.place[n] + [0, .9, 3.0]), 4.2), (-150, 14, c, w)] if n == 'ferry' else [])
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/sea-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=560)
    if "bake" in DO: st.bake(tint=(.20, .24, .30), far=.3, ao_strength=.66)
    if "bake" in DO or "mesh" in DO: st.write((68, 58), low=(54, 42))
