"""Boss 4: the orange S, a sulky garden hose that wants to be a dragon.
    python art/hose.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: to breathe fire like a dragon. Flaw: it is a garden hose, and it is far too heavy to go anywhere.
Checklist, written before the first shape
 1. Black outline: a fat S, thin at the neck and wide at the base, a small jagged mouth that looks to the left, and one tall thin spear beside it.
 2. The body is 4.2 m tall and 2.3 m wide. The spear stands up to 6 m. The neck is 0.65 m thick, the base 1.4 m.
 3. Rubber: orange, moulded with thick rings, scuffed on top of them, dark in the grooves. Two cream lines run along the whole hose and show how it bends.
 4. The head is a round rubber bulb with a brass nozzle that opens like a beak. Its edge is a zigzag with round tips.
 5. One eye, 0.92 m wide, sits on top like the glass of a pressure gauge: ticks around it, a sea-green iris, brass eyelids.
 6. Above the eye is the red lever of the nozzle. It is the eyebrow.
 7. A red tap on the belly. It turns when the pressure rises.
 8. The tail is a thin hose out of the back. It carries the spear: cream with red bands like a fishing float, and a round brass tip.
 9. It was mended often: a blue bicycle patch, and two crossed plasters that come later.
10. It sits on a cushion of moss with clover, which it squashes.
11. Brightest: the eye and the spear. Darkest: the grooves and the inside of the mouth.
"""
from boss import *

# ------------------------------------------------------------------ the line of the S. The game bends the same line.
BASE = [(.88, 1.36, -.30), (.84, .98, -.26), (.30, .66, .10), (-.30, .80, .18), (-.46, 1.20, .04), (-.22, 1.66, -.06)]; FAT = [.34, .56, .68, .68, .60, .48]
NB, NN = 6, 9        # joints in the base and in the neck; the last one of the base is the first one of the neck
HEAD = np.array([.10, 3.36, .10]); T0 = np.array([2.1, 1.75, -.1]); T1 = np.array([-3.5, .15, 1.1])


