"""Boss 6: an old alarm clock with one huge bare foot. Vain, polite, and always a little late.
    python art/clock.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: to be on time, just once, and to look good while doing it. Flaw: he stomps so hard that his foot sticks, and then his back door hangs open.
Checklist, written before the first shape
 1. Black outline: a huge foot like an L, a thin waist of spring, a round drum, two bells as ears, and a small hat between them.
 2. 7.4 m tall. The foot is 2.8 m of that and longer than the drum is wide. The drum is 3.3 m across.
 3. The foot is the joke: clean, round and rosy, like clay. Five fat toes with thin necks, so there is air between them, each with an own joint. A turquoise plaster on the big one, and two crossed ones on the instep.
 4. Drum: worn brass with soft dents, a thick ring around the glass. Blue-green patina in the dents, and all around the outer edge: it keeps him apart from honey. The bells are dark bronze.
 5. Face: cream enamel with fine cracks and dark blue numbers. The two hands are the moustache, the brass knob in the middle is the nose.
 6. Sleepy eyes with heavy brass lids, eyebrows of blued steel, and a monocle.
 7. Bells as ears. The hammer between them stands behind the hat. The hat is the snooze button: red, with a band.
 8. On the back is a round door with a star. Behind it: dark violet cloth, three bright gears, and his heart, a red one. That is the target.
 9. Extra things that come later: the wax that holds the foot, a spring that sticks out, a small spring that holds the loose bell, and a sleepy bee.
10. Brightest: the face and the heart. Darkest: the hole behind the door. The only large pink thing is the foot, the only red one is the hat.
"""
from boss import *

R, ANKLE, LONG, TURNS, NS = 1.60, 2.62, 1.15, 5, 6        # drum, height of the ankle, the spring at rest: length, turns, joints
ring_y = lambda g: g.rot("x", 90)                          # a turned shape that looks to +z


def outward(g):
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)); return g if vol > 0 else g.flip()


def loop(path, r, m, flat=1.0, close=True):
    """A closed ring of wire."""
    p = np.asarray(path, float); n = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; w = np.stack([t[:, 1], -t[:, 0], t[:, 2] * 0], 1); b = np.arange(m) / m * TAU; r = np.broadcast_to(r, n)
    v = np.concatenate([q + a * (np.cos(b)[:, None] * k + np.sin(b)[:, None] * np.array([0, 0, flat])) for q, k, a in zip(p, w, r)]); f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)]
    return outward(Geo(v, f, [(i * m, ((i + 1) % n) * m) for i in range(n)] + [(j, (j + 1) % m) for j in range(m)]))


# ------------------------------------------------------------------ the foot. Origin: the sole under the ankle. Toes to +z, the big toe on the left of the wearer's other foot (-x)

def clay_foot():
    egg = lambda x, y, z, a, b, c, rx=0: ball(1, 40, 24).scale(a, b, c).rot("x", rx).move(x, y, z)
    lumps = [sweep(spline([(0, .80, -.30), (0, 1.55, -.16), (0, 2.75, 0)], 30), np.interp(np.linspace(0, 1, 30), [0, .45, 1], [.98, .80, .68]), 40),
             egg(0, .72, -.60, .92, .78, .82), egg(0, .36, -.60, .86, .44, .76), egg(0, 1.20, -.50, .74, .80, .56),
             sweep(spline([(-.04, 1.45, .0), (-.10, 1.16, .75), (-.14, .76, 1.50), (-.10, .56, 2.12)], 40), np.interp(np.linspace(0, 1, 40), [0, .4, 1], [.88, .82, .56]), 40),
             egg(-.42, .58, 1.62, .80, .60, .74), egg(.12, .52, 1.62, .82, .54, .74), egg(.50, .44, 1.27, .66, .46, .74), egg(.38, .42, .45, .68, .46, 1.0), egg(-.22, .56, .55, .60, .50, .95), egg(-.30, .74, .02, .66, .56, .80), egg(.34, .70, .02, .62, .56, .80), egg(.30, .95, .55, .56, .44, .80),
             egg(.64, 1.55, -.14, .24, .28, .26), egg(-.66, 1.64, -.02, .23, .28, .27)]
    g = melt(lumps, .042, 34); y = g.v[:, 1]; flat = np.where(y < .16, .16 - .16 * (1 - np.exp((y - .16) / .16)), y); g.v[:, 1] = flat; return g


FOOT = clay_foot()


