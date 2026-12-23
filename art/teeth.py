"""Boss 5: a huge set of wind-up teeth. Hungry, and very happy about everything it can bite.
    python art/teeth.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: to bite something, anything. Flaw: when it has bitten, it hangs open and has to breathe.
Checklist, written before the first shape
 1. Black outline: a wide box, a little higher on the right, with an arrow on top (right of the middle) and a curly tail below like a 5.
 2. Closed it is 3.2 m tall and 4.6 m wide. Open it is 5.4 m tall. The box is deep and has round corners.
 3. Two rows of big square teeth, six in front. Each one is a little different and has its own joint, so it can wobble and clack.
 4. Ivory with a warm root and a shiny glaze. The tips are round. Nothing is sharp.
 5. The gums are red enamel, a toy and not flesh: chipped to the brass at the edges, with one gold line. They curve up over every tooth.
 6. The arrow is the wind-up key: polished brass, with a hole in the middle.
 7. The tail is a real spring of steel wire with a red rubber ball at the end.
 8. No eyes and no nose. The eyebrows are two brass levers with cream knobs.
 9. Inside: folded dark blue bellows with small gold stars, and two brass gears. No tongue, no throat.
10. Extra things that come later: a stone that keeps it open, and a huge toothbrush.
11. Brightest: the teeth. Darkest: the bellows.
"""
from boss import *

W, D, Z0, POW = 2.30, 1.54, -.20, 3.0       # half width, half depth, middle, and how square the box is
RING, PLACES, ROW = .835, 18, 10            # the teeth stand on a smaller ring with 18 places. Ten of them have a tooth.
LIP, TOP, ROOF = .86, 1.60, 1.12            # height of the gum line, of the top, and of the ceiling inside


def around(scale=1.0, n=7200):
    """The square ring: positions, and the distance along it from the middle of the front, counted in teeth."""
    a = np.linspace(-math.pi, math.pi, n + 1); s, c = np.sin(a), np.cos(a); r = (np.abs(s) ** POW + np.abs(c) ** POW) ** (-1 / POW); p = np.stack([s * r * W * scale, c * r * D * scale + Z0], 1); l = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; return a, p, (l / l[-1] - .5) * PLACES


A_, P_, U_ = around(RING)


def ring_angle(u): return np.interp(u, U_, A_)


def seat(i):
    """Where tooth i of a row stands: x, z, and its turn around y."""
    u = i - (ROW - 1) / 2; p = np.array([np.interp(u, U_, P_[:, k]) for k in (0, 1)]); q = np.array([np.interp(u + .05, U_, P_[:, k]) for k in (0, 1)]) - np.array([np.interp(u - .05, U_, P_[:, k]) for k in (0, 1)]); return p[0], p[1], math.atan2(-q[1], q[0])


def wrap(v, u):
    """A turned shape becomes the square box. The points sit in equal steps between the teeth."""
    r = np.hypot(v[:, 0], v[:, 2]); a = ring_angle(u); s, c = np.sin(a), np.cos(a); k = (np.abs(s) ** POW + np.abs(c) ** POW) ** (-1 / POW); return np.stack([r * s * k * W, v[:, 1], r * c * k * D + Z0], 1)


def turn_of(v): return np.arctan2(v[:, 0], v[:, 2]) / TAU * PLACES


