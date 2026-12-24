"""Boss 9: an iron pot on two hen's legs. It cooks as other hens lay eggs: with much noise, and very proud.
    python art/pot.py <picture folder> [clay|color|bake|quick] [to=<folder for the model files>]

Want: that somebody eats its soup and says "Mmmh". Flaw: it is hot-headed, and everything boils over. Without its fire it is a poor cold thing.
Checklist, written before the first shape
 1. Outline: a round belly, a lid like a hat with a comb, long bent hen's legs, and under the belly a fire basket. Without the lid: a wide open bowl.
 2. 7 m tall. The legs are 2.6 m of that, so that the fire hangs free between them, also from the front.
 3. Black iron, but never a hole: blue-grey with grey worn edges, a brass band with rivets, speckles, scratches down to the bright metal.
 4. The lid: cream enamel with a blue edge, chipped, and a red comb as its knob.
 5. Face on the belly: big eyes with red lids like a hen, brass brows, a beak of brass in two halves.
 6. Two brass handles are its wings. White feather trousers, yellow scaly shins, feet with three toes and one behind.
 7. The basket: an iron bowl with slots, coals, three hangers.
 8. Inside: pumpkin soup with carrots and peas. It is the target and the warmest thing. Three dumplings.
 9. Brightest: lid, trousers, eyes. Reddest: comb and lids. Darkest: the belly, and it still shows the sky.
"""
from boss import *

RIM, SEAT, EYE, ER, BEAK, WING, HIP = 2.80, 2.78, (.57, 1.86, 1.22), .52, (0, 1.12, 1.58), (1.60, 1.70, .10), (1.00, .42, -.10)
L1, L2, HANG = 1.42, 1.50, 1.02
BODY = [(0, 0), (.45, .01), (.85, .07), (1.22, .25), (1.54, .62), (1.71, 1.12), (1.67, 1.60), (1.49, 2.04), (1.37, 2.32), (1.42, 2.52), (1.56, 2.68), (1.58, 2.77), (1.50, 2.82), (1.38, 2.79), (1.28, 2.62), (1.22, 2.35), (1.26, 2.05), (1.18, 1.80), (0, 1.75)]


def outward(g):
    vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)); return g if vol > 0 else g.flip()


def line(q, w): return np.exp(-(q / w) ** 2)


def turned(points, n, m, d, fine=None):
    """A turned shape from an outline of (radius, height). The light one uses the points as they are."""
    p = points if not d else [tuple(q[:2]) for q in spline([(a, b, 0) for a, b in points], fine or 160)]; p = [(max(a, 0), b) for a, b in p]; p[0] = (0, p[0][1]); p[-1] = (0, p[-1][1]); return outward(lathe(p, n if not d else m, start=180))


def body(d):
    g = turned(BODY, 26, 280, d, 260)
    if not d: return g
    x, y, z = g.v.T; r = np.hypot(x, z); a = np.arctan2(x, z); inner = ((r < 1.40) & (y > 1.7) & (r < np.interp(y, [1.7, 2.04, 2.32, 2.6, 2.84], [1.62, 1.42, 1.30, 1.40, 1.46]))).astype(float); out = 1 - inner; band = out * smoothstep(2.10, 2.13, y) * smoothstep(2.36, 2.33, y); rivet = band * smoothstep(.055, .035, np.hypot((((a / TAU * 22) % 1) - .5) * TAU / 22 * 1.42, y - 2.23)); rim = out * smoothstep(2.62, 2.70, y); ring = out * (line(y - .60, .02) + line(y - .70, .02)); dent = smoothstep(.52, .75, noise(g.v, 3.2, 5))
    g = push(g, .035 * band + .045 * rivet + .02 * rim - .03 * dent * out * (1 - band) + .022 * ring + .012 * fbm(g.v, 6, 3)); return paint(g, inner, np.clip(band + rim, 0, 1), rivet, smoothstep(.9, .1, y))


