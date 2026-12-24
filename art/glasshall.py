"""Inside the palm house of the vegetable planet: a round hall of glass, 26 m wide, with a roof that opens like a flower. FIRST PICTURE ONLY, nothing is baked yet.
    python art/glasshall.py <picture folder> color [open=0..1]
Origin: the middle of the floor. The heap stands at z -8, as in the rules.

Plan for the parts
 1. `hallwall0..1`: one of twelve sides, 30 degrees. Bricks, a planter, a pointed window. They stand around the middle, one place stays free for the way in.
 2. `hallpetal`: one of twelve parts of the roof. Its origin is the hinge at the eave, so one angle opens the whole flower. All pots hang from the columns, never from a petal.
 3. `hallcrown`: the golden bud in the middle. It rides up when the petals open.
 4. The middle stays free: nothing hangs lower than 5 m inside 9 m.
"""
from farm import *
import farmyard as yard
from village import _fine, _flat, stamp

R, EAVE_Y, N = 13.9, 6.6, 12
ROOF = [(0, 0), (.35, 1.2), (-.35, 3.1), (-2.7, 5.2), (-6.3, 7.0), (-10.3, 8.5), (-12.7, 9.7)]     # out and up from the hinge
OPEN = float(next((a[5:] for a in sys.argv if a.startswith("open=")), 0))
side = lambda i, g: g.rot("y", 30 * i + 15)
half = math.tan(RAD(15))


def wall(st, i):
    """The side whose middle is at 30 i + 15 degrees from +z."""
    q = np.random.RandomState(i); z = R * math.cos(RAD(15)); w = z * half; put = lambda g: side(i, g.move(0, 0, z)); turn = lambda g: put(g.rot("y", 180))
    turn_ = (rot("y", 30 * i + 15) @ rot("y", 180), rot("y", 30 * i + 15) @ np.array([0, 0, z - .30])); bricks(st, w * 2, -.1, 1.05, lambda g: moved(g, turn_), 12, .20); st.hi(put(soft_box(w * 2, .14, .60, .03, True, 3, .2, .01, i).move(0, 1.12, -.30)), "sillstone")
    st.hi(put(box(w * 2 + .1, EAVE_Y - 1.0, .02).move(0, (EAVE_Y + 1.0) / 2, .06)), "hallpane")
    # A pointed window: two arcs that cross, and bars.
    s = w - .20; c = [sweep([(k * (s - (1 - math.cos(a)) * s * 2), 3.6 + math.sin(a) * s * 1.55, 0) for a in np.linspace(0, math.pi / 2 * .67, 26)], .085, 10) for k in (-1, 1)] + [sweep([(x, 1.1, 0), (x, 6.5, 0)], .045, 8) for x in np.linspace(-s, s, 5)] + [sweep([(-w, y, 0), (w, y, 0)], .045, 8) for y in (2.35, 3.6, 5.3)] + [sweep([(math.cos(a) * .42, 5.0 + math.sin(a) * .42, 0) for a in np.linspace(0, TAU, 40)], .05, 8)]; st.hi(put(join(*c)), "whiteiron")
    # The planter with what grows there.
    P = []; n = 34; x = q.uniform(-w + .4, w - .4, n); y = 1.2 + q.uniform(0, 1, n) ** 1.8 * 3.0; pts = np.stack([x, y, np.full(n, z - .55) - q.uniform(0, .5, n)], 1); Y = np.stack([q.normal(size=n) * .55, np.ones(n), -np.abs(q.normal(size=n)) * .5], 1); Nn = np.tile([0, .35, -1.0], (n, 1)); a = rot("y", 30 * i + 15); w_ = lambda v: v @ a.T
    kind = (i * 5) % 3; k = n if kind == 0 else n // 2; lay(st, "hallleaf", w_(pts[:k]), w_(Y[:k]), w_(Nn[:k]), 1.9 if kind == 0 else 1.3, "long", i)
    if kind != 0: lay(st, "vineleafh", w_(pts), w_(Y * [1, .2, 1]), w_(Nn), .95, "lobed", i + 5)
    if kind == 1: [st.hi(tomato_form(True).scale(.26).move(*w_(p + [0, 0, -.25])), "tomatoskin") for p in pts[::4]]
    if kind == 2: [st.hi(Geo(ball(1, 40, 24).scale(.17, .55, .17).v, ball(1, 40, 24).f).move(*w_(p + [0, -.2, -.3])), "cucumber") for p in pts[::4]]


