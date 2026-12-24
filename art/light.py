"""Boss 10: an old traffic light that believes it is the most important person of the race track.
    python art/light.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: that everybody stops when it says stop, only once in its life. Flaw: nobody ever drove slowly here, so it became far too strict, and it cheats.
Checklist, written before the first shape
 1. Outline: a tall case with a wide board, a traffic cone as a hat, one bent leg in an old racing tyre, two long arms with huge white gloves.
 2. 9 m tall. The gloves are nearly as large as a lamp: they say the same as the lamps.
 3. The middle lamp is one big eye with enamel lids. Its hood is the brow. The lower lamp is its mouth: over it hangs a broom of a moustache.
 4. Deep hoods, black inside. The glass is nearly black when it is off. On: red with a cross, green with a star.
 5. Case: light petrol enamel, chipped down to orange primer and steel. Board: deep petrol with a cream border. Both must stay petrol in white noon light.
 6. Stickers of many races on the board. A dent. White leg with petrol stripes. Arms of black ribbed rubber.
 7. Gloves: four thick fingers, a rolled cuff, three seams on the back.
 8. A mirror ball that somebody can push into the red lamp.
 9. Brightest: gloves and moustache, and the lamp that is on. Darkest: the hoods inside and the glass that is off. Warmest: the cone.
10. A small violet race car for the farewell. It is the first one that ever stopped.
"""
from boss import *

RED, EYE, GREEN, TASH, SHOULDER, TOP, FLOOR = (0, 6.27, .52), (0, 5.10, .34), (0, 3.71, .52), (0, 4.41, 1.02), (1.02, 5.17, .02), 6.97, 2.97
ER, POLE, N, ARM = .70, (.42, 1.28, 2.14, 3.00), 6, 3.0


def outward(g):
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)); return g if vol > 0 else g.flip()


def line(q, w): return np.exp(-(q / w) ** 2)


def turned(points, n, m, d, fine=140, start=180):
    p = points if not d else [tuple(q[:2]) for q in spline([(a, b, 0) for a, b in points], fine)]; p = [(max(a, 0), b) for a, b in p]; p[0] = (0, p[0][1]); p[-1] = (0, p[-1][1]); return outward(lathe(p, n if not d else m, start=start))


def pillow(hw, hd, y0, y1, corner, n, m, power=5.0, rows_at=None):
    """A box with soft edges, made of rings along y, so that it can bend. `corner`: how round it is above and below."""
    H = (y1 - y0) / 2; t = np.sin(np.linspace(-math.pi / 2, math.pi / 2, m + 1)); t = np.sign(t) * np.abs(t) ** .75; ys = y0 + H + t * H; rows = []
    if rows_at: b = corner * np.array(rows_at); ys = np.concatenate([y0 + b, [y0 + H * .7, y0 + H, y0 + H * 1.3], (y1 - b)[::-1]]) # few rings, and most of them in the round corners
    near = np.clip((H - np.abs(ys - y0 - H)) / corner, 0, 1); k = np.sqrt(np.maximum(1 - (1 - near) ** 2, 0)); a = -math.pi / 2 - np.arange(n) / n * TAU
    for y, q in zip(ys, k):
        c, s = np.cos(a), np.sin(a); f = (np.abs(c) ** power + np.abs(s) ** power) ** (-1 / power); w, e = hw - corner * (1 - q), hd - min(corner, hd) * (1 - q) * .9; rows.append(np.stack([c * f * w, a * 0 + y, s * f * e], 1))
    v = np.concatenate([[[0, y0, 0]], *rows[1:-1], [[0, y1, 0]]]); r = len(rows) - 2; f = []; at = lambda i, j: 1 + i * n + j % n
    for j in range(n): f.append((0, at(0, j), at(0, j + 1))); f.append((len(v) - 1, at(r - 1, j + 1), at(r - 1, j)))
    for i in range(r - 1): f += [(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)) for j in range(n)]
    seams = [(at(i, 0), at(i + 1, 0)) for i in range(r - 1)] + [(0, at(0, 0)), (len(v) - 1, at(r - 1, 0))]; return outward(Geo(v, f, seams))


