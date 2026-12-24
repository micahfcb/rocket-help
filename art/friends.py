"""The last party: every boss comes back as a small light friend. All of them share one mesh and one picture.
    python art/friends.py <work folder> <name> to=<folder for the pieces>      makes and bakes one friend
    python art/friends.py <work folder> pack to=<the same folder>              puts all friends into friends.bin and its pictures

The detailed sculpts come from the scripts of the bosses, so nothing is modelled twice. Here they only get a new light skin
of 400 to 700 triangles, few joints, and a place in the shared picture. The eyes are half balls without a picture: the game
paints iris, lids and laughter on them, because that stays sharp and can look, blink and laugh.
"""
import importlib, json, math, os, struct, subprocess, sys, zlib
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib")]
import numpy as np
from geo import *

WORK, NAME = sys.argv[1], sys.argv[2]; TO = next(q[3:] for q in sys.argv if q.startswith("to="))
ORDER = ["egg", "letters", "unicorn", "hose", "teeth", "clock", "umbrella", "boot", "pot", "light", "glove"]
TILE, COLS, ROWS = 384, 4, 3
# Kinds of a face: the number of the friend plus one of these.
SKIN, EYE_L, EYE_R, LAMP_A, LAMP_B = 0, 16, 32, 48, 64


class Friend:
    """Collects light pieces. Each piece knows which detailed parts are baked onto it, and which joint it follows."""
    def __init__(s, st, name):
        s.st, s.name, s.src, s.bones, s.pieces, s.eyes = st, name, list(st.his), [], [], []; st.los = []; st.his = []
        s.world = lambda i: Geo(s.src[i][0].v + st.place[s.src[i][3]], s.src[i][0].f)

    def bone(s, name, parent, *p): s.bones.append((name, parent, tuple(float(x) for x in p)))
    def all(s, *ids): return join(*[s.world(i) for i in ids])

    def clay(s, n, voxel, *ids, smooth=4):
        """One closed skin around some parts, with n triangles."""
        return reduce(melt([s.world(i) for i in ids], voxel, smooth), n)

    def less(s, n, *ids): return reduce(s.all(*ids), n)

    def tube(s, i, steps, sides, wide=1.0, ends=True, path=None):
        """A tube along a part that was made as a tube: its points already lie in order along the way."""
        v = s.world(i).v; w = max(1, len(v) // (steps * 3)); at = np.linspace(w / 2, len(v) - w / 2, steps + 1); mid = np.array([v[int(a - w / 2):max(int(a + w / 2), int(a - w / 2) + 1)].mean(0) for a in at])
        r = np.array([np.median(np.linalg.norm(v[int(a - w / 2):max(int(a + w / 2), int(a - w / 2) + 1)] - m, axis=1)) for a, m in zip(at, mid)]); return sweep(mid if path is None else path, r * wide, sides, caps=ends)

    def piece(s, geo, bone, ids, cage=.12, dens=1.0, metal=0.0, kind=SKIN, put=None):
        """ids: the detailed parts for the bake. put: a turn and a step after the bake, when a part has to sit somewhere else."""
        key = f"g{len(s.pieces)}"; aside = np.array([0, 100.0 * (len(s.pieces) + 1), 0]); s.st.place[key] = aside
        for i in ids:
            g, mat, hard, model = s.src[i]; k = f"{model}@{key}"; s.st.place[k] = s.st.place[model] + aside; s.st.his.append((g, mat, hard, k))
        import studio
        p = studio.Part(geo, s.src[ids[0]][1], key, None, cage, dens, None, 180); s.st.los.append(p); s.pieces.append((bone, metal, kind, put))

    def eye(s, bone, side, at, R, yaw=0, pitch=0, wide=1.0, n=12): s.eyes.append((bone, side, at, R, yaw, pitch, wide, n))

    def write(s, high, ground=0.0, middle=0.0):
        """Saves points, joints and the two pictures. high: how tall it stands at the party, in metres."""
        import studio; st = s.st; st.size = TILE; st.margin = .005; count = sum(p.geo.tris() for p in st.los) + sum(e[7] * 3 for e in s.eyes); studio.say(s.name, count, "triangles", [p.geo.tris() for p in st.los], len(s.bones), "joints")
        if "count" in sys.argv: return
        studio.Studio.bake(st, up=2); me = st.light.data; read = lambda src, key, n, kind=float: (lambda a: (src.foreach_get(key, a), a)[1])(np.empty(n, kind))
        part = read(me.attributes["part"].data, "value", len(me.polygons), int); uv = read(me.uv_layers[0].data, "uv", len(me.loops) * 2).reshape(-1, 2); co = read(me.vertices, "co", len(me.vertices) * 3).reshape(-1, 3); nr = read(me.corner_normals, "vector", len(me.loops) * 3).reshape(-1, 3); lv = read(me.loops, "vertex_index", len(me.loops), int); me.calc_loop_triangles()
        names = {b[0]: i for i, b in enumerate(s.bones)}; vs, tris, seen = [], [], {}
        def joints(bone, q): w = [(names[b], float(x)) for b, x in (bone(q) if callable(bone) else [(bone, 1.0)]) if x > .004][:4]; w += [(0, 0.0)] * (4 - len(w)); t = sum(x for _, x in w); return [i for i, _ in w] + [x / t for _, x in w]
        for t in me.loop_triangles:
            k = part[t.polygon_index]; bone, metal, kind, put = s.pieces[k]; ids = []
            for l in t.loops:
                key = (int(lv[l]), *np.round(nr[l], 2), *np.round(uv[l], 5), k)
                if key not in seen:
                    q, n = co[lv[l]] - st.place[f"g{k}"], nr[l]
                    if put is not None: q, n = put[0] @ q + put[1], put[0] @ n
                    seen[key] = len(vs); vs.append((*q, *n, *uv[l], metal, 0, 0, kind, *joints(bone, q)))
                ids.append(seen[key])
            if len(set(ids)) == 3: tris.append(ids)
        for bone, side, at, R, yaw, pitch, wide, n in s.eyes:
            first = len(vs); a, b = math.radians(yaw), math.radians(pitch); m = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]) @ np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
            for j, th in enumerate((0, 48, 94)):
                for i in range(n if j else 1):
                    f = i / n * TAU; t = math.radians(th); d = np.array([math.sin(t) * math.cos(f) * wide, math.sin(t) * math.sin(f), math.cos(t)]); q = m @ (d * R) + np.array(at); k = min(1, th / 90); vs.append((*q, *(m @ (d / np.linalg.norm(d))), .5 / TILE, .5 / TILE, 0, k * math.cos(f) * .5 + .5, k * math.sin(f) * .5 + .5, side, *joints(bone, q)))
            tris += [[first, first + 1 + i, first + 1 + (i + 1) % n] for i in range(n)] + [q for i in range(n) for q in ([first + 1 + i, first + 1 + n + i, first + 1 + n + (i + 1) % n], [first + 1 + i, first + 1 + n + (i + 1) % n, first + 1 + (i + 1) % n])]
        vs = np.array(vs); y = vs[:, 1].max() - ground; k = high / y; move = np.array([-middle, -ground, 0]); vs[:, :3] = (vs[:, :3] + move) * k
        np.savez(f"{TO}/{s.name}.npz", vs=vs, tris=np.array(tris), color=st.maps["color"].astype(np.float32), relief=st.maps["relief"].astype(np.float32), bones=json.dumps([[b, p, ((np.array(q) + move) * k).round(4).tolist()] for b, p, q in s.bones])); studio.say("saved", s.name, len(tris), "triangles", len(vs), "points")


