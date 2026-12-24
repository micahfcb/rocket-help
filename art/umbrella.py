"""Boss 7: an old seaside umbrella with a very long tongue. A greedy taster: it wants to lick everything once.
    python art/umbrella.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: to taste the whole world. Flaw: its tongue holds on to everything, and under its cloth it is terribly ticklish.
Checklist, written before the first shape
 1. Three black outlines: open, a wide roof with eight points on a thin stick; closed, a thin spindle; tongue out, a long soft line with a paddle at its end.
 2. 8.4 m tall. The open roof is 7 m wide. The face sits on the stick, just under the edge of the closed cloth, like under a hat brim.
 3. Cloth: eight pieces, red and cream, bleached by the sun at the top, salt at the hem. One blue patch with big stitches. One rib is bent.
 4. Inside: warm peach lining with thin ribs and struts. That is the ticklish place.
 5. Head: a turned bulb of varnished teak. Two big eyes in brass rings like portholes, with lids like small striped awnings. Coral lips.
 6. The tongue: pink, soft, matt like felt, a groove in the middle, wide and round at the end. 24 joints, so that it can roll up like a tape measure.
 7. The foot: the hook of the handle, thick and round, with a brass cap and three barnacles.
 8. Extra things: a broken rib that sticks out, a piece of land and a glass ball that stick to the tongue.
 9. Brightest: eyes and lining. Darkest: the mouth. The only large pink thing is the tongue.
"""
from boss import *

N, RIB, RINGS = 8, 3.75, (.36, .70, 1.0)                     # pieces of cloth, length of a rib, where the joints sit on it
OPEN = (86, 40); CROWN, HEAD = 7.70, 3.25                    # angle of a rib at the crown and at its tip, from straight down. Heights on the stick
EDGE, CHORD = .10, .945                                      # the hem is cut back between two ribs, and the cloth is tighter there


def outward(g):
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)); return g if vol > 0 else g.flip()


def loop(path, r, m, flat=1.0):
    """A closed ring of wire."""
    p = np.asarray(path, float); n = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; w = np.stack([t[:, 1], -t[:, 0], t[:, 2] * 0], 1); b = np.arange(m) / m * TAU; r = np.broadcast_to(r, n)
    v = np.concatenate([q + a * (np.cos(b)[:, None] * k + np.sin(b)[:, None] * np.array([0, 0, flat])) for q, k, a in zip(p, w, r)]); f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)]
    return outward(Geo(v, f, [(i * m, ((i + 1) % n) * m) for i in range(n)] + [(j, (j + 1) % m) for j in range(m)]))


# ------------------------------------------------------------------ the roof. Origin: the crown. Down is -y, a = 0 looks to +z

_u = np.linspace(0, 1.06, 400); _t = np.radians(OPEN[0] + (OPEN[1] - OPEN[0]) * _u ** 1.2); _du = _u[1] - _u[0]
_r = np.concatenate([[0], np.cumsum((np.sin(_t[1:]) + np.sin(_t[:-1])) / 2 * _du)]) * RIB; _y = -np.concatenate([[0], np.cumsum((np.cos(_t[1:]) + np.cos(_t[:-1])) / 2 * _du)]) * RIB
arc = lambda u: (np.interp(u, _u, _r), np.interp(u, _u, _y))
piece = lambda a: (np.asarray(a) / TAU * N) % 1                                        # 0 and 1 at the ribs, .5 in the middle of a piece
swell = lambda f: np.sin(np.pi * f)
cut_ = lambda f: 1 - EDGE * swell(f) ** 1.3                                            # how long the cloth is there


def roof(a, v, lift=0.0):
    """A point of the cloth. a: angle, v: 0 at the crown and 1 at the hem. `lift` is along the normal, roughly."""
    a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float)); f = piece(a); s = np.clip(swell(f), 0, 1); u = v * (1 - EDGE * s ** 1.3); r, y = arc(u); k = 1 - (1 - CHORD) * s; y = y + .10 * s * np.sin(np.pi * np.clip(v, 0, 1)) ** .8
    t = np.radians(OPEN[0] + (OPEN[1] - OPEN[0]) * u ** 1.2); return np.stack([(r * k + lift * np.cos(t)) * np.sin(a), y + lift * np.sin(t), (r * k + lift * np.cos(t)) * np.cos(a)], -1)


