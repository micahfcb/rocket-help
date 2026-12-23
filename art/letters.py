"""Boss 2: the word B-O-S-S as one creature. Four old shop-sign letters that found two swords.
    python art/letters.py <picture folder> [clay|color|parts|bake|quick] [to=<folder for the model files>]

Want: to be one terrible monster. Flaw: they are four, and they never agree.
Checklist, written before the first shape
 1. Thumbnail outline: four fat letters of a child's hand, each lower than the one before, and three balls on thin stalks above them.
 2. The word is 8 m wide. B is 3.7 m tall, O 2.8, S 3.0, s 2.5. Strokes are 0.6 m thick and the letters are 0.8 to 1 m deep. They lean, all differently.
 3. B is the boss: a tin letter with a deep front and light bulbs, tomato red. Heavy, straight, dented on the forehead.
 4. O is the good soul: a ring of painted barrel wood with iron straps, mustard yellow. It cannot stand still, because it is round.
 5. The first S is sly and nervous: bottle-green enamel, a warm neon tube on its belly.
 6. The last s is the little one, always late: a plywood board in sky blue with a cream rim, mended with rope and a patch.
 7. Eyes: round glass globes 0.8 m wide in tin lamp shades, one red and one green. The shades are the eyelids. Big blue-green iris. The nose is a red bulb.
 8. The stalks are goosenecks of old desk lamps, 0.15 m thin. The letters hold on to each other with cloth-covered cables.
 9. Two swords cross the letters as dark strokes. Broad iron blades with round tips and dents, blunt as a spoon. Leather gloves on cables hold them.
10. Materials differ without their color: chipped paint on tin, split paint on wood, glassy enamel, plywood edges, woven cloth, cold iron.
11. The back: iron rails with bolts, a rusty hanger, a socket with a plug. They were ripped off a wall.
12. They stand on a drifting ice floe with snow on it, because letters need a line to stand on. Brightest: eyes, bulbs, neon. Darkest: the swords.
"""
import math, os, struct, subprocess, sys, json, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import studio
from studio import Studio, Surface, say
import mats

OUT = sys.argv[1]; DO = sys.argv[2:] or ["clay"]; LOOK = "bake" not in DO; studio.MODELS = next((q[3:] for q in DO if q.startswith("to=")), studio.MODELS)     # for a picture the parts stand in a pose, for the bake they lie apart
HI = lambda d, a, b: a if d else b
RND = np.random.RandomState(5)
gauss = lambda *q: np.exp(-sum(np.square(k) for k in q))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ------------------------------------------------------------------ flat letters: strokes with a thickness

class Flat:
    """A letter as thick strokes. sdf is negative inside. Also knows how far along the stroke a place is."""
    def __init__(s, *strokes):
        a, b, ra, rb, at = [], [], [], [], []; far = 0
        for pts, wide in strokes:
            p = spline(pts, 70); w = np.interp(np.linspace(0, 1, 70), np.linspace(0, 1, len(wide)), wide); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))] + far
            a.append(p[:-1]); b.append(p[1:]); ra.append(w[:-1]); rb.append(w[1:]); at.append(np.stack([l[:-1], l[1:]], 1)); far = l[-1] + 1
        s.a, s.b, s.ra, s.rb, s.at = map(np.concatenate, (a, b, ra, rb, at)); s.lines = [spline(p, 200) for p, _ in strokes]; s.loops = s._loops()

    def near(s, p):
        p = np.asarray(p, float); f = np.empty(len(p)); along = np.empty(len(p)); side = np.empty(len(p)); e = s.b - s.a; ee = (e * e).sum(1)
        for i in range(0, len(p), 20000):
            q = p[i:i + 20000, None] - s.a[None]; t = np.clip((q * e).sum(2) / ee, 0, 1); d = q - e[None] * t[..., None]; g = np.linalg.norm(d, axis=2) - (s.ra + (s.rb - s.ra) * t); k = np.argmin(g, 1); r = np.arange(len(k))
            f[i:i + 20000] = g[r, k]; along[i:i + 20000] = s.at[k, 0] + (s.at[k, 1] - s.at[k, 0]) * t[r, k]; side[i:i + 20000] = (e[k, 0] * d[r, k, 1] - e[k, 1] * d[r, k, 0]) / np.sqrt(ee[k])
        return f, along, side

    sdf = lambda s, p: s.near(p)[0]

    def slope(s, p, h=2e-3):
        x, y = np.array([h, 0]), np.array([0, h]); g = np.stack([s.sdf(p + x) - s.sdf(p - x), s.sdf(p + y) - s.sdf(p - y)], 1); return unit(g)

    def _loops(s, step=.02):
        """The outlines as closed lines, with the inside on the left hand."""
        lo, hi = np.minimum(s.a.min(0), s.b.min(0)) - .6, np.maximum(s.a.max(0), s.b.max(0)) + .6; nx, ny = np.ceil((hi - lo) / step).astype(int)
        X, Y = np.meshgrid(lo[0] + np.arange(nx) * step, lo[1] + np.arange(ny) * step, indexing="ij"); f = s.sdf(np.stack([X.ravel(), Y.ravel()], 1)).reshape(nx, ny); f[f == 0] = 1e-9; link, spot = {}, {}
        inside = f < 0; mixed = np.argwhere((inside[:-1, :-1] != inside[1:, :-1]) | (inside[:-1, :-1] != inside[:-1, 1:]) | (inside[:-1, :-1] != inside[1:, 1:]))
        def cross(i, j, k, l):
            key = (i, j, k, l) if (i, j) < (k, l) else (k, l, i, j)
            if key not in spot: t = f[i, j] / (f[i, j] - f[k, l]); spot[key] = (1 - t) * np.array([X[i, j], Y[i, j]]) + t * np.array([X[k, l], Y[k, l]])
            return key
        for i, j in mixed:
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; go, come = [], []
            for a, b in zip(c, c[1:] + c[:1]):
                if inside[a] and not inside[b]: go.append(cross(*a, *b))
                elif inside[b] and not inside[a]: come.append(cross(*a, *b))
            for a, b in zip(go, come if len(go) == 1 else come[1:] + come[:1]): link[a] = b
        loops = []
        while link:
            a = next(iter(link)); line = [a]
            while line[-1] in link: line.append(link.pop(line[-1]))
            q = resample(np.array([spot[k] for k in line]), max(24, int(len(line) * 1.6)))[:-1]
            for _ in range(3): q = q - s.slope(q) * s.sdf(q)[:, None]
            m = q + np.stack([-(np.roll(q, -1, 0) - q)[:, 1], (np.roll(q, -1, 0) - q)[:, 0]], 1) * .3; loops.append(q if s.sdf(m).mean() < 0 else q[::-1])
        return sorted(loops, key=len, reverse=True)

    def inset(s, q, k):
        for i in range(9):
            q = q - s.slope(q) * (s.sdf(q) + k)[:, None] * .8
            if len(q) > 150 and i < 8: q = q * .5 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * .25      # keeps the line free of folds
        return q


def few(q, tol):
    """The corners of a closed line that matter."""
    n = len(q); keep = {0, int(np.argmax(np.linalg.norm(q - q[0], axis=1)))}
    def cut(a, b):
        ids = np.arange(a + 1, b); p, e = q[a % n], q[b % n] - q[a % n]; l = max(np.linalg.norm(e), 1e-9)
        if not len(ids): return
        d = np.abs(e[0] * (q[ids % n][:, 1] - p[1]) - e[1] * (q[ids % n][:, 0] - p[0])) / l; k = int(np.argmax(d))
        if d[k] > tol or l > 1.3: keep.add(int(ids[k] % n)); cut(a, int(ids[k])); cut(int(ids[k]), b)
    a, b = sorted(keep); cut(a, b); cut(b, a + n); return sorted(keep)


