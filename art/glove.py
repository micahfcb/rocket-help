"""Boss 11, the last one: a huge knitted glove that has lost its other half.
    python art/glove.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: a hand to hold, or only once a high five. Flaw: every time it reaches for somebody, it is far too strong, and everybody runs away. So it plays alone: fist, flat hand, scissors.
Checklist, written before the first shape
 1. Outline: five thick fingers on a round palm, a fat snow-white cuff below. It stands on the cuff like on a skirt.
 2. 9 m tall. The fingers are half of it: they are arms, hair, crown and legs. Thumb: elbow, chin, or the friend that disagrees.
 3. One large eye in the palm, with knitted lids and one brow of mustard wool. Below it is free room: there the fingers fold down, and then they are a grim forehead.
 4. Stitches as thick as an arm of a child: rows of V with real depth. They gather at the finger tips.
 5. Fir green. It is the only green thing on a pink planet, darker than the tree and the snow, so that the hand reads as a black shape.
 6. Cuff: white ribs, folded, a little fluffy. On it a coral button, as large as a plate, sewed with cream wool.
 7. Somebody has loved it: a mustard patch on the palm, one finger tip darned with mustard, big coral stitches.
 8. A loose thread hangs from the edge of the palm and has its own mind.
 9. Brightest: cuff and eye. Darkest: the valleys between the stitches. Warmest: button and patches.
"""
from boss import *

TOP, WRIST, EYE, ER = 6.10, 1.55, (0, 3.98, .26), 1.0
BONE_Y = {"low": 1.60, "up": 3.40}
FINGER = 2.95                       # how long the first finger is, from its first joint to the tip
JOINT = (0, 1.05, 1.98)             # its three joints
PLACE = ((-1.28, 5.42, .02), (-.44, 5.72, .04), (.44, 5.68, .03), (1.26, 5.32, 0))       # first joints: index, middle, ring, little finger
SIZE = ((1.0, 1.0), (1.05, 1.13), (1.0, 1.03), (.90, .80))                               # thick, long
THUMB, TLONG, TJOINT = (-1.16, 2.92, .10), 2.95, (0, 1.0, 1.85)
STRING, THREAD = 7, 2.7
BROW, BUTTON, ANCHOR = (0, 5.20, 1.02), (.92, 1.00, 1.93), (1.55, 2.85, .15)
R0 = .565


def outward(g):
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)); return g if vol > 0 else g.flip()


def knit(u, v, lean=.95):
    """Height of plain knitting, 0 to 1. u counts the columns, v the rows. Every stitch is a V of two thick strands."""
    p = np.abs(u % 1 - .5) * 2; f = (v - lean * p) % 1; strand = np.sqrt(np.maximum(1 - ((f - .5) * 2) ** 2, 0)); across = np.sqrt(np.maximum(1 - ((p - .5) * 1.92) ** 2, 0)); ply = .10 * np.sin((f * 2.6 + p * 1.2) * TAU); return np.clip((.22 + .78 * strand) * across + ply * strand * across * .6, 0, 1.1)


def wool(g, u, v, deep=.085, extra=None):
    """Pushes the stitches out of a shape. Paint: height, the row, the column."""
    h = knit(u, v); uneven = noise(g.v, 1.1, 5) - .5; g2 = push(g, deep * (h - .62) + .05 * uneven); return paint(g2, h, (np.floor(v) * .618) % 1, (np.floor(u) * .381) % 1, 0 if extra is None else extra)


def tube(profile, n, m, d, fine, start=180):
    p = profile if not d else [tuple(q[:2]) for q in spline([(a, b, 0) for a, b in profile], fine)]; p = [(max(a, 0), b) for a, b in p]; p[0] = (0, p[0][1]); p[-1] = (0, p[-1][1]); return outward(lathe(p, n if not d else m, start=start))


def angle(g): return np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU


PALM = ((1.15, 1.10, .95), (1.60, 1.20, .98), (2.2, 1.42, .98), (2.9, 1.68, .92), (3.7, 1.86, .86), (4.6, 1.92, .80), (5.3, 1.86, .72), (5.75, 1.66, .60), (6.0, 1.28, .42), (6.10, .60, .20))
def palm(d):
    y0 = np.array([q[0] for q in PALM]); n = HI(d, 460, 24); ys = np.linspace(1.15, 6.10, HI(d, 330, 2)) if d else np.array([1.25, 1.8, 2.4, 2.95, 3.4, 3.85, 4.4, 4.95, 5.35, 5.70, 5.95, 6.08]); w, e = np.interp(ys, y0, [q[1] for q in PALM]), np.interp(ys, y0, [q[2] for q in PALM])
    if d: k = np.exp(-(np.arange(-24, 25) / 9) ** 2); k /= k.sum(); pad = lambda x: np.convolve(np.concatenate([np.full(24, x[0]), x, np.full(24, x[-1])]), k, "valid"); w, e = pad(w), pad(e)
    a = -math.pi / 2 - np.arange(n) / n * TAU; c, s = np.cos(a), np.sin(a); P_ = 2.6; f = (np.abs(c) ** P_ + np.abs(s) ** P_) ** (-1 / P_); rows = [np.stack([c * f * A, a * 0 + y, s * f * B], 1) for y, A, B in zip(ys, w, e)]
    v = np.concatenate([[[0, ys[0] - .02, 0]], *rows, [[0, ys[-1] + .05, 0]]]); r = len(rows); F = []; at = lambda i, j: 1 + i * n + j % n
    for j in range(n): F.append((0, at(0, j), at(0, j + 1))); F.append((len(v) - 1, at(r - 1, j + 1), at(r - 1, j)))
    for i in range(r - 1): F += [(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)) for j in range(n)]
    g = outward(Geo(v, F, [(at(i, 0), at(i + 1, 0)) for i in range(r - 1)] + [(0, at(0, 0)), (len(v) - 1, at(r - 1, 0))]))
    if not d: return g
    lap = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rows[r // 2], axis=0), axis=1))]); lap = lap / (lap[-1] * n / (n - 1)); u = np.concatenate([[0], np.tile(lap, r), [0]]) * 32; return wool(g, u + .5, g.v[:, 1] / .235)


def finger(long, r, joints, wales, at, bulge=0):
    """Straight up from its first joint. It starts deep inside of the palm."""
    def make(d):
        t = np.array([-.42, -.10, joints[1] * .5, joints[1] - .18, joints[1], joints[1] + .18, (joints[1] + joints[2]) / 2, joints[2] - .16, joints[2], joints[2] + .16, long - .30, long - .10, long - .02, long]); rad = lambda y: r * (1 + bulge * math.sin(max(y, 0) / long * math.pi)) * math.sqrt(max(1 - (min(y, 0) / .60) ** 2, 0)) * (1 if y < long - r * .95 else math.sqrt(max(1 - ((y - long + r * .95) / (r * .95)) ** 2, 0)))
        if d: ys = np.concatenate([np.linspace(-.42, long - .5, 230), long - .5 + .5 * np.sin(np.linspace(0, math.pi / 2, 90))[1:]]); g = outward(lathe([(0, -.42)] + [(max(rad(y), .0), y) for y in ys[:-1]] + [(0, long)], 170, start=180))
        else: g = outward(lathe([(0, -.42)] + [(rad(y), y) for y in t[1:-1]] + [(0, long)], 10, start=180))
        if d: g = wool(g, angle(g) * wales + .5, g.v[:, 1] / .222)
        return g.move(*at) if not d else moved(g, lambda q: q.move(*at))
    return make


def bent(names, base, joints, soft=.30):
    """Skin of a finger: soft around every joint."""
    def fn(q):
        y = q[1] - base; out = {names[0]: 1.0}
        for i in (1, 2):
            t = float(np.clip((y - joints[i] + soft) / (2 * soft), 0, 1)); t = t * t * (3 - 2 * t); out = {**{k: x * (1 - t) for k, x in out.items()}, names[i]: t}
        return sorted(((k, x) for k, x in out.items() if x > .001), key=lambda k: -k[1]) or [(names[0], 1)]
    return fn


def rims(g, n, rows):
    """Cuts the two lids off in the picture, so the outside unrolls as one straight band."""
    ring = lambda k: [(1 + k * n + i, 1 + k * n + (i + 1) % n) for i in range(n)]; return Geo(g.v, g.f, list(g.seams) + ring(0) + ring(rows - 1))


def cuff(d):
    """Folded and ribbed. It is the foot, the skirt and the collar."""
    g = tube([(0, .10), (1.36, .06), (1.76, .16), (1.95, .52), (1.93, 1.0), (1.86, 1.44), (1.70, 1.76), (1.44, 1.86), (1.20, 1.74), (0, 1.62)], 26, 520, d, 230) if d else rims(outward(lathe([(0, .10), (1.44, .05), (1.79, .18), (1.96, .58), (1.92, 1.08), (1.85, 1.50), (1.67, 1.80), (1.36, 1.84), (0, 1.60)], 26, start=180)), 26, 8)
    if not d: return g
    a = angle(g); u = a * 30; rib = .5 + .5 * np.cos(a * 15 * TAU); y = g.v[:, 1]; r = np.hypot(g.v[:, 0], g.v[:, 2]); out = smoothstep(1.0, 1.3, r); h = knit(u + .5, (y + (1.95 - r) * .8) / .20); g2 = push(g, out * (.21 * (rib - .6) + .06 * (h - .6)) + .03 * (noise(g.v, 2.2, 8) - .5)); return paint(g2, h * out * (.45 + .55 * rib), 1 - rib, 0)


def lid2(up):
    def make(d):
        g = lid(ER + .07, up, d, n=(220, 15), m=(150, 6), start=32, end=126, wide=84)
        if not d: return g
        x, y, z = g.v.T; lon = np.degrees(np.arctan2(x, np.hypot(y, z))); lat = np.degrees(np.arctan2(y, z)) if up else np.degrees(np.arctan2(-y, z)); r = np.linalg.norm(g.v, axis=1); outer = r > ER + .05; h = knit(lon / 17 + .5, np.abs(lat) / 15); g2 = Geo(g.v * (1 + (.055 * (h - .5) * outer / ER)[:, None]), g.f, g.seams); return paint(g2, np.where(outer, h, .3), 0, 0)
    return make


def eyeball(d):
    g = ball(ER, HI(d, 160, 18), HI(d, 100, 11)).rot("x", 90)
    if d: q = g.v / np.linalg.norm(g.v, axis=1)[:, None]; t = np.arccos(np.clip(q[:, 2], -1, 1)); paint(g, t, np.maximum(smoothstep(.145, .125, np.linalg.norm(q[:, :2] - [-.19, .22], axis=1)), .8 * smoothstep(.075, .055, np.linalg.norm(q[:, :2] - [.17, -.17], axis=1))) * (q[:, 2] > 0), np.arctan2(q[:, 0], q[:, 1]))
    return g


def yarn(points, r, n, m, turns, d, ends=True):
    """A twisted rope of three threads."""
    t = np.linspace(0, 1, n if not d else 260); p = spline(points, len(t)); k = np.minimum(1, np.minimum(t, 1 - t) / .07) ** .5 if ends else 1.; g = outward(sweep(p, r * (np.maximum(k, .12) if ends else np.ones(len(t))), HI(d, 72, m), up=(0, 0, 1)))
    if not d: return g
    i = np.arange(len(g.v)); a = (i % 72) / 72; s = (i // 72) / (len(t) - 1); h = np.abs(np.sin((a * 1.5 + s * turns) * math.pi)) ; return paint(push(g, r * .30 * (h - .7)), h, 0, 0)


def brow(d): return yarn([(-.80, -.10, -.06), (-.34, .10, .06), (.34, .10, .06), (.80, -.10, -.06)], .165, 8, 7, 9, d)


def button(d):
    pr = [(0, .02), (.30, .02), (.36, .09), (.46, .09), (.50, 0), (.46, -.08), (0, -.08)]; g = outward(lathe(pr[::-1] if False else pr, 16, start=180)) if not d else outward(lathe([(0, .02)] + [tuple(q[:2]) for q in fillet([(a, b, 0) for a, b in pr[1:-1]], .03, 8)] + [(0, -.08)], 180, start=180))
    g = g.rot("x", 90)
    if not d: return g
    holes = sum(np.exp(-((np.hypot(g.v[:, 0] - x, g.v[:, 1] - y) / .062) ** 4)) for x in (-.11, .11) for y in (-.11, .11)) * (g.v[:, 2] > -.02); return paint(push(g, -.05 * holes), holes, 0, 0)


def cross(d):
    s = [yarn([(-.19, -.19 * k, .02), (0, 0, .10), (.19, .19 * k, .02)], .052, 5, 5, 3, d) for k in (1, -1)]; return both(*s) if d else join(*s)


def string(d): return outward(yarn([(0, y, 0) for y in np.linspace(0, THREAD, 5)], .072, 15, 5, 13, d, ends=True))


def patch(x0, y0, w, h, turn):
    """A darned place: woven over and under, with big stitches around it. Only in the detailed model, on the front of the palm."""
    n = 170; a = np.linspace(-1, 1, n); X, Y = np.meshgrid(a, a); edge = np.maximum(np.abs(X), np.abs(Y)); wob = 1 + .05 * np.sin(np.arctan2(Y, X) * 5) ; px, py = X * w * wob, Y * h * wob; c, s = math.cos(turn), math.sin(turn); x, y = x0 + px * c - py * s, y0 + px * s + py * c
    ys, ws, es = zip(*PALM); front = np.interp(y, ys, es) * np.maximum(1 - (np.abs(x) / np.interp(y, ys, ws)) ** 2.6, 0) ** (1 / 2.6); weave = np.where(np.sin(X * 15) * np.sin(Y * 15) > 0, np.abs(np.sin(X * 15)), np.abs(np.sin(Y * 15))); z = front + .07 + .045 * weave - .22 * smoothstep(.90, 1.0, edge); v = np.stack([x, y, z], 2).reshape(-1, 3); f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)]
    out = [paint(Geo(v, f), weave.ravel(), 0, 0)]; at = lambda q, r: (x0 + q * c - r * s, y0 + q * s + r * c)
    for side in range(4):
        for q in np.linspace(-.78, .78, 4):
            A, B = ((q * w, (-1) ** side * h * .84), (q * w, (-1) ** side * h * 1.16)) if side < 2 else (((-1) ** side * w * .84, q * h), ((-1) ** side * w * 1.16, q * h)); A, B = at(*A), at(*B); zz = lambda p: float(np.interp(p[1], ys, es) * max(1 - (abs(p[0]) / np.interp(p[1], ys, ws)) ** 2.6, 0) ** (1 / 2.6)); g = yarn([(*A, zz(A) + .09), ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (zz(A) + zz(B)) / 2 + .15), (*B, zz(B) + .05)], .042, 5, 5, 3, True); q4 = P[id(g)].copy(); q4[:, 2] = 1; P[id(g)] = q4; out.append(g)
    return both(*out)