def soup(d):
    g = ball(1.26, HI(d, 200, 20), HI(d, 100, 6)).scale(1, .13, 1)
    if not d: return g
    x, y, z = g.v.T; k = np.zeros(len(x)); h = .02 * fbm(g.v, 3, 3)
    for i, (cx, cz, cr) in enumerate(((.45, .55, .24), (-.55, .20, .27), (.10, -.55, .25), (-.15, .85, .20), (.78, -.18, .22))): q = np.hypot(x - cx, z - cz); on = smoothstep(cr, cr - .03, q) * (y > 0); k = np.maximum(k, on * .5); h += .07 * on - .02 * line(q - cr * .55, .03) * on
    for cx, cz in ((.05, .15), (.75, .35), (-.75, .65), (-.35, -.25), (.5, -.75), (-.8, -.35), (.35, .95), (-.5, .95)): q = np.hypot(x - cx, z - cz); on = smoothstep(.095, .07, q) * (y > 0); k = np.maximum(k, on); h += .06 * on
    return paint(push(g, h), k, smoothstep(.95, 1.2, np.hypot(x, z)))


def lid_(d):
    g = turned([(0, .92), (.45, .87), (.95, .66), (1.34, .32), (1.60, .12), (1.70, .03), (1.68, -.07), (1.50, -.09), (1.34, .02), (.9, .42), (0, .70)], 26, 260, d, 200)
    if not d: return g
    x, y, z = g.v.T; r = np.hypot(x, z); inner = (y < np.interp(r, [0, .9, 1.34, 1.5, 1.7], [.80, .53, .16, .0, -.2])).astype(float); edge = (1 - inner) * smoothstep(1.50, 1.54, r); groove = (1 - inner) * line(r - 1.48, .02); chip = smoothstep(.63, .66, noise(g.v, 4.5, 11)) * smoothstep(1.30, 1.6, r) * (1 - inner) + smoothstep(.70, .72, noise(g.v, 3.0, 2)) * (1 - inner); g = push(g, -.025 * groove - .014 * chip + .008 * fbm(g.v, 2, 3)); return paint(g, inner, edge, np.clip(chip, 0, 1), 0)


def comb(d):
    """Four round teeth, one behind the other, and a thick root."""
    out = [ball(q, HI(d, 60, 9), HI(d, 40, 6)).scale(.50, 1.12, .95).move(0, y, z) for z, y, q in ((.52, 1.12, .27), (.20, 1.36, .34), (-.18, 1.36, .34), (-.52, 1.14, .28))]; root = sweep(spline([(0, .78, .70), (0, .98, .42), (0, 1.04, 0), (0, .98, -.42), (0, .78, -.72)], HI(d, 50, 6)), .17 * np.sin(np.linspace(.02, math.pi - .02, HI(d, 50, 6))) ** .5, HI(d, 24, 6), up=(1, 0, 0)); return join(*out, root)


def handle(d):
    ring = sweep(spline([(-.04, .36, 0), (.42, .50, 0), (.86, .28, 0), (.92, -.16, 0), (.52, -.46, 0), (-.04, -.36, 0)], HI(d, 90, 10)), .135, HI(d, 30, 6), up=(0, 0, 1)); ends = [ball(.21, HI(d, 40, 7), HI(d, 26, 5)).move(.02, y, 0) for y in (.36, -.36)]; return join(ring, *ends)


def eyeball(d):
    g = ball(ER, HI(d, 120, 14), HI(d, 80, 9)).rot("x", 90)
    if d: q = g.v / np.linalg.norm(g.v, axis=1)[:, None]; t = np.arccos(np.clip(q[:, 2], -1, 1)); paint(g, t, np.maximum(smoothstep(.15, .12, np.linalg.norm(q[:, :2] - [-.17, .20], axis=1)), .8 * smoothstep(.07, .05, np.linalg.norm(q[:, :2] - [.14, -.15], axis=1))) * (q[:, 2] > 0), np.arctan2(q[:, 0], q[:, 1]))
    return g