def solid(flat, prof, d, tol=.013, shape=lambda p: p, step=.035):
    """A letter with depth. prof is a list of (inset, z) from the back to the front. Gives the front with the walls, and the back plate."""
    prof = [np.array(q, float) for q in prof]; v, f, seams, rows = [], [], [], []
    if d: prof = list(resample(fillet(prof, .03, 5), 44))
    loops = [q if d else q[few(q, tol)] for q in flat.loops]
    for q in loops:
        m = len(q); own = []
        for inset, z in prof: p = flat.inset(q, inset); own.append(len(v)); v += [(x, y, z) for x, y in p]
        rows.append((own, m))
        for a, b in zip(own, own[1:]): f += [(a + i, a + (i + 1) % m, b + (i + 1) % m, b + i) for i in range(m)]
        if not d:
            cuts = {0}; run = 0
            for i in range(m):
                run += np.linalg.norm(q[(i + 1) % m] - q[i])
                if run > 2.3 and i < m - 2: cuts.add(i + 1); run = 0
            seams += [(a + i, b + i) for a, b in zip(own, own[1:]) for i in cuts]; seams += [(own[-1] + i, own[-1] + (i + 1) % m) for i in range(m)]
    back, front = [cap(flat, [(np.array(v)[own[k]:own[k] + m], own[k]) for own, m in rows], prof[k], v, d, step) for k in (0, -1)]
    f += front; v = shape(np.array(v, float)); g = Geo(v, f, seams); bg = Geo(v, [q[::-1] for q in back]); used = sorted({i for q in bg.f for i in q}); at = {i: j for j, i in enumerate(used)}; bg = Geo(v[used], [tuple(at[i] for i in q) for q in bg.f])
    used = sorted({i for q in g.f for i in q}); at = {i: j for j, i in enumerate(used)}; return Geo(v[used], [tuple(at[i] for i in q) for q in g.f], [(at[a], at[b]) for a, b in g.seams]), bg


def cap(flat, loops, prof, v, d, step):
    """The flat plate inside the outlines, facing the viewer. New points go to the end of v."""
    pts, ids, edges = [], [], []
    for q, first in loops: n = len(pts); m = len(q); pts += [tuple(p[:2]) for p in q]; ids += list(range(first, first + m)); edges += [(n + i, n + (i + 1) % m) for i in range(m)]
    if d:
        a = np.array(pts); lo, hi = a.min(0), a.max(0); X, Y = np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step)); g = np.stack([X.ravel(), Y.ravel()], 1); g = g[flat.sdf(g) < -prof[0] - step * .5]
        for x, y in g: ids.append(len(v)); v.append((x, y, prof[1])); pts.append((x, y))
    o = delaunay_2d_cdt([Vector(p) for p in pts], edges, [], 0, 1e-6); q = np.array([p[:] for p in o[0]]); back = [k[0] if k else 0 for k in o[3]]; t = np.array(o[2]); mid = q[t].mean(1); good = flat.sdf(mid) < -prof[0] * .92
    out = []
    for t, k in zip(t, good):
        if k: a, b, c = q[t]; t = t if np.cross(b - a, c - a) > 0 else t[::-1]; out.append(tuple(ids[back[i]] for i in t))
    return out


# ------------------------------------------------------------------ the four letters. The origin of each is the middle of its foot

B = Flat(([(-.60, .30), (-.66, 1.2), (-.62, 2.1), (-.52, 2.82)], [.32, .30, .30, .32]),
         ([(-.52, 2.80), (.02, 2.84), (.52, 2.58), (.56, 2.14), (.14, 1.82), (-.58, 1.66)], [.30, .28, .28, .27, .27, .28]),
         ([(-.60, 1.62), (.20, 1.64), (.80, 1.28), (.86, .72), (.40, .34), (-.56, .30)], [.27, .28, .31, .33, .32, .30]))
_t = np.linspace(0, TAU, 25); _r = 1 + .05 * np.sin(2 * _t + .5) + .03 * np.sin(3 * _t)
O = Flat(([(.80 * r * math.cos(t) - .06 * math.sin(t), 1.18 + .87 * r * math.sin(t)) for t, r in zip(_t, _r)], [.29, .28, .31, .33, .30, .29]))
S = Flat(([(.66, 1.84), (.40, 2.18), (-.08, 2.24), (-.50, 1.98), (-.46, 1.56), (.02, 1.28), (.52, .98), (.58, .56), (.18, .28), (-.34, .30), (-.66, .58)], [.23, .27, .28, .28, .28, .29, .29, .29, .28, .27, .24]))
s_ = Flat(([(.52, 1.74), (.20, 1.93), (-.24, 1.88), (-.50, 1.56), (-.28, 1.22), (.18, 1.02), (.52, .72), (.38, .34), (-.02, .22), (-.38, .26), (-.62, .44)], [.17, .215, .225, .225, .225, .23, .23, .23, .225, .215, .17]))
FLAT = dict(B=B, O=O, S=S, s=s_); NAMES = list(FLAT); UP = 1.18; TALL = dict(B=3.12, O=2.36, S=2.52, s=2.14)
PROF = {
    "B": ([(.10, -.47), (.02, -.50), (0, -.45), (0, .44), (.02, .50), (.075, .50), (.095, .44), (.105, .13)], [(.03, -.49), (0, -.43), (0, .46), (.05, .51), (.10, .44), (.105, .13)]),
    "O": ([(.12, -.42), (.03, -.41), (0, -.34), (0, .34), (.03, .42), (.13, .45)], [(.08, -.42), (0, -.34), (0, .33), (.045, .42), (.14, .45)]),
    "S": ([(.10, -.36), (.01, -.37), (0, -.33), (0, .20), (.03, .30), (.08, .37), (.15, .415), (.20, .425)], [(.02, -.36), (0, -.30), (0, .20), (.05, .33), (.17, .42)]),
    "s": ([(.06, -.32), (.012, -.33), (0, -.31), (0, .31), (.015, .335), (.07, .335)], [(.02, -.33), (0, -.30), (0, .30), (.03, .335)])}


def old(name):
    """What the years did to a letter: the same for the detailed and the light form."""
    k = NAMES.index(name)
    def fn(v):
        x, y, z = v.T; h = TALL[name]; o = np.stack([x, y, z], 1); u = y / h
        o[:, 0] += .035 * np.sin(u * 5 + k) * h * .3; o[:, 2] += .10 * (u - .5) ** 2 * (1 if k % 2 else -1) + .03 * np.sin(x * 2 + k)
        if name == "B":      # a blow on the forehead, and one on the belly
            for c, r, a in (((.62, 2.52, .5), .42, .16), ((.98, .95, .1), .36, .13), ((-.98, 1.9, .2), .5, .09)): c = np.array(c); w = gauss(np.linalg.norm(v - c, axis=1) / r); o -= unit(c - np.array([0, 1.5, 0]))[None] * (a * w)[:, None]
        if name == "s": o[:, 0] += .07 * (u - .5) * h; o = o + np.stack([0 * x, 0 * x, .07 * np.sin(y * 2.4)], 1)
        return o
    return fn


def body(name, d):
    main, back = solid(FLAT[name], PROF[name][0 if d else 1], d, shape=lambda v: v)
    if d:
        for g in (main, back): dress(name, g)
    for g in (main, back): g.v = old(name)(g.v)
    return main, back


def dress(name, g):
    """The fine shapes, and what the paint has to know: r the inner side, g metres along the stroke, b metres across, a wear."""
    p = g.v; f, along, side = FLAT[name].near(p[:, :2]); z = p[:, 2].copy(); n = normals(g); inner = np.zeros(len(p)); push_ = np.zeros(len(p)); wear = np.zeros(len(p))
    if name == "B":
        inner = ((f < -.085) & (z < .47) & (z > 0)).astype(float); push_ += .018 * fbm(p, 1.7, 3, 3) + .010 * noise(p, 4.5, 8); push_ -= .012 * gauss((z - .30) / .018) * (f > -.02) + .012 * gauss((z + .30) / .018) * (f > -.02)
    if name == "O":
        a = np.arctan2(p[:, 0], p[:, 1] - 1.18) / TAU * 11; cut = np.abs((a + .06 * np.sin(z * 4)) % 1 - .5) * 2; k = np.floor(a) % 11; lift = np.sin(k * 7.3) * .022; push_ += lift * smoothstep(.98, .93, cut) - .050 * smoothstep(.955, .995, cut) + .010 * noise(np.stack([a * 9, f * 16, z * 1.2], 1), 1.5, 2); wear = smoothstep(.80, .99, cut)
        crack = np.abs(noise(np.stack([a * 5, f * 1.5, z], 1), 1.1, 9)); push_ -= .022 * smoothstep(.05, .0, crack) * (noise(p, .8, 4) > .1)
    if name == "S":
        push_ += .012 * fbm(p, 2.0, 2, 5) - .016 * gauss((f + .055) / .010) * (z > .2)
    if name == "s":
        ply = np.abs(((z + .33) / .66 * 5) % 1 - .5) * 2; push_ += (.008 - .020 * smoothstep(.88, 1.0, ply)) * (f > -.012) + .006 * noise(p * [1, 1, 6], 5, 3); inner = (f > -.012).astype(float); push_ -= .035 * smoothstep(.13, .0, np.abs(along - 3.45 - .10 * np.sin(side * 14))) ** 6 * (z > .3)
    g.v = p + n * push_[:, None]; Soft.paint[id(g)] = np.stack([inner, along, side, wear], 1)