def blend(low, high, y0, y1, axis=1):
    """A soft bend between two joints, along one axis."""
    def fn(q): t = float(smoothstep(y0, y1, q[axis])); return [(low, 1 - t), (high, t)]
    return fn


def turn(z=0, x=0, y=0): return Geo(np.eye(3), []).rot("y", y).rot("x", x).rot("z", z).v.T


# ------------------------------------------------------------------ the friends. The numbers are the places of the parts in the list of each boss.

def egg(F):
    C = 12.0; F.bone("root", None, C, -.6, 0); F.bone("body", "root", C, -.4, 0); F.bone("head", "body", C, .10, 0); F.bone("jaw", "head", C, .19, .26)
    F.piece(F.clay(210, .02, 39), blend("body", "head", -.05, .2), [39], .05, 1.2)
    F.piece(F.less(26, 48), "head", [48], .02, 1.5); F.piece(F.less(26, 49), "jaw", [49], .02, 1.5)
    for s, n, w, h, f, e in ((-1, "L", 41, 42, 43, 40), (1, "R", 45, 46, 47, 44)):
        F.bone("wing" + n, "body", C + s * .40, .06, 0); F.bone("foot" + n, "root", C + s * .15, -.45, 0)
        F.piece(F.clay(40, .015, w), "wing" + n, [w], .04); F.piece(F.less(44, h), "head", [h], .03, 1.6); F.piece(F.less(34, f), "foot" + n, [f], .03)
        F.eye("head", EYE_L if s < 0 else EYE_R, (C + s * .163, .315, .285), .125, s * 24, 0, .84)
    F.write(1.9, -.6, C)


