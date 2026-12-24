"""More of the giant's vegetable garden: hump, compost heap, rain barrel, two more houses, tall plants, beds and tools. Loaded by art/farm.py, which bakes everything into one pack.

Checklist
 1. The three houses are three people: `pumpkin0` a round home, `pumpkin1` a tall sleepy tower with a stalk like a nightcap, `pumpkin2` a flat bakery of three stacked pumpkins.
 2. Tall thin things (`corn`, `beans`) show the way from far: one straight and yellow, one a tent with red flowers.
 3. The heap is funny and tidy: every scrap is large enough to name.
 4. Only the hump glows. Nothing else in the garden may look hot.
"""
from farm import *
from honey import near
from village import _fine, _flat, stamp


# ------------------------------------------------------------------ small things that many models use

def twice(st, make, mat, places, **kw):
    first = count(st); st.both(make, mat, **kw); repeat(st, first, places)
def disk(r, n, y=0.0): return Geo([(math.sin(a) * r, y, math.cos(a) * r) for a in np.arange(n) / n * TAU], [tuple(range(n))], [])
def planks(st, w, h, t, mat, seed=0, dens=.8, put=lambda g: g):
    """A board, its middle at the origin."""
    st.hi(put(push(soft_box(w, h, t, .02, True, 3, .06, .012, seed), fbm(soft_box(w, h, t, .02, True, 3, .06, .012, seed).v * [.4, 4, 2], 3, 3, seed) * .012)), mat); st.lo(put(box(w, h, t)), mat, cage=.04, dens=dens)
def tomatoes(st, places, r=.16):
    first = count(st); st.both(lambda d: tomato_form(d).scale(r), "tomatoskin", cage=.02, dens=1.0)
    star = join(*[sweep(spline([(0, .52, 0), (math.sin(a) * .3, .66, math.cos(a) * .3), (math.sin(a) * .62, .60, math.cos(a) * .62)], 8), np.linspace(.09, .02, 8), 6).scale(1, .6, 1) for a in np.arange(6) * TAU / 6], sweep([(0, .5, 0), (.05, .95, .05)], .07, 6)); st.hi(star.scale(r), "stem"); repeat(st, first, places)
def lettuce(st, places, mat="frondleaf"):
    """A small open head, a rosette of two rings."""
    first = count(st); q = np.random.RandomState(2)
    for n, r, y, tip in ((7, .24, .02, 62), (6, .16, .10, 36), (4, .07, .16, 14)):
        for i in range(n):
            a = 360 / n * i + 20 * r; U, V = np.meshgrid(np.linspace(-1, 1, 18), np.linspace(0, 1, 18)); u, v = U.ravel(), V.ravel(); w = .15 * np.sin(np.clip(v * .8 + .15, 0, 1) * math.pi) ** .6; g = Geo(np.stack([u * w, v * .30, .10 * v ** 2 * -1 + .06 * u * u + .025 * smoothstep(.6, 1, np.maximum(abs(u), v)) * np.sin(u * 9 + i + v * 7)], 1), grid(17, 17)); st.hi(g.rot("x", tip).rot("y", a).move(*polar(a, r * .4, y)), mat, 80)
    st.lo(lathe([(.05, .24), (.20, .25), (.37, .13), (.33, -.03)][::-1], 9), mat, cage=.11, dens=.9); st.lo(disk(.20, 5, .22), mat, cage=.10, dens=.8); repeat(st, first, places)
def blade(st, mat, places, w=.13, L=1.0, dens=.8, bend=.55):
    """One long leaf that hangs over, used many times. Foot at the origin, tip along +y, falls to -z."""
    first = count(st); g, r = long_leaf(w, bend, 0); st.hi(g.scale(L), mat, 80); st.hi(r.scale(L), mat + "rib"); t = np.array([0, .25, .6, 1.0]); W = w * np.array([.45, .95, .95, .1]); lo = facing_z(Geo([(u * W[i], t[i], .35 * abs(u) * W[i] - bend * t[i] ** 2 * .5) for i in range(4) for u in (-1, 0, 1)], grid(2, 3), [(0, 1)])); st.lo(lo.scale(L), mat, cage=.05, dens=dens); repeat(st, first, places)


# ------------------------------------------------------------------ hump: the fire runs under the earth