def on(name, x, y, z): return old(name)(np.array([[x, y, z]], float))[0]


def stroke_at(name, line, t):
    q = FLAT[name].lines[line]; i = t * (len(q) - 1); k = min(int(i), len(q) - 2); p = q[k] + (q[k + 1] - q[k]) * (i - k); e = unit(q[k + 1] - q[k]); return p, e


BULBS = [(0, t) for t in (.12, .31, .50, .69, .90)] + [(1, t) for t in (.23, .42, .60, .80)] + [(2, t) for t in (.20, .37, .53, .69, .87)]


def bulbs(d):
    out = []
    for l, t in BULBS: p, _ = stroke_at("B", l, t); c = on("B", *p, .13); r = .105; out.append(lathe([(r * .55, -.02), (r * .8, .04), (r, .12), (r * .75, .20), (0, .245)] if not d else [(.06, -.03), (.06, .02)] + [(r * math.sin(a), .13 - r * 1.1 * math.cos(a)) for a in np.linspace(.62, math.pi, 14)], HI(d, 28, 6)).rot("x", 90).scale(1, 1 / UP, 1).move(*c))
    return join(*out)


def bulb_phase(q):
    q = np.array(q) / [1, UP, 1]; p = np.array([on("B", *stroke_at("B", l, t)[0], .13) for l, t in BULBS]); return (1 + int(np.argmin(np.linalg.norm(p[:, :2] - q[:2], axis=1)))) / 16


def sockets(): return join(*[lathe([(.10, -.01), (.13, .0), (.125, .035), (.075, .045), (.07, .01)], 26).rot("x", 90).move(*on("B", *stroke_at("B", l, t)[0], .13)) for l, t in BULBS])


def rivets(name, z, gap, r=.03, inset=0.0):
    """Round heads along the outline, on the wall (z given) or on the front."""
    out = []
    for q in FLAT[name].loops:
        q = np.vstack([q, q[:1]]); l = np.linalg.norm(np.diff(q, axis=0), axis=1).sum(); p = resample(q, max(4, int(l / gap)))[:-1]; n = FLAT[name].slope(p)
        for a, b in zip(p, n):
            c = on(name, *a, z); g = lathe([(r, -.01), (r, .006), (r * .7, .022), (0, .028)], 12).rot("x", 90).rot("y", math.degrees(math.atan2(b[0], 0.0001 + 0 * b[1])) if abs(b[0]) > 9 else 0)
            m = np.stack([unit(np.cross([b[0], b[1], 0], [0, 0, 1])), [0, 0, 1], [b[0], b[1], 0]], 1); out.append(Geo(g.v @ m.T + c, g.f))
    return join(*out)


def strap(name, line, t, d, wide=.17, thick=.028, deep=.45):
    """An iron band around a stroke."""
    p, e = stroke_at(name, line, t); w = FLAT[name]; side = np.array([-e[1], e[0]]); r = -w.sdf(p[None])[0] + thick; c = [(-r, -deep - thick), (r, -deep - thick), (r, deep + thick), (-r, deep + thick)]
    ring = fillet([np.array(q) for q in c], .07, HI(d, 6, 1), closed=True); v, f = [], []; m = len(ring); us = np.array([-wide / 2, wide / 2]) if not d else np.r_[-wide / 2, np.linspace(-wide / 2 + .012, wide / 2 - .012, 8), wide / 2]; lift = np.zeros(len(us)) if not d else np.r_[-.02, .004 * np.sin(np.linspace(0, 9, 8)), -.02]
    for u, h in zip(us, lift):
        for a, z in ring: k = 1 + h / r; q = p + e * u + side * a * k; v.append((*q, z * k))
    for i in range(len(us) - 1): f += [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for k in range(m)]
    g = Geo(old(name)(np.array(v)), f, [] if d else [(0, m)]); q = g.f[0]; c0 = old(name)(np.array([[*p, 0]]))[0]; out = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]) @ (g.v[q[0]] - c0); return g if out > 0 else g.flip()


def nails(name, line, t, z=.485):
    p, e = stroke_at(name, line, t); side = np.array([-e[1], e[0]]); return join(*[lathe([(.034, -.01), (.034, .010), (.02, .026), (0, .03)], 14).rot("x", 90).move(*on(name, *(p + side * u), z)) for u in (-.17, .17)])


def neon(d):
    q = FLAT["S"].lines[0]; q = q[10:-10]; p = resample(q, HI(d, 160, 21)); z = np.full(len(p), .50); z[[0, -1]] = .40; return sweep(old("S")(np.c_[p, z]), .062, HI(d, 20, 6), up=(0, 0, 1))


def clips(): return join(*[sweep(old("S")(np.array([[*(p + np.array([-e[1], e[0]]) * u), z] for u, z in ((-.12, .40), (-.085, .50), (0, .575), (.085, .50), (.12, .40))])), .018, 8, up=(0, 0, 1)) for p, e in [stroke_at("S", 0, t) for t in (.1, .3, .5, .7, .9)]])


def rope(d):
    """Turns of rope around the waist of the little s."""
    out = []
    for k, t in enumerate((.80, .835) if d else (.818,)):
        p, e = stroke_at("s", 0, t); side = np.array([-e[1], e[0]]); r = .285; ring = fillet([np.array(q) for q in ((-r, -.37), (r, -.37), (r, .37), (-r, .37))], .10, HI(d, 8, 1), closed=True); ring = np.vstack([ring, ring[:1]])
        if d: ring = resample(ring, 160)
        path = old("s")(np.array([[*(p + side * a + e * (.03 * math.sin(i / len(ring) * TAU + k) if d else 0)), z] for i, (a, z) in enumerate(ring)])); g = sweep(path, .046 if d else .085, HI(d, 18, 5), caps=False, up=(0, 0, 1), shape=(lambda a: 1) if d else (lambda a: .55 + .45 * abs(math.sin(a)) if False else 1))
        if d: a = np.tile(np.arange(18) / 18 * TAU, len(path)); l = np.repeat(np.linspace(0, 1, len(path)), 18); g = push(g, .010 * np.abs(np.sin(a * 1.5 + l * 90)) - .006)
        elif True: g = g
        out.append(g)
    if d: out.append(sweep(old("s")(np.array([[-.10, .30, .40], [.0, .24, .47], [.12, .16, .43], [.24, .16, .42], [.34, .24, .40]])), [.05, .075, .055, .045, .03], 14, up=(0, 0, 1)))
    return join(*out)


def patch(d):
    q = rounded(.40, .26, .05, HI(d, 8, 1)); g = prism(q, .03).rot("z", 16)
    if d: g = subdivide(bevel(g, .008, 2), 1, False)
    return g.move(*(on("s", -.02, 1.90, .345)))


def patch_bolts(): return join(*[lathe([(.028, 0), (.028, .012), (0, .024)], 10).rot("x", 90).move(x, y, 0).rot("z", 16).move(*on("s", -.02, 1.90, .36)) for x in (-.15, .15) for y in (-.08, .08)])


def rounded(w, h, r, steps): return fillet([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, steps, closed=True)


def rails(name, d):
    """Iron on the back: a rail with bolts, and the torn hanger that held the letter on its wall."""
    f = FLAT[name]; back = PROF[name][0][0][1]; h = TALL[name]; out = []
    for y in dict(B=(.32, 1.66), O=(.42, 1.96), S=(.28, 1.26, 2.24), s=(.26, 1.90))[name]:
        x = np.linspace(-1.3, 1.3, 200); on_ = f.sdf(np.stack([x, x * 0 + y], 1)) < -.05; x = x[on_]; a, b = x.min(), x.max(); g = box(b - a, .15, .05); g = subdivide(bevel(g, .012, 2), 2, False) if d else g; c = on(name, (a + b) / 2, y, back - .035); out.append(g.move(*c))
        if d: out += [lathe([(.045, 0), (.045, .03), (.02, .04), (0, .04)], 6).rot("x", -90).move(*on(name, q, y, back - .055)) for q in (a + .1, b - .1)]
    return join(*out)


# ------------------------------------------------------------------ stalks, cables, eyes, nose

CHAIN = 5     # joints in every stalk and cable


def tube(path, r, d, kind):
    """In the bake a tube is straight, so its weave and its rings lie well. In a picture it follows the path."""
    n = HI(d, 200, 17); p = spline(path, n); g = sweep(p, r, HI(d, 26, 6), up=(.3, .1, 1)); m = 26
    if d:
        l = np.repeat(np.linspace(0, 1, n), m) * np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); a = np.tile(np.arange(m) / m * TAU, n)
        amt = {"neck": .012 * np.abs(np.sin(l * 42)) - .004, "cloth": .006 * np.sin(l * 95 + a * 3) * np.sin(l * 95 - a * 3)}[kind]; g = push(g, amt); c = np.sign(np.sin(l * 26 + a)) * .5 + .5; Soft.paint[id(g)] = np.stack([c, l, a, l * 0], 1)
    return g