def letters(F):
    # They stand as S-O-B-S. The letters say which sign they are, so nobody has to read their mind.
    sets = {"S": ([18, 19, 21, 22, 23], -3.05), "O": ([7, 8, 10, 11, 12, 13, 14, 15, 16, 17], -1.0), "B": ([0, 1, 3, 4, 5, 6], 1.35), "Z": ([24, 25, 27, 28, 29], 3.75)}; F.bone("root", None, 0, 0, 0)
    for n, (ids, x) in sets.items():
        g = F.all(ids[0]); lo, hi = g.v.min(0), g.v.max(0); mid = (lo[0] + hi[0]) / 2; put = (np.eye(3), np.array([x - mid, -lo[1], 0])); F.bone(n, "root", x, 0, 0); F.bone(n + "1", n, x, (hi[1] - lo[1]) * .5, 0)
        F.piece(F.clay({"S": 150, "O": 96, "B": 140, "Z": 118}[n], .06, ids[0], smooth=2), blend(n, n + "1", (hi[1] - lo[1]) * .3, (hi[1] - lo[1]) * .75), ids, .16, 1.15, kind={"B": LAMP_A, "S": LAMP_B}.get(n, SKIN), put=put)
        for stalk, letter, top, i in (("eyeR", "S", (42, 44), 32), ("nose", "O", (46,), 31), ("eyeL", "B", (38, 40), 30)):
            if letter != n: continue
            c = F.all(43 if stalk == "eyeR" else 39 if stalk == "eyeL" else 46).v; c = (c.min(0) + c.max(0)) / 2 + put[1]; F.bone(stalk, n + "1", *(F.world(i).v[:200].mean(0) + put[1])); F.bone(stalk + "1", stalk, *c)
            F.piece(F.tube(i, 3, 3, 1.1, False), blend(stalk, stalk + "1", c[1] - 1.3, c[1] - .3), [i], .06, .7, put=put)
            if stalk == "nose": F.piece(ball(.40, 7, 4).move(*(c - put[1])), "nose1", [46], .08, .8, put=put)
            else:
                b = ball(.60, 8, 4).rot("x", 90).move(*(c - put[1])); b = Geo(b.v, [q for q in b.f if b.v[list(q)].mean(0)[2] < (c - put[1])[2] + .1]); F.piece(b, stalk + "1", list(top), .10, .7, put=put); F.eye(stalk + "1", EYE_L if n == "S" else EYE_R, c, .56, 0, 0)
    F.write(3.1)