def foot_cast():
    """The light foot: rings from the ankle to the toes, each point laid on the clay."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons(FOOT.v.tolist(), FOOT.f); n = 14
    turn = np.array([0, 2.0, 1.6]); line = [((0, 2.62, 0), 0), ((0, 2.30, -.03), 0)]       # around this point the rings turn from the ankle into the foot, so they never cross
    for a in (0, 13, 25, 37, 48, 59, 70, 80, 90): q = math.radians(a); line.append((tuple(turn + 1.55 * np.array([0, -math.sin(q), -math.cos(q)])), a))
    line += [((-.04, .50, 1.86), 90), ((-.06, .48, 2.08), 90)]
    v, f, seams = [], [], []
    for (o, a) in line:
        a = math.radians(a); w = np.array([0, -math.sin(a), -math.cos(a)])      # toward the back, then toward the ground
        for i in range(n):
            q = (i + .5) / n * TAU; d = w * math.cos(q) + np.array([1., 0, 0]) * math.sin(q); hit = tree.ray_cast(Vector(o), Vector(d)); v.append(np.array(hit[0]) if hit[0] else np.array(o) + d * .4)
    m = len(line)
    for k in range(m - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]; seams += [(k * n, (k + 1) * n)]
    v.append((-.08, .48, 2.30)); e = len(v) - 1; f += [((m - 1) * n + i, (m - 1) * n + (i + 1) % n, e) for i in range(n)]; seams += [((m - 1) * n + i, (m - 1) * n + (i + 1) % n) for i in range(n)]
    return outward(Geo(v, f, seams))


def foot(d):
    if not d: return foot_cast()
    g = Geo(FOOT.v, FOOT.f); x, y, z = g.v.T; rosy = np.maximum.reduce([smoothstep(.55, .05, y) * .7, gauss((x) / .8, (y - .6) / .6, (z + 1.3) / .45), gauss((x - .75) / .25, (y - 1.52) / .3, (z + .1) / .3) * .8, gauss((x + .75) / .25, (y - 1.62) / .3, z / .3) * .8, smoothstep(1.75, 2.4, z)])
    g = push(g, .012 * fbm(g.v, 1.6, 3)); return paint(g, rosy, smoothstep(2.05, 2.45, z) * smoothstep(.15, .5, y), smoothstep(.10, .02, y))


TOE = {True: (1.30, .44), False: (.98, .270)}      # length and thickness


def toe(d, big):
    """Lies along +z, the joint is at its root."""
    L, r = TOE[big]; n = HI(d, 90, 10 if big else 8); prof = [(-.34, .78), (0, .78), (.30, .74), (.56, .90), (.80, 1.07), (.94, .82), (1.0, 0)] if not d else None
    if d: q = spline([(-.34, .78, 0), (0, .78, 0), (.30, .74, 0), (.56, .90, 0), (.79, 1.05, 0), (.92, .84, 0), (.985, .47, 0), (1.0, .0, 0)], 80)[:, :2]; q[-1, 1] = 0; prof = [tuple(k) for k in q]
    g = lathe([(max(0, b) * r, -a * L) for a, b in prof][::-1], n, start=180).rot("x", -90); g.v[:, 1] *= .94; z = g.v[:, 2] / L; g.v[:, 1] += .10 * r * np.sin(np.clip(z, 0, 1) * math.pi) * (g.v[:, 1] > 0)
    low = g.v[:, 1]; g.v[:, 1] = np.where(low < -.62 * r, -.62 * r + (low + .62 * r) * .35, low)
    if not d: return outward(g)
    g = outward(g); x, y, z = g.v.T; z = z / L; nail = smoothstep(1.06, .94, ((np.abs(x) / (.62 * r)) ** 3 + (np.abs(z - .76) / .20) ** 3) ** (1 / 3)) * (y > .1 * r); edge = nail * (1 - nail) * 4
    g = push(g, .030 * r / .44 * nail - .035 * r / .44 * edge - .012 * np.exp(-((z - .40) / .03) ** 2) * (y > 0) - .008 * np.exp(-((z - .47) / .02) ** 2) * (y > 0)); return paint(g, smoothstep(.55, 1.0, z) * .8 + .3 * smoothstep(.2, -.3, z), nail, smoothstep(.93, .96, z) * nail)


def plaster(d):
    """Around the big toe, with a soft pad on top."""
    L, R0 = TOE[True]; n, m = HI(d, 160, 12), HI(d, 40, 4); a = np.linspace(-150, 150, n) * math.pi / 180; v = []
    for j in range(m):
        s = j / (m - 1) * 2 - 1; z = .44 + .25 * s; base = R0 * float(np.interp(z / L, [0, .30, .56, .80], [.78, .75, .90, 1.06]))
        for q in a: r = base + .034 + (.040 * gauss(q / .75, s / .75) if d or abs(s) < .5 else 0) - (.02 if abs(s) > .97 else 0); y = r * math.cos(q) * .94 + .035; v.append((r * math.sin(q), max(y, -.62 * R0 - .035), z))
    g = Geo(v, [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)], [] if d else [(i, i + 1) for i in range(n - 1)]); mid = g.f[len(g.f) // 2]; no = np.cross(g.v[mid[1]] - g.v[mid[0]], g.v[mid[2]] - g.v[mid[0]]); g = g if no[1] > 0 else g.flip()
    if d: s = np.repeat(np.linspace(-1, 1, m), n); q = np.tile(a, m); paint(g, gauss(q / .62, s / .62) > .35)
    return g


def crossed(d, way):
    """One of the two strips on the instep. It lies on the clay and has round ends. The upper one is a little higher."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons(FOOT.v.tolist(), FOOT.f); n, m = HI(d, 90, 9), HI(d, 24, 3); half, wide = .72, .175; v = []; high = .042 + (.030 if way > 0 else 0); o = np.array([-.06, .62, .52]); up = unit(np.array([0, 1.0, .72])); right = np.array([1.0, 0, 0]); front = np.cross(right, up); c, k = math.cos(.62 * way), math.sin(.62 * way)
    for j in range(m):
        t = j / (m - 1) * 2 - 1
        for i in range(n):
            u = i / (n - 1) * 2 - 1; w = wide * (math.sqrt(max(0, 1 - (max(0, abs(u) - .80) / .20) ** 2)) * .75 + .25); x, y = half * u * c - w * t * k, half * u * k + w * t * c; ray = unit(up + right * x * 1.15 + front * -y * 1.0); hit = tree.ray_cast(Vector(o), Vector(ray)); q, no = np.array(hit[0]), np.array(hit[1]); no = no if no @ ray > 0 else -no
            pad = math.exp(-(u / .30) ** 4 - (t / .72) ** 4); v.append(q + ray * (high + .035 * pad * (1 if d or abs(t) < .5 else .3) - (.022 if d and max(abs(t), abs(u)) > .985 else 0)))
    g = Geo(v, [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)], [] if d else [(i, i + 1) for i in range(n - 1)] + [((m - 1) * n + i, (m - 1) * n + i + 1) for i in range(n - 1)]); mid = g.f[len(g.f) // 2]; no = np.cross(g.v[mid[1]] - g.v[mid[0]], g.v[mid[2]] - g.v[mid[0]]); g = g if no[1] > 0 else g.flip()
    if d: u, t = np.tile(np.linspace(-1, 1, n), m), np.repeat(np.linspace(-1, 1, m), n); paint(g, (np.exp(-(u / .30) ** 4 - (t / .72) ** 4) > .4) * (way > 0))
    return g


def foot_skin(q): t = float(smoothstep(1.0, 1.9, q[2])); return [("foot", 1 - t), ("ball", t)] if t < .5 else [("ball", t), ("foot", 1 - t)]


def cup(d, r=.80, h=.34):
    """Brass seat for the end of the spring."""
    p = [(.0, h - .10), (r - .12, h - .10), (r - .10, h), (r, h), (r + .05, h - .08), (r, .02), (r + .06, -.02), (r + .06, -.12), (r - .08, -.16)]
    if not d: return lathe(p[:4] + p[5:6] + p[7:], 14, start=180)
    g = lathe([tuple(q[:2]) for q in resample(np.array([(a, b, 0) for a, b in fillet(p, .03, 4)]), 70)], 120, start=180); y = g.v[:, 1]; return paint(g, smoothstep(h - .05, h, y), 0, .62 * smoothstep(h - .12, .02, y))


def spring(d):
    n = HI(d, TURNS * 70, TURNS * 11); t = np.linspace(0, 1, n); a = t * TURNS * TAU; r = .50 - .06 * np.sin(t * math.pi); return sweep(np.stack([r * np.sin(a), .03 + t * (LONG - .06), r * np.cos(a)], 1), .088, HI(d, 24, 5), up=(0, 1, 0))


def along_y(names, long):
    def fn(q): k = float(np.clip(q[1] / long, 0, 1)) * (len(names) - 1); i = min(int(k), len(names) - 2); t = k - i; return [(names[i], 1 - t), (names[i + 1], t)]
    return fn


# ------------------------------------------------------------------ the drum. Origin: its middle. The face looks to +z

DENTS = [(1.25, .9, .1, .34, .09), (-1.45, -.55, .1, .40, .10), (.35, -1.55, .15, .30, .07), (-.95, 1.25, -.2, .26, .06), (1.52, -.35, -.25, .30, .07), (-1.0, -.9, -.70, .34, .06), (.6, 1.2, -.72, .30, .05)]


def drum(d):
    p = [(1.04, -.66), (1.05, -.74), (1.28, -.77), (1.48, -.64), (1.58, -.38), (1.61, 0), (1.58, .40), (1.56, .52), (1.66, .56), (1.71, .70), (1.64, .86), (1.50, .88), (1.41, .78), (1.40, .64)]
    g = ring_y(lathe([(r, z) for r, z in (fillet(p, .05, 6) if not d else resample(np.array([(a, b, 0) for a, b in fillet(p, .05, 6)]), 130)[:, :2])][:] if d else p, HI(d, 260, 22), start=180))
    g = outward(g)
    if d:
        for x, y, z, w, deep in DENTS: g = Geo(g.v * (1 - (deep * np.exp(-((g.v - [x, y, z]) ** 2).sum(1) / w ** 2) / np.maximum(np.hypot(g.v[:, 0], g.v[:, 1]), .3))[:, None] * [1, 1, 0]), g.f, g.seams)
        x, y, z = g.v.T; r = np.hypot(x, y); g = push(g, .010 * fbm(g.v, 1.4, 2)); old = np.maximum.reduce([.9 * np.exp(-((g.v - np.array(q[:3])) ** 2).sum(1) / (q[3] * 1.25) ** 2) for q in DENTS] + [smoothstep(1.575, 1.635, r) * (z > .5), .75 * smoothstep(-.60, -.74, z) * smoothstep(1.24, 1.36, r), .55 * smoothstep(.36, .50, z) * (z < .56)]); paint(g, smoothstep(.80, .87, z) * smoothstep(1.42, 1.50, r), np.exp(-((z - .30) / .02) ** 2) + np.exp(-((z + .42) / .02) ** 2) * (r > 1.4), old)
    return g


def dial(d):
    p = [(0, .80), (.5, .785), (1.0, .72), (1.42, .63)]
    if d: q = spline([(a, b, 0) for a, b in p], 90)[:, :2]; q[0, 0] = 0; p = [tuple(k) for k in q]
    g = ring_y(lathe(p[::-1], HI(d, 240, 18), start=180)); mid = np.cross(g.v[g.f[0][1]] - g.v[g.f[0][0]], g.v[g.f[0][2]] - g.v[g.f[0][0]]); g = g if mid[2] > 0 else g.flip()
    if d: x, y, z = g.v.T; r = np.hypot(x, y); paint(g, np.exp(-((r - 1.31) / .010) ** 4) + np.exp(-((r - 1.02) / .007) ** 4), gauss((np.abs(x) - .86) / .20, (y + .10) / .15), smoothstep(1.32, 1.42, r))
    return g


dial_z = lambda x, y: float(np.interp(math.hypot(x, y), [0, .5, 1.0, 1.42], [.80, .785, .72, .63]))
STROKES = {"1": [[(-.35, .55), (0, .9), (0, -.9)], [(-.38, -.9), (.38, -.9)]], "2": [[(-.45, .45), (-.30, .85), (.15, .92), (.45, .55), (.30, .10), (-.48, -.88), (.52, -.88)]], "3": [[(-.42, .65), (0, .92), (.42, .60), (.30, .15), (-.05, .05), (.36, -.10), (.48, -.52), (.10, -.92), (-.45, -.65)]], "6": [[(.38, .72), (.05, .92), (-.35, .55), (-.48, -.20), (-.32, -.78), (.10, -.92), (.46, -.55), (.36, -.08), (-.02, .06), (-.42, -.25)]]}
STROKES["9"] = [[(-x, -y) for x, y in STROKES["6"][0]]]


def numbers():
    out = []
    def put(line, x, y, w): line = np.array([(x + a, y + b, dial_z(x + a, y + b) + .010) for a, b in line]); out.append(sweep(spline(line, 40) if len(line) > 3 else resample(line, 30), w, 12, up=(0, 0, 1)))
    for text, a in (("12", 0), ("3", 90), ("6", 180), ("9", 270)):
        x, y = 1.165 * math.sin(math.radians(a)), 1.165 * math.cos(math.radians(a))
        for i, c in enumerate(text):
            for s in STROKES[c]: put([(q[0] * .105 + (i - (len(text) - 1) / 2) * .17, q[1] * .125) for q in s], x, y, .026)
    for h in range(12):
        if h % 3: a = math.radians(h * 30); put([(k * math.sin(a), k * math.cos(a)) for k in (-.07, 0, .07)], 1.165 * math.sin(a), 1.165 * math.cos(a), .034)
    for h in range(60): a = math.radians(h * 6); x, y = 1.355 * math.sin(a), 1.355 * math.cos(a); out.append(ball(.016 if h % 5 else .026, 10, 6).move(x, y, dial_z(x, y) + .004))
    return join(*out)


def hole(d):
    """The dark room behind the door."""
    p = [(0, -.02), (.98, -.02), (1.05, -.10), (1.05, -.70)]; g = ring_y(lathe(p if not d else [tuple(q) for q in fillet(p, .05, 6)], HI(d, 120, 16), start=180)); mid = [q for q in g.f if abs(g.v[list(q)][:, 2] + .02).max() < .02][0]; no = np.cross(g.v[mid[1]] - g.v[mid[0]], g.v[mid[2]] - g.v[mid[0]]); g = g if no[2] < 0 else g.flip(); return paint(g, 0) if d else g


def seat_low(d): return moved(cup(d, .66, .30), lambda q: q.scale(1, -1, 1).move(0, -R + .02, 0))


def nose(d): return outward(ring_y(lathe([(0, 1.24), (.13, 1.21), (.215, 1.10), (.225, .99), (.15, .88), (.13, .78)][::-1] if not d else [tuple(q[:2]) for q in spline([(.13, .78, 0), (.15, .88, 0), (.225, .99, 0), (.215, 1.10, 0), (.13, 1.21, 0), (.03, 1.24, 0)], 50)] + [(0, 1.242)], HI(d, 90, 10), start=180)))


EYE, ER = (.52, .40, .66), .37


def monocle(d):
    a = np.linspace(0, TAU, HI(d, 160, 18), endpoint=False); g = loop(np.stack([.475 * np.sin(a), .475 * np.cos(a), a * 0], 1), .048, HI(d, 24, 5)).rot("y", 8).move(EYE[0], EYE[1], EYE[2] + .27)
    chain = spline([(EYE[0] + .46, EYE[1] - .12, .92), (1.16, -.10, .96), (1.36, -.46, .93), (1.50, -.60, .90)], HI(d, 60, 6)); return join(g, sweep(chain, (.018 + .012 * np.abs(np.sin(np.linspace(0, 34, 60)))) if d else .024, HI(d, 12, 4), up=(0, 0, 1)))


def eyeball(d):
    g = ball(ER, HI(d, 120, 14), HI(d, 80, 9)).rot("x", 90)
    if d: q = unit(g.v); t = np.arccos(np.clip(q[:, 2], -1, 1)); paint(g, t, np.maximum(smoothstep(.15, .12, np.linalg.norm(q[:, :2] - [-.17, .20], axis=1)), .8 * smoothstep(.07, .05, np.linalg.norm(q[:, :2] - [.14, -.15], axis=1))) * (q[:, 2] > 0), np.arctan2(q[:, 0], q[:, 1]))
    return g


def brow(d):
    """A flat spring of blued steel, thick in the middle, with a small roll at the outer end. The left one of the picture."""
    p = spline([(.36, -.02, .02), (.14, .10, .05), (-.16, .10, .04), (-.40, -.04, -.02), (-.50, -.05, -.04), (-.47, .04, -.03)], HI(d, 80, 7)); return sweep(p, np.interp(np.linspace(0, 1, len(p)), [0, .3, .7, 1], [.050, .105, .080, .035]), HI(d, 30, 6), up=(0, 1, 0), shape=lambda a: .55 + .45 * abs(math.cos(a)))


def hand(d):
    """Half of the moustache: a clock hand with a curl. It reaches to +x from the nose."""
    p = spline([(.06, .00, .02), (.30, -.115, .05), (.62, -.12, .05), (.92, .02, .04), (1.12, .25, .02), (1.07, .42, .01), (.93, .40, .01), (.92, .30, .01)], HI(d, 160, 13)); s = np.linspace(0, 1, len(p)); return sweep(p, np.interp(s, [0, .22, .45, .72, 1], [.085, .185, .125, .062, .034]), HI(d, 36, 6), up=(0, 1, 0), shape=lambda a: .50 + .50 * abs(math.cos(a)))


def mouth(d):
    g = ball(1, HI(d, 80, 12), HI(d, 50, 6)).scale(.27, .17, .10)
    if d: x, y, z = g.v.T; paint(g, smoothstep(.02, -.03, y + .055 + .5 * x * x) * (z > 0))
    return g


# ------------------------------------------------------------------ on top

def bell(d):
    """Opens down, stands on a short post. The origin is the foot of the post."""
    out = [(0, .92), (.20, .90), (.43, .78), (.58, .56), (.655, .32), (.70, .25)]; inn = [(.655, .25), (.60, .32), (.52, .54), (.36, .74), (0, .82)]
    if d: out = [(0, .92)] + [tuple(q[:2]) for q in spline([(.04, .92, 0), (.20, .90, 0), (.43, .78, 0), (.58, .56, 0), (.655, .32, 0), (.72, .25, 0)], 70)]
    g = lathe((out + inn)[::-1], HI(d, 140, 14), start=180); g = outward(g)
    if d: x, y, z = g.v.T; dark = smoothstep(0, -.03, np.hypot(x, z) - np.interp(y, [.25, .32, .56, .78, .9, .92], [.68, .645, .57, .42, .19, 0]) + .015); g = push(g, .012 * fbm(g.v, 2.2, 2)); g = Geo(g.v * (1 - .10 * np.exp(-((g.v - [-.45, .62, .35]) ** 2).sum(1) / .05))[:, None], g.f, g.seams); x, y, z = g.v.T; return paint(g, np.exp(-((y - .42) / .010) ** 2) * (np.hypot(x, z) > .60), smoothstep(.60, .30, y), dark)
    return g


def post(d): return join(lathe([(.17, -.12), (.17, .02), (.09, .06), (.075, .60), (.075, .84)] if d else [(.17, -.12), (.16, .03), (.08, .08), (.08, .84)], HI(d, 50, 7), start=180), lathe([(.09, .90), (.13, .92), (.10, .96), (.12, 1.02), (.07, 1.10), (0, 1.115)] if d else [(.11, .90), (.12, 1.02), (0, 1.11)], HI(d, 50, 7), start=180))


def hammer(d):
    arm = sweep(spline([(0, -.10, 0), (.02, .25, -.02), (-.02, .55, .02), (0, .78, .04)], HI(d, 40, 4)), .042, HI(d, 20, 5), up=(1, 0, 0)); p = [(0, -.24), (.13, -.24), (.15, -.18), (.12, -.10), (.12, .10), (.15, .18), (.13, .24), (0, .24)]; return join(arm, lathe(fillet(p, .02, 3) if d else p, HI(d, 60, 8), start=180).rot("z", 90).move(0, .84, .04))


def hat(d):
    p = [(0, -.05), (.44, -.05), (.60, .02), (.60, .07), (.42, .05), (.38, .10), (.385, .30), (.33, .46), (.18, .545), (0, .565)]
    if d: p = [(0, -.05)] + [tuple(q[:2]) for q in spline([(.10, -.05, 0), (.44, -.05, 0), (.60, .03, 0), (.585, .085, 0), (.43, .055, 0), (.385, .10, 0), (.39, .30, 0), (.335, .46, 0), (.18, .545, 0), (.03, .565, 0)], 120)] + [(0, .566)]
    p = [(a * 1.12, b * 1.22) for a, b in p]; g = lathe(p, HI(d, 160, 14), start=180, warp=lambda v: v + np.stack([v[:, 0] * 0, .07 * (v[:, 0] / .6) ** 2 * (np.hypot(v[:, 0], v[:, 2]) > .49), v[:, 0] * 0], 1)); g = outward(g)
    if d: y = g.v[:, 1]; r = np.hypot(g.v[:, 0], g.v[:, 2]); return paint(g, smoothstep(.115, .125, y) * smoothstep(.275, .265, y) * (r < .47))
    return g


# ------------------------------------------------------------------ the back: door, gears, ruby

def door(d):
    """The origin is the hinge. The outside looks to -z, the door reaches to -x."""
    p = [(0, .13), (.30, .12), (.80, .09), (1.02, .06), (1.12, .05), (1.14, 0), (1.10, -.05), (0, -.05)] if not d else [(0, .13)] + [tuple(q[:2]) for q in resample(np.array([(a, b, 0) for a, b in fillet([(.02, .13), (.60, .105), (.90, .075), (.93, .045), (1.0, .045), (1.03, .075), (1.12, .06), (1.14, 0), (1.10, -.05), (.1, -.05)], .02, 4)]), 150)] + [(0, -.05)]
    g = outward(lathe(p[::-1], HI(d, 220, 18), start=90).rot("x", -90)).move(-1.14, 0, 0)
    if d:
        x, y, z = (g.v + [1.14, 0, 0]).T; r = np.hypot(x, y); a = np.arctan2(x, y); w = np.abs((a / TAU * 5 + .5) % 1 - .5) * 2; star = smoothstep(.02, -.02, r - .27 / (.27 / .60 + w * (1 - .27 / .60)) if False else r * (1 + 1.05 * w) - .60); rays = .5 + .5 * np.cos(a * 24); out = z < -.02; g = push(g, (.030 * star + .010 * rays * (1 - star) * smoothstep(.60, .66, r) * smoothstep(.88, .84, r)) * out); return paint(g, star * out, (1 - out) * smoothstep(1.02, .98, r), rays * (1 - star) * smoothstep(.60, .66, r) * smoothstep(.88, .84, r) * out)
    return g


def door_bits(d): return join(outward(ring_y(lathe([(0, -.32), (.09, -.30), (.12, -.22), (.05, -.16), (.05, -.05)], HI(d, 50, 8), start=180))).move(-2.10, 0, 0), *[lathe([(0, -.17), (.075, -.17), (.075, .17), (0, .17)], HI(d, 40, 7), start=180).move(.02, s * .46, 0) for s in (-1, 1)])


def gear(d):
    """0.52 m to the tips. It looks to -z."""
    n = 10; k = HI(d, 14, 4); a = np.arange(n * k) / (n * k) * TAU; w = np.cos(a * n); r = .50 + .075 * (np.clip(w * 2.2, -1, 1) if d else np.sign(np.round(w, 3) + .3)); g = outward(prism([(q * math.sin(b), q * math.cos(b)) for q, b in zip(r, a)], .15)); hub = lathe([(0, 0), (.19, 0), (.19, .15), (.12, .20), (0, .20)], HI(d, 50, 9), start=180).rot("x", -90)
    if d: q = np.hypot(g.v[:, 0], g.v[:, 1]); holes = join(*[ring_y(lathe([(0, -.081), (.075, -.081), (.075, .081), (0, .081)], 40)).move(.32 * math.sin(b), .32 * math.cos(b), 0) for b in np.arange(5) / 5 * TAU]); KEEP.append(holes); return both(paint(g, 0), paint(outward(hub), 0), paint(outward(holes), 1))
    return join(g, outward(hub))


def ruby(d):
    """His heart. It looks to -z."""
    n, m = HI(d, 140, 16), HI(d, 24, 3); t = np.arange(n) / n * TAU; o = np.stack([16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t) + 2.5], 1) / 16 * .34; v = [(0, .02, -.24)]
    for j in range(1, m + 1): k = math.sin(j / m * math.pi / 2); v += [(x * k, y * k, -.24 * math.cos(j / m * math.pi / 2)) for x, y in o]
    return outward(Geo(v, [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + (i + 1) % n, 1 + (j + 1) * n + i) for j in range(m - 1) for i in range(n)], []))


