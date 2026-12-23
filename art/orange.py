"""The small orange city at blue hour: houses, street things, the window where the fire hides, and who lives there.
    python art/orange.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. Fifth world: a town, not a village. Tall, narrow and stacked: every storey sits a little beside the one below.
 2. Four houses that differ as black shapes: a leaning tower house, a step gable with an outside stair, a round corner tower, a house over an arch.
 3. The light comes from inside. Every wall has many windows, each with its own warmth, and here and there a small shape behind the glass.
 4. Walls are painted plaster in orange, apricot and saffron, worn at the corners. Roofs are dark blue and plum: they carry the outline against the sky.
 5. Roofs are steep and hollow, with thick tiles and round caps on the edges. They lean.
 6. Chimneys are wide and stand free, because the fire sits there.
 7. The hiding place is one big bay window that fits on every house: a target of a whole metre. Its curtain glows and opens.
 8. The people behind the curtain are funny at once, as a shape: a cat with a night cap, a bather with a hat of foam, a baker.
 9. Street things carry their own lamp: a market stall, a lantern, a washing line that sways.
10. Everything on the ground goes 0.15 m into it.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import studio
from studio import Studio, say
import mats
from village import _fine, _flat, arch, chimney, frame_ring, no_floor, rect, sheet, soft_box, tiles

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO and not a.startswith("to=")]
studio.MODELS = next((a[3:] for a in sys.argv if a.startswith("to=")), studio.MODELS)
rnd = np.random.RandomState(51)
HI = lambda d, a, b: a if d else b
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
gauss = lambda x, m, w: np.exp(-((x - m) / w) ** 2)


def alone(st, off, his, los):
    """While baking, moves the parts added since these counts to an empty place, so that nothing that crosses them leaves marks."""
    if "bake" not in DO: return
    for i in range(his, len(st.his)): g, mat, hard, m = st.his[i]; key = f"{m}/{off}"; st.place[key] = st.place[m] + np.array(off, float); st.his[i] = (g, mat, hard, key)
    for p in st.los[los:]: p.aside = np.array(off, float)


count = lambda st: (len(st.his), len(st.los))


def flat_sides(g):
    """Every face gets its own corners, so that the bake looks straight at each side and not at an angle."""
    v, f = [], []
    for q in g.f: f.append(tuple(range(len(v), len(v) + len(q)))); v += [g.v[i] for i in q]
    return Geo(v, f, [])


REG, LIGHTS = {}, {}          # what far houses are made of, and where the windows light the wall
def keep(st, *x): REG.setdefault(st.current, []).append(x)
def lit(wall, p, r): LIGHTS.setdefault(wall, []).append((*map(float, p), r))
WALL = lambda st: "wall" + st.current[-1]
TRIM = lambda st: "trim" + st.current[-1]


# ------------------------------------------------------------------ walls

def outline(w, d, c, k):
    """A rectangle from above with cut (k = 1) or round corners. Starts at the right end of the front."""
    out = []
    for j, (sx, sz) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))):
        for i in range(k + 1): a = math.radians(90 - 90 * j - 90 * i / k); out.append((sx * (w / 2 - c) + c * math.cos(a), sz * (d / 2 - c) + c * math.sin(a)))
    return np.array(out)


def body(st, rows, mat, c=.07, dens=.80, cage=.080, far=None):
    """Walls of a stacked house. rows: height, width, depth, and how far the middle is moved in x and z."""
    def form(d):
        o = [outline(w, dd, c, HI(d, 5, 1)) + [ox, oz] for y, w, dd, ox, oz in rows]; n = len(o[0]); v = np.concatenate([np.stack([q[:, 0], np.full(n, r[0]), q[:, 1]], 1) for q, r in zip(o, rows)])
        g = Geo(v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)], []); q = g.v[list(g.f[n - 1])]; g = g if normals(g)[n - 1][2] > 0 else g.flip()
        if d: g = _fine(g, .05); p = g.v; g = push(g, fbm(p, 1.6, 3, 4) * .020 - np.maximum(0, noise(p, 5.5, 9) - .42) * .06)
        return g
    st.both(form, mat, cage=cage, dens=dens); keep(st, "body", [rows[i] for i in far] if far else rows, mat)


def tower(st, rows, c, mat, sides=8, dens=.80):
    """An eight-sided wall. rows: height, distance from the middle to a side."""
    k = 1 / math.cos(math.pi / sides); g = lathe([(r_ * k, y) for y, r_ in rows], sides, start=180 / sides).move(c[0], 0, c[1]); h = _fine(g, .05); st.hi(push(h, fbm(h.v, 1.6, 3, 4) * .018), mat, hard=30); st.lo(g, mat, cage=.08, dens=dens, hard=30); keep(st, "geo", lathe([(r_ * k, y) for y, r_ in rows[::max(1, len(rows) - 1)]], 6, start=30).move(c[0], 0, c[1]), mat, .2)


def spot(rows, side, u, y):
    """Moves a form from a flat wall (z outward, foot at 0) to a side of the house: 0 front, 1 right, 2 back, 3 left."""
    R = np.array(rows, float); at = lambda k, h: float(np.interp(h, R[:, 0], R[:, k])); nx, nz = [(0, 1), (1, 0), (0, -1), (-1, 0)][side]; tx, tz = nz, -nx
    z = lambda h: at(2 if side % 2 == 0 else 1, h) / 2 + at(3, h) * nx + at(4, h) * nz; x = u + at(3, y) * tx + at(4, y) * tz; tilt = math.degrees(math.atan2(z(y + .25) - z(y + .02), .23))
    return lambda g: g.rot("x", tilt).move(x, y, z(y + .02)).rot("y", 90 * side)


SHAPES = {"plant": [(-.10, 0), (.10, 0), (.13, .16), (.03, .16), (.05, .30), (.16, .36), (.14, .44), (.03, .38), (.0, .56), (-.05, .40), (-.17, .47), (-.15, .36), (-.04, .30), (-.03, .16), (-.13, .16)],
          "cat": [(-.16, 0), (.14, 0), (.17, .16), (.10, .28), (.13, .36), (.14, .50), (.07, .44), (-.01, .44), (-.08, .50), (-.07, .36), (-.03, .28), (-.12, .20), (-.20, .16), (-.30, .26), (-.33, .22), (-.24, .07)],
          "bottle": [(-.20, 0), (-.06, 0), (-.06, .22), (-.10, .28), (-.10, .40), (-.16, .40), (-.16, .28), (-.20, .22)], "lamp": [(-.09, 0), (.09, 0), (.02, .05), (.02, .20), (.15, .20), (.08, .38), (-.08, .38), (-.15, .20), (-.02, .20), (-.02, .05)]}


def pane(st, put, w, h, top="arch", behind=None, shutters=None, sill=True, dens=1.35, far=True):
    """A lit window that costs three to six triangles: the frame, the bars and the shutters are only baked relief."""
    lit(WALL(st), put(Geo([(0, h * .46, .02)], [], [])).v[0], .20 + .52 * max(w, h)); trim = TRIM(st)
    if far: keep(st, "pane", put(_flat([(-w * .47, .01), (w * .47, .01), (w * (.30 if top != "flat" else .47), h * .96), (-w * (.30 if top != "flat" else .47), h * .96)], .034)))
    o = lambda d: arch(w, h, HI(d, 20, 4)) if top == "arch" else [(math.sin(-a) * w / 2, h / 2 - math.cos(a) * h / 2) for a in np.arange(HI(d, 40, 7)) / HI(d, 40, 7) * -TAU] if top == "round" else rect(w, h)
    st.hi(put(frame_ring(o(True), .045, .050, -.03, True)), trim); st.hi(put(prism(o(True), .01).move(0, 0, .020)), "pane"); st.lo(put(_flat(o(False), .034)), "pane", cage=.034, dens=dens)
    st.hi(put(join(bevel(box(.020, h * .98, .022).move(0, h * .49, .030), .004, 2), bevel(box(w * .98, .020, .022).move(0, h * (.5 if top == "round" else .56), .030), .004, 2))), "bars")
    if behind: k = min(w / .5, h / .62); st.hi(put(prism((np.array(SHAPES[behind]) * k + [w * .04, 0]).tolist(), .004).move(0, 0, .0275)), "shadow")
    if sill: st.hi(put(soft_box(w + .17, .055, .10, .014, True, 3, .05, .006).move(0, -.060, .030)), trim)
    if shutters:
        for s in (-1, 1): st.hi(put(join(*[bevel(box(w * .15, h * 1.02, .03), .006, 2).move(s * (w * .5 + .065 + w * (.09 + .16 * k)), h / 2, .016 + .008 * (k % 2)) for k in range(3)], *[bevel(box(w * .5, .035, .03), .006, 2).move(s * (w * .5 + .065 + w * .25), h * y, .034) for y in (.2, .8)])), shutters)


def door(st, put, w, h, mat):
    trim = TRIM(st); lit(WALL(st), put(Geo([(0, h * .72, .02)], [], [])).v[0], .42)
    st.hi(put(frame_ring(arch(w, h, 24), .07, .060, -.03, True, .012)), trim); n = 5; top = lambda x: h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x)); X = np.linspace(-w / 2, w / 2, n + 1)
    st.hi(put(join(*[bevel(prism([(a + .003, 0), (b - .003, 0), (b - .003, top(b - .003)), ((a + b) / 2, top((a + b) / 2)), (a + .003, top(a + .003))], .03), .006, 2, 50).move(0, 0, .014 + .004 * rnd.rand()) for a, b in zip(X, X[1:])], ball(.03, 16, 8).move(w * .32, h * .42, .040))), mat)
    st.hi(put(prism([(math.sin(-a) * w * .20, h * .70 - math.cos(a) * w * .20) for a in np.arange(30) / 30 * -TAU], .012).move(0, 0, .036)), "pane"); st.lo(put(_flat(arch(w, h, 5), .044)), mat, cage=.040, dens=1.1)
    st.both(lambda d: put(soft_box(w + .26, .22, .28, .035, d, 4, .03, .02, 5).move(0, -.09, .14) if d else no_floor(box(w + .26, .22, .28)).move(0, -.09, .14)), "cobble", cage=.035, dens=.6)


def sconce(st, put, x, y):
    """A small lamp on the wall."""
    lit(WALL(st), put(Geo([(x, y - .04, .05)], [], [])).v[0], .34)
    st.both(lambda d: put(ball(.075, HI(d, 24, 6), HI(d, 14, 4), 1.25).move(x, y, .13)), "lampglow", cage=.02, dens=.9); st.hi(put(sweep(spline([(x, y + .02, .0), (x, y + .12, .04), (x, y + .13, .12), (x, y + .07, .13)], 20), .012, 10, up=(1, 0, 0))), "iron")


# ------------------------------------------------------------------ roofs

def roof(st, y0, w0, d0, c0, y1, w1, d1, c1, mat, over=.12, cap=True, sides=4, size=.155, turn=0.0):
    """A hollow steep roof over a rectangle (sides 4) or a round tower (w: diameter). From the wall (y0, w0, d0, middle c0) up to a ridge (y1, w1, d1, c1)."""
    c0, c1 = np.array(c0, float), np.array(c1, float); W0, D0 = w0 + 2 * over, d0 + 2 * over
    if sides == 4: K = np.array([(-.5, .5), (.5, .5), (.5, -.5), (-.5, -.5)])
    else: a = math.radians(turn) + (np.arange(sides) - .5) / sides * TAU; K = np.stack([np.sin(a), np.cos(a)], 1) * .5 / math.cos(math.pi / sides)
    def corner(j, t):
        t = np.asarray(t, float); T_ = np.clip(t, 0, 1); k = .46 * t + .54 * T_ ** 2.3; q = K[j % sides]; m = c1 + (c0 - c1) * (1 - (1 - T_) ** 1.7)[..., None]
        return np.stack([m[..., 0] + q[0] * (w1 + (W0 - w1) * k), y1 + (y0 - .05 - y1) * t + .05 * T_ ** 7, m[..., 1] + q[1] * (d1 + (D0 - d1) * k)], -1)
    face = lambda j: (lambda u, t: corner(j, t) * (1 - np.asarray(u))[:, None] + corner(j + 1, t) * np.asarray(u)[:, None])
    L = np.linalg.norm(corner(0, .0) - corner(0, 1.)); wide = lambda j, t: np.linalg.norm(corner(j, t) - corner(j + 1, t)); n = max(3, round(L / (size * .86)))
    for j in range(sides): st.hi(tiles(face(j), n, lambda t: max(1, round(wide(j, t) / size)), .010, 1.05, thick=.032), mat); st.hi(sheet(face(j), 16, 16, .05), "rafter")
    capped = lambda f, L_: join(*[sweep([f(a - .5 / m), f(a), f(a + .5 / m)], [.050, .046, .038], 14, up=(1, .01, .01)) for m in [max(3, round(L_ / .15))] for a in (np.arange(m) + .5) / m])
    if sides < 6: st.hi(capped(lambda t: corner(0, np.clip(t, .0, .985)) + [0, .012, 0], L), mat); [st.hi(capped(lambda t, j=j: corner(j, np.clip(t, .0, .985)) + [0, .012, 0], L), mat) for j in range(1, sides)]
    if cap and w1 > .15: st.hi(capped(lambda t: np.array([c1[0] + (t - .5) * w1, y1 + .02, c1[1]]), w1), mat)
    if cap and d1 > .15: st.hi(capped(lambda t: np.array([c1[0], y1 + .02, c1[1] + (t - .5) * d1]), d1), mat)
    T = [0, .48, .80, 1.0]; v = np.array([corner(j, t) + (0, .022, 0) for t in T for j in range(sides)]); f = [(r * sides + j, (r + 1) * sides + j, (r + 1) * sides + (j + 1) % sides, r * sides + (j + 1) % sides) for r in range(3) for j in range(sides)] + ([tuple(range(sides))] if cap else [])
    g = Geo(v, f, []); g = g if normals(g)[2 * sides][1] > 0 else g.flip()
    st.lo(g, mat, cage=.075, dens=.85, hard=50 if sides == 4 else 70)
    m = sides if sides == 4 else 6; T = [0, .55, 1.0]; js = np.arange(m) * sides / m; v = np.array([corner(int(j), t) + (0, .022, 0) for t in T for j in js]); q = Geo(v, [(r_ * m + j, (r_ + 1) * m + j, (r_ + 1) * m + (j + 1) % m, r_ * m + (j + 1) % m) for r_ in range(2) for j in range(m)], []); keep(st, "geo", q if normals(q)[m][1] > 0 else q.flip(), mat, .16)
    e = v[-sides:]; low = e - [0, .085, 0]; wall = np.array([[c0[0] + K[j][0] * w0 * .96, y0 + .02, c0[1] + K[j][1] * d0 * .96] for j in range(sides)]); g = Geo(np.concatenate([e, low, wall]), [(r * sides + j, (r + 1) * sides + j, (r + 1) * sides + (j + 1) % sides, r * sides + (j + 1) % sides) for r in range(2) for j in range(sides)], []); g = g if normals(g)[sides][1] < 0 else g.flip()
    st.lo(g, "rafter", cage=.05, dens=.6, hard=40); return corner


def saddle(st, x0, x1, xr, z0, z1, y0, y1, mat, over=.12, size=.155):
    """Two slopes with the ridge along z, over the walls from x0 to x1 and z0 to z1."""
    for s, x in ((1, x1 + over), (-1, x0 - over)):
        f = lambda u, t: np.stack([xr + (x - xr) * (.62 * t + .38 * np.maximum(t, 0) ** 1.9), y1 + (y0 - .08 - y1) * t + .04 * t ** 6, (z0 + (z1 - z0) * u) if s < 0 else (z1 + (z0 - z1) * u)], 1); L = math.hypot(x - xr, y1 - y0)
        st.hi(tiles(f, max(2, round(L / size / .9)), max(2, round(abs(z1 - z0) / size)), .010, 1.05, thick=.032), mat); st.hi(sheet(f, 30, 16, .05), "rafter"); st.lo(sheet(f, 1, 2, .07).move(0, .022, 0), mat, cage=.075, dens=.8, hard=50); a = f(np.array([0., 1, 1, 0]), np.array([0., 0, 1, 1])) + [0, .03, 0]; q = Geo(a, [(0, 1, 2, 3)], []); keep(st, "geo", q if normals(q)[0][1] > 0 else q.flip(), mat, .16)
    m = max(2, round((z1 - z0) / .16)); st.hi(join(*[sweep([(xr, y1 + .015, z0 + (z1 - z0) * (i + k) / m) for k in (-.05, .5, 1.05)], [.056, .052, .046], 16, up=(1, 0, 0)) for i in range(m)]), mat)


def stack(st, x, z, y0, y1, w):
    """A chimney. The fire sits on its top: x + .03, y1 + .15, z."""
    chimney(st, x, z, y0, y1, w=w); g = box(w, y1 - y0 + .08, w).move(x + .015, (y0 + y1) / 2 + .04, z); keep(st, "geo", no_floor(g), "brick", .10)


def finial(st, at, h, mat="brass"):
    st.both(lambda d: lathe([(.045, -.06), (.018, h * .45), (.0, h)] if not d else fillet([(.05, -.06), (.03, .02), (.055, h * .22), (.055, h * .30), (.02, h * .42), (.012, h * .8), (.0, h)], .01, 4), HI(d, 24, 4)).move(*at), mat, cage=.04, dens=.8)


# ------------------------------------------------------------------ houses. Front +z

def town_lean(st):
    """House 0: three storeys that lean to and fro under a tall crooked hat."""
    R = [(-.15, 1.50, 1.40, 0, 0), (1.14, 1.44, 1.34, .02, 0), (1.22, 1.70, 1.58, .03, .02), (2.44, 1.66, 1.54, .0, .02), (2.441, 1.24, 1.16, -.06, -.02), (3.38, 1.20, 1.12, -.12, -.04)]; body(st, R, WALL(st), far=(0, 2, 3, 5))
    st.hi(join(*[soft_box(.10, .20, .16, .02, True, 3, .04, .01).move(x, 1.14, .74) for x in (-.6, -.2, .24, .64)]), "beam")
    roof(st, 2.42, 1.66, 1.54, (0, .02), 2.76, 1.20, 1.12, (-.06, -.02), "tileblue", cap=False)
    c = roof(st, 3.36, 1.20, 1.12, (-.12, -.04), 4.92, .10, .08, (.16, -.10), "tileblue", over=.16); finial(st, (.16, 4.92, -.10), .26)
    door(st, spot(R, 0, -.30, .06), .46, .82, "doorteal"); sconce(st, spot(R, 0, 0, 0), .06, .86); pane(st, spot(R, 0, .40, .36), .30, .42, behind="plant")
    for u, k in ((-.42, "cat"), (.42, None)): pane(st, spot(R, 0, u, 1.58), .34, .50, behind=k, shutters="shutgreen")
    pane(st, spot(R, 0, -.26, 2.82), .26, .40, behind="lamp"); pane(st, spot(R, 0, .24, 2.82), .26, .40)
    pane(st, spot(R, 1, -.32, .36), .30, .40); pane(st, spot(R, 1, .30, .36), .30, .40, behind="bottle"); [pane(st, spot(R, 1, u, 1.58), .32, .48, behind=k, shutters="shutgreen" if u else None) for u, k in ((-.44, None), (.42, "plant"))]; pane(st, spot(R, 1, .0, 2.82), .30, .40)
    pane(st, spot(R, 3, -.30, .36), .30, .40, behind="lamp"); pane(st, spot(R, 3, .34, .36), .30, .40); [pane(st, spot(R, 3, u, 1.58), .32, .48, behind=k, shutters="shutgreen" if u else None) for u, k in ((-.42, "bottle"), (.42, None))]; pane(st, spot(R, 3, 0, 2.82), .30, .40, behind="cat")
    pane(st, spot(R, 2, 0, .36), .36, .44); [pane(st, spot(R, 2, u, 1.58), .32, .48) for u in (-.40, .40)]; pane(st, spot(R, 2, 0, 2.82), .30, .40)
    dormer(st, (-.06, 3.56, .36), .40, .46, WALL(st), "tileblue"); stack(st, .52, -.22, 2.6, 4.26, .36)


def dormer(st, at, w, h, wall, tile, deep=.46):
    """A small lit window in the roof. at: the foot of its front."""
    x, y, z = at; k = count(st); before = len(REG.get(st.current, [])); st.hi(soft_box(w, h + .1, deep, .03, True, 3, .04, .01).move(x, y + h / 2 - .05, z - deep / 2), wall); b = box(w, h + .1, deep).move(x, y + h / 2 - .05, z - deep / 2); st.lo(Geo(b.v, [q for q in b.f if not all(b.v[i][2] < z - deep * .9 for i in q)], []), wall, cage=.03, dens=.7, hard=30)
    saddle(st, x - w / 2, x + w / 2, x, z - deep, z + .07, y + h * .82, y + h * 1.42, tile, over=.07, size=.12); st.hi(prism([(-w * .48, h * .8), (w * .48, h * .8), (0, h * 1.33)], .03).move(x, y, z - .015), wall); st.lo(_flat([(-w * .5, h * .8), (w * .5, h * .8), (0, h * 1.36)], .0).move(x, y, z), wall, cage=.03, dens=.7)
    pane(st, lambda g: g.move(x, y + .06, z), w * .56, h * .74, sill=False)
    del REG[st.current][before:]
    for p in st.los[k[1]:]: p.stays = False
    alone(st, (0, 9, 0), *k)          # else its shape would smear over the roof, near and far


def town_steps(st):
    """House 1: a step gable to the street, and a stair on the outside up to the second door."""
    R = [(-.15, 1.74, 1.56, 0, 0), (2.02, 1.66, 1.50, 0, 0)]; body(st, R, WALL(st))
    W, n = 1.78, 5; pts = []
    for i in range(n): x = W / 2 * (1 - i / n) - .0; y = 1.86 + .30 * (i + 1); pts += [(x, y - .30), (x, y)]
    o = pts + [(-x, y) for x, y in pts[::-1]]
    def gable(z):
        g = prism(o, .17).move(0, 0, z); st.hi((lambda h: push(h, fbm(h.v, 2, 3, 3) * .012))(_fine(bevel(g, .015, 2, 30), .06)), WALL(st)); st.lo(flat_sides(no_floor(g)), WALL(st), cage=.055, dens=.75)
        st.hi(join(*[soft_box(W / 2 / n + .06, .055, .25, .012, True, 3, .05, .008).move(s * (W / 2 * (1 - (i + .5) / n)), 1.86 + .30 * (i + 1) + .02, z) for i in range(n - 1) for s in (-1, 1)], soft_box(W / n + .06, .055, .25, .012, True, 3, .05, .008).move(0, 1.86 + 1.52, z)), TRIM(st))
    for z in (.81, -.81): q = Geo([(-.89, 1.86, z), (.89, 1.86, z), (.89, 2.16, z), (.17, 3.38, z), (-.17, 3.38, z), (-.89, 2.16, z)], [(0, 1, 2, 3, 4, 5)], []); keep(st, "geo", q if z > 0 else q.flip(), WALL(st), .12)
    gable(.72); gable(-.72); saddle(st, -.83, .83, 0, -.66, .66, 1.96, 3.18, "tileember"); finial(st, (0, 3.38, .72), .30)
    door(st, spot(R, 0, .40, .06), .50, .86, "doorplum"); sconce(st, spot(R, 0, 0, 0), .02, .90); pane(st, spot(R, 0, -.42, .34), .38, .46, "flat", behind="bottle")
    f = lambda x, y: (lambda g: g.move(x, y, .805)); [pane(st, spot(R, 0, u, 1.26), .34, .50, behind=k) for u, k in ((0, "plant"),)]; [pane(st, spot(R, 0, s_ * .69, 1.26), .22, .50) for s_ in (-1, 1)]
    pane(st, f(-.26, 2.06), .26, .40, behind="cat"); pane(st, f(.26, 2.06), .26, .40); pane(st, f(0, 2.66), .28, .28, "round", sill=False)
    b = lambda x, y: (lambda g: g.rot("y", 180).move(x, y, -.805)); pane(st, spot(R, 2, -.45, .36), .34, .44); pane(st, spot(R, 2, .45, .36), .34, .44, behind="plant"); [pane(st, spot(R, 2, u, 1.26), .32, .48) for u in (-.45, .45)]; pane(st, b(0, 2.10), .34, .46)
    for u, k in ((-.42, "plant"), (.08, None), (.52, "bottle")): pane(st, spot(R, 3, u, 1.22), .30, .46, behind=k, shutters=None)
    pane(st, spot(R, 3, -.30, .34), .34, .44, "flat"); pane(st, spot(R, 3, .34, .34), .34, .44, "flat", behind="lamp")
    # The stair on the right side: from the street in front up to a door at the back.
    N, up, run = 7, 1.02, 1.02; S = [(0, -.15)] + [q for i in range(N) for q in ((run * i / N, up * (i + 1) / N), (run * (i + 1) / N, up * (i + 1) / N))] + [(run + .46, up), (run + .46, -.15)]; at = lambda g: g.rot("y", 90).move(1.09, 0, .80)
    st.lo(at((lambda g: Geo(g.v, [q for q in g.f if g.v[list(q), 1].max() > -.1], []))(prism(S[::-1], .52))), "cobble", cage=.05, dens=.7, hard=30); st.hi(at(join(*[soft_box(run / N + .03 if i < N - 1 else run / N + .48, .10, .56, .018, True, 3, .05, .012, i).move(run * (i + .5) / N + (0 if i < N - 1 else .23), up * (i + 1) / N - .045, 0) for i in range(N)], push(_fine(bevel(prism(S[::-1], .48), .02, 2, 30), .06), .0))), "cobble")
    pane(st, spot(R, 1, .48, 1.06), .36, .72, behind=None, sill=False); pane(st, spot(R, 1, -.30, 1.26), .32, .48, behind="cat"); sconce(st, spot(R, 1, 0, 0), .16, 1.62)
    stack(st, -.52, -.30, 2.1, 3.62, .38)


def town_corner(st):
    """House 2: a round corner tower with a bell roof, and a low house that leans on it."""
    c = (.62, .10); T = [(-.15, .80), (.10, .76), (2.70, .72), (2.84, .90), (3.62, .87)]; tower(st, T, c, WALL(st)); R = [(-.15, 1.56, 1.36, -.66, -.02), (2.06, 1.52, 1.32, -.68, -.02)]; body(st, R, WALL(st))
    at = lambda turn, y: (lambda g: g.move(0, y, float(np.interp(y, [q[0] for q in T], [q[1] for q in T]))).rot("y", turn).move(c[0], 0, c[1]))
    roof(st, 3.60, 1.76, 1.76, c, 5.30, .06, .06, (c[0] + .10, c[1] - .04), "tileplum", over=.16, sides=8, size=.17); finial(st, (c[0] + .10, 5.28, c[1] - .04), .34)
    roof(st, 2.04, 1.52, 1.32, (-.68, -.02), 3.12, .62, .06, (-.56, -.02), "tileplum", over=.12); stack(st, -1.12, -.30, 2.1, 3.42, .36)
    door(st, at(0, .06), .44, .84, "doorteal"); sconce(st, at(0, 0), .36, .96)
    for turn, k in ((0, "lamp"), (45, None), (-45, "cat"), (90, None), (135, "plant"), (180, None)): pane(st, at(turn, 1.42), .28, .46, behind=k, far=turn in (0, 45, -45, 90))
    for turn, k in ((0, None), (45, "bottle"), (-45, None), (90, "cat"), (-90, None), (135, None), (180, "lamp"), (-135, None)): pane(st, at(turn, 2.98), .36, .48, behind=k, far=abs(turn) < 100, sill=False)
    pane(st, spot(R, 0, -.18, .34), .32, .42, "flat", behind="plant"); [pane(st, spot(R, 0, u, 1.24), .32, .46, behind=k) for u, k in ((-.40, None), (.12, "cat"))]
    for u, k in ((-.32, None), (.32, "lamp")): pane(st, spot(R, 3, u, .36), .30, .42, "flat", behind=k); pane(st, spot(R, 3, u, 1.24), .30, .46, shutters="shutgreen")
    for u, k in ((-.40, None), (.30, "bottle")): pane(st, spot(R, 2, u, .36), .30, .42, "flat", behind=k, far=False); pane(st, spot(R, 2, u, 1.24), .30, .46, far=False)


def town_arch(st):
    """House 3: a wide house over a passage, with a second small house on its roof."""
    X, W0, H0, D0, r, top = .42, 1.18, 1.36, 1.34, .46, 1.12          # middle of the passage, half width, height, depth
    def ring(d, k):
        n = HI(d, 40, 6); a = np.linspace(0, math.pi, n + 1); q = np.stack([np.cos(a), np.sin(a)], 1); m = np.maximum(np.maximum(q[:, 0] / (W0 - X), -q[:, 0] / (W0 + X)), q[:, 1] / (H0 - top + r)); far = q / m[:, None] + [X, top - r]
        return np.concatenate([[(X - r, -.15), (X + r, -.15)], q * r + [X, top - r]]) if not k else np.concatenate([[(-W0, -.15), (W0, -.15)], far])
    def foot(d):
        a, b = ring(d, 0), ring(d, 1); n = len(a); out = []
        for z in (D0 / 2, -D0 / 2): g = Geo([(x, y, z) for x, y in np.concatenate([a, b])], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(1, n)], []); g = g if normals(g)[3][2] * z > 0 else g.flip(); out.append(g)
        for s in (1, -1): g = Geo([(s * W0, -.15, D0 / 2), (s * W0, -.15, -D0 / 2), (s * W0, H0, -D0 / 2), (s * W0, H0, D0 / 2)], [(0, 1, 2, 3)], []); out.append(g if normals(g)[0][0] * s > 0 else g.flip())
        t = Geo([(x, y, z) for z in (D0 / 2, -D0 / 2) for x, y in a], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(1, n)], []); out.append(t if normals(t)[1][0] < 0 else t.flip()); g = join(*out)
        if d: g = _fine(g, .06); g = push(g, fbm(g.v, 1.6, 3, 4) * .012)
        return g
    st.both(foot, WALL(st), cage=.07, dens=.78, hard=30); b = box(2 * W0, H0 + .15, D0).move(0, H0 / 2 - .075, 0); keep(st, "geo", Geo(b.v, [q for q in b.f if abs(np.mean([b.v[i][1] for i in q]) - (H0 / 2 - .075)) < .3], []), WALL(st), .12)
    for z in (D0 / 2, -D0 / 2): st.hi((lambda g: g.move(X, 0, z) if z > 0 else g.rot("y", 180).move(X, 0, z))(frame_ring([(-r, -.15), (r, -.15)] + [(r * math.cos(t), top - r + r * math.sin(t)) for t in np.linspace(0, math.pi, 30)], .10, .055, -.02, True, .015)), TRIM(st))
    R = [(1.30, 2.40, 1.38, 0, 0), (1.42, 2.56, 1.54, 0, .02), (2.68, 2.50, 1.48, 0, .02)]; body(st, R, WALL(st), far=(1, 2)); st.hi(join(*[soft_box(.10, .18, .16, .02, True, 3, .04, .01).move(x, 1.32, .74) for x in np.linspace(-1.1, 1.1, 7)]), "beam")
    roof(st, 2.66, 2.50, 1.48, (0, .02), 3.80, 1.20, .06, (0, -.02), "tileember", over=.14)
    U = [(2.70, 1.02, .98, -.62, .06), (3.98, .98, .94, -.66, .06)]; body(st, U, WALL(st)); roof(st, 3.96, .98, .94, (-.66, .06), 5.16, .06, .06, (-.56, .0), "tileember", over=.13); finial(st, (-.56, 5.14, .0), .26); stack(st, .86, -.22, 2.9, 4.26, .38); dormer(st, (.42, 2.92, .62), .44, .46, WALL(st), "tileember")
    door(st, (lambda g: g.move(-.72, .06, D0 / 2)), .46, .84, "doorplum"); sconce(st, (lambda g: g.move(0, 0, D0 / 2)), -.20, .92); lantern(st, (X, .72, .10), 1.05); lit(WALL(st), (X, .9, .5), .60); lit(WALL(st), (X, .9, -.5), .60)
    for u, k in ((-.92, None), (-.36, "cat"), (.26, None), (.86, "plant")): pane(st, spot(R, 0, u, 1.72), .34, .52, behind=k)
    for u, k in ((-.86, "lamp"), (-.28, None), (.30, None), (.88, "bottle")): pane(st, spot(R, 2, u, 1.72), .32, .50, behind=k, far=abs(u) < .5)
    for s, k in ((1, "cat"), (3, "plant")): [pane(st, spot(R, s, u, 1.72), .30, .50, behind=k if u > 0 else None) for u in (-.34, .34)]
    pane(st, spot(U, 0, -.0, 3.18), .34, .50, behind="lamp"); [pane(st, spot(U, s, 0, 3.18), .30, .48, far=s != 2) for s in (1, 2, 3)]; pane(st, (lambda g: g.rot("y", -90).move(-W0, .36, 0)), .34, .44, "flat", behind="bottle"); pane(st, (lambda g: g.rot("y", 180).move(-.66, .36, -D0 / 2)), .36, .44, "flat", far=False)


def far_house(st, name):
    """The same house in under 120 triangles, baked from the same detailed form."""
    st.model(name + "far", st.place[name]); panes = []
    for what, a, *more in REG[name]:
        if what == "pane": panes.append(a); continue
        if what == "geo": st.lo(a, more[0], cage=more[1], dens=.38, hard=40); continue
        o = [outline(w, dd, 0, 1)[[1, 3, 5, 7]] + [ox, oz] for y, w, dd, ox, oz in a]; v = np.concatenate([np.stack([q[:, 0], np.full(4, r_[0]), q[:, 1]], 1) for q, r_ in zip(o, a)]); g = Geo(v, [(j * 4 + i, j * 4 + (i + 1) % 4, (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i) for j in range(len(a) - 1) for i in range(4)], []); k = [i for i, q in enumerate(g.f) if np.mean([v[p_][2] for p_ in q]) > a[0][4] + .1]
        st.lo(g if normals(g)[g.f[k[0]][0]][2] > 0 else g.flip(), more[0], cage=.13, dens=.42, hard=30)
    used = sum(p.geo.tris() for p in st.los if p.model == name + "far"); room = max(0, (118 - used) // 2); st.lo(join(*panes[:room]), "pane", cage=.05, dens=.62)


def ruin(st, k):
    """What the fire leaves of a house: the walls, a black floor open to the sky, and a few black beams."""
    F = [[(-.12, 3.22, -.04, 1.12, 1.04)], [(0, 1.98, 0, 1.56, 1.40)], [(.62, 3.46, .10, 1.62, 1.62), (-.68, 1.90, -.02, 1.44, 1.24)], [(0, 2.52, .02, 2.42, 1.40), (-.66, 3.82, .06, .90, .86)]][k]; q = np.random.RandomState(70 + k)
    for x, y, z, w, d in F:
        h = _fine(box(w, .06, d), .05); st.hi(push(h, fbm(h.v, 4, 3, k) * .04).move(x, y, z), "char"); g = Geo([(x - w / 2, y + .03, z + d / 2), (x + w / 2, y + .03, z + d / 2), (x + w / 2, y + .03, z - d / 2), (x - w / 2, y + .03, z - d / 2)], [(0, 1, 2, 3)], []); st.lo(g if normals(g)[0][1] > 0 else g.flip(), "char", cage=.10, dens=.35)
        for s, t in ((-1, -1), (1, -1), (1, 1), (-1, .2)):
            a = np.array([x + s * w * .40, y, z + t * d * .40]); b = np.array([x + s * w * .10 + q.uniform(-.1, .1), y + min(1.0, w * .75) * q.uniform(.45, 1), z + t * d * .08]); st.hi(sweep(spline([a, (a + b) / 2 + q.uniform(-.05, .05, 3), b], 20), np.linspace(.055, .025, 20), 12, up=(1, 0, .1)), "char"); st.lo(sweep([a, b], [.058, .028], 4, up=(1, 0, .1), caps=False), "char", cage=.05, dens=.4)


def clocktower(st):
    """The clock tower, 9.4 m. Bones: hour and minute, they turn around z (front and back show the same hands)."""
    R = [(-.15, 2.06, 2.06, 0, 0), (.50, 1.92, 1.92, 0, 0), (1.92, 1.80, 1.80, 0, 0), (2.02, 1.98, 1.98, 0, 0), (2.16, 1.98, 1.98, 0, 0), (2.17, 1.62, 1.62, 0, 0), (5.16, 1.48, 1.48, 0, 0), (5.34, 1.92, 1.92, 0, 0), (7.06, 1.88, 1.88, 0, 0)]; body(st, R, WALL(st), dens=.62, c=.09); roof(st, 7.04, 1.88, 1.88, (0, 0), 9.20, .06, .06, (.10, -.06), "tileblue", over=.20, size=.19); finial(st, (.10, 9.18, -.06), .50)
    st.hi(join(*[soft_box(2.06, .07, 2.06, .02, True, 3, .06, .01).move(0, y, 0) for y in (2.09, 5.42, 7.0)]), TRIM(st))
    door(st, spot(R, 0, 0, .06), .66, 1.16, "doorteal"); sconce(st, spot(R, 0, 0, 0), .52, 1.24); sconce(st, spot(R, 0, 0, 0), -.52, 1.24)
    for s in range(4): [pane(st, spot(R, s, 0, y), .32, .56, behind=k if s % 2 else None) for y, k in ((2.62, "cat"), (3.52, "lamp"), (4.36, None))]
    for s in (1, 3): pane(st, spot(R, s, 0, 5.78), .72, .72, "round", sill=False)
    c = np.array([0, 6.18, 0]); Z = .955
    for s in (1, -1):
        p = lambda g: g.rot("y", 0 if s > 0 else 180).move(*c); st.lo(p(lathe([(.70, Z + .03), (0, Z + .03)], 16).rot("x", 90)), "dial", cage=.05, dens=1.3); st.hi(p(lathe([(.70, Z + .02), (0, Z + .02)], 90).rot("x", 90)), "dial"); st.hi(p(lathe(fillet([(.70, Z - .04), (.70, Z + .06), (.80, Z + .06), (.82, Z - .04)], .02, 3), 90).rot("x", 90)), "brass"); st.lo(p(lathe([(.68, Z + .05), (.82, Z + .05), (.84, Z - .05)][::-1], 16).rot("x", 90)), "brass", cage=.04, dens=.8)
        st.hi(p(join(*[bevel(box(.05 if i % 3 else .08, .11 if i % 3 else .17, .010), .003, 1).move(0, .56, Z + .026).rot("z", 30 * i) for i in range(12)])), "ink"); lit(WALL(st), c + [0, 0, s * .95], .95)
    st.bone("hour", c); st.bone("minute", c)
    for n, L, w, z in (("hour", .36, .060, Z + .055), ("minute", .56, .042, Z + .075)): first = count(st); st.both(lambda d: join(*[prism([(-w * .6, -.10), (w * .6, -.10), (w, L * .7), (0, L), (-w, L * .7)], .014).move(0, 0, s * z) for s in (1, -1)]).move(*c), "ink", bone=n, cage=.01, dens=.8); alone(st, (0, 6 if n == "hour" else 12, 0), *first)
    for x in (-1, 1):
        for z in (-1, 1): st.both(lambda d: lathe([(.15, 7.05), (.13, 7.40), (0, 7.86)] if not d else fillet([(.15, 7.0), (.15, 7.12), (.12, 7.16), (.12, 7.36), (.17, 7.40), (.02, 7.80), (0, 7.88)], .01, 3), HI(d, 30, 4), start=45).move(x * .92, 0, z * .92), "trim", cage=.05, dens=.6)


# ------------------------------------------------------------------ between the houses

def stairs(st):
    """Street steps up to a higher street: 1.5 m wide, 1.6 m up, from the origin back along -z (2.6 m)."""
    N, up, run = 9, 1.6, 2.2; S = [(0, -.15)] + [q for i in range(N) for q in ((run * i / N, up * (i + 1) / N), (run * (i + 1) / N, up * (i + 1) / N))] + [(run + .4, up), (run + .4, -.15)]; at = lambda g: g.rot("y", 90)
    lo = prism(S[::-1], 1.5); st.lo(at(Geo(lo.v, [q for q in lo.f[2:] if lo.v[list(q), 1].max() > -.1], [])), "cobble", cage=.05, dens=.8, hard=30); st.hi(at(join(*[soft_box(run / N + .03 if i < N - 1 else run / N + .43, .10, 1.5, .018, True, 3, .06, .014, i).move(run * (i + .5) / N + (0 if i < N - 1 else .2), up * (i + 1) / N - .045, 0) for i in range(N)], _fine(prism(S[::-1], 1.46), .07))), "cobble")
    for s in (-1, 1):
        o = [(-.14, -.15), (run + .4, -.15), (run + .4, up + .34), (run - .05, up + .34), (-.14, .40)]; st.both(lambda d: at((lambda g: push(_fine(bevel(g, .03, 3, 30), .06), .0) if d else flat_sides(no_floor(g)))(prism(o, .22)).move(0, 0, s * .84)), "cobble", cage=.04, dens=.7); st.both(lambda d: soft_box(.32, .34, .32, .04, d, 4, .03, .015).move(s * .84, .56, .02) if d else no_floor(box(.32, .34, .32)).move(s * .84, .56, .02), "trim", cage=.04, dens=.7); lantern(st, (s * .84, .75, .02), .9)


def skybridge(st):
    """A foot bridge between two houses: 3.4 m from (-1.7, 0, 0) to (1.7, 0, 0), 0.8 m wide. Stretch it in x."""
    P = [(-.40, .0), (-.40, .36), (-.30, .36), (-.30, .04), (.30, .04), (.30, .36), (.40, .36), (.40, .0), (.28, -.16), (-.28, -.16)]
    def deck(d, n=6, pr=P):
        n = HI(d, 70, n); m = len(pr); v = [(x, .42 * (1 - (x / 1.7) ** 2) + y - (.20 * (abs(x) / 1.7) ** 3 if y < -.1 else 0), z) for x in np.linspace(-1.7, 1.7, n + 1) for z, y in pr]; g = Geo(v, [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)], []); g = g if normals(g)[(n // 2) * m + 4][1] > 0 else g.flip()
        return push(_fine(g, .05), 0) if d else g
    h = deck(True); st.hi(push(h, fbm(h.v, 2, 3, 3) * .018 - .02 * (np.abs(np.sin(h.v[:, 0] * 9)) < .12)), "cobble", hard=30); st.lo(deck(False), "cobble", cage=.05, dens=.8, hard=30)
    st.hi(join(*[soft_box(.33, .06, .16, .015, True, 3, .05, .01).rot("z", -math.degrees(math.atan(.84 * x / 1.7 ** 2))).move(x, .42 * (1 - (x / 1.7) ** 2) + .365, s * .35) for x in np.linspace(-1.5, 1.5, 11) for s in (-1, 1)]), "trim")
    for s in (-1, 1): st.both(lambda d: soft_box(.18, .16, .18, .02, d, 3, .04, .01).move(0, .86, s * .35) if d else box(.18, .16, .18).move(0, .86, s * .35), "trim", cage=.03, dens=.7); lantern(st, (0, .95, s * .35), 1.0)
    st.model("skybridgefar", st.place["skybridge"]); st.lo(deck(False, 4, [(-.38, .34), (.38, .34), (.30, -.14), (-.30, -.14)]), "cobble", cage=.30, dens=.40, hard=30); [st.lo(ball(.15, 5, 3, 1.3).move(0, 1.08, s * .35), "lampglow", cage=.06, dens=.4) for s in (-1, 1)]


# ------------------------------------------------------------------ the hiding place

BAY = {"town0": (.03, 1.22, .81), "town1": (0, 1.06, .77), "town2": (-.66, .80, .66), "town3": (-.62, 1.42, .77)}          # where the bay window hangs: middle of its foot, on the wall


def bay(st):
    """One big bay window. Origin: the middle of its foot on the wall. The curtains are models of their own."""
    W, H, Z, w, h, y = 1.12, 1.10, .46, .80, .86, .13
    def ring(d, k):          # the front with its round opening. k 0: the opening, 1: the outer edge
        n = HI(d, 48, 8); a = np.linspace(0, math.pi, n + 1); r = w / 2 + HI(d, .02, 0); q = np.stack([np.cos(a), np.sin(a)], 1); m = np.maximum(np.abs(q[:, 0]) / (W / 2), q[:, 1] / (H - y - h + r)); far = q / m[:, None] + [0, y + h - r]
        return np.concatenate([[(-r, y), (r, y)], q * r + [0, y + h - r]]) if not k else np.concatenate([[(-W / 2, 0), (W / 2, 0)], far])
    def front(d):
        a, b = ring(d, 0), ring(d, 1); n = len(a); v = [(x, yy, Z) for x, yy in np.concatenate([a, b])] + [(x, yy, Z - .07) for x, yy in a] + [(x, yy, Z) for x, yy in a]
        g = Geo(v, [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [(3 * n + i, 3 * n + (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i) for i in range(n)], []); return g if normals(g)[3][2] > 0 else g.flip()
    st.hi(front(True), "baywall"); st.lo(front(False), "baywall", cage=.06, dens=1.7, hard=40)
    side = lambda d: join(*[(lambda g: g if normals(g)[0][0] * s > 0 else g.flip())(Geo([(s * W / 2, 0, 0), (s * W / 2, 0, Z), (s * W / 2, H, Z), (s * W / 2, H, 0)], [(0, 1, 2, 3)], [])) for s in (1, -1)]); st.hi(side(True), "baywall"); st.lo(side(False), "baywall", cage=.05, dens=.8)
    st.hi(frame_ring(arch(w, h, 40), .075, .055, -.05, True, .02).move(0, y, Z), "trim"); st.hi(join(*[bevel(box(.07, H, .035), .01, 2).move(s * (W / 2 - .035), H / 2, Z + .01) for s in (-1, 1)], *[bevel(box(.035, H * .92, .07), .01, 2).move(s * (W / 2 + .01), H / 2, Z * k) for s in (-1, 1) for k in (.2, .85)]), "beam")
    st.both(lambda d: soft_box(W + .16, .075, .20, .018, d, 3, .04, .008).move(0, y - .045, Z + .05) if d else box(W + .16, .075, .20).move(0, y - .045, Z + .05), "trim", cage=.03, dens=.9, hard=30)
    for a in np.linspace(0, math.pi, 7): lit("baywall", (math.cos(a) * w * .52, y + h - w / 2 + math.sin(a) * w * .52, Z), .17)
    for t in (.1, .35): [lit("baywall", (s * w * .52, y + t, Z), .17) for s in (-1, 1)]
    # The foot: a hollow curve back to the wall.
    P = [(0, Z), (-.12, Z * .82), (-.26, Z * .42), (-.40, .06)]
    def foot(d):
        p = spline(P, 24) if d else np.array(P); k = len(p); x = W / 2 * (1 - .55 * ((-p[:, 0]) / .40) ** 1.5); v = [(-x[i], p[i][0], p[i][1]) for i in range(k)] + [(x[i], p[i][0], p[i][1]) for i in range(k)] + [(-x[i], p[i][0], 0) for i in range(k)] + [(x[i], p[i][0], 0) for i in range(k)]
        f = [q for i in range(k - 1) for q in ((i, i + 1, k + i + 1, k + i), (2 * k + i, 2 * k + i + 1, i + 1, i), (k + i, k + i + 1, 3 * k + i + 1, 3 * k + i))]; g = Geo(v, f, []); return g if normals(g)[0][2] > 0 else g.flip()
    st.both(foot, "beam", cage=.04, dens=.7)
    # The room: warm paper, a shelf, a picture.
    r = [(-W / 2 + .05, .06), (W / 2 - .05, .06), (W / 2 - .05, H - .03), (-W / 2 + .05, H - .03)]; v = [(x, yy, .055) for x, yy in r] + [(x, yy, Z - .055) for x, yy in r]; room = Geo(v, [(0, 1, 2, 3)] + [(4 + i, 4 + (i + 1) % 4, (i + 1) % 4, i) for i in range(4)], []); room = room if normals(room)[0][2] > 0 else room.flip()
    first = count(st); st.hi(room, "room"); st.hi(join(bevel(box(.86, .03, .07), .006, 2).move(0, .80, .085), bevel(box(.24, .20, .02), .006, 2).move(-.20, .56, .065)), "beam"); st.hi(join(*[lathe([(.03, 0), (.045, .03), (.035, .09), (.02, .10)], 20).move(x, .815, .085) for x in (-.3, -.18, .1, .24, .33)]), "shutgreen"); st.lo(room, "room", cage=.08, dens=.9, hard=30); alone(st, (0, 0, 6), *first)
    # The hood.
    hood = lambda u, t: np.stack([(u - .5) * (W + .18 + .10 * t), H + .34 - .30 * t - .06 * np.sin(t * 3), .0 + (Z + .16) * np.maximum(t, 0) ** .9], 1); st.hi(tiles(hood, 5, 9, .008, 1.05, thick=.028), "tileblue"); st.both(lambda d: sheet(hood, HI(d, 30, 1), HI(d, 14, 2), .06), "rafter", cage=.055, dens=.9, hard=50)
    for s in (1, -1): g = Geo([(s * W / 2, H - .01, 0), (s * W / 2, H - .01, Z), (s * W / 2, H + .30, 0)], [(0, 1, 2)], []); g = g if normals(g)[0][0] * s > 0 else g.flip(); st.hi(g, "baywall"); st.lo(g, "baywall", cage=.03, dens=.6)


ROD = (.43, .99, .375)          # where the two curtains hang in the bay: x (left one: -x), height, z


def curtain(st, s):
    """One half of the curtain, s: -1 left, 1 right. Origin: the outer end of the rod. Scale it in x to open; tint it red for the fire."""
    w, h = .43, .88
    def cloth(d):
        n, m = HI(d, 90, 6), HI(d, 40, 2); v = []
        for j in range(m + 1):
            for i in range(n + 1): u, t = i / n, j / m; v.append((-s * u * (w + .012), -h * (1 - t), .030 * math.sin(u * 27 + .9 * math.sin(t * 3)) * (1.15 - .5 * t) if d else .014 * (-1) ** i))
        g = Geo(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], []); return g if normals(g)[0][2] > 0 else g.flip()
    st.both(cloth, "curtain", cage=.07, dens=1.3)


def curtain_burned(st, s):
    """The same half with fire behind it: black at the foot, eaten away in uneven bites, with a glowing seam."""
    w, h = .43, .88; q = np.random.RandomState(5 + s); K = np.array([.10, .30, .16, .42, .22, .34, .08]) if s < 0 else np.array([.24, .10, .38, .20, .32, .12, .28])
    def cloth(d):
        n, m = HI(d, 96, 6), HI(d, 60, 2); v = []
        for j in range(m + 1):
            for i in range(n + 1): u, t = i / n, j / m; eaten = np.interp(u * 6, range(7), K) + (.03 * math.sin(i * 1.3) + .02 * math.sin(i * 2.9) if d else 0); v.append((-s * u * (w + .012), -h + eaten * h * (1 - t) + h * t, .030 * math.sin(u * 27 + .9 * math.sin(t * 3)) * (1.15 - .5 * t) if d else .014 * (-1) ** i))
        g = Geo(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], []); return g if normals(g)[0][2] > 0 else g.flip()
    seam = lambda a, b: (lambda u: -h + (np.interp(u * 6, range(7), K) + a) * h)
    h_ = cloth(True); n = 96; low = h_.v[:n + 1]; U = np.abs(h_.v[:, 0]) / (w + .012); over = (h_.v[:, 1] + h) / h - np.interp(U * 6, range(7), K) + .02 * np.sin(U * 40); fc = np.array([over[list(f)].mean() for f in h_.f])
    for a, b, m in ((-9, .035, "ember"), (.035, .17, "scorch"), (.17, 9, "curtain")): st.hi(Geo(h_.v, [f for f, x in zip(h_.f, fc) if a <= x < b], []), m)
    st.lo(cloth(False), "curtain", cage=.09, dens=1.5)


def cat(st):
    """The cat that opens: a night cap, a sleepy look, one paw on the sill. Origin: middle of the foot. 0.78 m tall with the cap."""
    k = .92; b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 4).scale(sx, sy, sz).move(x, y, z)
    P = [b(.24, 0, .17, -.02, 1.08, .95, .60), b(.225, 0, .47, .03, 1.16, .92, .72), b(.095, -.055, .42, .165, 1, .8, .7), b(.095, .055, .42, .165, 1, .8, .7), b(.075, .17, .055, .12, 1, .75, 1), b(.075, -.14, .055, .12, 1, .75, 1)] + [lathe([(.10, 0), (.07, .10), (.012, .19)], 24).scale(1, 1, .5).rot("z", -s * 24).move(s * .155, .60, .02) for s in (-1, 1)]
    h = melt(P, .016, 5); lo = reduce(melt([Geo(p.v, p.f) for p in P], .035, 3), 290); h = push(h, noise(h.v * [1, .45, 1], 16, 3) * .006); first = count(st)
    face(st, h, Geo(lo.v, [q for q in lo.f if lo.v[list(q), 1].max() > .02], []), "fur", (.24, .33, .60, .05), .045)
    for s in (-1, 1):
        st.hi(ball(.058, 30, 16).scale(1.05, 1.05, .42).move(s * .088, .505, .176), "eyewhite"); st.hi(ball(.027, 24, 12).scale(.8, 1.15, .5).move(s * .078, .490, .195), "ink"); st.hi((lambda g: Geo(g.v, [q for q in g.f if g.v[list(q), 1].mean() > .008], []))(ball(.064, 40, 24)).scale(1.08, 1.05, .50).rot("z", -s * 5).move(s * .088, .505, .176), "fur")          # half shut
        for i in (-1, 0, 1): st.hi(sweep([(s * .07, .415 + .012 * i, .235), (s * .17, .425 + .035 * i, .222)], [.0045, .002], 6, up=(0, 1, 0)), "ink")
    st.hi(prism([(-.028, .015), (0, -.018), (.028, .015)], .02).move(0, .452, .232), "nose"); st.hi(join(*[sweep(spline([(0, .435, .235), (s * .022, .415, .240), (s * .055, .418, .236)], 14), .0045, 8, up=(0, 0, 1)) for s in (-1, 1)]), "ink"); alone(st, (0, 4, 0), *first)
    first = count(st); path = [(0, .605, .0), (.01, .69, -.01), (.07, .775, -.02), (.17, .80, .0), (.235, .72, .03)]; st.both(lambda d: sweep(spline(path, HI(d, 60, 6)), np.interp(np.linspace(0, 1, HI(d, 60, 6)), [0, .15, .6, 1], [.185, .165, .080, .025]), HI(d, 40, 7), up=(0, 0, 1), caps=False), "cap", cage=.03, dens=1.7)
    st.both(lambda d: (lambda g: push(g, noise(g.v, 30, 2) * .010) if d else g)(ball(.052, HI(d, 40, 6), HI(d, 24, 4))).move(.24, .68, .035), "capwool", cage=.03, dens=1.0); st.both(lambda d: lathe(fillet([(.180, -.030), (.216, -.027), (.219, .027), (.180, .032)], .012, HI(d, 3, 0)), HI(d, 60, 9)).scale(1, 1, .92).move(0, .612, .005), "capwool", cage=.03, dens=1.0); alone(st, (0, 7, 0), *first)


def face(st, h, lo, mat, box_, cage, dens=(4.6, 1.5)):
    """The skin of somebody in the window. What lies in box_ (x half, y0, y1, z0) is the face and gets three times the texture."""
    st.hi(h, mat); x, y0, y1, z0 = box_; C = np.array([lo.v[list(q)].mean(0) for q in lo.f]); f = (np.abs(C[:, 0]) < x) & (C[:, 1] > y0) & (C[:, 1] < y1) & (C[:, 2] > z0)
    for w, d in ((True, dens[0]), (False, dens[1])): st.lo(Geo(lo.v, [q for q, i in zip(lo.f, f) if i == w], []), mat, cage=cage, dens=d)


def eyes(st, x, y, z, r, white="eyewhite", lids=None, look=(0, 0), tilt=0):
    for s in (-1, 1):
        st.hi(ball(r, 30, 16).scale(1.05, 1.05, .5).move(s * x, y, z), white); st.hi(ball(r * .56, 24, 12).scale(.9, 1.1, .5).move(s * x + look[0], y + look[1], z + r * .34), "ink"); st.hi(ball(r * .18, 12, 8).move(s * x + look[0] + r * .2, y + look[1] + r * .25, z + r * .60), "foam")
        if lids: st.hi((lambda g: Geo(g.v, [q for q in g.f if g.v[list(q), 1].mean() > r * .12], []))(ball(r * 1.12, 40, 24)).scale(1.08, 1.05, .56).rot("z", s * tilt).move(s * x, y, z), lids)


def froth(st, at, seed, tris, dens=1.3, r=1.0):
    """Foam: many bubbles melted into one cloud. at: list of (x, y, z, radius)."""
    q = np.random.RandomState(seed); big = [ico(k, 3).move(x, y, z) for x, y, z, k in at]; small = []
    for x, y, z, k in at:
        for _ in range(9): n = q.normal(size=3); n = n / np.linalg.norm(n); small.append(ico(k * q.uniform(.22, .40), 2).move(*(np.array([x, y, z]) + n * k * .86)))
    st.hi(melt(big + small, .009, 2), "foam"); st.lo(reduce(melt([Geo(g.v * 1, g.f) for g in big], .025, 2), tris), "foam", cage=.055, dens=dens)


def bather(st):
    """The hippo in the bath: foam up to the neck, foam on its head, a brush. Origin: middle of the foot. 0.80 m tall."""
    b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 4).scale(sx, sy, sz).move(x, y, z)
    P = [b(.19, 0, .50, -.02, 1.08, 1, .78), b(.165, 0, .385, .085, 1.36, .80, .80), b(.21, 0, .22, -.02, 1.1, .9, .62), b(.05, .175, .64, -.04, 1, 1.1, .7), b(.05, -.175, .64, -.04, 1, 1.1, .7), b(.045, .075, .455, .165, 1, .7, .7), b(.045, -.075, .455, .165, 1, .7, .7)]
    first = count(st); h = melt(P, .013, 5); h = push(h, -.022 * sum(np.exp(-(np.linalg.norm((h.v - [s * .078, .462, .205]) * [1, 1.3, .7], axis=1) / .020) ** 2) for s in (-1, 1)) - .010 * np.exp(-((h.v[:, 1] - .345 - .35 * h.v[:, 0] ** 2 * 4) / .007) ** 2) * (h.v[:, 2] > .08) + fbm(h.v, 9, 3, 2) * .004); lo = reduce(melt([Geo(p.v, p.f) for p in P], .030, 3), 250); lo = Geo(lo.v, [q for q in lo.f if lo.v[list(q), 1].max() > .22], []); face(st, h, lo, "hippo", (.30, .26, .62, .03), .035)
    eyes(st, .085, .560, .112, .040, lids="hippo", look=(.004, .004), tilt=-10); st.hi(join(*[ball(.028, 20, 12).scale(1, .6, .4).move(s * .16, .405, .185) for s in (-1, 1)]), "blush"); alone(st, (0, 4, 0), *first)
    first = count(st); froth(st, [(0, .70, -.02, .085), (.075, .675, .0, .062), (-.07, .67, -.01, .060), (.02, .765, -.02, .052)], 3, 70); froth(st, [(-.27, .22, .04, .085), (-.17, .235, .10, .085), (-.05, .225, .125, .085), (.08, .235, .12, .080), (.19, .225, .09, .085), (.28, .215, .03, .080), (.31, .26, -.02, .055), (-.31, .27, -.01, .055)], 4, 120); alone(st, (0, 7, 0), *first)
    first = count(st); st.both(lambda d: lathe([(.24, 0), (.30, .19), (.335, .20), (.32, .165)] if not d else fillet([(.24, 0), (.27, .05), (.31, .18), (.335, .185), (.335, .21), (.30, .205)], .008, 4), HI(d, 70, 12)).scale(1.10, 1, .52), "copper", cage=.03, dens=1.0); alone(st, (0, 10, 0), *first)
    first = count(st); st.both(lambda d: sweep([(.24, .30, .10), (.31, .44, .10), (.355, .56, .08)], [.020, .016, .018], HI(d, 14, 4), up=(0, 0, 1)), "crate", cage=.02, dens=.9); st.both(lambda d: soft_box(.075, .13, .06, .02, d, 4, .02, .006).rot("z", -20).move(.372, .62, .075) if d else box(.075, .13, .06).rot("z", -20).move(.372, .62, .075), "foam", cage=.02, dens=.9); alone(st, (0, 13, 0), *first)


def baker(st):
    """The walrus that bakes: tall hat, big whiskers, a warm loaf. Origin: middle of the foot. 0.84 m tall."""
    b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 4).scale(sx, sy, sz).move(x, y, z)
    P = [b(.25, 0, .18, -.03, 1.12, 1, .60), b(.20, 0, .44, .0, 1.12, .92, .80), b(.085, .062, .385, .150, 1.1, .85, .8), b(.085, -.062, .385, .150, 1.1, .85, .8), b(.075, .24, .20, .08, .8, 1.2, .8), b(.075, -.24, .20, .08, .8, 1.2, .8)]
    first = count(st); h = melt(P, .013, 5); h = push(h, fbm(h.v, 9, 3, 2) * .005); lo = reduce(melt([Geo(p.v, p.f) for p in P], .030, 3), 250); lo = Geo(lo.v, [q for q in lo.f if lo.v[list(q), 1].max() > .03], []); face(st, h, lo, "walrus", (.22, .29, .56, .05), .045); eyes(st, .078, .492, .132, .034, look=(.0, -.002)); st.hi(ball(.036, 24, 14).scale(1.3, .8, .8).move(0, .432, .215), "ink")
    st.hi(join(*[sweep([(s * (.05 + .035 * j), .392 - .014 * i, .215 - .012 * j), (s * (.12 + .05 * j), .372 - .030 * i, .205 - .02 * j)], [.0055, .002], 6, up=(0, 1, 0)) for s in (-1, 1) for i in range(3) for j in range(2)]), "ink"); st.hi(join(*[sweep([(s * .045, .562, .125), (s * .08, .560, .130), (s * .120, .535, .118)], .010, 8, up=(0, 0, 1)) for s in (-1, 1)]), "ink"); alone(st, (0, 4, 0), *first)
    first = count(st); st.both(lambda d: join(*[sweep([(s * .050, .345, .185), (s * .056, .28, .200), (s * .052, .215, .195)], [.022, .019, .005], HI(d, 14, 4), up=(1, 0, 0)) for s in (-1, 1)]), "tusk", cage=.02, dens=1.4); alone(st, (0, 7, 0), *first)
    first = count(st); st.both(lambda d: (lambda g: push(g, .012 * np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 9) * smoothstep(.64, .70, g.v[:, 1])) if d else g)(lathe([(.150, .565), (.140, .665), (.195, .745), (.150, .83), (0, .845)] if not d else spline([(.150, .565), (.142, .60), (.140, .66), (.185, .70), (.200, .755), (.150, .825), (.06, .845), (.0, .842)], 50), HI(d, 90, 9))).scale(1, 1, .82).move(0, 0, -.01), "chef", cage=.045, dens=1.2); alone(st, (0, 10, 0), *first)
    first = count(st); st.both(lambda d: (lambda g: push(g, -.018 * (np.abs(np.sin(g.v[:, 0] * 26 + g.v[:, 1] * 8)) < .22) * (g.v[:, 1] > .10) + fbm(g.v, 14, 2, 3) * .006) if d else g)(ball(.10, HI(d, 70, 9), HI(d, 40, 5)).rot("z", 90).scale(2.0, .72, .72).move(0, .085, .155)), "loaf", cage=.03, dens=1.3); alone(st, (0, 13, 0), *first)


# ------------------------------------------------------------------ the street

def heap(st, at, r, n, size, mat, seed):
    """A heap of fruit: many balls baked on one low bump."""
    q = np.random.RandomState(seed); hi = []
    for i in range(n): a = i * 2.4; k = math.sqrt((i + .5) / n); hi.append(ball(size * q.uniform(.9, 1.1), 18, 10, .92).rot("z", q.uniform(-30, 30)).move(math.sin(a) * r[0] * k, r[1] * (1 - k ** 2) + size * .2, math.cos(a) * r[2] * k))
    put = lambda g: g.rot("x", at[3]).move(*at[:3]); st.hi(put(join(*hi, lathe([(1.25, -.25), (.95, .10), (.62, .62), (0, .92)], 40).scale(r[0], r[1], r[2]))), mat); st.lo(put(lathe([(1.12, -.02), (.80, .62), (0, 1.22)], 7).scale(r[0], r[1] + size * .6, r[2])), mat, cage=.06, dens=1.1)


def stall(st, far=False):
    """A market stall with its own lamp: fruit in three heaps under a striped cloth. 1.9 m wide, front +z."""
    W, D = 1.80, .86; posts = [(s * W / 2, z, y) for s in (-1, 1) for z, y in ((D / 2 - .04, 1.30), (-D / 2, 1.69))]
    for x, z, y in posts: st.both(lambda d: sweep([(x, -.15, z), (x, y, z)], HI(d, .034, .038), HI(d, 14, 4), up=(1, 0, 0), caps=False), "beam", cage=.03, dens=.6)
    st.hi(join(*[soft_box(W / 9 - .012, .52, .05, .008, True, 3, .05, .006, i).move(-W / 2 + W / 9 * (i + .5), .20, D / 2 - .10) for i in range(9)], soft_box(W + .14, .06, D * .86, .014, True, 3, .06, .008).move(0, .50, -.02), *[soft_box(.05, .52, D * .7, .01, True, 3, .06, .006).move(s * (W / 2 - .02), .20, -.05) for s in (-1, 1)]), "beam")
    st.lo(flat_sides(no_floor(box(W + .02, .63, .74)).move(0, .165, -.01)), "beam", cage=.05, dens=.75); st.lo(box(W + .14, .06, D * .86).move(0, .50, -.02), "beam", cage=.03, dens=.6, hard=30)
    for i, (x, m, n, s) in enumerate(((-.58, "fruitred", 26, .072), (0, "fruitgold", 22, .080), (.58, "fruitgreen", 26, .070))):
        st.hi(join(*[bevel(box(*b), .008, 2).move(*c) for b, c in (((.52, .10, .03), (0, .05, .30)), ((.52, .10, .03), (0, .05, -.30)), ((.03, .10, .60), (.26, .05, 0)), ((.03, .10, .60), (-.26, .05, 0)))]).rot("x", 14).move(x, .56, .02), "crate"); st.lo((lambda g: Geo(g.v, [q for q in g.f if not all(g.v[k][1] < .02 for k in q)], []))(box(.54, .11, .62).move(0, .055, 0)).rot("x", 14).move(x, .56, .02), "crate", cage=.03, dens=.8, hard=30); heap(st, (x, .64, .02, 14), (.22, .13, .27), n, s, m, i)
    def cloth(d):
        n, m = HI(d, 120, 8), HI(d, 50, 2); X = W / 2 + .14; v = []; rows = [(t, 0) for t in np.linspace(0, 1, m + 1)] + [(1, h) for h in np.linspace(0, 1, HI(d, 8, 1) + 1)[1:]]
        for t, h in rows:
            for i in range(n + 1): u = i / n; v.append(((u * 2 - 1) * X, 1.80 - .42 * t - .07 * math.sin(math.pi * t) - .03 * math.sin(math.pi * u) - h * .15 * (.62 + .38 * abs(math.sin(u * math.pi * 4))), -D / 2 - .10 + (D + .30) * t + .03 * h))
        g = Geo(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(len(rows) - 1) for i in range(n)], []); g = g if normals(g)[0][1] > 0 else g.flip(); return join(g, Geo(g.v - [0, .024, .006], [q[::-1] for q in g.f], []))
    first = count(st); st.both(cloth, "awning", cage=.05, dens=.8); alone(st, (0, 5, 0), *first)
    lantern(st, (0, 1.00, .22), 1.05)
    if far: return
    st.model("stallfar", st.place["stall"]); st.lo(no_floor(box(W, .64, D * .74)).move(0, .20, -.06), "beam", cage=.10, dens=.35, hard=30)
    for x, m in ((-.58, "fruitred"), (0, "fruitgold"), (.58, "fruitgreen")): st.lo(lathe([(1.15, -.02), (0, 1.1)], 5).scale(.25, .24, .30).rot("x", 14).move(x, .60, .02), m, cage=.12, dens=.45)
    first = count(st); X = W / 2 + .14; v = [(s * X, y, z) for y, z in ((1.80, -D / 2 - .10), (1.38, D / 2 + .20), (1.25, D / 2 + .23)) for s in (-1, 1)]; g = Geo(v, [(0, 1, 3, 2), (2, 3, 5, 4)], []); g = g if normals(g)[0][1] > 0 else g.flip(); st.lo(join(g, Geo(g.v - [0, .03, .006], [q[::-1] for q in g.f], [])), "awning", cage=.12, dens=.4); alone(st, (0, 5, 0), len(st.his), first[1])
    for x, z, y in posts: st.lo(sweep([(x, .4, z), (x, y, z)], .034, 3, up=(1, 0, 0), caps=False), "beam", cage=.02, dens=.3)
    st.lo(ball(.14, 5, 3, 1.3).move(0, 1.20, .26), "lampglow", cage=.05, dens=.4)


def lantern(st, at, k=1.0):
    """A round paper lamp in an iron cage. at: the foot of the glass."""
    p = lambda g: g.scale(k).move(*at); st.both(lambda d: p(lathe([(.060, 0), (.115, .10), (.095, .21), (.05, .25)] if not d else spline([(.060, 0), (.115, .10), (.095, .21), (.05, .25)], 30), HI(d, 48, 7))), "lampglow", cage=.03, dens=1.1)
    st.both(lambda d: p(lathe(fillet([(.135, .225), (.05, .31), (.0, .35)], .006, HI(d, 3, 0)), HI(d, 40, 7))), "iron", cage=.02, dens=.7); st.hi(p(join(*[sweep(spline([(0, .0, .066), (0, .10, .122), (0, .21, .102), (0, .25, .06)], 16), .0045, 8, up=(1, 0, 0)).rot("y", a) for a in range(0, 360, 72)])), "iron"); st.hi(p(lathe([(.0, -.03), (.07, -.02), (.07, .01), (0, .012)], 30)), "iron")


def lamppost(st, name="lamppost"):
    """A street lamp with two arms. 2.35 m."""
    st.both(lambda d: lathe(fillet([(.17, -.15), (.17, .05), (.10, .12), (.075, .34), (.040, .42), (.034, 1.95), (.0, 2.02)], .015, HI(d, 4, 0)), HI(d, 60, 6)), "iron", cage=.025, dens=.8); st.hi(join(*[lathe([(r, y - .02), (r + .022, y), (r, y + .02)], 40) for r, y in ((.036, .8), (.036, 1.3), (.034, 1.7))]), "iron"); finial(st, (0, 2.0, 0), .24)
    for s in (-1, 1): st.both(lambda d: sweep(spline([(0, 1.62, 0), (s * .16, 1.86, 0), (s * .34, 1.98, 0), (s * .45, 1.92, 0), (s * .44, 1.84, 0)], HI(d, 50, 5)), HI(d, .017, .019), HI(d, 12, 3), up=(0, 0, 1), caps=False), "iron", cage=.015, dens=.7); lantern(st, (s * .44, 1.32, 0), 1.55)
    st.model("lamppostfar", st.place[name]); st.lo(sweep([(0, -.15, 0), (0, 2.2, 0)], [.07, .03], 3, up=(1, 0, 0), caps=False), "iron", cage=.10, dens=.4); st.lo(sweep([(-.44, 1.86, 0), (0, 1.80, 0), (.44, 1.86, 0)], .022, 3, up=(0, 0, 1), caps=False), "iron", cage=.10, dens=.3)
    for s in (-1, 1): st.lo(ball(.20, 5, 3, 1.3).move(s * .44, 1.51, 0), "lampglow", cage=.06, dens=.5)


def washline(st):
    """A washing line, 3 m long, from (-1.5, 0, 0) to (1.5, 0, 0). Stretch it in x to fit between two roofs."""
    sag = lambda x: -.24 * (1 - (x / 1.5) ** 2); path = lambda n: [(x, sag(x), 0) for x in np.linspace(-1.5, 1.5, n)]; st.both(lambda d: sweep(path(HI(d, 90, 7)), .014, HI(d, 10, 3), up=(0, 0, 1), caps=False), "rope", cage=.02, dens=.5)
    shirt = [(-.13, -.50), (.13, -.50), (.12, -.17), (.24, -.27), (.29, -.18), (.13, .0), (.05, .0), (0, -.045), (-.05, .0), (-.13, .0), (-.29, -.18), (-.24, -.27), (-.12, -.17)]; pants = [(-.16, -.62), (-.03, -.62), (0, -.22), (.03, -.62), (.16, -.62), (.13, .0), (-.13, .0)]; sock = [(-.045, -.24), (-.02, -.30), (.10, -.30), (.11, -.24), (.045, -.19), (.045, 0), (-.045, 0)]; towel = [(-.24, -.46), (.24, -.46), (.24, 0), (0, .0), (-.24, 0)]
    for i, (x, o, m, k) in enumerate(((-1.06, shirt, "washred", 1.0), (-.52, towel, "washstripe", 1.0), (-.12, sock, "washgold", 1.0), (.10, sock, "washgold", 1.0), (.52, pants, "washteal", 1.0), (1.08, shirt, "washcream", .9))):
        o = np.array(o) * k; put = lambda g: g.move(x, sag(x) - .005, 0)
        def cloth(d):
            if d: g = _fine(prism(o.tolist(), .014), .025); v = g.v; w = np.sin(v[:, 0] * 26 + i) * .012 * smoothstep(0, -.3, v[:, 1]) + noise(v, 5, i) * .014 * smoothstep(0, -.1, v[:, 1]); return Geo(v + np.stack([0 * w, 0 * w, w], 1), g.f, [])
            return prism(o.tolist(), .030)
        lo = cloth(False); lo = Geo(lo.v, lo.f[:2], []); first = count(st); st.hi(put(cloth(True)), m); st.lo(put(lo), m, cage=.045, dens=1.0); st.hi(put(join(*[bevel(box(.022, .07, .035), .005, 1).move(q, .005, 0) for q in ((o[:, 0].min() * .55, o[:, 0].max() * .55) if len(o) != 7 or m == "washteal" else (0,))])), "crate")
    st.model("washlinefar", st.place["washline"]); st.lo(sweep(path(4), .018, 3, up=(0, 0, 1), caps=False), "rope", cage=.05, dens=.3)
    for x, w, h, m in ((-1.06, .20, .48, "washred"), (-.52, .23, .45, "washstripe"), (0, .13, .27, "washgold"), (.52, .14, .58, "washteal"), (1.08, .18, .43, "washcream")): g = prism([(-w, -h), (w, -h), (w, 0), (-w, 0)], .03); st.lo(Geo(g.v, g.f[:2], []).move(x, sag(x), 0), m, cage=.05, dens=.45)


# ------------------------------------------------------------------ on the way up: somebody hungry was here

def normals_of(g):
    n = np.array([np.cross(g.v[q[1]] - g.v[q[0]], g.v[q[2]] - g.v[q[0]]) for q in g.f]); return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


def apple(st):
    """A big apple with one bite out of it, as large as an ornament. The bite looks to +z."""
    prof = [(0, -.50), (.16, -.56), (.36, -.50), (.58, -.16), (.64, .16), (.50, .46), (.26, .55), (.10, .46), (0, .38)]; bites = [((-.24, .16, .66), .27), ((.05, .24, .70), .28), ((.31, .10, .64), .26), ((-.10, -.14, .74), .26), ((.18, -.16, .72), .25)]
    def form(d):
        g = lathe(spline(prof, 60) if d else [prof[i] for i in (0, 2, 3, 4, 5, 6, 8)], HI(d, 110, 14)); g = Geo(g.v * [1, 1, .96], g.f)
        for c, r in bites: g = boolean(g, (ico(r, 5) if d else ball(r, 7, 5)).move(*c))
        return g
    h = form(True); C = np.array([h.v[list(q)].mean(0) for q in h.f]); N = normals_of(h); inside = np.max([(np.abs(np.linalg.norm(C - c, axis=1) - r) < .012) & (((np.array(c) - C) * N).sum(1) > .6 * r) for c, r in bites], axis=0); h = push(h, fbm(h.v, 6, 3, 2) * .010)
    for w, m in ((True, "flesh"), (False, "appleskin")): st.hi(Geo(h.v, [q for q, i in zip(h.f, inside) if i == w], []), m, hard=60)
    st.lo(reduce(form(False), 250), "appleskin", cage=.09, dens=1.3, hard=50); st.both(lambda d: sweep(spline([(0, .36, 0), (.02, .56, 0), (.09, .74, .02)], HI(d, 24, 4)), np.linspace(.030, .040, HI(d, 24, 4)), HI(d, 12, 4), up=(0, 0, 1)), "crate", cage=.02, dens=.8)
    def leaf(d):
        n = HI(d, 24, 3); t = np.linspace(0, 1, n + 1); v = [(.04 + .36 * a, .60 + .14 * math.sin(a * 2.4) + (.03 * abs(s)), s * .15 * math.sin(math.pi * min(1, a * .93 + .05)) ** .8) for a in t for s in (-1, 0, 1)]; g = Geo(v, [(i * 3 + j, i * 3 + j + 1, (i + 1) * 3 + j + 1, (i + 1) * 3 + j) for i in range(n) for j in range(2)], []); g = g if normals(g)[4][1] > 0 else g.flip(); return join(g, Geo(g.v - [0, .022, 0], [q[::-1] for q in g.f], []))
    st.both(leaf, "fruitgreen", cage=.025, dens=.9)


def landbite(st):
    """A piece of a street with its lamp, and a huge bite out of it: the print of five big teeth. 2.5 m wide. The bite looks to +z."""
    def raw(d):
        g = lathe([(0, -1.25), (.30, -1.05), (.72, -.62), (1.14, -.22), (1.24, -.02), (1.16, .10), (0, .13)] if not d else spline([(0, -1.25), (.30, -1.05), (.72, -.62), (1.14, -.22), (1.24, -.02)], 26).tolist() + [(1.20, .08), (1.14, .11)] + [(r, .12) for r in np.linspace(1.1, 0, 12)], HI(d, 120, 14)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); ring = np.stack([np.sin(a), g.v[:, 1] * .5, np.cos(a)], 1); w = 1 + .16 * noise(ring, 1.4, 4) * smoothstep(-1.3, -.2, g.v[:, 1]); g = Geo(g.v * np.stack([w, np.ones(len(w)), w], 1), g.f)
        if d: under = smoothstep(-.06, -.34, g.v[:, 1]); g = push(g, under * (fbm(g.v * [1, .6, 1], 2.4, 4, 6) * .13 - .05))
        return g
    c = np.array([.10, 0, 1.52]); R = .98; teeth = [(-62, .27), (-31, .29), (0, .30), (31, .29), (62, .27)]
    def bite(d):
        T = []
        for a, w in teeth: T.append(lathe([(0, -1.4), (w, -1.4), (w * 1.05, .6), (0, .6)], HI(d, 40, 8)).move(0, 0, -R + .12).rot("y", -a).move(*c))
        return T + [lathe([(0, -1.3), (R - .10, -1.3), (R - .10, .6), (0, .6)], HI(d, 60, 12)).move(*c)]
    def cutout(d):
        g = raw(d)
        for t in bite(d): g = boolean(g, t)
        return g
    h = cutout(True); C = np.array([h.v[list(q)].mean(0) for q in h.f]); D = np.linalg.norm((C - c) * [1, 0, 1], axis=1); N = normals_of(h); inside = (D < R + .20) & (np.abs(N[:, 1]) < .5) & (C[:, 1] > -1.1)
    st.hi(Geo(h.v, [q for q, i in zip(h.f, inside) if i], []), "cutearth", hard=40); st.hi(Geo(h.v, [q for q, i in zip(h.f, inside) if not i], []), "under", hard=60)
    q = np.random.RandomState(8); stones = []
    for i in range(-7, 8):
        for j in range(-7, 8):
            x, z = (i + .5 * (j % 2)) * .185, j * .165; p = np.array([x, 0, z])
            if math.hypot(x, z) < 1.10 and math.hypot(x - c[0], z - c[2]) > R + .24: g = ico(1, 3); g = Geo(np.sign(g.v) * np.abs(g.v) ** .6, g.f); stones.append(g.scale(.086 * q.uniform(.9, 1.05), .045, .076 * q.uniform(.9, 1.05)).rot("y", q.uniform(-9, 9)).move(x, .125 + q.uniform(-.008, .008), z))
    st.hi(join(*stones), "cobble"); st.lo(reduce(cutout(False), 300), "under", cage=.12, dens=1.0, hard=45)
    st.both(lambda d: sweep([(-.62, .05, -.42), (-.60, .60, -.44), (-.52, 1.20, -.48)], [.050, .036, .030], HI(d, 24, 5), up=(1, 0, 0)), "iron", cage=.02, dens=.8); lantern(st, (-.51, 1.20, -.48), 1.35)


# ------------------------------------------------------------------ surfaces

def cloth_mat(name, a, b=None, n=20, axis=0, sway=1, glow=0.0):
    s = mats.Surface(name, sway=sway, glow=glow); s.soft = .3; c = s.mix(s.noise(3, 3), a, s.mix(.25, a, "#fff0d0"))
    if b: c = s.mix(s.ramp(s.math("SINE", s.mul(s.add(s.axis(axis), s.mul(s.sub(s.noise(2, 2), .5), .03)), n)), -.12, .12), c, b)
    return s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .45), c, "#4a2434"), .85, s.add(s.noise(60, 2), s.noise(5, 3)), .25, .006)


PAINT = .15          # the free flag of painted walls: the tint of a copy (instanceColor) works only there


def spill(s, c, lights, warm="#ffb052"):
    """Lamp light on the wall around each window. The walls are gray, so the game finds this light by its color and lets it shine."""
    f = None
    for x, y, z, r in lights:
        n = s.n.new("ShaderNodeVectorMath"); n.operation = "DISTANCE"; s.l.new(s.pos, n.inputs[0]); n.inputs[1].default_value = (x, y, z); d = n.outputs["Value"]; g = s.math("EXPONENT", s.mul(s.mul(d, d), -1 / (r * r))); f = g if f is None else s.big(f, g)
    return c if f is None else s.mix(s.mul(s.ramp(f, .08, .95), .92), c, warm)


def surfaces():
    """Call it when all forms are made: the walls need to know where the windows are."""
    for nm in [m for m in {h[1] for h in st.his} if m[:4] in ("wall", "trim") or m == "baywall"]:
        s = mats.Surface(nm, sway=PAINT if nm != "trim" else 0)
        if nm[:4] == "trim": n = s.noise(5, 5); c = s.mix(n, "#c4beb8", "#efeae4"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#50424e"); s.finish(spill(s, c, LIGHTS.get("wall" + nm[4:], []), "#ffc87a"), .8, n, .3, .008); continue
        n = s.noise(1.7, 5, warp=.5); c = s.mix(s.ramp(n, .3, .7), "#a8a3a0", "#d2cdca"); worn = s.ramp(s.add(s.mul(s.edge(.04), .5), s.sub(s.noise(5, 6), .5)), .30, .42); c = s.mix(s.mul(worn, .75), c, "#f2eeea"); damp = s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(2.5, 4), .5), .6)), .42, .0); c = s.mix(s.mul(damp, .6 if nm != "baywall" else 0.0), c, "#5e5464"); c = spill(s, c, LIGHTS.get(nm, [])); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .7), c, "#3c3042"); s.finish(c, .85, s.sub(s.add(s.noise(7, 5), s.mul(s.noise(30, 3), .3)), s.mul(worn, .5)), .4, .014)
    for nm, a, b, l in (("tileblue", "#24405e", "#3c6488", "#8ab4cc"), ("tileplum", "#4a2c52", "#744a74", "#c090b0"), ("tileember", "#a8401e", "#dc6c2c", "#ffc080")):
        s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(s.add(s.mul(i, .8), s.mul(s.noise(5, 3), .2)), a, b); c = s.mix(s.mul(s.ramp(i, .93, .95), .5), c, "#c86a3c" if nm != "tileember" else "#7a2a2c"); c = s.mix(s.mul(s.edge(.014), .55), c, l); c = s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .8), c, "#0e1226"); s.finish(c, s.sub(.62, s.mul(i, .2)), s.noise(16, 4), .3, .006)
    k = mats.wood("rafter", "#b0603a", "#7a3a2c", (4, 4, 4), .8); k.flags = (0, .22, 0, 0); mats.wood("char", "#3a3236", "#121014", (7, 7, 7), .9); mats.wood("beam", "#8a5236", "#6a3c34", (3, 1, 3), .75); mats.wood("crate", "#c08a50", "#7a4c30", (2, 8, 8), .8); mats.wood("bars", "#5a2c22", "#341820", (6, 6, 6), .7); mats.plain("shadow", "#7a3016", .8, shade=False)
    mats.stone("cobble", "#b48c78", "#80606a", "#e4c4a8"); mats.stone("brick", "#b05a40", "#7a3440", "#e09a70")
    s = mats.Surface("pane", glow=1.0); s.soft = .55; i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(s.ramp(i, .1, .45), "#ff8c2e", "#ffb347"); c = s.mix(s.ramp(i, .55, .9), c, "#ffdc7c"); s.finish(s.mix(s.mul(s.ramp(s.noise(2.6, 2), .45, .7), .5), c, "#ffe9a8"), .2)
    for nm, a, b in (("shutgreen", "#2c7468", "#184a4c"), ("doorteal", "#2a7c80", "#164850"), ("doorplum", "#8a3450", "#501c38")): mats.wood(nm, a, b, (9, 1, 9), .6)
    s = mats.Surface("room", glow=.75); s.soft = .6; v = s.ramp(s.math("SINE", s.mul(s.axis(0), 60)), -.2, .2); s.finish(s.mix(s.mul(v, .45), "#f0a850", "#f8c878"), .8)
    s = mats.Surface("curtain", glow=.95, sway=PAINT); s.soft = .15; f = s.ramp(s.cavity(.05), .95, .45); c = s.mix(s.noise(3, 2), "#ffc050", "#ffd67a"); band = s.ramp(s.math("SINE", s.mul(s.axis(1), 21)), .82, .94); s.finish(s.mix(s.mul(f, .65), s.mix(s.mul(band, .6), c, "#ff8a3a"), "#d86a20"), .85, s.noise(50, 2), .2, .004)
    s = mats.Surface("scorch"); s.finish(s.mix(s.ramp(s.noise(12, 4), .35, .6), "#1a0e10", "#5a2a16"), .95); mats.plain("ember", "#ff7a1c", .7, vary=.25, shade=False)
    s = mats.Surface("hippo"); n = s.noise(4, 4); c = s.mix(n, "#a87896", "#d4a4b4"); belly = s.mul(s.ramp(s.axis(2), .10, .17), s.ramp(s.axis(1), .47, .40)); c = s.mix(s.mul(belly, .8), c, "#f0c4c0"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .75), c, "#4a2848"), .45, s.noise(20, 4), .25, .004); mats.plain("blush", "#f08a90", .6, shade=False)
    k = mats.Surface("foam"); k.soft = .55; k.finish(k.mix(k.mul(k.sub(1.0, k.cavity(.035)), .75), "#fdfcff", "#a8b8e0"), .35); mats.steel("copper", "#d88a54", .35, (8, 8, 8), "#6a3424", metal=.55)
    s = mats.Surface("walrus"); n = s.noise(4, 4); c = s.mix(n, "#7a5240", "#a87858"); snout = s.mul(s.ramp(s.axis(2), .115, .165), s.ramp(s.math("ABSOLUTE", s.sub(s.axis(1), .385)), .085, .060)); c = s.mix(s.mul(snout, .9), c, "#f0d0ac"); apron = s.mul(s.mul(s.ramp(s.axis(2), .02, .06), s.ramp(s.axis(1), .31, .29)), s.ramp(s.math("ABSOLUTE", s.axis(0)), .17, .155)); c = s.mix(apron, c, "#fff6e6"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#3a2024"), .6, s.noise(24, 4), .3, .005)
    mats.plain("tusk", "#fff2d4", .3, vary=.05); k = mats.Surface("chef"); k.soft = .3; k.finish(k.mix(k.mul(k.sub(1.0, k.cavity(.05)), .7), "#fffaf0", "#9a90b0"), .85); s = mats.Surface("loaf"); c = s.mix(s.ramp(s.cavity(.03), .9, .5), "#c87830", "#ffdc98"); s.finish(s.mix(s.mul(s.ramp(s.noise(8, 4), .5, .7), .5), c, "#8a4420"), .6, s.noise(18, 3), .3, .004)
    s = mats.Surface("appleskin"); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); st_ = s.noise(3, 4, s.round_y(2.2, .35, .2)); c = s.mix(s.ramp(st_, .40, .62), "#b81424", "#f04830"); c = s.mix(s.mul(s.ramp(s.axis(1), .30, .55), .7), c, "#f4c040"); s.finish(s.mix(s.mul(s.ramp(s.cells(9), .10, .05), .6), c, "#ffd898"), .18)
    s = mats.Surface("flesh"); c = s.mix(s.noise(6, 4), "#fbe8b0", "#fff8dc"); s.finish(s.mix(s.mul(s.edge(.03), .7), s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .6), c, "#d8a860"), "#ffffff"), .5, s.noise(14, 3), .3, .008)
    s = mats.stone("under", "#8a5a62", "#4e3048", "#c08a80", scale=1.4); s = mats.Surface("cutearth"); b = s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(1.6, 3), .5), .12)), -.16, -.10); c = s.mix(b, s.mix(s.noise(3, 5), "#e08a50", "#ffc080"), "#f8dcae"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .7), c, "#6a3038"), .9, s.noise(7, 5), .4, .02)
    mats.plain("dial", "#ffe9b0", .35, glow=.9, vary=.06, shade=False)
    s = mats.Surface("fur"); n = s.noise(5, 3); band = s.ramp(s.math("SINE", s.add(s.mul(s.axis(1), 38), s.mul(n, 5))), .35, .65); c = s.mix(s.mul(band, .75), "#8c8aa8", "#54527a"); front = s.mul(s.ramp(s.axis(2), .10, .17), s.ramp(s.math("ABSOLUTE", s.axis(0)), .14, .08)); front = s.mul(front, s.ramp(s.axis(1), .50, .44)); c = s.mix(front, c, "#f4ead8"); c = s.mix(s.ramp(s.axis(1), .12, .07), c, "#f4ead8"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.06)), .6), c, "#2c2848"), .85, s.noise(26, 4, s.stretch(1, .35, 1)), .4, .008)
    mats.plain("eyewhite", "#ffe89a", .2, vary=.04, shade=False); mats.plain("ink", "#1c1226", .4, shade=False); mats.plain("nose", "#f08a8a", .4); mats.plain("capwool", "#fff4e2", .9, vary=.15)
    s = mats.Surface("cap"); a = s.ramp(s.math("SINE", s.mul(s.add(s.axis(1), s.mul(s.axis(0), .7)), 62)), -.15, .15); s.finish(s.mix(a, "#d23c3c", "#fff0dc"), .85, s.noise(50, 2), .2, .004)
    for nm, a, b in (("fruitred", "#c82a2a", "#f0723c"), ("fruitgold", "#e8841c", "#ffc040"), ("fruitgreen", "#7a9c2c", "#c8d050")): s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = s.mix(s.add(s.mul(i, .7), s.mul(s.noise(9, 3), .3)), a, b); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .85), c, "#4a1a24"), .35)
    cloth_mat("awning", "#d8483a", "#fff0d4", 21); cloth_mat("washred", "#d8503c"); cloth_mat("washstripe", "#fff0d8", "#e88a34", 40, 1); cloth_mat("washgold", "#f4b440"); cloth_mat("washteal", "#2c8890"); cloth_mat("washcream", "#fbeed8"); mats.plain("rope", "#d8b888", .9)
    mats.steel("iron", "#3c4258", .5, (8, 8, 8), "#1c1e2e", metal=.6); mats.steel("brass", "#d0983c", .32, (8, 8, 8), "#5a3a18", metal=.85); mats.plain("lampglow", "#ffe2a4", .3, glow=1.0, vary=.1, shade=False)


TOWNS = {"town0": town_lean, "town1": town_steps, "town2": town_corner, "town3": town_arch}
STAY = ("pane", "brick", "cobble", "doorteal", "doorplum")          # what is still there after a fire, besides the walls
ALL = {**TOWNS, "clocktower": clocktower, "stairs": stairs, "skybridge": skybridge, "bay": bay, "curtainL": lambda s: curtain(s, -1), "curtainR": lambda s: curtain(s, 1), "burnedL": lambda s: curtain_burned(s, -1), "burnedR": lambda s: curtain_burned(s, 1),
       "cat": cat, "bather": bather, "baker": baker, "stall": stall, "lamppost": lamppost, "washline": washline, "apple": apple, "landbite": landbite}
VIEW = {"town": (2.4, 6.2), "cloc": (4.6, 10.6), "stai": (.8, 3.6), "skyb": (.5, 3.9), "bay": (.5, 2.2), "curt": (-.44, 1.1), "burn": (-.44, 1.1), "cat": (.42, 1.1), "bath": (.42, 1.1), "bake": (.42, 1.1), "stal": (.85, 2.7), "lamp": (1.1, 2.9), "wash": (-.3, 3.3), "appl": (.05, 1.7), "land": (.1, 3.6)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("orange", 1536, ao=.14, margin=.0022)
    for i, n in enumerate(names): st.model(n, ((i % 5) * 14.0, 0, (i // 5) * -28.0)); ALL[n](st)
    for n in names:
        if n not in TOWNS: continue
        far_house(st, n); k = int(n[-1]); st.model(n + "burned", st.place[n] + [0, 0, 14.0]); ruin(st, k); st.share(n, n + "burned", (*STAY, f"wall{k}"), w=.5)
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(30); sys.exit()
    V = []
    for n in names: h, w = VIEW[n[:4]]; c = tuple(st.place[n] + [0, h, 0]); V += [(28, 14, c, w), (205, 20, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/orange-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=420)
    if "bake" in DO: st.bake(tint=(.32, .32, .46))
    if "bake" in DO or "mesh" in DO: st.write((68, 58), low=(54, 42))