def chain_skin(name, length):
    def fn(q): u = np.clip(q[1] / length, 0, 1) * (CHAIN - 1); i = min(int(u), CHAIN - 2); t = u - i; t = t * t * (3 - 2 * t); return [(f"{name}{i}", 1 - t), (f"{name}{i + 1}", t)] if t < .5 else [(f"{name}{i + 1}", t), (f"{name}{i}", 1 - t)]
    return fn


ER = .50


def eyeball(d):
    g = lathe([(ER * math.sin(t), ER * math.cos(t)) for t in np.linspace(1.9, 0, HI(d, 70, 9))[:-1]] + [(0, ER)], HI(d, 140, 20)).rot("x", 90)
    if d: q = g.v / ER; t = np.arccos(np.clip(q[:, 2], -1, 1)); shine = np.maximum(smoothstep(.135, .11, np.hypot(q[:, 0] + .16, q[:, 1] - .20)), .7 * smoothstep(.06, .045, np.hypot(q[:, 0] - .15, q[:, 1] + .16))); Soft.paint[id(g)] = np.stack([t, shine, np.arctan2(q[:, 1], q[:, 0]), t * 0], 1)
    return g


def shade(up, d):
    """Half of the lamp shade: a piece of a ball that turns around the eye, with a rolled lip. This is the eyelid. At rest it is half open."""
    n, m = HI(d, 90, 15), HI(d, 60, 5); R = ER + .045; a0, a1 = (30, 142) if up else (-38, -142); v, f = [], []
    row = [(R - .035, a0)] + [(R + (.030 * math.exp(-((a - a0) / 5) ** 2) if d else .022 * (i == 0)), a) for i, a in enumerate(np.linspace(a0, a1, m))]
    for r, a in row:
        for b in np.linspace(-84, 84, n):
            A, C = math.radians(a), math.radians(b); rr = r - (.012 * math.exp(-((a - (a0 + (a1 - a0) * .55)) / 3) ** 2) if d else 0); v.append((rr * math.sin(C), rr * math.cos(C) * math.sin(A), rr * math.cos(C) * math.cos(A)))
    for i in range(len(row) - 1): f += [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for k in range(n - 1)]
    g = Geo(v, f, [(k, k + 1) for k in range(n - 1)] if not d else []); g = g if up else g.flip()
    if d: r = np.repeat(np.arange(len(row)), n) / len(row); Soft.paint[id(g)] = np.stack([r * 0, r * 9, r * 0, smoothstep(.05, 0, r)], 1)
    return g


def socket(d):
    """The cup behind the eye, and the hinge knobs at its sides."""
    R = ER + .02; prof = [(.085, -.70), (.12, -.66), (.12, -.56), (.17, -.50), (.30, -.36), (R + .01, -.13), (R + .03, -.10), (R - .01, -.08)] if d else [(.09, -.68), (.13, -.55), (.30, -.36), (R + .02, -.10)]
    prof = [(0, prof[0][1])] + prof; k = ER / .4; prof = [(a if a > ER * .9 else a * k, b * k if b < -.2 else b) for a, b in prof]
    g = lathe(fillet(prof, .02, 4) if d else prof, HI(d, 90, 16)).rot("x", 90); return join(g, *[lathe([(.085, 0), (.085, .05), (.05, .075), (0, .08)], HI(d, 24, 6)).rot("z", -90 * k).move(k * (R + .015), 0, 0) for k in (-1, 1)])


def nose(d):
    r = .36; g = lathe([(r * math.sin(t) * (1 - .10 * smoothstep(1.9, 3.1, t)), -r * math.cos(t)) for t in np.linspace(.42, math.pi, HI(d, 60, 9))[:-1]] + [(0, r)], HI(d, 100, 16)); return push(g, .010 * gauss((g.v[:, 1] - .02) / .02) + .004 * noise(g.v, 9, 2)) if d else g


def nose_cap(d): return lathe([(0, -.49), (.09, -.49), (.15, -.46), (.15, -.39), (.17, -.38), (.17, -.30), (.13, -.27)] if d else [(0, -.49), (.11, -.48), (.17, -.38), (.16, -.28)], HI(d, 40, 8))


# ------------------------------------------------------------------ swords, gloves, umbrella, bandage, floe

BLADE = 2.75


def blade(d):
    """Broad, a little curved, with a round tip. The grip is at the origin, the blade goes up."""
    n = HI(d, 260, 11); t = np.linspace(0, 1, n) if d else np.array([0, .12, .26, .40, .54, .68, .80, .89, .95, .985, 1]); y = .34 + BLADE * t; w = np.interp(t, [0, .1, .55, .82, .90, 1], [.15, .165, .215, .24, .235, .235]) * np.sqrt(np.clip(1 - (np.maximum(t - .90, 0) / .1015) ** 2, 0, 1)); bend = .30 * t ** 2; v, f = [], []
    sec = [(-1, 0), (-.72, 1), (.10, 1), (.52, 1.0), (1, 0), (.52, -1.0), (.10, -1), (-.72, -1)]
    if d: a = resample(np.array(sec + sec[:1], float), 65)[:-1]; sec = a.tolist()
    m = len(sec); nick = lambda q: sum(a * np.exp(-((q - c) / .011) ** 2) for c, a in ((.24, .045), (.37, .03), (.58, .055), (.71, .03)))
    for q, h, ww, b in zip(t, y, w, bend):
        for u, z in sec: x = u * ww; x -= nick(q) * (u > .9); groove = .016 * math.exp(-((u + .32) / .13) ** 2) * (q > .06) * (q < .74) if d else 0; v.append((x + b, h, z * (.055 * min(1, ww / .12) - groove)))
    for i in range(n - 1): f += [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for k in range(m)]
    f += [tuple(range(m))[::-1], tuple((n - 1) * m + k for k in range(m))]; g = Geo(v, f, [] if d else [(i * m + k, (i + 1) * m + k) for i in range(n - 1) for k in (0, 4)] + [(k, (k + 1) % m) for k in range(m)]); vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f); g = g if vol > 0 else g.flip()
    if d: g = push(g, .004 * fbm(g.v, 5, 3, 4)); Soft.paint[id(g)] = np.stack([smoothstep(.55, .95, np.tile([u for u, _ in sec], n)), np.repeat(t, m), np.tile([u for u, _ in sec], n), t.repeat(m) * 0], 1)
    return g


def hilt(d):
    s = HI(d, 24, 6); g = lathe([(.0, -.46), (.10, -.44), (.125, -.36), (.09, -.29), (.055, -.27), (.055, .22), (.08, .24)], s)
    guard = sweep(fillet([(-.40, .20, 0), (-.30, .30, 0), (0, .28, 0), (.30, .30, 0), (.44, .44, 0)], .1, HI(d, 8, 1)), .062, HI(d, 18, 5), up=(0, 0, 1)); bow = sweep(spline([(.40, .36, 0), (.50, .06, 0), (.36, -.28, 0), (.06, -.38, 0)], HI(d, 60, 5)), HI(d, .042, .048), HI(d, 16, 4), up=(0, 0, 1)); return join(g, guard, bow)