def brow(d):
    n = HI(d, 60, 7); x = np.linspace(-.52, .52, n); return sweep(np.stack([x, .11 * np.cos(x * 2.6), .10 * np.cos(x * 3)], 1), .135 * np.sqrt(np.maximum(1 - (x / .58) ** 2, .05)), HI(d, 30, 6), up=(0, 0, 1))


def beak(up):
    """One half. The hinge is at the origin, the point looks to +z and a little down."""
    def make(d):
        g = ball(1, HI(d, 120, 12), HI(d, 70, 8)).rot("x", 90); x, y, z = g.v.T; t = np.clip(z, 0, 1); w = 1 - .72 * t ** 1.5; L, W, H = (.98, .50, .40) if up else (.72, .42, .27); flat = np.where((y < 0) if up else (y > 0), .25, 1.0)
        v = np.stack([x * W * w, y * H * flat * w + ((.10 - .34 * t ** 2.2) if up else (-.05 - .02 * t)), z * np.where(z > 0, L, .35)], 1); g = Geo(v, g.f, g.seams)
        if d: q = np.minimum(np.linalg.norm(v - [.17, .30, .30], axis=1), np.linalg.norm(v - [-.17, .30, .30], axis=1)) if up else np.full(len(v), 9.); hole = smoothstep(.085, .06, q); g = paint(push(g, -.04 * hole + .008 * fbm(g.v, 5, 3)), hole, 0, smoothstep(.0, -.05, y) if up else smoothstep(.0, .05, y), 0)
        return g
    return make


def thigh(d):
    """Feather trousers from the hip down to the heel. y runs down."""
    n, m = HI(d, 200, 9), HI(d, 160, 12); t = np.linspace(0, 1, n); r = np.interp(t, [0, .08, .3, .55, .8, .93, 1], [.10, .32, .47, .49, .37, .25, .06]); g = outward(sweep(np.stack([t * 0, .25 - t * (L1 + .28), .06 * np.sin(t * 3)], 1), r, m, up=(0, 0, 1)))
    if not d: return g
    x, y, z = g.v.T; a = np.arctan2(x, z) / TAU; row = (-y + .3) * 3.7; k = np.floor(row); f = row - k; u = (a * 8 + .5 * (k % 2)) % 1; tip = np.clip(1 - f - 1.1 * np.abs(u - .5) ** 2 * 2, 0, 1); edge = f + .9 * (np.abs(u - .5) * 2) ** 2; h = np.where(edge < 1, edge, edge - 1.0); quill = line(u - .5, .04) * (edge < 1); g = push(g, .050 * h - .010 * quill); return paint(g, h, quill, smoothstep(-1.0, -1.4, y), 0)


def shin(d):
    n, m = HI(d, 160, 6), HI(d, 60, 7); t = np.linspace(0, 1, n); g = outward(sweep(np.stack([t * 0, .10 - t * (L2 + .12), t * 0], 1), np.interp(t, [0, .06, .15, .5, .9, 1], [.08, .20, .155, .125, .16, .13]), m, up=(0, 0, 1)))
    if not d: return g
    x, y, z = g.v.T; f = (-y * 7.5) % 1; front = smoothstep(-.02, .05, z); gap = front * (line(f - .0, .09) + line(f - 1, .09)); g = push(g, .012 * front * np.sin(f * math.pi) - .010 * gap); return paint(g, gap, 0, 0, 0)