def hermite(p0, t0, p1, t1, u):
    u = np.asarray(u, float)[:, None]; return (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * t0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * t1


def line(n):
    """The whole body with n places in equal steps, and the number of the joint at each place."""
    a = spline(BASE, 200); b = hermite(a[-1], T0, HEAD, T1, np.linspace(0, 1, 200)); k = np.r_[np.linspace(0, NB - 1, 200), np.linspace(NB - 1, NB + NN - 2, 200)[1:]]; p = np.concatenate([a, b[1:]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = np.linspace(0, s[-1], n); return np.stack([np.interp(at, s, p[:, i]) for i in range(3)], 1), np.interp(at, s, k), s[-1]


def wide(k): return np.interp(k, [0, .05, .25, 1, 2, 3, 4, 5, 7, 9, 12, 13], [.17, .27, .40, .56, .69, .70, .61, .49, .37, .325, .325, .35])


def body(d):
    n, m = HI(d, 1000, 64), HI(d, 170, 18); p, k, L = line(n); g = sweep(p, wide(k), m, up=(0, 0, 1)); v = g.v; kk = np.repeat(k, m); a = np.tile(np.arange(m) / m * TAU, n)
    if d:
        s = np.repeat(np.linspace(0, L, n), m); r = np.repeat(wide(k), m); ring = np.abs(np.sin(s * math.pi / .235)) ** .55; g = push(g, .038 * np.sqrt(r / .5) * (ring - .8) + .006 * fbm(v, 3, 3)); aa = (a + math.pi) % TAU - math.pi
        lines = np.exp(-((np.abs(aa) - .62) * r / .040) ** 4); patch = np.linalg.norm((g.v - np.array([-.62, 1.02, .70])) * [1, 1, .8], axis=1); dirt = smoothstep(.55, .05, g.v[:, 1]); paint(g, 1 - ring, lines, smoothstep(.27, .25, patch) + smoothstep(.20, .17, patch), dirt); q = P[id(g)]
        v = g.v.copy(); v[:, 1] = np.where(v[:, 1] < .10, .10 - .10 * (1 - np.exp((v[:, 1] - .10) / .10)), v[:, 1]); g = Geo(v, g.f, g.seams); KEEP.append(g); P[id(g)] = q; return g
    v = v.copy(); v[:, 1] = np.where(v[:, 1] < .10, .10 - .10 * (1 - np.exp((v[:, 1] - .10) / .10)), v[:, 1]); g = Geo(v, g.f, g.seams); body.at = (v.copy(), kk); return g


def body_skin(q):
    v, kk = body.at; k = float(kk[np.argmin(((v - q) ** 2).sum(1))]); i = min(int(k), NB + NN - 3); t = k - i; t = t * t * (3 - 2 * t); return [(f"b{i}", 1 - t), (f"b{i + 1}", t)] if t < .5 else [(f"b{i + 1}", t), (f"b{i}", 1 - t)]


# ------------------------------------------------------------------ the head. Its origin is the end of the neck, and it looks along +z.

def skull(d):
    prof = [(.0, -.20), (.30, -.18), (.40, -.02), (.475, .22), (.47, .42), (.40, .60), (.30, .68), (0, .70)]; g = lathe(fillet(prof, .10, 6) if d else prof, HI(d, 160, 16), start=180).rot("x", 90)
    if d: z = g.v[:, 2]; g = push(g, .010 * np.exp(-((z - .22) / .03) ** 2) + .010 * np.exp(-((z - .34) / .03) ** 2)); paint(g, .7 * np.exp(-((z - .28) / .035) ** 2), 0, 0, 0)
    return g


def collar(d):
    ring = lathe([(.33, -.14), (.42, -.14), (.44, -.10), (.44, .02), (.40, .06), (.33, .06)], HI(d, 6 * 18, 12), start=180, warp=(lambda v: v * np.stack([1 + .05 * np.cos(6 * np.arctan2(v[:, 0], v[:, 2]))] * 1 + [np.ones(len(v))] + [1 + .05 * np.cos(6 * np.arctan2(v[:, 0], v[:, 2]))], 1)) if d else None).rot("x", 90).move(0, 0, -.08); neck = lathe([(.30, .55), (.47, .55), (.49, .59), (.47, .65), (.30, .65)], HI(d, 100, 14), start=180).rot("x", 90); return join(ring, neck)


NT = 4      # teeth of the zigzag on each half


def jaw(d):
    """Half of a bell. Its edge is a zigzag with round tips. Upper half; the hinge is the origin and it reaches along +z."""
    n, m = HI(d, 241, NT * 2 + 1), HI(d, 60, 3); a = np.linspace(-96, 96, n) * math.pi / 180; u = np.linspace(0, 1, n) * NT; tri = 1 - np.abs((u % 1) * 2 - 1); tri = np.where(u >= NT, 0, tri)
    if d: tri = .5 - .5 * np.cos(tri * math.pi) * 1.0; tri = np.minimum(tri * 1.12, 1 - .12 * (1 - tri))
    out, inn = [], []
    for j in range(m):
        s = j / (m - 1)
        for i in range(n): z = -.04 + s * (.52 + .14 * tri[i]); q = z / .52; r = .40 + .015 * math.sin(q * 5) + .13 * max(q, 0) ** 2; x, y = r * math.sin(a[i]), r * math.cos(a[i]) * .86; out.append((x, y, z)); h = .055 if s < 1 else .018; inn.append((x * (1 - h / r), y * (1 - h / r), z))
    N = n * m; f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)]; f = [q[::-1] for q in f] if False else f; f += [tuple(N + k for k in q[::-1]) for q in f]
    rim = [((m - 1) * n + i, (m - 1) * n + i + 1) for i in range(n - 1)]; back = [(i + 1, i) for i in range(n - 1)]; lft = [(j * n, (j + 1) * n) for j in range(m - 1)]; rgt = [((j + 1) * n + n - 1, j * n + n - 1) for j in range(m - 1)]; f += [(b, a_, N + a_, N + b) for a_, b in rim + back + lft + rgt]
    g = Geo(out + inn, f, [] if d else rim + back + lft + rgt + [(N + a_, N + b) for a_, b in rim])
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) + np.dot(g.v[q[0]], np.cross(g.v[q[2]], g.v[q[3]])) for q in g.f); g = g if vol > 0 else g.flip()
    return g


