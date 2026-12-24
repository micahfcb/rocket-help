"""Inside the palm house of the vegetable planet: a round hall of glass, 27 m wide, with a roof that opens like a flower. Pack `glasshall`. The heap, carrots, mole and barrel come from `farm`.
    python art/glasshall.py <picture folder> [color|bake|mesh|count|floor] [names ...] [to=<folder for the files>]
The origin of each model is in its function. `hallPlaces` in src/scene/farm.ts puts everything where it belongs.

Checklist
 1. The fire is the brightest thing, then the wiggling carrot. So the wall behind the heap is dark: dense leaves up to 5 m, deep blue over them. No red and no orange stands there.
 2. Nothing is see-through. Leaves behind a pane are baked on it, and the sky comes from `throughPane` in farm.ts. All leaves in front are solid shapes: no layers, no holes to test.
 3. One angle opens the whole roof. No pot hangs from a petal.
 4. Large things stand left and right of x -6 to 6 and give depth. The middle stays calm: the rocket flies there.
 5. The barrel is easy to find: a run of bamboo brings bright water to it from the wall.
"""
from farm import *
import farmyard as yard
from farmyard import blade, twice, planks

N = 12; RC = 13.9; Z = RC * math.cos(RAD(15)); HALF = math.tan(RAD(15)); EAVE_Y = 6.6
ROOF = [(0, 0), (.35, 1.2), (-.35, 3.1), (-2.7, 5.2), (-6.3, 7.0), (-10.3, 8.5), (-12.7, 9.7)]     # out and up from the hinge
SUN = unit([-.42, .80, .44])
BED = 1.12                                                       # the planter: from the glass this far into the hall
MIRROR = (np.diag([-1., 1, 1]), np.zeros(3))
def turned(pts, n): return spline([(a, b, 0) for a, b in pts], n)[:, :2]


# ------------------------------------------------------------------ leaves as solid shapes

def broad(st, places, mat="bigleaf", dens=.75):
    """Large leaves of the squash, 1.1 m, all on one texture area. Stem end at the origin, tip along +y, face to +z."""
    f, r = LEAVES["lobed"]; first = count(st); bend_ = lambda g: g.warp(lambda v: np.stack([v[:, 0], v[:, 1] - .30, v[:, 2] - .10 * v[:, 0] ** 2 - .35 * np.maximum(v[:, 1] - .30, 0) ** 2 + .10], 1))
    g = bend_(f); st.hi(g, mat, 70); st.hi(bend_(r), mat + "rib"); a, rr = lobed(15, 5, .20, 0); n = len(a); z = lambda q: -.55 * q ** 2 + .06 * q
    v = [(0, .30, .01)] + [(math.sin(x) * q * 1.02, .30 + math.cos(x) * q * 1.02, float(z(q))) for x, q in zip(a, rr)]; st.lo(bend_(facing_z(Geo(v, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], [(0, 1)]))), mat, cage=.12, dens=dens, like=g); repeat(st, first, places)
def grown(p, out, tip, k=1.0): R, _ = frame((0, 0, 0), out, tip); return R * k, np.array(p, float)        # a leaf that grows at p
def cucumbers(st, places):
    first = count(st); st.both(lambda d: ball(1, HI(d, 40, 7), HI(d, 28, 4)).scale(.13, .46, .13).warp(lambda p: np.stack([p[:, 0] + .22 * p[:, 1] ** 2, p[:, 1], p[:, 2]], 1)), "cucumber", cage=.03, dens=.9, smooth=True); repeat(st, first, places)
def hedge(st, form, leaf, n, size, seed, dens, kind="lobed", cage=.30):
    """A closed mass of leaves: the light form is one lumpy skin, and the leaves are painted on it."""
    q = np.random.RandomState(seed); g = form(True); nn = normals(g); i = q.choice(len(g.v), n, replace=False); P, O = g.v[i], nn[i]; st.hi(Geo(g.v - nn * .16, g.f), "hedgein")
    Y = np.stack([q.normal(size=n) * .6, -.5 + q.normal(size=n) * .5, q.normal(size=n) * .3], 1); lay(st, leaf, P - O * .04, Y, O + q.normal(size=(n, 3)) * .28, size * q.uniform(.75, 1.25, n), kind, seed); st.lo(form(False), leaf, cage=cage, dens=dens, like=g)


# ------------------------------------------------------------------ wall: one side of twelve