# ------------------------------------------------------------------ things that come later

LP, NP = 1.05, 4


def coil(d): n = HI(d, 4 * 50, 4 * 8); t = np.linspace(0, 1, n); a = t * 4 * TAU; r = .17 + .06 * t; return sweep(np.stack([r * np.sin(a), t * LP, r * np.cos(a)], 1), .050, HI(d, 16, 4), up=(0, 1, 0))
def coil_end(d): return ball(.20, HI(d, 50, 8), HI(d, 30, 5)).move(0, LP + .08, 0)


def wax(d):
    """Soft wax that was pressed up around the foot."""
    n, m = HI(d, 260, 20), HI(d, 60, 5); a = np.arange(n) / n * TAU; v = []; wob = .5 + .5 * np.sin(a * 5 + 1.3 * np.sin(a * 2)); tall = (.40 + .32 * wob) * (1 - .45 * np.clip(np.cos(a), 0, 1))
    for j in range(m):
        s = j / (m - 1); y = math.sin(s * math.pi * .94) ** (.8); o = 1.30 - .62 * s
        for i in range(n): t = tall[i] * y * (1 if s < .9 else .75); k = o + .10 * wob[i] * (1 - s); v.append((1.42 * k * math.sin(a[i]) * (1 + .12 * math.cos(a[i])), t - .06, .78 + 2.10 * k * math.cos(a[i])))
    g = Geo(v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)], [(j * n, (j + 1) * n) for j in range(m - 1)]); g = outward(g)
    if d: g = push(g, .05 * fbm(g.v, 1.7, 2)); paint(g, g.v[:, 1])
    return g