def foot(d):
    """The right one. Three toes in front and one behind. The ankle is the origin, the ground is .16 below."""
    out = []
    for a, L in ((-32, .92), (0, 1.10), (32, .92), (180, .55)):
        n = HI(d, 90, 6); t = np.linspace(0, 1, n); s, c = math.sin(math.radians(a)), math.cos(math.radians(a)); p = np.stack([t * L * s, -.02 - .02 * t + .06 * np.sin(t * 3.0) * (1 - t), t * L * c], 1); r = .135 + (.022 * np.sin(t * L * 17) if d else 0) - .035 * t; toe = sweep(p, r, HI(d, 36, 7), up=(0, 1, 0)); n = HI(d, 40, 4); u = np.linspace(0, 1, n); q = np.stack([(L - .02 + u * .30) * s, -.03 + .05 * np.sin(u * 3) - .11 * u ** 2, (L - .02 + u * .30) * c], 1); claw = sweep(q, .10 * (1 - .82 * u), HI(d, 24, 5), up=(0, 1, 0))
        if d: gap = np.exp(-(((toe.v[:, 0] * s + toe.v[:, 2] * c) * 5.4 % 1 - .5) / .12) ** 2) * (toe.v[:, 1] > -.02); out += [paint(toe, gap, 0), paint(claw, 0, 1)]
        else: out += [toe, claw]
    out.append(ball(.20, HI(d, 40, 8), HI(d, 26, 5)).scale(1, .8, 1.1)); return both(*out) if d else join(*out)


foot_skin = lambda q: (lambda t: [("toeR", t), ("footR", 1 - t)] if t > .5 else [("footR", 1 - t), ("toeR", t)])(float(smoothstep(.15, .45, q[2])))


def grate(d):
    """The fire basket. It hangs on the bottom of the pot, which is the origin."""
    bowl = turned([(0, -.50), (.30, -.47), (.55, -.32), (.70, -.06), (.76, .02), (.72, .07), (.62, .04), (.50, -.18), (0, -.28)], 16, 200, d, 140).move(0, -HANG, 0); rods = [sweep(spline([(.70 * math.sin(a), -HANG, .70 * math.cos(a)), (.86 * math.sin(a), -HANG + .45, .86 * math.cos(a)), (.80 * math.sin(a), .06, .80 * math.cos(a))], HI(d, 40, 4)), .055, HI(d, 20, 4), up=(0, 1, .01)) for a in np.radians([60, 180, 300])]
    if not d: return join(bowl, *rods)
    x, y, z = bowl.v.T; y = y + HANG; r = np.hypot(x, z); a = np.arctan2(x, z); out = (r > np.interp(y, [-.5, -.28, -.18, .04], [.0, .1, .54, .68])).astype(float); u = np.abs(((a / TAU * 12) % 1) - .5) * TAU / 12 * .6; slot = out * smoothstep(.075, .055, u) * smoothstep(-.36, -.32, y) * smoothstep(-.07, -.10, y); bowl = push(bowl, -.05 * slot + .01 * fbm(bowl.v, 6, 3)); return both(paint(bowl, slot, 0, out), *[paint(q, 0, 1, 1) for q in rods])


def coals(d):
    rnd = np.random.RandomState(4); out = []
    for k in range(7): a, r, s = k * 2.4, .16 + .24 * (k % 3) / 2, .17 + .05 * rnd.rand(); g = ball(s, HI(d, 50, 6), HI(d, 34, 4)).scale(1.2, .8, 1); g = g.rot("y", rnd.rand() * 180).rot("z", rnd.rand() * 50); g = push(g, .05 * fbm(g.v * 1.0, 6, 3)) if d else g; out.append(g.move(r * math.sin(a), -HANG - .10 + .10 * rnd.rand(), r * math.cos(a)))
    return join(*out)


def dumpling(d):
    """Dough, closed on top with folds that turn a little."""
    n, m = HI(d, 180, 14), HI(d, 110, 9); g = ball(.46, n, m).scale(1.05, .86, 1.05); x, y, z = g.v.T; g = Geo(np.stack([x, y + .16 * line(np.hypot(x, z), .12) * (y > 0), z], 1), g.f, g.seams)
    if not d: return g
    x, y, z = g.v.T; r = np.hypot(x, z); a = np.arctan2(x, z); fold = np.abs(np.sin(a * 4 + r * 4)) * smoothstep(-.16, .16, y) * smoothstep(.02, .12, r); return paint(push(g, .085 * fold - .05 * smoothstep(-.1, .2, y)), smoothstep(-.12, .12, y) * (1 - fold) ** 1.5, smoothstep(.62, .7, noise(g.v, 8, 2)))