def case(d):
    g = pillow(1.0, .56, FLOOR, TOP, .30, HI(d, 480, 16), HI(d, 320, 9))
    if not d: return g
    x, y, z = g.v.T; groove = sum(line(y - q, .022) for q in (4.41, 5.57)) * (z > -.5); dent = np.exp(-(((x - .95) / .5) ** 2 + ((y - 6.05) / .42) ** 2 + ((z - .1) / .5) ** 2)); chip = smoothstep(.52, .60, noise(g.v, 3.4, 7) + .22 * smoothstep(.25, .0, np.minimum(np.abs(y - TOP), np.abs(y - FLOOR)))); chk = smoothstep(.0, .06, np.sin(z * 14) * np.sin(y * 14)) * (np.abs(x) > .93) * smoothstep(.55, .6, (np.abs(z) < .34).astype(float))
    return paint(push(g, -.030 * groove - .16 * dent - .012 * chip + .006 * fbm(g.v, 3, 3)), chip, chk, groove)


def board(d):
    """The wide plate behind the lamps, with a cream border and stickers."""
    g = pillow(1.52, .10, FLOOR - .26, TOP + .26, .62, HI(d, 420, 16), HI(d, 420, 8), 9.0, None if d else (0, .008, .12, .42, 1.0)).move(0, 0, .22)
    if not d: return g
    x, y, z = g.v.T; H, m = (TOP - FLOOR) / 2 + .26, (TOP + FLOOR) / 2; q = np.stack([np.abs(x) - (1.52 - .62), np.abs(y - m) - (H - .62)], 1); dist = -(np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .62); border = smoothstep(.055, .075, dist) * smoothstep(.215, .195, dist); g = push(g, .025 * border + .005 * fbm(g.v, 5, 3))
    return paint(g, border)


def stickers():
    """Of all the races that it has seen. Only in the detailed model."""
    out = []
    for cx, cy, r, kind, a in ((1.16, 3.25, .20, 1, .2), (-1.17, 3.55, .19, 2, -.3), (-1.16, 6.50, .20, 3, .3), (1.17, 3.88, .15, 4, .4), (1.16, 6.62, .18, 2, 0), (-1.16, 3.05, .14, 1, .5)):
        g = lathe([(q * r, .012 * (1 - q ** 8)) for q in np.linspace(0, 1, 60)][::-1], 200, start=180).rot("x", 90); u, w = g.v[:, 0], g.v[:, 1]; p, an = np.hypot(u, w), np.arctan2(u, w)
        if kind == 1: inner = smoothstep(.0, .02, r * .62 - np.sqrt(u ** 2 + (w - .55 * np.abs(u) + .01) ** 2) * 1.05); c = .30
        elif kind == 2: inner = smoothstep(0, .02, r * (.52 + .24 * np.cos(an * 5)) - p); c = .55
        elif kind == 3: inner = (np.sin(u * 32) * np.sin(w * 32) > 0) * (p < r * .74); c = .95
        else: inner = smoothstep(.02, .0, np.abs(p - r * .5) - .025); c = .75
        out.append(moved(paint(g, np.where(inner > .5, c, .08)), lambda q: q.rot("z", math.degrees(a)).move(cx, cy, .322)))
    return both(*out)


