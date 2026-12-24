"""Boss 8: an old walking boot with a very big nose. It smells everything first, and then it sneezes.
    python art/boot.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: to smell the whole autumn. Flaw: everything goes up its nose. Under the mud it is a warm home that nobody lives in.
Checklist, written before the first shape
 1. Outline: a tall soft boot, an L, and at the toe a nose like a ball. Laces stand up like wild hair. On its back: one large sole.
 2. 5.4 m to the rim, 4.6 m long. The nose is 2 m wide and can swell to twice its size.
 3. Leather in bottle green, so that it stands out in a red and gold wood. Toe cap and heel in tan leather. Mud up to the ankle.
 4. The front of the sole has come off: that is its mouth. Nails are the teeth, and inside lies a red striped sock.
 5. Eyes on the toe cap, right behind the nose, with lids of green leather and thick brows of tan leather.
 6. Yellow laces: crossed on the front, seven loose ends as hair. The two longest are its hands.
 7. Small things: brass eyelets, a pulling loop, a mushroom at the heel, a patch.
 8. Extra things: a star and a glass ball for the nose, a handkerchief as large as a sail, three mice.
 9. Brightest: eyes and laces. Reddest: nose and sock. Darkest: the inside.
"""
from boss import *

RIM, HINGE, NOSE, NR, EYE, ER = 5.3, (0, .34, .35), (0, 1.78, 2.55), .96, (.60, 2.72, 1.26), .50
# The outline from the side as (height, depth): along the front, and along the back and the bottom. Then half of the width.
FRONT = [(5.30, .50), (4.7, .42), (4.0, .32), (3.3, .30), (2.75, .50), (2.35, .92), (2.12, 1.42), (1.88, 1.92), (1.45, 2.38), (1.0, 2.58)]
BACK = [(5.30, -1.72), (4.7, -1.62), (4.0, -1.55), (3.2, -1.58), (2.3, -1.78), (1.2, -1.88), (.42, -1.45), (.34, .1), (.34, 1.4), (.46, 2.25)]
WIDE = [1.16, 1.10, 1.02, .98, 1.0, 1.06, 1.12, 1.22, 1.12, .70]
STRAND, NS, HAIR, GRID = 2.3, 6, 7, (5, 4); CLOTH = (4.6, 4.0)


def outward(g):
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)); return g if vol > 0 else g.flip()


def curve(p, n):
    p = np.asarray(p, float); return spline([tuple(np.pad(q, (0, 3 - len(q)))) for q in p], n)[:, :p.shape[1]]