def bee(d):
    """A small round bee. Origin: its middle, it looks to +z. The bees of the planet look like this too."""
    if d: g = melt([ball(.34, 60, 36).scale(1, .95, 1.10).move(0, 0, -.10), ball(.27, 60, 36).scale(1.05, .96, .92).move(0, .05, .27)], .018, 5); g = push(g, noise(g.v, 22, 3) * .005); return paint(g, g.v[:, 2], g.v[:, 1])
    return outward(lathe([(0, -.49), (.24, -.36), (.345, -.10), (.30, .14), (.255, .36), (0, .54)][::-1], 10, start=18).rot("x", 90).scale(1, 1, 1))


def feeler(d):
    n = HI(d, 24, 4); g = sweep(spline([(.07, .26, .36), (.11, .42, .44), (.18, .47, .56)], n), np.interp(np.linspace(0, 1, n), [0, .7, .85, 1], [.022, .020, .050, .030]), HI(d, 12, 3), up=(1, 0, 0)); return paint(g, 0, .2)


def goggle(d):
    p = [(0, .05), (.085, .035), (.10, .04), (.125, .06), (.145, .02), (.145, -.06)]; g = outward(ring_y(lathe(p[::-1] if not d else fillet(p, .008, 3)[::-1], HI(d, 70, 9), start=180))); g = g.rot("x", -8).rot("y", 20).move(.125, .13, .47)
    if d: q = (g.v - [.125, .13, .47]); r = np.hypot(q[:, 0] / .94, q[:, 1]); paint(g, smoothstep(.098, .092, r), smoothstep(.01, .025, q[:, 1]) * smoothstep(.098, .092, r), smoothstep(.022, .012, np.hypot(q[:, 0] + .03, q[:, 1] + .030)))
    return g