def glove(d):
    """A fist in a leather work glove, around the grip, with a cuff toward the arm (-z)."""
    parts = [ball(.20, 28, 14).scale(1.0, .95, .95).move(0, -.02, -.10)] + [sweep(spline([(.17, y, -.10), (.20, y, .06), (.10, y - .01, .17), (-.08, y - .01, .16), (-.13, y, .06)], 20), [.085] * 12 + [.08] * 5 + [.075, .065, .045], 18, up=(0, 1, 0)) for y in (.135, .035, -.065, -.160)] + [sweep(spline([(-.10, .02, -.18), (-.20, .12, -.04), (-.12, .19, .10), (.04, .20, .17)], 20), [.09] * 14 + [.085, .08, .075, .07, .06, .045], 18, up=(0, 1, 0))]
    cuff = lathe([(.13, 0), (.19, .05), (.235, .24), (.25, .27), (.23, .29), (.19, .27), (.12, .06)], 40).rot("x", -90).move(0, -.02, -.20)
    if d: g = melt(parts, .014, 5); return join(g, cuff)
    return join(reduce(melt(parts, .03, 4), 130), lathe([(.13, 0), (.22, .14), (.25, .28), (.14, .22)], 7).rot("x", -90).move(0, -.02, -.20))


def glove_tint(g): Soft.paint[id(g)] = np.stack([smoothstep(-.17, -.24, g.v[:, 2]), g.v[:, 1], g.v[:, 0], g.v[:, 0] * 0], 1); return g


def canopy(d):
    n = 8; k = HI(d, 12, 1); m = n * k; rows = HI(d, 26, 4); v = [(0, .34, 0)]; f = []
    for i in range(1, rows + 1):
        u = i / rows
        for j in range(m): a = j / m * TAU; q = abs((j / k) % 1 - .5) * 2; r = .62 * math.sin(u * 1.32) * (1 - .10 * u * (1 - q ** 2)); v.append((r * math.sin(a), .34 - .40 * (1 - math.cos(u * 1.32)) * (1 + .12 * (1 - q ** 2) * -1) - .0, r * math.cos(a)))
    f += [(0, 1 + j, 1 + (j + 1) % m) for j in range(m)]
    for i in range(rows - 1): f += [(1 + i * m + j, 1 + (i + 1) * m + j, 1 + (i + 1) * m + (j + 1) % m, 1 + i * m + (j + 1) % m) for j in range(m)]
    top = Geo(v, f); under = top.move(0, -.02, 0).flip()
    if d:
        for g in (top, under): a = np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU * 8; Soft.paint[id(g)] = np.stack([(np.floor(a + 8) % 2), a, a * 0, a * 0], 1)
    return top, under


def umbrella_stick(d): return join(sweep([(0, -.62, 0), (0, .37, 0)], .022, HI(d, 12, 4), up=(0, 0, 1)), sweep(spline([(0, -.60, 0), (0, -.72, .02), (0, -.76, .09), (0, -.70, .14)], HI(d, 16, 4)), .034, HI(d, 12, 4), up=(1, 0, 0)))


def bandage(d):
    g = lathe([(.10, -.17), (.150, -.14), (.165, 0), (.150, .13), (.10, .17)] if d else [(.105, -.15), (.165, 0), (.105, .15)], HI(d, 60, 7)); ear = lambda k: prism(rounded(.26, .10, .03, HI(d, 4, 0)), .025).rot("z", 32 * k).move(.17, .06 * k, .10)
    if d: y, a = g.v[:, 1], np.arctan2(g.v[:, 0], g.v[:, 2]); g = push(g, .012 * np.abs(np.sin(y * 26 + a * 1.1)))
    return join(g, ear(1), ear(-1))


FLOE = [(-4.75, .55), (-4.2, 1.35), (-3.1, 1.75), (-1.6, 1.55), (-.3, 1.95), (1.4, 1.60), (2.7, 1.85), (4.0, 1.35), (4.7, .55), (4.45, -.5), (3.6, -1.2), (1.9, -1.35), (.2, -1.6), (-1.7, -1.3), (-3.3, -1.45), (-4.5, -.65)]      # x, z


def floe(d):
    o = np.array(FLOE)[::-1]; o = resample(np.vstack([o, o[:1]]), 321)[:-1] if d else o; m = len(o); v, f = [], []; prof = [(.80, 0), (.95, -.03), (1, -.16), (.97, -.42), (.80, -.74), (.52, -1.10), (.24, -1.42)]
    if not d: prof = [(.90, 0), (1, -.14), (.96, -.44), (.66, -.92), (.24, -1.42)]
    else: q = np.array(prof); prof = np.stack([np.interp(np.linspace(0, 6, 60), np.arange(7), q[:, k]) for k in (0, 1)], 1)
    for k, y in prof:
        for x, z in o: a = math.atan2(z * 2.4, x); v.append((x * k, y * (1 + .30 * math.sin(a * 5 + 1) + .15 * math.sin(a * 11)) if y < -.2 else y, z * k))
    n = len(prof)
    for i in range(n - 1): f += [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m) for j in range(m)]
    c = len(v); low = c + 1
    if d:
        for i in range(1, 24): v += [(x * .80 * (1 - i / 24), 0, z * .80 * (1 - i / 24)) for x, z in o]
        ring = [0] + [c + (i - 1) * m for i in range(1, 24)]; f += [(b + j, a + j, a + (j + 1) % m, b + (j + 1) % m) for a, b in zip(ring, ring[1:]) for j in range(m)]; c = len(v); v.append((0, 0, 0)); f += [(c, ring[-1] + j, ring[-1] + (j + 1) % m) for j in range(m)]
    else: f.append(tuple(range(m)))
    v.append((0, -1.5, 0)); low = len(v) - 1; f += [(low, (n - 1) * m + (j + 1) % m, (n - 1) * m + j) for j in range(m)]
    g = Geo(v, f, [] if d else [(i, (i + 1) % m) for i in range(m)] + [(i * m + j, (i + 1) * m + j) for i in range(n - 1) for j in (0, 5, 10)] + [((n - 2) * m + j, (n - 2) * m + (j + 1) % m) for j in range(m)]); vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f); g = g if vol > 0 else g.flip()
    if d:
        q = g.v; top = smoothstep(-.10, -.01, q[:, 1]); seeds = np.random.RandomState(3).uniform([-5, -1.6, -2], [5, 0, 2], (90, 3)); a, b, _ = cells(q * [1, 1.4, 1], seeds); g.v = q + normals(g) * smoothstep(-1.62, -1.2, q[:, 1])[:, None] * ((1 - top) * (.10 * smoothstep(.0, .4, b - a) - .05 + .02 * noise(q, 4, 1)) + top * (.05 * fbm(q, 1.1, 3, 2)))[:, None]; Soft.paint[id(g)] = np.stack([top, smoothstep(.10, 0, b - a), top * 0, top * 0], 1)
    return g


def lump(k, d):
    """The block of ice in which a sword sticks. One at each end."""
    r = np.random.RandomState(9 + k); g = ico(1, HI(d, 5, 1)); q = g.v; v = q * [.50, .46, .42]; n = unit(r.normal(size=(9, 3)))
    for w in n: h = v @ w; lim = .30 + .10 * r.rand(); v = v - w * np.maximum(h - lim, 0)[:, None]
    g = Geo(v, g.f).move(k * 4.05, .06, .95)
    if d: Soft.paint[id(g)] = np.stack([smoothstep(.22, .42, g.v[:, 1]) * .8, q[:, 0] * 0, q[:, 0] * 0, q[:, 0] * 0], 1)
    return g


# ------------------------------------------------------------------ studio with soft bones

KEEP = []       # so that no two shapes ever share an id
BONES = []      # name, place. All bones are children of the body: the game puts each one where it wants it