# ------------------------------------------------------------------ surfaces

def surfaces():
    def yarn_(name, deep, low, high, fleck, kind, rough=.93, phase=0):
        s = flags(Surface(name), kind=kind, phase=phase); h, row, col = tint(s, 0), tint(s, 1), tint(s, 2); n = s.noise(7, 4); fine = s.noise(34, 3, s.stretch(1, .35, 1)); c = s.mix(s.ramp(h, .30, .95), low, high); c = s.mix(s.mul(s.ramp(n, .52, .66), .45), c, fleck); c = s.mix(s.mul(s.ramp(fine, .55, .70), .35), c, fleck); c = s.mix(s.mul(s.ramp(row, .6, 1), .18), c, low); c = s.mix(s.inv(s.ramp(h, .02, .42)), c, deep); s.finish(c, rough, fine, .25, .012); return s
    green = ("#02241a", "#0a5c40", "#1f9468", "#5fc79a"); yarn_("wool", *green, 0); yarn_("thread", *green, .7)
    # Fingers and thumb know how far a point is from the first joint: the stitches stretch at the knuckles.
    yarn_("woolF", *green, .5, phase=lambda q: float(np.clip((q[1] - PLACE[0][1]) / FINGER, 0, 1))); yarn_("woolT", *green, .6, phase=lambda q: float(np.clip((q[1] - THUMB[1]) / TLONG, 0, 1)))
    s = yarn_("cuff", "#8f98b8", "#dfe2ee", "#fffdf8", "#ffffff", .2)
    yarn_("brow", "#7a3c04", "#d88a14", "#ffc23c", "#ffe08a", .3)
    s = flags(Surface("darn")); h, st = tint(s, 0), tint(s, 2); fine = s.noise(30, 3); c = s.mix(s.ramp(h, .1, .9), "#a85c08", "#ffbe34"); c = s.mix(st, c, s.mix(s.ramp(h, .2, .9), "#b82c34", "#ff7058")); s.finish(c, .93, fine, .2, .01)
    s = flags(Surface("button"), kind=.4); hole = tint(s, 0); n = s.noise(3, 4); c = s.mix(s.ramp(n, .3, .7), "#e83c48", "#ff6a5c"); c = s.mix(hole, c, "#5a1018"); s.finish(c, .26, n, .06, .004)
    s = flags(Surface("cross"), kind=.4); s.finish("#fff0d0", .9)
    s = flags(Surface("eye"), kind=.1); t, a, turn = tint(s, 0), tint(s, 1), tint(s, 2); c = s.mix(s.inv(s.ramp(t, .8, 1.5)), "#d8d0dc", "#fffdf8"); rays = s.ramp(s.math("SINE", s.mul(turn, 25.0)), -1, 1); iris = s.inv(s.ramp(t, .66, .68)); c = s.mix(iris, c, s.mix(s.ramp(t, .36, .64), s.mix(s.mul(rays, .5), "#ffa63a", "#ffd878"), "#a84a10")); c = s.mix(s.mul(iris, s.ramp(t, .60, .66)), c, "#4a1c08"); c = s.mix(s.inv(s.ramp(t, .40, .42)), c, "#0c0a14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .05)


# ------------------------------------------------------------------ all together

def build():
    st = Soft("glove", 1024, ao=.35, margin=.0035); surfaces(); O0 = (0, 0, 0); hand = {"body": O0, "low": (0, BONE_Y["low"], 0), "up": (0, BONE_Y["up"], 0)}
    for n, p in hand.items(): bone(n, p)
    for i, (x, y, z) in enumerate(PLACE):
        for k in range(3): bone(f"f{i}_{k}", (x, y + JOINT[k] * SIZE[i][1], z))
    for k in range(3): bone(f"t_{k}", (THUMB[0], THUMB[1] + TJOINT[k], THUMB[2]))
    for n in ("eye", "lidU", "lidD", "brow", "button"): bone(n, O0)
    for i in range(STRING): bone(f"s{i}", (0, i * THREAD / (STRING - 1), 0))

    def part(name, k, own, *items, skin=None):
        st.model(name, O0 if LOOK else (k, 0, 0))
        for h, mat, l, cage, dens in items:
            if LOOK: [st.hi(moved(h, o), mat) for o in (own if isinstance(own, (list, tuple)) else [own])]
            else: st.add(h, mat, skin or name, l, cage, dens)
    at = lambda q: (lambda g: g.move(*q)); here = lambda g: g; A = PLACE[0]
    def other(i):
        k = np.array([SIZE[i][0], SIZE[i][1], SIZE[i][0]])
        def fn(v, n): m = n / k; return (np.asarray(v) - A) * k + PLACE[i], m / max(np.linalg.norm(m), 1e-9), False
        return fn
    def limb(q): y = float(np.clip(q[1] / THREAD * (STRING - 1), 0, STRING - 1.001)); i = int(y); t = y - i; t = t * t * (3 - 2 * t); return [(f"s{i}", 1 - t), (f"s{i + 1}", t)] if t < .5 else [(f"s{i + 1}", t), (f"s{i}", 1 - t)]
    part("palm", 0, here, (palm(True), "wool", palm(False), .12, .92), (patch(.80, 2.56, .50, .36, .18), "darn", None, 0, 0), skin=two("low", "up", 2.1, 4.4))
    show = [lambda g, i=i: moved_(g, i) for i in range(4)]
    def moved_(g, i): h = g.move(-A[0], -A[1], -A[2]).scale(SIZE[i][0], SIZE[i][1], SIZE[i][0]).rot("z", (13, 4, -5, -15)[i]); return h.move(*PLACE[i])
    F = finger(FINGER, R0, JOINT, 12, A, .05); part("f0", 6, show, (F(True), "woolF", F(False), .12, 1.0), skin=bent(["f0_0", "f0_1", "f0_2"], A[1], JOINT)); COPIES["f0"] = [({f"f0_{k}": f"f{i}_{k}" for k in range(3)}, other(i)) for i in (1, 2, 3)]
    T = finger(TLONG, .63, TJOINT, 13, THUMB, .07); part("thumb", 10, lambda g: g.move(-THUMB[0], -THUMB[1], -THUMB[2]).rot("z", 38).move(*THUMB), (T(True), "woolT", T(False), .12, .95), skin=bent(["t_0", "t_1", "t_2"], THUMB[1], TJOINT))
    part("cuff", 15, here, (cuff(True), "cuff", cuff(False), .18, .85), skin=two("body", "low", .5, 1.6)); part("eye", 20, at(EYE), (eyeball(True), "eye", eyeball(False), .045, 1.3))
    part("lidU", 23, at(EYE), (lid2(True)(True), "wool", lid2(True)(False), .10, .9)); part("lidD", 26, at(EYE), (lid2(False)(True), "wool", lid2(False)(False), .10, .8)); part("brow", 29, at(BROW), (brow(True), "brow", brow(False), .06, 1.0))
    part("button", 32, lambda g: g.rot("y", 25).move(*BUTTON), (button(True), "button", button(False), .04, .9), (cross(True), "cross", cross(False), .03, .6)); part("string", 35, lambda g: g.rot("z", -165).move(*ANCHOR), (string(True), "thread", string(False), .035, .8), skin=limb); return st


LESS = {"palm": .75, "f0": .72, "thumb": .72, "cuff": .75, "eye": .6, "lidU": .6, "lidD": .5, "brow": .7, "button": .6, "cross": .5, "string": .7}

if __name__ == "__main__":
    st = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/glove"; mid = 4.4; V = [(0, 2), (35, 8), (90, 4), (200, 10), (8, 0, (0, 4.2, .4), 4.6), (12, 12, (-.4, 7.0, .3), 3.6)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, mid, 0), clay=True, samples=16, span=10.5, size=620)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, mid, 0), samples=30, span=10.5, size=700)
    if "bake" in DO:
        extra = {"top": TOP, "lowY": BONE_Y["low"], "upY": BONE_Y["up"], "eye": EYE, "er": ER, "place": PLACE, "size": SIZE, "joint": JOINT, "finger": FINGER, "thumb": THUMB, "tjoint": TJOINT, "tlong": TLONG, "brow": BROW, "button": BUTTON, "anchor": ANCHOR, "thread": THREAD, "links": STRING, "round": R0}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "glove", st.light, extra=extra); save(st, "glove-s", lighter(st, LESS), pictures=False, extra=extra)