def gum(d):
    """The upper half. The lower one is its mirror image."""
    inside = [(.0, ROOF), (.60, ROOF), (.70, ROOF - .04), (.73, LIP + .06)]; lip = [(.76, LIP - .02), (.86, LIP - .06), (.955, LIP - .02), (.99, LIP + .08)]; out = [(1.0, LIP + .28), (.985, TOP - .20), (.90, TOP - .05), (.70, TOP), (0, TOP + .02)]
    prof = np.array(inside + lip + out)
    if d: prof = np.concatenate([prof[:1], spline([tuple(p) + (0,) for p in prof[1:-1]], 110)[:, :2], prof[-1:]])
    g = lathe(prof, PLACES * HI(d, 44, 3), start=180); v = g.v; u = turn_of(v); r = np.hypot(v[:, 0], v[:, 2]); y = v[:, 1]; has = smoothstep(ROW / 2 + .4, ROW / 2 - .1, np.abs(u)); wave = np.cos((u + .5 * ((ROW + 1) % 2)) * TAU); low = smoothstep(LIP + .55, LIP + .02, y) * smoothstep(.70, .80, r); y2 = y + has * low * (.062 * wave + .015); bulge = has * smoothstep(.90, .97, r) * np.exp(-((y - LIP - .20) / .17) ** 2) * (.018 + .030 * wave)
    v2 = v.copy(); v2[:, 1] = y2; v2[:, [0, 2]] *= (1 + bulge / np.maximum(r, .1))[:, None]; g = Geo(wrap(v2, u), g.f, g.seams); KEEP.append(g)
    if d: line = np.exp(-((y - (TOP - .27)) / .020) ** 4) * smoothstep(.9, .94, r); under = smoothstep(.80, .74, r) * smoothstep(TOP - .2, LIP, y); edge = np.exp(-((y - LIP) / .05) ** 2) * smoothstep(.85, .95, r); return paint(g, line, under, edge)
    return g


def tooth(d):
    """The origin is the gum line, it hangs down, and the front is +z. Square, with round edges."""
    n = HI(d, 120, 12); a = (np.arange(n) + .5) / n * TAU; p = 5.0; prof = [(0, .18), (.70, .18), (.84, .02), (.97, -.35), (1.0, -.66), (.93, -.82), (.72, -.875), (0, -.885)] if not d else [(0, .18)] + [tuple(q[:2]) for q in spline([(.70, .18, 0), (.82, .04, 0), (.93, -.20, 0), (1.0, -.50, 0), (1.0, -.70, 0), (.93, -.82, 0), (.74, -.875, 0), (.30, -.885, 0)], 70)] + [(0, -.885)]
    def shape(v): r = np.hypot(v[:, 0], v[:, 2]); q = np.arctan2(v[:, 0], v[:, 2]); s, c = np.sin(q), np.cos(q); k = (np.abs(s) ** p + np.abs(c) ** p) ** (-1 / p); return np.stack([r * s * k * .312, v[:, 1], r * c * k * .20], 1)
    g = lathe(prof, n, start=180 + 180 / n, warp=shape)
    if d: y = g.v[:, 1]; g = push(g, -.005 * np.exp(-((np.abs(g.v[:, 0]) - .10) / .035) ** 2) * smoothstep(-.1, -.4, y) * (g.v[:, 2] > .1)); return paint(g, smoothstep(-.42, .02, y), smoothstep(-.80, -.88, y))
    return g


def loop(path, r, m, flat=1.0):
    """A closed ring of wire along a path in the plane of the picture."""
    p = np.asarray(path, float); n = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; w = np.stack([t[:, 1], -t[:, 0], t[:, 2] * 0], 1); b = np.arange(m) / m * TAU; v = np.concatenate([q + r * (np.cos(b)[:, None] * k + np.sin(b)[:, None] * np.array([0, 0, flat])) for q, k in zip(p, w)]); f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)]; return outward(Geo(v, f, [(i * m, ((i + 1) % n) * m) for i in range(n)] + [(j, (j + 1) % m) for j in range(m)]))


def outward(g): vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) + (np.dot(g.v[q[0]], np.cross(g.v[q[2]], g.v[q[3]])) if len(q) > 3 else 0) for q in g.f); return g if vol > 0 else g.flip()