def spoon(d):
    """A long wooden spoon. The middle of its cup is the origin, and the handle goes up."""
    stick = sweep(spline([(0, .10, -.10), (0, .50, -.24), (.02, 1.8, -.20), (0, 3.25, -.12)], HI(d, 120, 7)), np.interp(np.linspace(0, 1, HI(d, 120, 7)), [0, .1, .85, .95, 1], [.10, .10, .115, .15, .06]), HI(d, 30, 6), up=(0, 0, 1)); cup = turned([(0, -.26), (.22, -.21), (.35, -.02), (.37, .06), (.31, .05), (.18, -.10), (0, -.13)], 12, 120, d, 90).scale(1, 1, 1.15)
    return both(paint(stick, 0), paint(cup, smoothstep(-.12, .02, cup.v[:, 1]) * 0 + (np.hypot(cup.v[:, 0], cup.v[:, 2]) < .30) * (cup.v[:, 1] > -.16))) if d else join(stick, cup)


def dish(d):
    """A small bowl with a blue edge, for children."""
    g = turned([(0, -.22), (.20, -.22), (.22, -.16), (.40, .02), (.47, .20), (.44, .23), (.36, .06), (0, .02)], 14, 160, d, 110)
    if not d: return g
    r, y = np.hypot(g.v[:, 0], g.v[:, 2]), g.v[:, 1]; return paint(g, 0, smoothstep(.13, .16, y), 0, 0)


def sip(d):
    g = ball(.40, HI(d, 80, 10), HI(d, 40, 4)).scale(1, .10, 1).move(0, .13, 0); return paint(g, 0, 0) if d else g


# ------------------------------------------------------------------ surfaces