def where(q):
    """The way back: angle and v of a point near the cloth."""
    a = math.atan2(q[0], q[2]); f = float(piece(a)); r = math.hypot(q[0], q[2]) / (1 - (1 - CHORD) * float(swell(f))); return a, min(1.0, float(np.interp(r, _r, _u)) / float(cut_(f)))


def cloth_skin(q):
    """Two columns times two rings. Column 0 is a rib, column 1 is the middle of a piece."""
    a, v = where(q); c = (a / TAU * 2 * N) % (2 * N); i = int(c) % (2 * N); fa = c - int(c); j = (i + 1) % (2 * N); rows = [("crown", 0.0)] + [(k, r) for k, r in enumerate(RINGS)]
    for (n0, r0), (n1, r1) in zip(rows, rows[1:]):
        if v <= r1 or n1 == len(RINGS) - 1: break
    t = float(np.clip((v - r0) / (r1 - r0), 0, 1)); out = []
    for n, w in ((n0, 1 - t), (n1, t)): out += [("crown", w)] if n == "crown" else [(f"c{i}_{n}", w * (1 - fa)), (f"c{j}_{n}", w * fa)]
    return sorted(out, key=lambda k: -k[1])


def frame(i, k):
    """Place and turn of a joint of the cloth: x along the hem, y toward the crown, z out of the cloth."""
    a = i / (2 * N) * TAU; v = RINGS[k]; p = roof(a, v); y = unit(roof(a, v - .02) - p); x = np.array([math.cos(a), 0, -math.sin(a)]); z = unit(np.cross(x, y)); return p, np.stack([x, y, z], 1)


def cloth(d, inside):
    """One side of the cloth."""
    n, m = HI(d, N * 40, N * 6), HI(d, 110, 9); a = np.arange(n + 1) / n * TAU; v = np.linspace(.035, 1, m); V = np.concatenate([roof(a, x, -.045 if inside else .0) for x in v]); w = n + 1
    F = [(j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1) for j in range(m - 1) for i in range(n)]; S = [] if d else [(j * w + i, (j + 1) * w + i) for i in range(0, n + 1, n // 4) for j in range(m - 1)]
    g = Geo(V, F, S); mid = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]]); g = g if (mid[1] > 0) != inside else g.flip()
    if not d: return g
    A, X = np.tile(a, m), np.repeat(v, w); f = piece(A); near = np.minimum(f, 1 - f); num = np.floor((A / TAU * N + 1e-6) % N); wrinkle = .020 * np.sin(near * 60 + 5 * noise(g.v, .8, 1)) * np.exp(-near * 9) * (X > .2) + .035 * fbm(g.v, .7, 3)
    if inside: g = push(g, -.8 * wrinkle); return paint(g, np.exp(-(near * X / .012) ** 2), X, smoothstep(.5, 1.0, swell(f) * np.sin(np.pi * X)), num % 2)
    seam = np.exp(-(near * X / .010) ** 2); hem_ = np.exp(-((X - .955) / .006) ** 2); q = np.stack([(f - .50) / .25, (X - .68) / .145], 1); rag = np.abs(q).max(1) + .06 * noise(g.v, 3, 5); patch = smoothstep(1.04, 1.0, rag) * (num == 0); st = np.abs(rag - .90) < .045; along = np.where(np.abs(q[:, 0]) > np.abs(q[:, 1]), q[:, 1], q[:, 0]); stitch = st * (np.sin(along * 21) > .1) * patch
    g = push(g, wrinkle - .030 * seam - .018 * hem_ + .035 * patch + .03 * stitch); return paint(g, num % 2, X, patch * .5 + stitch * .5, np.maximum(seam, hem_))


