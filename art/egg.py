"""Boss 1: the giant egg with horns, and the chick inside it.
    python art/egg.py <picture folder> [clay|color|bake|quick]

Want: to be the scariest thing in the sky. Flaw: it is proud, and it gets stuck. It has no legs, so it acts with its whole
shell, its horns, its brows and its square mouth.
Checklist, written before the first shape
 1. Thumbnail outline: a tall egg, widest below the middle, and two thick horns that leave the sides at a quarter from the top.
 2. The body is 6.2 m tall and 3.6 m wide. With the horns about 6.9 m tall and 5.9 m wide. The origin is the middle of the body.
 3. The headband crosses the head at 24 % from the top and slants: higher on the viewer's right. Never level, never a crown.
 4. The horns are not mirrored: the left one is a J, the right one is longer and straighter, with a chip. 0.7 m thick at the root, blunt ends.
 5. Small eyes: at most 0.55 m, right under the band. Heavy dark brows, 0.25 m thick. Never big cute eyes: those belong to the chick.
 6. The mouth is square, 1.7 x 1.3 m, at 58 to 80 % from the top. Never a smile curve.
 7. Two rows of five blocky teeth, 0.3 m wide, no two alike, with gums. They stand in a real hole 0.8 m deep. The jaw moves.
 8. The shell is sculpted: brow ridge, eye bags, cheeks, a raised muzzle with a rolled lip, a chin. Never an egg with parts stuck on.
 9. Shell: pores, brown speckles in three sizes, satin gloss. Leather: grain, stitches, studs. Horn: growth rings, dark root to pale tip.
10. The back tells the story: a tyre track runs over it, and an old crack is held by three steel staples. The band closes with a buckle.
11. Underside: a worn ring where it stood, scratches, dust. Brightest: teeth and brow light. Darkest: the mouth and the horn roots.
12. It breaks into 14 thick pieces along lines that nobody sees before. Crack 1 runs over the crown to the left cheek,
    crack 2 loses a chip on the right of the forehead.
"""
import math, os, struct, subprocess, sys, json, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt
import studio
from studio import Studio, Surface, say
import mats

OUT = sys.argv[1]; DO = sys.argv[2:] or ["clay"]
HI = lambda d, a, b: a if d else b
RND = np.random.RandomState(11)
gauss = lambda *q: np.exp(-sum(np.square(k) for k in q))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ------------------------------------------------------------------ the shell as a function of a direction

YC, LOW, UP, WIDE = -.75, 2.35, 3.85, 1.80
EYE = (.67, .80); MOUTH = (0, -1.17); MW, MH, MR = .84, .66, .21
NOSE = (.02, .16)


def base(d):
    """The plain egg: narrow above, full below, a little crooked, flat where it stood."""
    s = np.clip(d[:, 1], -1, 1); c = np.hypot(d[:, 0], d[:, 2]); h = np.where(s < 0, LOW, UP)
    y = YC + h * s; r = WIDE * np.maximum(c, 1e-9) ** np.where(s < 0, .90, 1.04); k = r / np.maximum(c, 1e-9)
    lean = np.clip((y - YC) / UP, 0, 1) ** 2 * .13; p = np.stack([d[:, 0] * k + lean, y, d[:, 2] * k * .97], 1)
    n = unit(np.stack([d[:, 0] * k / WIDE ** 2, (y - YC) / h ** 2, d[:, 2] * k / WIDE ** 2], 1))
    p = p + n * (noise(d, 1.5, 5) * .045)[:, None]
    p[:, 1] = -3.04 + np.log1p(np.exp((p[:, 1] + 3.04) * 14)) / 14
    return p, n


def way(a, y):
    """The direction for a turn in degrees (0 is the front, 90 the viewer's right) and a height."""
    s = (y - YC) / (LOW if y < YC else UP); c = math.sqrt(max(0, 1 - s * s)); a = math.radians(a); return np.array([math.sin(a) * c, s, math.cos(a) * c])


def way_xy(x, y):
    """The direction of a point of the face, seen from the front."""
    s = np.clip((y - YC) / np.where(y < YC, LOW, UP), -.999, .999); c = np.sqrt(1 - s * s); r = WIDE * c ** np.where(s < 0, .90, 1.04); lean = np.clip((y - YC) / UP, 0, 1) ** 2 * .13
    q = np.clip((x - lean) / r, -.995, .995); return np.stack([q * c, s, np.sqrt(1 - q * q) * c], -1)


def on_face(x, y):
    """The direction whose place on the plain egg has exactly this x and y. The egg is crooked, so it is searched."""
    x, y = np.asarray(x, float), np.asarray(y, float); u, v = x.copy(), y.copy()
    for _ in range(8): p = base(way_xy(u, v))[0]; u += x - p[:, 0]; v += y - p[:, 1]
    return way_xy(u, v)


def mouth_gap(x, y, grow=0):
    """Distance to the edge of the square mouth. Negative inside."""
    t = math.radians(-2.5); x, y = x - MOUTH[0], y - MOUTH[1]; x, y = x * math.cos(t) + y * math.sin(t), -x * math.sin(t) + y * math.cos(t)
    w = MW * (1 + .05 * y / MH); q = np.abs(x) - w + MR; p = np.abs(y) - MH + MR
    return np.hypot(np.maximum(q, 0), np.maximum(p, 0)) + np.minimum(np.maximum(q, p), 0) - MR


def eye_gap(x, y):
    """1 on the rim of the nearer eye hole."""
    s = np.sign(x) + (x == 0); return np.hypot((x - s * EYE[0]) / .32, (y - EYE[1]) / .285)


def shell(d, fine=False):
    p, n = base(d); x, y = p[:, 0], p[:, 1]; front = smoothstep(.05, .35, d[:, 2]); ax = np.abs(x); amt = np.zeros(len(p)); back = np.zeros(len(p))
    m = mouth_gap(x, y); e = eye_gap(x, y); s = np.sign(x)
    amt += .15 * gauss((ax - .62) / .50, (y - 1.17 - .10 * (ax - .5)) / .19)                         # brow ridge
    amt -= .05 * gauss(x / .16, (y - 1.05) / .22)                                                    # frown valley
    amt += .06 * gauss((e - 1.12) / .16) - .035 * gauss((e - 1.42) / .09) * smoothstep(.75, .55, y)  # rim of the eye, bag below it
    amt += .04 * gauss((e - 1.66) / .14) * smoothstep(.70, .45, y)
    amt += .24 * gauss((x - NOSE[0]) / .165, (y - NOSE[1]) / .145) + .06 * gauss(x / .13, (y - .45) / .28)
    amt += .17 * gauss((ax - 1.10) / .34, (y + .26) / .34)                                           # cheeks
    pad = smoothstep(.62, .06, m); amt += .115 * pad + .035 * pad * np.minimum(ax / MW, 1.2) ** 2
    amt += .060 * gauss((m - .070) / .070)                                                           # rolled lip
    amt -= .055 * gauss((m - .43) / .055) * smoothstep(-1.35, -.6, y) * smoothstep(.25, .5, ax)      # fold from the nose around the mouth
    amt += .15 * gauss(x / .62, (y + 2.20) / .26) - .03 * gauss(x / .07, (y + 2.26) / .16)           # chin with a dimple
    back += .30 * smoothstep(1.0, .62, e) + .70 * smoothstep(.015, -.085, m)
    if fine:
        for k, (yy, a) in enumerate(((1.30, .9), (1.40, .6))): amt -= .016 * gauss((y - yy - .05 * np.cos(x * 5 + k)) / .018) * smoothstep(a, a * .4, ax)   # wrinkles on the forehead
        for q in (-.085, .10): amt -= .030 * gauss((x - q - .3 * (y - 1.0) * q) / .024) * gauss((y - 1.03) / .17)
        for k in (1.30, 1.55, 1.80): amt -= .013 * gauss((e - k) / .035) * smoothstep(.70, .50, y) * smoothstep(-.1, .1, ax - .3)
        for k in range(4): a = math.radians(-22 + 20 * k); u, v = (ax - EYE[0]), (y - EYE[1]); amt -= .02 * gauss((v * math.cos(a) - u * math.sin(a)) / .017) * smoothstep(.40, .50, u) * smoothstep(.86, .60, u)
        for q in (-1, 1): amt -= .07 * gauss((x - NOSE[0] - q * .075) / .032, (y - NOSE[1] + .055) / .036)
        amt += .012 * noise(np.stack([np.arctan2(y - MOUTH[1], x) * 6, m * 2, m * 0], 1), 1.6, 3) * gauss((m - .08) / .09)   # small folds in the lip
        amt = amt * front; front = 1 * front
        amt += fbm(d, 5, 3, 2) * .006 + np.minimum(0, noise(d, 3.6, 9) + .50) * .06                   # soft growth waves and a few dents
        worn = gauss((np.hypot(p[:, 0], p[:, 2]) - .78) / .20) * (y < -2); amt -= worn * (.012 + .02 * np.abs(noise(d, 22, 4)))
    else: amt = amt * front
    p = p + n * amt[:, None]; p[:, 2] -= back * front
    return p


# ------------------------------------------------------------------ where it breaks

BAND_Y = lambda a: 1.60 + .17 * math.sin(math.radians(a))
N = {"K": way(150, 3.03)}
for k, a in dict(R1=-20, R1b=-49, R5=-150, R4=163, R3=100, R2b=64, R2=46).items(): N[k] = way(a, BAND_Y(a))
for k, a, y in (("H1", 46, 2.62), ("H2", 40, 2.00), ("H3", 12, 2.36), ("H4", 70, 2.28), ("L1", -61, .52), ("L2", -60, -1.0), ("L3", -56, -2.45), ("M", 4, -2.84), ("Q3", 55, -2.42), ("Q2", 61, -1.15), ("Q1", 63, .35),
                ("SL", -101, -.65), ("BL", -141, -.95), ("BB", -138, -2.25), ("SR", 101, -.45), ("BR", 146, -1.0), ("B0", 172, -.35), ("BD", 180, -2.45), ("BE", 139, -2.3), ("Z", 90, -3.0)): N[k] = way(a, y)
