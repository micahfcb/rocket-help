"""Boss 3: the winged unicorn, a vain star of the stage.
    python art/unicorn.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: to be admired. Flaw: its grand dark wings are only painted feathers, and water ruins them.
Checklist, written before the first shape
 1. Black outline: an oval face, three points on top (ear, horn, ear), two tall wings like a cloak at its sides, a bar below.
 2. With the horn 5.3 m tall, 4.6 m wide with folded wings. The face takes half of the height: 2.3 m wide, 2.8 m tall.
 3. Coat: pale velvet, warm in the light, lilac in the shade, matte. A soft muzzle, two small nostrils, a small mouth.
 4. Eyes: 0.88 m wide, violet, with heavy painted lids and long lashes. They carry the acting.
 5. The horn is a twisted candy stick of three glass bands: coral, gold, turquoise. A brass ring sits between two bands.
 6. Hair: one large golden curl over the forehead, and a tail of the same gold. Much hairspray.
 7. Wings: an arm in down, thirteen long feathers on each side and two rows of short ones on top. Every long feather has two joints.
 8. The feathers are painted by hand: blue-black, with brush marks, a gold quill and a pale edge, so that they show in front of the night.
 9. Under them hide two very small white wings, round and fluffy.
10. Four short legs with golden hooves, a chest of soft fluff, a brass star on a ribbon.
11. The perch: a floating brass rail with a sleeve of red velvet, a knob and a small star at each end.
12. Brightest: face and eyes. Darkest: the wings. The only strong colors sit on the horn.
"""
import math, os, struct, subprocess, sys, json, zlib
import numpy as np
from letters import Soft, BONES, KEEP, DO, OUT, LOOK, HI, tint, flags, gauss, unit      # the studio with soft bones, first made for the letters
from geo import *
import studio
from studio import Surface, say
import mats

BONES.clear(); P = Soft.paint
SIDES = (("L", -1), ("R", 1))


def paint(g, *c):
    """Up to four numbers per point for the surfaces."""
    n = len(g.v); KEEP.append(g); P[id(g)] = np.stack([np.broadcast_to(np.asarray(x, float), (n,)) for x in (*c, 0, 0, 0, 0)[:4]], 1); return g


def moved(g, fn):
    """The same shape somewhere else, with its paint."""
    h = fn(g); KEEP.extend((g, h))
    if id(g) in P: P[id(h)] = P[id(g)]
    return h


def both(*gs):
    """Joins shapes with their paint."""
    h = join(*gs); KEEP.append(h); P[id(h)] = np.concatenate([P.get(id(g), np.zeros((len(g.v), 4))) for g in gs]); return h


# ------------------------------------------------------------------ the head

HEAD = np.array([0, .35, .05])


def skull(d):
    """Directions to places: an oval that is narrower below, with a soft muzzle in front."""
    d = unit(np.asarray(d, float)); x, y, z = d.T; r = 1 / np.sqrt((x / 1.14) ** 2 + (y / 1.40) ** 2 + (z / .95) ** 2); p = d * r[:, None]
    p[:, 0] *= 1 - .13 * smoothstep(.1, -1.3, p[:, 1]) + .03 * smoothstep(.2, 1.1, p[:, 1])
    m = gauss((p[:, 0]) / .50, (p[:, 1] + .72) / .36) * smoothstep(.1, .5, p[:, 2]); p[:, 2] += .34 * m; p[:, 1] -= .05 * m
    for s in (-1, 1):
        cheek = gauss((p[:, 0] - s * .74) / .30, (p[:, 1] + .40) / .30) * smoothstep(0, .4, p[:, 2]); p += d * (.075 * cheek)[:, None]; hollow = gauss((p[:, 0] - s * .47) / .36, (p[:, 1] - .10) / .38) * smoothstep(.1, .5, p[:, 2]); p[:, 2] -= .10 * hollow
    return p + HEAD