class Soft(Studio):
    paint = {}

    def _his(s):
        new = not hasattr(s, "hio"); out = super()._his()
        if new:
            for o, h in zip(out, s.his):
                c = Soft.paint.get(id(h[0])); c = np.zeros((len(o.data.vertices), 4)) if c is None else c
                a = o.data.attributes.new("tint", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.ascontiguousarray(c, np.float32).ravel())
        return out

    def add(s, geo, mat, skin="body", light=None, cage=.03, dens=1.0):
        s.hi(geo, mat)
        if light is not None: s.lo(light, mat, cage=cage, dens=dens); s.los[-1].skin = skin

    def save(s, name, light, quality=(66, 70), pictures=True):
        me = light.data; part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part)
        uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        nr = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get("vector", nr); nr = nr.reshape(-1, 3); me.calc_loop_triangles(); names = [b[0] for b in BONES]; vs, seen, tris, cache = [], {}, [], {}
        lv = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", lv)
        for t in me.loop_triangles:
            k = part[t.polygon_index]; p = s.los[k]; off = s.place[p.model]; ids = []
            for l in t.loops:
                key = (int(lv[l]), *np.round(nr[l], 2), *np.round(uv[l], 5), k)
                if key not in seen:
                    if (int(lv[l]), k) not in cache: q = co[lv[l]] - off; cache[int(lv[l]), k] = (q, p.skin(q) if callable(p.skin) else [(p.skin, 1.0)])
                    q, sk = cache[int(lv[l]), k]; seen[key] = len(vs); w = [(names.index(b), x) for b, x in sk][:4]; w += [(0, 0)] * (4 - len(w)); vs.append((*q, *nr[l], *uv[l], *Surface.all[p.mat].code(q), *[i for i, _ in w], *[x for _, x in w]))
                ids.append(seen[key])
            if len(set(ids)) == 3: tris.append(ids)
        # The right sword is the left one again, with its own bone and its own glint.
        a, b = names.index("swordL"), names.index("swordR"); twin = {}
        for t in list(tris):
            if vs[t[0]][12] != a: continue
            for i in t:
                if i not in twin: q = list(vs[i]); q[12] = b; q[11] = .65 if q[11] > .7 else q[11]; twin[i] = len(vs); vs.append(tuple(q))
            tris.append([twin[i] for i in t])
        vs = np.array(vs); lo, hi = vs[:, :3].min(0), vs[:, :3].max(0); w = vs[:, 16:20]; w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255); w[:, 0] += 255 - w.sum(1); order = {}
        for t in tris:
            for i in t: order.setdefault(i, len(order))
        inv = np.array(sorted(order, key=order.get)); vs, w = vs[inv], w[inv]; idx = np.array([[order[i] for i in t] for t in tris]); d8 = lambda x, m: studio.delta8(np.round(np.clip(x, -1, 1) * m))
        data = [studio.planes16(np.round((vs[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535)) for k in range(3)] + [studio.planes16(np.round(np.clip(vs[:, 6 + k], 0, 1) * 65535)) for k in range(2)]
        data += [d8(vs[:, 3 + k], 127) for k in range(3)] + [d8(vs[:, 8 + k], 255) for k in range(4)] + [studio.delta8(vs[:, 12 + k]) for k in range(4)] + [studio.delta8(w[:, k]) for k in range(4)] + [studio.planes16(idx.ravel())]
        head = {"verts": len(vs), "tris": [len(tris), 0, 0], "gap": False, "min": lo.round(5).tolist(), "max": hi.round(5).tolist(), "bones": [[n, np.round(p, 4).tolist(), None if n == "body" else "body"] for n, p in BONES]}
        h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); f = os.path.join(studio.MODELS, name + ".bin"); open(f, "wb").write(zlib.compress(struct.pack("<I", len(h)) + h + b"".join(data), 9)); say(name, len(tris), "triangles", len(vs), "points", round(os.path.getsize(f) / 1024, 1), "kB")
        if pictures:
            for k, q in zip(("color", "relief"), quality):
                m = (np.clip(s.maps[k], 0, 1) * 255 + .5).astype(np.uint8); small = studio.halve(m); small = small if k == "color" else studio.halve(small)      # low: the relief is only a quarter as wide
                for tag, im, qq in (("", m, q), ("-s", small, q + 8)):
                    tmp = f"/tmp/letters-{k}{tag}.png"; studio.save_png(tmp, im); f = os.path.join(studio.MODELS, f"letters-{k}{tag}.webp"); subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(qq), "-alpha_q", "60", "-exact", "-sharp_yuv", tmp, "-o", f], check=True); os.remove(tmp); say(os.path.basename(f), round(os.path.getsize(f) / 1024, 1), "kB")


# ------------------------------------------------------------------ surfaces

def tint(s, i):
    n = s.n.new("ShaderNodeAttribute"); n.attribute_name = "tint"; q = s.n.new("ShaderNodeSeparateColor"); s.l.new(n.outputs["Color"], q.inputs[0]); return n.outputs["Alpha"] if i == 3 else q.outputs[i]


def flags(s, metal=0, glow=0, phase=0, kind=0):
    """x metal, y glows, z a number for the running lights or the place on a blade, w kind: 0 plain, 0.25 bulb, 0.5 neon, 0.75 blade, 1 ice."""
    s.code = lambda q: tuple(v(q) if callable(v) else v for v in (metal, glow, phase, kind)); return s


def along(s, k=1.0, side=1.0, deep=1.0):
    """Coordinates that run with the stroke of a letter, for grain."""
    n = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.mul(tint(s, 1), k), n.inputs[0]); s.l.new(s.mul(tint(s, 2), side), n.inputs[1]); s.l.new(s.mul(s.axis(2), deep), n.inputs[2]); return n.outputs[0]


def painted(s, color, under, bare, chips=.5, dirt="#2b1a18", rough=.38, relief=.30, edge=.035):
    """Old paint: it chips at the edges down to the primer and to the material, streaks run down, dirt sits in the corners."""
    e = s.edge(edge); n = s.noise(9, 7, rough=.72); big = s.noise(1.3, 3); x = s.add(s.mul(e, .70), s.add(s.mul(s.sub(n, .5), 1.15), s.mul(s.sub(big, .5), .55))); chip = s.ramp(x, chips, chips + .05); prime = s.ramp(x, chips - .09, chips - .04)
    fade = s.noise(1.6, 4); c = s.mix(s.mul(s.ramp(fade, .35, .75), .30), color, s.mix(.5, color, "#f3e6cf")); c = s.mix(s.mul(prime, .85), c, under); c = s.mix(chip, c, bare)
    streak = s.mul(s.ramp(s.noise(2.6, 4, s.stretch(3.2, .30, 3.2)), .52, .74), .42); c = s.mix(streak, c, s.mix(.55, c, dirt)); cav = s.inv(s.cavity(.17, 1.2)); c = s.mix(s.mul(s.ramp(cav, .10, .85), .72), c, dirt)
    r = s.add(s.add(rough, s.mul(fade, .16)), s.add(s.mul(chip, .30), s.mul(cav, .25))); return s.finish(c, r, s.sub(s.mul(s.noise(14, 3), .25), s.mul(chip, .85)), relief, .014)