def unicorn(F):
    F.bone("root", None, 0, -2.25, 0); F.bone("body", "root", 0, -1.8, -.05); F.bone("head", "body", 0, -.85, 0); F.bone("tail", "body", 0, -1.3, -.6)
    F.piece(F.clay(250, .05, 0, 3, 4, 8, 9), "head", [0, 1, 2, 3, 4, 8, 9], .10, 1.35); F.piece(F.less(34, 6), "head", [6, 7], .06, 1.3, .2)
    F.piece(F.clay(120, .045, 18, 20, 21, 22, 23, 24, 25, 26, 27), "body", [18, 19, 20, 21, 22, 23, 24, 25, 26, 27], .09); F.piece(F.clay(40, .06, 5), "head", [5], .10, .8); F.piece(F.clay(36, .06, 28), "tail", [28], .10, .8)
    for s, n, a in ((-1, "L", 29), (1, "R", 69)):
        F.bone("wing" + n, "body", s * .55, -.55, -.35); F.piece(F.clay(46, .06, *range(a, a + 40)), "wing" + n, list(range(a, a + 40)), .12); F.eye("head", EYE_L if s < 0 else EYE_R, (s * .47, .46, .585), .455, s * 9, 0)
    F.write(3.1, -2.25)


def hose(F):
    F.bone("root", None, 0, 0, 0); F.bone("neck", "root", .45, 2.0, -.08); F.bone("head", "neck", .45, 3.25, 0); F.bone("jaw", "head", -.25, 2.95, .25); F.bone("tail", "root", .95, 1.35, -.35)
    def way(q):
        up = float(smoothstep(1.7, 2.4, q[1])); top = float(smoothstep(2.9, 3.3, q[1])); return [("head", up * top), ("neck", up * (1 - top)), ("root", 1 - up)]
    g = F.tube(0, 24, 7, 1.02); F.piece(g, way, [0], .12, 1.2); F.piece(F.clay(66, .05, 1, 2), "head", [1, 2], .10, 1.0); F.piece(F.less(44, 4), "head", [4], .06, 1.2, .55); F.piece(F.less(40, 5), "jaw", [5], .06, 1.1, .55)
    F.piece(F.less(26, 10), "head", [10], .04); F.piece(F.clay(40, .04, 11, 12), "root", [11, 12], .06, 1.1); F.piece(F.tube(15, 4, 5, 1.05), "tail", [15], .05); F.piece(F.less(34, 13), "tail", [13, 14], .08)
    F.eye("head", EYE_L, (.01, 3.94, .22), .47, -14, 0); F.write(2.9, 0, .1)


def teeth(F):
    F.bone("root", None, 0, -1.85, 0); F.bone("low", "root", 0, -1.2, -1.2); F.bone("up", "low", 0, 0, -1.45); F.bone("key", "up", .05, 1.7, -.1); F.bone("tail", "low", 1.75, -1.15, -.95)
    U, D = [0] + list(range(4, 24, 2)), [1] + list(range(5, 24, 2)); F.piece(F.clay(196, .06, *U, smooth=2), "up", U, .14, 1.15); F.piece(F.clay(176, .06, *D, smooth=2), "low", D, .14, 1.1); F.piece(F.clay(16, .12, 2), "low", [2], .3, .5)
    F.piece(F.clay(70, .05, 3, smooth=1), "key", [3], .06, .9, .55)
    for n, a, b in (("browL", 24, 25), ("browR", 26, 27)): c = F.all(a).v.mean(0); F.bone(n, "up", *c); F.piece(F.clay(30, .05, a, b, smooth=1), n, [a, b], .06, .9, .3)
    m = turn(z=100); base = np.array([.6, -1.5, 0]); put = (m, np.array([1.75, -1.15, -.95]) - m @ base); F.piece(F.tube(28, 6, 4, 1.05, False), "tail", [28], .10, .8, put=put); F.piece(ball(.21, 6, 3).move(.86, -3.13, 0), "tail", [29], .05, .7, put=put)
    F.write(2.5, -1.85, .1)