LINES = ["K R1", "K H1", "H1 H3 H2", "H1 H4 H2", "H2 R2", "K R4", "R1 R1b", "R1b R5", "R5 R4", "R4 R3", "R3 R2b", "R2b R2", "R2 R1",
         "R1b L1 L2", "L2 L3 M", "R2b Q1 Q2", "Q2 Q3 M", "L2 SL BL", "R5 BL", "BL BB", "Q2 SR", "R3 SR", "SR BR", "BR BE", "R4 B0", "BL B0 BR", "L3 BB BD BE Q3", "M Z BD"]
CRACK = {1: ["B0 R4", "R4 K R1", "R1b L1 L2 SL"], 2: ["K H1", "H1 H3 H2", "H1 H4 H2", "H2 R2", "R2b Q1 Q2", "R3 SR"]}
SEEDS = dict(capL=way(-90, 2.35), capF=way(5, 1.95), capR=way(115, 2.35), chip=way(42, 2.30), face=way(0, .55), sideL=way(-95, .5), lowL=way(-95, -1.6), sideR=way(82, .5), lowR=way(98, -1.5),
             backR=way(135, .4), backL=way(-170, .6), backD=way(178, -1.6), footL=way(-60, -2.8), footR=way(85, -2.75))
PIECES = list(SEEDS)
_paths = {}


def path(a, b, step=.17, jag=.075):
    """A broken line between two nodes. Always the same points for the same pair."""
    if (a, b) in _paths: return _paths[a, b]
    if (b, a) in _paths: return _paths[b, a][::-1]
    p, q = N[a], N[b]; t = np.linspace(0, 1, 60); ang = math.acos(np.clip(p @ q, -1, 1)); line = (np.sin((1 - t) * ang)[:, None] * p + np.sin(t * ang)[:, None] * q) / math.sin(ang)
    n = max(2, round(np.linalg.norm(np.diff(base(line)[0], axis=0), axis=1).sum() / step)); t = np.linspace(0, 1, n + 1); line = (np.sin((1 - t) * ang)[:, None] * p + np.sin(t * ang)[:, None] * q) / math.sin(ang)
    side = np.cross(p, q); side /= np.linalg.norm(side); r = RND.uniform(.45, 1, n + 1) * np.where(np.arange(n + 1) % 2, 1, -1) * RND.choice([1, 1, -.4], n + 1); r[[0, -1]] = 0
    _paths[a, b] = unit(line + side * (r * jag / 2.2)[:, None]); return _paths[a, b]


def route(text): w = text.split(); return [path(a, b) for a, b in zip(w, w[1:])]


for text in LINES: route(text)
CRACKLINES = {k: [np.concatenate([p[:-1] for p in route(t)[:-1]] + [route(t)[-1]]) for t in v] for k, v in CRACK.items()}

POLE = way(179, -1.62)


def flat(d, pole):
    """Stereographic picture of the ball. A flat Delaunay mesh there is a round one on the ball."""
    x = unit(np.cross(pole, [0.3, 1, .1])); y = np.cross(pole, x); k = 1 / np.maximum(1 - d @ pole, 1e-6); return np.stack([d @ x * k, d @ y * k], 1)


def triangles(d, edges, pole, kind=0):
    v, e, f, ov, oe, _ = delaunay_2d_cdt([Vector(q) for q in flat(d, pole).tolist()], edges, [], kind, 1e-7)
    if len(v) != len(d): say("mesh points changed", len(d), len(v))
    back = [o[0] for o in ov]; keep = {tuple(sorted((back[a], back[b]))) for (a, b), o in zip(e, oe) if o}
    return [tuple(back[i] for i in t) for t in f], keep


def mouth_line(d, n):
    """n points at the distance d from the edge of the mouth."""
    o = fillet([(-MW, -MH), (MW, -MH), (MW, MH), (-MW, MH)], MR, 12, closed=True); q = resample(np.vstack([o, o[:1]]), 400) + np.array(MOUTH)
    for _ in range(40):
        h = 1e-3; f = mouth_gap(q[:, 0], q[:, 1]); gx = (mouth_gap(q[:, 0] + h, q[:, 1]) - f) / h; gy = (mouth_gap(q[:, 0], q[:, 1] + h) - f) / h; l = np.maximum(np.hypot(gx, gy), .3); q = q - np.stack([gx, gy], 1) / l[:, None] * (f - d)[:, None] * .7
    q = resample(np.vstack([q, q[:1]]), n + 1)[:-1]; return q[:, 0], q[:, 1]


def light_shell():
    """The light outer skin: dense in the face, and with the break lines on its edges. Gives points, faces and the piece of each face."""
    pts, edges, index = [], [], {}
    def add(d):
        key = tuple(np.round(d, 5))
        if key not in index: index[key] = len(pts); pts.append(np.array(d))
        return index[key]
    for (a, b), line in list(_paths.items()):
        ids = [add(q) for q in line]; edges += list(zip(ids, ids[1:]))
    def ring(x, y): return on_face(x, y)
    marks, loops = [], []
    for d, n in ((.60, 26), (.44, 28), (.30, 30), (.19, 32), (.11, 34), (.05, 36), (-.005, 36), (-.04, 36), (-.080, 36)): marks.append(ring(*mouth_line(d, n))); loops.append(marks[-1])
    for s in (-1, 1):
        for k, n in ((1.72, 15), (1.40, 17), (1.12, 18), (.92, 18), (.66, 12)):
            t = np.linspace(0, TAU, n, endpoint=False) + k; marks.append(ring(s * EYE[0] + .32 * k * np.cos(t), EYE[1] + .285 * k * np.sin(t))); loops.append(marks[-1])
        t = np.linspace(0, TAU, 6, endpoint=False); marks += [ring([s * 1.13], [-.27])] + [ring(s * (1.13 + k * np.cos(t + k)), -.27 + k * np.sin(t + k)) for k in (.13, .26)]; t = np.linspace(-.30, .42, 5); marks.append(ring(s * (.62 + t), 1.22 + .06 * t)); marks.append(ring(s * (.62 + t[1:4]), 1.38 + .05 * t[1:4]))
    t = np.linspace(0, TAU, 7, endpoint=False); marks += [ring([NOSE[0]], [NOSE[1]]), ring(NOSE[0] + .13 * np.cos(t), NOSE[1] + .115 * np.sin(t)), ring(NOSE[0] + .26 * np.cos(t + .4), NOSE[1] + .23 * np.sin(t + .4)), ring([-.3, 0, .3, -.15, .15], [-2.24, -2.26, -2.24, -2.44, -2.44])]
    marks = np.concatenate(marks); at = lambda d: base(np.atleast_2d(d))[0]; line_at = at(np.array(pts)); keep = [q for q in marks if np.linalg.norm(line_at - at(q), axis=1).min() > .05]
    for q in keep: add(q)
    # The rings round the mouth and the eyes must be edges too, or a steep lip becomes a saw.
    breaks = {tuple(sorted(e)) for e in edges}; known = lambda q: index.get(tuple(np.round(q, 5))); loops = [[known(q) for q in l] for l in loops]
    rings = [(a, b) for l in loops for a, b in zip(l, l[1:] + l[:1]) if a is not None and b is not None and a != b]
    # Fill the rest. The face gets more points than the back.
    fill = []
    for y in np.arange(-2.96, 3.0, .07):
        for a in np.arange(0, 360, 4): fill.append(way(a + (y * 37) % 4, y))
    fill = np.array(fill); RND.shuffle(fill); pos = at(fill); near = smoothstep(-.2, .7, fill[:, 2]); want = .335 - .075 * near - .07 * smoothstep(1.9, 2.5, pos[:, 1])
    have = at(np.array(pts)); px, py = pos[:, 0], pos[:, 1]; front = fill[:, 2] > .1
    ok = ~(front & ((mouth_gap(px, py) < .74) | (eye_gap(px, py) < 1.95) | (np.hypot(px - NOSE[0], py - NOSE[1]) < .38)))
    for q, p, w, good in zip(fill, pos, want, ok):
        if not good or np.arccos(np.clip(q @ POLE, -1, 1)) < .24: continue
        if np.linalg.norm(have - p, axis=1).min() > w * .78: add(q); have = np.vstack([have, p])
    x = unit(np.cross(POLE, [0, 1, .1])); z = np.cross(POLE, x)
    [add(unit(POLE + .17 * (x * math.cos(t) + z * math.sin(t)))) for t in np.linspace(0, TAU, 8, endpoint=False)]
    d = np.array(pts); f, cut = triangles(d, edges + rings, POLE); cut &= breaks
    f += _cap(f, len(d)); d = np.vstack([d, POLE])
    f = [t if np.dot(np.cross(d[t[1]] - d[t[0]], d[t[2]] - d[t[0]]), d[t[0]]) > 0 else t[::-1] for t in f]   # judged on the ball: the walls of the mouth lean the wrong way
    c = unit(d[np.array(f)].mean(1)); q = base(d)[0]; deep = (d[:, 2] > .1) & ((mouth_gap(q[:, 0], q[:, 1]) < -.074) | (eye_gap(q[:, 0], q[:, 1]) < .68)); hole = deep[np.array(f)].all(1)
    f = [t for t, h in zip(f, hole) if not h]; c = c[~hole]
    # Which piece is each face in? Walk over the edges that are no break lines.
    link = {}
    for i, t in enumerate(f):
        for a, b in zip(t, t[1:] + t[:1]): link.setdefault(tuple(sorted((a, b))), []).append(i)
    piece = np.full(len(f), -1)
    for k, name in enumerate(PIECES):
        todo = [int(np.argmax(c @ SEEDS[name]))]
        if piece[todo[0]] >= 0: say("two seeds in one piece", name)
        while todo:
            i = todo.pop()
            if piece[i] >= 0: continue
            piece[i] = k; t = f[i]
            for a, b in zip(t, t[1:] + t[:1]):
                e = tuple(sorted((a, b)))
                if e not in cut: todo += [j for j in link[e] if piece[j] < 0]
    if (piece < 0).any(): say("faces without a piece", int((piece < 0).sum()))
    return d, f, piece, cut