def wall(st, k):
    """Origin: the middle of the hall. The side stands at +z, 13.4 m away, 7.2 m wide and 6.6 m high. 0: behind the heap, dark. 1: the others, with tomatoes and cucumbers."""
    q = np.random.RandomState(20 + k); w = Z * HALF; zb = Z - BED; wide = lambda z: z * HALF
    # The planter: brick, a sill, earth.
    turn = (rot("y", 180), np.array([0, 0, zb])); bricks(st, wide(zb) * 2 + .02, -.10, .92, lambda g: moved(g, turn), 11, .204)
    st.both(lambda d: (soft_box(wide(zb) * 2 + .10, .15, .40, .03, True, 3, .2, .01, k) if d else no_under(box(wide(zb) * 2 + .10, .15, .40))).move(0, .985, zb + .10), "sillstone", cage=.04, dens=.6)
    st.both(lambda d: facing(Geo([(x * wide(z), .98, z) for z in (zb + .25, Z) for x in np.linspace(-1, 1, HI(d, 30, 2))], grid(HI(d, 30, 2) - 1, 1)), 0, (0, 1, 0)), "earth", cage=.10, dens=.3)
    # The pane with what grows behind it.
    y0, y1 = .96, EAVE_Y; st.hi(facing(Geo([(-w, y0, Z + .30), (w, y0, Z + .30), (w, y1, Z + .30), (-w, y1, Z + .30)], [(0, 1, 2, 3)]), 0, (0, 0, -1)), "skykey")
    n, top = ((210, 5.2), (150, 4.4))[k]; x = q.uniform(-w, w, n); y = y0 + (top - y0) * q.uniform(0, 1, n) ** .85; P = np.stack([x, y, Z + q.uniform(.10, .26, n)], 1); O = np.stack([q.normal(size=n) * .15, q.normal(size=n) * .15, -np.ones(n)], 1); Y = np.stack([q.normal(size=n) * .55, np.ones(n), np.zeros(n)], 1); kinds = q.randint(0, 3, n)
    flat = lambda g: Geo(np.stack([np.clip(g.v[:, 0], -w, w), np.clip(g.v[:, 1], y0, y1 - .1), Z + .07 + np.maximum(g.v[:, 2] - Z, -.1) * .35], 1), g.f)
    for j, (kind, mat, size) in enumerate((("long", "deepleaf0", 1.7), ("lobed", "deepleaf1", 1.0), ("long", "deepleaf1", 1.3))): o = kinds == j; lay(st, mat, P[o] - Y[o] * size * .4, Y[o], O[o], size * q.uniform(.7, 1.2, o.sum()), kind, 40 + j + 9 * k, "deeprib", flat)
    st.lo(facing(Geo([(a * w, b, Z) for b in (y0, 2.4, 4.2, y1) for a in (-1, 0, 1)], grid(2, 3), [(0, 1)]), 0, (0, 0, -1)), "hallpane", cage=.03, dens=.62)
    # Bars: two arcs that cross make a pointed window.
    def bar(path, r, few, near_=0.0): st.both(lambda d: sweep(np.array(path(HI(d, 30, few)), float), r, HI(d, 10, 3), caps=False).move(0, 0, Z - .02 - near_), "halliron", cage=.03, dens=.40)
    s = w - .14; first = count(st); bar(lambda n: [(s - (1 - math.cos(a)) * s * 2, 3.3 + math.sin(a) * s * 1.02, 0) for a in np.linspace(0, math.pi / 3, n)], .085, 6, .05); bar(lambda n: [(s, y, 0) for y in np.linspace(.9, 3.3, max(2, n // 3))], .085, 2, .05); repeat(st, first, [T(0), MIRROR])
    first = count(st); bar(lambda n: [(0, y, 0) for y in np.linspace(.9, EAVE_Y, max(2, n // 5))], .045, 2); repeat(st, first, [T(0, (x, 0, 0)) for x in np.linspace(-s * .67, s * .67, 5)])
    first = count(st); bar(lambda n: [(x, 0, 0) for x in np.linspace(-w, w, max(2, n // 5))], .045, 2); repeat(st, first, [T(0, (0, y, 0)) for y in (2.35, 3.3, 4.75)])
    # The bed in front: one closed mass, and large leaves that stick out of it.
    high = (2.05, 1.75)[k]; prof = [(zb + .16, 1.02), (zb - .04, 1.30), (zb + .10, high - .10), (zb + .55, high + .20), (Z - .06, high + .15)]
    def mass(d):
        a = np.linspace(-1, 1, HI(d, 150, 15)); b = turned(prof, 70) if d else prof; g = facing(Geo([(u * wide(z) * .995, y, z) for z, y in b for u in a], grid(len(a) - 1, len(b) - 1), [(0, 1)]), (len(a) - 1) * (len(b) // 2), (0, .4, -1))
        up = smoothstep(1.0, 1.5, g.v[:, 1]); lump = noise(g.v * [1, .6, 1], .9, 3 + k); g.v[:, 1] += lump * .34 * up; g.v[:, 2] -= lump * .20 * up * (np.abs(g.v[:, 0]) < w * .85); return g
    hedge(st, mass, ("hedgedark", "hedgeleaf")[k], (170, 190)[k], .52, 7 + k, .62)
    n = (17, 10)[k]; blade(st, ("bladedark", "bladeleaf")[k], [T(q.uniform(-40, 40), (x + q.uniform(-.15, .15), high - .35, Z - .45 - .25 * (i % 2)), q.uniform(-4, 14), q.uniform(-16, 16), q.uniform((1.7, 1.2)[k], (2.7, 1.9)[k])) for i, x in enumerate(np.linspace(-w * .86, w * .86, n))], .19, 1.0, .75, .62)
    n = (9, 14)[k]; broad(st, [grown((x + q.uniform(-.2, .2), q.uniform(1.45, high + .55), zb - .02 + .30 * (i % 2)), (q.normal() * .3, .45, -1), (q.normal() * .5, 1 if i % 2 else -.7, -.3), q.uniform(.85, 1.2)) for i, x in enumerate(np.linspace(-w * .80, w * .80, n))], ("bigleafdark", "bigleaf")[k])
    if k: # fruit hangs over the brick
        yard.tomatoes(st, [T(40 * i, (x, y, zb - .16), 10, 8 * i, z) for i, (x, y, z) in enumerate(((-2.5, 1.25, 1.1), (-2.15, 1.05, .95), (-2.3, 1.60, 1.0), (.25, 1.35, 1.1), (.60, 1.12, 1.0)))], .20)
        cucumbers(st, [T(200 + 50 * i, (x, y, zb - .18), 6, 0, z) for i, (x, y, z) in enumerate(((1.7, 1.15, 1.0), (2.1, 1.30, .85), (-.9, 1.22, .95)))])
    # The beam at the eave. The petals turn over it.
    st.both(lambda d: sweep([(-w - .03, EAVE_Y, Z), (w + .03, EAVE_Y, Z)], .15, HI(d, 24, 6), caps=False), "ironteal", cage=.04, dens=.35)


# ------------------------------------------------------------------ column, hanging pots

def column(st):
    """Origin: the middle of the hall. It stands at +z in the corner of two sides, with copper scrolls that carry the eave. Its arm ends at (0, 5.55, 11.8): there a pot hangs."""
    zc = RC - .16; prof = [(.36, 0), (.36, 1.10), (.22, 1.24), (.15, 1.6), (.13, 5.4), (.24, 5.7), (.30, 6.0), (.30, 6.45)]
    def shaft(d):
        g = lathe(fillet(prof, .04, 4) if d else prof, HI(d, 128, 8))
        if d: a = np.arctan2(g.v[:, 0], g.v[:, 2]); g = push(g, -.014 * np.abs(np.cos(a * 6)) ** 6 * (g.v[:, 1] > 1.6) * (g.v[:, 1] < 5.4))
        return g.move(0, 0, zc)
    st.both(shaft, "ironteal", cage=.05, dens=.6, smooth=True); first = count(st)
    curl = [(.10 + 1.35 * t, 4.75 + 1.60 * t ** .6, zc) for t in np.linspace(0, 1, 9)]; spiral = [(.98 + math.cos(t) * .40 * (1 - t / 13), 5.42 + math.sin(t) * .40 * (1 - t / 13), zc) for t in np.linspace(-1.2, 9.5, 40)]
    st.both(lambda d: sweep(spline(curl, 30) if d else [curl[i] for i in (0, 2, 5, 8)], .075, HI(d, 12, 4), caps=False), "copper", cage=.03, dens=.6); st.both(lambda d: sweep(spiral if d else spiral[:28:3], .045, HI(d, 10, 3), caps=False), "copper", cage=.03, dens=.6); repeat(st, first, [T(0), MIRROR])
    arm = spline([(0, 5.2, zc), (0, 5.78, zc - .9), (0, 5.55, 11.8)], 24); st.both(lambda d: sweep(arm if d else resample(arm, 5), .055, HI(d, 12, 4), up=(1, 0, 0)), "copper", cage=.03, dens=.6)


def hangpot(st, k):
    """Origin: the hook. The pot hangs 1.75 m under it, 1.6 m wide with its leaves. 0 pink flowers, 1 yellow flowers and long vines."""
    y = -1.75; q = np.random.RandomState(k); st.both(lambda d: pot_form(d).scale(1.7).move(0, y, 0), "terracotta", cage=.05, dens=.7, hard=40)
    first = count(st); st.both(lambda d: sweep([(0, 0, 0), (0, y + .80, .50)], HI(d, .016, .020), HI(d, 8, 3), caps=False, up=(1, 0, 0)), "gold", cage=.02, dens=.4); repeat(st, first, [T(a) for a in (0, 120, 240)])
    p = [(.46, y + .62), (.78, y + .72), (.74, y + 1.0), (.42, y + 1.22), (.01, y + 1.28)]
    def bush(d): g = lathe(turned(p, 40) if d else p, HI(d, 90, 9)); return push(g, .09 * noise(g.v, 2.4, 5 + k))
    hedge(st, bush, "hedgeleaf", 70, .36, 5 + k, .9, cage=.20); a = q.uniform(0, 360, 22); st.hi(join(*[ball(.075, 16, 10).scale(1, .8, 1).move(*polar(b, r, h)) for b, r, h in zip(a, q.uniform(.45, .82, 22), y + q.uniform(.85, 1.2, 22))]), ("pinkflower", "bloom2")[k])
    if k: blade(st, "bladeleaf", [T(b, polar(b, .55, y + .85), 142 + 14 * (i % 2), 0, .85 + .3 * (i % 3)) for i, b in enumerate(range(0, 360, 45))], .13, 1.0, .7, .25)
    else: broad(st, [grown(polar(b, .66, y + .80), polar(b, 1, .5), polar(b, .5, -1), .5) for b in (20, 80, 145, 200, 265, 320)], "bigleaf", .4)


# ------------------------------------------------------------------ petal: one part of the roof

def petal(st):
    """Origin: the hinge at the eave, +z looks out of the hall. Turn it around its own x: 0 shut, 62 degrees open. 7.2 m wide, 9.7 m high, and shut it reaches 12.7 m to the middle."""
    line = turned(ROOF, 60); lo = line[[0, 7, 16, 25, 34, 43, 52, 59]]; W = lambda a: (Z + a) * HALF; first = count(st)
    pane = lambda l, n: facing(Geo([(u * W(a), b, a) for a, b in l for u in np.linspace(0, 1, n)], grid(n - 1, len(l) - 1), [(0, 1)]), 0, (0, 0, -1)); st.hi(pane(line, 9).move(0, .02, .05), "skykey"); st.lo(pane(lo, 2), "hallpane", cage=.10, dens=.34)
    st.hi(join(*[sweep([(u * W(a), b, a) for a, b in line], .050, 8, up=(1, 0, 0)) for u in (0, .5)], *[sweep([(0, b, a), (W(a), b, a)], .050, 8) for a, b in line[6:-1:7]]), "halliron")
    st.both(lambda d: (lambda l: sweep([(W(a) - .075, b, a) for a, b in l], np.linspace(.13, .085, len(l)), HI(d, 14, 4), up=(1, 0, 0)))(line if d else lo), "ironteal", cage=.05, dens=.42); repeat(st, first, [T(0), MIRROR])
    a, b = line[-1]; bud = [(.01, -.06), (.20, .10), (.12, .32), (.01, .62)]; st.both(lambda d: lathe(turned(bud, 30) if d else bud, HI(d, 24, 6)).move(0, b - .05, a), "gold", cage=.03, dens=.9)


# ------------------------------------------------------------------ large things at the sides

def potstack(st):
    """Large pots, 3.6 m high with a lemon tree, 3.8 m wide. Others lie and stand around the giant one. Origin: the ground in the middle."""
    prof = [(0, 0), (.62, 0), (.88, 1.18), (.98, 1.18), (1.0, 1.52), (.86, 1.54), (.80, 1.30), (0, 1.26)]; less = [(r * .56, y * .56) for r, y in prof]
    def pot(d, p, n, seed): g = lathe(fillet(p, .025, 4) if d else p, n, 180); return push(g, .010 * fbm(g.v, 4, 3, seed) + .006 * np.sin(g.v[:, 1] * 60)) if d else g
    st.both(lambda d: pot(d, prof, HI(d, 200, 14), 1), "terracotta", cage=.06, dens=.8, hard=50, smooth=True); first = count(st); st.both(lambda d: pot(d, less, HI(d, 140, 12), 2), "terracotta", cage=.05, dens=.7, hard=50)
    repeat(st, first, [T(30, (1.42, 0, .35)), T(90, (1.44, .60, .37), 3, 5, .92), T(0, (1.40, 1.13, .36), -5, -7, .84), (rot("y", 32) @ rot("x", 97), np.array([-.75, .56, 1.22])), T(0, (-1.42, 0, .1), 0, 0, 1.05)])
    st.both(lambda d: sweep(spline([(0, 1.2, 0), (.08, 1.75, .04), (-.04, 2.25, 0)], HI(d, 20, 3)), .075, HI(d, 14, 5), caps=False), "darkwood", cage=.03, dens=.6)
    def crown(d): g = ball(1, HI(d, 90, 11), HI(d, 60, 7)).scale(1.02, .86, 1.02).move(0, 2.75, 0); return push(g, .15 * noise(g.v, 1.6, 4))
    def tuft(d): p = [(.50, .52), (.56, .66), (.30, .84), (.01, .88)]; g = lathe(turned(p, 24) if d else p, HI(d, 60, 8)).move(-1.42, 0, .1); return push(g, .05 * noise(g.v, 3, 2))
    hedge(st, crown, "hedgeleaf", 420, .50, 31, .70, "small", .26); hedge(st, tuft, "hedgeleaf", 40, .28, 33, .8, cage=.16); blade(st, "bladeleaf", [T(50 * i, (-1.42, .70, .1), 16 + 12 * (i % 2), 0, .9 + .25 * (i % 3)) for i in range(7)], .12, 1.0, .6, .6)
    p = [(.01, -.17), (.10, -.10), (.12, .02), (.07, .12), (.01, .17)]; first = count(st); st.both(lambda d: lathe(turned(p, 24) if d else p, HI(d, 36, 6)), "lemon", cage=.03, dens=.8, smooth=True); repeat(st, first, [T(40 * i, np.array([0, 2.72, 0]) + unit([math.sin(i * 2.4), -.25 + .28 * (i % 4), math.cos(i * 2.4)]) * [1.06, .88, 1.06], 12, 20, 1.0 + .1 * (i % 3)) for i in range(9)])


def rack(st):
    """A tall frame of poles with tomatoes, 4.7 m high and 4 m wide. Origin: the ground in the middle, face +z."""
    first = count(st); planks(st, 3.7, .60, .09, "bedwood", 5, .6, lambda g: g.move(0, .30, .50)); repeat(st, first, [T(0), T(180)]); first = count(st); planks(st, 1.0, .60, .09, "bedwood", 6, .6, lambda g: g.rot("y", 90).move(1.85, .30, 0)); repeat(st, first, [T(0), T(180)])
    st.both(lambda d: facing(Geo([(x, .52, z) for z in (-.48, .48) for x in np.linspace(-1.84, 1.84, HI(d, 40, 2))], grid(HI(d, 40, 2) - 1, 1)), 0, (0, 1, 0)), "earth", cage=.12, dens=.4)
    def pole(a, b, r, places):
        def f(d): g = sweep(np.linspace(a, b, HI(d, 24, 2)), r, HI(d, 12, 5)); return push(g, .012 * noise(g.v, 4, 1)) if d else g
        first = count(st); st.both(f, "rackwood", cage=.03, dens=.5); repeat(st, first, places)
    pole((0, 0, .42), (0, 4.62, .06), .062, [T(a, (x, 0, 0)) for x in (-1.62, 0, 1.62) for a in (0, 180)]); pole((-1.95, 0, 0), (1.95, .05, 0), .045, [T(a, (0, y, s * (.44 - y * .078))) for y in (1.35, 2.45, 3.55) for a, s in ((0, 1), (180, -1))]); pole((-2.0, 4.52, 0), (2.0, 4.56, 0), .06, [T(0)])
    V = [T(0, (-1.18, 0, .06)), T(140, (.06, 0, 0), 0, 0, 1.05), T(255, (1.26, 0, .04), 0, 0, .96)]; every = lambda some: [after(v, t) for v in V for t in some]
    def vine(d): t = np.linspace(0, 1, HI(d, 90, 8)); g = sweep([(0, .50 + 3.75 * a, .10 * (1 - a)) for a in t], curve_w(t, [(0, .16), (.12, .40), (.35, .50), (.6, .42), (.85, .34), (1, .05)]), HI(d, 60, 8)); return push(g, .13 * noise(g.v, 1.5, 6))
    first = count(st); hedge(st, vine, "hedgeleaf", 230, .46, 17, .75, cage=.28); repeat(st, first, V)
    broad(st, every([grown(polar(b, .42, y), polar(b, 1, .3), polar(b + 60, .6, -.8), z) for b, y, z in ((10, 1.2, .62), (-50, 1.9, .58), (60, 2.4, .60), (-15, 3.0, .55), (200, 2.7, .55), (30, 3.7, .45))]), "bigleaf", .5)
    yard.tomatoes(st, every([T(50 * i, polar(b, r, y), 0, 9 * i, z) for i, (b, r, y, z) in enumerate(((-20, .54, 1.05, 1.2), (15, .60, 1.30, 1.1), (45, .58, 1.95, 1.15), (-40, .56, 2.25, 1.0), (5, .54, 2.70, 1.05), (30, .46, 3.35, .85), (190, .58, 1.5, 1.1)))]), .17)


def table(st):
    """The potting table, 3.8 m wide, 1.3 deep, with a shelf on posts, 3.6 m high with its plants. Origin: the ground in the middle, face +z."""
    first = count(st); planks(st, 3.8, .42, .09, "bedwood", 21, .75, lambda g: g.rot("x", 90).move(0, 1.12, .43)); repeat(st, first, [T(0, (0, 0, -.43 * i)) for i in range(3)])
    twice(st, lambda d: (soft_box(.16, 1.08, .16, .02, True, 3, .05, .01, 4) if d else no_under(box(.16, 1.08, .16))).move(1.72, .54, .48), "bedwood", [T(0), T(180), MIRROR, (np.diag([1., 1, -1]), np.zeros(3))], cage=.03, dens=.6)
    plank = lambda w, h, t, at, mat, seed: st.both(lambda d: (soft_box(w, h, t, .02, True, 3, .05, .01, seed) if d else box(w, h, t)).move(*at), mat, cage=.03, dens=.65); plank(3.4, .07, .95, (0, .34, 0), "bedwood", 5); plank(3.5, .22, .07, (0, .96, .52), "tealwood", 6)
    twice(st, lambda d: (soft_box(.12, 1.95, .12, .02, True, 3, .05, .01, 7) if d else box(.12, 1.95, .12)).move(1.72, 2.10, -.52), "bedwood", [T(0), MIRROR], cage=.03, dens=.6); planks(st, 3.9, .50, .08, "bedwood", 23, .7, lambda g: g.rot("x", 90).move(0, 2.98, -.44)); planks(st, 3.6, .30, .06, "tealwood", 24, .7, lambda g: g.move(0, 2.35, -.52))
    first = count(st); st.both(pot_form, "terracotta", cage=.03, dens=.9, hard=40); repeat(st, first, [T(0, (-1.45, 1.17, -.20), 0, 0, 1.25), T(40, (-1.44, 1.42, -.20), 2, 4, 1.2), T(70, (-1.46, 1.66, -.20), -4, -3, 1.15), T(0, (.55, 1.17, -.30), 0, 0, 1.5), T(0, (-1.2, 3.03, -.44), 0, 0, 1.05), T(20, (-.45, 3.03, -.44), 0, 0, .9), T(90, (1.25, 3.03, -.44), 0, 0, 1.1), (rot("y", 60) @ rot("x", 90) * 1.05, np.array([-.75, 1.50, .15]))])
    def bush(d): g = ball(1, HI(d, 50, 8), HI(d, 34, 5)).scale(.52, .42, .50).move(.55, 2.10, -.28); return push(g, .06 * noise(g.v, 3, 2))
    hedge(st, bush, "hedgeleaf", 60, .26, 41, .8, cage=.16); q = np.random.RandomState(3); st.hi(join(*[ball(.06, 14, 10).move(*(np.array([.55, 2.10, -.28]) + unit(q.normal(size=3) + [0, .5, .8]) * [.54, .44, .52])) for _ in range(16)]), "pinkflower")
    blade(st, "bladeleaf", [T(b + 30 * i, (x, 3.42, -.44), 24 + 12 * (i % 2), 0, .55) for x in (-1.2, 1.25) for i, b in enumerate((0, 90, 180, 270))], .16, 1.0, .5, .7); yard.lettuce(st, [T(20, (-.45, 3.36, -.44), 0, 0, .75), T(0, (1.35, .40, .15), 0, 0, 1.2), T(70, (.65, .40, .2), 0, 0, 1.1)], "lettuce")
    # Seed bags with large pictures, and a sack of earth.
    for i, (x, m, c) in enumerate(((1.10, "signcream", "carrotgold"), (1.42, "tealwood", "bloom2"), (1.72, "signcream", "radish"))):
        t = T(-8 + 9 * i, (x, 1.42, .05 + .08 * (i % 2)), -10); st.hi(moved(soft_box(.30, .44, .07, .025, True, 4, .04, .008, 9 + i), t), m); st.hi(moved(ball(1, 24, 16).scale(.085, .11, .02).move(0, -.02, .04), t), c); st.hi(moved(join(*[sweep([(0, .08, .045), (.07 * s, .17, .05)], .014, 6) for s in (-1, 0, 1)]), t), "stem"); st.lo(moved(box(.30, .44, .07), t), m, cage=.04, dens=1.5)
    p = [(.38, 0), (.46, .22), (.44, .62), (.34, .86), (.42, .98), (.32, .93), (.01, .86)]; st.both(lambda d: (lambda g: push(g, .03 * noise(g.v, 3, 2)) if d else g)(lathe(turned(p, 60) if d else p, HI(d, 90, 10)).scale(1, 1, .8).move(-2.35, 0, .30)), "sack", cage=.06, dens=.8, smooth=True); st.hi(ball(1, 40, 24).scale(.33, .16, .27).move(-2.35, .86, .30), "earth")
    # Tools hang from the board.
    for x, blade_ in ((-.55, [(-.09, -.40), (.09, -.40), (.12, -.62), (0, -.86), (-.12, -.62)]), (-.05, [(-.15, -.40), (.15, -.40), (.17, -.74), (-.17, -.74)]), (1.35, [(-.09, -.40), (.09, -.40), (.12, -.62), (0, -.90), (-.12, -.62)])): t = T(0, (x, 2.28, -.42), 0, 3); st.both(lambda d: moved(sweep([(0, 0, 0), (0, -.42, 0)], .035, HI(d, 12, 5)), t), "finred", cage=.02, dens=.9); st.both(lambda d: moved(prism(blade_[::-1], .035), t), "steelblue", cage=.03, dens=.9)


def waterrun(st):
    """A run of bamboo that brings water from the wall to the barrel. Origin: the ground under the barrel. It comes from -x, and it ends 2.5 m high over the middle of the barrel. 5 m long."""
    a, b = np.array([-4.9, 3.75, 0]), np.array([-.12, 2.55, 0]); m = lambda d: np.linspace(0, 1, HI(d, 60, 5))
    def half(d, r, side): u = np.linspace(-1, 1, HI(d, 24, 7)) * math.pi * .56; g = Geo([a + (b - a) * q + np.array([0, -math.cos(w) * r, math.sin(w) * r]) for q in m(d) for w in u], grid(len(u) - 1, len(m(d)) - 1), [(0, 1)]); return facing(g, (len(u) - 1) // 2, (0, side, 0))
    g = half(True, .185, -1); f = (g.v[:, 0] + 4.9) / .8 % 1; st.hi(push(g, .022 * np.exp(-(np.minimum(f, 1 - f) / .03) ** 2)), "bamboo"); st.lo(half(False, .185, -1), "bamboo", cage=.05, dens=.7); st.both(lambda d: half(d, .150, 1), "bambooin", cage=.03, dens=.4)
    first = count(st); st.both(lambda d: facing(Geo([a + (b - a) * t + [0, .0, z] for t in m(d) for z in (-.148, 0, .148)], grid(2, len(m(d)) - 1)), 0, (0, 1, 0)), "brightwater", cage=.03, dens=.8); aside(st, first)
    y1 = 2.86; first = count(st); [st.both(lambda d: sweep([(0, -.05, s * .62), (0, y1 + .34, -s * .13)], .058, HI(d, 14, 5), up=(1, 0, 0)), "bamboo", cage=.03, dens=.6) for s in (1, -1)]; repeat(st, first, [T(0, (-1.55, 0, 0)), (np.diag([1, 1.24, 1.2]), np.array([-4.05, 0, 0]))])


def stream(st):
    """The water that falls from the bamboo into the barrel. Origin as `waterrun`."""
    p = spline([(-.16, 2.56, 0), (.02, 2.46, 0), (.09, 2.0, 0), (.11, 1.28, 0)], 30)
    def f(d): g = sweep(p if d else resample(p, 5), np.interp(np.linspace(0, 1, HI(d, 30, 5)), [0, .3, 1], [.12, .085, .11]), HI(d, 30, 6), caps=False); return push(g, .014 * np.sin(g.v[:, 1] * 9 + np.arctan2(g.v[:, 2], g.v[:, 0]) * 3)) if d else g
    st.both(f, "brightwater", cage=.04, dens=1.2)
def barrelwater(st):
    """Bright water in the barrel, just over the dark one of `rainbarrel`. Origin as the barrel. 1.31 m over it, with rings where the stream falls in."""
    def f(d):
        n = HI(d, 160, 14); r = np.linspace(.0, .555, HI(d, 70, 3)); g = facing(Geo([(math.sin(a) * q, 1.31, math.cos(a) * q) for q in r for a in np.arange(n) / n * TAU], grid(n, len(r) - 1, True)), n + 1, (0, 1, 0))
        if d: g.v[:, 1] += .016 * np.sin(np.hypot(g.v[:, 0] - .10, g.v[:, 2]) * 46)
        return g
    st.both(f, "brightwater", cage=.05, dens=2.2)
def tapdrop(st):
    """A drop, 0.16 m. Origin: its tip. Let it grow at the tap of the barrel (0, 0.33, 0.92), fall, and end on the ground."""
    p = [(.001, -.165), (.035, -.155), (.06, -.115), (.042, -.065), (.001, 0)]; st.both(lambda d: lathe(turned(p, 30) if d else p, HI(d, 30, 7)), "brightwater", cage=.02, dens=2.0, smooth=True)
def scatter(st):
    """Seven leaves that lie on the floor in a circle of 3 m. Origin: the ground."""
    q = np.random.RandomState(12); broad(st, [(rot("y", q.uniform(0, 360)) @ rot("x", -86) * q.uniform(.30, .50), np.array([math.sin(i * 2.4) * (.3 + .3 * i), .05, math.cos(i * 2.4) * (.3 + .3 * i)])) for i in range(4)], "fallen", .5)
    blade(st, "yellowleaf", [(rot("y", 77 * i + 30) @ rot("x", -86) * (.50 + .1 * i), np.array([math.sin(i * 2.1 + 1) * .95, .06, math.cos(i * 2.1 + 1) * .95])) for i in range(3)], .16, 1.0, .5, .1)


# ------------------------------------------------------------------ surfaces

def surfaces_hall():
    s = mats.Surface("skykey"); s.finish("#1c5aa8", .04); s = mats.Surface("hallpane", glass=.3); s.finish("#1c5aa8", .04); s.soft = .6
    for nm, a, b, d, sc in (("deepleaf0", "#0f3e28", "#1f6236", "#05180f", 1.6), ("deepleaf1", "#174c26", "#2c7434", "#06200f", 1.2)): leafy(nm, a, b, d, "#3c8448", scale=sc, rough=.46, net_=.10, foot=(1.0, 3.2, "#04140e"))
    s = mats.Surface("deeprib"); s.finish("#3c8448", .48); s = mats.Surface("hedgein"); s.finish("#1a4c26", .9)
    leafy("hedgeleaf", "#3a8c30", "#74b83c", "#164e24", "#c0e07c", net_=.16); leafy("hedgedark", "#1c5e34", "#357f3a", "#0a3020", "#6cac60", net_=.12); leafy("bladeleaf", "#3a8c38", "#78bc40", "#164e24", "#d0ec98", net_=.05); leafy("bladedark", "#1f6a3c", "#3c8c44", "#0b3622", "#88c070", net_=.05); leafy("bigleafdark", "#22683a", "#3c8c40", "#0c3822", "#80bc6c", scale=.8); leafy("fallen", "#b07c30", "#dcae4c", "#6a3c1c", "#f4dc9c", scale=.8)
    s = mats.Surface("cucumber"); n = s.noise(5, 5, s.stretch(3, .4, 3)); s.finish(s.mix(s.ramp(n, .35, .65), "#2a7a34", "#7cb848"), .3); s = mats.Surface("lemon"); n = s.noise(30, 2); s.finish(s.mix(s.noise(3, 3), "#f4c81c", "#ffe860"), .4, n, .2, .004)
    for nm, a, b, r in (("ironteal", "#2c7c70", "#164c4c", .45), ("halliron", "#6aa090", "#3c7468", .62)): s = mats.Surface(nm); n = s.noise(2, 6); c = s.mix(s.ramp(n, .35, .72), a, b); c = s.mix(s.mul(s.edge(.02), .5), c, "#a8d4c0"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .8), c, "#0c2c30"), r, n, .2, .004)
    s = mats.Surface("bamboo"); n = s.noise(3, 5, s.stretch(.3, 6, 6)); f = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.add(s.mul(s.axis(0), 1.25), 20.125)), .5)); c = s.mix(s.ramp(n, .3, .7), "#c8b04c", "#ecdc84"); c = s.mix(s.mul(s.ramp(f, .46, .49), .7), c, "#7c6428"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#5a4418"), .45, n, .2, .004); s = mats.Surface("bambooin"); s.finish("#8c7834", .8)
    s = mats.Surface("brightwater", glow=.42); n = s.noise(5, 5, warp=.8); c = s.mix(s.ramp(n, .30, .56), "#1088dc", "#4cccfc"); s.finish(s.mix(s.ramp(n, .64, .72), c, "#ffffff"), .06)
    timber("rackwood", "#d8b078", "#8a6038", (8, 1, 8)); mats.steel("steelblue", "#a8c0cc", .35, (6, 6, 6), "#5a6c7c", .5); s = mats.Surface("pinkflower"); s.finish(s.mix(s.noise(8, 3), "#f05c9c", "#ff9cc4"), .5); s = mats.Surface("bloom2"); s.finish("#ffb82c", .5)


# ------------------------------------------------------------------ the floor picture

def floor_picture(file, size=512, wide=14.2):
    """512 x 512 for a square of 28.4 m, +x right and +z down. Red: sun that falls through the roof. Green: earth. Blue: open sky over the place, dark under things. The tiles are drawn by `hallFloor` in farm.ts."""
    m = size * 2; u = (np.arange(m) + .5) / m * 2 * wide - wide; X, Y = (a.ravel() for a in np.meshgrid(u, u)); G = np.stack([X, 0 * X, Y], 1); ways = np.radians(30 * np.arange(N) + 15); inward = lambda x, y: np.max([x * math.sin(a) + y * math.cos(a) for a in ways], 0)
    # Follow the light up to the roof: which part of it does it cross, and how near to a bar?
    line = turned(ROOF, 200); hy = np.concatenate([[0], EAVE_Y + line[:, 1]]); hr = np.concatenate([[Z], Z + line[:, 0]]); along = np.concatenate([[0], EAVE_Y + np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])]); done = np.zeros(len(X), bool); hit = np.zeros((len(X), 3))
    for s in np.linspace(0, 22, 441):
        p = G + np.outer(np.full(len(X), s), SUN); now = ~done & ((inward(p[:, 0], p[:, 2]) >= np.interp(p[:, 1], hy, hr)) | (p[:, 1] >= hy[-1])); hit[now] = p[now]; done |= now
    i = np.array([hit[:, 0] * math.sin(a) + hit[:, 2] * math.cos(a) for a in ways]).argmax(0); across = np.abs(hit[:, 0] * np.cos(ways[i]) - hit[:, 2] * np.sin(ways[i])); half = np.maximum(np.interp(hit[:, 1], hy, hr) * HALF, .05); L = np.interp(hit[:, 1], hy, along); near = lambda e, w: smoothstep(w, w + .10, np.abs(e))
    sun = near(half - across, .24) * near(across, .07) * near(across - half * .5, .07)
    for r in along[1] + np.arange(0, 20, 1.75): sun *= near(L - r, .16 if r == along[1] else .07)
    sun *= .15 + .85 * smoothstep(3.4, 5.0, hit[:, 1]); sun *= .72 + .28 * smoothstep(-.25, .15, fbm(G, .22, 3, 5))
    # What stands on the floor: x, z, radius, height, how dark. It takes sky from the ground around it, and throws a short shadow away from the sun.
    sky = np.ones(len(X)); off = -SUN[[0, 2]] / SUN[1]
    for x, z, r, h, a in ((-5.2, -6.6, 3.4, 1.3, .75), (0, -8, 3.4, 1.6, .75), (5.2, -6.6, 3.4, 1.3, .75), (-7, -1, .75, 1.4, .8), (9.3, -2.0, 1.7, 3.2, .7), (-9.6, -3.4, 1.7, 2.4, .75), (9.9, 2.6, 1.6, 1.4, .7)):
        sky *= 1 - a * smoothstep(1.55, .75, np.hypot(X - x, Y - z) / r)
        for q in np.linspace(.15, 1, 5): sun *= smoothstep(.85, 1.08, np.hypot(X - x - off[0] * h * q, Y - z - off[1] * h * q) / (r * (1 - .35 * q)))
    bed = Z - BED - inward(X, Y); sky *= 1 - .75 * smoothstep(1.6, .1, bed); sun *= smoothstep(.25, .9, bed)
    for a in range(0, 360, 60): c = polar(a, 11.8); sky *= 1 - .25 * smoothstep(1.3, .2, np.hypot(X - c[0], Y - c[2])); sun *= smoothstep(.55, .95, np.hypot(X - c[0] - off[0] * 4.3, Y - c[2] - off[1] * 4.3) + .25 * fbm(G, 2.2, 3, a))
    # Earth: around the heap, the track of a wheelbarrow, and crumbs along the beds.
    n = fbm(G, .8, 4, 8); f = fbm(G, 3.0, 3, 9); earth = .8 * smoothstep(.75, .1, bed + n * .9); way = spline([(4.6, 0, -3.4), (6.6, 0, -.6), (7.2, 0, 2.4), (6.2, 0, 6.0), (3.2, 0, 9.6), (0, 0, 13)], 160); e = np.array([np.hypot(X - p[0], Y - p[2]) for p in way]); at = e.argmin(0) / 160; e = e.min(0)
    for x, z in ((-5.2, -6.6), (0, -8), (5.2, -6.6)): earth = np.maximum(earth, smoothstep(5.4, 3.7, np.hypot(X - x, Y - z) + n * 2.2))
    earth = np.maximum(earth, .85 * smoothstep(.17, .07, e + .05 * n) * smoothstep(-.35, .10, f + .3 - at * .5)); earth = np.maximum(earth, .55 * smoothstep(.9, .35, e) * smoothstep(.12, .35, f) * (1 - at)); earth = np.maximum(earth, .6 * smoothstep(1.9, .9, np.hypot(X - 9.6, Y - 2.6) + n))
    from studio import save_png; a = np.stack([sun, earth, sky], 1).reshape(size, 2, size, 2, 3).mean((1, 3)); save_png(file, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


# ------------------------------------------------------------------ start

ALL = {"hallwall0": lambda st: wall(st, 0), "hallwall1": lambda st: wall(st, 1), "hallcolumn": column, "hallpetal": petal, "hangpot0": lambda st: hangpot(st, 0), "hangpot1": lambda st: hangpot(st, 1), "potstack": potstack, "tomatorack": rack, "pottingtable": table, "waterrun": waterrun, "waterstream": stream, "barrelwater": barrelwater, "tapdrop": tapdrop, "leafscatter": scatter}
VIEW = {"hallwall": ((0, 3.4, Z), 8.6, 180, 6), "hallcolumn": ((0, 3.6, 12.8), 8.0, 200, 4), "hallpetal": ((0, 4.6, -5), 17, 180, -14), "hangpot": ((0, -1.0, 0), 3.0, 24, 4), "potstack": ((0, 1.7, 0), 5.0, 24, 10), "tomatorack": ((0, 2.3, 0), 5.6, 24, 6), "pottingtable": ((-.2, 1.6, 0), 5.2, -20, 10), "waterrun": ((-2.3, 1.9, 0), 6.2, 20, 14), "waterstream": ((0, 1.9, 0), 2, 20, 10), "barrelwater": ((0, 1.3, 0), 1.6, 20, 50), "tapdrop": ((0, -.08, 0), .3, 0, 0), "leafscatter": ((0, 0, 0), 3.6, 20, 50)}

if __name__ == "__main__":
    if "floor" in sys.argv: floor_picture(f"{OUT}/glasshall-floor.png"); sys.exit()
    st = Studio("glasshall", 1536, ao=.14, margin=.0022); city.st = st; only = [n for n in ALL if n in sys.argv]
    for i, n in enumerate(ALL):
        if not only or n in only: st.model(n, ((i % 4) * 40.0, 0, (i // 4) * -45.0)); ALL[n](st)
    surfaces(); surfaces_farm(); yard.surfaces_yard(); surfaces_hall(); say(st.triangles())
    if "count" in DO: st.heavy(50); "holes" in sys.argv and st.holes(lowest=-20); sys.exit()
    if "color" in DO: st.picture(f"{OUT}/hall-parts{'-' + only[0] if only else ''}.png", [(t, h, tuple(st.place[n] + np.array(c)), w) for n in (only or ALL) for c, w, t, h in [VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]]], samples=20, size=700, light=1.6, sky="#4c86d8")
    if BAKE and not MESH: st.bake(tint=(.26, .22, .30), far=.25, ao_strength=.62)
    if BAKE: st.write((58, 50), low=(34, 22))