def clock(F):
    F.bone("root", None, 0, 0, 0); F.bone("toes", "root", 1.35, .35, 1.2); F.bone("spring", "root", 0, 2.85, 0); F.bone("case", "spring", 0, 4.0, 0); F.bone("hat", "case", 0, 7.15, .1); F.bone("handR", "case", 0, 5.35, 1.0); F.bone("handL", "case", 0, 5.35, 1.0); F.bone("bells", "case", 0, 6.7, 0)
    way = lambda q: (lambda t: [("root", 1 - t), ("toes", t)])(float(smoothstep(1.2, 2.2, q[0] * .55 + q[2] * .8)))
    F.piece(F.clay(196, .06, 0, 2, 6, 7, 8, 9), way, [0, 2, 3, 4, 5, 6, 7, 8, 9], .12, 1.1)
    F.piece(lathe([(.86, 2.42), (.9, 2.9), (.58, 2.92), (.58, 4.0), (.72, 4.2)], 8, 180), blend("spring", "case", 2.9, 3.95), [1, 10, 15], .16, .8)
    F.piece(F.clay(128, .07, 11, 12, 16, 17), "case", [11, 12, 13, 16, 17, 28, 35, 36], .12, 1.3)
    for i, n in ((26, "handR"), (27, "handL")): F.piece(F.clay(26, .035, i), n, [i], .06, 1.1)
    for i in (24, 25): F.piece(F.clay(14, .04, i), "case", [i], .06)
    F.piece(F.clay(74, .06, 29, 30, 31, 32, 33), "bells", [29, 30, 31, 32, 33], .10, .9, .4); F.piece(F.clay(40, .05, 34), "hat", [34], .08)
    for s, n in ((-1, EYE_L), (1, EYE_R)): F.eye("case", n, (s * .52, 6.01, .64), .40, 0, 0)
    F.write(3.2, 0, .2)