def _cap(f, top):
    """Closes the mesh at the pole of the picture."""
    once = {}
    for t in f:
        for a, b in zip(t, t[1:] + t[:1]): once[a, b] = 1
    return [(b, a, top) for a, b in once if (b, a) not in once]


# ------------------------------------------------------------------ studio with soft bones

BONES = []      # name, place, parent


def bone(name, pos, parent="body"): BONES.append((name, np.array(pos, float), parent))


class EggStudio(Studio):
    """The same studio, but a point may follow four bones, and it knows how a crack moves it."""
    paint = {}

    def _his(s):
        new = not hasattr(s, "hio"); out = super()._his()
        if new:
            for o, h in zip(out, s.his):
                c = EggStudio.paint.get(id(h[0])); c = np.zeros((len(o.data.vertices), 4)) if c is None else c
                a = o.data.attributes.new("tint", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.ascontiguousarray(c, np.float32).ravel())
        return out

    def part(s, make, mat, skin="body", cage=.03, dens=1.0, kind="skin"):
        s.hi(make(True), mat); s.light_part(make(False), mat, skin, cage, dens, kind)

    def light_part(s, geo, mat, skin="body", cage=.03, dens=1.0, kind="skin", piece=None):
        s.lo(geo, mat, cage=cage, dens=dens); q = s.los[-1]; q.skin, q.kind, q.piece = skin, kind, piece

    def save(s, name, light, quality=(62, 66), pictures=True):
        """Order of the faces: what is always seen, the inside of the shell, the chick."""
        me = light.data; part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part)
        uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        nr = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get("vector", nr); nr = nr.reshape(-1, 3); me.calc_loop_triangles()
        pid = np.empty(len(me.polygons), int); me.attributes["piece"].data.foreach_get("value", pid); names = [b[0] for b in BONES]; groups = {"skin": [], "inside": [], "chick": []}; vs, seen = [], {}; cache = {}
        lv = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", lv)
        for t in me.loop_triangles:
            k = part[t.polygon_index]; p = s.los[k]; pc = int(pid[t.polygon_index]); off = s.place[p.model]; ids = []
            for l in t.loops:
                key = (int(lv[l]), *np.round(nr[l], 2), *np.round(uv[l], 5), k, pc)
                if key not in seen:
                    ck = (int(lv[l]), k, pc)
                    if ck not in cache:
                        q = co[lv[l]] - off - (MIDDLE[pc] * APART if p.kind == "inside" else 0); cache[ck] = (q, skin_of(p, q, pc), gap_of(q, pc) if p.piece is not None else (0, 0, 0, 0))
                    q, sk, gp = cache[ck]; seen[key] = len(vs); w = [(names.index(b), x) for b, x in sk][:4]; w += [(0, 0)] * (4 - len(w)); fl = Surface.all[p.mat].code(q) if hasattr(Surface.all[p.mat], "code") else (0, 0, 0, 0)
                    vs.append((*q, *nr[l], *uv[l], *fl, *gp, *[i for i, _ in w], *[x for _, x in w]))
                ids.append(seen[key])
            if len(set(ids)) == 3: groups[p.kind].append(ids)
        vs = np.array(vs); idx = [i for g in groups.values() for i in g]; lo, hi = vs[:, :3].min(0), vs[:, :3].max(0)
        w = vs[:, 20:24]; w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255); w[:, 0] += 255 - w.sum(1)
        # Points in the order of their first use: smaller steps, and kinder to the chip.
        order = {}
        for t in idx:
            for i in t: order.setdefault(i, len(order))
        inv = np.array(sorted(order, key=order.get)); vs, w = vs[inv], w[inv]; idx = np.array([[order[i] for i in t] for t in idx])
        d8 = lambda x, m: studio.delta8(np.round(np.clip(x, -1, 1) * m)); data = [studio.planes16(np.round((vs[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535)) for k in range(3)] + [studio.planes16(np.round(np.clip(vs[:, 6 + k], 0, 1) * 65535)) for k in range(2)]
        data += [d8(vs[:, 3 + k], 127) for k in range(3)] + [d8(vs[:, 8 + k], 255) for k in range(4)] + [d8(vs[:, 12 + k], 127) for k in range(4)] + [studio.delta8(vs[:, 16 + k]) for k in range(4)] + [studio.delta8(w[:, k]) for k in range(4)] + [studio.planes16(idx.ravel())]
        head = {"verts": len(vs), "tris": [len(g) for g in groups.values()], "min": lo.round(5).tolist(), "max": hi.round(5).tolist(), "bones": [[n, p.round(4).tolist(), q if n != "body" else None] for n, p, q in BONES]}
        h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); os.makedirs(studio.MODELS, exist_ok=True); f = os.path.join(studio.MODELS, name + ".bin")
        open(f, "wb").write(zlib.compress(struct.pack("<I", len(h)) + h + b"".join(data), 9)); say(name, head["tris"], "points", len(vs), round(os.path.getsize(f) / 1024, 1), "kB")
        if pictures and hasattr(s, "maps"):
            for k, q in zip(("color", "relief"), quality):
                m = (np.clip(s.maps[k], 0, 1) * 255 + .5).astype(np.uint8)
                for tag, im, qq in (("", m, q), ("-s", studio.halve(m), q + 6)):
                    tmp = f"/tmp/egg-{k}{tag}.png"; studio.save_png(tmp, im); f = os.path.join(studio.MODELS, f"egg-{k}{tag}.webp")
                    subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(qq), "-alpha_q", "60", "-exact", "-sharp_yuv", tmp, "-o", f], check=True); os.remove(tmp); say(os.path.basename(f), round(os.path.getsize(f) / 1024, 1), "kB")

    def _light(s):
        lo = super()._light(); me = lo.data; part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part); pid = np.zeros(len(part), int)
        for k, p in enumerate(s.los):
            if p.piece is not None:
                at = np.nonzero(part == k)[0]; assert len(at) == len(p.piece); pid[at] = p.piece
        me.attributes.new("piece", "INT", "FACE").data.foreach_set("value", pid); return lo


def face_pull(q):
    """How much the soft face follows its small bones."""
    x, y, z = q; f = float(smoothstep(.0, .5, z)); m = float(mouth_gap(np.array(x), np.array(y)))
    jaw = float(smoothstep(MOUTH[1] + .30, MOUTH[1] - .42, y) * smoothstep(1.0, .42, max(m, 0) + max(0, abs(x) - .9) * .5) * smoothstep(-2.82, -2.42, y)) * f
    out = [("jaw", jaw)]
    for s, n in ((-1, "L"), (1, "R")):
        out += [("corner" + n, .85 * f * (1 - .5 * jaw) * float(gauss((x - s * .92) / .36, (y - MOUTH[1]) / .52))), ("cheek" + n, .8 * f * float(gauss((x - s * 1.08) / .38, (y + .22) / .36))), ("ridge" + n, .8 * f * float(gauss((x - s * .62) / .46, (y - 1.20) / .20)) * float(smoothstep(1.05, 1.5, eye_gap(np.array(x), np.array(y)))))]
    out.append(("lip", .8 * f * float(gauss(x / .75, (y + .40) / .20)))); return out


def skin_of(p, q, piece):
    if callable(p.skin): return p.skin(q)
    if p.piece is None: return [(p.skin, 1.0)]
    return share(face_pull(q), "p_" + PIECES[piece])


def share(pull, home):
    """The three strongest small bones, and the rest for the home bone."""
    pull = sorted((w for w in pull if w[1] > .02), key=lambda w: -w[1])[:3]; rest = 1 - sum(w for _, w in pull)
    if rest < 0: pull = [(b, w / (1 - rest)) for b, w in pull]; rest = 0
    return sorted([(home, rest)] + pull, key=lambda w: -w[1])


def gap_of(q, piece):
    """Which way a crack pushes this point, and which crack: w is 0 for the first, 1 for the second."""
    best = (0, 0, 0, 0); most = 0
    for k, lines in CRACKPOINTS.items():
        for line, ends in lines:
            d = np.linalg.norm(line - q, axis=1); i = int(np.argmin(d)); w = math.exp(-(d[i] / .55) ** 2) * ends[i]
            if w <= most + .02: continue
            # Away from the line, toward the middle of the own piece.
            t = unit(line[min(i + 2, len(line) - 1)] - line[max(i - 2, 0)]); a = MIDDLE[piece] - line[i]; a = a - t * (a @ t); a = unit(a) + unit(line[i] * [1, .6, 1]) * .35
            most = w; best = (*np.clip(a * w * .74, -1, 1), k - 1)
    return best