def hood(R, L, d, low=122, seam=.07):
    """A deep hood around a lamp, open below. Origin: the middle of the glass."""
    n = HI(d, 200, 11); a = np.radians(np.linspace(-low, low, n)); m = HI(d, 34, 1); v, f = [], []
    for q in a:
        long = L * (.30 + .70 * max(math.cos(q * .74), 0) ** 1.2); z = np.linspace(0, long, m + 1); flare = R * (1 + .07 * (z / L)); rim = [(R * 1.07 * 1 + seam * .5, long + .02)] if d else []
        ring_ = [(r, t) for r, t in zip(flare, z)] + rim + [(r + seam, t) for r, t in zip(flare[::-1], z[::-1])]; v += [(r * math.sin(q), r * math.cos(q), t) for r, t in ring_]
    k = len(v) // n
    for i in range(n - 1): f += [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for j in range(k - 1)]
    f += [tuple(range(k))[::-1], tuple((n - 1) * k + j for j in range(k))]; half = m if not d else m; g = Geo(v, f, [(i * k + half, (i + 1) * k + half) for i in range(n - 1)] + [(i * k + half + 1, (i + 1) * k + half + 1) for i in range(n - 1)] if not d else []); g = g if g.v[k // 4, 1] < 9 else g
    if d: j = np.tile(np.arange(k), n); inner = (j <= m).astype(float); return paint(g, inner, 0, 0)
    return g


def collar(R, d):
    """The ring in which a hood and a glass sit."""
    pr = [(R - .02, .10), (R + .13, .10), (R + .15, .03), (R + .13, -.12), (R - .02, -.12)]; pr = pr if not d else [tuple(q[:2]) for q in fillet([(a, b, 0) for a, b in pr], .02, 6)]; g = lathe(pr, HI(d, 160, 14), start=180).rot("x", 90); return paint(g, 0, 0, 0) if d else g


def glass(R, mark):
    def make(d):
        g = ball(R, HI(d, 200, 14), HI(d, 130, 5)).rot("x", 90).scale(1, 1, .42)
        if not d: return g
        x, y = g.v[:, 0] / R, g.v[:, 1] / R; p, a = np.hypot(x, y), np.arctan2(x, y); front = g.v[:, 2] > 0
        if mark == "cross": u, w = (x + y) * .7071, (x - y) * .7071; m = smoothstep(.02, -.02, np.minimum(np.maximum(np.abs(u) - .60, np.abs(w) - .155), np.maximum(np.abs(w) - .60, np.abs(u) - .155)))
        else: t = np.abs(((a / TAU * 5 + .5) % 1) - .5) * 2; m = smoothstep(.02, -.02, p - (.66 - .36 * np.minimum(t, 1) ** .8))
        cell = np.sin(x * 26) * np.sin(y * 26); return paint(push(g, .010 * cell * (1 - m) + .02 * m), m * front, p)
    return make


def eyeball(d):
    g = ball(ER, HI(d, 140, 16), HI(d, 90, 10)).rot("x", 90)
    if d: q = g.v / np.linalg.norm(g.v, axis=1)[:, None]; t = np.arccos(np.clip(q[:, 2], -1, 1)); paint(g, t, np.maximum(smoothstep(.13, .11, np.linalg.norm(q[:, :2] - [-.17, .20], axis=1)), .8 * smoothstep(.065, .045, np.linalg.norm(q[:, :2] - [.15, -.15], axis=1))) * (q[:, 2] > 0), np.arctan2(q[:, 0], q[:, 1]))
    return g


def tash(d):
    """The right half of the moustache. It is a worn broom. Origin in the middle."""
    n = HI(d, 160, 9); t = np.linspace(0, 1, n); p = spline([(-.04, 0, 0), (.34, .05, .04), (.78, -.10, -.04), (1.16, -.12, -.20), (1.42, .14, -.30)], n); r = np.interp(t, [0, .10, .35, .7, .92, 1], [.17, .25, .29, .21, .10, .03]); g = sweep(p, r, HI(d, 160, 8), up=(0, 0, 1), shape=None).scale(1, 1.0, .85)
    if not d: return g
    a = np.arctan2(g.v[:, 2], g.v[:, 1] - np.interp(g.v[:, 0], p[:, 0], p[:, 1])); hair = np.sin(a * 13 + 2.5 * np.sin(g.v[:, 0] * 5)) + .5 * np.sin(a * 29 + g.v[:, 0] * 9); return paint(push(g, .020 * hair + .02 * noise(g.v * [2, 6, 6], 1, 3)), smoothstep(-.6, .9, hair), smoothstep(.9, 1.35, g.v[:, 0]))


def cone(d):
    """A traffic cone as a hat. It is soft and can bend."""
    g = turned([(0, .10), (.66, .10), (.72, .16), (.66, .24), (.50, .78), (.335, 1.30), (.19, 1.76), (.14, 1.83), (0, 1.86)], 14, 170, d, 170); foot = pillow(.92, .92, 0, .14, .07, HI(d, 200, 12), HI(d, 24, 2), 6.0)
    if not d: return join(g, foot)
    y = g.v[:, 1]; band = smoothstep(.52, .54, y) * smoothstep(.92, .90, y) + smoothstep(1.18, 1.20, y) * smoothstep(1.46, 1.44, y); scar = smoothstep(.48, .53, noise(g.v * [1, 2.2, 1], 3.0, 4)); return both(paint(push(g, .010 * fbm(g.v, 4, 3) + .010 * band), band, scar), paint(push(foot, .008 * fbm(foot.v, 5, 3)), 0, .15))


def pole(d):
    g = outward(sweep(np.stack([(t := np.linspace(0, 1, HI(d, 300, 14))) * 0, .30 + t * 2.97, t * 0], 1), .205, HI(d, 90, 9), up=(0, 0, 1)))
    if not d: return g
    x, y, z = g.v.T; a = np.arctan2(x, z) / TAU; st = ((y * 1.35 + a) % 1); stripe = smoothstep(.02, .05, st) * smoothstep(.47, .44, st); return paint(push(g, .006 * fbm(g.v, 6, 3)), stripe, smoothstep(.50, .56, noise(g.v, 4.5, 3)))


def socket(d): g = turned([(0, 0), (.42, 0), (.44, .10), (.36, .22), (.26, .34), (0, .36)], 12, 110, d); return paint(g, .0, 0) if d else g


def tyre(d):
    """An old racing tyre that lies flat. Its leg stands in the middle."""
    a = np.linspace(0, TAU, HI(d, 120, 10), endpoint=False); pr = [(.84 + .40 * np.sign(math.cos(q)) * abs(math.cos(q)) ** .75, .37 + .36 * np.sign(math.sin(q)) * abs(math.sin(q)) ** .8) for q in a]; n = HI(d, 260, 18); k = len(pr); an = math.pi + np.arange(n) / n * TAU
    v = [(r * math.sin(b), y, r * math.cos(b)) for b in an for r, y in pr]; f = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)]; g = outward(Geo(v, f, [(j, (j + 1) % k) for j in range(k)] + [(i * k + k // 2, ((i + 1) % n) * k + k // 2) for i in range(n)] if not d else []))
    if not d: return g
    x, y, z = g.v.T; r = np.hypot(x, z); b = np.arctan2(x, z); side = smoothstep(.62, .70, y); ring_ = side * smoothstep(.76, .78, r) * smoothstep(.98, .96, r) * (np.sin(b * 4) > -.55); tread = smoothstep(1.12, 1.20, r) * np.maximum(line(((b * 26 / TAU + y * 1.4) % 1) - .5, .10), line(((b * 26 / TAU - y * 1.4) % 1) - .5, .08)); return paint(push(g, -.035 * tread + .010 * ring_ + .008 * fbm(g.v, 5, 3)), ring_, tread)


def hub(d): g = turned([(0, .10), (.52, .10), (.56, .30), (.44, .44), (.20, .47), (0, .47)], 14, 140, d); return paint(g, 0, 0) if d else g


def arm(d):
    """Ribbed rubber. It hangs on a chain of joints along y."""
    n = HI(d, 260, 14); t = np.linspace(0, 1, n); g = outward(sweep(np.stack([t * 0, t * ARM, t * 0], 1), .125 if not d else .125 + .020 * np.sin(t * ARM * 34), HI(d, 60, 6), up=(0, 0, 1))); return paint(g, 0, 0) if d else g


def shoulder(d): g = ball(.27, HI(d, 90, 10), HI(d, 50, 6)); return paint(g, 0, 0) if d else g


def tipped(t): return np.interp(t, [0, .5], [.93, 1.02]) * np.sqrt(np.maximum(1 - np.clip((t - .72) / .285, 0, 1) ** 2, .0025))


def hand(d):
    """The right glove. The wrist is the origin, the fingers go up, the palm looks to +z and the thumb to -x."""
    palm = ball(1, HI(d, 140, 11), HI(d, 90, 6)).scale(.46, .50, .25).move(0, .56, 0); out = [palm]
    for a, x, L, r in ((-15, -.27, .66, .165), (0, .0, .76, .175), (15, .27, .66, .165)):
        t = np.linspace(0, 1, HI(d, 80, 5)) if d else np.array([0, .4, .75, .93, 1.0]); s, c = math.sin(math.radians(a)), math.cos(math.radians(a)); p = np.stack([x + t * L * s, .78 + t * L * c, .05 * np.sin(t * 3)], 1); out.append(sweep(p, r * np.interp(t, [0, .5, .85, 1], [.92, 1, .92, .45]) if not d else r * tipped(t), HI(d, 46, 7), up=(0, 0, 1)))
    t = np.linspace(0, 1, HI(d, 80, 5)); p = spline([(-.26, .40, .03), (-.56, .58, .08), (-.72, .90, .08)], len(t)); out.append(sweep(p, .165 * np.interp(t, [0, .5, .85, 1], [1.0, 1.05, .95, .45]) if not d else .168 * tipped(t), HI(d, 46, 7), up=(0, 0, 1)))
    cuff = lathe([(.0, -.04), (.24, -.04), (.33, .02), (.34, .12), (.27, .20), (0, .20)] if not d else [tuple(q[:2]) for q in fillet([(0, -.04, 0), (.24, -.04, 0), (.33, .02, 0), (.34, .12, 0), (.27, .20, 0), (0, .20, 0)], .05, 8)], HI(d, 100, 10), start=180); out.append(cuff)
    if not d: return join(*out)
    res = []
    for i, g in enumerate(out):
        x, y, z = g.v.T; seam = (sum(line(x - q * (1 + .35 * (y - .5)), .022) for q in (-.17, 0, .17)) * smoothstep(-.02, -.10, z) * smoothstep(.34, .44, y) * smoothstep(.82, .72, y)) if i == 0 else x * 0; res.append(paint(push(g, -.030 * seam + .010 * fbm(g.v, 4, 3)), seam, 1 if i == 5 else 0))
    return both(*res)


def hand_skin(q):
    finger = q[0] > -.47 - .30 * max(0., q[1] - .78); t = float(smoothstep(.72, 1.02, q[1])) if finger else 0.; th = float(smoothstep(-.36, -.58, q[0])) * (not finger)
    w = sorted([("handR", 1 - t - th), ("fingR", t), ("thumbR", th)], key=lambda k: -k[1]); return w


def car(d):
    """A round race car that looks at you: two lamps as eyes, and an air intake that smiles. Origin on the ground, front +z."""
    def shape(g, c): return paint(g, c) if d else g
    body = ball(1, HI(d, 200, 14), HI(d, 130, 8)).scale(1.08, .56, 1.9).move(0, .80, 0)
    if d:
        x, y, z = body.v.T; front = z > .6; smile = front * smoothstep(.02, -.02, np.maximum(np.abs(y - .62 - .16 * x ** 2) - .085, np.abs(x) - .58)); stripe = np.abs(np.abs(x) - .16) < .09; num = np.hypot(x, (y - 1.24) * 1.0) < 0; body = push(body, -.05 * smile); body = paint(body, np.where(smile > .5, .30, np.where(stripe, .55, .08)))
    out = [body, shape(ball(1, HI(d, 120, 10), HI(d, 80, 5)).scale(.62, .46, .80).move(0, 1.28, -.25), .30), shape(ball(1, HI(d, 90, 8), HI(d, 60, 5)).scale(.36, .36, .36).move(0, 1.62, -.30), .95)]
    for s in (-1, 1):
        out.append(shape(ball(.27, HI(d, 90, 9), HI(d, 60, 5)).scale(1, 1, .7).move(.56 * s, 1.02, 1.42), .75))
        for z, r, w in ((1.05, .52, .40), (-1.15, .60, .48)):
            pr = [(0, -w / 2), (r * .82, -w / 2), (r, -w / 4), (r, w / 4), (r * .82, w / 2), (0, w / 2)]; pr = pr if not d else [tuple(q[:2]) for q in fillet([(a, b, 0) for a, b in pr], .06, 6)]; g = outward(lathe(pr, HI(d, 90, 10), start=180)).rot("z", 90).move(1.18 * s, r, z); k = np.hypot(g.v[:, 1] - r, g.v[:, 2] - z) if d else 0; out.append(paint(g, np.where(k < r * .5, .55, .30)) if d else g)
    wing = pillow(1.05, .24, 0, .12, .06, HI(d, 120, 8), HI(d, 20, 2), 6.0).move(0, 1.62, -1.55); out.append(shape(wing, .55)); out += [shape(pillow(.06, .12, 1.0, 1.66, .04, HI(d, 40, 5), HI(d, 20, 2), 4.0).move(.6 * s, 0, -1.55), .30) for s in (-1, 1)]
    return both(*out) if d else join(*out)


def mirror_ball(d): g = join(ball(.47, HI(d, 120, 14), HI(d, 80, 8))); return paint(g, smoothstep(.10, .08, np.abs(g.v[:, 1] + .02))) if d else g
def cap(d): g = turned([(0, .40), (.13, .42), (.14, .56), (.05, .58), (0, .60)], 8, 60, d); return paint(g, 0) if d else g


# ------------------------------------------------------------------ surfaces

def surfaces():
    s = flags(Surface("case", metal=.1), metal=.1); chip, chk, groove = (tint(s, i) for i in range(3)); n = s.noise(1.6, 5); c = s.mix(s.ramp(n, .3, .7), "#2a8c96", "#4cb4ba"); c = s.mix(s.mul(chk, .9), c, "#efe6cc"); c = s.mix(s.mul(s.ramp(s.noise(26, 3), .62, .68), .4), c, "#1c5e68"); c = s.mix(chip, c, s.mix(s.ramp(s.noise(4, 4), .42, .56), "#d87430", "#9aa4ac")); c = s.mix(s.mul(s.edge(.08), .8), c, "#e08a48"); s.finish(c, s.add(.28, s.mul(chip, .4)), n, .12, .008)
    s = flags(Surface("board")); border = tint(s, 0); n = s.noise(2, 5); c = s.mix(s.ramp(n, .3, .7), "#0f4a56", "#1a6672"); c = s.mix(s.mul(s.ramp(s.noise(9, 4, s.stretch(1, 6, 1)), .62, .70), .4), c, "#4a9aa0"); c = s.mix(border, c, s.mix(s.ramp(s.noise(5, 5), .50, .66), "#fff0cc", "#d0b88c")); s.finish(c, .5, n, .12, .006)
    s = flags(Surface("sticker")); col = tint(s, 0); n = s.noise(5, 5); p = s.mix(s.ramp(col, .18, .20), "#fff6e0", "#ff5a78"); p = s.mix(s.ramp(col, .42, .44), p, "#ffc22e"); p = s.mix(s.ramp(col, .64, .66), p, "#38a8e8"); p = s.mix(s.ramp(col, .84, .86), p, "#20242c"); p = s.mix(s.mul(s.ramp(n, .56, .66), .5), p, "#c0a880"); s.finish(p, .4, n, .1, .004)
    s = flags(Surface("hood")); inner = tint(s, 0); n = s.noise(3, 5); c = s.mix(s.ramp(n, .3, .7), "#22747e", "#3c9ca2"); c = s.mix(s.mul(s.edge(.05), .9), c, "#f0a060"); c = s.mix(inner, c, "#0a0d11"); s.finish(c, s.add(.30, s.mul(inner, .5)), n, .10, .006)
    s = flags(Surface("collar", metal=.4), metal=.4); n = s.noise(4, 4); s.finish(s.mix(s.mul(s.edge(.04), .7), s.mix(s.ramp(n, .3, .7), "#3a444c", "#5c6870"), "#c4ccd2"), .4, n, .15, .005)
    for name, dark, col, kind in (("redglass", "#a80c10", "#f02a20", .3), ("greenglass", "#0a7c3c", "#1cc860", .4)): s = flags(Surface(name), kind=kind); m, p = tint(s, 0), tint(s, 1); c = s.mix(s.ramp(p, .2, 1.0), col, dark); c = s.mix(m, c, "#fff6e0"); s.finish(c, .10, s.noise(8, 2), .05, .004)
    s = flags(Surface("eye"), kind=.1); t, a, turn = tint(s, 0), tint(s, 1), tint(s, 2); c = s.mix(s.inv(s.ramp(t, .8, 1.5)), "#d8cdb0", "#fffdf4"); rays = s.ramp(s.math("SINE", s.mul(turn, 25.0)), -1, 1); iris = s.inv(s.ramp(t, .60, .62)); c = s.mix(iris, c, s.mix(s.ramp(t, .32, .60), s.mix(s.mul(rays, .5), "#ffb020", "#ffe070"), "#c05c08")); c = s.mix(s.mul(iris, s.ramp(t, .54, .60)), c, "#5a2808"); c = s.mix(s.inv(s.ramp(t, .33, .35)), c, "#0a0c14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("lid")); back = tint(s, 1); n = s.noise(3, 4); c = s.mix(s.ramp(n, .3, .7), "#23666e", "#3a9298"); c = s.mix(s.mul(s.edge(.03), .6), c, "#f0a060"); c = s.mix(s.mul(back, .8), c, "#0c2228"); s.finish(c, .34, s.noise(20, 4), .15, .005)
    s = flags(Surface("tash"), kind=.5); h, end = tint(s, 0), tint(s, 1); c = s.mix(h, "#c89860", "#fff2d4"); c = s.mix(s.mul(end, .35), c, "#e0a868"); s.finish(c, .7, s.noise(16, 4), .15, .006)
    s = flags(Surface("cone"), kind=.2); band, scar = tint(s, 0), tint(s, 1); n = s.noise(2, 5); c = s.mix(s.ramp(n, .3, .7), "#f0560e", "#ff7c1e"); c = s.mix(band, c, s.mix(s.ramp(n, .3, .7), "#ece4d0", "#fffaf0")); c = s.mix(s.mul(scar, .55), c, "#7a4a34"); c = s.mix(s.mul(s.cavity(.2), .3), c, "#a03008"); s.finish(c, .42, s.noise(14, 4), .15, .008)
    s = flags(Surface("pole")); st, chip = tint(s, 0), tint(s, 1); n = s.noise(3, 5); c = s.mix(st, s.mix(s.ramp(n, .3, .7), "#e8ddc4", "#fff6e2"), s.mix(s.ramp(n, .3, .7), "#1c5660", "#2f7f86")); c = s.mix(s.mul(chip, .8), c, "#a87850"); s.finish(c, .36, n, .15, .006)
    s = flags(Surface("rubber")); mark, tread = tint(s, 0), tint(s, 1); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#20222a", "#343842"); c = s.mix(mark, c, s.mix(s.ramp(n, .3, .7), "#d8c8a4", "#f8ecd0")); c = s.mix(s.mul(s.ramp(s.noise(3, 5), .52, .72), .45), c, "#b08a58"); c = s.mix(s.mul(tread, .7), c, "#101116"); s.finish(c, .72, s.noise(20, 4), .2, .008)
    s = flags(Surface("steel", metal=.4), metal=.4); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#7c868e", "#b4bec4"); c = s.mix(s.mul(s.ramp(s.noise(3, 5), .5, .66), .7), c, "#a86434"); s.finish(c, .4, n, .2, .006)
    s = flags(Surface("glove"), kind=.6); seam, cuff = tint(s, 0), tint(s, 1); n = s.noise(3, 4); c = s.mix(s.ramp(n, .3, .7), "#f4ecdc", "#fffdf6"); c = s.mix(s.mul(s.cavity(.10), .55), c, "#b8a0a0"); c = s.mix(s.mul(seam, .75), c, "#5c5a68"); s.finish(c, .78, s.noise(26, 4), .15, .006)
    s = flags(Surface("mirror", metal=.8), metal=.8, kind=.8); m = tint(s, 0); c = s.mix(m, "#f4e4ff", "#ff6ab0"); s.finish(c, .08)
    s = flags(Surface("car"), kind=.7); col = tint(s, 0); n = s.noise(3, 5); c = s.mix(s.ramp(col, .18, .20), s.mix(s.ramp(n, .3, .7), "#6a34c8", "#8a52ea"), "#1c1c26"); c = s.mix(s.ramp(col, .42, .44), c, "#fff2d8"); c = s.mix(s.ramp(col, .64, .66), c, "#ffe89a"); c = s.mix(s.ramp(col, .84, .86), c, "#ff8a1e"); s.finish(c, .30, n, .10, .004)
    s = flags(Surface("gold", metal=.6), metal=.6, kind=.8); s.finish("#f0b840", .25)


# ------------------------------------------------------------------ all together

def build():
    st = Soft("light", 1024, ao=.35, margin=.0035); surfaces(); O0 = (0, 0, 0)
    for n, p in (("body", O0), *[(f"p{i}", (0, y, 0)) for i, y in enumerate(POLE)], ("low", (0, FLOOR, 0)), ("up", (0, 4.97, 0))): bone(n, p)
    for n in ("car", "red", "hoodR", "eye", "lidU", "lidD", "hoodE", "green", "hoodG", "tashR", "tashL", "hat"): bone(n, O0)
    bone("tip", (0, .95, 0))
    for n in ("ball", "handR", "handL", "fingR", "fingL", "thumbR", "thumbL"): bone(n, {"f": (0, .86, 0), "t": (-.36, .46, 0)}.get(n[0], O0) if n[-1] != "L" or n[0] == "h" else {"f": (0, .86, 0), "t": (.36, .46, 0)}[n[0]])
    for h in range(2):
        for i in range(N): bone(f"a{h}_{i}", (0, i * ARM / (N - 1), 0))

    def part(name, k, own, *items, skin=None):
        st.model(name, O0 if LOOK else (k, 0, 0))
        for h, mat, l, cage, dens in items:
            if LOOK: [st.hi(moved(h, o), mat) for o in (own if isinstance(own, (list, tuple)) else [own])]
            else: st.add(h, mat, skin or name, l, cage, dens)
    at = lambda q: (lambda g: g.move(*q)); here = lambda g: g; same = lambda v, n: (v, n, False); mir = lambda g: g.scale(-1, 1, 1); body2 = two("low", "up", 3.55, 6.35)
    def spine(q):
        y = float(np.clip((q[1] - POLE[0]) / (POLE[1] - POLE[0]), 0, 2.999)); i = int(y); t = y - i; t = t * t * (3 - 2 * t); return [(f"p{i}", 1 - t), (f"p{i + 1}", t)] if t < .5 else [(f"p{i + 1}", t), (f"p{i}", 1 - t)]
    def limb(q): y = float(np.clip(q[1] / ARM * (N - 1), 0, N - 1.001)); i = int(y); t = y - i; t = t * t * (3 - 2 * t); return [(f"a0_{i}", 1 - t), (f"a0_{i + 1}", t)] if t < .5 else [(f"a0_{i + 1}", t), (f"a0_{i}", 1 - t)]
    tip = two("hat", "tip", .25, 1.65)
    part("case", 0, here, (case(True), "case", case(False), .09, .7), skin=body2); part("board", 5, here, (board(True), "board", board(False), .09, .8), (stickers(), "sticker", None, 0, 0), skin=body2)
    part("red", 10, at(RED), (glass(.50, "cross")(True), "redglass", glass(.50, "cross")(False), .05, 1.2)); part("green", 12, at(GREEN), (glass(.50, "star")(True), "greenglass", glass(.50, "star")(False), .05, 1.2))
    part("hoodR", 14, [at(RED), at(GREEN)], (hood(.56, 1.0, True), "hood", hood(.56, 1.0, False), .03, .6), (collar(.52, True), "collar", collar(.52, False), .03, .4)); COPIES["hoodR"] = [({"hoodR": "hoodG"}, same)]
    part("hoodE", 17, at((EYE[0], EYE[1], .52)), (hood(.82, 1.0, True, 84), "hood", hood(.82, 1.0, False, 84), .04, .6))
    part("eye", 20, at(EYE), (eyeball(True), "eye", eyeball(False), .045, 1.3)); part("lidU", 23, at(EYE), (lid(ER + .05, True, True), "lid", lid(ER + .05, True, False), .09, .7)); part("lidD", 26, at(EYE), (lid(ER + .05, False, True), "lid", lid(ER + .05, False, False), .09, .5))
    part("tashR", 29, [at(TASH), lambda g: mir(at(TASH)(g))], (tash(True), "tash", tash(False), .08, .8)); mirror("tashR", {"tashR": "tashL"}); part("hat", 33, at((0, TOP + .24, 0)), (cone(True), "cone", cone(False), .06, .8), skin=tip)
    part("pole", 37, here, (pole(True), "pole", pole(False), .04, .7), skin=spine); part("body", 40, here, (tyre(True), "rubber", tyre(False), .06, .7), (hub(True), "steel", hub(False), .05, .4)); part("socket", 44, at((0, FLOOR - .28, 0)), (socket(True), "steel", socket(False), .05, .4), skin="low")
    part("arm", 47, [lambda g: g.rot("z", -150).move(*SHOULDER), lambda g: g.rot("z", 150).move(-SHOULDER[0], *SHOULDER[1:])], (arm(True), "rubber", arm(False), .04, .5), (shoulder(True), "steel", shoulder(False), .03, .4), skin=limb); COPIES["arm"] = [({f"a0_{i}": f"a1_{i}" for i in range(N)}, same)]
    part("handR", 50, [lambda g: g.move(2.9, 5.7, .3), lambda g: mir(g.move(2.9, 5.7, .3))], (hand(True), "glove", hand(False), .06, 1.0), skin=hand_skin); mirror("handR", {"handR": "handL", "fingR": "fingL", "thumbR": "thumbL"})
    part("ball", 54, at((2.6, .47, 1.2)), (mirror_ball(True), "mirror", mirror_ball(False), .03, .5), (cap(True), "gold", cap(False), .03, .3)); part("car", 60, at((4.2, 0, 0)), (car(True), "car", car(False), .08, .8)); return st


LESS = {"case": .7, "board": .7, "redglass": .7, "greenglass": .7, "hood": .7, "collar": .5, "eye": .65, "lid": .55, "tash": .7, "cone": .65, "pole": .8, "rubber": .6, "steel": .5, "glove": .6, "mirror": .5, "gold": .5, "arm": .8, "car": .7}

if __name__ == "__main__":
    st = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/light"; mid = 4.6; V = [(0, 4), (32, 8), (90, 4), (200, 10), (10, 0, (0, 5.1, .4), 4.6), (20, 12, (2.2, 6.1, .3), 3.6)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, mid, 0), clay=True, samples=16, span=10, size=620)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, mid, 0), samples=30, span=10, size=700)
    if "bake" in DO:
        extra = {"red": RED, "eye": EYE, "green": GREEN, "tash": TASH, "shoulder": SHOULDER, "top": TOP, "floor": FLOOR, "pole": POLE, "arm": ARM, "joints": N}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "light", st.light, extra=extra); save(st, "light-s", lighter(st, LESS), pictures=False, extra=extra)