def hump(st):
    """A running wave of earth, 1.7 m long. It moves to +z. The cracks glow, but its foot is dark. 0.6 m high."""
    def f(d):
        n, m = HI(d, 620, 14), HI(d, 260, 4); v = []
        for e in (np.linspace(0, 1, m + 1) if d else (0, .38, .72, .90, 1.0)):
            for a in np.arange(n) / n * TAU: z = math.cos(a); L = 1.0 if z < 0 else .74; r = e; y = .62 * (1 - r ** 2.3) - .22 * r ** 8; v.append((math.sin(a) * r * (.66 - .10 * max(0, -z)), y * (1 - .42 * max(0, -z * r)), z * r * L))
        g = Geo(v, grid(n, m, True)); g = facing(g, n * (m // 2), (0, 1, 0))
        if d: e, _ = near(g.v * [1, 1.4, 1], np.random.RandomState(3).uniform(-1, 1, (26, 3)) * [.75, .4, 1.0] + [0, .4, 0], np.zeros(26)); top = smoothstep(.08, .40, g.v[:, 1]); g = push(g, (.05 * fbm(g.v, 3, 3, 1) + .07 * smoothstep(.0, .10, e) * top)); return split(st, g, np.where((e < .045) & (g.v[:, 1] > .16), 1, 0), ("hotearth", "crack"), 60)
        return g
    f(True); st.lo(f(False), "hotearth", cage=.14, dens=1.1); q = np.random.RandomState(4)
    for i in range(9):
        a = i * 40 + q.uniform(-12, 12); z = q.uniform(.09, .17); at = (math.sin(RAD(a)) * .66, .02 + z * .3, math.cos(RAD(a)) * (.80 if abs(a - 180) > 90 else 1.0) - .02); g = clod(True, 40 + i, z, at); st.hi(g, "earth"); st.lo(clod(False, 40 + i, z, at, 14), "earth", cage=.05, dens=.6, like=g)


# ------------------------------------------------------------------ the compost heap in the hall

HEAP = ((-5.2, 1.0, 1.4), (0.0, 1.6, 0.0), (5.2, 1.0, 1.4))     # the three holes; the rules have the same places, with this model at (0, floor, -55)
def heap(st):
    """A long heap of compost with three holes. Put a `carrot` exactly at each place of HEAP: it stands there as in `hole`."""
    lip = .50; first = count(st); y = lambda r: lip + .10 - .62 * np.maximum(r - 1.05, 0) ** 1.25
    def mound(d):
        rr = np.linspace(.80, 4.1, 140) if d else (.80, 1.05, 1.7, 2.7, 4.1); g = facing(lathe([(r, float(y(r))) for r in rr], HI(d, 300, 16)), HI(d, 300, 16) * 2, (0, 1, 0)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); r = np.hypot(g.v[:, 0], g.v[:, 2]); k = 1 + smoothstep(1.3, 3, r) * (.06 * np.sin(a * 2 + 1) + .04 * np.sin(a * 5)); g = Geo(g.v * np.stack([k, k * 0 + 1, k], 1), g.f, g.seams); return push(g, (.10 * fbm(g.v, 1.6, 4, 3) + .05 * np.maximum(noise(g.v, 5, 5), 0)) * smoothstep(1.0, 1.4, r)) if d else g
    st.both(mound, "compost", cage=.20, dens=.55, smooth=True); q = np.random.RandomState(8); st.hi(join(*[clod(True, i % 9, q.uniform(.03, .11), polar(a, r, float(y(r)) + .02)) for i in range(150) for a, r in [(q.uniform(0, 360), q.uniform(1.25, 3.4))]]), "compost")
    ring_(st, 11, lip, 22); st.both(lambda d: facing(lathe([(.80, .56), (.72, -.1), (.62, -.7), (0, -.8)], HI(d, 100, 12)), 14, (0, 0, -1)).flip() if 0 else throat(d), "throat", cage=.05, dens=.4)
    repeat(st, first, [T(a, p) for a, p in zip((0, 130, 250), HEAP)])
    def back(d):
        n, m = HI(d, 300, 18), HI(d, 90, 4); v = [(math.sin(a) * e * 8.0, 2.35 * (1 - e ** 2.2) - .5 * e ** 6 + (.12 * math.sin(e * 5 + a * 3)) * (1 - e), math.cos(a) * e * 3.3 - 1.5) for e in np.linspace(0, 1, m + 1) for a in np.arange(n) / n * TAU]; g = facing(Geo(v, grid(n, m, True)), n * (m // 2), (0, 1, 0)); return push(g, .16 * fbm(g.v, 1.1, 4, 4) + .05 * np.maximum(noise(g.v, 5, 2), 0)) if d else g
    first = count(st); st.both(back, "compost", cage=.30, dens=.40, smooth=True); aside(st, first)
    scraps(st)
def ring_(st, n, y, tris, r=HOLE_R + .14, size=(.30, .26, .25), seed=60):
    for i in range(n): g = lambda d: (lambda b: push(b, noise(b.v * 1.1, 1, seed + i) * .10 + (noise(b.v, 2.6, seed + 20 + i) * .035 if d else 0)))(ball(1, HI(d, 40, 6), HI(d, 26, 3))).scale(*np.array(size) * (.9 + .2 * ((i * 7) % 5) / 4)).rot("x", 14).rot("y", 360 / n * i + 9 * (i % 3)).move(*polar(360 / n * i, r, y + .03 * ((i * 7) % 3 - 1))); f = g(True); st.hi(f, "palestone", 60); st.lo(g(False), "palestone", cage=.10, dens=.6, like=f)
def throat(d): return facing(lathe([(0, -.8), (.62, -.7), (.72, -.1), (.80, .56)], HI(d, 100, 12)), HI(d, 100, 12) * 2 + 1, (0, 0, -1) if 0 else -np.array(lathe([(0, -.8), (.62, -.7), (.72, -.1), (.80, .56)], HI(d, 100, 12)).v[HI(d, 100, 12) * 2 + 1]) * [1, 0, 1])


def scraps(st):
    """What the kitchen threw on the heap. All of it is large, whole and clean enough to name."""
    # Two halves of an egg shell, a melon rind like a boat, an apple core, a tea bag, tomatoes, leaves, a banana skin.
    def egg(d):
        p = [(.0, 0), (.24, .04), (.40, .20), (.44, .42)]; g = lathe(spline([(*a, 0) for a in p], 50)[:, :2] if d else p, HI(d, 160, 10), 180); a = np.arctan2(g.v[:, 0], g.v[:, 2]); k = smoothstep(.25, .44, g.v[:, 1]); g.v[:, 1] += k * .07 * (np.abs(((a / TAU * 9) % 1) - .5) * 4 - 1); return g
    first = count(st); g = egg(True); st.hi(g, "eggshell"); st.hi(Geo(g.v * .95 + [0, .02, 0], g.f).flip(), "eggin"); st.lo(egg(False), "eggshell", cage=.06, dens=.9); st.lo(Geo(egg(False).v * .96 + [0, .02, 0], egg(False).f).flip(), "eggin", cage=.05, dens=.7); repeat(st, first, [(rot("z", 28) @ rot("y", 40) * 1.9, np.array([-2.5, .62, 2.35])), (rot("x", 62) @ rot("y", 10) * 1.75, np.array([2.5, .70, 2.25]))])
    def melon(d): a = np.linspace(-1.25, 1.25, HI(d, 80, 7)); c = np.linspace(0, math.pi, HI(d, 40, 5)); return Geo([(math.sin(t) * .95 , .95 - math.cos(t) * .95 + (1 - math.sin(b)) * .0, 0) if 0 else (math.sin(t) * (.55 + .40 * math.sin(b)), 1.0 - math.cos(t) * (.55 + .40 * math.sin(b)), math.cos(b) * .36 * math.cos(t * .95)) for t in a for b in c], grid(len(c) - 1, len(a) - 1))
    first = count(st); g = facing(melon(True), 40 * 40 + 20, (0, -1, 0)); st.hi(g, "melonrind"); st.hi(Geo(g.v * [.96, 1, .9] + [0, .06, 0], g.f).flip(), "melonred"); lo = facing(melon(False), 3 * 5 + 2, (0, -1, 0)); st.lo(lo, "melonrind", cage=.07, dens=.8); st.lo(Geo(lo.v * [.96, 1, .9] + [0, .06, 0], lo.f).flip(), "melonred", cage=.05, dens=.8); repeat(st, first, [(rot("y", 24) @ rot("z", -12) @ rot("x", -28) * 1.9, np.array([3.0, 1.30, -.9]))])
    core = [(.0, 0), (.30, .02), (.27, .14), (.13, .34), (.13, .56), (.30, .78), (.24, .90), (0, .84)]; at = after(T(0, (-3.2, 1.55, -.6)), (rot("z", 24) * 2.0, np.zeros(3))); st.both(lambda d: moved(lathe(spline([(*a, 0) for a in core], 60)[:, :2] if d else core, HI(d, 70, 8)), at), "applecore", cage=.05, dens=.8, smooth=True); st.both(lambda d: moved(sweep(spline([(0, .82, 0), (.04, 1.0, .02), (.14, 1.14, .02)], HI(d, 14, 3)), .028, HI(d, 10, 3)), at), "darkwood", cage=.02, dens=.6)
    tomatoes(st, [T(20, (1.6, 2.0, -1.5), 0, 20, 3.4), T(130, (-1.5, 2.1, -1.5), 14, 0, 3.8), T(250, (-7.1, .62, .2), 0, -14, 3.3)], .16)
    first = count(st); st.hi(soft_box(.72, .84, .20, .08, True, 4, .04, .03, 1), "teabag"); st.lo(bevel(box(.70, .82, .18), .06, 1), "teabag", cage=.05, dens=.8); st.hi(bevel(box(.30, .30, .02), .01, 2).move(-.62, .72, .14), "tealabel"); st.lo(box(.30, .30, .02).move(-.62, .72, .14), "tealabel", cage=.02, dens=1.3); st.both(lambda d: sweep(spline([(0, .40, 0), (-.18, .78, .06), (-.42, .82, .14), (-.58, .74, .14)], HI(d, 20, 4)), .012, HI(d, 8, 3)), "seed", cage=.02, dens=.5); aside(st, first) if 0 else repeat(st, first, [(rot("y", -20) @ rot("x", -30) @ rot("z", 10) * 1.7, np.array([6.3, .95, -.5]))])
    for i, (x, y, z, a, k) in enumerate(((-4.0, 1.42, .1, 20, .9), (1.4, 1.28, 1.75, 200, .8), (6.9, .85, .9, 80, .85))): leaf_roof(st, (rot("y", a) @ rot("x", -78), np.array([x, y, z])), k * 1.3, dens=.55)
    for i, (x, y, z, a) in enumerate(((-.9, 1.95, -1.6, 0), (.6, 2.3, -1.7, 70), (4.1, 1.7, -1.3, 130))): blade(st, "yellowleaf", [T(a, (x, y, z), 50), T(a + 110, (x + .2, y, z + .1), 62), T(a + 230, (x, y, z), 56)], .20, 1.3, .7) if i == 0 else None
    # A worm with a straw hat lives here.
    wp = spline([(-1.55, 1.0, 1.55), (-1.62, 1.85, 1.58), (-1.50, 2.30, 1.74), (-1.44, 2.56, 1.92)], HI(True, 60, 5)); r_ = lambda n: np.interp(np.linspace(0, 1, n), [0, .8, 1], [.25, .23, .22]); st.both(lambda d: join(sweep(wp if d else resample(wp, 4), (r_(60) * (1 + .06 * np.sin(np.arange(60) * 1.05))) if d else r_(4), HI(d, 40, 8)), ball(.25, HI(d, 40, 8), HI(d, 26, 5)).move(*wp[-1])), "worm", cage=.05, dens=1.0, smooth=True); st.both(lambda d: join(*[ball(.085, HI(d, 20, 6), HI(d, 14, 4)).move(wp[-1][0] + s * .105, wp[-1][1] + .07, wp[-1][2] + .19) for s in (-1, 1)]), "wormeye", cage=.02, dens=2.0)
    strawhat(st, wp[-1] + [0, .15, -.03], 1.3)
def strawhat(st, at, k): st.both(lambda d: lathe([(.40, .02), (.41, .05), (.20, .07), (.17, .22), (0, .25)] if not d else [*fillet([(.05, .01), (.40, .02), (.41, .05), (.20, .07), (.17, .22), (.08, .25)], .02, 5), (0, .25)], HI(d, 90, 10)).scale(k).move(*at), "strawweave", cage=.04, dens=1.0, hard=50); st.hi(lathe([(.205, .07), (.21, .12), (.19, .125)], 60).scale(k).move(*at), "scarf")


# ------------------------------------------------------------------ rain barrel

def barrel(st):
    """1.5 m high, open, with dark water 1.28 m over the ground. A tap at +z."""
    R_ = lambda y: .60 + .13 * math.sin(math.pi * (y / 1.5)); H_ = 1.5
    def cask(d):
        ys = np.linspace(-.12, H_, HI(d, 70, 5)); g = lathe([(R_(max(y, 0)), y) for y in ys], HI(d, 288, 14), 180)
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); f = (a / TAU * 18) % 1; g = push(g, -.028 * np.exp(-(np.minimum(f, 1 - f) / .035) ** 2) + .012 * np.sin(np.floor(a / TAU * 18) * 7.7) + fbm(g.v * [5, .8, 5], 2, 3, 1) * .010)
        return g
    st.both(cask, "barrelwood", cage=.05, dens=.9, smooth=True); st.both(lambda d: facing(lathe([(.54, 1.24), (.55, H_ + .01), (.61, H_ + .01)], HI(d, 160, 14)), 1, (0, 0, -1)), "barrelwood", cage=.04, dens=.7); st.both(lambda d: facing(disk(.56, HI(d, 80, 14), 1.28), 0, (0, 1, 0)), "darkwater", cage=.03, dens=.5)
    for y, w in ((.20, .10), (.78, .09), (1.30, .10)): st.both(lambda d: lathe([(R_(y - w / 2) + .008, y - w / 2), (R_(y - w / 2) + .032, y - w / 2 + .01), (R_(y + w / 2) + .032, y + w / 2 - .01), (R_(y + w / 2) + .008, y + w / 2)] if d else [(R_(y - w / 2) + .03, y - w / 2), (R_(y + w / 2) + .03, y + w / 2)], HI(d, 160, 14), 180), "copper", cage=.03, dens=.8)
    st.both(lambda d: join(sweep([(0, .46, .66), (0, .46, .88), (0, .40, .92), (0, .34, .92)] if d else [(0, .46, .66), (0, .46, .90), (0, .34, .91)], HI(d, .045, .05), HI(d, 20, 5)), sweep([(-.09, .60, .80), (.09, .60, .80)], .026, HI(d, 12, 4)), sweep([(0, .46, .80), (0, .60, .80)], .022, HI(d, 12, 3))), "gold", cage=.03, dens=.9)
    st.both(lambda d: moved(sweep([(0, -.35, 0), (0, .30, 0)], .025, HI(d, 12, 4)), after(T(0, (.45, 1.5, .28)), (rot("z", -24), np.zeros(3)))), "darkwood", cage=.02, dens=.7); leaf_roof(st, (rot("y", 200) @ rot("x", 74), np.array([-.40, 1.50, -.30])), .75, dens=.7)


def sprout(st):
    """A ball of earth that flies, 1.6 m. A `carrot` of half size stands at (0, 0.70, 0) in its hole."""
    def f(d):
        g = ball(.8, HI(d, 200, 14), HI(d, 140, 9)).flip().flip(); y = g.v[:, 1]; r = np.hypot(g.v[:, 0], g.v[:, 2]); g.v[:, 1] = np.where((y > .4) & (r < .42), y - .55 * smoothstep(.42, .30, r), y); return push(g, .10 * fbm(g.v, 1.9, 4, 3) + .05 * np.maximum(noise(g.v, 5, 5), 0)) if d else push(g, .10 * fbm(g.v, 1.9, 2, 3))
    st.both(f, "earth", cage=.12, dens=.9, smooth=True); q = np.random.RandomState(5); n = 7
    for i in range(6): d_ = unit(q.normal(size=3) * [1, .7, 1] - [0, .3, 0]); z = q.uniform(.12, .20); g = clod(True, 60 + i, z, d_ * .80); st.hi(g, "earth"); st.lo(clod(False, 60 + i, z, d_ * .80, 14), "earth", cage=.05, dens=.6, like=g)
    blade(st, "grass", [after(T(360 / n * i + 10 * (i % 2), (0, 0, 0)), T(180, (0, .64, .46), (-28, -44)[i % 2], 0, (.55, .42)[i % 2])) for i in range(n)] , .16, 1.0, .8, .9)
    for i in range(5): a = i * 72 + 20; st.both(lambda d: sweep(spline([polar(a, .35, -.62), polar(a + 14, .42, -.92), polar(a + 30, .30, -1.12 - .1 * (i % 2))], HI(d, 24, 3)), np.linspace(.040, .010, HI(d, 24, 3)), HI(d, 10, 3)), "root", cage=.02, dens=.5)


# ------------------------------------------------------------------ the other two houses

def pumpkin1(st):
    """The tower of someone who likes to sleep: tall, green stripes, a stalk that hangs down like a nightcap with a lamp at its tip."""
    P = Pumpkin([(.66, -.26), (.98, .10), (1.13, .62), (1.05, 1.22), (.83, 1.72), (.74, 2.02), (.84, 2.42), (.84, 2.78), (.62, 3.10), (.30, 3.24), (.10, 3.20)], 10, .09, 0, "rindgreen"); cut_ = 2.74
    st.both(lambda d: P.body(d, -.26, cut_, 20, 8), "rindgreen", cage=.13, dens=.85, smooth=True); P.lid(st, cut_, T(9, (0, .01, 0), 0, -2.0), 20, 3)
    cap = spline([(0, 3.14, 0), (.02, 3.50, 0), (.18, 3.88, .04), (.55, 4.02, .10), (.86, 3.80, .15), (.94, 3.46, .16)], 80); f5 = lambda a: 1 + .16 * abs(math.cos(a * 2.5)) ** 1.5
    st.both(lambda d: sweep(cap if d else resample(cap, 8), np.interp(np.linspace(0, 1, HI(d, 80, 8)), [0, .1, .4, .8, 1], [.34, .22, .16, .10, .055]), HI(d, 70, 7), up=(0, 0, 1), shape=f5 if d else None), "stalk", cage=.05, dens=.8); lp = cap[-1]; st.both(lambda d: lantern_form(d).scale(.95).move(*(lp + [0, -.02, 0])), "lampglass", cage=.02, dens=.9); st.both(lambda d: lathe([(.03, .06), (.13, -.04), (.15, -.09), (0, -.06)][::-1], HI(d, 24, 6)).move(*(lp + [0, -.02, 0])), "gold", cage=.03, dens=.6)
    plank_door(st, (rot("x", -3), np.array([0, -.06, 1.20])), .66, 1.10, "redpaint"); st.both(lambda d: (soft_box(1.0, .16, .5, .04, True, 3, .06, .02, 3) if d else no_under(box(1.0, .16, .5))).move(0, -.02, 1.50), "sillstone", cage=.03, dens=.7)
    hole_window(st, P.at(-72, .82, .05), "round", .20, -1, "rindgreen"); hole_window(st, P.at(72, 1.10, .05), "round", .17, 0); hole_window(st, P.at(180, 1.0, .05), "arch", .21, 0); w = P.at(0, 2.36, .06); hole_window(st, w, "arch", .24, 0); hole_window(st, P.at(144, 2.40, .05), "round", .16, 1, "rindgreen")
    # A balcony of twigs under the upper window, with a pillow in the sun.
    b = np.array([0, 2.00, .70]); st.both(lambda d: facing(lathe([(0, .0), (.50, .0), (.52, -.07), (0, -.10)][::-1], HI(d, 60, 10)), 11, (0, 0, 1)).scale(1.15, 1, .95).move(*(b + [0, .02, .10])), "rail", cage=.04, dens=.7); posts = [np.array([math.sin(RAD(a)) * .54, 0, math.cos(RAD(a)) * .45]) + b + [0, 0, .10] for a in (-86, -52, -18, 18, 52, 86)]
    st.both(lambda d: join(*[sweep([p, p + [0, .34, 0]], .022, HI(d, 10, 3), caps=False) for p in posts]), "rail", cage=.02, dens=.5); top = np.array([p + [0, .35, 0] for p in posts]); st.both(lambda d: sweep(spline(top, 40) if d else top, .034, HI(d, 12, 4)), "rail", cage=.03, dens=.6); st.both(lambda d: (lambda g: push(g, .02 * noise(g.v, 5, 2)) if d else g)(ball(1, HI(d, 60, 8), HI(d, 40, 5)).scale(.24, .10, .20)).rot("x", 24).move(*(b + [.05, .37, .54])), "pillow", cage=.05, dens=.9, smooth=True)
    vine = spline([(.90, -.12, .85), (1.16, .5, .55), (1.12, 1.2, .35), (.90, 1.75, .30), (.88, 2.3, .20), (.78, 2.9, -.10)], 80); st.both(lambda d: sweep(vine if d else resample(vine, 8), np.linspace(.05, .024, HI(d, 80, 8)), HI(d, 14, 3), caps=False), "stem", cage=.03, dens=.5)
    for k, z, tip in ((14, .62, 40), (34, .70, -30), (58, .55, 20)): p = vine[k]; o = unit([p[0], .15, p[2] * 1.4]); leaf_roof(st, after(frame(p + o * .06, o, (0, 1, 0)), T(0, (0, 0, 0), 0, tip)), z, dens=.6)


def pumpkin2(st):
    """The bakery: three flat pumpkins in three colours, piled up like a cake. A window with an awning, and pies on the sill."""
    tiers = (Pumpkin([(1.10, -.24), (1.62, .06), (1.82, .46), (1.72, .84), (1.30, 1.06), (.60, 1.12)], 14, .11, 0, "rindblue"), Pumpkin([(.80, .92), (1.16, 1.06), (1.30, 1.36), (1.20, 1.66), (.86, 1.82), (.40, 1.86)], 12, .11, 0, "rindcream"), Pumpkin([(.44, 1.68), (.70, 1.80), (.80, 2.04), (.70, 2.28), (.42, 2.40), (.14, 2.38)], 10, .12, 0, "rindrose"))
    for P, n, m in zip(tiers, (28, 24, 20), (5, 5, 5)):
        k = P.line[np.linspace(0, len(P.line) - 1, 90).astype(int)]; l = P.line[np.linspace(0, len(P.line) - 1, m + 1).astype(int)]; st.both(lambda d: P.warp(lathe([(float(a), float(b)) for a, b in (k if d else l)] + [(0, float(P.line[-1, 1]) - .01)], HI(d, 448, n), 180), .004 if d else 0), P.rind, cage=.13, dens=.75, smooth=True)
    A, B, C = tiers; path = spline([(0, 2.34, 0), (.02, 2.60, 0), (-.05, 2.86, .02), (-.16, 3.04, .03)], 50); st.both(lambda d: sweep(path if d else resample(path, 4), np.interp(np.linspace(0, 1, HI(d, 50, 4)), [0, .2, .9, 1], [.26, .15, .13, .16]), HI(d, 70, 7), up=(1, 0, 0), shape=(lambda a: 1 + .2 * abs(math.cos(a * 2.5)) ** 1.5) if d else None), "stalk", cage=.05, dens=.8); e = unit(path[-1] - path[-4]); st.hi(moved(lathe([(0, .012), (.10, .012), (.12, -.02)], 40).rot("x", 90), frame(path[-1], e)), "soot")
    plank_door(st, (rot("x", -2), np.array([-.62, -.06, 1.78])), .70, 1.12, "tealwood"); st.both(lambda d: (soft_box(1.0, .16, .46, .04, True, 3, .06, .02, 5) if d else no_under(box(1.0, .16, .46))).move(-.62, -.03, 2.08), "sillstone", cage=.03, dens=.6)
    # The counter: a wide window with a striped awning on two sticks.
    x0, z0 = .62, 1.80; o = [(-.46, 0), (.46, 0), (.46, .50), (-.46, .50)]; put = lambda g: g.move(x0, .46, z0); flesh_ring(st, put, o, o, .09, .08, deep=-.60); st.hi(put(_flat(o, -.03)), "bakein"); st.lo(put(_flat(o, .0)), "bakein", cage=.06, dens=1.1); planks(st, 1.16, .07, .40, "tealwood", 3, .8, lambda g: g.move(x0, .42, z0 + .22))
    def awn(d): n, m = HI(d, 130, 6), HI(d, 40, 2); v = [(x, y - .015 * 0, z) for t in np.linspace(0, 1, m + 1) for x in np.linspace(-.66, .66, n + 1) for y, z in [(-.30 * t - .06 * t * t, .62 * t)]] + ([(x, -.36 - .13 - .035 * abs(math.sin((x / .66) * 3 * math.pi)) if d else -.36 - .15, .63) for x in np.linspace(-.66, .66, n + 1)]); return facing(Geo(v, grid(n, m + 1), [(0, 1)]), n + 2, (0, 1, .3)).move(x0, 1.36, z0 - .02)
    g = awn(True); st.hi(g, "awning"); st.hi(Geo(g.v - [0, .015, .01], g.f).flip(), "awning"); st.lo(awn(False), "awning", cage=.05, dens=.9); [st.both(lambda d: sweep([(x0 + s * .62, -.2, z0 + .60), (x0 + s * .62, 1.02, z0 + .59)], .024, HI(d, 12, 3), caps=False), "rail", cage=.02, dens=.5) for s in (-1, 1)]
    first = count(st); st.both(lambda d: lathe(fillet([(0, 0), (.12, 0), (.165, .07), (.13, .09), (.08, .125), (0, .135)], .012, 4) if d else [(.12, 0), (.165, .07), (.10, .12), (0, .135)], HI(d, 70, 9)), "pie", cage=.03, dens=1.2, smooth=True); repeat(st, first, [T(a, (x0 + x, .46, z0 + .26), 0, 0, k) for a, x, k in ((0, -.36, 1.0), (70, .0, 1.12), (150, .37, .95))])
    # A sign with a pie, windows in the upper floors, a garland of small bunting.
    hole_window(st, B.at(0, 1.36, .05), "round", .19, 0); hole_window(st, B.at(-90, 1.36, .05), "round", .17, 1, "rindcream"); hole_window(st, B.at(90, 1.36, .05), "round", .17, -1, "rindcream"); hole_window(st, A.at(154.3, .52, .05), "round", .24, 1, "rindblue"); hole_window(st, A.at(-128.6, .52, .05), "round", .24, 0); hole_window(st, C.at(180, 2.04, .05), "round", .14, 0)
    leaf_roof(st, (frame((0, 0, 0), unit([-.10, .95, .30]), (0, -.3, 1))[0], np.array([-.62, 1.24, 1.42])), 1.0, sag=.22, dens=.7); ln = [polar(a, 1.40, 1.62 - .10 * math.sin(math.pi * ((a % 60) / 60))) for a in np.arange(-60, 61, 6)]
    q = [T(a, polar(a, 1.40, 1.60 - .09 * math.sin(math.pi * ((a % 40) / 40)))) for a in range(-55, 60, 10)]; twice(st, lambda d: Geo([(-.075, 0, 0), (.075, 0, 0), (0, -.17, .02)], [(0, 2, 1)] if 0 else [(1, 0, 2)]).flip(), "bunting", q, cage=.03, dens=1.0)


def cabbage1(st):
    """A small red cabbage, 3 m wide and 1.4 m high: a cool spot between all the green."""
    k = .46; F0 = lambda *a, **b: (lambda f: lambda s, t: f(s, t) * k)(cab_sheet(*a, **b)); st.hi(ball(CAB_R * .97 * k, 50, 34).scale(1, 1.05, 1).move(0, CAB_Y * k, 0), "redcab")
    for i, a in enumerate((200, 318, 75)): cab_leaf(st, F0(a, 58, 50, 194 - 4 * i, .03 * i, .0, 50 + i, .02), "redcab", light=False, veins=4, vein="redvein", k=k)
    st.lo(Geo(*(lambda g: (g.v, [q for q in g.f if g.v[list(q)][:, 1].mean() > .30], []))(ball(CAB_R * 1.04 * k, 11, 8).scale(1, 1.08, 1).move(0, CAB_Y * k, 0))), "redcab", cage=.12, dens=1.1)
    first = count(st); cab_leaf(st, F0(0, 58, 44, 122, .20, .34, 61, .11), "redcab", dens=1.0, veins=4, vein="redvein", k=k); repeat(st, first, [T(a) for a in (20, 140, 262)])
    first = count(st); f = skirt(1); cab_leaf(st, lambda s, t: f(s, t) * k, "redcabout", 1.0, .16, 4, .06, 1.0, k=k, vein="redvein"); repeat(st, first, [(rot("y", 51.4 * i + 26) * z, np.zeros(3)) for i, z in enumerate((1.05, .97, 1.08, .99, 1.05, .96, 1.07))])


# ------------------------------------------------------------------ tall plants

def corn(st):
    """Two stalks, 4.6 and 3.7 m, with yellow cobs. The straight tall sign of a field."""
    S = [(np.array([-.18, 0, 0]), 4.1, 3), (np.array([.34, 0, .14]), 3.25, -4)]; put = [after(T(0, a), (rot("z", b), np.zeros(3))) for a, _, b in S]
    for t, (a, h, _) in zip(put, S):
        st.both(lambda d: moved((lambda g: push(g, .016 * np.exp(-((g.v[:, 1] % .55 - .27) / .03) ** 2)) if d else g)(sweep([(0, y, 0) for y in np.linspace(-.25, h, HI(d, 120, 3))], np.interp(np.linspace(0, 1, HI(d, 120, 3)), [0, 1], [.10, .035]), HI(d, 24, 5), caps=False)), t), "cornstalk", cage=.03, dens=.5)
    pl = [after(put[j], after(T(a + 40 * j, (0, y, 0)), T(180, (0, 0, -.05), -(30 + 10 * (i % 2)), 0, z))) for j in (0, 1) for i, (y, a, z) in enumerate(((.55, 0, 1.35), (1.05, 170, 1.6), (1.65, 40, 1.7), (2.25, 215, 1.55), (2.8, 80, 1.3), (3.25, 260, 1.05))) if y < S[j][1] - .5]
    blade(st, "cornleaf", pl, .115, 1.0, 1.6, 1.0)
    first = count(st); cob = lambda d: lathe([(.05, 0), (.13, .12), (.135, .38), (.09, .60), (0, .68)] if not d else [*spline([(.05, 0, 0), (.13, .12, 0), (.135, .38, 0), (.09, .60, 0), (.02, .675, 0)], 60)[:, :2], (0, .68)], HI(d, 100, 8))
    g = cob(True); a = np.arctan2(g.v[:, 0], g.v[:, 2]); g = push(g, .018 * np.abs(np.sin(a * 7)) ** .6 * np.abs(np.sin(g.v[:, 1] * 62)) ** .6); st.hi(g, "corncob"); st.lo(cob(False), "corncob", cage=.05, dens=1.1)
    for s in (0, 1, 2): f, r = long_leaf(.13, -.10 if s else .5, 0); st.hi(f.scale(.62).rot("x", 10).move(0, -.02, .10 if s else .13).rot("y", 120 * s + 60), "husk", 80)
    st.lo(Geo([(math.sin(a_) * r_, y_, math.cos(a_) * r_) for y_, r_ in ((-.02, .05), (.16, .16), (.42, .20)) for a_ in np.arange(6) / 6 * TAU], grid(6, 2, True), []), "husk", cage=.07, dens=.7); repeat(st, first, [after(put[0], T(20, (0, 1.75, .06), 26, 0, 1.0)), after(put[0], T(200, (0, 2.35, -.05), 24, 0, .85)), after(put[1], T(60, (.05, 1.45, .04), 28, 0, .95))])
    def tassel(): [st.hi(sweep(spline([(0, 0, 0), (x * .25, .32, 0), (x, .62 - abs(x) * .4, 0)], 20), np.linspace(.03, .014, 20), 8), "tassel") for x in (-.34, -.2, -.07, .07, .2, .34)]
    cut_sheet(st, "tassel", tassel, .84, .70, [after(put[j], T(a, (0, S[j][1] - .12, 0))) for j in (0, 1) for a in (0, 90)], cage=.10, dens=.8)


def beans(st):
    """A tent of four poles, 4.2 m, with beans that climb. Red flowers and long pods."""
    top = np.array([0, 3.72, 0]); feet = [polar(a, .82, -.25) for a in (45, 135, 225, 315)]; first = count(st); a0 = feet[0]; tip = top + (top - a0) * .13; L = np.linalg.norm(tip - a0)
    st.both(lambda d: sweep([a0, (a0 + tip) / 2 + [.03, 0, 0], tip] if d else [a0, tip], [.050, .046, .036] if d else [.050, .036], HI(d, 20, 4)), "darkwood", cage=.03, dens=.5); ax = unit(tip - a0); X = unit(np.cross(ax, [0, 0, 1.])); Y = np.cross(ax, X)
    helix = lambda n: np.array([a0 + ax * (L * .93 * t + .05) + (X * math.cos(t * 5.2 * TAU) + Y * math.sin(t * 5.2 * TAU)) * (.085 - .03 * t) for t in np.linspace(0, 1, n)]); st.both(lambda d: sweep(helix(HI(d, 200, 22)), .022, HI(d, 8, 3), caps=False), "stem", cage=.02, dens=.4); repeat(st, first, [T(a) for a in (0, 90, 180, 270)])
    q = np.random.RandomState(7)
    def build():
        n = 9; p = np.stack([q.uniform(-.34, .34, n), q.uniform(.15, .80, n), q.uniform(-.02, .12, n)], 1); lay(st, "vineleaf", p, np.stack([p[:, 0] * 1.2, p[:, 1] - .7, np.zeros(n)], 1), np.stack([p[:, 0] * .6, q.normal(size=n) * .3, np.ones(n)], 1), q.uniform(.42, .60, n), "small", 5); st.hi(join(*[ball(.045, 14, 10).scale(1, 1.3, .8).move(x + dx, y + dy, .16) for x, y in ((-.2, .62), (.24, .34)) for dx, dy in ((0, 0), (.06, .05), (-.05, .07), (.01, .12))]), "redflower")
        for x, y in ((.05, .42), (-.28, .30)): st.hi(sweep(spline([(x, y, .13), (x + .03, y - .16, .17), (x - .01, y - .32, .14)], 14), np.interp(np.linspace(0, 1, 14), [0, .15, .85, 1], [.008, .026, .026, .006]), 10), "pod")
    pl = []
    for j, a in enumerate((45, 135, 225, 315)):
        for i, t in enumerate((.12, .30, .48, .66, .84)): b = polar(a, .82, -.25); p = b + (top - b) * t; w = a + (28, -34, 40, -26, 8)[i]; pl.append(after(T(w, p + polar(w, .04) - [0, .42 * (1.05 - .4 * t), 0]), T(0, (0, 0, 0), -10, (8, -10, 6, -8, 4)[i], 1.05 - .35 * t)))
    cut_sheet(st, "vineleaf", build, .92, .96, pl, cage=.24, dens=1.1); st.both(lambda d: (rope(slack((-.10, 3.70, 0), (.10, 3.70, 0), 0, 4), .01, False, 3) if 0 else lathe([(.09, 3.62), (.13, 3.70), (.09, 3.79)], HI(d, 40, 6))), "strawweave", cage=.04, dens=.7)


# ------------------------------------------------------------------ beds, tools, the scarecrow

def bed(st):
    """A raised bed, 4 x 2 m: lettuces in a row, radishes, and a sign. Its earth is 0.34 m over the ground."""
    first = count(st); planks(st, 4.0, .62, .10, "bedwood", 1, .7, lambda g: g.move(0, .12, 1.0)); repeat(st, first, [T(0), T(180)]); first = count(st); planks(st, 2.0, .62, .10, "bedwood", 2, .7, lambda g: g.move(0, .12, 1.96)); repeat(st, first, [T(90), T(270)]); twice(st, lambda d: (soft_box(.15, .80, .15, .02, True, 3, .05, .01, 4) if d else no_under(box(.15, .80, .15))).move(1.98, .14, 1.0), "bedwood", [T(0), (np.diag([-1., 1, 1]), np.zeros(3)), T(180), (np.diag([1., 1, -1]), np.zeros(3))], cage=.03, dens=.6)
    def soil(d): U, V = np.meshgrid(np.linspace(-1.93, 1.93, HI(d, 260, 8)), np.linspace(-.95, .95, HI(d, 130, 4))); x, z = U.ravel(), V.ravel(); g = facing(Geo(np.stack([x, .33 + .07 * np.cos(z / .95 * math.pi * 2), z], 1), grid(HI(d, 260, 8) - 1, HI(d, 130, 4) - 1)), 9, (0, 1, 0)); return push(g, .05 * fbm(g.v, 3, 4, 1) + .02 * np.maximum(noise(g.v, 12, 2), 0)) if d else g
    st.both(soil, "earth", cage=.12, dens=.55); lettuce(st, [T(37 * i, (-1.45 + .72 * i, .37, -.44), 0, 0, 1.05 + .08 * (i % 2)) for i in range(5)], "lettuce")
    first = count(st); st.both(lambda d: lathe([(.0, -.12), (.13, -.02), (.15, .08), (.09, .17), (0, .19)] if not d else [*spline([(.02, -.12, 0), (.13, -.02, 0), (.15, .08, 0), (.09, .17, 0), (.02, .19, 0)], 30)[:, :2], (0, .19)], HI(d, 50, 8)), "radish", cage=.03, dens=1.0, smooth=True); repeat(st, first, [T(60 * i, (-1.5 + .6 * i, .40, .46 + .05 * (i % 2)), 0, 0, 1 + .15 * (i % 3)) for i in range(5)])
    blade(st, "grass", [T(120 * k + 60 * i, (-1.5 + .6 * i, .56, .46 + .05 * (i % 2)), -20) for i in range(5) for k in range(3)], .22, .42, 1.0, .5)
    st.both(lambda d: sweep([(1.58, .1, .48), (1.58, .95, .48)], .03, HI(d, 12, 4)), "darkwood", cage=.02, dens=.6); st.hi(soft_box(.50, .36, .05, .02, True, 3, .04, .008, 7).rot("z", -4).move(1.58, .98, .52), "signcream"); st.hi(lathe([(0, -.15), (.03, -.08), (.065, .06), (.04, .10), (0, .10)], 20).scale(1, 1, .3).rot("z", -30).move(1.56, .97, .55), "carrotgold"); st.hi(join(*[sweep([(1.61, 1.05, .55), (1.61 + x, 1.13, .555)], .010, 6) for x in (.0, .05, .10)]), "stem"); st.lo(box(.50, .36, .05).rot("z", -4).move(1.58, .98, .52), "signcream", cage=.04, dens=1.2)


def scarecrow(st):
    """A friend on a pole, 2.75 m, with a rocket for a hat. Bones: head, armL, armR (wind)."""
    st.bone("head", (0, 1.70, 0)); st.bone("armL", (.24, 1.50, 0)); st.bone("armR", (-.24, 1.50, 0)); q = np.random.RandomState(3)
    st.both(lambda d: sweep([(0, -.3, -.04), (.02, .5, -.04), (0, 1.5, -.04)] if d else [(0, -.3, -.04), (0, 1.0, -.04)], .055, HI(d, 20, 4)), "darkwood", cage=.03, dens=.6)
    shirt = lambda d: (lambda g: push(g, .022 * np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 6 + g.v[:, 1] * 3) * smoothstep(1.4, .8, g.v[:, 1]) + .012 * noise(g.v, 5, 2)) if d else g)(lathe([(.30, .72), (.29, 1.0), (.25, 1.35), (.13, 1.56), (0, 1.60)] if not d else [*spline([(.32, .72, 0), (.29, 1.0, 0), (.25, 1.35, 0), (.13, 1.56, 0), (.03, 1.60, 0)], 60)[:, :2], (0, 1.60)], HI(d, 120, 10)).scale(1.12, 1, .78)); st.both(shirt, "plaid", cage=.05, dens=.9, smooth=True); st.both(lambda d: lathe([(0, .74), (.29, .74)], HI(d, 60, 10)).flip().scale(1.12, 1, .78), "strawweave", cage=.05, dens=.4)
    st.hi(join(*[sweep([polar(a, r, .80), polar(a + 6, r * 1.15, .80 - L)], [.016, .005], 5) for a in np.arange(0, 360, 9) for r, L in [(.28, q.uniform(.16, .30))]]).scale(1.1, 1, .8), "straw_"); st.lo(lathe([(.30, .80), (.36, .54)][::-1], 10).scale(1.1, 1, .8), "straw_", cage=.06, dens=.6)
    for s, b in ((1, "armL"), (-1, "armR")):
        st.both(lambda d: (lambda g: push(g, .014 * np.sin(g.v[:, 0] * 40) * smoothstep(.3, .6, abs(g.v[:, 0]))) if d else g)(sweep([(s * .16, 1.47, 0), (s * .50, 1.50, .01), (s * .84, 1.45, .02)], [.13, .115, .135], HI(d, 40, 6))), "plaid", bone=b, cage=.04, dens=.8); st.both(lambda d: sweep([(s * .84, 1.45, .02), (s * 1.18, 1.44, .02)], .030, HI(d, 12, 3)), "darkwood", bone=b, cage=.02, dens=.5)
        st.hi(join(*[sweep([(s * .84, 1.45 + math.sin(a) * .07, .02 + math.cos(a) * .07), (s * (1.02 + .10 * q.uniform()), 1.43 + math.sin(a) * .15, .02 + math.cos(a) * .15)], [.018, .006], 5) for a in np.arange(0, TAU, .28)]), "straw_"); st.lo((lambda g: g if s > 0 else g.scale(-1, 1, 1))(Geo([(x, 1.44 + math.sin(a) * r, .02 + math.cos(a) * r) for x, r in ((.84, .08), (1.08, .16)) for a in np.arange(6) / 6 * TAU], grid(6, 1, True), [])), "straw_", bone=b, cage=.05, dens=.7)
    H = "head"; hd = lambda d: (lambda g: push(g, .012 * noise(g.v, 6, 2) + .010 * np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 14) * smoothstep(1.78, 1.68, g.v[:, 1])) if d else g)(lathe([(.10, 1.60), (.20, 1.68), (.29, 1.86), (.28, 2.04), (.16, 2.20), (0, 2.24)] if not d else [*spline([(.10, 1.60, 0), (.20, 1.68, 0), (.29, 1.86, 0), (.28, 2.04, 0), (.16, 2.20, 0), (.03, 2.24, 0)], 70)[:, :2], (0, 2.24)], HI(d, 130, 12)).scale(1, 1, .94)); st.both(hd, "sack", bone=H, cage=.05, dens=2.2, smooth=True); face = lambda x, y: (x, y, .94 * math.sqrt(max(.292 ** 2 - x * x, 0)) + .004)
    for x, r in ((-.105, .062), (.105, .072)): R, p = frame(face(x, 1.97), unit([x * 2.2, .05, 1])); st.both(lambda d: moved((lathe([(0, .034), (r * .6, .034), (r, .026), (r, -.02)][::-1], 30) if d else disk(r * 1.36, 9, .034)).rot("x", 90), (R, p)), "button", bone=H, cage=.04, dens=2.2); st.hi(moved(lathe([(r * .95, -.02), (r * .98, .03), (r * 1.18, .036), (r * 1.36, .026), (r * 1.40, -.02)][::-1], 40).rot("x", 90), (R, p)), "seed"); st.hi(moved(ball(1, 14, 10).scale(r * .28, r * .28, .008).move(-r * .30, r * .34, .036), (R, p)), "seed")
    st.hi(sweep([face(x, 1.80 - .075 * math.cos(x / .16 * math.pi / 2) + .015) for x in np.linspace(-.16, .16, 24)], .019, 8), "button"); st.hi(join(*[sweep([face(x, 1.80 - .075 * math.cos(x / .16 * math.pi / 2) + .045), face(x, 1.80 - .075 * math.cos(x / .16 * math.pi / 2) - .015)], .010, 6) for x in np.linspace(-.12, .12, 5)]), "button"); st.hi(join(*[ball(1, 20, 14).scale(.058, .044, .012).move(*face(x, 1.85)) for x in (-.19, .19)]), "blush"); st.both(lambda d: sweep([(0, 1.88, .27), (0, 1.885, .40), (.01, 1.90, .50)], [.045, .032, .006], HI(d, 20, 5)), "carrotgold", bone=H, cage=.03, dens=1.0)
    st.both(lambda d: lathe([(.16, 1.55), (.23, 1.60), (.22, 1.69), (.12, 1.72)], HI(d, 60, 8)).scale(1.1, 1, 1), "scarf", cage=.04, dens=.8, smooth=True)
    # The hat: the nose of a small rocket, with a window and three fins.
    ht = after(T(0, (0, 2.12, 0)), (rot("z", -9), np.zeros(3))); hat = lambda d: lathe([(.33, .0), (.34, .06), (.31, .30), (.20, .52), (0, .66)] if not d else [*fillet([(.30, -.01), (.34, .0), (.345, .05), (.315, .08)], .01, 4), *spline([(.315, .08, 0), (.305, .30, 0), (.20, .52, 0), (.03, .65, 0)], 50)[:, :2], (0, .66)], HI(d, 100, 11)); st.both(lambda d: moved(hat(d), ht), "hatpaint", bone=H, cage=.04, dens=1.1, smooth=True); st.both(lambda d: moved(ball(.05, HI(d, 24, 6), HI(d, 16, 4)).move(0, .69, 0), ht), "gold", bone=H, cage=.02, dens=.8)
    R, p = frame((0, .27, .305), unit([0, .12, 1])); st.hi(moved(moved(lathe([(.075, -.02), (.10, .0), (.10, .025), (.075, .03)], 40).rot("x", 90), (R, p)), ht), "gold"); st.hi(moved(moved(ball(1, 30, 20).scale(.08, .08, .02), (R, p)), ht), "hatglass"); fin = [(.27, .0), (.52, -.12), (.50, .10), (.30, .34)]
    for a in (60, 180, 300): st.both(lambda d: moved((bevel(prism(fin, .045), .012, 2) if d else prism(fin, .045)).rot("y", a - 90), ht), "finred", bone=H, cage=.03, dens=.8)


def can(st):
    """A watering can, 1.7 m long and 1.3 m high. The water comes out at (0, 1.02, 1.06), and it looks to +z."""
    b = [(.40, 0), (.45, .04), (.43, .40), (.38, .74), (.33, .80)]; st.both(lambda d: lathe(fillet(b, .03, 5) if d else b, HI(d, 160, 14)), "canpaint", cage=.04, dens=1.0, smooth=not True); st.both(lambda d: facing(lathe([(0, .62), (.30, .62), (.32, .80)], HI(d, 60, 14)), HI(d, 60, 14) + 1 if d else 15, (0, 1, 0)), "darkwater", cage=.04, dens=.5)
    for y in (.09, .62): w = float(np.interp(y, [.04, .4, .74], [.45, .43, .38])); st.both(lambda d: lathe([(w - .01, y - .045), (w + .026, y - .02), (w + .026, y + .02), (w - .012, y + .045)] if d else [(w + .024, y - .045), (w + .018, y + .045)], HI(d, 140, 14)), "gold", cage=.03, dens=.9)
    st.both(lambda d: lathe([(.33, .80), (.36, .82), (.36, .85), (.31, .85), (.30, .78)], HI(d, 100, 14)).flip(), "gold", cage=.03, dens=.7)
    sp = spline([(0, .16, .38), (0, .34, .62), (0, .74, .84), (0, .96, .98)], 50); st.both(lambda d: sweep(sp if d else resample(sp, 4), np.interp(np.linspace(0, 1, HI(d, 50, 4)), [0, 1], [.13, .060]), HI(d, 40, 7)), "canpaint", cage=.03, dens=.9); R, p = frame((0, .99, 1.0), unit([0, .55, 1])); rose = lambda d: moved(lathe([(.05, -.10), (.17, .04), (.17, .07), (0, .10)] if not d else [*fillet([(.05, -.10), (.17, .04), (.17, .07), (.05, .098)], .01, 4), (0, .10)], HI(d, 60, 10)).rot("x", 90), (R, p)); st.both(rose, "gold", cage=.03, dens=1.0, hard=50); st.hi(moved(join(*[ball(.012, 8, 6).move(math.cos(a) * r, math.sin(a) * r, .092) for r, n in ((.045, 5), (.09, 9), (.13, 13)) for a in np.arange(n) / n * TAU]), (R, p)), "soot")
    h = spline([(0, .78, .28), (0, 1.16, .16), (0, 1.26, -.10), (0, 1.12, -.36), (0, .60, -.56), (0, .24, -.42)], 70); st.both(lambda d: sweep(h if d else resample(h, 13), .042, HI(d, 16, 5)), "gold", cage=.03, dens=.6); st.both(lambda d: sweep([(0, .66, .36), (0, .76, .82)], .022, HI(d, 10, 3)), "gold", cage=.02, dens=.5)


def wheelbarrow(st):
    """2.3 m long, the wheel in front (+z). Bone `wheel` turns around x. Full of tomatoes and one small green pumpkin."""
    y0 = .42; tray = [(-.40, y0, -.45), (.40, y0, -.45), (.40, y0, .42), (-.40, y0, .42), (-.58, .86, -.66), (.58, .86, -.66), (.52, .86, .78), (-.52, .86, .78)]; f = [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; ob = Geo(tray, f); ob = ob if normals_of_face(ob, f[0])[1] < 0 else ob.flip()
    g = _fine(Geo(tray, ob.f), .05); st.hi(push(g, .010 * noise(g.v, 6, 2)), "barrowred"); st.lo(ob, "barrowred", cage=.05, dens=.8); inn = Geo(np.array(tray) * [.94, 1, .94] + [0, .03, 0], ob.f[1:]).flip(); st.both(lambda d: _fine(inn, .05) if d else inn, "barrowred", cage=.03, dens=.5); st.both(lambda d: loop(np.array(tray[4:]) if not d else np.concatenate([np.linspace(tray[4 + i], tray[4 + (i + 1) % 4], 12, endpoint=False) for i in range(4)]), .032, HI(d, 12, 4)), "gold", cage=.03, dens=.6)
    first = count(st); st.both(lambda d: sweep([(.16, .36, .92), (.34, .40, .30), (.40, .52, -.60), (.42, .62, -1.30)] if not d else spline([(.16, .36, .92), (.34, .40, .30), (.40, .52, -.60), (.42, .62, -1.30)], 40), .040, HI(d, 16, 4)), "bedwood", cage=.03, dens=.6); st.both(lambda d: sweep([(.42, .605, -1.16), (.42, .635, -1.42)], .052, HI(d, 20, 5)), "canpaint", cage=.03, dens=.8); st.both(lambda d: sweep([(.38, .50, -.40), (.46, -.02, -.52)], .038, HI(d, 14, 4)), "bedwood", cage=.03, dens=.6); repeat(st, first, [T(0), (np.diag([-1., 1, 1]), np.zeros(3))])
    st.bone("wheel", (0, .30, .98)); W = lambda g: g.rot("z", 90).move(0, .30, .98); tyre = [(.24, -.05), (.30, -.05), (.32, 0), (.30, .05), (.24, .05)]; st.both(lambda d: W(lathe([*(fillet(tyre, .02, 4) if d else tyre), (.24, -.05)], HI(d, 80, 12))), "tyre", bone="wheel", cage=.03, dens=.9, hard=50); st.both(lambda d: W(join(lathe([(0, -.07), (.06, -.07), (.06, .07), (0, .07)], HI(d, 30, 6)), *[box(.05, .035, .50).rot("y", a) for a in (0, 60, 120)])), "gold", bone="wheel", cage=.02, dens=.7)
    tomatoes(st, [T(40 * i, p, 6 * (i % 3), 9 * (i % 2), k) for i, (p, k) in enumerate((((-.28, .80, .40), 1.3), ((.10, .82, .48), 1.4), ((.34, .80, .14), 1.25), ((-.33, .82, -.06), 1.35), ((-.05, .93, .16), 1.35)))]); P = Pumpkin([(.10, .66), (.30, .70), (.36, .88), (.28, 1.04), (.10, 1.10)], 10, .14, 0, "rindgreen"); st.both(lambda d: P.warp(lathe([*[(float(a), float(b)) for a, b in P.line[np.linspace(0, 199, HI(d, 40, 5)).astype(int)]], (0, 1.07)], HI(d, 160, 10), 180), .002 if d else 0).move(.06, .05, -.24), "rindgreen", cage=.06, dens=.7); st.both(lambda d: sweep([(.06, 1.11, -.24), (.02, 1.29, -.26)], [.05, .04], HI(d, 14, 4)), "stalk", cage=.02, dens=.7)


def fence(st):
    """Two metres along x. Pickets like garden spades in cream and turquoise, and a tin pot on one of them."""
    q = np.random.RandomState(6); xs = np.linspace(-.82, .82, 5)
    for i, x in enumerate(xs):
        h = (.92, .80, 1.0, .84, .90)[i]; w = .115; o = [(-w, -.3), (w, -.3), (w, h - .20), (w * .86, h - .08), (0, h), (-w * .86, h - .08), (-w, h - .20)]; m = ("signcream", "picket")[i % 2]; put = lambda g: g.rot("z", (2, -3, 1, -2, 3)[i]).move(x, 0, .05 + .012 * (i % 2)); g = _fine(bevel(prism(o, .06), .014, 2), .05); st.hi(put(push(g, .008 * fbm(g.v * [5, 1, 5], 3, 3, i))), m); lf = prism(o, .06); st.lo(put(Geo(lf.v, [f for f in lf.f if normals_of_face(lf, f)[1] > -.9], [])), m, cage=.03, dens=.8)
    twice(st, lambda d: (soft_box(2.06, .10, .06, .015, True, 3, .06, .010, 2) if d else box(2.06, .10, .06)), "bedwood", [T(0, (0, .22, -.02), 0, 1), T(180, (0, .58, -.02), 0, -1.5)], cage=.03, dens=.6)
    st.both(lambda d: pot_form(d).scale(.42).rot("x", 178).rot("z", 12).move(xs[2] + .01, 1.12, .05), "terracotta", cage=.03, dens=.8, hard=40)


# ------------------------------------------------------------------ far versions

FAR = ("greenhouse", "pumpkin0", "pumpkin1", "pumpkin2", "cabbage0", "corn", "beans")
def far(st, name):
    """Seen from more than 25 m: painted from the detailed forms of the same model."""
    lo = lambda g, m, cage=.14, dens=.35: st.lo(g, m, cage=cage, dens=dens); turned_ = lambda P, n, rows: (lambda l: P.warp(lathe([(float(a), float(b)) for a, b in l], n, 180)))(P.line[np.linspace(0, 199, rows + 1).astype(int)])
    if name == "greenhouse":
        lo(ring([(2.12, -.5), (2.12, BASE)] + [(2.13, EAVE), (2.26, 3.7), (2.02, 4.5), (1.05, 5.45), (.50, 6.40)]), "glass", .10, .5); lo(lathe([(.50, 6.4), (.46, 7.0), (.68, 7.06), (.34, 7.5), (0, 8.1)], 8), "copper", .10); lo(box(.62, .22, .10).rot("y", 24).move(0, 8.5, 0), "carrotgold", .20)
        for s, k in ((1, 1.0), (-1, .9)):
            half = [(1.42, -.9), (1.40, BASE), (1.36, 1.72), (1.05, 2.58), (0, 3.20)]; o = half + [(-x, y) for x, y in half[-2::-1]]; g = Geo([(x, y, z) for z in (0, WING_L + .08) for x, y in o], grid(len(o) - 1, 1), [(0, len(o))]); t = (rot("y", 90 * s) * k, np.array([s * (WING_AT if s > 0 else WING_AT - .12), 0, 0])); g = facing(g, len(o) // 2, (0, 1, 0)); e = _flat(o, WING_L + .08); st.lo(moved(g, t), "glass", cage=.12, dens=.4); st.lo(moved(e, t), "glass", cage=.12, dens=.4)
        w, h, top, z0, z1 = .86, 1.92, 2.68, 1.9, 3.10; lo(_flat([(-w, -.1), (w, -.1), (w, h), (0, top), (-w, h)], z1), "whiteiron", .12, .5); lo(Geo([(-w, -.1, z0), (-w, -.1, z1), (-w, h, z1), (-w, h, z0)], [(0, 1, 2, 3)]), "glass", .10); lo(Geo([(w, -.1, z0), (w, -.1, z1), (w, h, z1), (w, h, z0)], [(3, 2, 1, 0)]), "glass", .10); lo(Geo([(w + .1, h - .1, z0), (w + .1, h - .1, z1), (0, top, z1), (0, top, z0)], [(3, 2, 1, 0)] if 0 else [(0, 3, 2, 1)]).flip() if 0 else facing(Geo([(w + .1, h - .1, z0), (w + .1, h - .1, z1), (0, top, z1), (0, top, z0)], [(0, 1, 2, 3)]), 0, (1, 1, 0)), "glass", .10); lo(facing(Geo([(-w - .1, h - .1, z0), (-w - .1, h - .1, z1), (0, top, z1), (0, top, z0)], [(0, 1, 2, 3)]), 0, (-1, 1, 0)), "glass", .10)
    elif name == "pumpkin0":
        P = Pumpkin([(.95, -.22), (1.28, .12), (1.54, .62), (1.54, 1.12), (1.30, 1.56), (.90, 1.84), (.30, 1.94)], 12, .06, 0); lo(turned_(P, 12, 5), "rind", .16, .5); lo(sweep([(0, 1.85, 0), (-.02, 2.34, .03), (-.20, 2.64, .05)], [.24, .17, .20], 4), "stalk", .08); lo(box(1.0, 1.30, .50).move(0, .55, 1.48), "flesh", .10, .6); lo(facing(_flat([(-.6, 0), (.6, 0), (.5, .9), (-.5, .9)], 0).rot("x", -68).move(0, 1.32, 2.2), 0, (0, 1, 0)), "bigleaf", .14)
    elif name == "pumpkin1":
        P = Pumpkin([(.66, -.26), (.98, .10), (1.14, .62), (1.06, 1.22), (.76, 2.02), (.88, 2.50), (.86, 2.80), (.34, 3.24)], 10, .05, 0); lo(turned_(P, 10, 6), "rindgreen", .16, .5); lo(sweep([(0, 3.14, 0), (.10, 3.80, .02), (.66, 3.98, .12), (.94, 3.40, .16)], [.24, .17, .12, .10], 4), "stalk", .10); lo(box(.90, 1.22, .40).move(0, .50, 1.12), "flesh", .10, .6); lo(box(1.0, .40, .5).move(0, 2.20, .85), "rail", .10)
    elif name == "pumpkin2":
        for p, r, n in (([(1.10, -.24), (1.80, .30), (1.76, .84), (.80, 1.12)], "rindblue", 12), ([(.80, .92), (1.28, 1.26), (1.22, 1.66), (.50, 1.86)], "rindcream", 10), ([(.44, 1.68), (.80, 2.04), (.60, 2.36), (.0, 2.42)], "rindrose", 8)): lo(lathe(p, n, 180), r, .16, .5)
        lo(sweep([(0, 2.34, 0), (-.16, 3.04, .03)], [.18, .15], 4), "stalk", .08); lo(box(.92, 1.24, .4).move(-.62, .50, 1.72), "flesh", .10, .6); lo(facing(Geo([(-.66, 1.36, 1.78), (.66, 1.36, 1.78), (.66, 1.0, 2.40), (-.66, 1.0, 2.40)], [(0, 1, 2, 3)]).move(.62, 0, 0), 0, (0, 1, 0)), "awning", .10, .6); lo(box(1.1, .9, .3).move(.62, .5, 1.75), "flesh", .10, .6)
    elif name == "cabbage0":
        lo(lathe([(1.70, .7), (1.80, 1.5), (1.25, 2.4), (0, 2.88)], 10), "cabbage", .30, .4); n = 10; r = lambda i, a, b: a if i % 2 else b; v = [polar(360 / (2 * n) * i, 1.75, 1.05) for i in range(2 * n)] + [polar(360 / (2 * n) * i, r(i, 2.5, 2.7), r(i, .80, 1.05)) for i in range(2 * n)] + [polar(360 / (2 * n) * i, r(i, 2.9, 3.35), -.20) for i in range(2 * n)]; lo(facing(Geo(v, grid(2 * n, 2, True), []), 2 * n + 2, (0, 1, 0)), "cabbageout", .35, .4)
        first = len(st.los)
        for a in (28, 150, 275, 330, 92, 212): p = [polar(a - 34, 1.9, 1.0), polar(a + 34, 1.9, 1.0), polar(a + 26, 2.25, 1.95), polar(a - 26, 2.25, 1.95)]; g = Geo(p, [(0, 1, 2, 3)]); lo(facing(g, 0, polar(a, 1)), "cabbagemid", .35, .4)
    elif name == "corn":
        for x, z, h, w in ((-.18, 0, 4.7, 1.5), (.34, .14, 3.85, 1.3)):
            for a in (20, 110): cross_(st, "cornleaf", T(a, (x, -.05, z)), w, h)
    elif name == "beans":
        first = count(st); cross_(st, "vineleaf", T(), 1.8, 4.2, 1.0); tent(st); repeat(st, first, [T(a, polar(a, .62, -.10), -9.2) for a in (0, 90, 180, 270)])
def tent(st):
    """The far beans have a picture of their own, because the many small leaves of the near plant melt into spots. Four equal sides lean together. A cone of large leaves in rows, dark inside, light at the edge, with a few red flowers."""
    wide = lambda y: (.70 * (1 - y / 3.95) + .04); q = np.random.RandomState(5)
    st.hi(Geo([(-wide(0), 0, -.10), (wide(0), 0, -.10), (wide(3.5), 3.5, -.10), (-wide(3.5), 3.5, -.10)], [(0, 1, 2, 3)]), "beanin")
    for s in (-1, 1): st.hi(sweep([(-s * .30, 2.6, -.05), (s * .20, 4.12, -.05 - .03 * s)], [.055, .045], 8), "darkwood")
    st.hi(ball(.10, 16, 10).scale(1.3, .8, 1).move(0, 3.62, .02), "strawweave")
    n = 24; U, V = np.meshgrid(np.linspace(-1, 1, 13), np.linspace(0, 1, n)); u, v = U.ravel(), V.ravel(); leaf = Geo(np.stack([u * .42 * np.sin(np.pi * v ** .62) ** .9, -v, .16 * np.sin(np.pi * v) * (1 - .5 * u ** 2) + .10 * v], 1), grid(12, n - 1)); leaf = leaf if normals(leaf)[len(leaf.f) // 2][2] > 0 else leaf.flip()
    rows = 11
    for r in range(rows):
        y = .62 + 3.05 * r / (rows - 1); w = wide(y - .25); size = .64 - .32 * r / (rows - 1); k = max(2, round(2 * w / (size * .50)))
        for i in range(k):
            x = 0 if k == 1 else (i / (k - 1) * 2 - 1) * w * .78; side = abs(x) / w; g = leaf.scale(size * q.uniform(.85, 1.2)).rot("z", 46 * x / w + q.uniform(-20, 20)).move(x, y + q.uniform(-.05, .05), .08 + r * .05 + (i % 2) * .05)
            st.hi(g, "beanlight" if side > .7 and (r + (x > 0)) % 3 or r == rows - 1 else "beanmid" if side > .30 else "beandeep")
    for x, y in ((-.42, .95), (.10, .62), (.46, .72), (-.22, 1.42), (.32, 1.58), (-.26, 2.02), (.10, 2.22), (.14, 2.72), (-.14, 3.02)): st.hi(ball(.085, 14, 10).move(x, y, .80), "redflower")


def cross_(st, mat, t, w, h, dens=.45):
    """A standing sheet with the whole plant on it, for the far view. Seen from both sides."""
    st.lo(moved(Geo([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0)], [(0, 1, 2, 3)], [(0, 1)]), t), mat + "far", cage=1.3, dens=dens)


# ------------------------------------------------------------------ surfaces

def rind_(name, a, b, deep, pale, ribs, stripe=None, foot="#6a4a24"):
    s = mats.Surface(name); g = s.math("ABSOLUTE", s.math("COSINE", s.mul(s.math("ARCTAN2", s.axis(0), s.axis(2)), ribs / 2))); y = s.axis(1); n = s.noise(1.6, 5, warp=.5); k = s.noise(6, 5, s.round_y(4.5, .30, .3), rough=.62); c = s.mix(s.ramp(n, .3, .7), a, b)
    if stripe: c = s.mix(s.ramp(s.add(g, s.mul(s.sub(s.noise(5, 5, s.round_y(3.0, .6, .3), rough=.7), .5), .75)), .60, .80), c, stripe)
    c = s.mix(s.mul(s.ramp(g, .55, .08), .60), c, deep); c = s.mix(s.mul(s.ramp(k, .55, .74), .30), c, pale); c = s.mix(s.mul(s.ramp(s.noise(16, 4), .64, .72), .35), c, pale); c = s.mix(s.mul(s.ramp(s.add(y, s.mul(s.sub(s.noise(3, 5), .5), .5)), .26, -.15), .65), c, foot); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, s.mix(.6, deep, "#140a10")); s.finish(c, s.add(.36, s.mul(n, .12)), s.add(n, s.mul(k, .6)), .25, .010)
def fabric(name, c0, c1, scale, soft="#2a1a20", rough=.85): s = mats.Surface(name); n = s.noise(5, 4); c = s.mix(s.ramp(n, .3, .7), c0, c1); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .65), c, soft), rough, s.noise(scale, 2), .25, .004)
def striped(s, axis, period, a, b, lo=.24, hi=.26): return s.mix(s.ramp(s.math("ABSOLUTE", s.sub(s.math("FRACT", s.add(s.mul(s.axis(axis), 1 / period), 50.0)), .5)), lo, hi), a, b)
def surfaces_yard():
    rind_("rindgreen", "#f0d468", "#ffe894", "#5a7a24", "#fffbd0", 10, "#3f8a3c"); rind_("rindblue", "#6f9a94", "#a8c8b8", "#365a5c", "#e4f2dc", 14); rind_("rindcream", "#f4dcae", "#fff2d4", "#c88a54", "#fffaec", 12); rind_("rindrose", "#e87858", "#ffa884", "#9a3438", "#ffe0c4", 10)
    for nm, a, b in (("redpaint", "#d8443c", "#8a2030"), ("canpaint", "#3aa8b4", "#1c6478"), ("barrowred", "#d8483a", "#8c2430"), ("picket", "#54b0a4", "#2a7078"), ("signcream", "#f8ecc8", "#d0b484")): s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(6, 6, s.stretch(4, 1, 4)); e = s.edge(.02); c = s.mix(s.mul(s.ramp(g, .50, .70), .5), a, b); c = s.mix(s.mul(s.ramp(s.add(s.mul(e, .55), s.sub(s.noise(22, 5), .5)), .36, .44), .8), c, "#f0dcae" if nm != "signcream" else "#8a6440"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .75), c, s.mix(.7, b, "#0a0a14")); s.finish(c, .42, g, .3, .005)
    timber("bedwood", "#c89a64", "#7a5030", (1, 8, 8)); timber("barrelwood", "#c08a54", "#6e4428", (8, 1, 8)); timber("rail", "#d8b078", "#8a6038", (8, 1, 8)); timber("cornstalk", "#a8c860", "#5c9438", (8, .8, 8), .6); timber("root", "#c8a074", "#84583a", (6, 1, 6))
    s = mats.Surface("hotearth", glow=.45); n = s.noise(2.6, 6); y = s.axis(1); c = s.mix(s.ramp(n, .32, .68), "#2a1610", "#54301c"); hot = s.mul(s.sub(1.0, s.cavity(.07)), s.ramp(y, .12, .34)); c = s.mix(s.mul(hot, .95), c, "#ff7a1c"); s.finish(c, .95, n, .3, .015); s = mats.Surface("crack", glow=.45); y = s.axis(1); s.finish(s.mix(s.ramp(s.noise(5, 4), .35, .65), "#ff8a1c", "#ffd850"), .9)
    s = mats.Surface("compost"); s.soft = .4; n = s.noise(2.0, 6, rough=.62); f = s.noise(9, 5, s.stretch(1, 3, 1), rough=.7); c = s.mix(s.ramp(n, .32, .68), "#40270f", "#6e4c26"); c = s.mix(s.mul(s.ramp(f, .56, .68), .65), c, "#a8843c"); c = s.mix(s.mul(s.ramp(s.noise(7, 4), .60, .70), .6), c, "#5c7a2c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.14)), .75), c, "#1c0f0a"); s.finish(c, .97, s.add(n, s.mul(f, .4)), .35, .02)
    s = mats.Surface("eggshell"); s.finish(s.mix(s.ramp(s.noise(20, 3), .64, .70), s.mix(s.noise(2, 3), "#f4d8b4", "#ffeed4"), "#c8946c"), .5); mats.plain("eggin", "#fffaf0", .4); s = mats.Surface("melonrind"); k = s.math("ABSOLUTE", s.math("SINE", s.mul(s.add(s.axis(2), s.mul(s.noise(4, 4), .10)), 22.0))); s.finish(s.mix(s.ramp(k, .45, .62), "#2f7a34", "#a8d468"), .35)
    s = mats.Surface("melonred"); s.finish(s.mix(s.ramp(s.noise(7, 2), .66, .69), s.mix(s.noise(3, 4), "#f0485a", "#ff8a80"), "#2a1418"), .35); s = mats.Surface("applecore"); y = s.sub(s.axis(1), 1.55); mid = s.math("ABSOLUTE", s.sub(y, .84)); s.finish(s.mix(s.ramp(mid, .42, .52), s.mix(s.noise(4, 4), "#fff0c0", "#f4d890"), "#d8323a"), .4)
    s = mats.Surface("teabag"); n = s.noise(3, 5); c = s.mix(s.ramp(n, .3, .7), "#c89858", "#ecd0a0"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#6a4420"), .8, s.noise(40, 2), .3, .004); mats.plain("tealabel", "#d8443c", .6); s = mats.Surface("worm"); n = s.noise(4, 3); y = s.axis(1); c = s.mix(striped(s, 1, .16, "#f49a8c", "#e87a7c"), "#ffb8a4", s.mul(n, .3)) if 0 else striped(s, 1, .24, "#f8a898", "#e87c80"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .6), c, "#8a3448"), .4)
    s = mats.Surface("wormeye"); z = s.axis(2); s.finish(s.mix(s.ramp(z, 2.165, 2.17), "#fffef8", "#1c1424"), .1); s = mats.Surface("darkwater"); s.finish(s.mix(s.noise(3, 4), "#0e3a48", "#2f7a8a"), .06); mats.enamel("button", "#2c2440", "#5a4a70", .3, .4)
    leafy("grass", "#4c9c34", "#94cc48", "#1f5c28", "#c4e484", scale=.6); leafy("cornleaf", "#3f9438", "#84c048", "#1c5c2c", "#d0ec98", scale=.8, net_=.05); leafy("husk", "#94bc54", "#d0dc84", "#5c8434", "#e8f0b0", scale=.6, net_=.05); leafy("yellowleaf", "#d8a83c", "#f4d468", "#946424", "#fff0b0", scale=.8); leafy("lettuce", "#8cd048", "#ccf07c", "#58a038", "#e4f8b4", scale=.6, net_=.15)
    leafy("redcab", "#8a3a80", "#c070a8", "#4c1c58", "#f4c8e0", scale=.7, net_=.14); leafy("redcabout", "#5a3a74", "#7a6a94", "#2c1c48", "#e0b0d4", scale=.7, net_=.16)
    for nm, a, b in (("redcabback", "#b85c9c", "#d888bc"), ("redcaboutback", "#7c4a94", "#a070b0"), ("redcabedge", "#d87cb8", "#f0a8d0"), ("redcaboutedge", "#a468ac", "#cc94c8"), ("redvein", "#e8a0cc", "#f8c8e4")): s = mats.Surface(nm, sway=1); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.1)), .5), s.mix(s.noise(3, 4), a, b), "#4c1c58"), .5)
    s = mats.Surface("corncob"); n = s.noise(9, 3); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.03)), .7), s.mix(s.ramp(n, .3, .7), "#ffb41c", "#ffe45a"), "#b46a10"), .32)
    for nm, a, b in (("tassel", "#e8c060", "#fff0a8"), ("redflower", "#e02c38", "#ff6a58"), ("pod", "#7cbc3c", "#c0e470")): s = mats.Surface(nm, glass=1, sway=1); s.cut = True; s.finish(s.mix(s.noise(8, 3), a, b), .5)
    for nm in ("cornleaffar", "vineleaffar"): s = mats.Surface(nm, glass=1, sway=1); s.cut = True; s.finish("#4c9c34", .6)
    mats.Surface.all["vineleaffar"].soft = .45
    for nm, c in (("beanin", "#123d1c"), ("beandeep", "#246f2a"), ("beanmid", "#3c942f"), ("beanlight", "#63ae3b")): s = mats.Surface(nm); s.finish(s.mix(s.ramp(s.cavity(.30), .35, .85), "#123d1c", s.mix(s.mul(s.edge(.02), .35), c, "#c4ea7c")), .55)
    s = mats.Surface("strawweave"); k = s.noise(16, 4, s.stretch(1, 5, 1)); c = s.mix(s.ramp(k, .35, .65), "#d8a040", "#ffe08c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#6a4018"), .8, k, .5, .008); s = mats.Surface("straw_"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.04)), .7), s.mix(i, "#d8a040", "#ffe490"), "#6a4018"), .8)
    s = mats.Surface("sack"); n = s.noise(3, 4); w = s.math("ABSOLUTE", s.math("SINE", s.mul(s.axis(1), 160.0))); c = s.mix(s.ramp(n, .3, .7), "#dcb478", "#f8dcaa"); c = s.mix(s.mul(w, .14), c, "#a87c48"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#6a4224"), .9, w, .2, .003); mats.plain("blush", "#f4806c", .8)
    s = mats.Surface("plaid"); a = striped(s, 1, .22, "#3a74b4", "#2c5490"); r = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.add(s.mul(s.axis(0), 1 / .20), 50.0)), .5)); c = s.mix(s.mul(s.ramp(r, .30, .32), .55), a, "#f4ecd4"); r2 = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.add(s.mul(s.axis(1), 1 / .22), 50.0)), .5)); c = s.mix(s.mul(s.ramp(r2, .44, .46), .8), c, "#f4c040"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#141c3c"), .85, s.noise(40, 2), .2, .003)
    s = mats.Surface("hatpaint"); y = s.axis(1); c = s.mix(s.ramp(y, 2.45, 2.46), "#fbf4e4", "#d8403a"); c = s.mix(s.ramp(s.math("ABSOLUTE", s.sub(y, 2.455)), .022, .017), c, "#f0b83c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#5a3440"), .35); mats.enamel("finred", "#d8403a", "#8a2030", .3, .6); mats.plain("hatglass", "#5cc4e8", .1); mats.rubber("tyre")
    fabric("pillow", "#f8f0ff", "#d4c8f4", 30, "#5a4a80"); s = mats.Surface("radish"); y = s.axis(1); s.finish(s.mix(s.noise(3, 3), "#d8285c", "#f45c80"), .3); s = mats.Surface("bakein", glow=.6); s.finish(s.mix(s.ramp(s.axis(1), .5, .95), "#ffd070", "#c86a28"), .8)
    s = mats.Surface("awning"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .5), striped(s, 0, .44, "#fff6e4", "#e0483c"), "#5a2430"), .8); s = mats.Surface("pie"); y = s.axis(1); k = s.noise(9, 4); c = s.mix(s.ramp(k, .35, .65), "#d8913c", "#f8cc78"); c = s.mix(s.ramp(s.math("SQRT", s.add(s.math("POWER", s.math("SINE", s.mul(s.sub(s.axis(0), .04), 60.0)), 2.0), 0.0)), .75, .9), c, "#a8281c"); s.finish(c, .5, k, .4, .006)
    s = mats.Surface("bunting"); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(s.ramp(i, .33, .34), "#e0483c", "#f8c84c"); s.finish(s.mix(s.ramp(i, .66, .67), c, "#3aa8b4"), .8)


ALL = {"hump": hump, "heap": heap, "rainbarrel": barrel, "sprout": sprout, "pumpkin1": pumpkin1, "pumpkin2": pumpkin2, "cabbage1": cabbage1, "corn": corn, "beans": beans, "bed": bed, "scarecrow": scarecrow, "can": can, "wheelbarrow": wheelbarrow, "gardenfence": fence}
VIEW = {"hump": (.2, 2.4), "heap": (.9, 16.5), "rainbarrel": (.75, 2.6), "sprout": (.0, 2.9), "cabbage1": (.5, 3.7), "corn": (2.3, 5.4), "beans": (2.0, 5.0), "bed": (.4, 4.8), "scarecrow": (1.35, 3.4), "can": (.6, 2.2), "wheelbarrow": (.55, 3.0), "gardenfence": (.45, 2.5)}