CRACKPOINTS = {k: [(base(l)[0], np.clip(np.minimum(np.arange(len(l)), np.arange(len(l))[::-1]) / 3.0, .0 if k == 1 else .25, 1)) for l in v] for k, v in CRACKLINES.items()}
MIDDLE = [base(SEEDS[p][None])[0][0] for p in PIECES]


# ------------------------------------------------------------------ surfaces

def tint(s, i):
    n = s.n.new("ShaderNodeAttribute"); n.attribute_name = "tint"; q = s.n.new("ShaderNodeSeparateColor"); s.l.new(n.outputs["Color"], q.inputs[0]); return n.outputs["Alpha"] if i == 3 else q.outputs[i]


def flags(s, metal=0, glow=0, horn=0, kind=0):
    """x metal, y glows like the light inside, z place on the horn, w 1 shell, 0.5 eye."""
    s.code = lambda q: tuple(v(q) if callable(v) else v for v in (metal, glow, horn, kind)); return s


def surfaces():
    # Shell: warm white, satin, with pores, speckles in three sizes, cloudy stains, and dust where it stood.
    s = flags(Surface("shell"), kind=1); y = s.axis(1); cloud = s.noise(.9, 5, warp=.5); fine = s.noise(5.5, 5)
    c = s.mix(s.ramp(cloud, .32, .68), "#e7cfae", "#f6ead6"); c = s.mix(s.ramp(y, -.4, -2.9), c, s.mix(.62, c, "#c79a78")); c = s.mix(s.ramp(y, 1.9, 3.1), c, s.mix(.40, c, "#cfa184"))
    freck = 0
    for scale, size, where, seed in ((1.7, .17, .47, 0), (4.0, .19, .46, 3), (10.0, .19, .45, 7)):
        v = s.stretch(1, 1.15, 1); wob = s.noise(scale * 2.2, 2); d = s.add(s.cells(scale, vec=v), s.mul(s.sub(wob, .5), .16)); clump = s.ramp(s.noise(.8 + seed * .13, 3, s.stretch(1, .8, 1)), where - .04, where + .10)
        spot = s.mul(s.ramp(d, size, size * .62), clump); freck = s.big(freck, spot)
    c = s.mix(s.mul(freck, s.ramp(fine, .2, .5, .55, .95)), c, "#8a5638")
    flesh = tint(s, 0); c = s.mix(s.mul(flesh, .80), c, "#c4735f"); c = s.mix(s.mul(s.ramp(flesh, .55, 1.0), .55), c, "#8d3f3c")
    track = s.mul(tint(s, 2), s.ramp(s.noise(3.2, 6, rough=.7), .36, .58)); c = s.mix(s.mul(track, .78), c, "#46383a")
    old = tint(s, 3); c = s.mix(old, c, "#4a2f28")
    dust = s.mul(tint(s, 1), s.ramp(s.noise(4, 6, rough=.7), .25, .62)); c = s.mix(s.mul(dust, .80), c, "#7a6058")
    cav = s.inv(s.cavity(.30, 1.1)); c = s.mix(s.mul(s.ramp(cav, .12, .80), .62), c, "#8c4a3c")
    scr = s.ramp(s.noise(3.5, 3, s.stretch(1.2, 9, 1.2), rough=.6), .70, .73); c = s.mix(s.mul(scr, .22), c, "#fffaf0")
    pore = s.mul(s.ramp(s.cells(17), .20, .06), s.ramp(s.noise(2.3, 3), .30, .55)); c = s.mix(s.mul(pore, .42), c, "#a5745a")
    r = s.add(s.add(.36, s.mul(cloud, .16)), s.add(s.mul(freck, .10), s.add(s.mul(dust, .35), s.mul(track, .3)))); r = s.sub(r, s.mul(flesh, .10))
    s.finish(c, r, s.sub(s.add(s.mul(s.noise(9, 4), .55), s.mul(freck, .35)), s.add(pore, s.mul(track, .5))), .55, .035)
    # Broken edge and inside: chalk white outside, then the warm skin that the light shines through.
    s = flags(Surface("shellin"), glow=lambda q: 1.0, kind=1); n = s.noise(2.5, 5, warp=.8); vein = s.ramp(s.math("ABSOLUTE", s.sub(s.noise(1.9, 4, warp=1.0), .5)), .035, .0)
    c = s.mix(s.ramp(n, .3, .7), "#ff9a3a", "#ffc873"); c = s.mix(s.mul(vein, .6), c, "#e0502a"); s.finish(c, .55)
    s = flags(Surface("shelledge"), glow=lambda q: .42, kind=1); n = s.noise(14, 5); s.finish(s.mix(s.ramp(n, .3, .7), "#e6c49c", "#fff4e0"), .8, n, .5, .02)
    # Horn: dark brown root, streaks along, pale worn tip and ridges.
    s = flags(Surface("horn"), horn=horn_place); t = tint(s, 0); g = s.noise(6, 6, s.stretch(1, 1, 1), rough=.65); ridge = tint(s, 1); e = s.edge(.04)
    c = s.mix(s.ramp(s.add(t, s.mul(s.sub(g, .5), .30)), .10, .72), "#1f1413", "#563a2e"); c = s.mix(s.ramp(s.add(t, s.mul(s.sub(g, .5), .25)), .74, 1.0), c, "#c9a77f")
    c = s.mix(s.mul(ridge, .30), c, s.mix(.42, c, "#d8b48c")); c = s.mix(s.mul(s.ramp(ridge, .28, .0), .62), c, "#1c1110"); c = s.mix(s.mul(e, .5), c, "#e9d3b0")
    s.finish(c, s.sub(s.add(.42, s.mul(s.sub(g, .5), .3)), s.mul(ridge, .10)), s.noise(22, 4), .5, .02)
    # Leather, brass, steel, hair, eyes, mouth
    s = flags(Surface("belt")); g = s.cells(11, "DISTANCE_TO_EDGE", random=.95); n = s.noise(1.8, 6); e = s.edge(.05)
    c = s.mix(s.ramp(n, .3, .7), "#4a241c", "#7c4029"); c = s.mix(s.mul(e, .75), c, "#c07f50"); c = s.mix(s.mul(s.inv(s.cavity(.16)), .8), c, "#1c0d0c"); c = s.mix(s.mul(s.ramp(s.noise(5, 4), .56, .70), .30), c, "#b98058")
    s.finish(c, s.add(s.sub(.56, s.mul(e, .16)), s.mul(s.sub(n, .5), .3)), s.add(s.mul(s.ramp(g, 0, .14), .5), s.mul(n, .6)), .30, .02)
    p = mats.plain("thread", "#e3c08a", .8); flags(p)
    for name, col, dark in (("brass", "#e2ab48", "#6d4214"), ("steel", "#b9bfc8", "#50545e")): flags(mats.steel(name, col, .30, (4, 9, 4), dark, scale=5), metal=.9)
    s = flags(Surface("hair")); g = s.noise(7, 5, s.stretch(1, 5, 5)); e = s.edge(.03); t = tint(s, 0); c = s.mix(s.ramp(g, .3, .7), "#1d1113", "#4a2c26"); c = s.mix(s.mul(t, .7), c, "#8a5a44"); c = s.mix(s.mul(s.inv(s.cavity(.08)), .7), c, "#0d0709"); s.finish(c, .55, g, .4, .02)
    s = flags(Surface("eye"), kind=.5); t = tint(s, 0); a = tint(s, 1); n = s.noise(9, 4); c = s.mix(s.ramp(t, .95, .62), "#d98a5a", "#fff3dc")
    vein = s.mul(s.ramp(s.math("ABSOLUTE", s.sub(s.noise(5, 4, warp=1.2), .5)), .03, .0), s.ramp(t, .60, .95)); c = s.mix(s.mul(vein, .6), c, "#c43a2a")
    iris = s.ramp(t, .47, .445); ray = s.noise(3, 3, None); c = s.mix(iris, c, s.mix(s.ramp(t, .20, .46), "#ffb42e", "#a8380f")); c = s.mix(s.mul(iris, s.ramp(t, .40, .46)), c, "#3d0f0a"); c = s.mix(s.ramp(t, .245, .225), c, "#120507"); c = s.mix(a, c, "#ffffff"); s.finish(c, .10)
    s = flags(Surface("gum")); n = s.noise(5, 5); c = s.mix(s.ramp(n, .3, .7), "#a83a42", "#d9666a"); c = s.mix(s.mul(s.inv(s.cavity(.20)), .85), c, "#4d1018"); s.finish(c, .26, s.noise(8, 4), .4, .03)
    s = flags(Surface("throat")); z = s.axis(2); s.finish(s.mix(s.ramp(z, .35, 1.15), "#26090c", "#93323a"), .95, s.noise(4, 4), .4, .04)
    s = flags(Surface("tongue")); n = s.cells(16); s.finish(s.mix(s.ramp(s.axis(2), .7, 1.4), "#8a2733", "#d8626a"), .32, n, .4, .02)
    s = flags(Surface("tooth")); t = tint(s, 0); n = s.noise(3.5, 5); st = s.noise(6, 5, s.stretch(4, .7, 4)); e = s.edge(.05)
    c = s.mix(s.ramp(s.add(t, s.mul(s.sub(n, .5), .5)), .30, .95), "#fff6e2", "#d9a860"); c = s.mix(s.mul(s.ramp(st, .52, .72), .35), c, "#b98548"); c = s.mix(s.mul(s.inv(s.cavity(.14)), .9), c, "#6b3524"); c = s.mix(s.mul(e, .4), c, "#fffdf5")
    s.finish(c, s.add(.22, s.mul(n, .14)), s.add(st, s.mul(s.noise(20, 2), .2)), .35, .02)
    # The chick
    s = flags(Surface("down")); g = s.noise(10, 5, s.stretch(1.6, .7, 1.6)); y = s.axis(1); c = s.mix(s.ramp(g, .3, .7), "#f7a71c", "#ffe06a"); c = s.mix(s.ramp(y, -.1, -.5), c, "#fff0b8"); c = s.mix(s.mul(s.inv(s.cavity(.07)), .8), c, "#d9720f"); s.finish(c, .85, g, .5, .015)
    flags(mats.plain("beak", "#ff7d1f", .35, vary=.2)); s = flags(Surface("bead")); s.finish(s.mix(tint(s, 0), s.mix(s.ramp(s.axis(1), .02, .24), "#6b3416", "#170a08"), "#ffffff"), .07)