def wing(d):
    w = [(.0, 0), (.13, .13), (.34, .20), (.52, .12), (.50, -.04), (.30, -.10), (.38, -.20), (.24, -.28), (.10, -.18)]; o = spline([(x, z, 0) for x, z in w + [w[0]]], 70)[:-1, :2] if d else np.array(w); n = len(o); v = [(x, 0, z) for x, z in o] + [(.24, .02, .02)]; g = Geo(v, [((i + 1) % n, i, n) for i in range(n)], []); no = np.cross(g.v[g.f[0][1]] - g.v[g.f[0][0]], g.v[g.f[0][2]] - g.v[g.f[0][0]]); return g if no[1] > 0 else g.flip()


# ------------------------------------------------------------------ surfaces

def verdigris(s, c, rough, how):
    """Old copper turns blue-green where nobody polishes it."""
    n = s.noise(5, 5, rough=.65); return s.mix(how, c, s.mix(s.ramp(n, .32, .66), "#14605f", "#5cc0ae")), s.add(rough, s.mul(how, .35))



def old_brass(name, light, color, dark, rough, scale=1.0):
    """Brass that was polished for a hundred years: bright on edges, brown in the corners, with fine scratches and a few dull clouds."""
    s = Surface(name); big = s.noise(1.1 / scale, 4); n = s.noise(9 / scale, 6, rough=.7); e = s.edge(.05 * scale); cav = s.inv(s.cavity(.16 * scale, 1.2)); scr = s.ramp(s.noise(6 / scale, 3, s.stretch(1.5, 11, 1.5), rough=.6), .66, .74)
    c = s.mix(s.ramp(big, .32, .68), color, light); dull = s.mul(s.ramp(s.noise(2.3 / scale, 5), .52, .72), .55); c = s.mix(dull, c, dark); c = s.mix(s.mul(s.ramp(n, .62, .76), .35), c, dark); c = s.mix(s.mul(scr, .25), c, "#fff0c0"); c = s.mix(s.mul(e, .55), c, "#ffe49a"); c = s.mix(s.mul(s.ramp(cav, .10, .8), .80), c, "#4a2a16")
    return s, c, s.add(s.add(rough, s.mul(dull, .30)), s.add(s.mul(cav, .25), s.mul(s.sub(n, .5), .14))), n


