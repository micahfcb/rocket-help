"""The last planet: a gigantic pink fir at night. The globe is its crown, so branches with snow are the ground, and people live in the ornaments.
    python art/tree.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. Real fir branches: a brown twig, side twigs like the bones of a fish, needles that all point forward. Never a round bush.
 2. Light lives in the branches. Every tip carries a warm lamp, and the needles around it are painted warm. That paint glows (`lit` in src/scene/tree.ts).
 3. Snow is a flat ribbon on the back of a twig. It follows the twig, needles stick out of its edge, and it is baked into the sheet: no corner, no triangle. Pink stays the main color.
 4. Rows of branches lie over each other like tiles, with dark between the rows. Tips point away from the top.
 5. One sheet per twig, bent like a roof, its outline cut by the needles. Nothing is see-through.
 6. Homes are ornaments that somebody painted by hand: satin, gold leaf, enamel, a window with warm light, a door. None of them mirrors.
 7. Mirrors are cool silver glass (createMirrors in src/scene/tree.ts). This file only makes what holds them: a gold cradle, a belt, a cap.
 8. Brown and gold paint must not glow: outside the light pools green stays below blue, or the surface is metal.

All twigs share one texture area: `kit` builds a thing once, `put` stands it into a model as often as wanted.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from farm import *
from village import _flat, stamp
import orange as city

PINK = "#f4469c"


# ------------------------------------------------------------------ things that many models use

KIT = {}
class Spread(list):
    """The places of a shared part, in several models. The packer asks for one place after the other, and each time the part belongs to another model."""
    def __init__(s, st, part, home, places): super().__init__(places); s.st, s.part, s.home, s.aside0 = st, part, home, part.aside
    def __iter__(s):
        for name, R, t in list.__iter__(s): s.part.model = name; s.part.aside = s.home + s.aside0 - s.st.place[name]; yield R, t, None
def kit(st, name, build):
    st.model("kit-" + name, (len(KIT) * 9.0, 0, 60)); h, l = count(st); build(); KIT[name] = (st.his[h:], st.los[l:], [])
    if not BAKE: del st.his[h:]
def put(st, name, *places):
    his, _, all_ = KIT[name]; all_ += [(st.current, R, t) for R, t in places]
    if not BAKE: [st.hi(moved(g, t), m, hard) for t in places for g, m, hard, _ in his]
def spread(st):
    """After all models. Parts of a kit that nothing uses are left out."""
    for name, (his, los, places) in KIT.items():
        for p in los:
            if places: p.copies = Spread(st, p, st.place["kit-" + name], places)
            else: st.los.remove(p)
def lamp_places(st, file):
    """Writes src/scene/tree-lamps.ts: where the lamps of each model are."""
    out = {"garlandlamp": [0, -.42, 0], "trunk": [x for p in TRUNK_LAMPS for x in p]}
    for name in "LS":
        L = 2.4 if name == "L" else 1.5; P = np.array([(x, bow(L, z) + y + .08, z) for x, y, z in LAMPS[name]])
        for m, R, t_ in KIT[name][2]: out.setdefault(m, []).extend((P @ R.T + t_).ravel().tolist())
    rows = ",\n".join(f"  {k}: [{', '.join(f'{x:.2f}'.rstrip('0').rstrip('.') for x in v)}]" for k, v in out.items()); open(file, "w").write(f"/** Where the lamps sit on each model, in its own space: x, y, z. Written by art/tree.py (count). */\nexport const LAMPS: Record<string, number[]> = {{\n{rows},\n}};\n")
def tally(st):
    out = {}
    for p in st.los:
        for m in ([x[0] for x in list.__iter__(p.copies)] if isinstance(p.copies, Spread) else [p.model] * len(p.copies or [1])): out[m] = out.get(m, 0) + p.geo.tris()
    return out


# ------------------------------------------------------------------ twigs

NEEDLE = Geo([(0, 0, 0), (-.5, .30, .1), (.5, .30, .1), (0, .30, -.35), (-.34, .74, .06), (.34, .74, .06), (0, .74, -.22), (0, 1, 0)], [(0, 2, 1), (0, 1, 3), (0, 3, 2), (1, 2, 5, 4), (3, 1, 4, 6), (2, 3, 6, 5), (4, 5, 7), (6, 4, 7), (5, 6, 7)])
def bow(L, z):
    """Height of a twig: it rises a little, hangs, and its tip looks up again."""
    t = np.asarray(z, float) / L; return L * (.10 * np.sin(np.clip(t, 0, 1.1) * math.pi * .9) - .11 * t ** 2 + .16 * np.clip(t - .72, 0, 1) ** 1.5)
def needles(st, path, long, q, mats_, step=.021, up=True):
    """Needles around a twig. The upper ones are lighter."""
    p = resample(np.asarray(path, float), max(4, int(np.linalg.norm(np.diff(path, axis=0), axis=1).sum() / step))); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; side = np.cross([0, 1., 0], d); side /= np.linalg.norm(side, axis=1)[:, None]; top = np.cross(d, side); n = len(p)
    for a, mat in ((-100, mats_[1]), (100, mats_[1]), (-78, mats_[1]), (78, mats_[1]), (-48, mats_[0]), (48, mats_[0]), (-14, mats_[0]), (18, mats_[0]), (-130, mats_[2]), (130, mats_[2])):
        r = np.radians(a + q.uniform(-13, 13, n))[:, None]; out = np.sin(r) * side + np.cos(r) * top; lean = np.radians(q.uniform(30, 46, n))[:, None]; Y = d * np.cos(lean) + out * np.sin(lean); N = out * np.cos(lean) - d * np.sin(lean); X = np.cross(Y, N); s = long * q.uniform(.78, 1.12, n) * np.interp(np.linspace(0, 1, n), [0, .15, .85, 1], [.75, 1, .95, .72])
        st.hi(stamp(NEEDLE, p + q.normal(size=(n, 3)) * .003, X, Y, N, np.stack([np.full(n, .030), s, np.full(n, .030)], 1)), mat, hard=60)
def tuft(st, p, d, long, mat, q, n=26):
    """The end of a twig: a brush."""
    d = unit(d); a = q.uniform(0, TAU, n); s = unit(np.cross([0, 1., 0], d)); t = np.cross(d, s); out = np.cos(a)[:, None] * s + np.sin(a)[:, None] * t; k = np.radians(q.uniform(6, 34, n))[:, None]; Y = d * np.cos(k) + out * np.sin(k); N = out * np.cos(k) - d * np.sin(k); st.hi(stamp(NEEDLE, np.repeat(np.array(p, float)[None], n, 0), np.cross(Y, N), Y, N, np.stack([np.full(n, .032), long * q.uniform(.8, 1.15, n), np.full(n, .032)], 1)), mat, hard=60)

def ribbon(st, mat, path, wide, seed, lift=.075, high=.075):
    """Snow on a twig. Its edge lies between the needles, so it is never a hard line."""
    p = resample(np.asarray(path, float), max(8, int(np.linalg.norm(np.diff(path, axis=0), axis=1).sum() / .012))); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; side = np.cross([0, 1., 0], d); side /= np.linalg.norm(side, axis=1)[:, None]; n = len(p); k = np.linspace(0, 1, n); ends = np.clip(np.sin(k * math.pi), 0, 1) ** .45; us = np.linspace(-1, 1, 19); z = np.arange(n) * .012; v = []
    for u in us:
        s_ = np.sign(u) * 7 + seed * 3.1; w = wide * ends * (1 + .42 * noise(np.stack([z * 0 + s_, z * 5, z * 0], 1), 1, seed) + .22 * noise(np.stack([z * 0 + s_, z * 14, z * 0], 1), 1, seed)); h = high * ends * (1 - abs(u) ** 2.4) ** .6 * (1 + .25 * noise(np.stack([z * 0 + u, z * 6, z * 0 + seed], 1), 1, 5)); v.append(p + side * (u * w)[:, None] + np.outer(lift + h - .55 * np.abs(u * w), [0, 1, 0]))
    st.hi(facing(Geo(np.stack(v, 1).reshape(-1, 3), grid(len(us) - 1, n - 1)), (n // 2) * 18 + 9, (0, 1, 0)), mat, hard=180)
def twig(st, key, L, wide, seed, rows, snow, far=False):
    """One spray along +z, stem at the origin. wide: half width at some places along it. The sheet is a low roof with its ridge on the twig."""
    q = np.random.RandomState(seed); W = lambda t: curve_w(t, wide); m3 = [f"needle{key}{i}" for i in range(3)]; line = lambda z: np.stack([np.zeros_like(z), bow(L, z), z], 1); z = np.linspace(-.12, L * .95, 40)
    st.hi(sweep(line(z), np.linspace(.050, .016, 40) * L / 2.4, 9), "firbark"); needles(st, line(np.linspace(L * .16, L * .95, 30)), .20, q, m3); tuft(st, line(np.array([L * .94]))[0], (0, .10, 1), .24, m3[0], q)
    # Narrow dark ground under the needles of each twig. Without it the snow of a lower branch shines through small gaps and looks like scratches.
    def ground(path, wide): p = np.asarray(path, float); d = np.gradient(p, axis=0); side = np.cross([0, 1., 0], d); side /= np.linalg.norm(side, axis=1)[:, None]; w = wide * np.sin(np.linspace(.35, 2.9, len(p))) ** .6; st.hi(facing(Geo(np.stack([p + side * (u * w)[:, None] - np.outer(.030 + .25 * abs(u) * w, [0, 1, 0]) for u in (-1, 0, 1)], 1).reshape(-1, 3), grid(2, len(p) - 1)), len(p), (0, 1, 0)), f"needle{key}2", hard=180)
    ground(line(np.linspace(.12 * L, .92 * L, 24)), .115)
    for a, b, w in snow: ribbon(st, "treesnow" + key, line(np.linspace(a * L, b * L, 30)), w, seed + int(a * 10))
    n = int(L / .27); k = np.linspace(0, 1, 9)
    for i in range(n):
        for s in (-1, 1):
            t = (i + .55 + .22 * s) / n * .88 + .02; z0 = L * t; ang = RAD(54 - 16 * t + q.uniform(-5, 5)); l = (W(t + .10) - .12) / math.sin(ang) * q.uniform(.90, 1.06)
            if l < .10: continue
            a = np.stack([s * math.sin(ang) * l * k, bow(L, z0) + (-.30 * k ** 1.5 + .10 * k ** 3) * l * .75, z0 + math.cos(ang) * l * k ** 1.12], 1); st.hi(sweep(a, np.linspace(.020, .009, 9), 6), "firbark"); needles(st, a[1:], .165, q, m3, .022); tuft(st, a[-1], a[-1] - a[-3], .19, m3[0], q, 20)
            ground(a[1:], .085)
            if (i * 2 + (s > 0)) % 3 == 1 and l > .28: ribbon(st, "treesnow" + key, a[2:8], .058, seed + i * 7 + s, .062, .055)
    # far: the same picture on a smaller place, and a third of the triangles.
    cols = np.array([(-1, -.22), (0, .06), (1, -.22)] if far else [(-1, -.22), (-.45, -.02), (0, 0), (.45, -.02), (1, -.22)]); crest = .04 if far else .10
    ts = np.linspace(0, 1, rows + 1); v, f = [], []
    for t in ts:
        zz = -.16 + (L * 1.09 + .16) * t; w = W(np.clip(zz / L, 0, 1.09)) + .05; y = float(bow(L, zz)); v += [(c * w, y + h * w + (crest if c == 0 else 0), zz + .10 * w * abs(c)) for c, h in cols]
    st.lo(facing(Geo(v, grid(len(cols) - 1, rows), [(0, 1)]), (rows // 2) * (len(cols) - 1), (0, 1, 0)), "spray" + key, cage=.32, dens=.5 if far else 1.5)
def bulb(st, at, r):
    """A small lamp that stands on the twig."""
    first = count(st); f = lambda d: lathe([(0, .0), (r * .95, r * .55), (r * .80, r * 1.7), (0, r * 2.8)] if not d else [*fillet([(0, 0), (r * .60, .0), (r * 1.02, r * 1.0), (r * .55, r * 2.1), (0, r * 2.75)], r * .5, 6)], 18 if d else 6).move(*at); st.both(f, "bulbwarm", cage=.02, dens=1.3)
    if not BAKE: return
    aside(st, first)

LAMPS = {"L": [(.0, .16, 2.18), (.42, .02, .98), (-.40, .04, 1.52)], "S": [(.0, .13, 1.30)]}
def kits(st):
    for far in ("", "far"):
        kit(st, "L" + far, lambda: twig(st, "L", 2.4, [(-.1, .10), (.08, .40), (.26, .68), (.55, .54), (.82, .32), (1.0, .14), (1.1, .03)], 3, 3 if far else 6, ((.12, .40, .085), (.52, .80, .075)), bool(far)))
        kit(st, "S" + far, lambda: twig(st, "S", 1.5, [(-.1, .10), (.12, .36), (.36, .46), (.68, .32), (1.0, .13), (1.1, .03)], 8, 2 if far else 4, ((.26, .66, .070),), bool(far)))
    kit(st, "bauble", lambda: bauble(st)); kit(st, "baublefar", lambda: st.both(lambda d: ball(1, HI(d, 40, 6), HI(d, 20, 4)), "baublered", cage=.2, dens=.10, smooth=True)); kit(st, "cone", lambda: fircone(st)); kit(st, "cap", lambda: cap_form(st))
    kit(st, "hole", lambda: porthole(st, T(0), .27)); kit(st, "foot", lambda: snowfoot(st, 1.05, 2.0)); kit(st, "doorred", lambda: homedoor(st, T(0), .66, 1.22, "homedoorred")); kit(st, "doorblue", lambda: homedoor(st, T(0), .66, 1.22, "homedoorblue"))
    kit(st, "steps", lambda: [st.both(lambda d: (bevel(box(*b), .03, 4) if d else box(*b)).move(0, y, z), "stepwood", cage=.04, dens=.7) for b, y, z in (((1.06, .16, .62), .29, 1.78), ((1.36, .16, .5), .16, 2.12))])
def bauble(st):
    st.both(lambda d: ball(1, HI(d, 64, 8), HI(d, 32, 5)), "baublered", cage=.10, dens=.16, smooth=True); st.both(lambda d: lathe([(.30, .90), (.30, 1.14), (.0, 1.16)], HI(d, 40, 6)), "leafgold", cage=.03, dens=.16)
def fircone(st):
    """Half a metre long, along +z."""
    q = np.random.RandomState(2); n = 74; k = (np.arange(n) + .5) / n; a = np.arange(n) * 2.39996; R = .17 * np.sin(np.clip(k * .93 + .06, 0, 1) * math.pi) ** .62; P = np.stack([np.cos(a) * R * .72, np.sin(a) * R * .72, k * .56], 1); out = np.stack([np.cos(a), np.sin(a), np.zeros(n)], 1); Y = out * .74 + np.array([0, 0, .67]); N = out * .67 - np.array([0, 0, .74]); scale = ball(1, 12, 8).scale(.5, .5, .13).move(0, .30, 0)
    st.hi(stamp(scale, P, np.cross(Y, N), Y, N, np.repeat((.155 * (R / .17) ** .5 + .02)[:, None], 3, 1)), "conewood"); st.hi(lathe([(0, 0), (.10, .03), (.12, .3), (0, .56)], 16).rot("x", 90), "conedark"); st.lo(lathe([(0, -.03), (.12, .03), (.20, .20), (.16, .42), (0, .63)], 7).rot("x", 90), "conewood", cage=.09, dens=.7)
def cap_form(st):
    """The metal cap of an ornament, 1 m wide, foot at 0, with a ring on top. Its lower edge is a row of waves, as if pressed from tin."""
    def f(d):
        g = lathe(fillet([(.50, .0), (.47, .10), (.42, .30), (.34, .38), (.16, .42), (.0, .44)], .03, HI(d, 5, 1)) if d else [(.51, -.01), (.44, .30), (.30, .41), (0, .44)], HI(d, 160, 12))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); low_ = smoothstep(.32, .0, g.v[:, 1]); g = Geo(g.v * (1 + (.045 * np.cos(a * 16) * low_)[:, None] * [1, 0, 1]) - np.outer(low_ * .035 * (1 + np.cos(a * 16)), [0, 1, 0]), g.f)
        return g
    st.both(f, "leafgold", cage=.06, dens=.55); ring = lambda d: sweep([(math.sin(a) * .15, .56 + math.cos(a) * .15, 0) for a in np.linspace(-math.pi, math.pi, HI(d, 40, 9))], .034, HI(d, 12, 4), caps=False); first = count(st); st.both(ring, "leafgold", cage=.02, dens=.5); aside(st, first)


# ------------------------------------------------------------------ the ground: branches

def lie(z): return -z * z / 32.0          # the round ground under a long branch
def branch(st, k, far=""):
    """About 4.6 m long and 4 m wide, stem at the origin, tip along +z, resting on round ground. Its tip lies on the next row. far: the same picture for 20 m and more."""
    t = lambda turn, x, y, z, tip, size, roll=0: T(turn, (x, y + lie(z), z), tip, roll, size); L, S = "L" + far, "S" + far
    if k == 0: put(st, L, t(0, 0, .62, 0, 7, 1.85), t(36, .25, .42, .25, 10, 1.42, -6), t(-33, -.25, .46, .15, 9, 1.50, 6)); put(st, S, t(68, .3, .26, .3, 12, 1.5), t(-70, -.3, .24, .4, 12, 1.45), t(17, .3, .74, 1.6, 4, 1.15), t(-20, -.25, .72, 1.1, 5, 1.05))
    if k == 1: put(st, L, t(-5, .1, .64, .1, 7, 1.70), t(31, .35, .40, 0, 9, 1.58, -8), t(-42, -.3, .42, .2, 11, 1.34, 8)); put(st, S, t(74, .2, .24, .5, 12, 1.35), t(-76, -.2, .22, .2, 12, 1.55), t(-24, -.2, .76, 1.5, 3, 1.2))
    if k == 2: put(st, L, t(6, 0, .58, 0, 7, 1.78), t(42, .2, .40, .3, 11, 1.30, -6), t(-30, -.3, .44, .0, 9, 1.60, 6)); put(st, S, t(72, .3, .22, .2, 12, 1.5), t(-72, -.3, .24, .5, 12, 1.3), t(24, .3, .72, 1.5, 4, 1.25))
    if k == 1 and not far: put(st, "cone", t(28, .42, .80, 1.75, 16, 1.5), t(62, .52, .70, 1.65, 22, 1.25))
    if k == 2: put(st, "bauble" + far, T(0, (-.42, .86 + lie(2.2), 2.2), 14, 0, .34))


# ------------------------------------------------------------------ the top

def top(st):
    """The tip of the tree, a hill of its own: 5 m around, 6.7 m high, the star sits on it. Origin at the ground."""
    q = np.random.RandomState(6)
    for y, r0, n, size, tip, turn, small in ((.55, 1.15, 11, 1.62, 17, 0, 1.55), (1.95, .85, 10, 1.42, 22, 17, 1.35), (3.20, .60, 8, 1.18, 27, 5, 1.15), (4.25, .40, 7, .92, 31, 24, .95), (5.05, .24, 6, .72, 32, 0, .75), (5.70, .10, 5, .50, 26, 30, .5)):
        for i in range(n):
            a = 360 / n * i + turn + q.uniform(-4, 4); put(st, "L", T(a, polar(a, r0, y + q.uniform(-.08, .08)), tip + q.uniform(-3, 3), q.uniform(-7, 7), size * q.uniform(.94, 1.06)))
            if n > 5: b = a + 180 / n; put(st, "S", T(b, polar(b, r0 + .15, y - .42), tip + 6, 0, small))
    for i in range(4): put(st, "S", T(90 * i + 30, (0, 5.95, 0), -38, 0, .50))
    st.both(lambda d: lathe([(3.3, -.4), (2.3, .7), (1.4, 2.6), (.50, 4.4), (.10, 6.1)], HI(d, 60, 9)), "firdark", cage=.05, dens=.16); st.both(lambda d: sweep([(0, 5.4, 0), (.03, 6.1, 0), (0, 6.62, 0)], [.15, .11, .08], HI(d, 16, 5)), "firbark", cage=.02, dens=.5)
def topstar(st):
    """2.9 m wide, its foot at the origin. Amber glass in a gold frame, and a small star of light inside. Dark or lit: `createTopStar`."""
    R, r, D = 1.42, .66, .44; c = np.array([0, 1.18, 0]); a = [math.pi / 5 * i for i in range(10)]; rim = [np.array([math.sin(x) * (R if i % 2 == 0 else r), math.cos(x) * (R if i % 2 == 0 else r), 0]) + c for i, x in enumerate(a)]
    def body(d):
        v = rim + [c + [0, 0, D], c - [0, 0, D]]; f = [(10, (i + 1) % 10, i) for i in range(10)] + [(11, i, (i + 1) % 10) for i in range(10)]; g = Geo(v, f, [(i, (i + 1) % 10) for i in range(10)]); g = facing(g, 0, (0, 0, 1)); return subdivide(g, 4, False) if d else g
    st.both(body, "starglass", cage=.06, dens=.62)
    st.both(lambda d: sweep([*rim, rim[0], rim[1]] if not d else np.concatenate([np.linspace(rim[i], rim[(i + 1) % 10], 12, endpoint=False) for i in range(10)] + [[rim[0], rim[0] + (rim[1] - rim[0]) * .05]]), .058, HI(d, 14, 4), caps=False), "leafgold", cage=.03, dens=.55)
    for s in (1, -1):
        first = count(st); st.both(lambda d: sweep([rim[0], c + [0, 0, D + .01], rim[4]] if 0 else [rim[0] * .98 + c * .02, c + [0, 0, D]], [.030, .044], HI(d, 10, 3)), "leafgold", cage=.02, dens=.4); repeat(st, first, [after(after(T(0, c), T(0, (0, 0, 0), 0, 72 * i)), T(0 if s > 0 else 180, (0, 0, 0))) if 0 else (rot("y", 0 if s > 0 else 180) @ rot("z", 72 * i), c - (rot("y", 0 if s > 0 else 180) @ rot("z", 72 * i)) @ c) for i in range(5)])
    st.both(lambda d: lathe(fillet([(.20, -.30), (.17, .02), (.30, .10), (.26, .22), (.40, .34), (.34, .46), (.12, .52)], .03, HI(d, 5, 1)) if d else [(.21, -.30), (.17, .04), (.30, .12), (.40, .34), (.12, .52)], HI(d, 80, 9)), "leafgold", cage=.05, dens=.5)


# ------------------------------------------------------------------ homes

def on_ball(c, r, turn, up):
    """A place on a ball that looks outward."""
    n = polar(turn, math.cos(RAD(up)), math.sin(RAD(up))); return frame(np.array(c) + n * r, n)
def turned(pts, n): return spline([(a, b, 0) for a, b in pts], n)[:, :2]
def on_rev(line, y, turn, out=0.0):
    """A place on a turned form (r, y from the bottom to the top) that looks outward."""
    i = int(np.argmin(np.abs(line[:, 1] - y))); d = line[min(i + 2, len(line) - 1)] - line[max(i - 2, 0)]; n = np.array([d[1], -d[0]]) / np.hypot(*d); return frame(polar(turn, line[i, 0] + n[0] * out, line[i, 1] + n[1] * out), polar(turn, n[0], n[1]))
def hole(st, at, r=.27): put(st, "hole", (at[0] * (r / .27), at[1]))
def porthole(st, at, r):
    st.both(lambda d: moved(lathe(fillet([(1.02 * r, -.12), (1.30 * r, -.02), (1.26 * r, .10), (1.02 * r, .12), (.96 * r, -.02)], .02, HI(d, 5, 1)) if d else [(1.04 * r, -.12), (1.30 * r, .02), (1.20 * r, .11), (.98 * r, .02)], HI(d, 72, 12)).rot("x", 90), at), "leafgold", cage=.04, dens=.9)
    st.both(lambda d: moved(lathe([(0, .065), (.5 * r, .055), (1.06 * r, .0)] if d else [(0, .06), (1.06 * r, .0)], HI(d, 60, 10)).rot("x", 90) if 0 else moved_ring(r, d), at), "homewindow", cage=.05, dens=1.2)
    for a in (0, 90): st.both(lambda d: moved((bevel(box(.055, 2.0 * r, .05), .012, 3) if d else box(.055, 2.0 * r, .05)).rot("z", a).move(0, 0, .065), at), "whiteframe", cage=.02, dens=.6)
def moved_ring(r, d): n = HI(d, 60, 10); return Geo([(0, 0, .035)] + [(math.cos(a) * r, math.sin(a) * r, .0) for a in np.arange(n) / n * TAU], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], [])
def homedoor(st, at, w, h, mat):
    st.both(lambda d: moved(frame_ring(arch(w, h, HI(d, 24, 6)), .10, .12, -.62, d, .018), at), "leafgold", cage=.04, dens=.9); st.both(lambda d: moved(_flat(arch(w + .02, h, HI(d, 24, 6)), .03), at), mat, cage=.05, dens=1.2)
    if True: st.hi(moved(ball(.045, 20, 12).move(w * .28, h * .46, .06), at), "leafgold"); st.hi(moved(lathe([(.10, 0), (.13, .02), (.10, .04)], 40).rot("x", 90).move(0, h * .70, .035), at), "leafgold"); st.hi(moved(moved_ring(.10, True).move(0, h * .70, .03), at), "homewindow")
def snowfoot(st, r, seed, h=.42, n=28):
    """A ring of snow that the ornament has sunk into. It runs out flat, so its edge on the ground is a soft line."""
    def f(d):
        line = turned([(r + 1.15, -.46), (r + .92, -.10), (r + .60, h * .42), (r + .28, h * .88), (r + .02, h), (r - .30, h * .5)], 40 if d else 7); g = lathe(line, HI(d, 160, n))
        a = np.arctan2(g.v[:, 0], g.v[:, 2]); k = 1 + .08 * np.sin(a * 3 + seed) + .04 * np.sin(a * 5 + seed * 2); out = smoothstep(r - .1, r + .8, np.hypot(g.v[:, 0], g.v[:, 2])); v = g.v.copy(); v[:, [0, 2]] *= (1 + (k - 1) * out)[:, None]; v[:, 1] = np.where(v[:, 1] > 0, v[:, 1] * (1 + .25 * np.sin(a * 2 + seed)) * (1 - .72 * np.exp(-(a / .42) ** 2)), v[:, 1])
        g = Geo(v, g.f, g.seams); return push(g, fbm(g.v, 1.4, 4, seed) * .06) if d else g
    st.both(f, "drift", cage=.16, dens=.34, smooth=True)
def snowcap(st, line, s0, low_, seed, n=40, thick=.10, waves=.13):
    """Snow on a turned form, with soft round tongues. line: (r, y) from the top down. s0, low_: metres along it where the snow begins and ends."""
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); at = lambda s_: np.stack([np.interp(s_, long, line[:, 0]), np.interp(s_, long, line[:, 1])], 1)
    def f(d):
        m = HI(d, 224, n); rows = np.linspace(0, 1, 26) if d else np.array([0, .45, .80, .95, 1]); a = np.arange(m) / m * TAU; v = []
        for k in rows:
            edge = low_ * (1 if d else .97) * (1 + waves * np.sin(a * 4 + seed) + waves * .55 * np.sin(a * 7 + seed * 1.7)); s_ = s0 + (edge - s0) * k; p = at(s_); t = at(s_ + .04) - at(s_ - .04); t /= np.linalg.norm(t, axis=1)[:, None]; o = (.012 if d else .030) + thick * (1 - k ** 3.0) ** .5; r, y = p[:, 0] - t[:, 1] * o, p[:, 1] + t[:, 0] * o; v += [(math.sin(x) * q, h, math.cos(x) * q) for x, q, h in zip(a, r, y)]
        g = facing(Geo(np.array(v), grid(m, len(rows) - 1, True), []), 0, (0, 1, 0)); return push(g, fbm(g.v, 2.0, 4, seed) * .025) if d else g
    first = count(st); st.both(f, "drift", cage=.10, dens=.55, smooth=True); aside(st, first)
ROUND = lambda R, c, a, b, n: np.array([(math.sin(t) * R, c - math.cos(t) * R) for t in np.linspace(RAD(a), RAD(b), n)])
def home0(st):
    """A golden ball with painted belts: 3.5 m high. The cap is the roof, with a chimney ring. Door at +z."""
    R, line = 1.42, ROUND(1.42, 1.50, 14, 171, 220)
    def body(d):
        p = [(x + .045 * sum(gauss(y, m, .025) for m in (.93, 1.93)) + .03 * sum(gauss(y, m, .02) for m in (1.05, 2.05)), y) for x, y in line] if d else ROUND(1.425, 1.50, 14, 171, 14)
        return lathe(p, HI(d, 224, 28), 180)
    st.both(body, "homegold", cage=.08, dens=.50, smooth=True); put(st, "doorred", T(0, (0, .36, 1.44))); put(st, "steps", T(0))
    for t, u in ((-58, 8), (58, 8), (180, 6), (118, 8), (-118, 8)): hole(st, on_ball((0, 1.5, 0), R - .03, t, u))
    hole(st, on_ball((0, 1.5, 0), R - .02, 0, 31), .19); snowcap(st, line[::-1], .18, .70, 1.0); put(st, "cap", T(0, (0, 2.83, 0), 0, 0, 1.06)); put(st, "foot", T(0))
    for s in (-1, 1): bulb(st, (s * .58, 1.30, 1.44), .08)
DROP = turned([(.25, .10), (.90, .32), (1.32, .90), (1.36, 1.45), (1.12, 2.08), (.74, 2.70), (.44, 3.30), (.29, 3.86), (.25, 4.10)], 200)
def home1(st):
    """A dark red drop with painted flakes: 4.5 m high, slim, the tallest home. Door at +z."""
    st.both(lambda d: lathe(DROP if d else resample(DROP, 14), HI(d, 224, 26), 180), "homered", cage=.08, dens=.50, smooth=True)
    for y in (1.00, 2.36):
        r = float(np.interp(y, DROP[:, 1], DROP[:, 0])); st.both(lambda d: lathe(fillet([(r - .03, y - .07), (r + .05, y - .05), (r + .05, y + .05), (r - .05, y + .07)], .02, 4) if d else [(r - .02, y - .07), (r + .06, y), (r - .05, y + .07)], HI(d, 200, 26)), "beltdots", cage=.03, dens=.5)
    put(st, "doorblue", T(0, (0, .36, 1.38))); put(st, "steps", T(0, (0, 0, -.06))); put(st, "foot", T(0)); put(st, "cap", T(20, (0, 4.04, 0), 0, 0, .66))
    for t in (-62, 62, 122, -122, 180): hole(st, on_rev(DROP, 1.66, t, -.02))
    hole(st, on_rev(DROP, 2.78, 0, -.01), .17); snowcap(st, DROP[::-1], .02, .58, 2.4, thick=.085)
    for s in (-1, 1): bulb(st, (s * .58, 1.32, 1.34), .08)
JAR = turned([(.35, .10), (.95, .22), (1.22, .55), (1.27, 1.10), (1.27, 1.80), (1.20, 2.20), (.98, 2.52), (.62, 2.74), (.30, 2.84)], 200)
def home2(st):
    """A deep teal lantern with ribs and high windows: 3.4 m high, broad and flat on top. Door at +z."""
    st.both(lambda d: lathe(JAR if d else resample(JAR, 13), HI(d, 224, 24), 180), "hometeal", cage=.08, dens=.50, smooth=True)
    first = count(st); rib = JAR[(JAR[:, 1] > .3) & (JAR[:, 1] < 2.66)]; st.both(lambda d: sweep([(0, y, r + .01) for r, y in (rib if d else resample(np.array(rib), 12))], .060, HI(d, 14, 4), up=(1, 0, 0)), "ribteal", cage=.075, dens=.5); repeat(st, first, [T(a) for a in range(36, 360, 36)])
    # High windows between the ribs.
    first = count(st); at = T(0, (0, .98, 1.275)); w, h = .40, 1.05; st.both(lambda d: moved(frame_ring(arch(w, h, HI(d, 24, 5)), .065, .075, -.10, d, .014), at), "leafgold", cage=.03, dens=.7); st.both(lambda d: moved(_flat(arch(w + .02, h, HI(d, 24, 5)), .03), at), "homewindow", cage=.05, dens=.8)
    for b in ((.04, 1.0, .04), (w, .04, .04)): st.both(lambda d: moved((bevel(box(*b), .010, 3) if d else box(*b)).move(0, .52, .05), at), "whiteframe", cage=.02, dens=.5)
    repeat(st, first, [T(a) for a in (54, 90, 126, 198, 234, 270, 306)])
    put(st, "doorred", T(0, (0, .36, 1.31))); put(st, "steps", T(0, (0, 0, -.12))); put(st, "foot", T(0, (0, 0, 0), 0, 0, .96)); put(st, "cap", T(60, (0, 2.78, 0), 0, 0, .92)); snowcap(st, JAR[::-1], .10, .98, 4.0, thick=.13)
    for s in (-1, 1): bulb(st, (s * .56, 1.32, 1.27), .08)


# ------------------------------------------------------------------ trunk, bowl, candle, snow

STUMP = [(3.05, -.55), (2.70, .02), (2.42, .50), (2.28, 1.20), (2.22, 2.00), (2.24, 2.42), (2.16, 2.55)]
def bark_r(a, y): r = np.interp(y, [p[1] for p in STUMP], [p[0] for p in STUMP]); return r * (1 + .13 * smoothstep(1.3, -.5, np.asarray(y, float)) * np.cos(a * 6 + .6) + .02 * np.sin(a * 4 + y))
TRUNK_LAMPS = [tuple(polar(26 * i, float(bark_r(RAD(26 * i), .30 + 1.95 * i / 41)) + .17, .30 + 1.95 * i / 41)) for i in range(42)]
def trunk_(st):
    """The end of the trunk, on the other side of the tree: 2.6 m high, 4.5 m wide, sawn flat, with year rings and a carved star. A string of lamps winds around it. Origin at the ground, +y is away from the planet."""
    line = turned(STUMP, 60)
    def bark(d):
        g = lathe(line if d else resample(line, 6), HI(d, 420, 22)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); y = g.v[:, 1]; foot = smoothstep(1.3, -.5, y); r = 1 + .13 * foot * np.cos(a * 6 + .6) + .02 * np.sin(a * 4 + y)
        if d: q = np.stack([np.sin(a) * 5, y * .55, np.cos(a) * 5], 1); f = noise(q, 1.5, 3) + .5 * noise(q * [1, 1.5, 1], 3.4, 5); r += .030 * np.clip(np.abs(f) * 2.2 - .5, -.6, .6) * (y < 2.45)
        return Geo(g.v * np.stack([r, np.ones_like(r), r], 1), g.f, g.seams)
    st.both(bark, "pinebark", cage=.14, dens=.40, smooth=True)
    def sawn(d): n = HI(d, 120, 22); return facing(Geo([(0, 2.53, 0)] + [tuple(polar(360 / n * i, r, y)) for r, y in ((1.2, 2.53), (2.20, 2.54)) for i in range(n)], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)]), 0, (0, 1, 0))
    first = count(st); st.both(sawn, "yearrings", cage=.14, dens=.45); st.hi(ribbon_ring(1.80, 2.22, 2.53, 20, 215), "drift", hard=180); aside(st, first)
    a = np.linspace(0, RAD(26 * 41), 700); y = .30 + 1.95 * a / a[-1]; rope = np.stack([np.sin(a) * (bark_r(a, y) + .040), y, np.cos(a) * (bark_r(a, y) + .040)], 1); st.hi(sweep(rope, .036, 8), "firgreen"); 
def ribbon_ring(r0, r1, y, a0, a1, high=.09):
    """Snow in a bow on a round edge, for the detailed form only."""
    k = np.linspace(0, 1, 160); e = np.sin(k * math.pi) ** .4; v = []
    for u in np.linspace(-1, 1, 21):
        w = (r1 - r0) / 2 * e * (1 + .35 * noise(np.stack([k * 9, k * 0 + np.sign(u) * 4, k * 0], 1), 1, 2)); r = (r0 + r1) / 2 + u * w; v.append(np.stack([np.sin(np.radians(a0 + (a1 - a0) * k)) * r, y + high * e * (1 - abs(u) ** 2.4) ** .6 - .02, np.cos(np.radians(a0 + (a1 - a0) * k)) * r], 1))
    return facing(Geo(np.stack(v, 1).reshape(-1, 3), grid(20, 159)), 80 * 20 + 10, (0, 1, 0))
def meltbowl(st):
    """A white bowl with blue drops, sunk into the crown, and a large drop of water on a hook over it: "fill up here". Its water has a radius of 2.1 m, and the origin is the middle of the water. The water itself is not here. The hook stands at -z."""
    lo = [(1.98, -.34), (2.09, .02), (2.17, .20), (2.60, .13), (2.68, -.02), (2.56, -.70)]
    def f(d):
        g = lathe(fillet(lo, .05, 6) if d else lo, HI(d, 420, 36)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); wave = smoothstep(2.15, 2.6, np.hypot(g.v[:, 0], g.v[:, 2])); r = 1 + .014 * wave * np.cos(a * 18); return Geo(g.v * np.stack([r, np.ones_like(r), r], 1), g.f, g.seams)
    st.both(f, "bowlrim", cage=.12, dens=.50, smooth=True)
    for a0, a1 in ((28, 62), (118, 150), (212, 250), (300, 325)): st.hi(ribbon_ring(2.36, 2.66, .12, a0, a1, .08), "drift", hard=180)
    hook = spline([(0, -.30, -2.62), (0, .9, -2.66), (0, 2.0, -2.50), (0, 2.56, -2.05), (0, 2.50, -1.62), (0, 2.30, -1.58)], 60); st.both(lambda d: sweep(hook if d else resample(hook, 9), np.linspace(.095, .055, 60 if d else 9), HI(d, 16, 5), up=(1, 0, 0)), "leafgold", cage=.04, dens=.5)
    st.both(lambda d: lathe(turned([(0, -.62), (.20, -.58), (.39, -.36), (.42, -.12), (.32, .16), (.15, .45), (.03, .74), (0, .80)], 60) if d else [(0, -.63), (.27, -.54), (.42, -.28), (.42, -.06), (.28, .22), (.10, .54), (0, .80)], HI(d, 90, 12)).move(0, 1.58, -1.58), "waterdrop", cage=.05, dens=.8, smooth=True)
def candle(st):
    """A thick candle on a golden dish, 1.8 m high, with long drips and a large flame. The middle of the flame is at y 1.42: put a lamp point there."""
    st.both(lambda d: lathe(fillet([(.0, .10), (.215, .10), (.200, .70), (.195, 1.12), (.15, 1.15), (.0, 1.07)], .02, 5) if d else [(.22, .10), (.20, 1.12), (0, 1.09)], HI(d, 90, 10)), "candlewax", cage=.06, dens=1.0, smooth=True)
    for t, long, r in ((15, .62, .075), (95, .36, .062), (160, .78, .080), (235, .48, .066), (305, .28, .058)):
        path = np.array([polar(t, .150, 1.135), polar(t, .200, 1.11), polar(t, .215, 1.10 - long * .5), polar(t, .222, 1.10 - long)]); st.both(lambda d: join(sweep(spline(path, 20) if d else path[1:], np.interp(np.linspace(0, 1, 20 if d else 3), [0, .3, .7, 1], [.05, .040, .042, r]), HI(d, 14, 4)), *([ball(r, 18, 12).move(*path[-1])] if d else [])), "candlewax", cage=.04, dens=.8)
    st.both(lambda d: lathe(fillet([(0, .02), (.32, .0), (.47, .13), (.50, .22), (.45, .22), (.31, .10), (0, .11)], .015, 4) if d else [(.32, .0), (.50, .20), (.31, .10), (0, .11)], HI(d, 120, 12)), "leafgold", cage=.04, dens=.6)
    first = count(st); st.both(lambda d: lathe(turned([(0, 1.14), (.085, 1.20), (.135, 1.34), (.105, 1.52), (.045, 1.70), (0, 1.80)], 40) if d else [(0, 1.13), (.12, 1.24), (.135, 1.38), (.06, 1.64), (0, 1.80)], HI(d, 40, 7)), "candleflame", cage=.04, dens=.9, smooth=True); aside(st, first); st.hi(sweep([(0, 1.05, 0), (.005, 1.20, 0)], .014, 8), "conedark")
def snowlump(st, k):
    """A soft lump of snow, about 1.9 m wide and 1.2 m high, closed below. 0 plain, 1 with a red ball and a twig. Origin at the ground; as a rock in the air its middle is at y .35."""
    a, b, c = ((.98, .74, .84), (.90, .66, .92))[k]
    def f(d): g = ball(1, HI(d, 120, 14), HI(d, 70, 9)).scale(a, b, c); v = g.v.copy(); v[:, 1] = np.where(v[:, 1] < 0, v[:, 1] * .75, v[:, 1]); g = Geo(v * (1 + .13 * noise(v, 1.3, 11 + k))[:, None], g.f, g.seams); return (push(g, fbm(g.v, 2.4, 4, k) * .05) if d else g).move(0, .38, 0)
    st.both(f, "drift", cage=.12, dens=.42, smooth=True)
    if k: put(st, "bauble", T(30, (.42, .72, .52), 10, 14, .34)); put(st, "S", T(-55, (-.30, .78, .25), -24, 0, .72))


# ------------------------------------------------------------------ mirrors

def mirror(st):
    """What holds a mirror ball of 1.2 m radius, whose middle is 1.42 over the ground: a gold cradle on snow. Origin at the ground."""
    st.both(lambda d: lathe(fillet([(.62, .34), (.80, .30), (.90, .42), (.84, .54), (.70, .50)], .03, HI(d, 6, 1)) if d else [(.62, .36), (.84, .30), (.90, .44), (.80, .55)], HI(d, 120, 16)), "leafgold", cage=.05, dens=.6)
    first = count(st); curl = spline([(0, .42, .84), (0, .30, 1.10), (0, .06, 1.24), (0, .02, 1.46), (0, .16, 1.56), (0, .25, 1.45), (0, .18, 1.38)], 60); st.both(lambda d: sweep(curl if d else curl[np.linspace(0, 59, 8).astype(int)], np.linspace(.085, .045, 60 if d else 8), HI(d, 16, 5)), "leafgold", cage=.03, dens=.6); repeat(st, first, [T(a) for a in (60, 180, 300)])
    snowfoot(st, .52, 5.0, .26, 24); put(st, "cap", T(0, (0, 1.42 + 1.14, 0), 0, 0, .66))
def ball_(st):
    """What holds a large mirror ball of 1.25 m radius. Origin in its middle: a belt with stars, a round hatch at -z (bone `hatch`), a drop below. The cap is `cap`, at y 1.18."""
    st.both(lambda d: lathe(fillet([(1.235, -.17), (1.31, -.15), (1.31, .15), (1.235, .17)], .025, HI(d, 5, 1)) if d else [(1.23, -.18), (1.31, -.15), (1.31, .15), (1.23, .18)], HI(d, 200, 22)), "beltgold", cage=.04, dens=.75)
    st.both(lambda d: lathe(fillet([(0, -1.86), (.06, -1.72), (.17, -1.52), (.10, -1.36), (.30, -1.27), (.38, -1.16)], .03, HI(d, 5, 1)) if d else [(0, -1.86), (.17, -1.52), (.10, -1.36), (.38, -1.16)], HI(d, 60, 8)), "leafgold", cage=.03, dens=.5)
    # The hatch: a golden ring, warm light behind it, and a round door that turns on its left hinge. Its middle is 35 degrees over the belt, so belt and cap stay free.
    at = on_ball((0, 0, 0), 1.235, 180, 35); r = .47; st.both(lambda d: moved(lathe(fillet([(r - .02, -.04), (r - .02, .05), (r + .06, .075), (r + .10, -.10)], .015, 4) if d else [(r - .02, -.02), (r - .01, .06), (r + .10, -.10)], HI(d, 90, 16)).rot("x", 90), at), "leafgold", cage=.03, dens=.6); first = count(st); st.both(lambda d: moved(disc_(r + .01, .018, HI(d, 60, 14)), at), "hatchlight", cage=.03, dens=.5); aside(st, first)
    st.bone("hatch", at[0] @ np.array([-r, 0, .05]) + at[1], at[0]); first = count(st); st.both(lambda d: moved(lathe(fillet([(r + .005, .03), (r + .005, .075), (r * .6, .115), (0, .13)], .01, 4) if d else [(r + .01, .03), (r * .62, .112), (0, .13)], HI(d, 90, 14)).rot("x", 90), at), "hatchdoor", bone="hatch", cage=.03, dens=.8)
    st.both(lambda d: moved(ball(.055, HI(d, 24, 6), HI(d, 14, 4)).move(r * .62, 0, .115), at), "leafgold", bone="hatch", cage=.02, dens=.6); g = disc_(r, .032, 14); g = moved(Geo(g.v, [q[::-1] for q in g.f]), at); st.hi(g, "hatchback"); st.lo(g, "hatchback", bone="hatch", cage=.02, dens=.3); aside(st, first)
def disc_(r, z, n): return Geo([(0, 0, z)] + [(math.cos(a) * r, math.sin(a) * r, z) for a in np.arange(n) / n * TAU], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)])
def cap(st): put(st, "cap", T(0, (0, 0, 0), 0, 0, .86))
def garlandlamp(st):
    """One lamp of the garland, it hangs from the origin. 0.62 m."""
    st.both(lambda d: lathe(fillet([(.0, -.66), (.07, -.62), (.17, -.42), (.17, -.28), (.09, -.15)], .04, HI(d, 6, 1)) if d else [(0, -.66), (.15, -.47), (.17, -.29), (.09, -.15)], HI(d, 60, 7)), "bulbwarm", cage=.03, dens=.9, smooth=True)
    st.both(lambda d: lathe(fillet([(.10, -.17), (.115, -.13), (.105, .0), (.05, .035), (.0, .04)], .012, HI(d, 5, 1)) if d else [(.105, -.17), (.115, -.01), (0, .04)], HI(d, 60, 6)), "firgreen", cage=.03, dens=.8)


# ------------------------------------------------------------------ surfaces

def near_lamps(s, key, wide=.46):
    """1 beside a lamp of the twig, 0 away from it."""
    out = 0.0; L = 2.4 if key == "L" else 1.5
    for x, y, z in LAMPS[key]:
        d = [s.sub(s.axis(i), c) for i, c in enumerate((x, float(bow(L, z)) + y + .08, z))]; r = s.math("SQRT", s.add(s.add(s.mul(d[0], d[0]), s.mul(d[1], d[1])), s.mul(d[2], d[2]))); out = s.big(out, s.ramp(r, wide, .04))
    return out
def surfaces_tree():
    for key in "LS":
        for i, (a, b) in enumerate(((PINK, "#ff9ccb"), ("#dc2f8e", "#fb6cb4"), ("#8c1a6c", "#c43a94"))):
            s = mats.Surface(f"needle{key}{i}"); f = s.noise(2.2, 3); c = s.mix(s.ramp(f, .30, .72), a, b); c = s.mix(s.mul(s.ramp(s.noise(31, 2), .52, .68), .45), c, b); c = s.mix(s.mul(s.ramp(s.cavity(.07), .60, .10), .55), c, "#7a1668"); c = s.mix(s.ramp(s.axis(2), (2.4 if key == 'L' else 1.5) * .62, .0), c, '#4a0f4e'); g = near_lamps(s, key); L = 2.4 if key == "L" else 1.5
            # The outermost needles are gold as well: that is the light on the skyline.
            u = s.mul(s.sub(s.axis(2), L * .45), 1 / (L * .56)); v = s.mul(s.axis(0), 1 / (.74 if key == "L" else .50)); rim = s.mul(s.ramp(s.math("SQRT", s.add(s.mul(u, u), s.mul(v, v))), .82, 1.05), s.ramp(s.axis(2), L * .10, L * .5)); g = s.big(g, s.mul(rim, .85 if i < 2 else .4)); s.finish(s.mix(s.mul(g, .82), c, s.mix(s.ramp(g, .35, .95), "#ff8a4a", "#ffd48a")), .5)
        s = mats.Surface("treesnow" + key); g = near_lamps(s, key, .52); f = s.noise(14, 5); c = s.mix(s.ramp(s.noise(1.8, 3), .35, .65), "#c6d8ff", "#e6eeff"); c = s.mix(s.mul(s.ramp(f, .62, .72), .4), c, "#c4d0f2"); s.finish(s.mix(s.mul(g, .85), c, "#ffd092"), .75, f, .25, .01); s.soft = .25
        s = mats.Surface("spray" + key, glass=1, sway=1); s.cut = True; s.soft = .35; s.finish(PINK, .5)
    s = mats.Surface("firdark"); s.finish(s.mix(s.noise(3, 4), "#2a0a30", "#4a1244"), .9); mats.wood("firbark", "#6a3a56", "#3a1c38", (8, 8, 1.6), .8); s = mats.Surface("drift"); f = s.noise(9, 5); s.finish(s.mix(s.ramp(s.noise(1.1, 3), .35, .65), "#c8d8fc", "#e8eeff"), .75, f, .25, .014); s.soft = .2
    s = mats.Surface("bulbwarm", glow=.9); s.finish(s.mix(s.noise(3, 2), "#ffb347", "#ffd98a"), .25); s = mats.Surface("conewood"); z = s.noise(9, 4); s.finish(s.mix(s.ramp(s.cavity(.05), .3, .9), "#3a1c34", s.mix(z, "#8a5068", "#c08a98")), .7); mats.plain("conedark", "#2c142a", .9)
    mats.steel("leafgold", "#f0b548", .30, (6, 6, 6), "#8a4a24", metal=.85); s = mats.Surface("baublered", metal=.35); s.finish(s.mix(s.ramp(s.math("ABSOLUTE", s.axis(1)), .20, .16), "#d8243c", "#f7d070"), .22)
    mats.wood("homedoorblue", "#2a4a9c", "#141f5c", (9, 1, 9), .45); mats.wood("pinebark", "#7a4460", "#3c1c3c", (5, .8, 5), .85); s = mats.Surface("candleflame", glow=1.0); s.finish(s.mix(s.ramp(s.axis(1), 1.18, 1.62), "#fff2b8", "#ffa030"), .4); s.soft = .9; mats.wood("hatchback", "#7a4a3c", "#4a2430", (1, 9, 9), .7)
    s = mats.Surface("candlewax"); s.finish(s.mix(s.ramp(s.axis(1), .62, 1.14), "#e2dcf6", "#ffd08c"), .35); s.soft = .3; s = mats.Surface("hatchlight", glow=.35); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.sub(s.axis(1), .71), s.sub(s.axis(1), .71)))); s.finish(s.mix(s.ramp(r, .10, .42), "#ffb860", "#8a3418"), .7)
    s = mats.Surface("hatchdoor", metal=.1); y = s.mul(s.sub(s.axis(1), .76), 1.2); r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(y, y))); a = s.math("ARCTAN2", s.axis(0), y); star = s.ramp(s.sub(r, s.add(.17, s.mul(s.math("COSINE", s.mul(a, 5.0)), .075))), .006, -.006); c = s.mix(s.ramp(r, .385, .392), "#b3213c", "#f2ecff"); s.finish(s.mix(star, c, "#f2ecff"), .35)
    # The bowl: white enamel, and a ring of blue drops whose points look to the water.
    s = mats.Surface("bowlrim"); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); q = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); u = s.math("ABSOLUTE", s.mul(s.sub(s.math("FRACT", s.mul(a, 14 / TAU)), .5), TAU / 14 * 2.4)); v = s.sub(q, 2.47); inside_ = s.ramp(s.math("SQRT", s.add(s.mul(u, u), s.mul(v, v))), .150, .140); point = s.mul(s.ramp(s.sub(u, s.mul(s.add(v, .285), .52)), .006, -.006), s.mul(s.ramp(v, -.285, -.280), s.ramp(v, .01, .0))); drop = s.big(inside_, point)
    n = s.noise(5, 4); c = s.mix(s.ramp(n, .3, .7), "#cfe2ff", "#eef6ff"); c = s.mix(s.ramp(q, 2.16, 2.08), c, "#58b0f4"); c = s.mix(drop, c, "#1470e0"); s.finish(c, .22, n, .15, .006)
    s = mats.Surface("waterdrop", glow=.62); y = s.axis(1); c = s.mix(s.ramp(y, 1.0, 2.2), "#8adcff", "#1e84f0"); l = s.math("SQRT", s.add(s.math("POWER", s.sub(s.axis(0), .17), 2.0), s.math("POWER", s.mul(s.sub(y, 1.55), .55), 2.0))); c = s.mix(s.ramp(l, .095, .070), c, "#f0fbff"); s.finish(c, .1)
    s = mats.Surface("yearrings"); x, z = s.axis(0), s.axis(2); q = s.math("SQRT", s.add(s.mul(x, x), s.mul(z, z))); r = s.add(q, s.mul(s.sub(s.noise(1.1, 3), .5), .34)); ring = s.math("ABSOLUTE", s.math("SINE", s.mul(r, 17.0))); c = s.mix(s.ramp(ring, .55, .05), "#d8a0b0", "#a8647c"); c = s.mix(s.ramp(r, 1.95, 2.15), c, "#6a3a56"); a = s.math("ARCTAN2", x, z); star = s.math("ABSOLUTE", s.sub(q, s.add(.66, s.mul(s.math("COSINE", s.mul(a, 5.0)), .24)))); s.finish(s.mix(s.ramp(star, .075, .045), c, "#5a2444"), .8, s.ramp(star, .045, .075), .5, .03)
    # Painted ornaments. White paint is a little blue here: warm white would glow.
    def flakes(s, y0, many_, size, arms=6.0):
        a = s.math("ARCTAN2", s.axis(0), s.axis(2)); u = s.mul(s.sub(s.math("FRACT", s.mul(a, many_ / TAU)), .5), TAU / many_ * 1.25); v = s.sub(s.axis(1), y0); r = s.math("SQRT", s.add(s.mul(u, u), s.mul(v, v))); k = s.math("ARCTAN2", u, v); arm = s.math("ABSOLUTE", s.math("SINE", s.mul(k, arms / 2))); thin = s.ramp(s.mul(arm, r), size * .20, size * .13); ball_2 = s.mul(s.ramp(s.math("ABSOLUTE", s.sub(r, size * .60)), size * .14, size * .08), s.ramp(arm, .70, .88)); return s.mul(s.ramp(r, size, size * .92), s.big(thin, ball_2))
    s = mats.Surface("homered", metal=.10); n = s.noise(4, 4); c = s.mix(s.ramp(n, .3, .7), "#8a1236", "#a81c44"); c = s.mix(s.ramp(s.axis(1), 1.0, .15), c, "#560c2c"); white = "#ece8ff"
    for y0, m, z_ in ((2.02, 9, .20), (.68, 11, .17), (3.02, 5, .13)): c = s.mix(flakes(s, y0, m, z_), c, white)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#3a0a24"); s.finish(c, s.add(.20, s.mul(n, .12)), n, .2, .008)
    s = mats.Surface("hometeal", metal=.10); n = s.noise(4, 4); c = s.mix(s.ramp(n, .3, .7), "#0c5a5a", "#127468"); c = s.mix(s.ramp(s.axis(1), 1.0, .15), c, "#083a44"); c = s.mix(flakes(s, .64, 10, .16), c, "#cfeaff"); c = s.mix(flakes(s, 2.36, 10, .10), c, "#cfeaff"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#082440"); s.finish(c, s.add(.20, s.mul(n, .12)), n, .2, .008)
    mats.plain("ribteal", "#0a4048", .3); s = mats.Surface("beltdots", metal=.3); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); u = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(a, 26 / TAU)), .5)); s.finish(s.mix(s.ramp(u, .18, .13), "#cdd4f4", "#7c1236"), .32)
    # The star: amber, brighter to the middle, with fine rays pressed into the glass.
    s = mats.Surface("starglass", glow=.97); x, y = s.axis(0), s.sub(s.axis(1), 1.18); r = s.math("SQRT", s.add(s.mul(x, x), s.mul(y, y))); a = s.math("ARCTAN2", x, y); ray = s.math("ABSOLUTE", s.math("SINE", s.mul(a, 20.0))); c = s.mix(s.ramp(r, 1.35, .10), "#f08a28", "#fff0b0"); c = s.mix(s.mul(s.ramp(ray, .35, .05), s.ramp(r, .15, .5)), c, "#e87a20"); s.finish(c, .16, s.mul(ray, 1.0), .3, .02)
    # Hand-painted gold: satin, and enamel in the belts. The light comes from the windows.
    s = mats.Surface("homegold", metal=.32); y = s.axis(1); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); n = s.noise(5, 5, rough=.62); fine = s.noise(38, 3); c = s.mix(s.ramp(n, .32, .70), "#eeac42", "#f8c860"); belt = s.mul(s.ramp(y, 1.90, 1.92), s.ramp(y, 2.09, 2.07)); low_ = s.mul(s.ramp(y, .90, .92), s.ramp(y, 1.09, 1.07)); zig = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(a, 18 / TAU)), .5))
    enamel = s.mix(s.ramp(s.sub(s.mul(s.sub(y, 1.92), 3.2), zig), -.02, .02), "#c8283c", "#fff0dc"); c = s.mix(belt, c, enamel); enamel2 = s.mix(s.ramp(s.sub(s.mul(s.sub(y, .92), 3.2), zig), -.02, .02), "#1f7f86", "#fff0dc"); c = s.mix(low_, c, enamel2)
    u = s.sub(s.math("FRACT", s.mul(a, 14 / TAU)), .5); v = s.sub(y, 2.36); dot = s.ramp(s.math("SQRT", s.add(s.math("POWER", s.mul(u, .55), 2.0), s.mul(v, v))), .070, .055); c = s.mix(dot, c, "#fff0dc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#6a2a30"); s.finish(c, s.add(.36, s.mul(s.sub(fine, .5), .25)), s.add(n, s.mul(fine, .4)), .25, .012)
    s = mats.Surface("homewindow", glow=1.0); f = s.noise(2.4, 3); s.finish(s.mix(s.ramp(f, .3, .7), "#ffca6a", "#ffeeb8"), .3); s.soft = .85; mats.plain("whiteframe", "#f6ead8", .5); mats.wood("stepwood", "#a8686c", "#6a3a4c", (1.2, 9, 9), .6); mats.wood("homedoorred", "#c02c3e", "#7c1c34", (9, 1, 9), .45); mats.plain("firgreen", "#1f6a5c", .4)
    s = mats.Surface("beltgold", metal=.85); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); u = s.mul(s.sub(s.math("FRACT", s.mul(a, 16 / TAU)), .5), .51); v = s.axis(1); r = s.math("SQRT", s.add(s.mul(u, u), s.mul(v, v))); k = s.math("ARCTAN2", u, v); star = s.ramp(s.sub(r, s.add(.062, s.mul(s.math("COSINE", s.mul(k, 5.0)), .024))), .004, -.004); s.finish(s.mix(star, "#e8a83e", "#b3213c"), .32, star, -.5, .012)


# ------------------------------------------------------------------ start

ALL = {"branch0": lambda st: branch(st, 0), "branch1": lambda st: branch(st, 1), "branch2": lambda st: branch(st, 2), "branch0far": lambda st: branch(st, 0, "far"), "branch1far": lambda st: branch(st, 1, "far"), "branch2far": lambda st: branch(st, 2, "far"), "top": top, "topstar": topstar, "home0": home0, "home1": home1, "home2": home2, "trunk": trunk_, "meltbowl": meltbowl, "candle": candle, "snow0": lambda st: snowlump(st, 0), "snow1": lambda st: snowlump(st, 1), "mirror": mirror, "ball": ball_, "cap": cap, "garlandlamp": garlandlamp}
VIEW = {"branch": ((0, .3, 2.0), 5.4, 20, 34), "top": ((0, 3.0, 0), 10.6, 10, 10), "topstar": ((0, 1.6, 0), 3.8, 20, 6), "home": ((0, 1.95, 0), 5.2, 22, 10), "trunk": ((0, 1.0, 0), 7.0, 20, 34), "meltbowl": ((0, .7, 0), 6.4, 20, 30), "candle": ((0, .9, 0), 2.1, 20, 10), "snow": ((0, .4, 0), 2.6, 20, 20), "mirror": ((0, 1.3, 0), 3.8, 20, 14), "ball": ((0, 0, 0), 3.6, 200, 6), "cap": ((0, .3, 0), 1.5, 20, 14), "garlandlamp": ((0, -.3, 0), 1.0, 20, 4)}

if __name__ == "__main__":
    st = Studio("tree", 1536, ao=.10, margin=.0022); city.st = st; only = [n for n in ALL if n in sys.argv]; names = only or list(ALL); kits(st)
    for i, n in enumerate(names): st.model(n, ((i % 4) * 24.0, 0, (i // 4) * -30.0)); ALL[n](st)
    spread(st); surfaces(); surfaces_farm(); surfaces_tree(); say(tally(st))
    if "count" in DO: only or lamp_places(st, f"{OUT}/tree-lamps.ts"); sys.exit()
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/tree-{what}{'-' + only[0] if only else ''}.png", [(t, h, tuple(st.place[n] + np.array(c)), w) for n in names for c, w, t, h in [VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]]], clay=what == "clay", samples=20, size=700, light=1.0, sky="#3a3c78")
    if BAKE and not MESH: st.bake(tint=(.20, .34, .16), far=.4, ao_strength=.60)
    if BAKE: st.write((60, 52), low=(34, 24))