# ------------------------------------------------------------------ parts

HORN = {-1: [(-1.02, 1.47, .08), (-1.52, 1.44, .15), (-2.12, 1.62, .23), (-2.52, 2.14, .26), (-2.56, 2.80, .22), (-2.36, 3.36, .14)], 1: [(1.10, 1.74, .08), (1.60, 1.80, .15), (2.12, 2.10, .22), (2.50, 2.62, .26), (2.78, 3.14, .24), (3.02, 3.62, .18)]}
RINGS = 8
_horn = {s: spline(HORN[s], 200) for s in HORN}


def horn_place(q):
    c = _horn[-1 if q[0] < 0 else 1]; return .08 + .92 * float(np.argmin(np.linalg.norm(c - np.asarray(q), axis=1))) / 199


def horn(s, d):
    t = np.linspace(0, 1, 260) if d else np.r_[np.linspace(0, 1, 2 * RINGS + 3)[:-1], .974, .992, 1]; n = len(t); c = _horn[s]; mid = np.stack([np.interp(t * 199, np.arange(200), c[:, k]) for k in range(3)], 1); r = np.interp(t, *spline([(0, .41), (.2, .415), (.45, .385), (.7, .345), (.86, .295), (.94, .245), (.975, .190), (.993, .110), (1, .03)], 400).T)
    k = t * (2 * RINGS + 2) / 2; saw = k % 1; ring = (np.where(saw < .72, saw / .72, (1 - saw) / .28) if d else np.where((np.arange(n) % 2) & (t < .98), .85, 0)) * smoothstep(1.0, .80, t); r = r * (.97 + .06 * ring)
    g = sweep(mid, r, HI(d, 90, 10), up=(0, 0, 1))
    if d:
        m = 90; tt = np.repeat(t, m); rr = np.repeat(ring, m); a = np.tile(np.arange(m) / m * TAU, n); q = np.stack([np.cos(a) * 5, np.sin(a) * 5, tt * 5], 1); amt = noise(q, 1.0, 6) * .012 * (1 - tt) + np.abs(noise(np.stack([np.cos(a) * 9, np.sin(a) * 9, tt * 2], 1), 1.4, 2)) * -.014
        if s > 0: amt -= .13 * gauss((tt - .84) / .035, ((a - 2.3 + math.pi) % TAU - math.pi) / .55)      # the chip
        g = push(g, amt); EggStudio.paint[id(g)] = np.stack([tt, rr, tt * 0, tt * 0], 1)
    return g


def cup(s, d):
    c = _horn[s]; i = [0, 6, 14, 26, 31, 31, 26]; r = [.62, .59, .53, .495, .485, .42, .42]
    if d: k = np.linspace(0, 1, 60); i = np.interp(k, np.linspace(0, 1, 7), i); g = sweep(np.stack([np.interp(i, np.arange(200), c[:, q]) for q in range(3)], 1) + np.outer(k * 1e-4, [s, 0, 0]), np.interp(k, np.linspace(0, 1, 7), r), 90, caps=False, up=(0, 0, 1)); return push(g, noise(g.v, 3, 2) * .02)
    return sweep(c[[0, 14, 31, 32]] + np.outer(np.arange(4) * 1e-4, [s, 0, 0]), [.62, .53, .485, .42], 10, caps=False, up=(0, 0, 1))


def belt(d):
    n = HI(d, 520, 34); sec = [(-.21, -.10), (-.21, .055), (-.185, .085), (.185, .085), (.21, .055), (.21, -.10)] if not d else fillet([(-.21, -.10), (-.21, .085), (.21, .085), (.21, -.10)], .04, 8).tolist()
    if d: sec = resample(np.array(sec), 46)
    v, f, m = [], [], len(sec)
    for i in range(n):
        a = 360 * i / n; y = BAND_Y(a); p = shell(np.array([way(a, y - .2), way(a, y + .2), way(a, y)])); t = unit(p[1] - p[0]); o = unit(np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])); o = unit(o - t * (o @ t)); mid = (p[0] + p[1] + p[2]) / 3
        w = 1 + .06 * math.sin(a * .09) + (.02 * math.sin(a * .5) if d else 0)
        for u, h in sec:
            if d: h = h + (.012 * math.sin(a * 1.1 + u * 9) - .022 * math.exp(-((abs(u) - .150) / .012) ** 2)) * (h > 0)
            v.append(mid + t * u * w + o * (h + .02))
    for i in range(n):
        j = (i + 1) % n; f += [(i * m + k, j * m + k, j * m + k + 1, i * m + k + 1) for k in range(m - 1)]
    g = Geo(v, f, [(k, k + 1) for k in range(m - 1)]); q = f[m // 2]; out = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]) @ (g.v[q[0]] * [1, 0, 1]); return g if out > 0 else g.flip()


def on_belt(a, up=0, out=0):
    y = BAND_Y(a); p = shell(np.array([way(a, y - .2), way(a, y + .2), way(a, y)])); t = unit(p[1] - p[0]); o = unit(np.array([math.sin(math.radians(a)), 0, math.cos(math.radians(a))])); o = unit(o - t * (o @ t)); return p.mean(0) + t * up + o * (.105 + out), np.stack([np.cross(t, o), t, o], 1)


def put(g, place): p, m = place; return Geo(g.v @ m.T + p, g.f, g.seams)


def studs(d):
    out = []
    for a in range(0, 360, 15):
        if abs((a % 180) - 90) < 24 or a in (165, 180, 195): continue
        out.append(put(lathe([(.082, -.01), (.080, .02), (.055, .055), (0, .070)] if not d else [(.095, -.01), (.095, .012), (.078, .018)] + [(.074 * math.cos(t), .016 + .062 * math.sin(t)) for t in np.linspace(0, 1.55, 10)] + [(0, .078)], HI(d, 24, 6)).rot("x", 90), on_belt(a)))
    return join(*out)


def stitches():
    out = []
    for a in np.arange(0, 360, 3.6):
        if abs((a % 180) - 90) < 19: continue
        for u in (-.150, .150): out.append(put(sweep([(-.034, 0, -.004), (-.02, 0, .008), (.02, 0, .008), (.034, 0, -.004)], .0105, 6, up=(0, 1, 0)), on_belt(a, u, -.004)))
    return join(*out)


def buckle(d):
    f = lambda w, h, r: put(sweep(np.vstack([q := np.c_[rounded(w, h, .06, HI(d, 6, 1)), np.zeros(len(rounded(w, h, .06, HI(d, 6, 1))))], q[:1]]), r, HI(d, 16, 5), caps=False, up=(0, 0, 1)), on_belt(180, 0, .055))
    return join(f(.42, .52, .040), put(sweep([(-.19, 0, .02), (0, 0, .05), (.21, 0, .04)], [.030, .028, .018], HI(d, 14, 4), up=(0, 1, 0)), on_belt(180, 0, .055)))


def rounded(w, h, r, steps): return fillet([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, steps, closed=True)


def tail(d):
    """The loose end of the belt, which hangs over the back."""
    n = HI(d, 40, 5); t = np.linspace(0, 1, n); a0 = 191; mid = []
    for k in t: a = a0 + 15 * k; y = BAND_Y(a) + .02 - 1.15 * k ** 1.5; p = shell(way(a, y)[None])[0]; o = unit(p * [1, .25, 1]); mid.append((p + o * (.15 + .10 * math.sin(k * 3)), o))
    v, f = [], []; m = HI(d, 9, 2)
    for i, (p, o) in enumerate(mid):
        u = unit(mid[min(i + 1, n - 1)][0] - mid[max(i - 1, 0)][0]); side = np.cross(u, o); w = .15 * (1 if t[i] < .86 else 1 - .75 * (t[i] - .86) / .14)
        for sg in (1, -1):
            for q in np.linspace(-1, 1, m): v.append(p + side * q * w + o * (sg * .025 - (.02 * q * q if d else 0) + (-.018 * math.exp(-((abs(q) - .72) / .08) ** 2) * sg if d else 0)))
    c = 2 * m
    for i in range(n - 1):
        for k in range(m - 1): f += [(i * c + k, i * c + k + 1, (i + 1) * c + k + 1, (i + 1) * c + k), (i * c + m + k + 1, i * c + m + k, (i + 1) * c + m + k, (i + 1) * c + m + k + 1)]
        f += [(i * c + m, i * c, (i + 1) * c, (i + 1) * c + m), (i * c + m - 1, i * c + 2 * m - 1, (i + 1) * c + 2 * m - 1, (i + 1) * c + m - 1)]
    e = (n - 1) * c; f += [(e + k, e + k + 1, e + m + k + 1, e + m + k) for k in range(m - 1)]
    g = Geo(v, f); q = g.f[0]; good = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]) @ mid[0][1] > 0; return g if good else g.flip()


def eye_at(s):
    p, n = base(on_face([s * EYE[0]], [EYE[1]])); return p[0] + np.array([0, 0, -.105])


ER = .29