def surfaces():
    s = flags(Surface("iron", metal=.25), metal=.25, kind=.3); inner, brass, rivet, low = (tint(s, i) for i in range(4)); n = s.noise(1.8, 5); fine = s.noise(24, 5); scr = s.ramp(s.noise(5, 4, s.stretch(1.5, 9, 1.5)), .66, .72); c = s.mix(s.ramp(n, .3, .7), "#36425a", "#586884"); c = s.mix(s.mul(s.ramp(fine, .60, .68), .35), c, "#8492ac"); c = s.mix(s.mul(scr, .35), c, "#8d9ab0"); c = s.mix(s.mul(low, .55), c, "#5a3a34"); c = s.mix(s.mul(s.edge(.09), .85), c, "#a8b4c6")
    b = s.mix(s.ramp(s.noise(3, 5), .3, .7), "#b87a28", "#eebc58"); b = s.mix(rivet, b, "#ffe09a"); c = s.mix(brass, c, b); c = s.mix(inner, c, "#4a2418"); s.finish(c, s.sub(s.add(.36, s.mul(fine, .22)), s.mul(brass, .15)), fine, .25, .012)
    s = flags(Surface("soup"), kind=.5); k, rim = tint(s, 0), tint(s, 1); n = s.noise(3, 5, warp=.6); c = s.mix(s.ramp(n, .3, .7), "#e87414", "#f8a02c"); c = s.mix(s.ramp(k, .30, .45), c, "#f04c10"); c = s.mix(s.ramp(k, .70, .85), c, "#7ccc3a"); c = s.mix(s.mul(rim, .4), c, "#c85a10"); s.finish(c, .22, n, .1, .006)
    s = flags(Surface("enamel"), kind=.2); inner, edge, chip = (tint(s, i) for i in range(3)); n = s.noise(2, 4); c = s.mix(s.ramp(n, .3, .7), "#efe2c4", "#fff8e6"); c = s.mix(s.mul(s.ramp(s.noise(30, 2), .66, .70), .5), c, "#8a94a8"); c = s.mix(edge, c, "#2f62b4"); c = s.mix(chip, c, "#3a4050"); c = s.mix(inner, c, "#c8bca4"); s.finish(c, s.add(.14, s.mul(chip, .46)), n, .08, .006)
    s = flags(Surface("red"), kind=.4); n = s.noise(2.5, 5); c = s.mix(s.ramp(n, .3, .7), "#c42a26", "#ec4a3a"); c = s.mix(s.mul(s.edge(.06), .4), c, "#ff9a80"); s.finish(c, .24, n, .15, .010)
    s = flags(Surface("lidred"), kind=.4); back = tint(s, 1); n = s.noise(3, 4); c = s.mix(s.ramp(n, .3, .7), "#c03028", "#e04c3c"); c = s.mix(s.mul(back, .8), c, "#3a1018"); s.finish(c, .4, s.noise(20, 4), .2, .006)
    s = flags(Surface("brass", metal=.5), metal=.5, kind=.35); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#c08430", "#f4c668"); c = s.mix(s.mul(s.cavity(.08), .5), c, "#6a3c18"); c = s.mix(s.mul(s.edge(.05), .6), c, "#fff0b8"); s.finish(c, .26, s.noise(20, 4), .12, .005)
    s = flags(Surface("horn"), kind=.35); hole, inside = tint(s, 0), tint(s, 2); n = s.noise(3, 5, s.stretch(4, 4, 1.2)); c = s.mix(s.ramp(n, .3, .7), "#f0962a", "#ffc04a"); c = s.mix(s.mul(s.edge(.05), .5), c, "#ffe8a0"); c = s.mix(s.mul(inside, .8), c, "#a83a28"); c = s.mix(hole, c, "#5a2412"); s.finish(c, .28, n, .12, .006)
    s = flags(Surface("eye"), kind=.1); t, a, turn = tint(s, 0), tint(s, 1), tint(s, 2); c = s.mix(s.inv(s.ramp(t, .8, 1.5)), "#d8cdb0", "#fffdf4"); rays = s.ramp(s.math("SINE", s.mul(turn, 23.0)), -1, 1); iris = s.inv(s.ramp(t, .56, .58)); c = s.mix(iris, c, s.mix(s.ramp(t, .30, .56), s.mix(s.mul(rays, .5), "#f0a030", "#ffd870"), "#9a4a10")); c = s.mix(s.mul(iris, s.ramp(t, .50, .56)), c, "#3a1a0c"); c = s.mix(s.inv(s.ramp(t, .33, .35)), c, "#0a0c14"); c = s.mix(a, c, "#ffffff"); s.finish(c, .06)
    s = flags(Surface("feather"), kind=.0); h, quill, low = (tint(s, i) for i in range(3)); c = s.mix(s.ramp(h, .0, .55), "#e4c6a4", "#fff8ea"); c = s.mix(s.mul(quill, .3), c, "#e4c49c"); c = s.mix(s.mul(low, .4), c, "#e8b070"); s.finish(c, .85, s.noise(18, 4, s.stretch(3, 1, 3)), .15, .006)
    s = flags(Surface("skin"), kind=.0); gap, claw = tint(s, 0), tint(s, 1); n = s.noise(4, 4); c = s.mix(s.ramp(n, .3, .7), "#f0a030", "#ffc850"); c = s.mix(s.mul(gap, .7), c, "#b05c18"); c = s.mix(claw, c, s.mix(s.ramp(n, .3, .7), "#4a3c40", "#7a6a68")); s.finish(c, .5, n, .15, .006)
    s = flags(Surface("basket", metal=.3), metal=.3, kind=.6); slot, rod, out = (tint(s, i) for i in range(3)); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#4a4448", "#7a7072"); c = s.mix(s.mul(s.edge(.05), .7), c, "#c0b0a0"); c = s.mix(slot, c, "#ff9a30"); s.finish(c, s.add(.5, s.mul(slot, .4)), n, .2, .008)
    s = flags(Surface("coal"), kind=.7); n = s.noise(5, 5); s.finish(s.mix(s.ramp(n, .42, .60), "#2a2024", "#ff8a2a"), .9, n, .3, .012)
    s = flags(Surface("dough"), kind=.8); fold, spot = tint(s, 0), tint(s, 1); c = s.mix(s.ramp(s.noise(3, 4), .3, .7), "#f4dcae", "#fff4d8"); c = s.mix(s.mul(fold, .85), c, "#c07c3c"); c = s.mix(s.mul(spot, .5), c, "#7cb84a"); s.finish(c, .45, s.noise(10, 4), .1, .006)