def maw(d):
    g = lathe([(0, .10), (.30, .14), (.40, .30)][::1], HI(d, 90, 14), start=180).rot("x", 90); 
    if normals(g)[0][2] < 0: g = g.flip()
    return paint(g, np.hypot(g.v[:, 0], g.v[:, 1]) / .40) if d else g


ER = .46


def eyeball(d):
    g = lathe([(ER * math.sin(t), ER * math.cos(t)) for t in np.linspace(1.9, 0, HI(d, 80, 9))[:-1]] + [(0, ER)], HI(d, 180, 20)).rot("x", 90)
    if d: q = g.v / ER; t = np.arccos(np.clip(q[:, 2], -1, 1)); shine = np.maximum(smoothstep(.17, .14, np.hypot(q[:, 0] + .22, q[:, 1] - .26)), .75 * smoothstep(.08, .065, np.hypot(q[:, 0] - .19, q[:, 1] + .21))); turn = np.arctan2(q[:, 1], q[:, 0]); paint(g, t, shine, turn)
    return g


def bezel(d): return lathe([(ER - .03, -.09), (ER + .07, -.08), (ER + .09, 0), (ER + .06, .06), (ER - .01, .07)], HI(d, 140, 16), start=180).rot("x", 90).move(0, 0, -.10)


def brow(d):
    path = spline([(-.52, -.04, .0), (-.26, .06, .08), (.12, .07, .08), (.44, 0, .02), (.62, .14, -.10)], HI(d, 90, 8)); n = len(path); return sweep(path, np.interp(np.linspace(0, 1, n), [0, .1, .5, .85, 1], [.02, .085, .10, .080, .03]), HI(d, 36, 6), up=(0, 1, 0), shape=lambda a: .72 + .28 * abs(math.sin(a)))


# ------------------------------------------------------------------ tail, tap, plasters, moss

NTAIL, LT = 6, 1.9


def tail(d):
    n, m = HI(d, 260, 13), HI(d, 60, 7); y = np.linspace(0, LT, n); g = lathe([(0, 0)] + [(.17 - .06 * t / LT, t + .001 * (i == 0)) for i, t in enumerate(y)] + [(0, LT + .01)], m, start=180)
    if d: s = g.v[:, 1]; ring = np.abs(np.sin(s * math.pi / .13)) ** .6; g = push(g, .016 * (ring - .8)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); paint(g, 1 - ring, np.exp(-((np.abs(a) - .62) / .14) ** 4), 0, 0)
    return g


def tail_skin(q): k = float(np.clip(q[1] / LT, 0, 1)) * (NTAIL - 1); i = min(int(k), NTAIL - 2); t = k - i; t = t * t * (3 - 2 * t); return [(f"t{i}", 1 - t), (f"t{i + 1}", t)]


SPEAR = 3.7


def spear(d):
    """Long and slim like a fishing float, a little bent near its foot as in the drawing. The tip is round."""
    y = np.linspace(0, SPEAR, HI(d, 300, 11)); r = np.interp(y / SPEAR, [0, .03, .10, .22, .55, .85, .97, 1], [.07, .11, .10, .15, .145, .085, .05, .045]); return lathe([(0, -.01)] + list(zip(r, y)) + [(0, SPEAR + .03)], HI(d, 70, 8), start=180)


def spear_brass(d):
    tip = ball(.105, HI(d, 40, 8), HI(d, 26, 5)).move(0, SPEAR + .04, 0); foot = lathe([(.08, -.10), (.17, -.08), (.19, .02), (.16, .12), (.09, .14)], HI(d, 60, 9), start=180); return join(tip, foot)


def tap(d):
    """The red wheel. It turns around +z."""
    n, m = HI(d, 200, 20), HI(d, 40, 5); a = np.arange(n) / n * TAU; r = .27 + .035 * np.cos(a * 5); v, f = [], []
    for i in range(n):
        for j in range(m): b = j / m * TAU; rr = r[i] + .062 * math.cos(b); v.append((rr * math.sin(a[i]), rr * math.cos(a[i]), .062 * math.sin(b)))
    f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)]; g = Geo(v, f, [(i * m, ((i + 1) % n) * m) for i in range(n)] + [(j, (j + 1) % m) for j in range(m)]); vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f); g = g if vol > 0 else g.flip()
    bars = [sweep([(0, 0, 0), (.13 * math.sin(k * TAU / 3), .13 * math.cos(k * TAU / 3), .0), (.26 * math.sin(k * TAU / 3), .26 * math.cos(k * TAU / 3), 0)] if d else [(0, 0, 0), (.26 * math.sin(k * TAU / 3), .26 * math.cos(k * TAU / 3), 0)], .042, HI(d, 20, 4)) for k in range(3)]; return join(g, *bars)