def hem(d):
    """A rolled edge, so that the cloth has a thickness."""
    n = HI(d, N * 40, N * 6); a = np.arange(n) / n * TAU; p = roof(a, 1.0, -.022); m = HI(d, 14, 4); q = roof(a, .97, -.022); y = q - p; y /= np.linalg.norm(y, axis=1)[:, None]; t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; z = np.cross(t, y); z /= np.linalg.norm(z, axis=1)[:, None]; b = np.arange(m) / m * TAU + math.pi / 4
    v = np.concatenate([c + .062 * (np.cos(b)[:, None] * k + np.sin(b)[:, None] * l) for c, k, l in zip(p, y, z)]); f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)]
    g = outward(Geo(v, f, [(i * m, ((i + 1) % n) * m) for i in range(n)] + [(i * m + j, i * m + (j + 1) % m) for i in range(0, n, n // 4) for j in range(m)])); return paint(g, np.repeat(np.floor(a / TAU * N + 1e-6) % 2, m)) if d else g


def rib(d):
    """The first of eight ribs, under the cloth, with a knob at its tip."""
    n = HI(d, 60, 7); v = np.linspace(.03, 1.0, n); line = roof(np.zeros(n), v, -.10); g = sweep(line, np.interp(v, [0, 1], [.052, .042]), HI(d, 14, 3), up=(1, 0, 0), caps=False); tip, back = roof(0.0, 1.0, -.03), roof(0.0, .96, -.03); w = unit(tip - back); k = ball(.125, HI(d, 40, 6), HI(d, 24, 4)); return join(g, k.move(*(tip + .07 * w)))


def strut(d): return sweep([(0, y, 0) for y in np.linspace(0, 1, HI(d, 12, 2))], .036, HI(d, 14, 3), up=(1, 0, 0), caps=False)


def finial(d):
    p = [(0, .92), (.05, .86), (.09, .62), (.16, .52), (.12, .42), (.10, .30), (.27, .22), (.30, .13), (.46, .06), (.50, -.02), (.10, -.06)]; q = [tuple(k) for k in fillet(p, .03, 4)] if d else [p[i] for i in (0, 2, 3, 5, 7, 9, 10)]; return outward(lathe(q[::-1], HI(d, 90, 9), start=180))


# ------------------------------------------------------------------ the stick, the head and the foot. Origin: the lowest point of the hook

HOOK = .74


def hook(d):
    """The stick comes down, bends to +x and up again."""
    t = np.radians(np.linspace(180, 372, 14)); bow = [(HOOK + HOOK * math.cos(a), HOOK + .27 + HOOK * math.sin(a), 0) for a in t]; line = spline([(0, 2.45, 0), (0, 1.9, 0), (0, 1.4, 0)] + bow, HI(d, 160, 14)); s = np.linspace(0, 1, len(line)); return sweep(line, np.interp(s, [0, .3, .6, 1], [.17, .22, .27, .25]), HI(d, 40, 7), up=(0, 0, 1))


def hook_cap(d):
    e = np.radians(372); at = (HOOK + HOOK * math.cos(e), HOOK + .27 + HOOK * math.sin(e), 0); p = [(0, .34), (.17, .30), (.27, .16), (.29, 0), (.31, -.10), (.25, -.14)]; return outward(lathe((fillet(p, .04, 4) if d else np.array([p[i] for i in (0, 1, 2, 4, 5)]))[::-1], HI(d, 70, 8), start=180)).rot("z", 12).move(*at)


def barnacles(d):
    out = []
    for a, s, z in ((232, .20, .14), (262, .15, .10), (212, .12, -.08)):
        e = math.radians(a); c = np.array([HOOK + (HOOK + .20) * math.cos(e), HOOK + .27 + (HOOK + .20) * math.sin(e), z]); g = outward(lathe([(0, .25), (.35, .5), (.45, .75), (.62, .72), (1.0, 0)][::-1], HI(d, 40, 6), start=180)).scale(s, s, s).rot("z", a - 90); out.append(g.move(*c))
    return join(*out)


def stick(d): return sweep([(0, y, 0) for y in np.linspace(0, 1, HI(d, 40, 7))], .165, HI(d, 40, 7), up=(0, 0, 1), caps=False)


def runner(d):
    """Slides on the stick. The struts hang on it."""
    p = [(.18, .26), (.27, .24), (.29, .10), (.42, .06), (.42, -.06), (.27, -.10), (.25, -.34), (.18, -.36)]; return outward(lathe((fillet(p, .025, 3) if d else np.array([p[i] for i in (0, 1, 3, 4, 6, 7)]))[::-1], HI(d, 90, 9), start=180))


def head(d):
    """A turned bulb. The face looks to +z."""
    p = [(.18, 1.32), (.30, 1.30), (.34, 1.18), (.30, 1.08), (.52, .96), (.78, .62), (.90, .16), (.86, -.28), (.66, -.66), (.42, -.88), (.30, -.96), (.36, -1.06), (.32, -1.18), (.18, -1.20)]
    if d:
        q = np.asarray(fillet(p, .10, 6)); g = outward(lathe([tuple(k) for k in resample(np.c_[q, 0 * q[:, 0]], 170)[:, :2]][::-1], 200, start=180)); y = g.v[:, 1]; line = np.exp(-((y - .80) / .018) ** 2) + np.exp(-((y + .70) / .018) ** 2); return paint(push(g, -.022 * line), line)
    return outward(lathe([p[i] for i in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13)][::-1], 14, start=180))


EYE, ER = (.52, .46, .60), .50
MOUTH = (0, -.50, .74)


def eyeball(d):
    g = ball(ER, HI(d, 120, 14), HI(d, 80, 9)).rot("x", 90)
    if d: q = g.v / np.linalg.norm(g.v, axis=1)[:, None]; t = np.arccos(np.clip(q[:, 2], -1, 1)); paint(g, t, np.maximum(smoothstep(.15, .12, np.linalg.norm(q[:, :2] - [-.17, .20], axis=1)), .8 * smoothstep(.07, .05, np.linalg.norm(q[:, :2] - [.14, -.15], axis=1))) * (q[:, 2] > 0), np.arctan2(q[:, 0], q[:, 1]))
    return g


def bezel(d):
    """A brass ring around the eye, with four rivets."""
    a = np.linspace(0, TAU, HI(d, 160, 16), endpoint=False); g = loop(np.stack([.53 * np.sin(a), .53 * np.cos(a), a * 0 - .02], 1), .095, HI(d, 24, 5), .9)
    return join(g, *[ball(.045, 20, 12).move(.53 * math.sin(b), .53 * math.cos(b), .075) for b in np.radians([45, 135, 225, 315])]) if d else g


def lips(d):
    """A soft ring. The upper lip has a small bow."""
    a = np.linspace(0, TAU, HI(d, 200, 18), endpoint=False); x, y = .62 * np.sin(a), .33 * np.cos(a); bow = -.07 * np.exp(-(x / .13) ** 2) * (y > 0); r = .085 + .028 * np.abs(np.cos(a)) + .015 * np.exp(-((np.abs(x) - .22) / .14) ** 2) * (y > 0); return loop(np.stack([x, y + bow, -.10 * (x / .62) ** 2], 1), r, HI(d, 40, 6), .85)


def gullet(d): return ball(1, HI(d, 60, 12), HI(d, 40, 6)).scale(.62, .35, .26)


# ------------------------------------------------------------------ the tongue. It lies along +y, the tasting side looks to +z

LONG, NT = 6.0, 24
wide = lambda y: np.interp(y / LONG, [0, .10, .55, .82, .93, 1], [.30, .34, .37, .47, .53, .40])


def tongue(d):
    n, m = HI(d, 420, 38), HI(d, 72, 8); e_ = n // 5; ys = np.concatenate([np.linspace(0, LONG * .9, n - e_), LONG * (.9 + .1 * np.sin(np.linspace(0, math.pi / 2, e_ + 1)[1:]))]); v = []; b = np.arange(m) / m * TAU
    for y in ys:
        end = max(math.sqrt(max(0, 1 - max(0, (y / LONG - .90) / .10) ** 2)), .02); w = float(wide(y)) * end; h = float(np.interp(y / LONG, [0, .5, .85, 1], [.16, .13, .15, .11])) * end ** .5; c, s = np.cos(b), np.sin(b); x = w * np.sign(c) * np.abs(c) ** .8; z = h * np.sign(s) * np.abs(s) ** .75
        z = z - (s > .1) * (.075 if d else .05) * np.exp(-(x / .085) ** 2) * float(smoothstep(.95, .74, y / LONG)); v.append(np.stack([x, np.full(m, y), z], 1))
    v = np.concatenate(v); e = len(v); v = np.vstack([v, [[0, -.02, 0], [0, LONG + .005, 0]]]); f = [(k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i) for k in range(n - 1) for i in range(m)] + [((i + 1) % m, i, e) for i in range(m)] + [((n - 1) * m + i, (n - 1) * m + (i + 1) % m, e + 1) for i in range(m)]
    # Seams along both edges: one flat piece for the tasting side and one for the back.
    g = outward(Geo(v, f, [] if d else [(k * m + s, (k + 1) * m + s) for k in range(n - 1) for s in (0, m // 2)] + [((n - 1) * m + s, e + 1) for s in (0, m // 2)] + [(s, e) for s in (0, m // 2)]))
    if d:
        x, y, z = g.v.T; top = z > .02; r = np.random.RandomState(4); p = np.stack([r.uniform(-.5, .5, 420), r.uniform(.3, LONG - .1, 420)], 1); dots = np.zeros(len(x))
        for px, py in p:
            if abs(px) < .13 or abs(px) > wide(py) - .07: continue
            near = np.abs(y - py) < .08; dots[near] = np.maximum(dots[near], np.exp(-((x[near] - px) ** 2 + (y[near] - py) ** 2) / .036 ** 2))
        g = push(g, .022 * dots * top); return paint(g, dots * top, np.exp(-(x / .07) ** 2) * top, smoothstep(.70, 1.0, y / LONG), top.astype(float))
    return g


# ------------------------------------------------------------------ things that come later

def broken(d): return sweep(spline([(0, 0, 0), (.02, .5, .02), (-.05, 1.0, .05), (.10, 1.45, .0)], HI(d, 60, 5)), .048, HI(d, 14, 4), up=(1, 0, 0))


def land(d):
    """A small piece of a planet with grass on top. It sticks to the tongue."""
    if d: g = melt([ico(.62, 4).scale(1.1, .55, .9), ico(.45, 4).scale(1, .9, .9).move(.12, -.36, .05), ico(.30, 4).move(-.32, -.28, .1)], .03, 3); g = push(g, .05 * fbm(g.v, 2.4, 4)); return paint(g, smoothstep(.10, .20, g.v[:, 1] + .05 * noise(g.v, 5, 2)))
    return ball(1, 9, 6).scale(.74, .56, .62).move(.02, -.16, .02)


def glass(d):
    g = ball(.56, HI(d, 90, 12), HI(d, 60, 8)); c = outward(lathe([(0, .74), (.10, .72), (.15, .66), (.15, .50)][::-1], HI(d, 40, 7), start=180)); return paint(join(g, c), np.r_[np.zeros(len(g.v)), np.ones(len(c.v))]) if d else join(g, c)


# ------------------------------------------------------------------ surfaces

def salt(s, c, how=.5, scale=1.0):
    """White crusts where sea water dried."""
    return s.mix(s.mul(s.ramp(s.noise(3.2 / scale, 7, rough=.72), .56, .70), how), c, "#f4f2ea")


def surfaces():
    s = flags(Surface("cloth"), kind=.25); num, v, patch, seam = (tint(s, i) for i in range(4)); weave = s.math("SINE", s.mul(v, 900.0)); n = s.noise(1.1, 4); fine = s.noise(16, 4)
    red = s.mix(s.ramp(n, .3, .7), "#c22a22", "#e04a34"); cream = s.mix(s.ramp(n, .3, .7), "#f0dcb4", "#fff2d6"); c = s.mix(num, red, cream); bleach = s.mul(s.inv(s.ramp(s.add(v, s.mul(s.sub(n, .5), .5)), .05, .62)), .42); c = s.mix(bleach, c, s.mix(num, "#f09a80", "#fffaf0")); c = s.mix(s.mul(s.ramp(fine, .60, .78), .25), c, "#fff4e0")
    tide = s.ramp(s.add(v, s.mul(s.sub(s.noise(2.6, 5), .5), .22)), .86, .90); c = s.mix(s.mul(tide, .34), c, "#f6f0e2"); c = s.mix(s.mul(s.ramp(s.noise(4, 5), .60, .72), s.mul(tide, .5)), c, "#ffffff"); c = s.mix(s.mul(seam, .55), c, "#7a2a22")
    blue = s.mix(s.ramp(s.math("SINE", s.mul(s.axis(1), 60.0)), -.2, .2), "#2a5a9a", "#4a86c4"); c = s.mix(s.ramp(patch, .30, .45), c, blue); c = s.mix(s.ramp(patch, .75, .95), c, "#fff0c8"); s.finish(c, .80, s.add(s.mul(weave, .3), fine), .22, .010)
    s = flags(Surface("lining"), kind=.5); seam, v, belly, num = (tint(s, i) for i in range(4)); n = s.noise(1.3, 4); c = s.mix(num, s.mix(s.ramp(n, .3, .7), "#ff9a7c", "#ffb698"), s.mix(s.ramp(n, .3, .7), "#ffd2a8", "#ffe4c4")); c = s.mix(s.mul(belly, .40), c, "#ff7f86"); c = s.mix(s.mul(seam, .6), c, "#c85a4a"); c = s.mix(s.inv(s.ramp(v, .05, .25)), c, "#c8604e"); s.finish(c, .85, s.noise(18, 3), .2, .008)
    s = flags(Surface("hem"), kind=.25); num = tint(s, 0); s.finish(s.mix(num, "#8e1c1c", "#e8c890"), .75, s.noise(20, 3), .2, .005)
    for name, light, dark, r in (("brass", "#f2c060", "#b87a2c", .26), ("iron", "#c8d4de", "#7a8a98", .30)):
        s = flags(Surface(name), metal=.75 if name == "brass" else .6); n = s.noise(5, 5); cav = s.inv(s.cavity(.14, 1.2)); c = s.mix(s.ramp(n, .3, .7), dark, light); c = s.mix(s.mul(s.edge(.04), .6), c, "#fff0c0" if name == "brass" else "#f4faff"); c = s.mix(s.mul(s.ramp(s.add(s.mul(cav, .6), s.mul(s.sub(s.noise(4, 6, rough=.7), .5), 1.4)), .30, .50), .8), c, "#3f9a8c" if name == "brass" else "#a05a34"); s.finish(c, r, n, .12, .004)
    s = flags(Surface("wood")); ring = tint(s, 0); g = s.noise(2.4, 5, s.stretch(5, .7, 5), warp=.6); c = s.mix(s.ramp(g, .30, .70), "#8a3f1c", "#d07a3a"); c = s.mix(s.mul(s.ramp(s.noise(7, 6, s.stretch(6, .6, 6)), .56, .70), .5), c, "#5a2410"); c = s.mix(s.mul(ring, .7), c, "#3e1a10"); c = salt(s, c, .35); c = s.mix(s.mul(s.edge(.06), .45), c, "#f0b070"); s.finish(c, s.add(.26, s.mul(g, .2)), g, .12, .005)
    s = flags(Surface("barnacle")); y = s.noise(9, 4); s.finish(s.mix(s.ramp(s.cavity(.10), .3, .8), "#4a4a5c", s.mix(s.ramp(y, .3, .7), "#d8d0c4", "#fff8ec")), .8, y, .3, .01)
    s = flags(Surface("eye"), kind=.1); t, a, turn = tint(s, 0), tint(s, 1), tint(s, 2); c = s.mix(s.inv(s.ramp(t, .8, 1.5)), "#d8cdb0", "#fffdf4"); rays = s.ramp(s.math("SINE", s.mul(turn, 23.0)), -1, 1); iris = s.inv(s.ramp(t, .60, .62)); c = s.mix(iris, c, s.mix(s.ramp(t, .32, .60), s.mix(s.mul(rays, .5), "#ffb43a", "#ffe08a"), "#a8480e")); c = s.mix(s.mul(iris, s.ramp(t, .54, .60)), c, "#4a1a0a"); c = s.mix(s.inv(s.ramp(t, .33, .35)), c, "#0a0c14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("lid"), kind=.25); back = tint(s, 1); w = s.ramp(s.math("SINE", s.mul(s.axis(0), 21.0)), -.12, .12); c = s.mix(w, "#cc3426", "#ffeccc"); c = s.mix(s.mul(back, .8), c, "#6a2018"); s.finish(c, .7, s.noise(18, 3), .2, .005)
    s = flags(Surface("lips"), kind=.4); n = s.noise(2, 3); s.finish(s.mix(s.ramp(n, .3, .7), "#a4583c", "#cc7e60"), .48, s.noise(9, 3), .10, .006)
    s = flags(Surface("mouth")); s.finish("#3a0c1c", .5)
    s = flags(Surface("tongue"), kind=.65); dots, groove, tip, top = (tint(s, i) for i in range(4)); n = s.noise(1.5, 4); c = s.mix(top, s.mix(s.ramp(n, .3, .7), "#e8567c", "#f47094"), s.mix(s.ramp(n, .3, .7), "#ff7496", "#ff94ac")); c = s.mix(s.mul(groove, .65), c, "#d83e68"); c = s.mix(s.mul(dots, .55), c, "#ffc8d0"); c = s.mix(s.mul(tip, .30), c, "#ffa4b0"); s.finish(c, .62, s.noise(14, 3), .10, .006)
    s = flags(Surface("land"), kind=.0); grass = tint(s, 0); n = s.noise(4, 5); s.finish(s.mix(grass, s.mix(s.ramp(n, .3, .7), "#6a4a3a", "#a8785a"), s.mix(s.ramp(s.noise(9, 4), .3, .7), "#3f9a3a", "#8ad04a")), .85, n, .3, .02)
    s = flags(Surface("glass"), kind=.0); cap = tint(s, 0); s.finish(s.mix(cap, s.mix(s.ramp(s.math("SINE", s.mul(s.axis(1), 14.0)), -.1, .1), "#1a8ac0", "#f8f4e8"), "#e8b040"), .10)


# ------------------------------------------------------------------ all together

def build():
    st = Soft("umbrella", 1024, ao=.30, margin=.0035); surfaces(); rest = []
    for n in ("crown", "hook", "head", "runner", "eyeL", "eyeR", "ringL", "ringR", "lidUL", "lidUR", "lidDL", "lidDR", "lips", "gullet", "broken", "land", "glass"): bone(n, (0, 0, 0))
    for i in range(2 * N):
        for k in range(len(RINGS)): p, f = frame(i, k); bone(f"c{i}_{k}", p); rest.append(np.round(f.T.ravel(), 4).tolist())
    [bone(f"b{i}", (0, 0, 0)) for i in range(N)]; [bone(f"t{i}", (0, i * LONG / (NT - 1), 0)) for i in range(NT)]; [bone(f"s{i}", (0, i / 5, 0)) for i in range(6)]

    def part(name, k, own, *items, skin=None):
        """items: detailed form, surface, light form, cage, density. In the pictures every part stands in its place, for the bake they lie side by side."""
        st.model(name, (0, 0, 0) if LOOK else (k, 0, 0))
        for h, mat, l, cage, dens in items:
            if LOOK: [st.hi(moved(h, o), mat) for o in (own if isinstance(own, (list, tuple)) else [own])]
            else: st.add(h, mat, skin or name, l, cage, dens)
    mir = lambda g: g.scale(-1, 1, 1); at = lambda *p: (lambda g: g.move(*p)); top = at(0, CROWN, 0); face = lambda *p: at(p[0], HEAD + p[1], p[2]); pair = lambda p: [face(-p[0], *p[1:]), lambda g: face(*p)(mir(g))]; same = lambda v, n: (v, n, False)
    def chain(names, long):
        def fn(q): k = float(np.clip(q[1] / long, 0, 1)) * (len(names) - 1); i = min(int(k), len(names) - 2); t = k - i; return [(names[i], 1 - t), (names[i + 1], t)]
        return fn
    def turned(i):
        """The rib i is the first one, turned around the stick."""
        c, s = math.cos(i / N * TAU), math.sin(i / N * TAU); m = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); return ({f"c{j}_{k}": f"c{(j + 2 * i) % (2 * N)}_{k}" for j in range(2 * N) for k in range(len(RINGS))}, lambda v, n: (v @ m.T, n @ m.T, False))
    part("cloth", 0, top, (cloth(True, False), "cloth", cloth(False, False), .10, 1.0), (hem(True), "hem", hem(False), .03, .5), skin=cloth_skin)
    part("lining", 10, top, (cloth(True, True), "lining", cloth(False, True), .10, .62), skin=cloth_skin)
    part("rib", 20, [(lambda i: lambda g: top(g.rot("y", i * 360 / N)))(i) for i in range(N)], (rib(True), "brass", rib(False), .03, .9), skin=cloth_skin); COPIES["rib"] = [turned(i) for i in range(1, N)]
    part("strut", 26, [], (strut(True), "iron", strut(False), .02, .5), skin="b0"); COPIES["strut"] = [({"b0": f"b{i}"}, same) for i in range(1, N)]
    part("finial", 28, top, (finial(True), "brass", finial(False), .05, .8), skin="crown")
    part("hook", 31, at(0, 0, 0), (hook(True), "wood", hook(False), .05, .9), (hook_cap(True), "brass", hook_cap(False), .04, .8), (barnacles(True), "barnacle", barnacles(False), .02, .8), skin="hook")
    part("stick", 35, lambda g: g.scale(1, CROWN - 2.4, 1).move(0, 2.4, 0), (stick(True), "wood", stick(False), .04, .5), skin=chain([f"s{i}" for i in range(6)], 1.0)); part("runner", 37, at(0, CROWN - 2.0, 0), (runner(True), "brass", runner(False), .03, .7))
    part("head", 40, face(0, 0, 0), (head(True), "wood", head(False), .08, 1.2)); part("eyeL", 43, pair(EYE), (eyeball(True), "eye", eyeball(False), .02, 1.4)); COPIES["eyeL"] = [({"eyeL": "eyeR"}, same)]
    part("ringL", 45, pair((EYE[0], EYE[1], EYE[2] + .06)), (bezel(True), "brass", bezel(False), .03, .9)); COPIES["ringL"] = [({"ringL": "ringR"}, same)]
    part("lidUL", 47, [lambda g, p=p: p(g.rot("x", -14)) for p in pair(EYE)], (lid(ER + .045, True, True), "lid", lid(ER + .045, True, False), .05, 1.0)); mirror("lidUL", {"lidUL": "lidUR"}); part("lidDL", 49, [lambda g, p=p: p(g.rot("x", 24)) for p in pair(EYE)], (lid(ER + .045, False, True), "lid", lid(ER + .045, False, False), .05, .6)); mirror("lidDL", {"lidDL": "lidDR"})
    part("lips", 52, face(*MOUTH), (lips(True), "lips", lips(False), .04, 1.0)); part("gullet", 54, face(MOUTH[0], MOUTH[1], MOUTH[2] - .08), (gullet(True), "mouth", gullet(False), .02, .3))
    part("tongue", 57, lambda g: g.rot("y", 180).rot("x", 118).move(0, HEAD - .58, .66), (tongue(True), "tongue", tongue(False), .09, .9), skin=chain([f"t{i}" for i in range(NT)], LONG))
    if not LOOK: part("broken", 60, None, (broken(True), "brass", broken(False), .03, .4)); part("land", 63, None, (land(True), "land", land(False), .20, .5)); part("glass", 66, None, (glass(True), "glass", glass(False), .03, .5))
    return st, rest


LESS = {"cloth": .72, "lining": .6, "hem": .8, "brass": .7, "wood": .6, "lid": .55, "eye": .7, "tongue": .72, "lips": .6, "land": .7, "glass": .6, "barnacle": .6}

if __name__ == "__main__":
    st, rest = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/umbrella"; mid = 4.0; V = [(0, 4), (32, -6), (180, 6), (20, 34), (0, 2, (0, HEAD, 0), 4.0), (24, -30, (0, 5.6, 0), 8.0), (40, 10, (.4, 1.1, 0), 3.4), (90, 4)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, mid, 0), clay=True, samples=16, span=10, size=620)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, mid, 0), samples=30, span=10, size=700)
    if "bake" in DO:
        extra = {"n": N, "rib": RIB, "rings": RINGS, "open": OPEN, "edge": EDGE, "chord": CHORD, "frames": rest, "crownAt": CROWN, "headAt": HEAD, "eye": EYE, "mouth": MOUTH, "long": LONG, "tongue": NT, "stick": 6, "hook": HOOK}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "umbrella", st.light, extra=extra); save(st, "umbrella-s", lighter(st, LESS), pictures=False, extra=extra)