def umbrella(F):
    F.bone("root", None, 0, 0, 0); F.bone("head", "root", 0, 2.3, 0); F.bone("crown", "head", 0, 5.9, 0); F.bone("tongue", "head", 0, 2.65, .7)
    from mathutils.bvhtree import BVHTree; from mathutils import Vector
    def dome(ids, down, rings):
        t = F.all(*ids); tree = BVHTree.FromPolygons([tuple(p) for p in t.v], [tuple(q) for q in t.f]); v, f = [], []; n = 16
        def at(r, a):
            for k in (1, .985, .97, .95, .9):
                p = (r * k * math.sin(a), 20 if not down else -20, r * k * math.cos(a)); h = tree.ray_cast(Vector(p), Vector((0, -1 if not down else 1, 0)))
                if h[0] is not None: return tuple(h[0])
            return (r * math.sin(a), 6.2, r * math.cos(a))
        v.append(at(.02, 0))
        for r in rings: v += [at(r * (1 if i % 2 == 0 else .925), i / n * TAU) for i in range(n)]
        f += [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
        for k in range(len(rings) - 1): a, b = 1 + k * n, 1 + (k + 1) * n; f += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
        g = Geo(v, f); return g if not down else g.flip()
    F.piece(dome([0, 1], False, (1.9, 3.36)), "crown", [0, 1, 3, 4, 5, 6, 7, 8, 9, 10], .12, 1.25); F.piece(dome([2], True, (3.3,)), "crown", [2], .1, .5)
    F.piece(F.less(26, 11), "crown", [11], .06, 1, .3); F.piece(lathe([(.16, 4.3), (.16, 5.3), (.42, 5.4), (.42, 5.9), (.16, 7.4)], 5, 180), blend("head", "crown", 5, 6), [15, 16], .08, .5)
    F.piece(F.clay(180, .05, 17, 20, 21, 26), "head", [17, 20, 21, 26, 27], .10, 1.35); F.piece(F.clay(84, .06, 12, 13), "root", [12, 13, 14], .10, .9)
    # The tongue is as long as the whole umbrella here. The game keeps it short with a joint.
    t = F.world(28).v; zs = np.linspace(.7, 5.9, 6); v, f = [], []
    for z in zs:
        q = t[np.abs(t[:, 2] - z) < .12]; w = q[:, 0].max() * .96; y = q[:, 1].max(); lowest = q[:, 1].min(); v += [(-w, y - .03, z), (0, y, z), (w, y - .03, z), (0, lowest, z)]
    for k in range(5): f += [(k * 4 + i, k * 4 + 4 + i, k * 4 + 4 + (i + 1) % 4, k * 4 + (i + 1) % 4) for i in range(4)]
    f.append((23, 22, 21, 20)); g = Geo(v, f); g = g if normals(g)[1][1] > 0 else g.flip(); F.piece(g, "tongue", [28], .10, .45)
    for s, n in ((-1, EYE_L), (1, EYE_R)): F.eye("head", n, (s * .52, 3.71, .60), .52, 0, 0)
    F.write(3.2)


def boot(F):
    F.bone("root", None, 0, 0, 0); F.bone("base", "root", 0, .34, -1.6); F.bone("shaft", "base", 0, 3.3, -.6); F.bone("nose", "base", 0, 1.7, 1.9); F.bone("laces", "shaft", 0, 5.2, -.6); F.bone("flap", "shaft", 0, 5.0, .4)
    F.piece(F.clay(236, .07, 0, 14, 22), blend("base", "shaft", 2.8, 4.2), [0, 14, 22], .14, 1.25); F.piece(F.clay(64, .07, 1), "root", [1, 2, 3, 4], .12, .8); F.piece(F.clay(84, .06, 5), "nose", [5], .10, 1.1)
    for i in range(15, 21): F.piece(F.tube(i, 2, 3, 1.15, False), "laces", [i], .06, .7)
    F.piece(F.clay(30, .06, 21), "flap", [21], .08, .8)
    for i, s in ((12, "browL"), (13, "browR")): F.bone(s, "base", *F.world(i).v.mean(0)); F.piece(F.clay(16, .05, i), s, [i], .06)
    for s, n in ((-1, EYE_L), (1, EYE_R)): F.eye("base", n, (s * .6, 2.72, 1.26), .53, 0, 0)
    F.write(3.0, -.1)


def pot(F):
    F.bone("root", None, 0, 0, 0); F.bone("body", "root", 0, 2.7, 0); F.bone("lid", "body", 0, 5.25, -1.4); F.bone("jaw", "body", 0, 3.55, 1.3)
    F.piece(F.clay(120, .07, 0), "body", [0], .12, 1.1); F.piece(F.clay(120, .06, 2, 3), "lid", [2, 3], .12, 1.1); F.piece(F.clay(30, .05, 14), "body", [14], .08, 1.1); F.piece(F.clay(18, .05, 15), "jaw", [15], .08, .8); F.piece(F.clay(36, .07, 22, 23), "body", [22, 23], .14, .8)
    for s, n, a, t, i, f, b in ((1, "R", 4, 16, 18, 20, 13), (-1, "L", 5, 17, 19, 21, 12)):
        F.bone("wing" + n, "body", s * 1.55, 4.3, 0); F.bone("leg" + n, "root", s * 1.0, 2.7, -.3); F.piece(F.tube(a, 6, 4, 1.05, False), "wing" + n, [a], .07, .8, .5); F.piece(F.clay(84, .055, t, i, f, smooth=2), "leg" + n, [t, i, f], .10, .8)
        F.bone("brow" + n, "body", *F.world(b).v.mean(0)); F.piece(F.clay(16, .05, b), "brow" + n, [b], .06, 1, .4); F.eye("body", EYE_L if s < 0 else EYE_R, (s * .57, 4.41, 1.19), .55, 0, 0)
    F.write(2.9)


def light(F):
    F.bone("root", None, 0, 0, 0); F.bone("board", "root", 0, 2.9, 0); F.bone("hat", "board", 0, 7.2, 0)
    F.piece(F.clay(84, .07, 0, 1, smooth=1), "board", [0, 1, 2, 10], .12, 1.35); F.piece(F.clay(64, .06, 15), "hat", [15], .10, 1.1); F.piece(F.tube(16, 1, 6, 1.02, False), blend("root", "board", 1, 3), [16, 19], .08, .7); F.piece(F.clay(64, .08, 17, 18), "root", [17, 18], .14, .8)
    for i, y, k in ((3, 6.27, LAMP_A), (4, 3.71, LAMP_B)): F.piece(Geo([(0, y, .76)] + [(.52 * math.sin(a), y + .52 * math.cos(a), .42) for a in np.arange(8) / 8 * TAU], [(0, 1 + (j + 1) % 8, 1 + j) for j in range(8)]), "board", [i], .10, .9, kind=k)
    for i in (5, 6, 9): F.piece(F.less(30, i), "board", [i], .05, .6)
    for i, n in ((13, "tashR"), (14, "tashL")): F.bone(n, "board", 0, 4.45, .9); F.piece(F.clay(36, .05, i), n, [i], .08, 1.1)
    for s, n, a, j, h in ((1, "R", 20, 22, 24), (-1, "L", 21, 23, 25)):
        end = np.array([s * 2.62, 2.45, 0]); F.bone("arm" + n, "board", s * 1.0, 5.1, 0); F.bone("hand" + n, "arm" + n, *end); F.piece(F.tube(a, 2, 4, 1.05, False), "arm" + n, [a, j], .08, .6); g = F.world(h).v; m = turn(z=-149 * s); base = np.array([(g[:, 0].min() + g[:, 0].max()) / 2, g[:, 1].min() + .05, .3]); F.piece(F.clay(66, .05, h, smooth=2), "hand" + n, [h], .08, .9, put=(m, end - m @ base))
    F.eye("board", EYE_L, (0, 5.1, .34), .72, 0, 0); F.write(3.4)


def glove(F):
    F.bone("root", None, 0, 0, 0); F.bone("palm", "root", 0, 1.8, 0); F.piece(F.clay(140, .09, 0, 1), blend("root", "palm", 1.2, 2.6), [0, 1], .16, 1.25); F.piece(F.clay(72, .10, 7), "root", [7], .16)
    for k, p in enumerate(((-1.28, 5.42), (-.44, 5.72), (.44, 5.68), (1.26, 5.32))): F.bone(f"f{k}", "palm", *p, 0); F.piece(F.clay(42, .08, 2 + k), f"f{k}", [2 + k], .14)
    F.bone("thumb", "palm", -1.1, 3.0, .1); F.piece(F.clay(44, .08, 6), "thumb", [6], .14); F.bone("brow", "palm", 0, 5.2, 1.0); F.piece(F.clay(24, .06, 11), "brow", [11], .08); F.piece(F.clay(24, .06, 12), "root", [12, 13], .06)
    F.eye("palm", EYE_L, (0, 3.98, .26), 1.03, 0, 0, n=14); F.write(3.2)


# ------------------------------------------------------------------ all friends in one file

def pack():
    import studio; vs, tris, bones, who, at = [], [], [], [], 0; color, relief = np.zeros((ROWS * TILE, COLS * TILE, 4), np.float32), np.zeros((ROWS * TILE, COLS * TILE, 3), np.float32); relief[...] = (.5, .5, 1); color[..., :3] = .5
    for k, n in enumerate(ORDER):
        d = np.load(f"{TO}/{n}.npz"); v = d["vs"].copy(); own = json.loads(str(d["bones"])); c, r = k % COLS, k // COLS; first = len(bones)
        # Row 0 of a picture in memory is its lower edge, as in the bake.
        color[r * TILE:(r + 1) * TILE, c * TILE:(c + 1) * TILE] = d["color"]; relief[r * TILE:(r + 1) * TILE, c * TILE:(c + 1) * TILE] = d["relief"]; v[:, 6] = (v[:, 6] + c) / COLS; v[:, 7] = (v[:, 7] + r) / ROWS; v[:, 11] = (v[:, 11] + k) / 255; v[:, 12:16] += first
        for b, p, q in own: bones.append([f"{n}.{b}", q, f"{n}.{p}" if p else None])
        lo, hi = v[:, :3].min(0), v[:, :3].max(0); tris.append(d["tris"] + at); vs.append(v); at += len(v); who.append({"name": n, "min": lo.round(3).tolist(), "max": hi.round(3).tolist(), "tris": len(d["tris"])})
    vs, tris = np.concatenate(vs), np.concatenate(tris); order = {}
    for i in tris.ravel(): order.setdefault(int(i), len(order))
    inv = np.array(sorted(order, key=order.get)); vs = vs[inv]; tris = np.vectorize(order.get)(tris); lo, hi = vs[:, :3].min(0), vs[:, :3].max(0); w = np.round(vs[:, 16:20] * 255); w[:, 0] += 255 - w.sum(1); d8 = lambda x, m: studio.delta8(np.round(np.clip(x, -1, 1) * m))
    data = [studio.planes16(np.round((vs[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535)) for k in range(3)] + [studio.planes16(np.round(np.clip(vs[:, 6 + k], 0, 1) * 65535)) for k in range(2)] + [d8(vs[:, 3 + k], 127) for k in range(3)] + [d8(vs[:, 8 + k], 255) for k in range(4)] + [studio.delta8(vs[:, 12 + k]) for k in range(4)] + [studio.delta8(w[:, k]) for k in range(4)] + [studio.planes16(tris.ravel())]
    h = json.dumps({"verts": len(vs), "tris": [len(tris), 0, 0], "gap": False, "min": lo.round(5).tolist(), "max": hi.round(5).tolist(), "bones": bones, "who": who}, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); blob = zlib.compress(struct.pack("<I", len(h)) + h + b"".join(data), 9)
    for tag in ("", "-s"): open(f"{TO}/../friends{tag}.bin", "wb").write(blob)
    print("friends", len(tris), "triangles", len(vs), "points", len(bones), "joints", round(len(blob) / 1024, 1), "kB", {q["name"]: q["tris"] for q in who})
    small = lambda m: m.reshape(m.shape[0] // 2, 2, m.shape[1] // 2, 2, -1).mean((1, 3))
    for name, tag, im, q in (("color", "", color, 74), ("color", "-s", small(color), 72), ("relief", "", small(relief), 72), ("relief", "-s", small(small(relief)), 72)):
        tmp = f"/tmp/friends-{name}{tag}.png"; studio.save_png(tmp, (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)); f = f"{TO}/../friends-{name}{tag}.webp"; subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(q), "-alpha_q", "50", "-exact", "-sharp_yuv", tmp, "-o", f], check=True); os.remove(tmp); print(os.path.basename(f), im.shape[1], "x", im.shape[0], round(os.path.getsize(f) / 1024, 1), "kB")


if __name__ == "__main__":
    os.makedirs(TO, exist_ok=True)
    if NAME == "pack": pack()
    else:
        st = importlib.import_module(NAME).build(); globals()[NAME](Friend(st[0] if isinstance(st, tuple) else st, NAME))