def key(d):
    """An arrow, as in the drawing. The key turns around y."""
    head = [(0, 1.62), (.66, .86), (.52, .74), (.0, .98), (-.52, .74), (-.66, .86)]; path = fillet(head, .09, HI(d, 8, 2), closed=True); path = [(x, y, 0) for x, y in path]
    if d: p = np.array(path + path[:1]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; at = np.linspace(0, s[-1], 260, endpoint=False); path = np.stack([np.interp(at, s, p[:, k]) for k in range(3)], 1)
    stem = lathe([(0, -.12), (.13, -.12), (.13, .02), (.095, .06), (.085, .80), (.10, 1.04), (0, 1.06)], HI(d, 60, 8), start=180); collar = lathe([(.0, -.10), (.34, -.10), (.36, -.03), (.30, .05), (.20, .08), (.13, .15), (0, .16)], HI(d, 100, 14), start=180)
    return join(loop(path, .105, HI(d, 32, 6), .85), stem, collar)


def brow(d):
    """A lever that turns around a screw in its middle. The knob is outside (the left one of the picture)."""
    path = spline([(-.62, -.05, .02), (-.30, .05, .04), (.06, .07, .04), (.46, -.02, 0)], HI(d, 80, 6)); return join(sweep(path, np.interp(np.linspace(0, 1, len(path)), [0, .2, .55, 1], [.055, .10, .115, .06]), HI(d, 36, 6), up=(0, 1, 0)), lathe([(0, -.12), (.10, -.12), (.10, .13), (.07, .17), (0, .18)], HI(d, 40, 7), start=180).rot("x", 90))


def knob(d): return ball(.135, HI(d, 60, 9), HI(d, 40, 6)).move(-.68, -.05, .02)


TAIL, LONG, TURNS = 9, 2.7, 12


def spring(d):
    n = HI(d, TURNS * 60, TURNS * 10); t = np.linspace(0, 1, n); a = t * TURNS * TAU; r = .205 - .05 * t; path = np.stack([r * np.sin(a), .06 + t * (LONG - .12), r * np.cos(a)], 1); return sweep(path, .056, HI(d, 20, 5), up=(0, 1, 0))


def tail_skin(q): k = float(np.clip(q[1] / LONG, 0, 1)) * (TAIL - 1); i = min(int(k), TAIL - 2); t = k - i; t = t * t * (3 - 2 * t); return [(f"s{i}", 1 - t), (f"s{i + 1}", t)]


def tail_ball(d): return ball(.20, HI(d, 80, 12), HI(d, 50, 8)).move(0, LONG + .08, 0)
def tail_cup(d): return lathe([(0, -.14), (.27, -.14), (.30, -.02), (.27, .10), (.16, .12), (0, .10)], HI(d, 80, 12), start=180)


def bellows(d):
    """Folded cloth between the two halves, behind the teeth. The upper points follow the upper half, so it unfolds."""
    n, m = HI(d, 260, 20), HI(d, 160, 5); u = np.linspace(ROW / 2 - .1, PLACES - ROW / 2 + .1, n); y = np.linspace(-ROOF - .04, ROOF + .04, m); a = ring_angle((u + PLACES / 2) % PLACES - PLACES / 2); s, c = np.sin(a), np.cos(a); k = (np.abs(s) ** POW + np.abs(c) ** POW) ** (-1 / POW); fold = np.abs(np.sin(y / ROOF * math.pi * 3.0)) if d else y * 0 + .5; v = np.concatenate([np.stack([s * k * W * (.70 + .045 * fo), s * 0 + yy, c * k * D * (.70 + .045 * fo) + Z0], 1) for yy, fo in zip(y, fold)]); f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)]; g = Geo(v, f, [] if d else [(i, i + 1) for i in range(n - 1)])
    i = f[len(f) // 2]; no = np.cross(g.v[i[1]] - g.v[i[0]], g.v[i[2]] - g.v[i[0]]); g = g if no[2] > 0 else g.flip(); return paint(g, 1 - np.repeat(fold, n)) if d else g


def bellows_skin(q): t = float(np.clip((q[1] / ROOF + 1) / 2, 0, 1)); return [("jawU", t), ("jawD", 1 - t)]


def gear(d):
    n = 9; k = HI(d, 14, 4); a = np.arange(n * k) / (n * k) * TAU; w = np.cos(a * n); r = .52 + .075 * (np.clip(w * 2.2, -1, 1) if d else np.sign(np.round(w, 3) + .3)); ring = np.stack([r * np.sin(a), r * np.cos(a)], 1); g = prism([tuple(q) for q in ring], .16); hub = lathe([(0, .0), (.20, .0), (.20, .16), (.13, .21), (0, .22)], HI(d, 50, 9), start=180).rot("x", 90); return join(outward(g), hub)


def stone(d):
    g = ball(.78, HI(d, 160, 14), HI(d, 100, 9)); v = g.v * [1.12, .92, .82]; v = v * (1 + .10 * fbm(v, 1.3, 2, seed=4))[:, None]; g = Geo(v, g.f, g.seams)
    if d: g = push(g, .05 * fbm(g.v, 3, 4) + .012 * noise(g.v, 14)); return paint(g, smoothstep(.15, .50, g.v[:, 1] + .12 * noise(g.v, 4)))
    return g


def brush_handle(d):
    """The bristles look to -z. The head is at the origin, the handle goes to +x."""
    path = spline([(-.72, 0, 0), (-.30, 0, 0), (.55, 0, 0), (1.25, .03, .05), (2.1, -.02, .16), (3.2, .02, .12), (4.4, 0, 0)], HI(d, 160, 13)); s = np.linspace(0, 1, len(path)); return sweep(path, np.interp(s, [0, .04, .16, .25, .33, .5, .8, .97, 1], [.12, .30, .33, .29, .14, .20, .23, .19, .08]), HI(d, 40, 8), up=(0, 1, 0), shape=lambda a: .55 + .45 * abs(math.cos(a)))


def bristles(d):
    n = HI(d, 9 * 14, 12); out = lathe([(0, 0), (.97, 0), (1.0, .42), (.92, .50), (0, .50)] if not d else [(0, 0), (.97, 0), (1.0, .20), (1.0, .42), (.92, .50), (0, .50)], n, start=180, warp=lambda v: (lambda q, r: np.stack([r * np.sin(q) * (np.abs(np.sin(q)) ** 4 + np.abs(np.cos(q)) ** 4) ** -.25 * .62, v[:, 1], r * np.cos(q) * (np.abs(np.sin(q)) ** 4 + np.abs(np.cos(q)) ** 4) ** -.25 * .27], 1))(np.arctan2(v[:, 0], v[:, 2]), np.hypot(v[:, 0], v[:, 2]))).rot("x", -90).move(0, 0, -.10)
    if d: return paint(out, 0)
    for k in (0, 2): out.seams = list(out.seams) + [(1 + k * n + i, 1 + k * n + (i + 1) % n) for i in range(n)]
    return out


# ------------------------------------------------------------------ surfaces

def surfaces():
    s = flags(Surface("ivory"), kind=.25, phase=lambda q: (int(round((q[0] - 20) / 2)) + .5) / (2 * ROW)); root, tip = tint(s, 0), tint(s, 1); n = s.noise(2.6, 4); c = s.mix(s.ramp(n, .3, .7), "#f4ead0", "#fffaf0"); c = s.mix(s.mul(s.ramp(root, .25, 1.0), .75), c, "#d99a52"); c = s.mix(s.mul(s.ramp(s.noise(7, 6, s.stretch(5, .7, 5)), .60, .72), .30), c, "#c9a870"); c = s.mix(s.mul(tip, .5), c, "#f6e3bb"); s.finish(c, s.add(.12, s.mul(n, .10)), n, .10, .004)
    s = flags(Surface("gum"), kind=0); ln, under, lip = (tint(s, i) for i in range(3)); e = s.edge(.05); n = s.noise(7, 6, rough=.7); big = s.noise(1.6, 4); c = s.mix(s.ramp(big, .3, .7), "#c01c2a", "#e0343a"); c = s.mix(s.mul(s.ramp(s.noise(5, 3, s.stretch(3, .4, 3)), .55, .8), .35), c, "#7a0f22"); chip = s.ramp(s.add(s.mul(e, .55), s.add(s.mul(lip, .16), s.mul(s.sub(n, .5), 1.2))), .60, .64); c = s.mix(s.mul(ln, s.ramp(n, .36, .44)), c, "#ffc94a"); c = s.mix(chip, c, "#c98f3c"); c = s.mix(under, c, "#1b2458"); s.finish(c, s.add(.22, s.mul(chip, .20)), s.sub(s.mul(n, .1), s.mul(chip, .5)), .25, .008)
    p = mats.steel("brass", "#e8ae42", .28, (4, 5, 4), "#6a3f16", scale=3); flags(p, metal=.8); p = mats.steel("works", "#e8ae42", .34, (4, 5, 4), "#6a3f16", scale=5); flags(p, metal=.6, kind=.8); p = mats.plain("wire", "#e6eefb", .30); flags(p, metal=.25)
    p = mats.enamel("red", "#d32a22", rough=.32, wear=.5, scale=3); flags(p); p = mats.plain("cream", "#fff0d0", .28); flags(p)
    s = flags(Surface("cloth"), kind=.8); deep = tint(s, 0); n = s.noise(3, 4); c = s.mix(s.ramp(n, .3, .7), "#1a2760", "#2c4192"); star = s.ramp(s.cells(4.2), .17, .13); c = s.mix(star, c, "#ffd257"); c = s.mix(s.mul(deep, .7), c, "#0b1030"); s.finish(c, .85, s.noise(30, 2), .2, .006)
    s = flags(Surface("stone"), kind=.5); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#8a6248", "#c99a6c"); g = s.mix(s.ramp(s.noise(9, 4), .3, .7), "#4f8a30", "#8fc04a"); c = s.mix(tint(s, 0), c, g); s.finish(c, .9, n, .4, .02)
    s = flags(Surface("handle"), kind=.5); x = s.axis(0); c = s.mix(s.ramp(s.noise(3, 3), .3, .7), "#17a7b8", "#2cc6cf"); c = s.mix(s.mul(s.ramp(x, 1.9, 1.95), s.ramp(x, 3.75, 3.70)), c, "#fff3d6"); s.finish(c, .28, s.noise(8, 3), .08, .003)
    s = flags(Surface("bristle"), kind=.5); y = s.axis(0); st = s.math("SINE", s.mul(y, 42)); c = s.mix(s.ramp(s.math("ABSOLUTE", y), .22, .26), "#58c8ff", "#ffffff"); c = s.mix(s.mul(s.ramp(st, .2, -.6), .30), c, "#8aa7c0"); s.finish(c, .8, st, .12, .006)


# ------------------------------------------------------------------ all together

SEATS = [seat(i) for i in range(ROW)]; KEY = (.42, TOP + .02, -.10); BROWS = (1.02, TOP + .10, .92); GEARS = [(-.42, .10, -.72, 1.0), (.46, -.28, -.66, .74)]; CURL = [(.12, -1.60, 0), (.02, -2.02, .10), (.22, -2.34, .16), (.72, -2.30, .16), (1.10, -2.56, .10), (1.12, -3.00, .02), (.78, -3.26, 0), (.42, -3.22, 0)]
ODD = np.random.RandomState(5).uniform(-1, 1, (2 * ROW, 3))      # every tooth is a little different


def build():
    st = Soft("teeth", 1024, ao=.30, margin=.0035); surfaces()
    for n in ("body", "jawU", "jawD", "key", "browL", "browR", "gearA", "gearB", "stone", "brush"): bone(n, (0, 0, 0))
    for i in range(2 * ROW): bone(f"o{i}", (20 + 2 * i, 0, 0))
    for i in range(TAIL): bone(f"s{i}", (0, i * LONG / (TAIL - 1), 0))
    tilt = lambda g: moved(g, lambda q: q.rot("z", 8)); turn = lambda g: moved(g, lambda q: q.scale(1, -1, 1).flip())
    if LOOK:
        put = lambda name, g, mat: (st.model(name), st.hi(tilt(g), mat)); g = gum(True); put("a", g, "gum"); put("b", turn(g), "gum"); put("c", bellows(True), "cloth"); put("key", key(True).rot("y", 12).move(*KEY), "brass")
        for i, (x, z, a) in enumerate(SEATS):
            for j in (0, 1):
                o = ODD[i + j * ROW]; put(f"t{i}{j}", moved(tooth(True), lambda q: q.scale(1 + .05 * o[0], 1, 1).rot("z", 2.2 * o[1] + 180 * j).rot("y", math.degrees(a)).move(x, LIP * (1 - 2 * j), z)), "ivory")
        for side in (-1, 1):
            for g, mat in ((brow(True), "brass"), (knob(True), "cream")): h = g.rot("z", -12); h = h if side < 0 else h.scale(-1, 1, 1).flip(); put(f"w{side}", h.move(side * BROWS[0], BROWS[1], BROWS[2]), mat)
        lay = spline(CURL, 700); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(lay, axis=0), axis=1))]; a = np.linspace(0, 1, 700) * 15 * TAU; t = np.gradient(lay, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; e1 = np.cross(t, [0, 0, 1]); e2 = np.cross(t, e1); put("tail", sweep(lay + (e1 * np.cos(a)[:, None] + e2 * np.sin(a)[:, None]) * (.205 - .05 * np.linspace(0, 1, 700))[:, None], .05, 14), "wire"); put("ball", ball(.20, 50, 30).move(*CURL[-1]), "red"); return st
    part = lambda name, x, *items: (st.model(name, (x, 0, 0)), [st.add(h, mat, skin or name, l, cage, dens) for h, mat, l, cage, dens, skin in items])
    part("jawU", 0, (gum(True), "gum", gum(False), .12, 1.0, None)); COPIES["jawU"] = [({"jawU": "jawD"}, lambda v, n: (v * [1, -1, 1], n * [1, -1, 1], True))]
    part("tooth", 6, (tooth(True), "ivory", tooth(False), .04, 1.9, "o0")); COPIES["tooth"] = [({"o0": f"o{i}", "a": 0}, (lambda i: lambda v, n: (v + [20 + 2 * i, 0, 0], n, False))(i)) for i in range(2 * ROW)]
    part("bellows", 11, (bellows(True), "cloth", bellows(False), .14, .5, bellows_skin)); part("key", 16, (key(True), "brass", key(False), .03, .9, None))
    part("browL", 19, (brow(True), "brass", brow(False), .03, .8, None), (knob(True), "cream", knob(False), .02, .5, None)); mirror("browL", {"browL": "browR"})
    part("gearA", 22, (gear(True), "works", gear(False), .04, .5, None)); COPIES["gearA"] = [({"gearA": "gearB"}, lambda v, n: (v * GEARS[1][3], n, False))]
    part("tail", 25, (spring(True), "wire", spring(False), .05, .6, tail_skin), (tail_ball(True), "red", tail_ball(False), .02, .6, f"s{TAIL - 1}"), (tail_cup(True), "brass", tail_cup(False), .02, .5, "s0"))
    part("stone", 28, (stone(True), "stone", stone(False), .12, .6, None)); part("brush", 32, (brush_handle(True), "handle", brush_handle(False), .06, .5, None)); part("bristles", 39, (bristles(True), "bristle", bristles(False), .05, .6, "brush")); return st


LESS = {"gum": .54, "ivory": .62, "wire": .50, "brass": .50, "works": .6, "red": .6, "cream": .6, "stone": .55, "handle": .7, "cloth": .8}

if __name__ == "__main__":
    st = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/teeth"; V = [(0, 2), (34, 8), (-40, 4), (0, 0, (0, 0, 0), 4.4), (20, 6, (.4, 2.0, 0), 3.4), (0, 0, (.5, -2.4, 0), 2.6)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, -.1, 0), clay=True, samples=16, span=7.2, size=700)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, -.1, 0), samples=30, span=7.2, size=700)
    if "bake" in DO:
        extra = {"seats": np.round(SEATS, 4).tolist(), "odd": np.round(ODD, 3).tolist(), "lip": LIP, "top": TOP, "key": KEY, "brows": BROWS, "gears": GEARS, "curl": CURL, "long": LONG}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "teeth", st.light, extra=extra, after=("ivory",)); save(st, "teeth-s", lighter(st, LESS), pictures=False, extra=extra, after=("ivory",))