def column(st, i):
    a = 30 * i; base = polar(a, R - .12); u = polar(a, 1.0); st.hi(join(lathe(fillet([(.34, 0), (.34, .3), (.20, .42), (.15, 1.2), (.13, 5.4), (.24, 5.7), (.28, 5.95)], .04, 4), 40)).move(*base), "ironteal")
    for s in (-1, 1): # fern scrolls that carry the eave
        d = polar(a + 90 * s, 1.0); st.hi(sweep([base + d * (.1 + 1.5 * t) + np.array([0, 4.7 + 1.75 * t ** .6, 0]) for t in np.linspace(0, 1, 20)], np.linspace(.09, .05, 20), 10), "copper"); c = base + d * .95 + np.array([0, 5.35, 0]); st.hi(sweep([c + d * math.cos(t) * .42 * (1 - t / 17) + np.array([0, math.sin(t) * .42 * (1 - t / 17), 0]) for t in np.linspace(0, 14, 60)], .045, 8), "copper")
    arm = [base + np.array([0, 5.2, 0]), base - u * .9 + np.array([0, 5.75, 0]), base - u * 2.0 + np.array([0, 5.55, 0])]; st.hi(sweep(spline(arm, 24), .06, 10), "copper")
    if i % 2 == 0: hangpot(st, arm[-1], i)


def hangpot(st, at, i):
    y = 1.5 + .4 * (i % 3); p = at - [0, y, 0]; st.hi(pot_form(True).scale(1.7).move(*p), "terracotta"); st.hi(join(*[sweep([p + polar(a, .52, .78), at], .018, 6) for a in (0, 120, 240)]), "gold"); q = np.random.RandomState(i); n = 40; a = q.uniform(0, 360, n); r = q.uniform(.2, .75, n); P = p + np.array([polar(b, c, .95 - 1.5 * max(0, c - .42) * (3.2 * q.uniform())) for b, c in zip(a, r)]); O = np.array([polar(b, 1, .5) for b in a]); lay(st, "vineleafh", P, O * [1, -.8, 1], O, .62, "lobed", i); st.hi(join(*[ball(.09, 18, 12).move(*(P[j] + O[j] * .1)) for j in range(0, n, 4)]), ("redflower", "bloom")[i % 4 == 1])


def petal(st, i):
    """One part of the roof. In its own space the hinge is at the origin and +z looks out."""
    line = spline([(a, b, 0) for a, b in ROOF], 60)[:, :2]; turn = rot("y", 30 * i + 15) @ rot("x", 62 * OPEN); at = polar(30 * i + 15, R * math.cos(RAD(15)), EAVE_Y); put = lambda g: moved(g, (turn, at)); z0 = R * math.cos(RAD(15)); W = lambda a: (z0 + a) * half
    g = Geo([(u * W(a), b, a + .04) for a, b in line for u in np.linspace(-1, 1, 7)], grid(6, 59)); st.hi(put(g), "hallpane")
    st.hi(put(join(*[sweep([(u * W(a), b, a) for a, b in line], .13, 10, up=(1, 0, 0)) for u in (-1, 1)], sweep([(-z0 * half, 0, 0), (z0 * half, 0, 0)], .15, 10))), "ironteal"); bars = [sweep([(u * W(a), b, a) for a, b in line], .045, 8, up=(1, 0, 0)) for u in (-.5, 0, .5)] + [sweep([(-W(a), b, a), (W(a), b, a)], .045, 8) for a, b in line[6:-1:7]]; st.hi(put(join(*bars)), "whiteiron"); a, b = line[-1]; st.hi(put(lathe([(0, 0), (.16, .12), (.10, .3), (0, .55)], 20).move(0, b, a)), "gold")