def more_surfaces():
    s = flags(Surface("wood"), kind=.0); wet = tint(s, 0); n = s.noise(3, 5, s.stretch(5, .7, 5)); c = s.mix(s.ramp(n, .3, .7), "#b06a34", "#e0a45c"); c = s.mix(s.mul(s.edge(.05), .5), c, "#f4cc8c"); c = s.mix(s.mul(wet, .7), c, "#e8861c"); s.finish(c, .6, n, .2, .006)


# ------------------------------------------------------------------ all together

def build():
    st = Soft("pot", 1024, ao=.35, margin=.0035); surfaces(); more_surfaces()
    for n, p in (("body", (0, .6, 0)), ("rim", (0, 2.6, 0))): bone(n, p)
    for n in ("soup", "lid", "wingR", "wingL", "eyeL", "eyeR", "lidUL", "lidUR", "lidDL", "lidDR", "browL", "browR", "beakU", "beakD", "thighR", "thighL", "shinR", "shinL", "footR", "footL", "grate", "d0", "d1", "d2", "spoon", "dish0", "dish1"): bone(n, (0, 0, 0))
    for n in ("toeR", "toeL"): bone(n, (0, 0, .28))
    B = L1 + L2 + .05 - HIP[1]

    def part(name, k, own, *items, skin=None):
        st.model(name, (0, 0, 0) if LOOK else (k, 0, 0))
        for h, mat, l, cage, dens in items:
            if LOOK: [st.hi(moved(h, o), mat) for o in (own if isinstance(own, (list, tuple)) else [own])]
            else: st.add(h, mat, skin or name, l, cage, dens)
    mir = lambda g: g.scale(-1, 1, 1); at = lambda x, y, z: (lambda g: g.move(x, y + B, z)); here = lambda g: g; same = lambda v, n: (v, n, False)
    def pair(p, f=here): return [lambda g: at(-p[0], p[1], p[2])(f(g)), lambda g: mir(at(-p[0], p[1], p[2])(f(g)))]
    part("body", 0, at(0, 0, 0), (body(True), "iron", body(False), .08, 1.0), skin=two("body", "rim", .6, 2.6)); part("soup", 5, at(0, 2.25, 0), (soup(True), "soup", soup(False), .12, .8))
    part("lid", 9, at(0, SEAT, 0), (lid_(True), "enamel", lid_(False), .06, .9), (comb(True), "red", comb(False), .04, .8))
    part("wingR", 14, [lambda g: at(*WING)(g), lambda g: mir(at(*WING)(g))], (handle(True), "brass", handle(False), .075, .8)); mirror("wingR", {"wingR": "wingL"})
    part("eyeL", 17, pair(EYE), (eyeball(True), "eye", eyeball(False), .045, 1.3)); COPIES["eyeL"] = [({"eyeL": "eyeR"}, same)]
    part("lidUL", 19, pair(EYE, lambda g: g.rot("x", -10)), (lid(ER + .045, True, True), "lidred", lid(ER + .045, True, False), .085, .8)); mirror("lidUL", {"lidUL": "lidUR"}); part("lidDL", 21, pair(EYE, lambda g: g.rot("x", 20)), (lid(ER + .045, False, True), "lidred", lid(ER + .045, False, False), .085, .5)); mirror("lidDL", {"lidDL": "lidDR"})
    part("browL", 23, pair((EYE[0], EYE[1] + .60, EYE[2] + .24)), (brow(True), "brass", brow(False), .04, .7)); mirror("browL", {"browL": "browR"})
    part("beakU", 25, at(*BEAK), (beak(True)(True), "horn", beak(True)(False), .04, 1.0)); part("beakD", 27, at(*BEAK), (beak(False)(True), "horn", beak(False)(False), .04, .8))
    hip = lambda g: g.rot("x", 24).move(HIP[0], HIP[1] + B, HIP[2]); heel = np.array([HIP[0], HIP[1] + B - L1 * math.cos(math.radians(24)), HIP[2] - L1 * math.sin(math.radians(24))]); leg = lambda f: [f, lambda g: mir(f(g))]
    part("thighR", 30, leg(hip), (thigh(True), "feather", thigh(False), .08, .9)); COPIES["thighR"] = [({"thighR": "thighL"}, same)]; part("shinR", 33, leg(lambda g: g.rot("x", -20).move(*heel)), (shin(True), "skin", shin(False), .06, .7)); COPIES["shinR"] = [({"shinR": "shinL"}, same)]
    part("footR", 36, leg(lambda g: g.rot("y", 14).move(HIP[0], .16, heel[2] + L2 * .34)), (foot(True), "skin", foot(False), .075, .8), skin=foot_skin); mirror("footR", {"footR": "footL", "toeR": "toeL"})
    part("grate", 39, at(0, 0, 0), (grate(True), "basket", grate(False), .03, .7), (coals(True), "coal", coals(False), .04, .6))
    part("d0", 42, [lambda g: g.move(2.8, .4, .5)], (dumpling(True), "dough", dumpling(False), .08, .8)); COPIES["d0"] = [({"d0": f"d{i}"}, same) for i in (1, 2)]
    part("spoon", 46, [lambda g: g.move(-3.4, .4, .5)], (spoon(True), "wood", spoon(False), .05, .6)); part("dish0", 49, [lambda g: g.move(-2.4, .4, 1.5)], (dish(True), "enamel", dish(False), .04, .6), (sip(True), "soup", sip(False), .03, .4)); COPIES["dish0"] = [({"dish0": "dish1"}, same)]; return st