def surfaces():
    s = flags(Surface("tin")); i = tint(s, 0); painted(s, s.mix(i, "#d1301f", "#f2dfb6"), s.mix(i, "#e98a5a", "#c98d55"), s.mix(s.ramp(s.noise(5, 5), .4, .65), "#6b5a52", "#7a3a1e"), .50)
    s = flags(Surface("barrel")); v = along(s, 1.2, 9, 6); g = s.noise(3.2, 6, v, rough=.62); wood = s.mix(s.ramp(g, .32, .68), "#5c3a22", "#b07c48"); cut = tint(s, 3); painted(s, "#f0a818", "#b8862e", wood, .47, rough=.55, relief=.5)
    s.color = s.mix(s.mul(cut, .55), s.color, "#4a2c17"); s._in(s.bsdf.inputs["Base Color"], s.color)
    s = flags(Surface("enamel")); f = tint(s, 2); z = s.axis(2); line = s.mul(s.mul(s.ramp(s.math("ABSOLUTE", f), .185, .195), s.ramp(s.math("ABSOLUTE", f), .232, .222)), s.ramp(z, .22, .26)); painted(s, s.mix(line, s.mix(s.ramp(s.noise(1.2, 3), .3, .7), "#0c6650", "#118a68"), "#f0e3bd"), "#0b2d2a", "#3a2a26", .56, rough=.14, relief=.35)
    s = flags(Surface("board")); i = tint(s, 0); u = tint(s, 1); stripe = s.ramp(s.math("ABSOLUTE", tint(s, 2)), .150, .162); layer = s.ramp(s.math("SINE", s.mul(s.axis(2), 47.0)), -.3, .3); g = s.noise(3.5, 5, along(s, 1, 9, 12)); ply = s.mix(layer, s.mix(g, "#7d5531", "#a87b48"), s.mix(g, "#c39a62", "#dcb980"))
    painted(s, s.mix(i, s.mix(stripe, s.mix(s.ramp(s.noise(1.4, 3), .3, .7), "#1f63c0", "#3a86dc"), "#f6ead0"), ply), "#d8c096", "#9a7146", .50, rough=.5, relief=.4)
    p = mats.plain("backing", "#4b3a36", .8, vary=.6); flags(p)
    for name, col, dark, rough in (("iron", "#3b3c44", "#1a1719", .46), ("brass", "#d49a3c", "#5d3712", .32), ("neck", "#a9abb0", "#4c4a4e", .34)): flags(mats.steel(name, col, rough, (4, 5, 4), dark, scale=4), metal=.85)
    s = flags(Surface("blade"), metal=.9, phase=lambda q: float(np.clip((q[1] - .34) / BLADE, .02, 1)), kind=.75); w = tint(s, 0); g = s.noise(3, 4, s.stretch(3, .8, 3)); e = s.edge(.05); c = s.mix(s.ramp(g, .25, .75), "#262833", "#3b3f4d"); c = s.mix(s.mul(w, .75), c, "#b9c2d2"); c = s.mix(s.mul(e, .6), c, "#dfe6f2"); r_ = s.ramp(s.noise(4, 6, rough=.7), .60, .72); c = s.mix(s.mul(r_, .55), c, "#6b3a22"); s.finish(c, s.add(s.sub(.40, s.mul(w, .16)), s.mul(r_, .35)), g, .3, .012)
    s = flags(Surface("bulb"), glow=1, phase=bulb_phase, kind=.25); s.finish(s.mix(s.ramp(s.axis(2), .15, .36), "#a8662a", "#ffe9b8"), .08)
    s = flags(Surface("neon"), glow=1, kind=.5); s.finish("#ffb070", .12)
    s = flags(Surface("cloth")); t = tint(s, 0); g = s.noise(16, 4); c = s.mix(t, "#7a1f1a", "#e8d2a0"); c = s.mix(s.mul(s.ramp(g, .5, .7), .4), c, "#3a2420"); s.finish(c, .88, s.noise(40, 2), .4, .006)
    for name, col in (("shadeR", "#d1301f"), ("shadeG", "#0f7d60")): s = flags(Surface(name)); a = tint(s, 3); painted(s, s.mix(a, col, "#f0dcae"), "#d9a877", "#5d5552", .58, rough=.26, edge=.02)
    s = flags(Surface("eye")); t = tint(s, 0); a = tint(s, 1); turn = tint(s, 2); ray = s.noise(2.2, 3, None); c = s.mix(s.ramp(t, 1.5, .75), "#d8c39a", "#fffaf0"); iris = s.ramp(t, .60, .575); rays = s.ramp(s.math("SINE", s.mul(turn, 23.0)), -1, 1); c = s.mix(iris, c, s.mix(s.ramp(t, .30, .56), s.mix(s.mul(rays, .5), "#3fe0c8", "#b9fff0"), "#0a6f86")); c = s.mix(s.mul(iris, s.ramp(t, .51, .57)), c, "#06303d"); c = s.mix(s.ramp(t, .315, .290), c, "#0b0a12"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("rubber")); g = s.noise(3, 4); c = s.mix(s.ramp(g, .3, .7), "#b5121c", "#e8262b"); c = s.mix(s.mul(s.ramp(s.noise(12, 5, rough=.7), .60, .72), .35), c, "#ff8a78"); s.finish(c, s.add(.20, s.mul(g, .15)), s.noise(9, 2), .15, .01)
    s = flags(Surface("glove")); cu = tint(s, 0); g = s.cells(14, "DISTANCE_TO_EDGE", random=.9); n = s.noise(3, 5); e = s.edge(.03); c = s.mix(s.ramp(n, .3, .7), "#a8672c", "#d9954a"); c = s.mix(cu, c, "#efe0bd"); c = s.mix(s.mul(e, .5), c, "#f3cf95"); c = s.mix(s.mul(s.inv(s.cavity(.10)), .85), c, "#3a1f12"); s.finish(c, .68, s.add(s.mul(s.ramp(g, 0, .2), .5), n), .35, .012)
    s = flags(Surface("canopy")); t = tint(s, 0); s.finish(s.mix(s.mul(s.ramp(s.noise(5, 5), .4, .7), .25), s.mix(t, "#ff7a1c", "#fff1d2"), "#6b3a22"), .6, s.noise(30, 2), .2, .004)
    s = flags(Surface("gauze")); g = s.noise(18, 3); s.finish(s.mix(s.ramp(g, .3, .7), "#d9c9a8", "#fff8e6"), .92, g, .5, .008)
    p = mats.plain("rope", "#c79a5a", .9, vary=.5); flags(p)
    s = flags(Surface("ice"), kind=lambda q: 1.0); top = tint(s, 0); crack = tint(s, 1); y = s.axis(1); n = s.noise(1.6, 5, warp=.6); c = s.mix(s.ramp(y, -.2, -1.3), "#6fd0dc", "#1a6f9c"); c = s.mix(s.ramp(n, .35, .7), c, s.mix(.5, c, "#d8fbff")); c = s.mix(s.mul(crack, .55), c, "#effdff"); c = s.mix(top, c, s.mix(s.ramp(s.noise(2.5, 4), .3, .7), "#dfeaf4", "#fffaf0")); s.finish(c, s.add(s.add(.10, s.mul(n, .15)), s.mul(top, .65)), s.noise(5, 4), .4, .03)


# ------------------------------------------------------------------ all together

HOME = dict(B=(-3.05, 0, 0), O=(-.92, -.02, .12), S=(1.10, 0, -.05), s=(3.05, .02, .10)); LEAN = dict(B=2, O=-5, S=-4, s=-9)      # the resting place of every letter, and its lean in degrees
STALK = dict(eyeL=("B", (.35, 2.95, 0), 1.45), nose=("O", (.05, 2.25, .05), 1.15), eyeR=("S", (-.10, 2.45, 0), 1.50)); LINK = dict(linkA=1.9, linkB=1.7, linkC=1.7, armL=2.3, armR=2.3); THIN = dict(neck=.080, cloth=.085)


def turned(name, q): a = math.radians(LEAN[name]); x, y, z = q; y *= UP; h = HOME[name]; return np.array([x * math.cos(a) - y * math.sin(a) + h[0], x * math.sin(a) + y * math.cos(a) + h[1], z + h[2]])