def stem(d): return lathe(fillet([(0, -.24), (.17, -.24), (.17, -.12), (.075, -.09), (.075, .05), (.10, .06), (.10, .10), (0, .12)], .015, 3) if d else [(.17, -.24), (.17, -.12), (.075, -.09), (.08, .10), (0, .12)], HI(d, 60, 9), start=180).rot("x", 90)


def plaster(d):
    """Two crossed strips on a round hose. The middle of the hose is the origin, the front is +z."""
    out = []
    for s in (-1, 1):
        n, m = HI(d, 80, 5), HI(d, 24, 1); v, f = [], []; R = 1.0
        for k in range(2):
            for i in range(n + 1):
                for j in range(m + 1): x = (i / n * 2 - 1) * .46; y = (j / m * 2 - 1) * .13 * (1 if not d else (1 - .25 * max(0, abs(i / n * 2 - 1) - .8) / .2 * abs(j / m * 2 - 1))); c, t = math.cos(s * .75), math.sin(s * .75); X, Y = x * c - y * t, x * t + y * c; A = X / .40; h = .40 + (.03 if s > 0 else .015) + (.035 if k == 0 else -.02); v.append((h * math.sin(A), Y, h * math.cos(A)))
        M = m + 1; N = (n + 1) * M; f = [(i * M + j, (i + 1) * M + j, (i + 1) * M + j + 1, i * M + j + 1) for i in range(n) for j in range(m)]; f += [tuple(N + q for q in p[::-1]) for p in f]
        ed = [(j + 1, j) for j in range(m)] + [(n * M + j, n * M + j + 1) for j in range(m)] + [(i * M, (i + 1) * M) for i in range(n)] + [((i + 1) * M + m, i * M + m) for i in range(n)]; f += [(b, a, N + a, N + b) for a, b in ed]; g = Geo(v, f, [] if d else ed)
        vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f); g = g if vol > 0 else g.flip(); out.append(g)
    return join(*out)


def moss(d):
    n, m = HI(d, 200, 18), HI(d, 60, 5); t = np.linspace(math.pi, 0, m + 1); g = lathe([(math.sin(a) if 0 < i < m else 0, math.cos(a)) for i, a in enumerate(t)], n, start=180); v = g.v * [1.75, .30, 1.35]; low = v[:, 1] < 0; v[low, 1] *= 1.9; a = np.arctan2(v[:, 0], v[:, 2]); v[:, [0, 2]] *= (1 + .07 * np.sin(a * 3 + 1) + .04 * np.sin(a * 7))[:, None]; v[:, 1] -= .10; g = Geo(v, g.f, g.seams)
    if d: g = push(g, .05 * fbm(g.v, 3.2, 3) + .035 * np.abs(noise(g.v, 11)) + .012 * noise(g.v, 30)); paint(g, smoothstep(-.10, -.40, g.v[:, 1]))
    return g


def clover(d):
    """Three leaves on a short stem, flat cards that are a little hollow."""
    out = []
    for k in range(3):
        n = HI(d, 60, 7); a = np.linspace(0, TAU, n, endpoint=False); rim = np.stack([.20 * np.sin(a) * (1 + .12 * np.cos(2 * a)), .20 + .17 * np.cos(a) - .05 * np.exp(-(np.sin(a / 2 ) / .25) ** 2), .05 * np.cos(2 * a) + .03], 1); v = np.concatenate([rim, [[0, .20, 0]], rim * [1, 1, 1] - [0, 0, .03], [[0, .20, -.03]]]); f = [(n, (i + 1) % n, i) for i in range(n)] + [(2 * n + 1, n + 1 + i, n + 1 + (i + 1) % n) for i in range(n)] + [(i, (i + 1) % n, n + 1 + (i + 1) % n, n + 1 + i) for i in range(n)]; g = Geo(v, f, [] if d else [(i, (i + 1) % n) for i in range(n)])
        vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f); g = g if vol > 0 else g.flip(); 
        if d: paint(g, np.r_[np.ones(n), 0, np.ones(n), 0], np.zeros(2 * n + 2) + .0)
        out.append(moved(g, lambda q: q.rot("z", k * 120)))
    return both(*out) if d else join(*out)