def eyeball(s, d):
    c = eye_at(s); rows = HI(d, 60, 6); prof = [(ER * math.sin(t), ER * math.cos(t)) for t in np.linspace(1.75, 0, rows)]; prof[-1] = (0, ER); g = lathe(prof, HI(d, 120, 12)).rot("x", 90).rot("y", s * 13)
    if d:
        q = Geo(g.v, []).rot("y", -s * 13).v / ER; t = np.arccos(np.clip(q[:, 2], -1, 1)); shine = np.maximum(smoothstep(.115, .09, np.hypot(q[:, 0] + .13, q[:, 1] - .16)), smoothstep(.05, .035, np.hypot(q[:, 0] - .12, q[:, 1] + .13)) * .7) * (q[:, 2] > 0)
        EggStudio.paint[id(g := g.move(*c))] = np.stack([t, shine, t * 0, t * 0], 1); return g
    return g.move(*c)


def lid(s, up, d):
    """A piece of a ball that turns around the eye. The rest pose is half open."""
    c = eye_at(s); n, m = HI(d, 60, 9), HI(d, 40, 3); R = .325; a0, a1 = (24, 118) if up else (-34, -112); v, f = [], []
    sec = [(R - .045, a0)] + [(R + (.030 * math.exp(-((k * (a1 - a0)) / 11) ** 2) if d else .02 * (k == 0)), a0 + (a1 - a0) * k) for k in np.linspace(0, 1, m)]
    for r, a in sec:
        for b in np.linspace(-88, 88, n):
            rr = r + (0 if not d else -.010 * math.exp(-(((a - a0) * (1 if up else -1) - 17) / 3) ** 2) - .007 * math.exp(-(((a - a0) * (1 if up else -1) - 30) / 3) ** 2)); A, B = math.radians(a), math.radians(b); v.append((rr * math.sin(B) * 1.04, rr * math.cos(B) * math.sin(A), rr * math.cos(B) * math.cos(A)))
    for i in range(len(sec) - 1): f += [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for k in range(n - 1)]
    g = Geo(v, f, [(k, k + 1) for k in range(n - 1)]); g = g if up else g.flip(); g = g.rot("y", s * 13).move(*c)
    if d: r = np.repeat(np.arange(len(sec)), n) / len(sec); EggStudio.paint[id(g)] = np.stack([.40 + .50 * smoothstep(.22, .0, r), r * 0, r * 0, r * 0], 1)
    return g


def brow(s, d):
    xy = np.array([(s * .13, 1.045), (s * .36, 1.17), (s * .70, 1.27), (s * 1.02, 1.24), (s * 1.24, 1.08)]); n = HI(d, 60, 8); xy = spline(xy, n); p = shell(on_face(xy[:, 0], xy[:, 1])); o = unit(p * [1, .35, 1]); p = p + o * .055
    t = np.linspace(0, 1, n); size = np.interp(t, [0, .12, .45, .8, 1], [.085, .145, .155, .105, .03])
    if not d:
        g = sweep(p, size, 7, up=(0, 1, 0), shape=lambda a: 1.0 - .28 * abs(math.sin(a))); return g
    r = np.random.RandomState(5 + s); out, paint = [], []
    core = sweep(p, size * .82, 24, up=(0, 1, 0), shape=lambda a: 1.0 - .28 * abs(math.sin(a))); out.append(core); paint.append(np.zeros(len(core.v)))
    T = unit(np.gradient(p, axis=0))
    for k in range(120):
        i = int(r.uniform(0, .93) * n); a = r.uniform(-2.0, 2.0); up = unit(np.cross(o[i], T[i])) * (1 if np.cross(o[i], T[i])[1] > 0 else -1); q0 = p[i] + (o[i] * math.cos(a) * .72 + up * math.sin(a)) * size[i] * .80; L = r.uniform(.20, .36) * (1 - .3 * t[i])
        flare = up * (.35 * math.sin(a) + .22) + o[i] * .20; line = [q0 + (T[i] * u + flare * u * u * .9 - o[i] * u * u * u * .35) * L + r.normal(0, .004, 3) for u in np.linspace(-.15, 1, 7)]
        b = sweep(line, np.interp(np.linspace(0, 1, 7), [0, .3, .7, 1], [.006, .036, .025, .004]) * r.uniform(.8, 1.25), 8, up=(.1, 1, .1)); out.append(b); paint.append(np.repeat(np.linspace(0, 1, 7), 8) ** 2 * r.uniform(.3, 1))
    g = join(*out); q = np.concatenate(paint); EggStudio.paint[id(g)] = np.stack([q] * 4, 1); return g


def lip_z(x, y): return shell(on_face(np.array([x]), np.array([y])))[0, 2]


def tooth(k, upper, d):
    r = np.random.RandomState(20 + k + 10 * upper); w = [.33, .37, .39, .36, .32][k] if upper else [.31, .36, .38, .37, .32][k]; W = [.33, .37, .39, .36, .32] if upper else [.31, .36, .38, .37, .32]
    x = sum(W[:k]) + w / 2 - sum(W) / 2; h = .665 + r.uniform(-.03, .03); deep = .26; z = min(lip_z(x, MOUTH[1] + (MH + .09) * (1 if upper else -1)), lip_z(0, MOUTH[1] + MH + .09)) - .30
    sgn = -1 if upper else 1; w2 = w - .022
    if d:
        g = subdivide(bevel(box(w2, h, deep), .036, 4), 3, False); q = g.v / np.array([w2 / 2, h / 2, deep / 2]); biting = q[:, 1] * sgn       # 1 at the biting edge
        q[:, 0] *= 1 - .07 * smoothstep(.2, -1, biting); v = q * np.array([w2 / 2, h / 2, deep / 2]); v[:, 1] += sgn * (.012 * np.sin(q[:, 0] * 4 + k)) * smoothstep(.4, 1, biting); v[:, 2] += .035 * (1 - q[:, 0] ** 2) * (q[:, 2] > 0) - .010 * np.abs(np.sin(q[:, 0] * 5 + k * 2)) * (q[:, 2] > 0)
        v += fbm(v + k, 7, 3, k)[:, None] * .008
        if (k, upper) in ((3, True), (1, False)): cut = np.clip(v[:, 0] * (1 if upper else -1) + v[:, 1] * sgn * .8 - w2 * .5 - h * .27, 0, 1); v[:, 1] -= sgn * cut * .9; v[:, 0] -= (1 if upper else -1) * cut * .5     # broken corners
        g = Geo(v, g.f)
    else:
        g = bevel(box(w2, h, deep), .040, 1); g.v[:, 0] *= 1 - .07 * (g.v[:, 1] * sgn < 0)
        if (k, upper) in ((3, True), (1, False)): cut = np.clip(g.v[:, 0] * (1 if upper else -1) + g.v[:, 1] * sgn * .8 - w2 * .5 - h * .27, 0, 1); g.v[:, 1] -= sgn * cut * .9
    paint = smoothstep(.55, -1, g.v[:, 1] * sgn / (h / 2)); g = g.rot("z", r.uniform(-3, 3)).rot("y", x * 14).move(MOUTH[0] + x, MOUTH[1] + (.345 if upper else -.355), z)
    if d: EggStudio.paint[id(g)] = np.stack([paint] * 4, 1)
    return g


def gum(upper, d):
    n = HI(d, 120, 9); xs = np.linspace(-.90, .90, n); s = 1 if upper else -1; z0 = lip_z(0, MOUTH[1] + (MH + .09)); W = np.cumsum([0] + ([.33, .37, .39, .36, .32] if upper else [.31, .36, .38, .37, .32])); W = W - W[-1] / 2
    near = np.min(np.abs(xs[:, None] - W[None]), axis=1); scal = np.clip(near / .17, 0, 1) ** .8 if d else np.full(n, .55)
    p = [(MOUTH[0] + x, MOUTH[1] + s * (.665 + .045 * q), min(lip_z(x * 1.12, MOUTH[1] + (MH + .09) * s), z0) - .32) for x, q in zip(xs, scal)]; return sweep(p, .175, HI(d, 36, 7), up=(0, 1, 0), shape=lambda a: 1.0)


def throat(d):
    """The room behind the teeth. It begins on the inner edge of the lip and ends in the dark."""
    n = 36; x, y = mouth_line(-.052, n); first = shell(on_face(x, y)); rows = [first]
    for k, z in ((1.05, .55), (.86, .28)): rows.append(np.stack([MOUTH[0] + (x - MOUTH[0]) * k, MOUTH[1] + (y - MOUTH[1]) * k, np.full(n, z)], 1))
    if not d: rows = [q[::2] if i else q for i, q in enumerate(rows)]
    v = np.concatenate(rows); f = []; at = np.cumsum([0] + [len(q) for q in rows])
    for i in range(len(rows) - 1):
        a, b = len(rows[i]), len(rows[i + 1])
        if a == b: f += [(at[i] + j, at[i] + (j + 1) % a, at[i + 1] + (j + 1) % b, at[i + 1] + j) for j in range(a)]
        else:
            for j in range(b): p, q = at[i] + 2 * j, at[i] + (2 * j + 1) % a; f += [(p, q, at[i + 1] + j), (q, at[i] + (2 * j + 2) % a, at[i + 1] + (j + 1) % b), (q, at[i + 1] + (j + 1) % b, at[i + 1] + j)]
    m = len(rows[-1]); f.append(tuple(at[-2] + j for j in range(m))); g = Geo(v, f, [(at[-2] + j, at[-2] + (j + 1) % m) for j in range(m - 1)] + [(0, at[1]), (at[1], at[2])])
    q = f[0]; inside = np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]) @ (np.array([MOUTH[0], MOUTH[1], 1]) - g.v[q[0]]); return g if inside > 0 else g.flip()


