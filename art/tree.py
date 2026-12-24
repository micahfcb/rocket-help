"""The last planet: a gigantic pink fir at night. The globe is its crown, so branches with snow are the ground, and people live in the ornaments.
    python art/tree.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. Real fir branches: a brown twig, side twigs like the bones of a fish, needles that all point forward. Never a round bush.
 2. Light lives in the branches. Every tip carries a warm lamp, and the needles around it are painted warm. That paint glows (`lit` in src/scene/tree.ts).
 3. Snow lies in cushions along the backs of the twigs. It is blue in the shade and gold beside a lamp.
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
    out = {"garlandlamp": [0, -.42, 0]}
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

def twig(st, key, L, wide, lamps, seed, rows, snow):
    """One spray along +z, stem at the origin. wide: half width at some places along it. The sheet is a low roof with its ridge on the twig."""
    q = np.random.RandomState(seed); W = lambda t: curve_w(t, wide); m3 = [f"needle{key}{i}" for i in range(3)]; line = lambda z: np.stack([np.zeros_like(z), bow(L, z), z], 1); z = np.linspace(-.12, L * .95, 40)
    st.hi(sweep(line(z), np.linspace(.050, .016, 40) * L / 2.4, 9), "firbark"); needles(st, line(np.linspace(L * .16, L * .95, 30)), .20, q, m3); tuft(st, line(np.array([L * .94]))[0], (0, .10, 1), .24, m3[0], q)
    n = int(L / .27)
    for i in range(n):
        for s in (-1, 1):
            t = (i + .55 + .22 * s) / n * .88 + .02; z0 = L * t; ang = RAD(54 - 16 * t + q.uniform(-5, 5)); l = (W(t + .10) - .12) / math.sin(ang) * q.uniform(.90, 1.06)
            if l < .10: continue
            k = np.linspace(0, 1, 9); a = np.stack([s * math.sin(ang) * l * k, bow(L, z0) + (-.30 * k ** 1.5 + .10 * k ** 3) * l * .75, z0 + math.cos(ang) * l * k ** 1.12], 1); st.hi(sweep(a, np.linspace(.020, .009, 9), 6), "firbark"); needles(st, a[1:], .165, q, m3, .022); tuft(st, a[-1], a[-1] - a[-3], .19, m3[0], q, 20)
    ts = np.linspace(0, 1, rows + 1); v, f = [], []
    for t in ts:
        zz = -.16 + (L * 1.09 + .16) * t; w = W(np.clip(zz / L, 0, 1.09)) + .05; y = float(bow(L, zz)); v += [(-w, y - .20 * w, zz + .10 * w), (0, y + .09, zz), (w, y - .20 * w, zz + .10 * w)]
    st.lo(facing(Geo(v, grid(2, rows), [(0, 1)]), rows, (0, 1, 0)), "spray" + key, cage=.34, dens=1.0)
    # Snow: a cushion with soft lobes on the back of the twig. It thins out toward the tip, and here and there needles come through.
    def pad(nu, nv, d, z0, z1, sw):
        def fn(u, k):
            zz = z0 + (z1 - z0) * k; ends = np.clip(np.sin(np.clip(k, 0, 1) * math.pi), 0, 1) ** .42; lobe = 1 + (.48 * noise(np.stack([np.sign(u) * 3 + seed, zz * 2.6, zz * 0], 1), 1, seed) + .20 * noise(np.stack([np.sign(u) * 5, zz * 7, zz * 0], 1), 1, seed) if d else 0); w = sw * W(zz / L) * ends * lobe + .015
            h = (1 - np.abs(u) ** 2.6) ** .55; lump = 1 + .30 * noise(np.stack([u * w * 4, zz * 4, zz * 0 + seed], 1), 1, 3) if d else 1.0; x = u * w * 1.06; return np.stack([x, bow(L, zz) + .10 - .24 * np.abs(x) ** 1.2 + h * .15 * ends * lump - .05 * (np.abs(u) > .99), zz], 1)
        return facing(surf(fn, nu, nv, -1, 1, vs=np.linspace(0, 1, nv + 1) if d else [0, .10, .5, .90, 1]), nu * nv // 2, (0, 1, 0))
    for one in snow: first = count(st); g = pad(50, 90, True, *one); st.hi(g, "treesnow" + key, hard=180); st.lo(pad(3, 4, False, *one), "treesnow" + key, cage=.10, dens=.62, like=g); aside(st, first)
def bulb(st, at, r):
    """A small lamp that stands on the twig."""
    first = count(st); f = lambda d: lathe([(0, .0), (r * .95, r * .55), (r * .80, r * 1.7), (0, r * 2.8)] if not d else [*fillet([(0, 0), (r * .60, .0), (r * 1.02, r * 1.0), (r * .55, r * 2.1), (0, r * 2.75)], r * .5, 6)], 18 if d else 6).move(*at); st.both(f, "bulbwarm", cage=.02, dens=1.3)
    if not BAKE: return
    aside(st, first)

LAMPS = {"L": [(.0, .16, 2.18), (.42, .02, .98), (-.40, .04, 1.52)], "S": [(.0, .13, 1.30)]}
def kits(st):
    kit(st, "L", lambda: twig(st, "L", 2.4, [(-.1, .10), (.08, .40), (.26, .68), (.55, .54), (.82, .32), (1.0, .14), (1.1, .03)], LAMPS["L"], 3, 6, ((.34, .92, .30), (1.26, 1.80, .36))))
    kit(st, "S", lambda: twig(st, "S", 1.5, [(-.1, .10), (.12, .36), (.36, .46), (.68, .32), (1.0, .13), (1.1, .03)], LAMPS["S"], 8, 4, ((.42, .98, .36),)))
    kit(st, "bauble", lambda: bauble(st)); kit(st, "cone", lambda: fircone(st)); kit(st, "cap", lambda: cap_form(st))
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
def branch(st, k):
    """About 4.6 m long and 4 m wide, stem at the origin, tip along +z, resting on round ground. Its tip lies on the next row."""
    t = lambda turn, x, y, z, tip, size, roll=0: T(turn, (x, y + lie(z), z), tip, roll, size)
    if k == 0: put(st, "L", t(0, 0, .62, 0, 7, 1.85), t(36, .25, .42, .25, 10, 1.42, -6), t(-33, -.25, .46, .15, 9, 1.50, 6)); put(st, "S", t(68, .3, .26, .3, 12, 1.5), t(-70, -.3, .24, .4, 12, 1.45), t(17, .3, .74, 1.6, 4, 1.15), t(-20, -.25, .72, 1.1, 5, 1.05))
    if k == 1: put(st, "L", t(-5, .1, .64, .1, 7, 1.70), t(31, .35, .40, 0, 9, 1.58, -8), t(-42, -.3, .42, .2, 11, 1.34, 8)); put(st, "S", t(74, .2, .24, .5, 12, 1.35), t(-76, -.2, .22, .2, 12, 1.55), t(-24, -.2, .76, 1.5, 3, 1.2)); put(st, "cone", t(28, .42, .80, 1.75, 16, 1.5), t(62, .52, .70, 1.65, 22, 1.25))
    if k == 2: put(st, "L", t(6, 0, .58, 0, 7, 1.78), t(42, .2, .40, .3, 11, 1.30, -6), t(-30, -.3, .44, .0, 9, 1.60, 6)); put(st, "S", t(72, .3, .22, .2, 12, 1.5), t(-72, -.3, .24, .5, 12, 1.3), t(24, .3, .72, 1.5, 4, 1.25)); put(st, "bauble", T(0, (-.42, .86 + lie(2.2), 2.2), 14, 0, .34))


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
    st.both(body, "starglass", cage=.06, dens=1.1)
    st.both(lambda d: sweep([*rim, rim[0], rim[1]] if not d else np.concatenate([np.linspace(rim[i], rim[(i + 1) % 10], 12, endpoint=False) for i in range(10)] + [[rim[0], rim[0] + (rim[1] - rim[0]) * .05]]), .058, HI(d, 14, 4), caps=False), "leafgold", cage=.03, dens=.55)
    for s in (1, -1):
        first = count(st); st.both(lambda d: sweep([rim[0], c + [0, 0, D + .01], rim[4]] if 0 else [rim[0] * .98 + c * .02, c + [0, 0, D]], [.030, .044], HI(d, 10, 3)), "leafgold", cage=.02, dens=.4); repeat(st, first, [after(after(T(0, c), T(0, (0, 0, 0), 0, 72 * i)), T(0 if s > 0 else 180, (0, 0, 0))) if 0 else (rot("y", 0 if s > 0 else 180) @ rot("z", 72 * i), c - (rot("y", 0 if s > 0 else 180) @ rot("z", 72 * i)) @ c) for i in range(5)])
    st.both(lambda d: lathe(fillet([(.20, -.30), (.17, .02), (.30, .10), (.26, .22), (.40, .34), (.34, .46), (.12, .52)], .03, HI(d, 5, 1)) if d else [(.21, -.30), (.17, .04), (.30, .12), (.40, .34), (.12, .52)], HI(d, 80, 9)), "leafgold", cage=.05, dens=.5)


# ------------------------------------------------------------------ homes

def on_ball(c, r, turn, up):
    """A place on a ball that looks outward."""
    n = polar(turn, math.cos(RAD(up)), math.sin(RAD(up))); return frame(np.array(c) + n * r, n)
def porthole(st, at, r):
    st.both(lambda d: moved(lathe(fillet([(1.02 * r, -.12), (1.30 * r, -.02), (1.26 * r, .10), (1.02 * r, .12), (.96 * r, -.02)], .02, HI(d, 5, 1)) if d else [(1.04 * r, -.12), (1.30 * r, .02), (1.20 * r, .11), (.98 * r, .02)], HI(d, 72, 12)).rot("x", 90), at), "leafgold", cage=.04, dens=.9)
    st.both(lambda d: moved(lathe([(0, .065), (.5 * r, .055), (1.06 * r, .0)] if d else [(0, .06), (1.06 * r, .0)], HI(d, 60, 10)).rot("x", 90) if 0 else moved_ring(r, d), at), "homewindow", cage=.05, dens=1.2)
    for a in (0, 90): st.both(lambda d: moved((bevel(box(.055, 2.0 * r, .05), .012, 3) if d else box(.055, 2.0 * r, .05)).rot("z", a).move(0, 0, .065), at), "whiteframe", cage=.02, dens=.6)
def moved_ring(r, d): n = HI(d, 60, 10); return Geo([(0, 0, .035)] + [(math.cos(a) * r, math.sin(a) * r, .0) for a in np.arange(n) / n * TAU], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], [])
def homedoor(st, at, w, h, mat):
    st.both(lambda d: moved(frame_ring(arch(w, h, HI(d, 24, 6)), .10, .12, -.62, d, .018), at), "leafgold", cage=.04, dens=.9); st.both(lambda d: moved(_flat(arch(w + .02, h, HI(d, 24, 6)), .03), at), mat, cage=.05, dens=1.2)
    if True: st.hi(moved(ball(.045, 20, 12).move(w * .28, h * .46, .06), at), "leafgold"); st.hi(moved(lathe([(.10, 0), (.13, .02), (.10, .04)], 40).rot("x", 90).move(0, h * .70, .035), at), "leafgold"); st.hi(moved(moved_ring(.10, True).move(0, h * .70, .03), at), "homewindow")
def snowfoot(st, r, seed, h=.42, n=11):
    """A ring of snow that the ornament has sunk into."""
    def f(d):
        g = lathe([(r + 1.05, -.42), (r + .82, .02), (r + .42, h * .70), (r + .08, h), (r - .30, h * .55)], HI(d, 140, n)) if not d else lathe(fillet([(r + 1.05, -.42), (r + .80, .04), (r + .40, h * .78), (r + .05, h), (r - .30, h * .5)], .16, 9), 140)
        a = np.arctan2(g.v[:, 0], g.v[:, 2]); k = 1 + .13 * np.sin(a * 3 + seed) + .07 * np.sin(a * 5 + seed * 2); out = smoothstep(r - .1, r + .8, np.hypot(g.v[:, 0], g.v[:, 2])); v = g.v.copy(); v[:, [0, 2]] *= (1 + (k - 1) * out)[:, None]; v[:, 1] = np.where(v[:, 1] > 0, v[:, 1] * (1 + .25 * np.sin(a * 2 + seed)) * (1 - .72 * np.exp(-(a / .42) ** 2)), v[:, 1])
        g = Geo(v, g.f, g.seams); return push(g, fbm(g.v, 1.4, 4, seed) * .10) if d else g
    st.both(f, "drift", cage=.16, dens=.42, smooth=True)
def snowcap(st, c, r, top_, low_, seed, n=12, hole=.0):
    """Snow that lies on a ball, with soft tongues at its rim. Angles from the top in degrees."""
    def f(d):
        m = HI(d, 180, n); rows = np.linspace(0, 1, HI(d, 26, 4)); a = np.arange(m) / m * TAU; v = []
        for k in rows:
            edge = low_ * (1 if d else .84) * (1 + .16 * np.sin(a * 3 + seed) + .13 * np.sin(a * 5 + seed * 1.7) + (.07 * np.sin(a * 11 + seed) if d else 0)); t = np.radians(top_ + (edge - top_) * k); rr = r + .015 + .115 * (1 - k ** 3.2) ** .6 * (1 if k < 1 else 0); v += [(math.sin(x) * np.sin(y) * rr, np.cos(y) * rr, math.cos(x) * np.sin(y) * rr) for x, y in zip(a, t)]
        g = Geo(np.array(v) + c, grid(m, len(rows) - 1, True), []); g = facing(g, 0, (0, 1, 0)); return push(g, fbm(g.v, 2.0, 4, seed) * .035) if d else g
    st.both(f, "drift", cage=.10, dens=.6, smooth=True)
def home0(st):
    """A golden ball with painted belts: 3.5 m high. The cap is the roof, with a chimney ring. Door at +z."""
    c, R = np.array([0, 1.50, 0]), 1.42
    def body(d):
        p = [(math.sin(t) * R, 1.50 - math.cos(t) * R) for t in np.linspace(RAD(14), RAD(171), HI(d, 220, 11))]
        if d: p = [(x + .045 * sum(gauss(y, m, .025) for m in (.93, 1.93)) * 1.0 + .03 * sum(gauss(y, m, .02) for m in (1.05, 2.05)), y) for x, y in p]
        return lathe(p, HI(d, 220, 18), 180)
    st.both(body, "homegold", cage=.10, dens=.55, smooth=True)
    homedoor(st, (np.eye(3), np.array([0, .36, 1.44])), .66, 1.22, "homedoorred")
    for t, u in ((-58, 8), (58, 8), (180, 6), (118, 8), (-118, 8)): porthole(st, on_ball(c, R - .03, t, u), .27)
    porthole(st, on_ball(c, R - .02, 0, 38), .19)
    # Steps, and a small roof of snow over the door.
    st.both(lambda d: (bevel(box(1.06, .16, .62), .03, 4) if d else box(1.06, .16, .62)).move(0, .29, 1.78), "stepwood", cage=.04, dens=.7); st.both(lambda d: (bevel(box(1.36, .16, .5), .03, 4) if d else box(1.36, .16, .5)).move(0, .16, 2.12), "stepwood", cage=.04, dens=.7)
    snowcap(st, c, R, 17, 31, 1.0); put(st, "cap", T(0, (0, 2.83, 0), 0, 0, 1.06)); snowfoot(st, 1.05, 2.0)
    for s in (-1, 1): bulb(st, (s * .58, 1.30, 1.44), .08)


# ------------------------------------------------------------------ mirrors

def mirror(st):
    """What holds a mirror ball of 1.2 m radius, whose middle is 1.42 over the ground: a gold cradle on snow. Origin at the ground."""
    st.both(lambda d: lathe(fillet([(.62, .34), (.80, .30), (.90, .42), (.84, .54), (.70, .50)], .03, HI(d, 6, 1)) if d else [(.62, .36), (.84, .30), (.90, .44), (.80, .55)], HI(d, 120, 16)), "leafgold", cage=.05, dens=.6)
    first = count(st); curl = spline([(0, .42, .84), (0, .30, 1.10), (0, .06, 1.24), (0, .02, 1.46), (0, .16, 1.56), (0, .25, 1.45), (0, .18, 1.38)], 60); st.both(lambda d: sweep(curl if d else curl[np.linspace(0, 59, 8).astype(int)], np.linspace(.085, .045, 60 if d else 8), HI(d, 16, 5)), "leafgold", cage=.03, dens=.6); repeat(st, first, [T(a) for a in (60, 180, 300)])
    snowfoot(st, .52, 5.0, .26, 11); put(st, "cap", T(0, (0, 1.42 + 1.14, 0), 0, 0, .66))
def ball_(st):
    """What holds a large mirror ball of 1.25 m radius. Origin in its middle: a belt with stars, a round hatch at -z (bone `hatch`), a drop below. The cap is `cap`, at y 1.18."""
    st.both(lambda d: lathe(fillet([(1.235, -.17), (1.31, -.15), (1.31, .15), (1.235, .17)], .025, HI(d, 5, 1)) if d else [(1.23, -.18), (1.31, -.15), (1.31, .15), (1.23, .18)], HI(d, 200, 22)), "beltgold", cage=.04, dens=.5)
    st.both(lambda d: lathe(fillet([(0, -1.86), (.06, -1.72), (.17, -1.52), (.10, -1.36), (.30, -1.27), (.38, -1.16)], .03, HI(d, 5, 1)) if d else [(0, -1.86), (.17, -1.52), (.10, -1.36), (.38, -1.16)], HI(d, 60, 8)), "leafgold", cage=.03, dens=.5)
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
            s = mats.Surface(f"needle{key}{i}"); f = s.noise(2.2, 3); c = s.mix(s.ramp(f, .30, .72), a, b); c = s.mix(s.mul(s.ramp(s.noise(31, 2), .52, .68), .45), c, b); c = s.mix(s.mul(s.ramp(s.cavity(.07), .60, .10), .55), c, "#7a1668"); c = s.mix(s.ramp(s.axis(2), (2.4 if key == 'L' else 1.5) * .62, .0), c, '#4a0f4e'); g = near_lamps(s, key); s.finish(s.mix(s.mul(g, .82), c, s.mix(s.ramp(g, .35, .95), "#ff8a4a", "#ffd48a")), .5)
        s = mats.Surface("treesnow" + key); g = near_lamps(s, key, .52); f = s.noise(14, 5); c = s.mix(s.ramp(s.noise(1.8, 3), .35, .65), "#c6d8ff", "#e6eeff"); c = s.mix(s.mul(s.ramp(f, .62, .72), .4), c, "#c4d0f2"); s.finish(s.mix(s.mul(g, .85), c, "#ffd092"), .75, f, .25, .01); s.soft = .25
        s = mats.Surface("spray" + key, glass=1, sway=1); s.cut = True; s.soft = .35; s.finish(PINK, .5)
    s = mats.Surface("firdark"); s.finish(s.mix(s.noise(3, 4), "#2a0a30", "#4a1244"), .9); mats.wood("firbark", "#6a3a56", "#3a1c38", (8, 8, 1.6), .8); s = mats.Surface("drift"); f = s.noise(9, 5); s.finish(s.mix(s.ramp(s.noise(1.1, 3), .35, .65), "#c8d8fc", "#e8eeff"), .75, f, .25, .014); s.soft = .2
    s = mats.Surface("bulbwarm", glow=.9); s.finish(s.mix(s.noise(3, 2), "#ffb347", "#ffd98a"), .25); s = mats.Surface("conewood"); z = s.noise(9, 4); s.finish(s.mix(s.ramp(s.cavity(.05), .3, .9), "#3a1c34", s.mix(z, "#8a5068", "#c08a98")), .7); mats.plain("conedark", "#2c142a", .9)
    mats.steel("leafgold", "#f0b548", .30, (6, 6, 6), "#8a4a24", metal=.85); s = mats.Surface("baublered", metal=.35); s.finish(s.mix(s.ramp(s.math("ABSOLUTE", s.axis(1)), .20, .16), "#d8243c", "#f7d070"), .22)
    # The star: amber, brighter to the middle, with fine rays pressed into the glass.
    s = mats.Surface("starglass", glow=.97); x, y = s.axis(0), s.sub(s.axis(1), 1.18); r = s.math("SQRT", s.add(s.mul(x, x), s.mul(y, y))); a = s.math("ARCTAN2", x, y); ray = s.math("ABSOLUTE", s.math("SINE", s.mul(a, 20.0))); c = s.mix(s.ramp(r, 1.35, .10), "#f08a28", "#fff0b0"); c = s.mix(s.mul(s.ramp(ray, .35, .05), s.ramp(r, .15, .5)), c, "#e87a20"); s.finish(c, .16, s.mul(ray, 1.0), .3, .02)
    # Hand-painted gold: satin, and enamel in the belts. The light comes from the windows.
    s = mats.Surface("homegold", metal=.32); y = s.axis(1); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); n = s.noise(5, 5, rough=.62); fine = s.noise(38, 3); c = s.mix(s.ramp(n, .32, .70), "#eeac42", "#f8c860"); belt = s.mul(s.ramp(y, 1.90, 1.92), s.ramp(y, 2.09, 2.07)); low_ = s.mul(s.ramp(y, .90, .92), s.ramp(y, 1.09, 1.07)); zig = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(a, 18 / TAU)), .5))
    enamel = s.mix(s.ramp(s.sub(s.mul(s.sub(y, 1.92), 3.2), zig), -.02, .02), "#c8283c", "#fff0dc"); c = s.mix(belt, c, enamel); enamel2 = s.mix(s.ramp(s.sub(s.mul(s.sub(y, .92), 3.2), zig), -.02, .02), "#1f7f86", "#fff0dc"); c = s.mix(low_, c, enamel2)
    u = s.sub(s.math("FRACT", s.mul(a, 14 / TAU)), .5); v = s.sub(y, 2.36); dot = s.ramp(s.math("SQRT", s.add(s.math("POWER", s.mul(u, .55), 2.0), s.mul(v, v))), .070, .055); c = s.mix(dot, c, "#fff0dc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#6a2a30"); s.finish(c, s.add(.36, s.mul(s.sub(fine, .5), .25)), s.add(n, s.mul(fine, .4)), .25, .012)
    s = mats.Surface("homewindow", glow=1.0); f = s.noise(2.4, 3); s.finish(s.mix(s.ramp(f, .3, .7), "#ffca6a", "#ffeeb8"), .3); s.soft = .85; mats.plain("whiteframe", "#f6ead8", .5); mats.wood("stepwood", "#a8686c", "#6a3a4c", (1.2, 9, 9), .6); mats.wood("homedoorred", "#c02c3e", "#7c1c34", (9, 1, 9), .45); mats.plain("firgreen", "#1f6a5c", .4)
    s = mats.Surface("beltgold", metal=.85); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); u = s.mul(s.sub(s.math("FRACT", s.mul(a, 16 / TAU)), .5), .51); v = s.axis(1); r = s.math("SQRT", s.add(s.mul(u, u), s.mul(v, v))); k = s.math("ARCTAN2", u, v); star = s.ramp(s.sub(r, s.add(.062, s.mul(s.math("COSINE", s.mul(k, 5.0)), .024))), .004, -.004); s.finish(s.mix(star, "#e8a83e", "#b3213c"), .32, star, -.5, .012)


# ------------------------------------------------------------------ start

ALL = {"branch0": lambda st: branch(st, 0), "branch1": lambda st: branch(st, 1), "branch2": lambda st: branch(st, 2), "top": top, "topstar": topstar, "home0": home0, "mirror": mirror, "ball": ball_, "cap": cap, "garlandlamp": garlandlamp}
VIEW = {"branch": ((0, .3, 2.0), 5.4, 20, 34), "top": ((0, 3.0, 0), 10.6, 10, 10), "topstar": ((0, 1.6, 0), 3.8, 20, 6), "home": ((0, 1.7, 0), 4.6, 22, 10), "mirror": ((0, 1.3, 0), 3.8, 20, 14), "ball": ((0, 0, 0), 3.6, 200, 6), "cap": ((0, .3, 0), 1.5, 20, 14), "garlandlamp": ((0, -.3, 0), 1.0, 20, 4)}

if __name__ == "__main__":
    st = Studio("tree", 1536, ao=.10, margin=.0022); city.st = st; only = [n for n in ALL if n in sys.argv]; names = only or list(ALL); kits(st)
    for i, n in enumerate(names): st.model(n, ((i % 4) * 24.0, 0, (i // 4) * -30.0)); ALL[n](st)
    spread(st); surfaces(); surfaces_farm(); surfaces_tree(); say(tally(st))
    if "count" in DO: only or lamp_places(st, f"{OUT}/tree-lamps.ts"); sys.exit()
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/tree-{what}{'-' + only[0] if only else ''}.png", [(t, h, tuple(st.place[n] + np.array(c)), w) for n in names for c, w, t, h in [VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]]], clay=what == "clay", samples=20, size=700, light=1.0, sky="#3a3c78")
    if BAKE and not MESH: st.bake(tint=(.20, .34, .16), far=.4, ao_strength=.60)
    if BAKE: st.write((60, 52), low=(34, 24))