def upper(d):
    """Leather. Every ring goes from a point on the front to a point on the back. The first rings are the inside of the shaft."""
    n, m = HI(d, 260, 22), HI(d, 180, 18); F, B, W = curve(FRONT, n), curve(BACK, n), curve([(w,) for w in WIDE], n)[:, 0]; rows = []
    for y, k in ((3.6, .55), (4.3, .80), (5.15, .84), (5.36, .90)) if not d else ((3.6, .55), (3.9, .72), (4.3, .80), (4.8, .83), (5.15, .84), (5.3, .855), (5.36, .88), (5.38, .92), (5.36, .97)):
        mid = (F[0] + B[0]) / 2; rows.append((np.array([y, mid[1] + (F[0][1] - mid[1]) * k]), np.array([y, mid[1] + (B[0][1] - mid[1]) * k]), W[0] * k, -1.0))
    rows += [(F[i], B[i], W[i], i / (n - 1)) for i in range(n)]; a = np.arange(m) / m * TAU; v, t = [], []
    for f, b, w, s in rows:
        c, h = (f + b) / 2, (f - b) / 2; e = lambda x, p: np.sign(x) * np.abs(x) ** p; co, si = e(np.cos(a), .88), e(np.sin(a), .88); v.append(np.stack([w * si, c[0] + h[0] * co, c[1] + h[1] * co], 1)); t.append(np.full(m, s))
    v, t = np.concatenate(v), np.concatenate(t); k = len(rows); lo, hi = len(v), len(v) + 1; first, last = rows[0], rows[-1]; v = np.vstack([v, [[0, first[0][0] - .1, (first[0][1] + first[1][1]) / 2]], [[0, (last[0][0] + last[1][0]) / 2, 2.62]]]); t = np.r_[t, -1, 1]
    f = [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(k - 1) for i in range(m)] + [((i + 1) % m, i, lo) for i in range(m)] + [((k - 1) * m + i, (k - 1) * m + (i + 1) % m, hi) for i in range(m)]; rim = 3
    S = [] if d else [(r * m + m // 2, (r + 1) * m + m // 2) for r in range(k - 1)] + [(rim * m + i, rim * m + (i + 1) % m) for i in range(m)] + [(m // 2, lo), ((k - 1) * m + m // 2, hi)] + [(r * m, (r + 1) * m) for r in range(rim)]; g = Geo(v, f, S); g = outward(g)
    if not d: return g
    A = np.r_[np.tile(np.where(a > math.pi, a - TAU, a), k), 0, 0]; x, y, z = g.v.T; out = (t >= 0).astype(float); cap = smoothstep(.775, .785, t) * out; heel = out * smoothstep(1.02, .98, np.hypot((y - .4) / 2.0, (z + 2.1) / 1.35)); crease = out * sum(h * np.exp(-((y - q - .10 * np.sin(z * 2 + q)) / .07) ** 2) for q, h in ((2.55, .9), (2.95, 1.0), (3.4, .7), (3.8, .4))) * smoothstep(3.0, 1.4, np.abs(A)) * smoothstep(.1, .5, np.abs(A))
    plate = out * (z > -.4) * (y > 2.95) * smoothstep(.50, .47, np.abs(x)); edge = out * (z > -.4) * (y > 2.9) * np.exp(-((np.abs(x) - .52) / .035) ** 2); eyelets = np.zeros(len(x)); hole = np.zeros(len(x))
    for ey in (3.35, 3.85, 4.35, 4.85): r = np.hypot(np.abs(x) - .70, y - ey); on = out * (z > -.3); eyelets = np.maximum(eyelets, on * smoothstep(.135, .12, r)); hole = np.maximum(hole, on * smoothstep(.065, .05, r))
    line = lambda q, w=.02: np.exp(-(q / w) ** 2); seam = out * (line(t - .775, .006) + line(np.hypot((y - .4) / 2.0, (z + 2.1) / 1.35) - 1.0, .015)); st = out * ((np.abs(t - .792) < .004) * (np.sin(A * 46) > 0) + (np.abs(np.hypot((y - .4) / 2.0, (z + 2.1) / 1.35) - .95) < .012) * (np.sin(y * 30 + z * 26) > 0) + (np.abs(y - 4.93) < .02) * (np.abs(x) > .85) * (np.sin(A * 40) > 0)); cuff = out * smoothstep(5.0, 5.05, y)
    g = push(g, .045 * cap + .04 * heel - .055 * crease - .05 * plate + .03 * edge - .03 * seam + .02 * st + .04 * eyelets - .08 * hole + .07 * cuff + .05 * fbm(g.v, 1.1, 3)); return paint(g, np.where(out < .5, .2, .4 + .3 * np.maximum(cap, heel) + .3 * (st > .5)), np.maximum(eyelets * (hole < .4), 0), np.clip(crease + seam + hole + plate * .7, 0, 1), smoothstep(2.4, .5, y + .7 * fbm(g.v, 1.4, 4)) * out)


def bend(q):
    """Shaft, ankle and toe."""
    y, z = float(q[1]), float(q[2]); f = float(smoothstep(.35, 1.5, z)) * float(smoothstep(3.0, 2.3, y)); up = float(np.clip((y - 1.9) / 1.6, 0, 2)); i = min(int(up), 1); t = up - i; t = t * t * (3 - 2 * t); n = ("base", "shaft", "cuff"); w = [("toe", f), (n[i], (1 - f) * (1 - t)), (n[i + 1], (1 - f) * t)]; return sorted([k for k in w if k[1] > 0], key=lambda k: -k[1])


def sole(d):
    """One thick rubber sole with a heel. Its front half can hang down."""
    n, m = HI(d, 220, 15), HI(d, 96, 12); z = np.linspace(-1, 1, n); z = np.sign(z) * (1 - (1 - np.abs(z)) ** 1.5); zs = .36 + 2.34 * z; W = np.interp(zs, [-1.98, -1.8, -1.4, -.8, -.1, .8, 1.6, 2.2, 2.55, 2.7], [.30, .78, 1.10, 1.08, .98, 1.20, 1.28, 1.05, .66, .25]); a = np.arange(m) / m * TAU; v = []
    for q, w in zip(zs, W):
        low = -.10 + .20 * float(smoothstep(-.95, -.80, q) * smoothstep(.25, -.30, q)) + .10 * float(smoothstep(2.0, 2.7, q)); e = lambda x, p: np.sign(x) * np.abs(x) ** p; v.append(np.stack([w * e(np.sin(a), .45), (.36 + low) / 2 + (.36 - low) / 2 * e(np.cos(a), .45), np.full(m, q)], 1))
    v = np.concatenate(v); s, e_ = len(v), len(v) + 1; v = np.vstack([v, [[0, .13, -2.0]], [[0, .18, 2.73]]]); f = [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(n - 1) for i in range(m)] + [((i + 1) % m, i, s) for i in range(m)] + [((n - 1) * m + i, (n - 1) * m + (i + 1) % m, e_) for i in range(m)]
    S = [] if d else [(r * m + k, (r + 1) * m + k) for r in range(n - 1) for k in (m // 4, 3 * m // 4)] + [(k, s) for k in (m // 4, 3 * m // 4)] + [((n - 1) * m + k, e_) for k in (m // 4, 3 * m // 4)]; g = outward(Geo(v, f, S))
    if not d: return g
    x, y, q = g.v.T; under = smoothstep(.06, -.04, y - .10 * smoothstep(-.9, -.2, q) * smoothstep(.4, -.2, q)); zig = np.abs(((q * 2.1 + .55 * np.abs(((x * 1.4) % 1) - .5) * 2) % 1) - .5) * 2; lug = smoothstep(.28, .42, zig) * smoothstep(1.0, .86, np.abs(x) / np.interp(q, zs, W)); welt = np.exp(-((y - .27) / .035) ** 2); g = push(g, -.085 * under * (1 - lug) - .03 * welt); return paint(g, under * (1 - lug), welt, smoothstep(-.4, .5, fbm(g.v, 1.6, 4)), under)


sole_skin = lambda q: (lambda t: [("soleF", t), ("soleB", 1 - t)] if t > .5 else [("soleB", 1 - t), ("soleF", t)])(float(smoothstep(.10, .62, q[2])))


def nails(d): return join(*[lathe([(0, 0), (.055, .20), (.13, .22), (.13, .30)], HI(d, 24, 5), start=180).rot("z", 180 * 0).move(1.02 * math.sin(a), 0, .98 * math.cos(a)) for a in np.radians([-72, -46, -22, 0, 22, 46, 72])])
def inside(d): return outward(ball(1, HI(d, 60, 14), HI(d, 40, 6)).scale(1.0, .14, 1.08))


def sock(d):
    g = ball(1, HI(d, 160, 14), HI(d, 100, 8)).rot("x", 90).scale(.86, .34, 1.1)
    if d: g = push(g, .02 * np.sin(g.v[:, 0] * 60) + .03 * fbm(g.v, 2, 3)); paint(g, g.v[:, 2], np.abs(np.sin(g.v[:, 0] * 30)))
    return g


WING = unit(np.array([.62, -.18, .60])); HOLE = unit(np.array([.36, -.40, .84]))


def nose(d):
    """Round, a little like a potato. Two wings that can open wide."""
    g = ball(NR, HI(d, 260, 34), HI(d, 170, 24)).rot("x", 90); q = g.v / np.linalg.norm(g.v, axis=1)[:, None]; s = np.where(q[:, 0] > 0, 1, -1)[:, None] * [1, 0, 0] + [0, 1, 1]; w = np.arccos(np.clip((q * (WING * s)).sum(1), -1, 1)); h = np.arccos(np.clip((q * (HOLE * s)).sum(1), -1, 1)); bump = .07 * np.exp(-(w / .36) ** 2); r = 1 + bump - .05 * np.exp(-(q[:, 0] / .22) ** 2) * smoothstep(-.1, .5, -q[:, 1] + q[:, 2] * .3) - (.26 if d else .05) * smoothstep(.32, .17, h) + (.035 if d else .0) * np.exp(-((h - .36) / .07) ** 2)
    g = Geo(g.v * r[:, None] * [1.04, .98, 1.0], g.f, g.seams)
    if d: g = push(g, .02 * fbm(g.v, 2.2, 4) - .012 * smoothstep(.55, .75, noise(g.v, 9, 3))); return paint(g, smoothstep(.31, .20, h), smoothstep(.2, 1.0, q[:, 2]), smoothstep(.40, .33, h) * smoothstep(.22, .30, h), smoothstep(.1, .9, q[:, 1]))
    return g


def nose_skin(p):
    q = p / max(np.linalg.norm(p), 1e-6); out = []
    for n, s in (("wingL", -1), ("wingR", 1)): out.append((n, .60 * math.exp(-(math.acos(float(np.clip(np.dot(q, WING * [s, 1, 1]), -1, 1))) / .78) ** 2)))
    out.append(("nose", 1 - sum(w for _, w in out))); return sorted(out, key=lambda k: -k[1])


def eyeball(d):
    g = ball(ER, HI(d, 120, 14), HI(d, 80, 9)).rot("x", 90)
    if d: q = g.v / np.linalg.norm(g.v, axis=1)[:, None]; t = np.arccos(np.clip(q[:, 2], -1, 1)); paint(g, t, np.maximum(smoothstep(.15, .12, np.linalg.norm(q[:, :2] - [-.17, .20], axis=1)), .8 * smoothstep(.07, .05, np.linalg.norm(q[:, :2] - [.14, -.15], axis=1))) * (q[:, 2] > 0), np.arctan2(q[:, 0], q[:, 1]))
    return g


def brow(d):
    """A thick piece of tan leather, higher at its outer end."""
    n = HI(d, 60, 7); x = np.linspace(-.50, .50, n); g = sweep(np.stack([x, .10 * np.cos(x * 2.6), .10 * np.cos(x * 3)], 1), .150 * np.sqrt(np.maximum(1 - (x / .56) ** 2, .05)), HI(d, 30, 6), up=(0, 0, 1)); return g


def crossed(d):
    """Laces on the front, crossed four times."""
    out = []
    for k, y in enumerate((3.35, 3.85, 4.35)):
        for s in (-1, 1): f = lambda q: float(np.interp(q, [2.75, 3.3, 4.0, 4.7, 5.3], [.55, .36, .38, .48, .56])); p = [(s * .70, y, f(y) - .16), (s * .42, y + .15, f(y + .15) + .06 + .05 * (s > 0)), (-s * .02, y + .25, f(y + .25) + .09 + .09 * (s > 0)), (-s * .42, y + .35, f(y + .35) + .06), (-s * .70, y + .5, f(y + .5) - .16)]; out.append(sweep(spline(p, HI(d, 40, 6)), .075, HI(d, 16, 4), up=(0, 1, 0), caps=False))
    return join(*out)


def strand(d): return outward(join(sweep([(0, y, 0) for y in np.linspace(0, STRAND - .28, HI(d, 90, 11))], .085, HI(d, 20, 5), up=(0, 0, 1)), lathe([(0, STRAND), (.05, STRAND - .01), (.065, STRAND - .30), (.095, STRAND - .32), (.0, STRAND - .34)][::-1], HI(d, 24, 5), start=180)))


def flap(d):
    """The leather tongue of the boot. It hangs over like a forelock."""
    n, m = HI(d, 80, 9), HI(d, 60, 8); v, a = [], np.arange(m) / m * TAU
    for t in np.linspace(0, 1, n): w = .52 * (1 + .25 * t) * math.sqrt(max(1 - max(0, (t - .62) / .38) ** 2, .02)); c = np.array([0, 1.35 * t - .55 * t ** 3, .10 + .75 * t ** 2]); v.append(np.stack([w * np.sin(a), c[1] + .095 * np.cos(a) * np.cos(t * 1.2), c[2] + .095 * np.cos(a) * -np.sin(t * 1.2) + .12 * (np.sin(a) * w / .6) ** 2 * -1], 1))
    v = np.concatenate(v); f = [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(n - 1) for i in range(m)] + [tuple(range(m))[::-1], tuple((n - 1) * m + i for i in range(m))]; g = outward(Geo(v, f, [] if d else [(r * m + k, (r + 1) * m + k) for r in range(n - 1) for k in (m // 4, 3 * m // 4)])); return paint(g, .4, 0, np.exp(-((np.abs(g.v[:, 0]) - .40) / .02) ** 2), 0) if d else g


def puller(d): return sweep(spline([(0, 4.3, -1.62), (0, 4.75, -1.95), (0, 5.45, -2.0), (0, 5.75, -1.78), (0, 5.3, -1.62)], HI(d, 60, 8)), .10, HI(d, 20, 4), up=(1, 0, 0))


def mushroom(d):
    out = []
    for x, z, s in ((.95, -1.5, .5), (1.20, -1.1, .34)): cap = outward(lathe([(0, .98), (.3, .92), (.55, .70), (.62, .52), (.40, .50), (.12, .52)][::-1], HI(d, 60, 7), start=180)); stem = outward(lathe([(.13, .55), (.12, .25), (.18, 0)][::-1], HI(d, 30, 5), start=180)); out += [paint(cap, 1), paint(stem, 0)] if d else [cap, stem]; out[-2:] = [moved(q, lambda g: g.scale(s * 1.2, s * 1.2, s * 1.2).rot("z", -28).move(x, .42, z)) for q in out[-2:]]
    return both(*out) if d else join(*out)


def star(d):
    n = 10; a = np.arange(n) / n * TAU; r = np.where(np.arange(n) % 2, .30, .62); o = np.stack([r * np.sin(a), r * np.cos(a), a * 0], 1); g = Geo(np.vstack([o, [[0, 0, .42], [0, 0, -.42]]]), [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)], [] if d else [(i, (i + 1) % n) for i in range(n)]); g = outward(g); return bevel(g, .07, 4) if d else g


def glass(d):
    g = ball(.50, HI(d, 90, 12), HI(d, 60, 8)); c = outward(lathe([(0, .68), (.10, .66), (.15, .60), (.15, .44)][::-1], HI(d, 40, 7), start=180)); return paint(join(g, c), np.r_[np.zeros(len(g.v)), np.ones(len(c.v))]) if d else join(g, c)


def hanky(d):
    """A handkerchief. It hangs down from its upper edge, which lies on y = 0."""
    n, m = HI(d, 160, 13), HI(d, 140, 11); x, y = np.meshgrid(np.linspace(-.5, .5, n) * CLOTH[0], -np.linspace(0, 1, m) * CLOTH[1]); v = np.stack([x.ravel(), y.ravel(), x.ravel() * 0], 1); f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(m - 1) for i in range(n - 1)]; return Geo(v, f, [])


def hanky_skin(q):
    a = np.clip((q[0] / CLOTH[0] + .5) * (GRID[0] - 1), 0, GRID[0] - 1.001); b = np.clip(-q[1] / CLOTH[1] * (GRID[1] - 1), 0, GRID[1] - 1.001); i, j = int(a), int(b); s, t = a - i, b - j; return sorted([(f"h{i}_{j}", (1 - s) * (1 - t)), (f"h{i + 1}_{j}", s * (1 - t)), (f"h{i}_{j + 1}", (1 - s) * t), (f"h{i + 1}_{j + 1}", s * t)], key=lambda k: -k[1])


def mouse(d):
    """Head, chest and two round ears. It looks over the rim."""
    body = ball(.30, HI(d, 50, 8), HI(d, 30, 5)).scale(1, 1.25, .9).move(0, -.42, 0); face = ball(.36, HI(d, 80, 11), HI(d, 50, 7)).rot("x", 90); w = np.maximum(face.v[:, 2], 0) / .36; face = Geo(face.v * np.stack([1 - .35 * w ** 2, 1 - .30 * w ** 2, 1 + .32 * w ** 2], 1), face.f, face.seams); ears = [ball(.27, HI(d, 40, 8), HI(d, 24, 5)).scale(1, 1, .28).rot("y", s * 14).move(s * .30, .34, -.06) for s in (-1, 1)]; tip = ball(.07, HI(d, 24, 5), HI(d, 16, 3)).move(0, -.01, .49)
    if not d: return join(body, face, *ears, tip)
    q = face.v; eyes = np.minimum(np.linalg.norm(q - [.17, .10, .27], axis=1), np.linalg.norm(q - [-.17, .10, .27], axis=1)); shine = np.minimum(np.linalg.norm(q - [.15, .13, .30], axis=1), np.linalg.norm(q - [-.19, .13, .28], axis=1)); return both(paint(body, .5), paint(face, .5, smoothstep(.085, .07, eyes), smoothstep(.030, .022, shine)), *[paint(e, .5 + .5 * smoothstep(.20, .16, np.hypot(e.v[:, 0] - s * .30, e.v[:, 1] - .34)) * (e.v[:, 2] > -.06), 0) for e, s in zip(ears, (-1, 1))], paint(tip, 1))


# ------------------------------------------------------------------ surfaces

def surfaces():
    mud = lambda s, c, how: s.mix(how, c, s.mix(s.ramp(s.noise(5, 6), .35, .65), "#4e3220", "#8a6240"))
    s = flags(Surface("leather"), kind=.3); kind, ring, deep, dirt = (tint(s, i) for i in range(4)); n = s.noise(1.6, 5); fine = s.noise(20, 5); green = s.mix(s.ramp(n, .3, .7), "#17544e", "#2f8272"); tan = s.mix(s.ramp(n, .3, .7), "#a8622a", "#d89048"); c = s.mix(s.ramp(kind, .50, .58), green, tan); c = s.mix(s.ramp(kind, .84, .92), c, "#ffd98a"); c = s.mix(s.ramp(kind, .32, .28) if False else s.inv(s.ramp(kind, .25, .35)), c, "#3a1c18")
    c = s.mix(s.mul(s.edge(.07), .5), c, "#8ac0a4"); c = s.mix(s.mul(s.ramp(s.noise(7, 6, rough=.7), .58, .70), .35), c, "#7fb09a"); c = s.mix(s.mul(deep, .55), c, "#0c2c2c"); c = s.mix(ring, c, "#f0bc58"); c = mud(s, c, s.mul(s.ramp(s.add(dirt, s.mul(s.sub(s.noise(3, 6, rough=.7), .5), .9)), .62, .74), .92)); s.finish(c, s.add(.42, s.mul(fine, .2)), fine, .22, .010)
    s = flags(Surface("rubber")); gap, welt, dirt, under = (tint(s, i) for i in range(4)); n = s.noise(3, 5); c = s.mix(s.ramp(n, .3, .7), "#c89a62", "#e8c088"); c = s.mix(s.mul(under, .85), c, s.mix(s.ramp(n, .3, .7), "#6e4a30", "#9a6c44")); c = s.mix(gap, c, "#33201a"); c = s.mix(s.mul(welt, .7), c, "#5c3a22"); c = mud(s, c, s.mul(s.ramp(s.add(dirt, s.mul(s.sub(s.noise(4, 5), .5), .8)), .66, .80), .7)); s.finish(c, .8, s.noise(12, 4), .25, .010)
    s = flags(Surface("nail"), metal=.7); n = s.noise(8, 4); s.finish(s.mix(s.ramp(n, .3, .7), "#c8c0b0", "#fff4dc"), .35, n, .1, .004)
    s = flags(Surface("dark"), kind=.5); s.finish("#2a0e12", .8)
    s = flags(Surface("sock"), kind=.6); z, rib = tint(s, 0), tint(s, 1); w = s.ramp(s.math("SINE", s.mul(z, 13.0)), -.12, .12); c = s.mix(w, "#e0342c", "#fff0d0"); c = s.mix(s.mul(s.inv(rib), .25), c, "#8a1818"); s.finish(c, .9, s.noise(24, 3), .3, .010)
    s = flags(Surface("nose"), kind=.45); hole, front, lip, up = (tint(s, i) for i in range(4)); n = s.noise(1.7, 4); fine = s.noise(13, 4); c = s.mix(front, s.mix(s.ramp(n, .3, .7), "#d8785a", "#ec9470"), s.mix(s.ramp(n, .3, .7), "#e2483a", "#f26a50")); c = s.mix(s.mul(lip, .4), c, "#b83028"); c = s.mix(s.mul(s.ramp(s.noise(6, 6, rough=.7), .60, .72), .3), c, "#c02a2a"); c = s.mix(hole, c, "#3a0c10"); s.finish(c, s.add(.34, s.mul(fine, .15)), fine, .16, .008)
    s = flags(Surface("eye"), kind=.1); t, a, turn = tint(s, 0), tint(s, 1), tint(s, 2); c = s.mix(s.inv(s.ramp(t, .8, 1.5)), "#d8cdb0", "#fffdf4"); rays = s.ramp(s.math("SINE", s.mul(turn, 23.0)), -1, 1); iris = s.inv(s.ramp(t, .58, .60)); c = s.mix(iris, c, s.mix(s.ramp(t, .30, .58), s.mix(s.mul(rays, .5), "#5ab8f0", "#b0e8ff"), "#1a4a8a")); c = s.mix(s.mul(iris, s.ramp(t, .52, .58)), c, "#0c1c3a"); c = s.mix(s.inv(s.ramp(t, .33, .35)), c, "#0a0c14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("lid"), kind=.3); back = tint(s, 1); n = s.noise(3, 4); c = s.mix(s.ramp(n, .3, .7), "#226a60", "#3a9482"); c = s.mix(s.mul(back, .8), c, "#0c2c2c"); s.finish(c, .5, s.noise(20, 4), .2, .006)
    s = flags(Surface("tan"), kind=.3); n = s.noise(3, 5); c = s.mix(s.ramp(n, .3, .7), "#a8622a", "#d89048"); c = s.mix(s.mul(s.edge(.05), .5), c, "#f4c484"); s.finish(c, .55, s.noise(18, 4), .2, .006)
    s = flags(Surface("lace"), kind=.2); twist = s.ramp(s.math("SINE", s.add(s.mul(s.axis(1), 44.0), s.mul(s.axis(0), 34.0))), -.5, .5); c = s.mix(twist, "#e09a20", "#ffd85a"); s.finish(c, .8, twist, .25, .012)
    s = flags(Surface("shroom")); cap = tint(s, 0); dots = s.ramp(s.cells(4.0), .20, .26) if False else s.ramp(s.noise(5, 2), .60, .64); s.finish(s.mix(cap, "#f4e4c4", s.mix(dots, "#e07a28", "#fff0d8")), .6, s.noise(8, 3), .15, .006)
    s = flags(Surface("star"), kind=.8); s.finish(s.mix(s.edge(.10), "#ffb81e", "#fffbe0"), .3)
    s = flags(Surface("glass"), kind=.9); cap = tint(s, 0); s.finish(s.mix(cap, s.mix(s.ramp(s.math("SINE", s.mul(s.add(s.axis(0), s.mul(s.axis(1), .6)), 19.0)), -.1, .1), "#1f8a4a", "#f8e8b0"), "#e8b040"), .10)
    s = flags(Surface("hanky"), kind=.7); x, y = s.axis(0), s.axis(1); ex = s.math("ABSOLUTE", x); near = s.math("MAXIMUM", s.sub(ex, CLOTH[0] / 2 - .42), s.math("MAXIMUM", s.add(y, .42), s.sub(s.mul(y, -1.0), CLOTH[1] - .42))) if False else s.math("MAXIMUM", s.sub(ex, CLOTH[0] / 2 - .42), s.sub(s.math("ABSOLUTE", s.add(y, CLOTH[1] / 2)), CLOTH[1] / 2 - .42)); wx, wy = s.math("SINE", s.mul(x, 7.2)), s.math("SINE", s.mul(y, 7.2)); dot = s.ramp(s.mul(wx, wy), .72, .78); c = s.mix(dot, "#fff8ea", "#3a7ad0"); c = s.mix(s.mul(s.ramp(near, .0, .02), s.inv(s.ramp(near, .13, .15))), c, "#d8342c"); c = s.mix(s.mul(s.ramp(near, .24, .26), s.inv(s.ramp(near, .32, .34))), c, "#d8342c"); s.finish(c, .85, s.noise(16, 3), .1, .006)
    s = flags(Surface("fur"), kind=.0); pink, eye, shine = (tint(s, i) for i in range(3)); n = s.noise(7, 5, s.stretch(3, 8, 3)); c = s.mix(s.ramp(pink, .6, .9), s.mix(s.ramp(n, .3, .7), "#6c7c98", "#a4b4cc"), "#ffb0a8"); c = s.mix(eye, c, "#140c10"); c = s.mix(shine, c, "#ffffff"); s.finish(c, .8, n, .2, .008)


# ------------------------------------------------------------------ all together

def build():
    st = Soft("boot", 1024, ao=.35, margin=.0035); surfaces()
    for n, p in (("base", (0, 1.0, -.6)), ("shaft", (0, 3.5, -.6)), ("cuff", (0, 5.1, -.6)), ("toe", (0, 1.0, .9)), ("soleB", HINGE), ("soleF", HINGE)): bone(n, p)
    for n in ("nails", "inside", "sock", "nose", "eyeL", "eyeR", "lidUL", "lidUR", "lidDL", "lidDR", "browL", "browR", "flap", "star", "glass", "m0", "m1", "m2"): bone(n, (0, 0, 0))
    for n, s in (("wingL", -1), ("wingR", 1)): bone(n, WING * [s, 1, 1] * .72)
    for h in range(HAIR): [bone(f"l{h}_{i}", (0, i * STRAND / (NS - 1), 0)) for i in range(NS)]
    [bone(f"h{i}_{j}", ((i / (GRID[0] - 1) - .5) * CLOTH[0], -j / (GRID[1] - 1) * CLOTH[1], 0)) for i in range(GRID[0]) for j in range(GRID[1])]

    def part(name, k, own, *items, skin=None):
        """items: detailed form, surface, light form, cage, density. In the pictures every part stands in its place, for the bake they lie side by side."""
        st.model(name, (0, 0, 0) if LOOK else (k, 0, 0))
        for h, mat, l, cage, dens in items:
            if LOOK: [st.hi(moved(h, o), mat) for o in (own if isinstance(own, (list, tuple)) else [own])]
            else: st.add(h, mat, skin or name, l, cage, dens)
    mir = lambda g: g.scale(-1, 1, 1); at = lambda *p: (lambda g: g.move(*p)); here = lambda g: g; pair = lambda p, f=here: [lambda g: at(-p[0], *p[1:])(f(g)), lambda g: mir(at(-p[0], *p[1:])(f(g)))]; same = lambda v, n: (v, n, False)
    part("upper", 0, here, (upper(True), "leather", upper(False), .10, .95), skin=bend); part("sole", 7, here, (sole(True), "rubber", sole(False), .10, .7), skin=sole_skin)
    part("nails", 13, at(0, .06, 1.38), (nails(True), "nail", nails(False), .02, .4)); part("inside", 17, at(0, .36, 1.35), (inside(True), "dark", inside(False), .02, .3)); part("sock", 21, at(0, .30, 1.35), (sock(True), "sock", sock(False), .04, .8)); part("nose", 25, at(*NOSE), (nose(True), "nose", nose(False), .10, 1.15), skin=nose_skin)
    part("eyeL", 29, pair(EYE), (eyeball(True), "eye", eyeball(False), .02, 1.3)); COPIES["eyeL"] = [({"eyeL": "eyeR"}, same)]
    part("lidUL", 31, pair(EYE, lambda g: g.rot("x", -10)), (lid(ER + .045, True, True), "lid", lid(ER + .045, True, False), .05, .8)); mirror("lidUL", {"lidUL": "lidUR"}); part("lidDL", 33, pair(EYE, lambda g: g.rot("x", 20)), (lid(ER + .045, False, True), "lid", lid(ER + .045, False, False), .05, .5)); mirror("lidDL", {"lidDL": "lidDR"})
    part("browL", 35, pair((EYE[0], EYE[1] + .54, EYE[2] + .24)), (brow(True), "tan", brow(False), .04, .8)); mirror("browL", {"browL": "browR"}); part("crossed", 38, here, (crossed(True), "lace", crossed(False), .03, .8), skin=bend)
    hair = lambda q: (lambda k: (lambda i: [(f"l0_{i}", 1 - k + i), (f"l0_{i + 1}", k - i)])(min(int(k), NS - 2)))(float(np.clip(q[1] / STRAND, 0, 1)) * (NS - 1))
    part("strand", 42, [(lambda a: lambda g: g.rot("x", 25).rot("y", a).move(0, 5.2, -.6))(a) for a in (-150, -90, -40, 40, 90, 150)], (strand(True), "lace", strand(False), .03, .8), skin=hair); COPIES["strand"] = [({f"l0_{i}": f"l{h}_{i}" for i in range(NS)}, same) for h in range(1, HAIR)]
    part("flap", 45, at(0, 4.9, .30), (flap(True), "leather", flap(False), .05, .8)); part("puller", 48, here, (puller(True), "tan", puller(False), .03, .5), skin="cuff"); part("shroom", 51, here, (mushroom(True), "shroom", mushroom(False), .03, .7), skin="base")
    part("star", 54, [], (star(True), "star", star(False), .06, .6)); part("glass", 56, [], (glass(True), "glass", glass(False), .03, .5)); part("mouse", 59, [], (mouse(True), "fur", mouse(False), .04, 1.1), skin="m0"); COPIES["mouse"] = [({"m0": f"m{i}"}, same) for i in (1, 2)]
    part("hanky", 65, [], (hanky(True), "hanky", hanky(False), .02, .55), skin=hanky_skin); return st


LESS = {"leather": .66, "rubber": .95, "nose": .48, "eye": .7, "lid": .55, "lace": 1.0, "sock": .85, "dark": .6, "hanky": .7, "fur": .6, "shroom": .6, "glass": .6}

if __name__ == "__main__":
    st = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/boot"; mid = 3.1; V = [(35, 6), (0, 6), (90, 4), (200, 14), (12, 4, (0, 2.0, 1.6), 4.2), (20, -50, (0, .5, .5), 5.5)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, mid, 0), clay=True, samples=16, span=8.6, size=620)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, mid, 0), samples=30, span=8.6, size=700)
    if "bake" in DO:
        extra = {"rim": RIM, "hinge": HINGE, "nose": NOSE, "eye": EYE, "strand": STRAND, "joints": NS, "hair": HAIR, "grid": GRID, "cloth": CLOTH}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "boot", st.light, extra=extra); save(st, "boot-s", lighter(st, LESS), pictures=False, extra=extra)