def tongue(d):
    g = ball(1, HI(d, 60, 9), HI(d, 30, 5)); v = g.v * [.50, .13, .46]; v[:, 1] += .10 * (v[:, 2] / .46) ** 2 - (.05 * np.exp(-(v[:, 0] / .05) ** 2) if d else 0); return Geo(v, g.f, g.seams).move(MOUTH[0], MOUTH[1] - .47, .80)


def throat_skin(q):
    """The front edge moves exactly like the lip, the back not at all."""
    k = float(smoothstep(.3, .9, q[2])); return share([(b, w * k) for b, w in face_pull(q * [1, 1, 0] + [0, 0, 1.2])], "p_face")


def staple(k, d):
    line = path("B0", "R4"); i = [2, 5, 8][k]; i = min(i, len(line) - 2); c = shell(line[i][None])[0]; t = unit(shell(line[i + 1][None])[0] - shell(line[i - 1][None])[0]); o = unit(c * [1, .3, 1]); side = np.cross(t, o); side = unit(side + t * (.25 * (k - 1))); w = .27 - .03 * k
    p = [c + side * w * .98 - o * .10, c + side * w + o * .045, c + side * w * .8 + o * .075, c - side * w * .8 + o * .075, c - side * w + o * .045, c - side * w * .98 - o * .10]
    return sweep(fillet(p, .03, 4) if d else [p[0], p[1] + o * .02, p[4] + o * .02, p[5]], .046, HI(d, 20, 4), up=tuple(t))


# ------------------------------------------------------------------ the chick

def chick(st):
    st.model("chick", (12, 0, 0)); prof = [(0, -.50), (.22, -.485), (.40, -.36), (.455, -.17), (.42, .02), (.375, .14), (.385, .28), (.36, .42), (.24, .55), (0, .60)]
    R = lambda y: float(np.interp(y, [p[1] for p in prof], [p[0] for p in prof])); soft = lambda q: [("chick", 1 - (w := float(smoothstep(-.02, .20, q[1])))), ("chead", w)]
    def body(d):
        g = lathe(spline(prof, HI(d, 160, 9)) if d else spline(prof, 9), HI(d, 220, 13), start=180); g.v[np.abs(g.v[:, 0]) + np.abs(g.v[:, 2]) < 1e-4] *= [0, 1, 0]
        v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); q = np.stack([np.sin(a) * 9, np.cos(a) * 9, v[:, 1] * 6], 1); f = (np.abs(noise(q + fbm(v, 5, 2, 3)[:, None] * .6, 1.7, 2)) - .3) * .026 + noise(v, 26, 4) * .008 if d else (RND.uniform(-.012, .020, len(v)))
        return push(g, f)
    st.part(body, "down", soft, .05, .9, "chick")
    for s, n in ((-1, "L"), (1, "R")):
        ex, ey = s * .170, .315; z = math.sqrt(R(ey) ** 2 - ex ** 2)
        def ceye(d):
            g = lathe([(.118 * math.sin(t), .085 * math.cos(t)) for t in np.linspace(1.5, .12 if not d else .02, HI(d, 24, 3))] + [(0, .085)], HI(d, 50, 10)).scale(1, 1, 1.22).rot("x", 90).rot("y", s * 24)
            if d: q = g.v; EggStudio.paint[id(g := g.move(ex, ey, z - .015))] = np.stack([np.maximum(smoothstep(.036, .028, np.hypot(q[:, 0] + .025, q[:, 1] - .055)), smoothstep(.018, .012, np.hypot(q[:, 0] - .035, q[:, 1] + .05)))] * 4, 1); return g
            return g.move(ex, ey, z - .015)
        st.part(ceye, "bead", "ceye" + n, .02, 1.5, "chick")
        wing = lambda d: (lambda g: push(g, (np.abs(noise(g.v * [9, 3, 14], 1.5, 5)) - .3) * .035) if d else g)(ball(1, HI(d, 80, 7), HI(d, 40, 4)).scale(.075, .25, .17).move(0, -.21, 0).rot("z", s * 14).move(s * .42, .06, -.02))
        st.part(wing, "down", "wing" + n, .05, .7, "chick")
        ch = lambda d: sweep(spline([(s * .19, .46, .04), (s * .27, .57, .06), (s * .30, .70, .07), (s * .26, .80, .08)], HI(d, 40, 5)), np.interp(np.linspace(0, 1, HI(d, 40, 5)), [0, .5, .85, 1], [.062, .052, .030, .008]) * (1 + (.09 * np.sin(np.linspace(0, 1, 40) * 40) if d else 0)), HI(d, 30, 6))
        def chorn(d):
            g = ch(d)
            if d: t = np.repeat(np.linspace(0, 1, 40), 30); EggStudio.paint[id(g)] = np.stack([t * .9, .5 + .5 * np.sin(t * 40), t * 0, t * 0], 1)
            return g
        st.part(chorn, "hornlet", "chead", .02, 1.0, "chick")
        toe = lambda d: join(*[sweep([(s * .15, -.46, .03), (s * .15, -.555, .05), (s * .15 + .10 * math.sin(a), -.585, .05 + .13 * math.cos(a))], [.026, .030, .016], HI(d, 16, 4)) for a in (-.7, 0, .7)]); st.part(toe, "beak", "chick", .015, .7, "chick")
    bk = lambda s: lambda d: (lambda g: Geo(g.v * [1, 1, 1], g.f, g.seams))(ball(1, HI(d, 40, 7), HI(d, 20, 4)).scale(.105, .050, .15)).move(0, .195 + s * .024, .385)
    st.part(bk(1), "beak", "chead", .02, 1, "chick"); st.part(bk(-1), "beak", "cbeak", .02, .7, "chick")
    st.model("egg")


# ------------------------------------------------------------------ all together

def paint_shell(d, p):
    x, y = p[:, 0], p[:, 1]; front = smoothstep(.05, .35, d[:, 2]); m = mouth_gap(x, y); e = eye_gap(x, y); b0 = base(d)[0]
    flesh = np.maximum.reduce([smoothstep(.17, .045, m), .45 * smoothstep(1.22, .92, e), .85 * gauss((x - NOSE[0]) / .17, (y - NOSE[1]) / .15), .22 * gauss((np.abs(x) - 1.1) / .34, (y + .2) / .3)]) * front
    r = np.hypot(p[:, 0], p[:, 2]); dust = np.maximum(gauss((r - .78) / .24) * (y < -2) * 1.0, .45 * smoothstep(-2.3, -2.9, y))
    # The tyre track: it comes from the lower left of the back and runs over the old crack.
    u = -x * math.cos(.95) + (y - .15) * math.sin(.95); v = x * math.sin(.95) + (y - .15) * math.cos(.95); bars = smoothstep(-.1, .25, np.sin((u - np.abs(v) * .75) * 21)) * smoothstep(.40, .36, np.abs(v)) * smoothstep(.035, .06, np.abs(v)); edge = smoothstep(.055, .04, np.abs(np.abs(v) - .43))
    track = np.maximum(bars, edge) * smoothstep(-.1, -.35, d[:, 2]) * smoothstep(-2.1, -1.4, u) * smoothstep(2.0, 1.3, u); old = old_crack(b0)
    up = y - (1.60 + .17 * d[:, 0] / np.maximum(np.hypot(d[:, 0], d[:, 2]), 1e-6)); under = .55 * smoothstep(-.52, -.17, up) * smoothstep(.32, .17, up); b = .45 * front * gauss((np.abs(x) - .68) / .52, (y - 1.12) / .16)
    return np.stack([flesh, dust, track, np.maximum(smoothstep(.034, .012, old), .75 * np.maximum(under, b))], 1)


def old_crack(p):
    """Distance to the mended crack on the back."""
    line = base(path("B0", "R4"))[0]; k = resample(line, 60); a = np.full(len(p), 9.0); near = (p[:, 2] < 0) & (p[:, 1] > -.8) & (np.abs(p[:, 0]) < 1.2)
    a[near] = np.linalg.norm(p[near][:, None] - k[None], axis=2).min(1); return a


def heavy_shell():
    n, m = 1000, 780; t = np.linspace(-math.pi / 2 + .004, math.pi / 2 - .004, m); a = np.arange(n) / n * TAU; T, A = np.meshgrid(t, a, indexing="ij"); d = np.stack([np.sin(A) * np.cos(T), np.sin(T), np.cos(A) * np.cos(T)], -1).reshape(-1, 3)
    p = shell(d, True); o = old_crack(base(d)[0]); p = p - unit(p * [1, .3, 1]) * (.03 * gauss(o / .016))[:, None]; i = np.arange(m - 1)[:, None] * n; j = np.arange(n)[None]; f = np.stack([i + j, i + (j + 1) % n, i + n + (j + 1) % n, i + n + j], -1).reshape(-1, 4)
    g = Geo(p, f.tolist() + [tuple(range(n))[::-1], tuple((m - 1) * n + np.arange(n))]); EggStudio.paint[id(g)] = paint_shell(d, p); return g


THICK = .15
APART = 1.0     # two pieces share each broken edge, so the bake pulls the pieces apart, or they would paint each other