LESS = {"iron": .8, "soup": .7, "enamel": .75, "red": .5, "brass": .55, "eye": .7, "lidred": .55, "horn": .6, "feather": .7, "skin": .55, "basket": .6, "coal": .4, "dough": .6, "wood": .7}

if __name__ == "__main__":
    st = build(); say("joints", len(BONES), "light triangles before copies", sum(p.geo.tris() for p in st.los)); f = f"{OUT}/pot"; mid = 3.4; V = [(0, 6), (35, 8), (90, 4), (200, 14), (0, 45, (0, 5.2, 0), 5.0), (15, -8, (0, 1.6, .2), 4.6)]
    if "clay" in DO: st.picture(f + "-clay.png", V, target=(0, mid, 0), clay=True, samples=16, span=8.4, size=620)
    if "color" in DO: st.picture(f + "-color.png", V, target=(0, mid, 0), samples=30, span=8.4, size=700)
    if "bake" in DO:
        extra = {"rim": RIM, "seat": SEAT, "eye": EYE, "beak": BEAK, "wing": WING, "hip": HIP, "leg": (L1, L2), "hang": HANG}
        st.holes(); st.bake(up=1 if "quick" in DO else 2); save(st, "pot", st.light, extra=extra); save(st, "pot-s", lighter(st, LESS), pictures=False, extra=extra)