# ------------------------------------------------------------------ surfaces

def surfaces():
    s = flags(Surface("rubber"), kind=.25, phase=lambda q: float(np.clip(q[1] / 4, 0, 1))); g, ln, pa, dirt = (tint(s, i) for i in range(4)); n = s.noise(2.4, 5); fine = s.noise(34, 3); c = s.mix(s.ramp(n, .3, .7), "#e8610f", "#ff8a1f"); c = s.mix(s.mul(s.ramp(s.noise(5, 5), .55, .75), s.mul(s.inv(g), .55)), c, "#ffb566"); c = s.mix(s.mul(s.ramp(g, .35, .95), .85), c, "#8e2f0a"); c = s.mix(s.mul(ln, s.mul(s.inv(s.mul(g, .6)), s.ramp(s.noise(7, 4), .20, .36))), c, "#fff1cf"); blue = s.mix(s.ramp(s.noise(6, 3), .3, .7), "#2a6fc0", "#4f9be8"); c = s.mix(s.math("MINIMUM", pa, 1.0), c, "#f7e4b4"); c = s.mix(s.math("SUBTRACT", pa, 1.0, True), c, blue); c = s.mix(s.mul(dirt, s.mul(s.ramp(s.noise(4, 4), .35, .65), .7)), c, "#5f6b26"); s.finish(c, s.add(.50, s.mul(fine, .2)), s.add(s.mul(fine, .3), s.noise(9, 3)), .2, .008)
    p = mats.steel("brass", "#e0a53c", .32, (4, 5, 4), "#6a3f16", scale=4); flags(p, metal=.8); p = mats.steel("nozzle", "#e8ac3e", .30, (4, 5, 4), "#7a4a18", scale=3); flags(p, metal=.72)
    s = flags(Surface("maw"), kind=.8); s.finish(s.mix(tint(s, 0), "#2a0d18", "#6a1f1c"), .5)
    s = flags(Surface("eye")); t = tint(s, 0); a = tint(s, 1); turn = tint(s, 2); c = s.mix(s.ramp(t, 1.6, .9), "#c9cfc0", "#fffdf0"); tick = s.mul(s.ramp(s.math("ABSOLUTE", s.math("SINE", s.mul(turn, 6.0))), .22, .12), s.mul(s.ramp(t, .90, .92), s.ramp(t, 1.12, 1.10))); c = s.mix(tick, c, "#4a3a34"); iris = s.ramp(t, .74, .715); rays = s.ramp(s.math("SINE", s.mul(turn, 25.0)), -1, 1); c = s.mix(iris, c, s.mix(s.ramp(t, .36, .70), s.mix(s.mul(rays, .5), "#3fd6a8", "#b8ffe0"), "#0b6b66")); c = s.mix(s.mul(iris, s.ramp(t, .65, .71)), c, "#073a40"); c = s.mix(s.ramp(t, .42, .395), c, "#0a0c14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("lid"), metal=.55); r = tint(s, 0); lip = tint(s, 1); n = s.noise(4, 4, s.stretch(6, 1, 6)); c = s.mix(s.ramp(n, .3, .7), "#c9822a", "#efb54c"); c = s.mix(s.mul(lip, .9), c, "#5a2f12"); c = s.mix(s.mul(s.inv(r), .25), c, "#8a5420"); s.finish(c, .40, n, .15, .005); p = mats.plain("inside", "#5a2f12", .7); flags(p)
    p = mats.enamel("red", "#d32a22", rough=.30, wear=.6, scale=3); flags(p, metal=0)
    s = flags(Surface("float")); y = s.axis(1); c = s.mix(s.ramp(s.noise(4, 4), .3, .7), "#efe4c8", "#fffaf0"); bands = 0
    for lo, hi in ((.62, .95), (1.30, 1.42), (2.45, 2.75), (3.25, 3.66)): c = s.mix(s.mul(s.ramp(y, lo - .008, lo + .008), s.ramp(y, hi + .008, hi - .008)), c, "#e23b22")
    c = s.mix(s.mul(s.ramp(s.noise(9, 5), .62, .72), .5), c, "#8a7a5e"); s.finish(c, .35, s.noise(6, 3), .1, .004)
    s = flags(Surface("strip")); n = s.noise(26, 2); dots = s.ramp(s.cells(14), .16, .10); c = s.mix(dots, s.mix(s.ramp(s.noise(4, 3), .3, .7), "#f2cfa4", "#ffe6c4"), "#c98f62"); s.finish(c, .85, n, .2, .006)
    s = flags(Surface("moss"), kind=.5); n = s.noise(5, 5); f = s.noise(26, 3); c = s.mix(s.ramp(n, .3, .7), "#2f5a1e", "#6f9a34"); c = s.mix(s.mul(s.ramp(f, .5, .7), .6), c, "#a8c84e"); c = s.mix(tint(s, 0), c, s.mix(s.ramp(n, .3, .7), "#3a2718", "#6b4a2c")); s.finish(c, .95, s.add(f, n), .5, .03)
    s = flags(Surface("leaf"), kind=.5); e = tint(s, 0); n = s.noise(12, 3); c = s.mix(s.ramp(n, .3, .7), "#4b9a36", "#73c04a"); c = s.mix(s.mul(s.ramp(e, .25, .45), s.ramp(e, .70, .52)), c, "#c9eaa0"); s.finish(c, .6, n, .2, .006)


# ------------------------------------------------------------------ all together

EYE = (0, .58, .12); JAW = (0, 0, .62); BELLY = (-.02, .74, .93); LEAVES = ((-1.25, .12, .72, 30, .95), (1.10, .10, .86, -25, 1.1), (1.42, .10, .10, 10, .8))


def turned(g, yaw, pitch, at):
    """The head as in the drawing, for the pictures: it looks to the left and a little down."""
    return moved(g, lambda q: q.rot("x", pitch).rot("y", yaw).move(*at))


def build():
    st = Soft("hose", 1024, ao=.24, margin=.0035); surfaces(); bone("body", (0, 0, 0))
    a = spline(BASE, 200); at = [a[int(round(i * 199 / (NB - 1)))] for i in range(NB)] + list(hermite(a[-1], T0, HEAD, T1, np.linspace(0, 1, NN)))[1:]; [bone(f"b{i}", p) for i, p in enumerate(at)]
    st.model("body"); hb, lb = body(True), body(False); st.add(hb, "rubber", body_skin, lb, .10, 1.2)
    yaw, pitch = -62, 22; X = 5.0
    def part(name, k, own, *items):
        """items: high shape, surface, light shape, cage, density. In the pictures every part stands in its place, for the bake they lie side by side."""
        if LOOK:
            st.model(name)
            for h, mat, l, cage, dens in items: st.hi(own(h), mat)
        else:
            st.model(name, (k, 0, 0))
            for h, mat, l, cage, dens in items: st.add(h, mat, name if not callable(items_skin.get(name)) else items_skin[name], l, cage, dens)
    items_skin = {"tail": tail_skin}; h = lambda off=(0, 0, 0), rx=0, rz=0: (lambda g: turned(moved(g, lambda q: q.rot("x", rx).rot("z", rz).move(*off)), yaw, pitch, HEAD))
    for n in ("head", "jawU", "jawD", "eye", "bezel", "lidU", "lidD", "brow", "tap", "spear", "patchA", "patchB", "moss"): bone(n, (0, 0, 0))
    for i in range(NTAIL): bone(f"t{i}", (0, i * LT / (NTAIL - 1), 0))
    part("head", X, h(), (skull(True), "rubber", skull(False), .04, 1.0), (collar(True), "brass", collar(False), .03, .8), (maw(True).move(0, 0, .45) if False else moved(maw(True), lambda q: q.move(0, 0, .50)), "maw", maw(False).move(0, 0, .50), .02, .6))
    up = lambda g: turned(moved(g, lambda q: q.rot("x", 4).move(*JAW)), yaw, pitch, HEAD); dn = lambda g: turned(moved(g, lambda q: q.rot("z", 180).rot("x", 14).move(*JAW)), yaw, pitch, HEAD)
    part("jawU", X + 2, up, (jaw(True), "nozzle", jaw(False), .03, 1.0)); 
    if LOOK: st.model("jawD"); st.hi(dn(jaw(True)), "nozzle")
    else: COPIES["jawU"] = [({"jawU": "jawD"}, lambda v, n: (v * [-1, -1, 1], n * [-1, -1, 1], False))]
    eye = lambda rx=0, rz=0: (lambda g: moved(g, lambda q: q.rot("x", rx).rot("z", rz).rot("y", -22).move(HEAD[0] - .10, HEAD[1] + EYE[1], HEAD[2] + EYE[2])))
    part("eye", X + 4, eye(), (eyeball(True), "eye", eyeball(False), .02, 1.3)); part("bezel", X + 6, eye(), (bezel(True), "brass", bezel(False), .02, .8)); part("lidU", X + 8, eye(-22, 8), (lid(ER + .035, True, True), "lid", lid(ER + .035, True, False), .05, .8)); part("lidD", X + 10, eye(24), (lid(ER + .035, False, True), "lid", lid(ER + .035, False, False), .05, .6))
    part("brow", X + 12, lambda g: eye()(moved(g, lambda q: q.rot("z", -10).move(0, .56, .16))), (brow(True), "red", brow(False), .03, .9)); part("tap", X + 14, lambda g: moved(g, lambda q: q.rot("x", 8).move(*BELLY)), (tap(True), "red", tap(False), .03, .8), (stem(True), "brass", stem(False), .03, .6))
    part("spear", X + 16, lambda g: moved(g, lambda q: q.rot("z", -3).move(1.62, 2.02, -.45)), (spear(True), "float", spear(False), .03, .9), (spear_brass(True), "brass", spear_brass(False), .03, .7))
    lay = spline([(.88, 1.30, -.34), (1.02, 1.72, -.44), (1.50, 1.50, -.50), (1.62, 2.02, -.45)], 100)
    if LOOK: st.model("tail"); g = sweep(lay, np.linspace(.17, .11, 100), 40); st.hi(paint(g, 0), "rubber")
    else: part("tail", X + 18, None, (tail(True), "rubber", tail(False), .04, .8))
    if not LOOK: part("patchA", X + 20, None, (plaster(True), "strip", plaster(False), .03, .7)); COPIES["patchA"] = [({"patchA": "patchB"}, lambda v, n: (v, n, False))]
    part("moss", X + 23, lambda g: g, (moss(True), "moss", moss(False), .12, .45))
    for i, (x, y, z, r, s) in enumerate(LEAVES): f = lambda q: q.scale(s).rot("x", -62).rot("y", r).move(x, y, z); st.model("moss" if LOOK else f"leaf{i}", (0, 0, 0) if LOOK else (X + 27 + i * 2, 0, 0)); st.add(moved(clover(True), f), "leaf", "moss", clover(False).warp(lambda v: f(Geo(v, [])).v) if False else f(clover(False)), .03, .5)
    return st, at


# How much of each surface or model stays on weak devices.
LESS = {"rubber": .70, "nozzle": 1, "eye": .8, "lid": .6, "brass": .55, "red": .7, "float": .9, "moss": .8, "strip": 1, "leaf": .7}

if __name__ == "__main__":
    st, at = build(); say("light triangles before copies", sum(p.geo.tris() for p in st.los), "joints", len(BONES)); f = f"{OUT}/hose"; V = [(0, 3), (34, 8), (-60, 4), (180, 6), (-8, 2, (0, 3.5, 0), 3.0), (-60, 6, (-.3, 3.5, 0), 3.0), (0, 8, (0, 1.0, 0), 3.4), (20, 4, (.4, 2.2, 0), 3.6)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(.3, 3.0, 0), clay=True, samples=16, span=6.8, size=600)
    if "color" in DO: st.picture(f + "-color.png", V, target=(.3, 3.0, 0), samples=30, span=6.8, size=700)
    if "bake" in DO:
        extra = {"line": {"base": np.round(BASE, 4).tolist(), "nb": NB, "nn": NN, "head": HEAD.tolist(), "t0": T0.tolist(), "t1": T1.tolist()}}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "hose", st.light, extra=extra); save(st, "hose-s", lighter(st, LESS), pictures=False, extra=extra)