def floor(st):
    def tiles_(d):
        out = {"tilea": [], "tileb": []}; s = 1.15
        for i in range(-12, 13):
            for j in range(-12, 13):
                if math.hypot(i, j) * s < 14.2: out[("tilea", "tileb")[(i + j) % 2]].append(bevel(box(s - .03, .12, s - .03), .03, 2).rot("y", 45 * 0).move(i * s, -.06, j * s))
        return out
    for m, g in tiles_(True).items(): st.hi(join(*g).rot("y", 45), m)


def surfaces_hall():
    s = mats.Surface("hallpane", glow=1.0); y = s.axis(1); n = s.noise(.16, 5, s.stretch(1, 1.8, 1), rough=.55); c = s.mix(s.ramp(y, 2.0, 15.0), "#9cd0f4", "#2c78e0"); c = s.mix(s.mul(s.ramp(n, .50, .64), .85), c, "#ffffff"); t = s.noise(.55, 4); c = s.mix(s.ramp(s.sub(s.mul(t, 5.0), y), .9, .1), c, s.mix(s.noise(1.5, 4), "#6cb050", "#b4dc7c")) if 0 else s.mix(s.ramp(s.sub(y, s.mul(t, 8.0)), .9, -.9), c, s.mix(s.noise(.9, 4), "#4c9a58", "#9cd078")); s.finish(c, .1)
    leafy("hallleaf", "#2f8a38", "#6cbc40", "#165028", "#cfe88c"); leafy("vineleafh", "#4ca038", "#90d04c", "#1f6a30", "#dcf0a0"); s = mats.Surface("cucumber"); n = s.noise(5, 5, s.stretch(3, .4, 3)); s.finish(s.mix(s.ramp(n, .35, .65), "#2a7a34", "#7cb848"), .3)
    for nm, a, b in (("ironteal", "#3c9484", "#1f6460"), ("tilea", "#c4a078", "#a07c58"), ("tileb", "#b07c54", "#8c5c40")): s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; n = s.noise(2, 6); c = s.mix(s.mul(i, .7), a, b); c = s.mix(s.mul(s.ramp(n, .52, .72), .4), c, b); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .8), c, "#4a3a30"), .45, n, .2, .004)


if __name__ == "__main__":
    st = Studio("glasshall", 1024, ao=.12, margin=.0022); city.st = st; st.model("hall", (0, 0, 0))
    for i in range(N):
        if i not in (11, 0): wall(st, i)
        if i != 0: column(st, i)
        if i not in (11, 0) or OPEN: petal(st, i)
    floor(st); st.model("heap", (0, 0, -8)); yard.heap(st)
    for k, (x, y, z) in enumerate(yard.HEAP): st.model(f"carrot{k}", (x, y + (1.6 if k == 2 else 0), z - 8)); carrot(st)
    st.model("mole", (5.2, 1.1, -6.6)); mole(st); st.model("rainbarrel", (-7.4, 0, -2.5)); yard.barrel(st)
    surfaces(); surfaces_farm(); yard.surfaces_yard(); surfaces_hall()
    for o, h in zip(st._his(), st.his):
        if h[1] == "hallpane": o.visible_shadow = False
    V = [(0, 9, (0, 5.2 + 1.5 * OPEN, -5), 27)]; st.picture(f"{OUT}/glasshall{'-open' if OPEN else ''}.png", V, samples=40, size=1000 if OPEN else 1300, focus=24, light=1.1, sky="#5c9cf0")