def front(x, y):
    """How far in front the skin of the face is at a place."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); lo, hi = np.full(x.shape, .02), np.full(x.shape, 3.)
    grid = skull(np.stack([(G := np.meshgrid(np.linspace(-1.1, 1.1, 121), np.linspace(-1.5, 1.4, 141)))[0].ravel(), G[1].ravel(), np.full(G[0].size, .8)], 1))
    q = np.stack([x.ravel(), y.ravel()], 1); dd = ((q[:, None] - grid[None, :, :2]) ** 2).sum(2); i = np.argsort(dd, 1)[:, :4]; w = 1 / (np.take_along_axis(dd, i, 1) + 1e-5); return ((grid[i, 2] * w).sum(1) / w.sum(1)).reshape(x.shape)


MOUTH = (0, -.52); MW, MH = .26, .15


def head(d):
    n, m = HI(d, 260, 28), HI(d, 200, 20); t = np.linspace(math.pi, 0, m + 1)
    if not d: t = np.interp(np.linspace(0, 1, m + 1), [0, .5, 1], [math.pi, math.pi * .56, 0])
    g = lathe([(math.sin(a) if 0 < i < m else 0, math.cos(a)) for i, a in enumerate(t)], n, start=180); v = skull(g.v); g = Geo(v, g.f, g.seams)
    if not d: return g
    x, y, z = v.T; f = z > .3; blush = sum(gauss((x - s * .74) / .20, (y + .10) / .15) for s in (-1, 1)) * f; nos = sum(gauss((x - s * .17) / .050, (y + .20) / .040) for s in (-1, 1)) * f; nos = np.clip(nos * 1.6, 0, 1); near = sum(gauss((x - s * .47) / .40, (y - .45) / .46) for s in (-1, 1)) * f
    g = push(g, .006 * fbm(v * [1, .5, 1], 9, 3) - .045 * nos); return paint(g, np.clip(blush, 0, 1), nos, np.clip(near, 0, 1))


def mouth(d):
    """A ring of soft lip and a dark inside. At rest it is an O. Four joints pull it into every shape."""
    n, m = HI(d, 90, 18), HI(d, 14, 5); a = np.arange(n) / n * TAU; cx, cy = MOUTH; x, y = MW * np.sin(a), cy + MH * np.cos(a); z = front(x, y); tube_ = []; f = []
    for i in range(n):
        for j in range(m): b = j / m * TAU; r = .036; out = np.array([math.sin(a[i]), math.cos(a[i]), 0]); tube_.append(np.array([x[i], y[i], z[i] + .02]) + r * (math.cos(b) * out + math.sin(b) * np.array([0, 0, 1])))
    f = [(i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j) for i in range(n) for j in range(m)]
    ring = Geo(tube_, f, [] if d else [(i * m + m // 2 + 1, ((i + 1) % n) * m + m // 2 + 1) for i in range(n)] + [(j, (j + 1) % m) for j in range(m)]); vol = sum(np.dot(ring.v[q[0]], np.cross(ring.v[q[1]], ring.v[q[2]])) for q in ring.f); ring = ring if vol > 0 else ring.flip()
    rows = HI(d, 14, 2); v = [(cx, cy, float(front(cx, cy)) + .012)]
    for k in range(1, rows + 1): v += [(MW * k / rows * math.sin(b), cy + MH * k / rows * math.cos(b), float(q) + .012) for b, q in zip(a, front(MW * k / rows * np.sin(a), cy + MH * k / rows * np.cos(a)))]
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + (k - 1) * n + i, 1 + (k - 1) * n + (i + 1) % n, 1 + k * n + (i + 1) % n, 1 + k * n + i) for k in range(1, rows) for i in range(n)]; hole = Geo(v, f, [(1 + (rows - 1) * n + i, 1 + (rows - 1) * n + (i + 1) % n) for i in range(n)])
    if normals(hole)[0][2] < 0: hole = hole.flip()
    if d: q = hole.v; paint(hole, smoothstep(.02, .10, cy - q[:, 1]) * smoothstep(.20, .12, np.abs(q[:, 0])))
    return ring, hole


def mouth_skin(q):
    x, y = (q[0] - MOUTH[0]) / MW, (q[1] - MOUTH[1]) / MH; r = min(1, math.hypot(x, y)); n = math.hypot(x, y) or 1; s = (x / n) ** 2; w = [("mcR" if x > 0 else "mcL", r * s), ("mU" if y > 0 else "mD", r * (1 - s))]; k = (1 - r) / 2; e = dict(w); e["mU"] = e.get("mU", 0) + k; e["mD"] = e.get("mD", 0) + k; return sorted(e.items(), key=lambda t: -t[1])


ER = .44


def eyeball(d):
    g = lathe([(ER * math.sin(t), ER * math.cos(t)) for t in np.linspace(1.75, 0, HI(d, 80, 10))[:-1]] + [(0, ER)], HI(d, 160, 22)).rot("x", 90)
    if d: q = g.v / ER; t = np.arccos(np.clip(q[:, 2], -1, 1)); shine = np.maximum(smoothstep(.155, .13, np.hypot(q[:, 0] + .20, q[:, 1] - .24)), .75 * smoothstep(.075, .06, np.hypot(q[:, 0] - .17, q[:, 1] + .20))); paint(g, t, shine, np.arctan2(q[:, 1], q[:, 0]))
    return g


def lid(up, d):
    """A piece of a ball that turns around the eye. It opens by turning up into the head."""
    n, m = HI(d, 100, 15), HI(d, 60, 6); R = ER + .035; a0, a1 = (30, 128) if up else (-38, -120); v, f = [], []; row = [(R - .045, a0)] + [(R + (.026 * math.exp(-((a - a0) / 5) ** 2) if d else .020 * (i == 0)), a) for i, a in enumerate(np.linspace(a0, a1, m))]
    for r, a in row:
        for b in np.linspace(-86, 86, n): A, C = math.radians(a), math.radians(b); v.append((r * math.sin(C), r * math.cos(C) * math.sin(A), r * math.cos(C) * math.cos(A)))
    for i in range(len(row) - 1): f += [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for k in range(n - 1)]
    g = Geo(v, f, [(k, k + 1) for k in range(n - 1)] if not d else []); g = g if up else g.flip()
    if d: r = np.repeat(np.arange(len(row)), n) / len(row); paint(g, smoothstep(.75, .1, r), smoothstep(.05, .02, r), r * 0 + (1 if up else 0))
    return g


def lashes(d):
    """Four thick lashes at the outer side of the upper lid (here the left eye, so toward -x). They lie on the lip of the lid."""
    out = []
    for k, (b, l) in enumerate(((-74, .30), (-58, .36), (-40, .34), (-22, .26))):
        A, C = math.radians(27), math.radians(b); r = ER + .03; p = np.array([r * math.sin(C), r * math.cos(C) * math.sin(A), r * math.cos(C) * math.cos(A)]); w = unit(p * [1.15, .4, 1]); up = np.array([-.25, 1.0, .10])
        path = spline([p * .97, p + w * l * .45 + up * l * .10, p + w * l * .80 + up * l * .48], HI(d, 24, 4)); out.append(sweep(path, np.interp(np.linspace(0, 1, len(path)), [0, .3, 1], [.042, .040, .006]), HI(d, 10, 3), up=(0, 0, 1)))
    return join(*out)


EAR = ((-.70, 1.40, .10), 1.12)


def ear(d):
    """A pointed leaf, hollow in front. It grows from the origin up +y, for the left side."""
    n, m = HI(d, 90, 8), HI(d, 60, 10); t = np.linspace(0, 1, n); L = EAR[1]; w = .34 * np.sin(np.clip(t * .86 + .16, 0, 1) * math.pi) ** .8 * (1 - .15 * t); w[-1] = .012; v = []
    for i in range(n):
        for j in range(m): a = j / m * TAU; x, z = math.sin(a), math.cos(a); dep = .55 if z < 0 else (.55 - 1.05 * math.exp(-(x / .55) ** 2) * math.sin(min(1, t[i] * 1.15 + .02) * math.pi) ** .6); v.append((w[i] * x - .12 * t[i] ** 2 * L, t[i] * L, w[i] * dep * abs(z) ** .8 * np.sign(z)))
    f = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)] + [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]
    g = Geo(v, f, [] if d else [(i * m + j, (i + 1) * m + j) for i in range(n - 1) for j in (m // 4, m - m // 4)] + [(j, (j + 1) % m) for j in range(m)]); 
    if d: a = np.tile(np.arange(m) / m * TAU, n); tt = np.repeat(t, m); paint(g, smoothstep(.55, .85, np.cos(a)) * smoothstep(.0, .15, tt) * smoothstep(.96, .8, tt)); P[id(g)] = P[id(g)]; h = push(g, .006 * fbm(g.v * [1, .5, 1], 9, 3)); P[id(h)] = P[id(g)]; KEEP.append(h); g = h
    return g


def two(a, b, y0, y1):
    """Between two joints, along y."""
    def fn(q): t = float(np.clip((q[1] - y0) / (y1 - y0), 0, 1)); t = t * t * (3 - 2 * t); return [(a, 1 - t), (b, t)] if t < .5 else [(b, t), (a, 1 - t)]
    return fn


HORN = (0, 1.70, .34); HL = 1.72; CUT = (.0, .40, .72, 1.0)


def horn(d):
    """Twisted like a candy stick. The origin is at its foot."""
    n, m = HI(d, 260, 13), HI(d, 90, 10); t = np.linspace(0, 1, n); g = lathe([(max(.012, .27 * (1 - x) ** .8 * (1 + .10 * (1 - x))), x * HL) for x in t] + [(0, HL + .01)], m, start=180)
    if not d: return g
    a = np.arctan2(g.v[:, 0], g.v[:, 2]); u = g.v[:, 1] / HL; r = np.hypot(g.v[:, 0], g.v[:, 2]); w = np.abs(np.sin((a + u * 26) / 1.0 * 1.0)); groove = 1 - np.abs(np.sin(a + u * 13)) ** .45; g = push(g, -.22 * r * groove); return paint(g, u, groove)


def rings(d):
    out = []
    for c in CUT[:3]: r = .27 * (1 - c) ** .8 * (1 + .10 * (1 - c)); out.append(lathe([(r * .9, -.035), (r + .045, -.030), (r + .06, 0), (r + .045, .030), (r * .9, .035)] if d else [(r * .9, -.035), (r + .06, 0), (r * .9, .035)], HI(d, 60, 9)).move(0, c * HL + .01, 0))
    return join(*out)


def lock(path, wide, flat, n, m, d):
    """A strand of hair: a flat, tapered sweep with grooves."""
    p = spline(path, n); g = sweep(p, np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(wide)), wide), m, up=(0, 0, 1), shape=(lambda a: 1 + (.09 * math.cos(a * 7) + .04 * math.cos(a * 13 + 1) if d else 0)))
    if d: paint(g, np.repeat(np.linspace(0, 1, n), m), np.tile(.5 + .5 * np.cos(np.arange(m) / m * TAU * 7), n))
    return g


def hair(d):
    n, m = HI(d, 120, 9), HI(d, 70, 7)
    big = lock([(-.14, 1.52, .58), (.18, 1.60, .82), (.58, 1.46, .94), (.86, 1.14, .90), (.86, .84, .88), (.68, .80, .98), (.68, .95, 1.04)], [.12, .22, .25, .21, .15, .10, .03], 1, n, m, d)
    small = lock([(.04, 1.50, .58), (-.24, 1.52, .80), (-.54, 1.34, .86), (-.74, 1.06, .82), (-.68, .92, .92)], [.12, .18, .17, .11, .03], 1, HI(d, 90, 7), m, d)
    back = lock([(0, 1.55, -.10), (.10, 1.78, -.58), (-.10, 1.22, -1.02), (.08, .35, -1.10), (-.04, -.50, -.90), (.12, -.86, -1.12)], [.12, .26, .34, .34, .24, .03], 1, HI(d, 110, 9), HI(d, 60, 6), d); return big, small, back


# ------------------------------------------------------------------ the body

def trunk(d):
    n, m = HI(d, 180, 16), HI(d, 120, 9); t = np.linspace(math.pi, 0, m + 1); g = lathe([(math.sin(a) if 0 < i < m else 0, math.cos(a)) for i, a in enumerate(t)], n, start=180); v = g.v * [.74, .66, .62]; v[:, 0] *= 1 + .18 * smoothstep(.2, -.5, v[:, 1]); v[:, 2] += .05; v = v + [0, -1.42, -.10]; g = Geo(v, g.f, g.seams)
    if d: x, y, z = v.T; bib = gauss(x / .42, (y + 1.36) / .34) * smoothstep(.1, .4, z); g = push(g, .006 * fbm(v * [1, .5, 1], 9, 3) + .10 * bib * (.6 + .4 * np.abs(np.sin(x * 14 + 5 * y)) * np.abs(np.sin(y * 9 + 3 * np.abs(x))))); paint(g, 0, 0, 0, bib)
    else: g = push(g, .05 * gauss(v[:, 0] / .42, (v[:, 1] + 1.36) / .34) * smoothstep(.1, .4, v[:, 2]))
    return g


def leg(d):
    """Short and round. The hip is at the origin, the hoof ends 0.62 below."""
    prof = [(0, -.44), (.17, -.44), (.185, -.36), (.165, -.20), (.19, .0), (.16, .12), (0, .17)]; hoof = [(0, -.62), (.20, -.62), (.225, -.58), (.185, -.42), (.15, -.40), (0, -.40)]
    a = lathe(fillet(prof, .05, 5) if d else [(0, -.42), (.175, -.42), (.165, -.20), (.185, .0), (0, .16)], HI(d, 60, 9), start=180); h = lathe(fillet(hoof, .025, 4) if d else [(0, -.62), (.215, -.61), (.18, -.41), (0, -.40)], HI(d, 60, 9), start=180); return (paint(a, 0) if d else a), h


def tail(d): return lock([(0, 0, 0), (.0, .22, -.34), (.05, .10, -.80), (.0, -.42, -1.02), (.06, -.86, -.86), (-.02, -.98, -.62)], [.08, .20, .30, .27, .16, .02], 1, HI(d, 120, 9), HI(d, 70, 7), d)


def tail_skin(q): z = -q[2] + max(0, -q[1]) * .8; t = float(np.clip(z / 1.5, 0, 1)) * 2; i = min(int(t), 1); u = t - i; return [(f"tail{i}", 1 - u), (f"tail{i + 1}", u)]


def star(r, d, flat=.30):
    o = [((r if i % 2 == 0 else r * .50) * math.sin(i * TAU / 10), (r if i % 2 == 0 else r * .50) * math.cos(i * TAU / 10)) for i in range(10)][::-1]; v = [(x, y, 0) for x, y in o] + [(0, 0, r * flat), (0, 0, -r * flat)]; f = [(i, (i + 1) % 10, 10) for i in range(10)] + [((i + 1) % 10, i, 11) for i in range(10)]; g = Geo(v, f); return bevel(g, r * .06, 2, 20) if d else g


# ------------------------------------------------------------------ wings

ARM = (1.30, 2.08)        # upper arm and forearm


def arm(d):
    """Down on an arm. Straight along +y: shoulder 0, elbow, wrist."""
    L = sum(ARM) + .16; n, m = HI(d, 300, 12), HI(d, 70, 8); t = np.linspace(0, 1, n); r = np.interp(t, [0, .10, .36, .60, .90, 1], [.10, .20, .26, .23, .20, .05]); g = lathe([(0, 0)] + [(a, L * x + .001) for a, x in zip(r, t)] + [(0, L + .01)], m, start=180).scale(1, 1, .62)
    if not d: return g
    a = np.arctan2(g.v[:, 0], g.v[:, 2] / .62); row = g.v[:, 1] / .20; k = np.floor(row); u = row - k; s = np.abs(((a / TAU * 9 + k * .5) % 1) - .5) * 2; tip = u + .55 * s ** 2; h = np.where(tip < 1, tip, tip - 1); g = push(g, .045 * (h - .4)); return paint(g, smoothstep(.86, 1, h), .12 + .3 * h, 0, 0)


def arm_skin(q): y = q[1]; a, b = ARM; t = smoothstep(a - .45, a + .45, y); return [("armL0", 1 - float(t)), ("armL1", float(t))] if t < .5 else [("armL1", float(t)), ("armL0", 1 - float(t))]


def feather(L, W, d, seed=0, seg=8, hero=False, gold=1.0):
    """One feather from the origin up +y, front +z. A ridge runs along its middle, and the tip curls a little toward the viewer."""
    n = HI(d, 260, seg + 1); t = np.linspace(0, 1, n) if d else np.interp(np.linspace(0, 1, n), [0, .15, .75, 1], [0, .10, .82, 1]); r = np.random.RandomState(seed)
    wide = lambda x: W * np.interp(x, [0, .05, .22, .55, .82, .93, 1], [.10, .16, .74, 1.0, .92, .62, .05]); m = HI(d, 61, 0); curl = lambda x: .10 * W * np.sin(x * 3) + .035 * L * x ** 3; side = lambda x: .05 * L * (x ** 2 - x * .4); v = []; u = np.linspace(-1, 1, m) if d else None
    if not d:
        for x in t: w = wide(x); v += [(side(x) - w * .92, x * L, curl(x)), (side(x), x * L, curl(x) + .13 * W), (side(x) + w * 1.06, x * L, curl(x))]
        f = []
        for i in range(n - 1): a, b = i * 3, (i + 1) * 3; f += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 2, a, b, b + 2)]
        e = (n - 1) * 3; f += [(0, 2, 1), (e, e + 1, e + 2)]; return Geo(v, f, [(i * 3 + k, (i + 1) * 3 + k) for i in range(n - 1) for k in (0, 2)] + [(0, 1), (1, 2), (0, 2), (e, e + 1), (e + 1, e + 2), (e, e + 2)])
    cuts = [(r.uniform(.30, .92), r.choice([-1, 1]), r.uniform(.10, .26)) for _ in range(5 if hero else 3)]; tt = np.repeat(t, m); uu = np.tile(u, n); w = np.repeat(wide(t), m); x = uu * np.where(uu < 0, .92, 1.06) * w
    for c, s, h in cuts: x -= np.sign(uu) * w * h * (np.sign(uu) == s) * np.clip(np.abs(uu) - .45, 0, 1) * 1.6 * np.exp(-((tt - c - .10 * np.abs(uu)) / .010) ** 2)
    barb = np.sin((tt * L * 34 - np.abs(uu) * 9 + .8 * noise(np.stack([tt * 9, uu * 2, uu * 0 + seed], 1)))); ridge = .13 * W * (1 - np.abs(uu)) ** 1.2 + .035 * np.exp(-(uu * w / .022) ** 2); z = curl(tt) + ridge + .0045 * barb * smoothstep(.02, .10, np.abs(uu)) + .010 * noise(np.stack([tt * L * 1.5, uu * 1.4, uu * 0 + seed * 3], 1)); top = np.stack([side(tt) + x, tt * L, z], 1); low = top.copy(); low[:, 2] = curl(tt) - .006
    f = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]; N = n * m; f += [tuple(N + q for q in p[::-1]) for p in f]; edge = [(i * m, (i + 1) * m) for i in range(n - 1)]; f += [(a, b, N + b, N + a) for a, b in edge] + [(b + m - 1, a + m - 1, N + a + m - 1, N + b + m - 1) for a, b in edge]
    g = Geo(np.concatenate([top, low]), f); k = np.concatenate([tt, tt]); q = np.concatenate([uu, uu]); return paint(g, smoothstep(.72, .98, np.abs(q)) * .8 + smoothstep(.93, 1, k) * .5, k, q, gold * smoothstep(.030 if hero else .022, .012, np.abs(q) * np.concatenate([w, w])) * smoothstep(1, .9, k))


# The long feathers of one wing, from the outer one to the inner one: length, half width, which of the four painted ones, and where they sit in the folded cloak
# (how far along the forearm from the elbow, negative is on the upper arm; the angle from straight down in degrees, + is outward).
LONG = [(4.25, 0.33, 0, 1.02, 15.0), (4.28, 0.33, 1, 1.0, 12.6), (4.18, 0.33, 2, 0.96, 10.4), (4.02, 0.32, 0, 0.9, 8.4), (3.8, 0.32, 1, 0.82, 6.6), (3.52, 0.32, 3, 0.73, 5.0), (3.24, 0.31, 2, 0.63, 3.6), (2.96, 0.3, 3, 0.52, 2.4), (2.7, 0.3, 2, 0.4, 1.4), (2.46, 0.3, 3, 0.27, 0.6), (2.24, 0.29, 2, 0.13, 0), (2.02, 0.28, 3, -0.02, 0), (1.8, 0.27, 2, -0.25, 1)]
SHOULDER = np.array([.55, -1.02, -.34]); FOLD = (37.0, -3.0)      # the arm in the cloak: degrees from straight up, outward


def cloak(k):
    """Foot and angle of a long feather in the folded wing, with x going outward."""
    a, b = (math.radians(q) for q in FOLD); e = SHOULDER + ARM[0] * np.array([math.sin(a), math.cos(a), 0]); s = LONG[k][3]; p = e + ARM[1] * s * np.array([math.sin(b), math.cos(b), 0]) if s >= 0 else e + ARM[0] * s * np.array([math.sin(a), math.cos(a), 0]); return p + [0, 0, .10 - .022 * k + .02 * (k % 2)], LONG[k][4]


def small_wing(d):
    """Round and fluffy, straight up. For the left side. The foot is at the origin."""
    lobes = [((.02, .40, 0), .19, .50, -5), ((-.09, .78, .01), .15, .19, 20), ((-.21, .60, .03), .15, .17, 35), ((-.26, .41, .04), .14, .15, 50), ((-.23, .23, .05), .13, .13, 60), ((-.10, .12, .04), .15, .14, 0)]
    gs = [ico(1, HI(d, 4, 1)).scale(w, h, .12).rot("z", a).move(*c) for c, w, h, a in lobes]
    if d: g = melt(gs, .018, 2); g = push(g, .010 * fbm(g.v * [1.6, .7, 1], 8, 4) + .012 * np.sin((g.v[:, 1] + g.v[:, 0] * .9) * 30 + 3 * noise(g.v, 3))); return paint(g, smoothstep(.2, .9, g.v[:, 1]))
    return reduce(melt(gs, .035, 1), 130)


# ------------------------------------------------------------------ the perch

def rail(d):
    n = HI(d, 24, 7); W = 2.45; bar = sweep([(x, .05 * (x / W) ** 2, 0) for x in np.linspace(-W, W, HI(d, 40, 5))], .085, n, up=(0, 0, 1)); out = [bar]
    for s in (-1, 1): out.append(ball(.17, HI(d, 40, 8), HI(d, 24, 5)).move(s * (W + .06), .05, 0)); out.append(sweep([(s * (1.72 + .28 * (1 - .55 * u) * math.cos(-4.6 * u)), -.02 - .26 * min(1, u * 5) + .28 * (1 - .55 * u) * math.sin(-4.6 * u), 0) for u in np.linspace(0, 1, HI(d, 50, 7))], [.055] * (HI(d, 50, 7) - 1) + [.03], HI(d, 16, 4), up=(0, 0, 1)))
    return join(*out)


def sleeve(d):
    n = HI(d, 160, 5); x = np.linspace(-1.05, 1.05, n); r = .135 + (.020 * np.abs(np.sin(x * 7.5)) ** .5 if d else x * 0 + .012); r[[0, -1]] = .10; g = sweep(np.stack([x, .012 * x * x, x * 0], 1), r, HI(d, 40, 8), up=(0, 0, 1)); return g


# ------------------------------------------------------------------ surfaces

def surfaces():
    s = flags(Surface("velvet")); bl, no, near, bib = (tint(s, i) for i in range(4)); n = s.noise(2.2, 4); fine = s.noise(38, 3); y = s.axis(1); c = s.mix(s.ramp(n, .3, .7), "#dfe3ea", "#f8fbfd"); c = s.mix(s.mul(s.inv(s.cavity(.35, 1.1)), .55), c, "#a78fc4"); c = s.mix(s.mul(near, .16), c, "#c9b2e6"); c = s.mix(s.mul(bl, .55), c, "#ff9d7a"); c = s.mix(no, c, "#5a3a5e"); c = s.mix(s.mul(bib, .8), c, "#ffffff"); c = s.mix(s.mul(s.ramp(fine, .45, .75), .10), c, "#cdb8d8"); s.finish(c, .92, s.add(s.mul(fine, .5), s.noise(12, 3)), .22, .012)
    s = flags(Surface("ear")); i = tint(s, 0); fine = s.noise(30, 3); c = s.mix(s.ramp(s.noise(2.2, 4), .3, .7), "#dfe3ea", "#f8fbfd"); c = s.mix(i, c, s.mix(fine, "#8c6fb8", "#b79bd8")); s.finish(c, .92, fine, .2, .01)
    s = flags(Surface("lip")); s.finish(s.mix(s.noise(6, 3), "#c98a9c", "#e0a3a8"), .6)
    s = flags(Surface("maw"), kind=.8, phase=lambda q: float(np.clip(.5 + (q[0] - MOUTH[0]) / MW / 2, 0, 1))); s.finish(s.mix(tint(s, 0), "#3a1232", "#e0607a"), .5)
    s = flags(Surface("eye")); t = tint(s, 0); a = tint(s, 1); turn = tint(s, 2); c = s.mix(s.ramp(t, 1.5, .8), "#cdb9d6", "#fffdf8"); iris = s.ramp(t, .74, .715); rays = s.ramp(s.math("SINE", s.mul(turn, 25.0)), -1, 1); c = s.mix(iris, c, s.mix(s.ramp(t, .38, .70), s.mix(s.mul(rays, .5), "#c77dff", "#f0c8ff"), "#5a2ab0")); c = s.mix(s.mul(iris, s.ramp(t, .64, .71)), c, "#2a1060"); c = s.mix(s.ramp(t, .43, .405), c, "#0d0818"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("lid")); r = tint(s, 0); lip = tint(s, 1); up = tint(s, 2); g = s.noise(60, 2); c = s.mix(s.mul(r, up), "#e2cfe0", "#6a5ad0"); c = s.mix(s.mul(s.mul(s.ramp(g, .62, .70), r), up), c, "#e8d8ff"); c = s.mix(s.mul(lip, up), c, "#2a1f4a"); s.finish(c, .62, g, .1, .004)
    p = mats.plain("lash", "#1d1636", .6); flags(p)
    s = flags(Surface("horn"), kind=.2, phase=lambda q: float(min(.99, q[1] / HL))); u = tint(s, 0); gr = tint(s, 1); c = s.mix(s.ramp(u, CUT[1] - .01, CUT[1] + .01), "#ff5b46", "#ffbf2e"); c = s.mix(s.ramp(u, CUT[2] - .01, CUT[2] + .01), c, "#2fd8cf"); c = s.mix(s.mul(gr, .7), c, s.mix(.6, c, "#5a2a4a")); s.finish(c, .25)
    for name, col, dark, rough in (("brass", "#dda23e", "#6a3f16", .34),): flags(mats.steel(name, col, rough, (4, 5, 4), dark, scale=4), metal=.8)
    s = flags(Surface("hair")); t = tint(s, 0); g = tint(s, 1); n = s.noise(5, 4); c = s.mix(g, "#b8701c", "#f7c343"); c = s.mix(s.mul(t, .55), c, "#ffe08a"); c = s.mix(s.mul(s.ramp(n, .4, .7), .25), c, "#fff0b0"); s.finish(c, .55, s.mul(g, .6), .3, .015)
    s = flags(Surface("plume"), kind=.5, phase=lambda q: float(np.clip(q[1] / 4.0, 0, 1))); e, t, u, q = (tint(s, i) for i in range(4)); n = s.noise(2.6, 5, s.stretch(5, 1.1, 5)); wash = s.noise(1.1, 3); c = s.mix(s.ramp(n, .3, .7), "#121640", "#2a3482"); c = s.mix(s.mul(s.ramp(t, .1, 1), .35), c, "#4258b8"); c = s.mix(s.mul(s.ramp(wash, .5, .7), .35), c, "#6a4fb0"); c = s.mix(s.mul(e, .75), c, "#93a4f0"); c = s.mix(s.mul(q, .95), c, "#f0bc50"); s.finish(c, s.add(.62, s.mul(n, .2)), n, .25, .01)
    s = flags(Surface("fluff")); g = tint(s, 0); n = s.noise(14, 4); c = s.mix(s.ramp(n, .3, .7), "#dcd6ea", "#ffffff"); s.finish(c, .95, n, .3, .015)
    s = flags(Surface("plush")); n = s.noise(9, 4); s.finish(s.mix(s.ramp(n, .3, .7), "#8c1626", "#c42a34"), .85, n, .3, .01)
    p = mats.plain("ribbon", "#c42a34", .7); flags(p)


# ------------------------------------------------------------------ all together

EYE = np.array([-.47, .46, .60]); STAR = (0, -1.40, .74); LEGS = dict(A=(-.36, -1.62, .20), B=(-.50, -1.62, -.34)); TAIL = (0, -1.35, -.62); HANG = (-1.02, -.05, -.42)
COPIES = {}      # model name: list of (names of the joints, what happens to the points). Copies use the same piece of the texture.


def build():
    st = Soft("unicorn", 1024, ao=.22, margin=.0035); surfaces(); BONES.append(("body", (0, 0, 0)))
    bone = lambda n, p: BONES.append((n, tuple(float(x) for x in p))); twins = LOOK
    def go(name, apart, look=(0, 0, 0)): st.model(name, look if LOOK else apart)
    def put(g, mat, skin="body", light=None, cage=.03, dens=1.0): st.add(g, mat, skin, light, cage, dens)
    def mirror(name, names): COPIES[name] = [(names, lambda v, n: (v * [-1, 1, 1], n * [-1, 1, 1], True))]

    bone("trunk", (0, -1.42, -.10)); bone("head", (0, -.95, 0)); bone("horn", HORN); bone("hair0", (-.05, 1.50, .60)); bone("hair1", (.86, 1.18, .90)); bone("hair2", (0, 1.50, .60))
    for e, s in SIDES: bone(f"cheek{e}", (s * .74, -.10, .75))
    for n, x, y in (("mU", 0, MH), ("mD", 0, -MH), ("mcL", -MW, 0), ("mcR", MW, 0)): bone(n, (x, MOUTH[1] + y, float(front(x, MOUTH[1] + y))))
    go("head", (0, 0, 0)); hh, hl = head(True), head(False)
    def face(q): w = [(f"cheek{e}", float(.85 * gauss((q[0] - s * .74) / .30, (q[1] + .12) / .26) * (q[2] > .2))) for e, s in SIDES]; w = max(w, key=lambda t: t[1]); return [("head", 1 - w[1]), w]
    put(hh, "velvet", face, hl, .05, 1.35); ring_h, hole_h = mouth(True); ring_l, hole_l = mouth(False); go("mouth", (4, 0, 0)); put(ring_h, "lip", mouth_skin, ring_l, .02, 1.0); go("maw", (5, 0, 0)); put(hole_h, "maw", mouth_skin, hole_l, .02, 1.0)
    go("hair", (8, 0, 0)); bh, bl = hair(True), hair(False); curl = lambda q: (lambda t: [("hair0", 1 - t), ("hair1", t)])(float(smoothstep(.45, .95, q[0]))); put(bh[0], "hair", curl, bl[0], .11, .9); put(bh[1], "hair", "hair2", bl[1], .11, .8); put(bh[2], "hair", "head", bl[2], .12, .5)
    go("horn", (11, 0, 0), HORN); 
    # Horn, ears, eyes, legs, wings: each one lies around its own joint.
    put(horn(True), "horn", "horn", horn(False), .05, 1.1); put(rings(True), "brass", "horn", rings(False), .03, .7)
    for e, s in SIDES: bone(f"ear{e}0", (s * -EAR[0][0], *EAR[0][1:])); bone(f"ear{e}1", (0, EAR[1] * .55, 0))
    lookear = lambda g, s: moved(g, lambda q: q.scale(-s, 1, 1).rot("z", -14 * s).move(s * -EAR[0][0], *EAR[0][1:]))
    if LOOK: st.model("ears"); [st.hi(lookear(ear(True), s), "ear") for _, s in SIDES]
    else: st.model("earL", (13, 0, 0)); put(ear(True), "ear", two("earL0", "earL1", .30, .85), ear(False), .05, .9); mirror("earL", {"earL0": "earR0", "earL1": "earR1"})
    for e, s in SIDES:
        for b in ("eye", "lidU", "lidD"): bone(b + e, (s * -EYE[0], *EYE[1:]))
    if LOOK:
        for _, s in SIDES:
            st.model(f"eye{s}", (s * -EYE[0], *EYE[1:])); st.hi(moved(eyeball(True), lambda q: q), "eye"); turn = lambda g, a, z: moved(g, lambda q: q.rot("x", a).rot("z", z * s).scale(-s, 1, 1)); st.hi(turn(lid(True, True), -30, 0), "lid"); st.hi(turn(lashes(True), -30, 0), "lash"); st.hi(turn(lid(False, True), 24, 0), "lid")
    else:
        st.model("eyeL", (16, 0, 0)); put(eyeball(True), "eye", "eyeL", eyeball(False), .02, 1.35); COPIES["eyeL"] = [({"eyeL": "eyeR"}, lambda v, n: (v, n, False))]
        st.model("lidL", (16, 3, 0)); put(lid(True, True), "lid", "lidUL", lid(True, False), .05, .9); put(lashes(True), "lash", "lidUL", lashes(False), .03, .4); mirror("lidL", {"lidUL": "lidUR"}); st.model("lidDL", (16, 6, 0)); put(lid(False, True), "lid", "lidDL", lid(False, False), .05, .6); mirror("lidDL", {"lidDL": "lidDR"})
    go("trunk", (20, 0, 0)); put(trunk(True), "velvet", "trunk", trunk(False), .15, .8); bone("star", STAR); go("star", (22, 0, 0), STAR); put(star(.27, True), "brass", "star", star(.27, False), .03, 1.0)
    for a, p in LEGS.items():
        for e, s in SIDES: bone(f"leg{a}{e}", (s * -p[0], *p[1:]))
    if LOOK:
        for a, p in LEGS.items():
            for _, s in SIDES: st.model(f"leg{a}{s}", (s * -p[0], *p[1:])); l, h = leg(True); st.hi(l, "velvet"); st.hi(h, "brass")
    else: st.model("legAL", (24, 0, 0)); (lh, oh), (ll, ol) = leg(True), leg(False); put(lh, "velvet", "legAL", ll, .03, .8); put(oh, "brass", "legAL", ol, .03, .8); COPIES["legAL"] = [({"legAL": f"leg{a}{e}"}, lambda v, n: (v, n, False)) for a, e in ("AR", "BL", "BR")]
    for i, p in enumerate(((0, 0, 0), (.05, .05, -.75), (.03, -.80, -.90))): bone(f"tail{i}", p)
    go("tail", (26, 0, 0), TAIL); put(tail(True), "hair", tail_skin, tail(False), .12, .7)
    for e, s in SIDES:
        bone(f"arm{e}0", (0, 0, 0)); bone(f"arm{e}1", (0, ARM[0], 0))
        for k, (L, *_) in enumerate(LONG): bone(f"f{e}{k}a", (0, 0, 0)); bone(f"f{e}{k}b", (0, L * .5, 0))
        bone(f"puff{e}", (0, 0, 0))
    BASE = 4.0; WIDE = .32; first = [next(k for k, q in enumerate(LONG) if q[2] == i) for i in range(4)]
    if LOOK:
        hiF = [feather(BASE, WIDE, True, i, hero=i == 0) for i in range(4)]; cov = [feather(1.5, .25, True, 10 + i, gold=.0) for i in range(2)]; sm = feather(.85, .22, True, 20, gold=.0); ar = arm(True)
        for _, s in SIDES:
            st.model(f"wing{s}"); sh = SHOULDER * [s, 1, 1]
            def bent(g, s=s):
                a, b = (math.radians(q) for q in FOLD); y = g.v[:, 1]; t = smoothstep(ARM[0] - .45, ARM[0] + .45, y)[:, None]; E = np.array([math.sin(a), math.cos(a), 0]) * ARM[0]; R = lambda q, w: np.stack([q[:, 0] * math.cos(w) + q[:, 1] * math.sin(w), -q[:, 0] * math.sin(w) + q[:, 1] * math.cos(w), q[:, 2]], 1); v = R(g.v, a) * (1 - t) + (R(g.v - [0, ARM[0], 0], b) + E) * t; v = (v + SHOULDER) * [s, 1, 1]; return Geo(v, g.f if s > 0 else [q[::-1] for q in g.f])
            st.hi(moved(ar, bent), "plume")
            for k, (L, W, i, *_) in enumerate(LONG):
                p, ang = cloak(k); at = lambda g, w, l, dz, s=s, p=p, ang=ang: moved(g, lambda q: q.scale(w, l, 1).rot("z", 180 + ang).scale(s, 1, 1).move(s * p[0], p[1], p[2] + dz)); st.hi(at(hiF[i], W / WIDE, L / BASE, 0), "plume"); st.hi(at(cov[k % 2], 1.05, 1 if k < 7 else .8, .09), "plume"); st.hi(at(sm, 1.05, 1, .15), "plume")
    else:
        st.model("armL", (29, 0, 0)); put(arm(True), "plume", arm_skin, arm(False), .06, .6); mirror("armL", {"armL0": "armR0", "armL1": "armR1"})
        def lay(k, e, w, l, z): s = -1 if e == "L" else 1; return lambda v, n: (v * [w * s, l, 1] + [0, 0, z], unit(n * [s / w, 1 / l, 1]), s < 0)
        half = lambda k, e="L": two(f"f{e}{k}a", f"f{e}{k}b", BASE * .22, BASE * .62)
        for i in range(4):
            st.model(f"long{i}", (32 + i * 1.4, 0, 0)); put(feather(BASE, WIDE, True, i, hero=i == 0), "plume", two("a", "b", BASE * .22, BASE * .62), feather(BASE, WIDE, False, i), .06, 1.0)
            COPIES[f"long{i}"] = [({"a": f"f{e}{k}a", "b": f"f{e}{k}b"}, lay(k, e, W / WIDE, L / BASE, 0)) for e, _ in SIDES for k, (L, W, j, *_) in enumerate(LONG) if j == i]
        for i in range(2): st.model(f"cover{i}", (38 + i * 1.2, 0, 0)); put(feather(1.5, .25, True, 10 + i, gold=.0), "plume", "a", feather(1.5, .25, False, 10 + i, seg=5), .05, 1.0); COPIES[f"cover{i}"] = [({"a": f"f{e}{k}a"}, lay(k, e, 1.05, 1 if k < 7 else .8, .09)) for e, _ in SIDES for k in range(len(LONG)) if k % 2 == i]
        st.model("short", (41, 0, 0)); put(feather(.85, .22, True, 20, gold=.0), "plume", "a", feather(.85, .22, False, 20, seg=3), .05, 1.0); COPIES["short"] = [({"a": f"f{e}{k}a"}, lay(k, e, 1.05, 1, .15)) for e, _ in SIDES for k in range(len(LONG))]
        st.model("puffL", (43, 0, 0)); put(small_wing(True), "fluff", "puffL", small_wing(False), .05, .8); mirror("puffL", {"puffL": "puffR"})
    bone("rail", (0, 0, 0)); go("rail", (48, 0, 0), (0, -2.32, 0)); put(rail(True), "brass", "rail", rail(False), .03, .6); put(sleeve(True), "plush", "rail", sleeve(False), .04, .7)
    for s in (-1, 1): put(star(.17, True).move(s * 2.51, .33, 0), "brass", "rail", star(.17, False).move(s * 2.51, .33, 0), .03, .7)
    return st


# How much of each surface stays on weak devices. What is not named here stays whole.
LESS = {"velvet": .56, "eye": .52, "lid": .6, "lash": .55, "hair": .56, "brass": .46, "plume": .61, "horn": .62, "lip": .7, "ear": .8, "fluff": .6}


def lighter(st):
    import bpy, bmesh
    out = []
    for k, p in enumerate(st.los):
        o = st.light.copy(); o.data = st.light.data.copy(); st.sc.collection.objects.link(o); b = bmesh.new(); b.from_mesh(o.data); part = b.faces.layers.int["part"]; bmesh.ops.delete(b, geom=[f for f in b.faces if f[part] != k], context="FACES"); b.to_mesh(o.data); b.free(); share = 1 if p.geo.tris() <= 20 and p.mat == "brass" else LESS.get(p.mat, 1)      # a star must stay a star
        if share < 1: m = o.modifiers.new("d", "DECIMATE"); m.ratio = share; m.use_collapse_triangulate = True; m.delimit = {"UV"}; apply(o)
        out.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in out: o.select_set(True)
    bpy.context.view_layer.objects.active = out[0]; bpy.ops.object.join(); return bpy.context.object


def save(s, name, light, quality=(66, 70), pictures=True):
    """The file format of the bosses: one mesh with four joints per point. Copies of a part share its piece of the texture."""
    me = light.data; read = lambda src, key, n, kind=float: (lambda a: (src.foreach_get(key, a), a)[1])(np.empty(n, kind)); part = read(me.attributes["part"].data, "value", len(me.polygons), int); uv = read(me.uv_layers[0].data, "uv", len(me.loops) * 2).reshape(-1, 2); co = read(me.vertices, "co", len(me.vertices) * 3).reshape(-1, 3); nr = read(me.corner_normals, "vector", len(me.loops) * 3).reshape(-1, 3); lv = read(me.loops, "vertex_index", len(me.loops), int); me.calc_loop_triangles()
    names = {b[0]: i for i, b in enumerate(BONES)}; vs, seen, tris, per = [], {}, [], {}
    for t in me.loop_triangles:
        k = part[t.polygon_index]; p = s.los[k]; off = s.place[p.model]; code = Surface.all[p.mat].code; jobs = COPIES.get(p.model, [])
        if not jobs or "a" not in jobs[0][0]: jobs = [(None, None)] + jobs
        for c, (table, move) in enumerate(jobs):
            ids = []; flip = False
            for l in t.loops:
                key = (int(lv[l]), *np.round(nr[l], 2), *np.round(uv[l], 5), k, c)
                if key not in seen or move:
                    q = co[lv[l]] - off; n = nr[l]; q2 = q; flip = False
                    if move: q2, n, flip = move(q, n)
                if key not in seen:
                    sk = p.skin(q) if callable(p.skin) else [(p.skin, 1.0)]; w = [(names[(table or {}).get(b, b)], x) for b, x in sk][:4]; w += [(0, 0)] * (4 - len(w)); seen[key] = len(vs); vs.append((*q2, *n, *uv[l], *code(q2 if p.mat == "plume" else q), *[i for i, _ in w], *[x for _, x in w]))
                ids.append(seen[key])
            if len(set(ids)) == 3: tris.append(ids[::-1] if flip else ids); per[p.model] = per.get(p.model, 0) + 1
    vs = np.array(vs); lo, hi = vs[:, :3].min(0), vs[:, :3].max(0); w = vs[:, 16:20]; w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255); w[:, 0] += 255 - w.sum(1); order = {}
    for t in tris:
        for i in t: order.setdefault(i, len(order))
    inv = np.array(sorted(order, key=order.get)); vs, w = vs[inv], w[inv]; idx = np.array([[order[i] for i in t] for t in tris]); d8 = lambda x, m: studio.delta8(np.round(np.clip(x, -1, 1) * m))
    data = [studio.planes16(np.round((vs[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535)) for k in range(3)] + [studio.planes16(np.round(np.clip(vs[:, 6 + k], 0, 1) * 65535)) for k in range(2)] + [d8(vs[:, 3 + k], 127) for k in range(3)] + [d8(vs[:, 8 + k], 255) for k in range(4)] + [studio.delta8(vs[:, 12 + k]) for k in range(4)] + [studio.delta8(w[:, k]) for k in range(4)] + [studio.planes16(idx.ravel())]
    head_ = {"verts": len(vs), "tris": [len(tris), 0, 0], "gap": False, "min": lo.round(5).tolist(), "max": hi.round(5).tolist(), "bones": [[n, np.round(p, 4).tolist(), None if n == "body" else "body"] for n, p in BONES]}; h = json.dumps(head_, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); f = os.path.join(studio.MODELS, name + ".bin"); open(f, "wb").write(zlib.compress(struct.pack("<I", len(h)) + h + b"".join(data), 9)); say(name, len(tris), "triangles", len(vs), "points", round(os.path.getsize(f) / 1024, 1), "kB", per)
    for k, q in zip(("color", "relief"), quality) if pictures else ():
        m = (np.clip(s.maps[k], 0, 1) * 255 + .5).astype(np.uint8); small = studio.halve(m); small = small if k == "color" else studio.halve(small)
        for tag, im, qq in (("", m, q), ("-s", small, q + 8)): tmp = f"/tmp/unicorn-{k}{tag}.png"; studio.save_png(tmp, im); f = os.path.join(studio.MODELS, f"unicorn-{k}{tag}.webp"); subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(qq), "-alpha_q", "60", "-exact", "-sharp_yuv", tmp, "-o", f], check=True); os.remove(tmp); say(os.path.basename(f), round(os.path.getsize(f) / 1024, 1), "kB")


if __name__ == "__main__":
    st = build(); say("light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/unicorn"; V = [(0, 3), (34, 8), (-90, 4), (180, 6), (0, 2, (0, .5, 0), 3.2), (28, 6, (0, .4, 0), 3.4), (-20, 4, (-1.4, .4, 0), 3.6), (0, 10, (0, -1.7, 0), 3)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, .25, 0), clay=True, samples=16, span=6.4, size=600)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, .25, 0), samples=30, span=6.4, size=700)
    if "bake" in DO:
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "unicorn", st.light); save(st, "unicorn-s", lighter(st), pictures=False)