def insides(d, f, piece):
    """The broken edges and the inner skin of every piece."""
    ef, ep, iv, iff, ip = [], [], [], [], []; outer = shell(d); inner = base(d)[0]; inner = inner - unit(inner * [1, .55, 1] + [0, .2, 0]) * THICK; n = len(d); ev, vv, at = np.vstack([outer, inner]), [], {}
    for k in range(len(PIECES)):
        once = {}
        for t in [f[i] for i in np.nonzero(piece == k)[0]]:
            for a, b in zip(t, t[1:] + t[:1]): once[a, b] = 1
        rim = [(a, b) for a, b in once if (b, a) not in once]; nxt = dict(rim); 
        loops, left = [], set(nxt)
        while left:
            a = min(left); l = []
            while a in left: left.discard(a); l.append(a); a = nxt[a]
            loops.append(l)
        loop = max(loops, key=len)      # the holes of eyes and mouth are other loops
        away = MIDDLE[k] * APART
        def corner(i):
            if (k, i) not in at: at[k, i] = len(vv); vv.append(ev[i] + away)
            return at[k, i]
        for a, b in zip(loop, loop[1:] + loop[:1]): ef.append(tuple(corner(i) for i in (b, a, n + a, n + b))); ep.append(k)
        # Inner skin: the rim and a few points inside.
        c = SEEDS[PIECES[k]]; q = [d[i] for i in loop]; m = len(q); own = set(i for t in np.nonzero(piece == k)[0] for i in f[t]); more = []
        for i in own - set(loop):
            if all(np.linalg.norm(inner[i] - inner[j]) > .62 for j in more) and min(np.linalg.norm(inner[i] - inner[j]) for j in loop) > .30: more.append(i)
        ids = loop + more; tr, _ = triangles(d[ids], [(i, (i + 1) % m) for i in range(m)], -unit(d[loop].mean(0)), 1); base_i = len(iv); iv += [inner[i] + away for i in ids]
        for t in tr:
            p = [inner[ids[i]] for i in t]; good = np.cross(p[1] - p[0], p[2] - p[0]) @ p[0] < 0; t = t if good else t[::-1]; iff.append(tuple(base_i + i for i in t)); ip.append(k)
    return Geo(np.array(vv), ef), np.array(ep), Geo(np.array(iv), iff), np.array(ip)


def build():
    st = EggStudio("egg", 1024, ao=.22, margin=.0035); surfaces(); Surface.all["hornlet"] = Surface.all["horn"]
    bone("body", (0, 0, 0), None)
    for p, m in zip(PIECES, MIDDLE): bone("p_" + p, m * .93)
    bone("jaw", (0, -.95, .75), "p_face"); bone("lip", (0, -.42, 1.7), "p_face")
    for s, n in ((-1, "L"), (1, "R")):
        for b, q in (("corner", (s * .92, MOUTH[1], 1.6)), ("cheek", (s * 1.08, -.22, 1.45)), ("ridge", (s * .62, 1.2, 1.4)), ("brow", (s * .66, 1.18, 1.55)), ("eye", eye_at(s)), ("lidU", eye_at(s)), ("lidD", eye_at(s))): bone(b + n, q, "p_face")
    bone("band", (.05, 1.6, 0))
    for s, n in ((-1, "L"), (1, "R")): bone("horn" + n, _horn[s][6], "band")
    for k in range(3): bone(f"staple{k}", staple(k, False).v.mean(0))
    bone("chick", (0, 0, 0)); bone("chead", (0, .08, 0), "chick"); bone("cbeak", (0, .19, .32), "chead")
    for s, n in ((-1, "L"), (1, "R")): bone("ceye" + n, (s * .17, .315, .36), "chead"); bone("wing" + n, (s * .40, .08, -.02), "chick")

    st.hi(heavy_shell(), "shell", hard=180)
    d, f, piece, cut = light_shell(); outer = shell(d); say("light shell", len(f), "pieces", np.bincount(piece).tolist())
    # The texture is cut along break lines: face side and back side, joined at the bottom.
    seam = [e for t in ("K R1", "R1 R1b", "R1b L1 L2", "L2 L3 M", "K H1", "H1 H4 H2", "H2 R2", "R2 R2b", "R2b Q1 Q2", "Q2 Q3 M") for l in route(t) for e in zip(l, l[1:])]; key = {tuple(np.round(q, 5)): i for i, q in enumerate(d)}; seam = [(key[tuple(np.round(a, 5))], key[tuple(np.round(b, 5))]) for a, b in seam]
    st.light_part(Geo(outer, f, seam), "shell", None, .11, 1.12, "skin", piece)
    # Things that move are baked apart, or their picture would stay on the shell.
    st.model("hat", (36, 0, 0)); st.part(belt, "belt", "band", .05, .85); st.part(studs, "brass", "band", .03, .8); st.hi(stitches(), "thread"); st.part(buckle, "brass", "band", .03, .9); st.part(tail, "belt", "band", .04, .8)
    for s, n in ((-1, "L"), (1, "R")): st.part(lambda q: horn(s, q), "horn", "horn" + n, .07, .95); st.part(lambda q: cup(s, q), "belt", "horn" + n, .06, .75); st.hi(rim_ring(s), "brass")
    for k in range(3): st.part(lambda q: staple(k, q), "steel", f"staple{k}", .03, .7)
    st.model("brows", (-12, 0, 0))
    for s, n in ((-1, "L"), (1, "R")): st.part(lambda q: brow(s, q), "hair", "brow" + n, .12, 1.1)
    st.model("eyes", (-24, 0, 0))
    for s, n in ((-1, "L"), (1, "R")): st.part(lambda q: eyeball(s, q), "eye", "eye" + n, .02, 1.7)
    st.model("lids", (-60, 0, 0))
    for s, n in ((-1, "L"), (1, "R")): st.part(lambda q: lid(s, True, q), "shell", "lidU" + n, .05, 1.0); st.part(lambda q: lid(s, False, q), "shell", "lidD" + n, .05, .9)
    st.model("mouth", (-36, 0, 0))
    for u in (True, False):
        for k in range(5): st.part(lambda q: tooth(k, u, q), "brass" if (k, u) == (3, False) else "tooth", "p_face" if u else "jaw", .06, 1.15)
        st.part(lambda q: gum(u, q), "gum", "p_face" if u else "jaw", .05, .8)
    st.part(throat, "throat", throat_skin, .03, .45); st.model("tongue", (-48, 0, 0)); st.part(tongue, "tongue", "jaw", .05, .7)
    st.model("inside", (0, 24, 0)); eg, ep, ig, ip = insides(d, f, piece); st.hi(Geo(eg.v, eg.f), "shelledge"); st.light_part(eg, "shelledge", None, .02, .45, "inside", ep); st.hi(Geo(ig.v, ig.f), "shellin"); st.light_part(ig, "shellin", None, .02, .22, "inside", ip); st.model("egg")
    chick(st); return st


def rim_ring(s):
    c = _horn[s]; t = unit(c[34] - c[28]); return sweep(np.array([c[31] + t * q for q in (-.035, -.03, .03, .035)]), [.47, .508, .508, .47], 90, up=(0, 0, 1))


# How much of each surface stays on weak devices. What is not named here stays whole: eyes, brows and lids carry the acting.
LESS = {"egg:shell": .46, "hat:horn": .50, "hat:brass": .45, "hat:belt": .60, "mouth:tooth": .72, "mouth:brass": .72, "mouth:gum": .55, "chick:down": .60}


def lighter(st):
    """The same model with fewer triangles for weak devices. Each part is thinned alone, or small parts would vanish. Break lines and the texture layout stay."""
    import bpy, bmesh
    out = []
    for k, p in enumerate(st.los):
        o = st.light.copy(); o.data = st.light.data.copy(); st.sc.collection.objects.link(o); b = bmesh.new(); b.from_mesh(o.data); part = b.faces.layers.int["part"]; pid = b.faces.layers.int["piece"]
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[part] != k], context="FACES"); b.verts.ensure_lookup_table(); free = [i for i, v in enumerate(b.verts) if len({f[pid] for f in v.link_faces}) < 2]; b.to_mesh(o.data); b.free()
        share = LESS.get(f"{p.model}:{p.mat}", 1)
        if share < 1 and p.kind != "inside":
            g = o.vertex_groups.new(name="keep"); g.add(free, 1.0, "REPLACE"); m = o.modifiers.new("d", "DECIMATE"); m.ratio = share; m.vertex_group = "keep"; m.use_collapse_triangulate = True; m.delimit = {"UV"}; apply(o); o.vertex_groups.clear()
        out.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in out: o.select_set(True)
    bpy.context.view_layer.objects.active = out[0]; bpy.ops.object.join(); return bpy.context.object


WHOLE = {"egg", "hat", "brows", "eyes", "lids", "mouth", "tongue"}


def whole(st):
    """Puts the parts together for a picture. The bake keeps them apart."""
    if "bake" not in DO:
        for n in WHOLE: st.place[n] = np.zeros(3)


if __name__ == "__main__":
    st = build(); t = {}
    for p in st.los: t[p.kind] = t.get(p.kind, 0) + p.geo.tris()
    say("triangles", t); st.heavy(18); f = f"{OUT}/egg"
    whole(st); V = [(0, 2), (90, 2), (180, 4), (38, 8), (-35, -12), (205, 25), (0, 3, (0, -.1, .8), 3.3), (10, -70)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, .22, 0), clay=True, samples=20, span=7.4, only=WHOLE)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, .22, 0), samples=40, span=7.4, only=WHOLE)
    if "chick" in DO: st.picture(f + "-chick.png", [(0, 4), (30, 10), (90, 0), (200, 10)], target=(12, .1, 0), samples=30, span=1.9, only={"chick"})
    if "bake" in DO:
        st.bake(up=1 if "quick" in DO else 2)
        # Always written together: the layout of the textures is a little different in every run, so a new mesh does not fit old pictures.
        st.light = getattr(st, "light", None) or st._light(); st.save("egg", st.light); st.save("egg-s", lighter(st), pictures=False)