def build():
    st = Soft("letters", 1024, ao=.20, margin=.0035); surfaces(); BONES.append(("body", (0, 0, 0))); spot = {}
    def go(model, apart, look=(0, 0, 0)): st.model(model, look if LOOK else apart)
    stand = lambda name, g: (lambda t: (Soft.paint.__setitem__(id(t), Soft.paint[id(g)]) if id(g) in Soft.paint else None, t)[1])(g.rot("z", LEAN[name])) if LOOK else g
    for k, name in enumerate(NAMES):
        h = TALL[name]; go(name, (k * 5, 0, 0), HOME[name])
        h *= UP
        for i in range(3): BONES.append((f"{name}{i}", (0, h * (.02 + .46 * i), 0)))
        def skin(q, name=name, h=h): u = float(np.clip((q[1] / h - .02) / .46, 0, 2)); i = min(int(u), 1); t = u - i; t = t * t * (3 - 2 * t); return sorted([(f"{name}{i}", 1 - t), (f"{name}{i + 1}", t)], key=lambda w: -w[1])
        def tall(g): t = Geo(g.v * [1, UP, 1], g.f, g.seams); (id(g) in Soft.paint) and Soft.paint.__setitem__(id(t), Soft.paint[id(g)]); KEEP.append(g); return t
        put = lambda g, mat, light=None, cage=.03, dens=1.0: st.add(stand(name, tall(g)), mat, skin, light and tall(light), cage, dens)
        (hm, hb), (lm, lb) = body(name, True), body(name, False); mat = dict(B="tin", O="barrel", S="enamel", s="board")[name]
        put(hm, mat, lm, .06, 1.0); put(hb, "backing" if name != "O" else mat, lb, .06, .5); put(rails(name, True), "iron", rails(name, False), .05, .6)
        if name == "B": put(bulbs(True), "bulb", bulbs(False), .03, 1.1); put(sockets(), "brass"); put(rivets("B", .30, .30), "iron"); put(rivets("B", -.30, .42), "iron")
        if name == "O":
            for t in (.06, .30, .57, .81): put(strap("O", 0, t, True), "iron", strap("O", 0, t, False), .04, .9); put(nails("O", 0, t), "iron")
        if name == "S": put(neon(True), "neon", neon(False), .03, .7); put(clips(), "brass"); put(rivets("S", -.05, .45), "brass")
        if name == "s": put(rope(True), "rope", rope(False), .09, 1.0); put(patch(True), "brass", patch(False), .03, 1.0); put(patch_bolts(), "iron")
    # Stalks and cables: straight in the bake, bent in the picture.
    bend = dict(eyeL=(.55, .15), nose=(-.12, .30), eyeR=(.10, .10))
    for k, (name, (owner, foot, length)) in enumerate(STALK.items()):
        go(name + "neck", (22 + k * 1.2, 0, 0)); a = turned(owner, foot); b = a + np.array([bend[name][0], length, bend[name][1]]); spot[name] = b; path = [a, a + (0, length * .35, 0), (a + b) / 2 + (bend[name][0] * .15, .12, 0), b] if LOOK else [(0, 0, 0), (0, length / 3, 0), (0, length * 2 / 3, 0), (0, length, 0)]
        for i in range(CHAIN): BONES.append((f"{name}{i}", (0, length * i / (CHAIN - 1), 0)))
        st.add(tube(path, THIN["neck"], True, "neck"), "neck", chain_skin(name, length), tube(path, THIN["neck"], False, "neck"), .03, .8)
    sword = dict(L=((-4.55, .85, 1.05), -58), R=((4.45, .95, .75), -10)); ends = dict(linkA=(turned("B", (.75, .95, .35)), turned("O", (-.35, .95, .45)), -.35), linkB=(turned("O", (.75, 1.35, .1)), turned("S", (-.45, 1.65, .30)), -.30), linkC=(turned("S", (.55, .55, .25)), turned("s", (-.52, .40, .30)), -.22), armL=(turned("B", (-.9, 1.7, 0)), np.array(sword["L"][0]) + (0, 0, -.35), .2), armR=(turned("s", (.5, 1.2, 0)), np.array(sword["R"][0]) + (0, 0, -.35), .25))
    for k, (name, length) in enumerate(LINK.items()):
        go(name, (27 + k * 1.2, 0, 0)); a, b, sag = ends[name]; path = [a, a * .7 + b * .3 + (0, sag, .12), a * .3 + b * .7 + (0, sag, .12), b] if LOOK else [(0, 0, 0), (0, length / 3, 0), (0, length * 2 / 3, 0), (0, length, 0)]
        for i in range(CHAIN): BONES.append((f"{name}{i}", (0, length * i / (CHAIN - 1), 0)))
        st.add(tube(path, THIN["cloth"], True, "cloth"), "cloth", chain_skin(name, length), tube(path, THIN["cloth"], False, "cloth"), .03, .8)
    for k, (e, mat) in enumerate((("L", "shadeR"), ("R", "shadeG"))):
        look = lambda q: tuple(spot["eye" + e] + (0, .36, .34)); go("eye" + e, (35 + k * 2, 0, 0), look(0))
        for b in ("eye", "ball", "lidU", "lidD"): BONES.append((b + e, (0, 0, 0)))
        st.add(socket(True), "brass", "eye" + e, socket(False), .04, .7); go("ball" + e, (35 + k * 2, 3, 0), look(0)); st.add(eyeball(True), "eye", "ball" + e, eyeball(False), .02, 1.5)
        go("lids" + e, (35 + k * 2, 6, 0), look(0)); st.add(shade(True, True), mat, "lidU" + e, shade(True, False), .05, .9); st.add(shade(False, True), mat, "lidD" + e, shade(False, False), .05, .8)
        # the inner side of the shades
        if not LOOK:
            go("inlids" + e, (35 + k * 2, 9, 0))
            for u in (True, False): g = shade(u, True); g = Geo(g.v * .985, g.f).flip(); lw = shade(u, False); st.add(g, "backing", f"lid{'U' if u else 'D'}{e}", Geo(lw.v * .985, lw.f).flip(), .04, .25)
    go("nose", (40, 0, 0), tuple(spot["nose"] + (0, .47, 0))); BONES.append(("nose", (0, 0, 0))); st.add(nose(True), "rubber", "nose", nose(False), .03, 1.1); st.add(nose_cap(True), "brass", "nose", nose_cap(False), .03, .7)
    for k, (e, m) in enumerate((("L", 1), ("R", -1))):
        p, a = sword[e]; r = (lambda g: (lambda t: (Soft.paint.__setitem__(id(t), Soft.paint[id(g)]) if id(g) in Soft.paint else None, t)[1])(g.scale(m, 1, 1).rot("z", a))) if LOOK else (lambda g: g)
        BONES.append(("sword" + e, (0, 0, 0)))
        if LOOK: st.model("sword" + e, p); st.hi(r(blade(True)), "blade"); st.hi(r(hilt(True)), "brass"); st.hi(r(glove_tint(glove(True))), "glove")
        elif k == 0:
            st.model("swordL", (44, 0, 0)); st.add(blade(True), "blade", "swordL", blade(False), .04, 1.1); st.model("hilt", (46, 0, 0)); st.add(hilt(True), "brass", "swordL", hilt(False), .04, .8); st.model("glove", (48, 0, 0)); st.add(glove_tint(glove(True)), "glove", "swordL", glove(False), .06, 1.0)
    for n in ("wrap", "umbrella", "canopy", "floe"): BONES.append((n, (0, 0, 0)))
    if not LOOK or "parts" in DO:
        st.model("wrap", (50, 0, 0)); st.add(bandage(True), "gauze", "wrap", bandage(False), .03, .9); (a, b), (c, e) = canopy(True), canopy(False)
        st.model("canopy", (52, 0, 0)); st.add(a, "canopy", "canopy", c, .03, .8); st.model("under", (52, 3, 0)); st.add(b, "canopy", "canopy", e, .03, .4); st.model("stick", (54, 0, 0)); st.add(umbrella_stick(True), "brass", "umbrella", umbrella_stick(False), .02, .6)
    go("floe", (0, -12, 0)); st.add(floe(True), "ice", "floe", floe(False), .16, .42)
    for k in (-1, 1): st.add(lump(k, True), "ice", "floe", lump(k, False), .12, .6)
    return st


# How much of each surface stays on weak devices. What is not named here stays whole.
LESS = {"tin": .49, "barrel": .49, "enamel": .49, "board": .49, "iron": .49, "neon": .6, "glove": .5, "ice": .75, "brass": .48, "bulb": .6, "canopy": .75, "backing": .5, "eye": .66, "rubber": .5, "blade": .62}


def thin_tube(b):
    """Takes every second ring out of a straight tube. A general reducer would press the thin tube flat."""
    import bmesh
    v = np.array([tuple(q.co) for q in b.verts]); k = int(np.argmax(np.ptp(v, axis=0))); at = np.round(v[:, k], 3); rings = sorted(set(at.tolist())); b.verts.index_update()
    odd = {i for i, y in enumerate(at.tolist()) if rings.index(y) % 2}; assert len(rings) == 17, len(rings)
    bmesh.ops.dissolve_edges(b, edges=[e for e in b.edges if e.verts[0].index in odd and e.verts[1].index in odd], use_verts=True); bmesh.ops.triangulate(b, faces=b.faces[:])


def lighter(st):
    import bpy, bmesh
    out = []
    for k, p in enumerate(st.los):
        o = st.light.copy(); o.data = st.light.data.copy(); st.sc.collection.objects.link(o); b = bmesh.new(); b.from_mesh(o.data); part = b.faces.layers.int["part"]
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[part] != k], context="FACES"); share = LESS.get(p.mat, 1)
        if p.mat in ("neck", "cloth"): thin_tube(b)
        b.to_mesh(o.data); b.free()
        if share < 1: m = o.modifiers.new("d", "DECIMATE"); m.ratio = share; m.use_collapse_triangulate = True; m.delimit = {"UV"}; apply(o)
        out.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in out: o.select_set(True)
    bpy.context.view_layer.objects.active = out[0]; bpy.ops.object.join(); return bpy.context.object


if __name__ == "__main__":
    st = build(); say("triangles", sum(p.geo.tris() for p in st.los)); st.heavy(26); f = f"{OUT}/letters"; V = [(0, 4), (32, 8), (-40, 6), (180, 6), (0, 2, (-2.0, 1.9, 0), 4.6), (0, 2, (2.0, 1.7, 0), 4.6), (12, 8, (-1.8, 4.2, 0), 2.8), (90, 5)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, 1.7, 0), clay=True, samples=20, span=10.4, size=700)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, 1.7, 0), samples=36, span=10.4, size=700)
    if "bake" in DO:
        st.holes(); st.bake(up=1 if "quick" in DO else 2)
        st.picture(f + "-parts.png", [(20, 12), (200, 12)], target=(44, 1.5, 0), span=24, size=1200, samples=16)
        # Always written together: the layout of the textures is a little different in every run, so a new mesh does not fit old pictures.
        st.save("letters", st.light); st.save("letters-s", lighter(st), pictures=False)