def surfaces():
    s, c, r, n = old_brass("drum", "#f0bb52", "#cf8f30", "#8a5a26", .30); a, b, old = (tint(s, i) for i in range(3)); c = s.mix(s.mul(a, .45), c, "#ffe9a8"); c = s.mix(s.mul(b, .7), c, "#4a2f1a"); where = s.ramp(s.add(s.add(old, s.mul(s.ramp(s.inv(s.cavity(.20, 1.2)), .10, .55), .45)), s.mul(s.sub(s.noise(3.2, 6, rough=.65), .5), 1.5)), .34, .52); c, r = verdigris(s, c, r, s.mul(where, .92)); flags(s, metal=.75); s.finish(c, r, s.sub(s.mul(n, .2), b), .20, .010)
    s, c, r, n = old_brass("brass", "#f4c35c", "#d2933a", "#8a5a26", .28, .6); flags(s, metal=.75); s.finish(c, r, n, .12, .004)
    s, c, r, n = old_brass("bell", "#7a5526", "#4b3420", "#2a2022", .24, .8); flags(s, metal=.8, kind=.1); c, r = verdigris(s, c, r, s.mul(s.ramp(s.add(s.mul(tint(s, 1), .44), s.mul(s.sub(s.noise(3, 6, rough=.65), .5), 1.6)), .30, .50), .85)); c = s.mix(s.mul(tint(s, 0), .8), c, "#ffd985"); c = s.mix(tint(s, 2), c, "#150f1c"); s.finish(c, r, n, .10, .004)
    s = flags(Surface("steel"), metal=.45); n = s.noise(5, 5); e = s.edge(.05); c = s.mix(s.ramp(n, .3, .7), "#16245c", "#2a4696"); c = s.mix(s.mul(e, .75), c, "#7f9fe8"); c = s.mix(s.mul(s.ramp(s.noise(14, 5), .62, .74), .5), c, "#8a5a50"); s.finish(c, .26, n, .10, .004)
    s = flags(Surface("wire"), metal=.55); n = s.noise(6, 4); c = s.mix(s.ramp(n, .3, .7), "#9fb0c4", "#dfe8f2"); c = s.mix(s.mul(s.ramp(s.noise(11, 5), .58, .72), .6), c, "#a8704a"); s.finish(c, .30, n, .10, .004)
    s = flags(Surface("enamel"), kind=.25); line, cheek, rim = (tint(s, i) for i in range(3)); n = s.noise(1.6, 4); web = s.ramp(s.cells(2.6, "DISTANCE_TO_EDGE", random=1.0), .016, .004); fine = s.ramp(s.cells(6.5, "DISTANCE_TO_EDGE", random=1.0), .016, .003); where = s.ramp(s.noise(1.1, 3), .42, .60); c = s.mix(s.ramp(n, .3, .7), "#f6e8c8", "#fffaea"); c = s.mix(s.mul(cheek, .42), c, "#f0906a"); c = s.mix(s.mul(line, .75), c, "#2c3a78"); c = s.mix(s.mul(rim, .55), c, "#a8763c"); c = s.mix(s.mul(web, .50), c, "#8a6844"); c = s.mix(s.mul(s.mul(fine, where), .38), c, "#9a7850"); s.finish(c, s.add(.20, s.mul(web, .3)), s.inv(web), .15, .006)
    s = flags(Surface("ink"), kind=.25); s.finish(s.mix(s.ramp(s.noise(6, 4), .3, .7), "#1d2a68", "#33458c"), .3)
    s = flags(Surface("eye")); t, a, turn = tint(s, 0), tint(s, 1), tint(s, 2); c = s.mix(s.ramp(t, 1.5, .8), "#d8cdb0", "#fffdf4"); rays = s.ramp(s.math("SINE", s.mul(turn, 23.0)), -1, 1); iris = s.ramp(t, .66, .64); c = s.mix(iris, c, s.mix(s.ramp(t, .32, .62), s.mix(s.mul(rays, .5), "#3fc8d0", "#b0f4ec"), "#0c5a78")); c = s.mix(s.mul(iris, s.ramp(t, .58, .64)), c, "#06304a"); c = s.mix(s.ramp(t, .37, .35), c, "#0a0c14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("lid"), metal=.5); lip, back = tint(s, 0), tint(s, 1); n = s.noise(4, 4, s.stretch(6, 1, 6)); c = s.mix(s.ramp(n, .3, .7), "#c88a34", "#ecb452"); c = s.mix(s.mul(s.inv(lip), .25), c, "#8a5420"); c = s.mix(s.mul(back, .8), c, "#5a2f12"); s.finish(c, .36, n, .12, .005)
    s = flags(Surface("mouth")); s.finish(s.mix(tint(s, 0), "#35101c", "#e8606a"), .4)
    s = flags(Surface("skin"), kind=.5); rosy, dark, sole = (tint(s, i) for i in range(3)); n = s.noise(1.4, 4); f = s.noise(17, 3); cav = s.inv(s.cavity(.22, 1.1)); c = s.mix(s.ramp(n, .3, .7), "#f7a78c", "#ffc2a4"); c = s.mix(s.mul(rosy, .72), c, "#f4706a"); c = s.mix(s.mul(s.ramp(f, .60, .80), .18), c, "#fff0dc"); c = s.mix(s.mul(s.ramp(cav, .15, .9), .65), c, "#c8484a"); c = s.mix(s.mul(dark, .30), c, "#d8504e"); s.finish(c, s.add(.46, s.mul(f, .12)), s.add(s.mul(f, .25), n), .10, .008)
    s = flags(Surface("toe"), kind=.5); rosy, nail, tip = (tint(s, i) for i in range(3)); n = s.noise(2.4, 4); f = s.noise(22, 3); c = s.mix(s.ramp(n, .3, .7), "#f9a88e", "#ffc2a6"); c = s.mix(s.mul(rosy, .75), c, "#f46a66"); c = s.mix(nail, c, s.mix(s.ramp(n, .3, .7), "#ffd8cc", "#ffeade")); c = s.mix(tip, c, "#fffaf0"); s.finish(c, s.sub(.48, s.mul(nail, .32)), f, .06, .004)
    s = flags(Surface("strip"), kind=.65); n = s.noise(30, 2); dots = s.ramp(s.cells(9), .15, .11); c = s.mix(s.ramp(s.noise(4, 3), .3, .7), "#18a8b4", "#34cfd0"); c = s.mix(s.mul(dots, .9), c, "#f4fffa"); c = s.mix(tint(s, 0), c, "#fff6e4"); s.finish(c, .75, n, .2, .006)
    s = flags(Surface("hat")); band = tint(s, 0); e = s.edge(.05); n = s.noise(7, 6, rough=.7); chip = s.ramp(s.add(s.mul(e, .55), s.mul(s.sub(n, .5), 1.2)), .52, .56); c = s.mix(s.ramp(s.noise(2, 4), .3, .7), "#c8202a", "#ee3f38"); c = s.mix(chip, c, "#8a4a2a"); c = s.mix(band, c, "#1d2a68"); s.finish(c, s.add(.20, s.mul(chip, .3)), s.inv(chip), .2, .006)
    s, c, r, n = old_brass("door", "#f0bb52", "#cf8f30", "#8a5a26", .28); star, inside, ray = (tint(s, i) for i in range(3)); c = s.mix(s.mul(star, .8), c, "#ffe08a"); c = s.mix(s.mul(ray, .35), c, "#7a4a1c"); c = s.mix(inside, c, s.mix(s.ramp(s.cells(3.2), .13, .10), "#251152", "#ffd257")); flags(s, metal=lambda q: .7 if q[2] < -.02 else .1); s.finish(c, r, n, .12, .005)
    s = flags(Surface("cloth"), kind=.75); star = s.ramp(s.cells(3.6), .07, .05); c = s.mix(s.ramp(s.noise(3, 4), .3, .7), "#12072e", "#241050"); c = s.mix(star, c, "#8d74e8"); s.finish(c, .85, s.noise(30, 2), .2, .006)
    s, c, r, n = old_brass("works", "#ffdc62", "#ffc030", "#d08a1c", .30, .5); c = s.mix(tint(s, 0), c, "#1c0a3c"); flags(s, metal=.45, kind=.85); s.finish(c, r, n, .10, .004)
    s = flags(Surface("ruby"), kind=1.0); s.finish(s.mix(s.ramp(s.noise(3, 3), .3, .7), "#ff1236", "#ff3a4e"), .08)
    s = flags(Surface("wax"), kind=.4); n = s.noise(2, 4); y = tint(s, 0); c = s.mix(s.ramp(n, .3, .7), "#a83e06", "#d8740e"); c = s.mix(s.mul(s.ramp(y, .3, .7), .5), c, "#f09a2c"); s.finish(c, .14, n, .15, .01)

    s = flags(Surface("beefur")); z, y = tint(s, 0), tint(s, 1); f = s.noise(34, 4); c = s.mix(s.ramp(f, .3, .7), "#e89a2c", "#ffd070"); z = s.add(z, s.mul(s.sub(s.noise(9, 4), .5), .06)); stripe = s.big(s.mul(s.ramp(z, -.08, -.06), s.ramp(z, .08, .06)), s.mul(s.ramp(z, -.36, -.34), s.ramp(z, -.20, -.22))); c = s.mix(s.ramp(z, .10, .16), c, "#ffe2a0"); c = s.mix(stripe, c, "#33202c"); s.finish(c, .8, f, .3, .01)
    s = flags(Surface("goggle")); glass, lid_, shine = (tint(s, i) for i in range(3)); c = s.mix(glass, "#d2933a", "#123a4a"); c = s.mix(lid_, c, "#e8a040"); c = s.mix(shine, c, "#ffffff"); s.finish(c, .2)
    s = flags(Surface("wing"), kind=.65); s.finish(s.mix(s.ramp(s.cells(5, "DISTANCE_TO_EDGE"), .05, .02), "#e6f6f6", "#7fa8c0"), .2)


# ------------------------------------------------------------------ all together

TOES = [(-.58, .46, 2.04, -13, 1.0), (.04, .38, 2.14, 1, 1.02), (.47, .35, 1.99, 12, .96), (.82, .32, 1.73, 23, .90), (1.05, .29, 1.36, 35, .85)]      # root, turn, size. The first is the big one
BELLS = (36, 1.50); GEARS = [(0, 0, -.34, 1.0), (.66, .62, -.24, .72), (-.70, -.56, -.24, .66)]; HINGE = (1.13, 0, -.80); BROW = (.55, .92, .98); HAMMER = (0, 1.52, -.34); HAT = (0, 1.60, .20)


def build():
    st = Soft("clock", 1024, ao=.30, margin=.0035); surfaces()
    for n in ("foot", "cup", "case", "bellL", "bellR", "hammer", "hat", "handL", "handR", "eyeL", "eyeR", "lidUL", "lidUR", "lidDL", "lidDR", "browL", "browR", "mouth", "door", "gearA", "gearB", "gearC", "ruby", "wax", "bee", "beeL", "beeR"): bone(n, (0, 0, 0))
    bone("ball", (0, .30, 1.55)); [bone(f"t{i}", (0, 0, 0)) for i in range(5)]; [bone(f"s{i}", (0, i * LONG / (NS - 1), 0)) for i in range(NS)]
    for k in "pq": [bone(f"{k}{i}", (0, i * LP / (NP - 1), 0)) for i in range(NP)]
    def part(name, k, own, *items, skin=None):
        """items: detailed form, surface, light form, cage, density. In the pictures every part stands in its place, for the bake they lie side by side."""
        st.model(name, (0, 0, 0) if LOOK else (k, 0, 0))
        for h, mat, l, cage, dens in items:
            if LOOK: [st.hi(moved(h, o), mat) for o in (own if isinstance(own, (list, tuple)) else [own])]
            else: st.add(h, mat, skin or name, l, cage, dens)
    top = ANKLE + LONG + R + .24; case = lambda g: g.move(0, top, 0); FT = lambda g: g.rot("y", 42); X = 6.0; mir = lambda g: g.scale(-1, 1, 1)
    part("foot", 0, FT, (foot(True), "skin", foot(False), .30, 1.0), skin=foot_skin)
    part("cup", 6, lambda g: g.move(0, ANKLE - .05, 0), (cup(True), "drum", cup(False), .10, .7))
    part("toe0", 9, lambda g: FT(g.rot("y", TOES[0][3]).move(*TOES[0][:3])), (toe(True, True), "toe", toe(False, True), .08, 1.3), skin="t0"); part("strip", 9, lambda g: FT(g.rot("y", TOES[0][3]).move(*TOES[0][:3])), (plaster(True), "strip", plaster(False), .04, 1.2), skin="t0")
    if not LOOK: st.place["strip"] = np.array([11., 0, 0])
    part("cross", 92, FT, *[(crossed(True, w), "strip", crossed(False, w), .05, 1.1) for w in (-1, 1)], skin=foot_skin)
    part("toe1", 13, [(lambda q: lambda g: FT(g.scale(q[4]).rot("y", q[3]).move(*q[:3])))(q) for q in TOES[1:]], (toe(True, False), "toe", toe(False, False), .06, 1.2), skin="t1"); COPIES["toe1"] = [({"t1": f"t{i}"}, lambda v, n: (v, n, False)) for i in (2, 3, 4)]
    part("spring", 16, lambda g: g.move(0, ANKLE + .20, 0), (spring(True), "wire", spring(False), .06, .55), skin=along_y([f"s{i}" for i in range(NS)], LONG))
    part("drum", 20, case, (drum(True), "drum", drum(False), .14, .9), skin="case"); part("dial", 25, case, (dial(True), "enamel", dial(False), .05, 1.5), skin="case"); st.model("dial", (0, 0, 0) if LOOK else (25, 0, 0)); st.hi(moved(numbers(), case) if LOOK else numbers(), "ink")
    part("hole", 29, case, (hole(True), "cloth", hole(False), .04, .5), skin="case"); part("seat", 33, case, (seat_low(True), "drum", seat_low(False), .10, .6), skin="case"); part("nose", 36, case, (nose(True), "brass", nose(False), .03, 1.0), skin="case"); part("monocle", 39, case, (monocle(True), "brass", monocle(False), .03, .7), skin="case")
    at = lambda *p: (lambda g: case(g.move(*p))); two_ = lambda fn, p: [lambda g: case(fn(g).move(-p[0], p[1], p[2])), lambda g: case(mir(fn(g)).move(*p))]; same = lambda g: g
    part("eyeL", 43, [at(-EYE[0], *EYE[1:]), at(*EYE)], (eyeball(True), "eye", eyeball(False), .02, 1.4)); COPIES["eyeL"] = [({"eyeL": "eyeR"}, lambda v, n: (v, n, False))]
    up, dn = lid(ER + .035, True, True), lid(ER + .035, False, True); part("lidUL", 45, two_(lambda g: g.rot("x", -4).rot("z", 6), EYE), (up, "lid", lid(ER + .035, True, False), .05, .9)); mirror("lidUL", {"lidUL": "lidUR"}); part("lidDL", 47, two_(lambda g: g.rot("x", 18), EYE), (dn, "lid", lid(ER + .035, False, False), .05, .6)); mirror("lidDL", {"lidDL": "lidDR"})
    part("browL", 49, two_(lambda g: g.rot("z", 6), BROW), (brow(True), "steel", brow(False), .08, .9)); mirror("browL", {"browL": "browR"})
    part("handR", 52, [lambda g: case(g.move(0, -.13, 1.0)), lambda g: case(mir(g.scale(.9)).move(0, -.13, 1.0))], (hand(True), "steel", hand(False), .09, 1.0)); mirror("handR", {"handR": "handL"}); part("mouth", 55, at(0, -.50, .74), (mouth(True), "mouth", mouth(False), .02, .8))
    bl = lambda s: (lambda g: case((g if s > 0 else mir(g)).move(0, BELLS[1], 0).rot("z", -s * BELLS[0]))); part("bellR", 58, [bl(1), bl(-1)], (bell(True), "bell", bell(False), .06, 1.3)); part("post", 61, [bl(1), bl(-1)], (post(True), "brass", post(False), .03, .6), skin="bellR"); mirror("bellR", {"bellR": "bellL"}); mirror("post", {"bellR": "bellL"})
    part("hammer", 64, at(*HAMMER), (hammer(True), "wire", hammer(False), .03, .7)); part("hat", 67, lambda g: case(g.rot("z", -7).move(*HAT)), (hat(True), "hat", hat(False), .09, 1.0))
    part("door", 71, at(*HINGE), (door(True), "door", door(False), .08, .9), (door_bits(True), "brass", door_bits(False), .03, .6))
    part("gearA", 75, [(lambda q: lambda g: case(g.scale(q[3]).move(*q[:3])))(q) for q in GEARS], (gear(True), "works", gear(False), .04, 1.0)); COPIES["gearA"] = [({"gearA": k}, lambda v, n: (v, n, False)) for k in ("gearB", "gearC")]
    part("ruby", 78, at(0, 0, -.50), (ruby(True), "ruby", ruby(False), .02, .9))
    BP = lambda g: case(g.rot("y", 20).move(1.9, 1.9, .5)); part("bee", 96, BP, (bee(True), "beefur", bee(False), .06, 1.0)); part("goggle", 98, [BP, lambda g: BP(mir(g))], (goggle(True), "goggle", goggle(False), .02, 1.6), skin="bee"); mirror("goggle", {"bee": "bee"}); part("wing", 100, [lambda g: BP(g.rot("z", 20).move(.14, .28, -.06)), lambda g: BP(mir(g.rot("z", 20).move(.14, .28, -.06)))], (wing(True), "wing", wing(False), .02, .7), skin="beeR"); mirror("wing", {"beeR": "beeL"}); part("feeler", 102, [BP, lambda g: BP(mir(g))], (feeler(True), "beefur", feeler(False), .02, .5), skin="bee"); mirror("feeler", {"bee": "bee"})
    if not LOOK:
        part("coil", 81, None, (coil(True), "wire", coil(False), .03, .5), skin=along_y([f"p{i}" for i in range(NP)], LP)); COPIES["coil"] = [({f"p{i}": f"q{i}" for i in range(NP)}, lambda v, n: (v, n, False))]; part("coilend", 83, None, (coil_end(True), "brass", coil_end(False), .02, .5), skin=f"p{NP - 1}"); part("wax", 88, None, (wax(True), "wax", wax(False), .12, .6))
    return st


LESS = {"skin": .66, "toe": .62, "drum": .55, "enamel": .7, "wire": .55, "brass": .5, "bell": .55, "steel": .7, "lid": .55, "hat": .6, "door": .6, "works": .7, "cloth": .8, "wax": .6, "ruby": .7, "strip": .8, "beefur": .7, "goggle": .7}

if __name__ == "__main__":
    st = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/clock"; mid = 3.9; V = [(0, 4), (32, 8), (-38, 6), (180, 4), (0, 3, (0, 5.7, 0), 4.0), (30, 14, (1.0, 1.1, 1.0), 4.4), (158, 6, (0, 5.6, 0), 4.0), (84, 4)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, mid, 0), clay=True, samples=16, span=8.8, size=620)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, mid, 0), samples=30, span=8.8, size=700)
    if "bake" in DO:
        extra = {"toes": TOES, "bells": BELLS, "gears": GEARS, "hinge": HINGE, "brow": BROW, "eye": EYE, "hammer": HAMMER, "hat": HAT, "ankle": ANKLE, "long": LONG, "drum": R, "coil": LP}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "clock", st.light, extra=extra); save(st, "clock-s", lighter(st, LESS), pictures=False, extra=extra)
