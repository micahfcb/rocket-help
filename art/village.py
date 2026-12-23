"""Houses, small buildings, trees, bushes, rocks and flowers in one shared texture.
    python art/village.py <picture folder> [clay|color|bake|mesh|count] [names ...]

Checklist, written before the first shape
 1. Three houses that a child tells apart as black shapes: steep saddle roof, bent witch hat, round thatch dome.
 2. A house is 2.2 to 2.8 m tall and stands inside a circle of 1.35 m radius. The door side is +z.
 3. Roofs lead: at least 45 % of the height, sagging and hand made. Never a pyramid on a box.
 4. Roof tiles are real tiles with uneven rows, and each tile has its own tone.
 5. Walls lean and bulge a little, 2 to 4 cm. Corners are round. Stone foot, wooden frame.
 6. Windows are deep, with bars and a sill. Their panes glow at the party and are dark warm glass before.
 7. Burned: the roof is open, black beams stand, soot rises from the windows. The walls stay, so it can be rebuilt.
 8. Trees: clumps with air between them and leaves that break the outline. Never a cone or a smooth ball.
 9. Brightest: plaster. Darkest: under the eaves and inside the crown. Plants stay darker than houses.
10. Everything goes 0.1 to 0.2 m into the ground, so that no gap shows on the round planet.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from geo import _from_bm, _to_bm, bmesh
from studio import Studio, say
import mats

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO]
rnd = np.random.RandomState(5)
HI = lambda d, a, b: a if d else b


# ------------------------------------------------------------------ helpers

def frames(surface, u, t, e=1e-3):
    """Places and directions on a surface(u, t): u sideways, t downhill, third axis outward."""
    p = surface(u, t); du = surface(u + e, t) - surface(u - e, t); dt = surface(u, t + e) - surface(u, t - e)
    x = du / np.linalg.norm(du, axis=1)[:, None]; n = np.cross(dt, du); n /= np.linalg.norm(n, axis=1)[:, None]; y = np.cross(n, x)
    return p, x, y, n


def stamp(base, p, x, y, n, size, tilt=None, turn=None):
    """Copies a small form to many places. size: (count, 3)."""
    k = len(p); v = base.v[None] * size[:, None, :]
    if turn is not None:
        c, s = np.cos(turn)[:, None], np.sin(turn)[:, None]; v = np.stack([v[..., 0] * c - v[..., 1] * s, v[..., 0] * s + v[..., 1] * c, v[..., 2]], 2)
    if tilt is not None:
        c, s = np.cos(tilt)[:, None], np.sin(tilt)[:, None]; v = np.stack([v[..., 0], v[..., 1] * c - v[..., 2] * s, v[..., 1] * s + v[..., 2] * c], 2)
    w = p[:, None] + v[..., :1] * x[:, None] + v[..., 1:2] * y[:, None] + v[..., 2:] * n[:, None]
    m = len(base.v); f = [tuple(i + j * m for i in q) for j in range(k) for q in base.f]
    return Geo(w.reshape(-1, 3), f)


_tile = bevel(prism(fillet([(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)], [.28, .28, 0, 0], 3, closed=True), 1), .10, 1, 50)


def outward(surface):
    """Roofs are written in any direction. This turns u around where the outer side would face down."""
    n = frames(surface, np.linspace(.1, .9, 9), np.full(9, .6))[3]
    return surface if n[:, 1].mean() > 0 else (lambda u, t: surface(1 - u, t))


def tiles(surface, rows, cols, lift=.03, wide=1.0, wrap=False, jitter=1.0, thick=.035, skip=None):
    """Rows of overlapping tiles on a surface, from the top (t = 0) to the edge (t = 1)."""
    parts = []; surface = outward(surface)
    for r in range(rows):
        t0 = (r + .62) / rows; n = cols(t0) if callable(cols) else cols
        u = ((np.arange(n) + (.5 if r % 2 else 0) + rnd.uniform(-.1, .1, n) * jitter) / n) if wrap else np.clip((np.arange(n + r % 2) + (.0 if r % 2 else .5)) / n, .015, .985)
        k = len(u); t = np.full(k, t0) + rnd.uniform(-.012, .012, k) * jitter
        p, x, y, nn = frames(surface, u, t)
        step = np.linalg.norm(surface(np.array([.5]), np.array([t0 + .5 / rows])) - surface(np.array([.5]), np.array([t0 - .5 / rows])))
        a, b = surface(np.array([0.]), np.array([t0])), surface(np.array([1 / n if wrap else 1.]), np.array([t0])); w = np.linalg.norm(b - a) / (1 if wrap else n) * wide
        size = np.stack([w * rnd.uniform(.86, 1.02, k), step * rnd.uniform(1.35, 1.5, k), thick * rnd.uniform(.8, 1.3, k)], 1)
        keep = np.ones(k, bool) if skip is None else ~skip(u, t)
        parts.append(stamp(_tile, (p + nn * lift)[keep], x[keep], -y[keep] * -1, nn[keep], size[keep], rnd.uniform(.10, .17, k)[keep], rnd.uniform(-.05, .05, k)[keep] * jitter))
    return join(*parts)


def sheet(surface, nu, nt, thick, wrap=False):
    """The light form of a roof: outer skin, inner skin and the edge between them."""
    surface = outward(surface); under = nt - 2 if wrap and 4 < nt < 10 else 0          # the light form needs its inner skin only near the edge
    U, T = np.meshgrid(np.linspace(0, 1, nu + 1)[:nu if wrap else None], np.linspace(0, 1, nt + 1)); u, t = U.ravel(), T.ravel()
    p, x, y, n = frames(surface, np.clip(u, .002, .998) if not wrap else u, np.clip(t, .002, .998)); p = surface(u, t)
    m = nu if wrap else nu + 1; N = len(p); v = np.vstack([p, p - n * thick]); f = []; seams = []
    J = lambda i: (i + 1) % m if wrap else i + 1
    for r in range(nt):
        for i in range(nu):
            a, b, c, d = r * m + i, r * m + J(i), (r + 1) * m + J(i), (r + 1) * m + i
            f += [(a, d, c, b)] + ([(a + N, b + N, c + N, d + N)] if r >= under else [])
    e = nt * m
    for i in range(nu): f.append((e + i, e + N + i, e + N + J(i), e + J(i))); seams += [(e + i, e + J(i)), (e + N + i, e + N + J(i))]
    if not wrap:
        for r in range(nt):
            for i, fl in ((0, False), (nu, True)):
                a, b = r * m + i, (r + 1) * m + i; q = (a, a + N, b + N, b); f.append(q[::-1] if fl else q); seams += [(a, b), (a + N, b + N)]
    else: seams += [(r * m, (r + 1) * m) for r in range(nt)] + [(r * m + N, (r + 1) * m + N) for r in range(under, nt)]
    g = Geo(v, f, seams); return g


def soft_box(x, y, z, r, d, steps_hi=5, cut=.03, bulge=.02, seed=0, lo_bevel=1):
    g = bevel(box(x, y, z), r, HI(d, steps_hi, lo_bevel))
    if d:
        bm = _to_bm(g)
        for ax, s in ((0, x), (1, y), (2, z)):
            no = [0, 0, 0]; no[ax] = 1
            for c in np.arange(-s / 2 + cut, s / 2 - cut * .5, cut):
                co = [0, 0, 0]; co[ax] = c; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
        g = _from_bm(bm); g = push(g, fbm(g.v, 2.2, 3, seed) * bulge)
    return g


def arch(w, h, steps):
    """Outline of a door or window with a round top, counter-clockwise, foot at 0."""
    r = w / 2; a = np.linspace(0, math.pi, steps + 1)
    return [(-r, 0), (r, 0)] + [(r * math.cos(t), h - r + r * math.sin(t)) for t in a]


def rect(w, h): return [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]


def no_floor(g):
    """Without the faces that look straight down. Nobody sees them, and they would take texture area."""
    def down(q): a, b, c = g.v[q[0]], g.v[q[1]], g.v[q[2]]; n = np.cross(b - a, c - a); return n[1] < -.95 * np.linalg.norm(n)
    return Geo(g.v, [q for q in g.f if not down(q)], g.seams)


def grow(outline, d):
    """Moves an outline outward."""
    o = np.asarray(outline, float); a, b = np.roll(o, 1, 0), np.roll(o, -1, 0); e = b - a; n = np.stack([e[:, 1], -e[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None]
    return o + n * d


def frame_ring(outline, width, out, inn, d, bev=.008):
    """A frame around an opening: outer wall, front, inner wall."""
    a = np.asarray(outline, float); b = grow(a, width); n = len(a)
    v = [(x, y, inn) for x, y in b] + [(x, y, out) for x, y in b] + [(x, y, out) for x, y in a] + [(x, y, inn) for x, y in a]
    f = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(3) for i in range(n)]
    seams = [(n + i, n + (i + 1) % n) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n) for i in range(n)] + [(k * n, (k + 1) * n) for k in range(3)]
    g = Geo(v, f, seams)
    return bevel(g, bev, 3, 40) if d else g


def window(st, put, w, h, round_top=False, sill=True, bars=(1, 1), frame="trim", shutters=None):
    """put: moves a form from the wall plane (z outward, foot of the window at 0) into place."""
    o = lambda d: arch(w, h, HI(d, 20, 5)) if round_top else rect(w, h)
    st.both(lambda d: put(frame_ring(o(d), .045, .055, -.05, d)), frame, cage=.02, dens=1.2)
    st.hi(put(prism(o(True), .01).move(0, 0, .022)), "pane"); st.lo(put(_flat(o(False), .028)), "pane", cage=.02, dens=1.5)
    b = [box(.018, h, .025).move((i + 1) / (bars[0] + 1) * w - w / 2, h / 2, .028) for i in range(bars[0])] + [box(w, .018, .025).move(0, (i + 1) / (bars[1] + 1) * h, .028) for i in range(bars[1])]
    st.hi(put(bevel(join(*b), .004, 2)), frame)
    if sill:
        s = lambda d: soft_box(w + .16, .045, .11, .012, d, 3, .05, .006, lo_bevel=0) if d else box(w + .16, .045, .11)
        st.both(lambda d: put(s(d).move(0, -.055, .05)), frame, cage=.02, dens=.9)
    if shutters:
        for s in (-1, 1): st.hi(put(join(*[bevel(box(w * .15, h * 1.02, .03), .006, 2).move(s * (w * .5 + .06 + w * (.09 + .16 * k)), h / 2, .012 + .006 * (k % 2)) for k in range(3)],
                                        *[bevel(box(w * .5, .035, .03), .006, 2).move(s * (w * .5 + .06 + w * .25), h * y, .03) for y in (.2, .8)])), shutters)


def _flat(outline, z):
    o = np.asarray(outline, float); return Geo([(x, y, z) for x, y in o], [tuple(range(len(o)))], [(0, 1)])


def door(st, put, w, h, mat="doorwood", frame="trim"):
    st.both(lambda d: put(frame_ring(arch(w, h, HI(d, 24, 6)), .06, .075, -.05, d, .012)), frame, cage=.025, dens=1.1)
    n = 5; o = np.array(arch(w, h, 40)); planks = []
    for k in range(n):
        x0, x1 = -w / 2 + w * k / n, -w / 2 + w * (k + 1) / n; top = lambda x: h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x))
        planks.append(bevel(prism([(x0 + .003, 0), (x1 - .003, 0), (x1 - .003, top(x1 - .003)), ((x0 + x1) / 2, top((x0 + x1) / 2)), (x0 + .003, top(x0 + .003))], .03), .006, 2, 50).move(0, 0, .020 + .004 * rnd.rand()))
    st.hi(put(join(*planks)), mat); st.lo(put(_flat(arch(w, h, 6), .036)), mat, cage=.04, dens=1.1)
    st.hi(put(join(*[bevel(box(w * .7, .03, .012), .004, 2).move(-w * .12, h * y, .043) for y in (.2, .66)], ball(.024, 16, 8).move(w * .32, h * .44, .060))), "iron")


def step_stone(st, x, z, w=.6, depth=.3):
    st.both(lambda d: soft_box(w, .30, depth, .04, d, 4, .03, .02, 3).move(x, -.005, z), "stonegray", cage=.03, dens=.7)


def stones_band(path, h, size, seed, thick=.10):
    """A foot of rounded stones along a closed path of (x, z) points."""
    r = np.random.RandomState(seed); p = resample(np.vstack([path, path[:1]]), 400); L = np.sum(np.linalg.norm(np.diff(p, axis=0), axis=1)); out = []
    rows = max(1, round(h / size))
    for row in range(rows):
        at = r.uniform(0, size)
        while at < L - size * .3:
            w = size * r.uniform(.9, 1.7); q = np.clip((at + w / 2) / L, 0, 1) * 399; i = int(q); c = p[i]; t = p[min(i + 3, 399)] - p[max(i - 3, 0)]
            g = ico(1, 3); g = push(g, fbm(g.v, 1.1, 3, r.randint(99)) * .16); g = Geo(np.sign(g.v) * np.abs(g.v) ** .72, g.f)
            out.append(g.scale(w * .49, h / rows * .53, thick * r.uniform(.85, 1.15)).rot("y", -math.degrees(math.atan2(t[1], t[0]))).move(c[0], -.15 + (row + .5) * h / rows, c[1])); at += w
    return join(*out)


# ------------------------------------------------------------------ houses

def house_saddle(st, burned=False):
    """House 0: narrow, steep, with a roof that sags like an old horse."""
    W, D, E, R = 1.62, 1.36, 1.02, 2.42          # width x, depth z, eaves, ridge
    if burned: return
    def roof(s, lift=0.0):
        def f(u, t):
            z = (u - .5) * (D + .52) * (1 if s > 0 else -1); sag = (1 - (2 * u - 1) ** 2); k = t * 1.0
            x = s * (k * (W / 2 + .30) + .0); y = R - .10 * sag - (R - E + .24) * (1.22 * k - .22 * k * k) + .10 * k ** 5 + lift
            return np.stack([x, y - .03 * np.sin(u * 7) * k, z], 1)
        return f
    ROOF0[0] = roof
    for s in (1, -1):
        f = roof(s)
        st.hi(tiles(f, 13, 13, .012, 1.0), "roofblue"); st.both(lambda d: sheet(f, HI(d, 40, 5), HI(d, 40, 5), .07), "roofblue" if False else "rafter", cage=.055, dens=.95)
    # Ridge: round tiles, one over the next.
    ridge = lambda u: np.array([0, R - .10 * (1 - (2 * u - 1) ** 2) + .02, (u - .5) * (D + .56)])
    st.hi(join(*[sweep([ridge(u - .052), ridge(u), ridge(u + .052)], [.082, .078, .066], 24, up=(1, 0, 0)) for u in np.linspace(.05, .95, 10)]), "roofblue")
    st.lo(sweep([ridge(u) for u in (0, .33, .67, 1)], .080, 6, up=(1, 0, 0)), "roofblue", cage=.03)
    # Walls with gables
    def wall(d):
        o = [(-W / 2 - .02, -.12), (W / 2 + .02, -.12), (W / 2 - .03, E - .0), (0, R - .17), (-W / 2 + .03, E - .0)]
        g = prism(o, D)
        if d: g = subdivide(bevel(g, .05, 4, 30), 0); g = _fine(g, .04); g = push(g, fbm(g.v, 1.8, 3, 1) * .03)
        else: g = no_floor(bevel(g, .045, 1, 30))
        return g
    st.both(wall, "plastercream", cage=.07)
    bar = lambda x0, y0, x1, y1, z, w=.085, t=.06: _beam((x0, y0, z), (x1, y1, z), w, t)
    fr = []
    for z in (D / 2 + .005, -D / 2 - .005):
        fr += [bar(-W / 2, .98, W / 2, .98, z), bar(-W / 2 + .04, -.1, -W / 2 + .06, 1.0, z, .10), bar(W / 2 - .04, -.1, W / 2 - .06, 1.0, z, .10), bar(0, 1.72, 0, 2.2, z, .08), bar(-.36, 1.72, .36, 1.72, z, .075), bar(-W / 2 + .1, 1.0, 0, R - .2, z, .07), bar(W / 2 - .1, 1.0, 0, R - .2, z, .07)]
    for x in (W / 2 - .012, -W / 2 + .012): fr += [_beam((x, .97, -D / 2), (x, .97, D / 2), .085, .06, side=True), _beam((x + .0, .0, .0), (x, .97, .0), .08, .06, side=True), _beam((x, .04, -D / 2 + .08), (x, .93, -.08), .07, .05, side=True)]
    st.hi(join(*fr), "timber")
    st.hi(stones_band(np.array([(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]) * 1.0, .30, .15, 2), "stonegray")
    st.lo(no_floor(no_floor(bevel(box(W + .20, .34, D + .20), .07, 1)).flip()).flip(), "stonegray", cage=.05, dens=.8)
    front = lambda x, y: (lambda g: g.move(x, y, D / 2 + .012)); side = lambda s, z, y: (lambda g: g.rot("y", 90 * s).move(s * (W / 2 - .0), y, z))
    door(st, front(-.30, .15), .46, .80); step_stone(st, -.30, D / 2 + .22)
    window(st, front(.38, .42), .34, .40, shutters=None); window(st, front(0, 1.22), .30, .36, True)
    window(st, side(1, .30, .42), .34, .40, shutters="shutterred"); window(st, side(-1, -.05, .42), .40, .40, shutters="shutterred"); window(st, lambda g: g.rot("y", 180).move(.0, .46, -D / 2 - .012), .42, .42, shutters="shutterred")
    chimney(st, .47, -.30, 1.10, 2.62)


ROOF0 = [None]


def _fine(g, step):
    bm = _to_bm(g)
    for ax in range(3):
        no = [0, 0, 0]; no[ax] = 1
        for c in np.arange(g.v[:, ax].min() + step, g.v[:, ax].max(), step):
            co = [0, 0, 0]; co[ax] = c; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    return _from_bm(bm)


def _beam(a, b, w, t, side=False, seed=None, bev=.012, wob=.008):
    """A hewn beam from a to b, a little crooked."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); y = (b - a) / L; n = np.array([1., 0, 0]) if side or abs(y[2]) > .95 else np.array([0, 0, 1.])
    n = n - y * n.dot(y); n /= np.linalg.norm(n); x = np.cross(y, n)
    g = _fine(bevel(box(w, L, t), bev, 2), max(.06, L / 12)); s = rnd.uniform(0, 50); v = g.v; v[:, 0] += noise(v * [0, 1, 0] + s, 3) * wob * 1.5; v[:, 2] += noise(v * [0, 1, 0] + s + 9, 3) * wob
    return Geo((a + b) / 2 + v[:, :1] * x + v[:, 1:2] * y + v[:, 2:] * n, g.f)


def chimney(st, x, z, y0, y1, w=.27, lean=.03):
    rows = 11; h = y1 - y0; bricks = []
    for r in range(rows):
        k = r / rows; ww = w * (1 - .12 * k)
        for a in range(4):
            for j in range(2):
                b = soft_box(ww * .52, h / rows * .92, .09, .016, False).scale(rnd.uniform(.92, 1.04), 1, 1); off = (j - .5) * ww * .5 + (.04 if r % 2 else -.04)
                bricks.append(b.move(off, 0, ww / 2 - .03 + rnd.uniform(0, .012)).rot("y", 90 * a).move(x + lean * k, y0 + h * (r + .5) / rows, z))
    st.hi(join(*bricks), "brick"); st.hi(join(bevel(box(w * 1.2, .07, w * 1.2), .015, 3).move(x + lean, y1 + .01, z), lathe(fillet([(.075, 0), (.085, .02), (.075, .14), (.06, .14), (.058, .0)], .008, 3), 40).move(x + lean, y1 + .03, z)), "brick")
    c = box(w * 1.0, h, w * 1.0); c.v[c.v[:, 1] > 0, 0] += lean; st.lo(c.move(x, (y0 + y1) / 2, z), "brick", cage=.03, dens=.8)
    st.lo(box(w * 1.2, .07, w * 1.2).move(x + lean, y1 + .01, z), "brick", cage=.02, dens=.7); st.lo(lathe([(.082, 0), (.078, .14), (.05, .14), (0, .06)], 8).move(x + lean, y1 + .03, z), "brick", cage=.02, dens=.7)


def house_hat(st):
    """House 1: a round tower under a bent hat."""
    E, T = 1.12, 2.78; bend = lambda y: .26 * smoothstep(1.6, 3.0, y) + .16 * np.maximum(0, y - 2.2) ** 1.2
    def roof(u, t):
        a = u * TAU; y = T - (T - E + .16) * t; r = .015 + .20 * t + .90 * t ** 2.0 + .035 * np.sin(a * 3 + 1) * t; r = np.where(t > .93, r, r)
        return np.stack([np.sin(a) * r + bend(y), y - .04 * np.sin(a * 2) * t, np.cos(a) * r - .5 * bend(y)], 1)
    st.hi(tiles(roof, 15, lambda t: max(5, int(6 + 30 * t)), .012, 1.05, wrap=True), "roofred")
    st.both(lambda d: sheet(roof if d else lambda u, t: roof(u, t) + (roof(u, t) - roof(u + .5, t)) * [.017, 0, .017], HI(d, 90, 13), HI(d, 50, 7), .06, wrap=True), "rafter", cage=.09, dens=.95)
    tip = roof(np.array([0.]), np.array([0.]))[0]
    st.both(lambda d: join(sweep([tip - [0, .06, 0], tip + [.02, .05, -.01], tip + [.03, .14, -.015]], [.035, .022, .012], HI(d, 20, 5)), (ball(.045, 20, 12) if d else ico(.046, 1)).move(*(tip + [.032, .17, -.016]))), "gold", cage=.02, dens=.8)
    prof = [(.80, -.14), (.80, .10), (.775, .5), (.79, .95), (.84, 1.16)]
    def wall(d):
        if not d: return lathe(prof[:2] + prof[3:], 13, start=180)
        g = lathe(spline(prof, 60), 160); return push(g, fbm(g.v, 1.8, 3, 4) * .03)
    st.both(wall, "plastermint", cage=.06)
    ring = lambda r, n=90: np.stack([np.sin(np.linspace(0, TAU, n)[:-1]) * r, np.cos(np.linspace(0, TAU, n)[:-1]) * r], 1)
    st.hi(stones_band(ring(.80), .30, .15, 5), "stonegray"); st.lo(lathe([(.93, -.17), (.93, .12), (.88, .17), (.78, .18)], 13, start=180), "stonegray", cage=.05, dens=.8)
    st.hi(join(*[_beam((0, .15, 0), (0, 1.14, 0), .08, .06).move(0, 0, .80).rot("y", a) for a in (30, 90, 122, 152, 208, 238, 270, 330)], lathe(fillet([(.77, .92), (.835, .92), (.845, 1.0), (.77, 1.0)], .01, 2), 90)), "timber")
    wall_at = lambda turn, y, r=.795: (lambda g: g.move(0, y, r).rot("y", turn))
    door(st, wall_at(0, .15, .83), .50, .84, "doorteal"); step_stone(st, 0, 1.02)
    # A small hood over the door.
    hood = lambda u, t: np.stack([(u - .5) * .84, 1.23 - .20 * np.abs(2 * u - 1) ** 1.6 - .10 * t, .76 + .34 * t], 1)
    st.hi(tiles(hood, 3, 7, .008, 1.0, thick=.026), "roofred"); st.both(lambda d: sheet(hood, HI(d, 20, 4), HI(d, 10, 1), .045), "rafter", cage=.04, dens=.8)
    for turn in (62, -62, 180): window(st, wall_at(turn, .44), .30, .42, True)
    dormer = len(st.los)          # from here on: the dormer window in the roof, which burns down with it
    st.both(lambda d: soft_box(.40, .46, .5, .03, d, 3, .04, .01, lo_bevel=0).move(.06, 1.52, .47) if d else box(.40, .46, .5).move(.06, 1.52, .47), "plastermint", cage=.03, dens=.8)
    gable = lambda s: (lambda u, t: np.stack([.06 + s * .33 * t, 1.93 - .30 * t + .04 * t * t, .80 - .72 * (u if s > 0 else 1 - u)], 1))
    for s in (1, -1): st.hi(tiles(gable(s), 4, 6, .008, 1.0, thick=.026), "roofred"); st.both(lambda d: sheet(gable(s), HI(d, 20, 1), HI(d, 12, 1), .045), "rafter", cage=.04, dens=.8)
    window(st, lambda g: g.move(.06, 1.42, .725), .22, .27, True, sill=False)
    for p in st.los[dormer:]: p.stays = False


def house_dome(st):
    """House 2: low and wide, a loaf of thatch with an eyebrow over the round window."""
    A, B, E = 1.18, 1.00, .88
    se = lambda a, k=.82: (np.sign(np.sin(a)) * np.abs(np.sin(a)) ** k, np.sign(np.cos(a)) * np.abs(np.cos(a)) ** k)
    def roof(u, t):
        a = u * TAU; sx, sz = se(a); q = np.sin(t * math.pi / 2 * 1.06) ** .95; c = np.cos(t * math.pi / 2 * 1.06); y = .80 + 1.12 * np.sign(c) * np.abs(c) ** 1.05
        brow = np.exp(-((a - TAU * (a > math.pi)) / .42) ** 2) * smoothstep(.55, 1, t); y = y + .30 * brow
        ridge = .13 * np.exp(-(sz * q / .16) ** 2) * (1 - t) ** .5
        lump = .025 * np.sin(a * 5 + 2) * t
        return np.stack([sx * q * (A + lump), y + ridge, sz * q * (B + lump) + .05 * brow], 1)
    def thatch(d):
        g = sheet(lambda u, t: roof(u, .02 + .98 * t), HI(d, 420, 16), HI(d, 150, 6), .15, wrap=True)
        top = Geo(roof(np.linspace(0, 1, HI(d, 420, 16), endpoint=False), np.full(HI(d, 420, 16), .02)), [tuple(range(HI(d, 420, 16)))[::-1]]); g = join(g, top.flip())
        if d:
            v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); s = np.stack([a * 26, v[:, 1] * 1.6, np.hypot(v[:, 0], v[:, 2]) * 1.5], 1)
            g = push(g, noise(s, 1.0, 3) * .016 + noise(s, 2.3, 5) * .008 + fbm(v, 2.2, 2, 6) * .02)
            # Three trimmed layers, like combed hair.
        return g
    st.both(thatch, "thatch", cage=.10)
    st.hi(join(*[sweep(spline([(x, 2.03 - .14 * (x / .5) ** 2, 0), (x, 1.96 - .14 * (x / .5) ** 2, s * .20), (x + .02, 1.80 - .10 * (x / .5) ** 2, s * .36)], 16), .013, 8, up=(1, 0, 0)) for x in np.linspace(-.46, .46, 8) for s in (-1, 1)]), "timber")
    def wall(d):
        n = HI(d, 200, 16); m = HI(d, 50, 2); v, f = [], []
        for j in range(m + 1):
            y = -.14 + (E + .24) * j / m; a = np.arange(n) / n * TAU; sx, sz = se(a, .7); k = .90 - .02 * math.sin(j / m * 3)
            v += list(np.stack([sx * A * k, np.full(n, y), sz * B * k], 1))
        for j in range(m): f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
        g = Geo(v, f, [(j * n + n // 2, (j + 1) * n + n // 2) for j in range(m)]); return push(g, fbm(g.v, 1.8, 3, 8) * .03) if d else g
    st.both(wall, "plasterpeach", cage=.06)
    a = np.linspace(0, TAU, 160)[:-1]; sx, sz = se(a, .7); path = np.stack([sx * A * .9, sz * B * .9], 1)
    st.hi(stones_band(path, .30, .15, 9), "stonegray")
    n = 16; a = np.arange(n) / n * TAU; sx, sz = se(a, .7); v = np.concatenate([np.stack([sx * (A * .9 + o), np.full(n, y), sz * (B * .9 + o)], 1) for o, y in ((.11, -.17), (.11, .11), (.0, .18))])
    st.lo(Geo(v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(2) for i in range(n)], [(n // 2, n + n // 2), (n + n // 2, 2 * n + n // 2)]), "stonegray", cage=.05, dens=.8)
    door(st, lambda g: g.move(-.40, .15, B * .91), .46, .72, "doorwood"); step_stone(st, -.40, B * .9 + .22)
    window(st, lambda g: g.move(.32, .36, B * .91), .40, .40, True, bars=(1, 1))
    window(st, lambda g: g.rot("y", 90).move(A * .905, .34, 0), .36, .34); window(st, lambda g: g.rot("y", -90).move(-A * .905, .34, .0), .36, .34)
    window(st, lambda g: g.rot("y", 180).move(.35, .33, -B * .91), .34, .34); window(st, lambda g: g.rot("y", 180).move(-.35, .33, -B * .91), .34, .34)
    # A crooked stove pipe.
    st.both(lambda d: join(sweep(spline([(.62, 1.35, -.30), (.62, 1.80, -.30), (.66, 1.92, -.30), (.68, 2.08, -.30)], HI(d, 40, 4)), .055, HI(d, 30, 7)), lathe(fillet([(.0, .10), (.12, .03), (.12, .015), (0, .02)], .004, HI(d, 3, 0)), HI(d, 40, 8)).move(.68, 2.10, -.30)), "iron", cage=.02, dens=.7)


# ------------------------------------------------------------------ small buildings

def lamp(st):
    p = [(0, -.15, 0), (0, .5, 0), (0, 1.15, .0), (.02, 1.42, 0), (.12, 1.56, 0), (.25, 1.55, 0), (.30, 1.47, 0)]
    st.both(lambda d: sweep(spline(p, HI(d, 90, 8)), np.interp(np.linspace(0, 1, HI(d, 90, 8)), [0, .3, 1], [.042, .030, .017]), HI(d, 28, 6), up=(1, 0, 0)), "iron", cage=.015, dens=1.0)
    st.both(lambda d: lathe(fillet([(.12, -.1), (.12, .02), (.075, .07), (.06, .18), (.034, .24)], .015, HI(d, 4, 0)), HI(d, 60, 8)), "iron", cage=.02, dens=.8)
    st.hi(join(*[lathe(fillet([(r - .01, y - .02), (r + .014, y - .012), (r + .014, y + .012), (r - .01, y + .02)], .005, 3), 40).move(0, 0, 0) for r, y in ((.034, .62), (.031, 1.0))], sweep(spline([(.02, 1.30, 0), (.10, 1.33, 0), (.13, 1.42, 0), (.09, 1.46, 0)], 30), .009, 12)), "iron")
    at = (.30, 1.22, 0)
    st.both(lambda d: lathe(fillet([(0, .25), (.03, .22), (.04, .19), (.13, .15), (.135, .13), (.09, .13)], .006, HI(d, 4, 0)), HI(d, 60, 8)).move(*at), "iron", cage=.02, dens=1.0)
    st.both(lambda d: lathe([(.055, -.02), (.088, .02), (.098, .08), (.085, .135)] if not d else spline([(.055, -.02), (.088, .02), (.098, .08), (.085, .135)], 30), HI(d, 50, 8)).move(*at), "lampglass", cage=.02, dens=1.4)
    st.both(lambda d: lathe(fillet([(.0, -.055), (.03, -.05), (.07, -.03), (.07, -.015), (.05, -.012)], .005, HI(d, 4, 0)), HI(d, 50, 8)).move(*at), "iron", cage=.015, dens=.8)
    st.hi(join(*[sweep(spline([(0, -.02, .060), (0, .02, .093), (0, .08, .103), (0, .14, .09)], 14), .006, 8, up=(1, 0, 0)).rot("y", a).move(*at) for a in range(0, 360, 60)]), "iron")


def fence(st):
    x = np.linspace(-.6, .6, 7); parts = lambda d: []
    for k, xx in enumerate(x):
        post = k in (0, 6); w, h = (.10, .62) if post else (.075, .50 + .05 * math.sin(k * 2.3)); lean = rnd.uniform(-3, 3)
        o = [(-w / 2, -.15), (w / 2, -.15), (w / 2, h - .06), (0, h), (-w / 2, h - .06)]
        st.both(lambda d: (bevel(prism(o, .06 if post else .034), .008, 3, 40) if d else prism(o, .06 if post else .034)).rot("z", lean).move(xx, 0, 0 if post else .035), "fencewood", cage=.02, dens=.8)
    for y in (.16, .36): st.hi(_beam((-.6, y, 0), (.6, y + .02, 0), .055, .035, seed=1), "fencewood"); st.lo(box(1.2, .055, .035).move(0, y + .01, 0), "fencewood", cage=.02, dens=.8)


def bridge(st):
    L, W = 2.6, .95; Y = lambda x: .42 * (1 - (x / (L / 2)) ** 2) + .02; xs = np.linspace(-L / 2 + .06, L / 2 - .06, 17)
    st.hi(join(*[bevel(box(.138, .05, W * rnd.uniform(.97, 1.04)), .012, 2).rot("z", math.degrees(math.atan2(-.84 * x / (L / 2) ** 2 * 1, 1))).move(x, Y(x), rnd.uniform(-.02, .02)) for x in xs]), "fencewood")
    def deck(d):
        v, f = [], []; n = 8
        for x in np.linspace(-L / 2, L / 2, n + 1): v += [(x, Y(x) + .025, -W / 2), (x, Y(x) + .025, W / 2), (x, Y(x) - .06, W / 2), (x, Y(x) - .06, -W / 2)]
        for i in range(n): f += [(4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k) for k in range(4)]
        f += [(3, 2, 1, 0), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)]
        return Geo(v, f, [(4 * i + k, 4 * i + 4 + k) for i in range(n) for k in range(4)])
    st.lo(deck(False), "fencewood", cage=.03, dens=.9)
    for s in (-1, 1):
        z = s * (W / 2 - .03); st.hi(sweep(spline([(x, Y(x) - .05, z) for x in np.linspace(-L / 2, L / 2, 9)], 40), .05, 12), "timber")
        st.both(lambda d: sweep(spline([(x, Y(x) + .46 - .04 * abs(x), z) for x in np.linspace(-L / 2 + .05, L / 2 - .05, 9)], HI(d, 60, 7)), .030, HI(d, 20, 5)), "timber", cage=.02, dens=.8)
        for x in (-1.22, -.62, 0, .62, 1.22):
            big = abs(x) > 1; h = .62 if big else .50
            st.both(lambda d: (bevel(box(.10 if big else .06, h + .2, .10 if big else .06), .014, 3) if d else box(.10 if big else .06, h + .2, .10 if big else .06)).move(x, Y(x) + h / 2 - .1, z), "timber", cage=.02, dens=.7)
            if big: st.both(lambda d: ball(.06, HI(d, 30, 7), HI(d, 16, 4)).move(x, Y(x) + h + .03, z), "gold", cage=.015, dens=.8)


def well(st):
    ring = lambda r, n=90: np.stack([np.sin(np.linspace(0, TAU, n)[:-1]) * r, np.cos(np.linspace(0, TAU, n)[:-1]) * r], 1)
    st.hi(stones_band(ring(.44), .58, .15, 12, .10), "stonegray"); st.hi(lathe(fillet([(.36, .40), (.55, .40), (.55, .48), (.36, .48)], .02, 4), 80), "stonegray")
    st.lo(lathe([(.54, -.16), (.53, .40), (.55, .42), (.54, .49), (.37, .49), (.36, .15)], 12, start=180), "stonegray", cage=.05, dens=.8); st.both(lambda d: lathe([(.37, .16), (0, .16)], HI(d, 40, 8)).scale(1, 1, 1), "wellwater", cage=.02, dens=.6)
    for s in (-1, 1): st.both(lambda d: (_beam((s * .46, .3, 0), (s * .44, 1.36, 0), .08, .08) if d else box(.08, 1.06, .08).move(s * .45, .83, 0)), "timber", cage=.025, dens=.8)
    st.both(lambda d: sweep([(-.52, 1.02, 0), (.62, 1.02, 0)], .035, HI(d, 20, 6)), "timber", cage=.02, dens=.7); st.hi(join(*[lathe([(.040, -.012), (.049, 0), (.040, .012)], 24).rot("z", 90).move(x, 1.02, 0) for x in np.linspace(-.13, .13, 11)]), "rope")
    st.both(lambda d: sweep([(.62, 1.02, 0), (.66, 1.02, 0), (.66, .86, .06), (.74, .86, .06)], .014, HI(d, 12, 4)), "iron", cage=.012, dens=.6)
    st.both(lambda d: sweep([(.05, 1.0, .03), (.05, .82, .035)], .010, HI(d, 10, 3), caps=False), "rope", cage=.01, dens=.6)
    st.both(lambda d: lathe(fillet([(0, .58), (.085, .58), (.11, .79), (.095, .79), (.07, .62)], .006, HI(d, 3, 0)), HI(d, 40, 8)).move(.05, 0, .035), "fencewood", cage=.02, dens=.9); st.hi(join(*[lathe([(r, y - .012), (r + .008, y - .01), (r + .008, y + .01), (r, y + .012)], 40).move(.05, 0, .035) for r, y in ((.091, .63), (.104, .74))]), "iron")
    for s in (1, -1):
        f = lambda u, t, s=s: np.stack([(u - .5) * 1.34 * s * -1, 1.72 - .05 * (1 - (2 * u - 1) ** 2) - .44 * t + .06 * t * t, s * (.52 * t)], 1)
        f2 = lambda u, t, s=s: f(1 - u, t) if False else f(u, t)
        st.hi(tiles(f2, 5, 8, .010, 1.0, thick=.03), "roofgold"); st.both(lambda d: sheet(f2, HI(d, 24, 3), HI(d, 12, 2), .05), "rafter", cage=.045, dens=.9)
    st.hi(sweep([(-.66, 1.70, 0), (0, 1.66, 0), (.66, 1.70, 0)], .045, 20), "roofgold"); st.lo(sweep([(-.68, 1.71, 0), (0, 1.67, 0), (.68, 1.71, 0)], .046, 5), "roofgold", cage=.02, dens=.8)


# ------------------------------------------------------------------ plants and stones

_leaf = Geo([(0, -.5, 0), (.24, -.25, .05), (.30, .05, .04), (0, .5, -.10), (-.30, .05, .04), (-.24, -.25, .05), (0, -.05, -.05)], [(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)])


def crown(st, clumps, mat, leaves, size, triangles, tufts, seed, flat=1.0, voxel=.07):
    """Clumps (x, y, z, radius) covered with single leaves. The light form is the melted clumps plus a few leaf tips on the outline."""
    r = np.random.RandomState(seed); C = np.array(clumps, float); mid = np.average(C[:, :3], axis=0, weights=C[:, 3] ** 2)
    core = [ico(1, 3).scale(c[3], c[3] * flat, c[3]).move(*c[:3]) for c in C]
    P, N = [], []
    for c in C:
        n = int(leaves * c[3] ** 2 / np.sum(C[:, 3] ** 2)); d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; p = c[:3] + d * c[3] * [1, flat, 1]
        inside = np.zeros(n, bool)
        for o in C:
            if o is not c: inside |= np.linalg.norm((p - o[:3]) / [1, flat, 1], axis=1) < o[3] * .93
        P.append(p[~inside]); N.append(d[~inside])
    P, N = np.concatenate(P), np.concatenate(N)
    def place(P, N, base, scale, lift, k):
        down = np.array([0, -1., 0]) + r.normal(size=N.shape) * .55; n = N + r.normal(size=N.shape) * .22 + [0, .20, 0]; n /= np.linalg.norm(n, axis=1)[:, None]
        y = down - n * (down * n).sum(1)[:, None]; y /= np.linalg.norm(y, axis=1)[:, None]; x = np.cross(y, n); s = scale * r.uniform(.7, 1.25, len(P))
        return stamp(base, P + N * lift * r.uniform(.2, 1, (len(P), 1)), -x, -y, n, np.stack([s, s, s], 1) * k, r.uniform(-.5, .1, len(P)))
    st.hi(melt([g.scale(.97).move(*(mid * .03)) for g in core], voxel * .6, 4), mat + "deep"); st.hi(place(P, N, _leaf, size, size * .5, 1.0), mat)
    st.lo(reduce(melt([g.scale(1.03).move(*(-mid * .03)) for g in core], voxel, 5), triangles), mat, cage=size * 1.0, dens=.62 if triangles > 120 else .95)
    # Leaf tips on the outline, where the light form would look like a ball.
    q = r.choice(len(P), tufts // 2, replace=False); k = len(q); y = N[q] * .8 + r.normal(size=(k, 3)) * .5 + [0, -.15, 0]; y /= np.linalg.norm(y, axis=1)[:, None]; x = np.cross(y, r.normal(size=(k, 3))); x /= np.linalg.norm(x, axis=1)[:, None]
    tip = Geo([(0, 0, 0), (.36, .55, .03), (0, 1.05, .10), (-.36, .55, .03)], [(0, 1, 2, 3)]); z = np.cross(x, y); s = size * r.uniform(1.0, 1.35, k)
    for side in (1, -1): g = stamp(tip, P[q] - N[q] * size * .30 + z * side * .003, x, y, z, np.stack([s] * 3, 1)); g = g if side > 0 else g.flip(); st.hi(g, mat); st.lo(g, mat, cage=.004, dens=.7)

def trunk(st, paths, mat="bark", dens=.7):
    for p, r0, r1, n in paths:
        def g(d):
            k = HI(d, 60, 5 if r0 > .08 else 3); t = np.linspace(0, 1, k); rr = r0 + (r1 - r0) * t; rr = rr * (1 + .9 * np.exp(-t * 14)) if r0 > .08 else rr
            q = sweep(spline(p, k), rr, HI(d, 48, n), up=(1, 0, 0))
            if d: a = np.arctan2(q.v[:, 0], q.v[:, 2]); q = push(q, noise(np.stack([a * 2.2, q.v[:, 1] * 1.3, a * 0], 1), 1.6, 2) * r0 * .16)
            return q
        st.both(g, mat, cage=.03, dens=dens)


def far_tree(st, name, mat, blobs, trunk_line):
    """The cheap version for a distance: one or two calm crowns with soft shade. It has its own detailed form, because single
    leaves turn into crumpled paper when so few pixels hold them. blobs: (x, y, z, rx, ry, rz, around, rows, point)."""
    x, y, z = st.place[name]; st.model(name + "far", (x, y, z - 60.0))
    for k, (bx, by, bz, rx, ry, rz, n, m, point) in enumerate(blobs):
        def form(d):
            g = ball(1, HI(d, 90, n), HI(d, 60, m)); v = g.v; w = 1 - point * smoothstep(-.4, 1, v[:, 1]); a = np.arctan2(v[:, 0], v[:, 2])
            r = 1 + .07 * np.sin(a * 2 + k * 2 + 1) + .05 * np.sin(a * 3 + v[:, 1] * 2.2 + k); g = Geo(np.stack([v[:, 0] * w * rx * r + bx + point * .06 * v[:, 1], v[:, 1] * ry + by, v[:, 2] * w * rz * r + bz], 1), g.f, g.seams)
            return push(g, fbm(g.v, 2.6, 2, k + 3) * .05) if d else g
        st.both(form, mat + "calm", cage=.09, dens=.50); st.los[-1].soft = .75
    k = len(trunk_line); st.both(lambda d: sweep(np.array(trunk_line, float), np.linspace(.13, .07, k), HI(d, 16, 4), up=(1, 0, 0), caps=False), "bark", cage=.05, dens=.4)


def tree_round(st):
    trunk(st, [([(0, -.2, 0), (.03, .35, .02), (-.05, .8, 0), (.04, 1.3, .03)], .11, .06, 7), ([(-.03, .75, 0), (-.28, 1.05, .10), (-.45, 1.35, .12)], .05, .03, 5), ([(0, .85, 0), (.25, 1.1, -.12), (.42, 1.4, -.16)], .045, .028, 5)])
    C = [(.04, 1.92, .02, .56), (-.48, 1.55, .16, .42), (.50, 1.60, -.16, .43), (.14, 1.48, .44, .38), (-.10, 1.52, -.44, .40), (-.22, 2.28, -.06, .34)]
    crown(st, C, "leafteal", 3300, .15, 185, 26, 1, .92); far_tree(st, "tree0", "leafteal", [(.02, 2.00, .0, .64, .60, .60, 8, 4, .10), (.46, 1.58, -.06, .50, .40, .48, 6, 3, 0), (-.44, 1.56, .14, .48, .38, .46, 6, 3, 0)], [(0, -.2, 0), (0, .5, 0), (.04, 1.3, .03)])


def tree_tall(st):
    trunk(st, [([(0, -.2, 0), (.02, .5, 0), (-.02, 1.4, .02), (.03, 2.3, 0)], .10, .03, 7)])
    C = [(.0, .92, .0, .46), (.20, 1.02, .20, .32), (-.24, 1.0, -.10, .32), (.03, 1.42, .0, .40), (-.16, 1.52, .14, .27), (.16, 1.60, -.12, .27), (.02, 1.90, .02, .31), (.04, 2.28, .0, .21), (.07, 2.56, .0, .12)]
    crown(st, C, "leafblue", 3300, .135, 190, 26, 2, .9); far_tree(st, "tree1", "leafblue", [(.0, 1.62, .0, .60, 1.10, .58, 10, 6, .62)], [(0, -.2, 0), (0, .8, 0)])


def tree_blossom(st):
    trunk(st, [([(0, -.2, 0), (.08, .3, .02), (-.04, .7, .05), (.10, 1.12, .02)], .12, .06, 7), ([(-.02, .62, .04), (-.34, .95, .05), (-.62, 1.26, .02)], .06, .03, 5), ([(.04, .8, .03), (.36, 1.08, .10), (.64, 1.32, .12)], .055, .03, 5)])
    C = [(.10, 1.50, .02, .46), (-.60, 1.40, .0, .40), (.64, 1.46, .12, .38), (-.22, 1.62, .36, .34), (.22, 1.60, -.40, .36), (-.30, 1.66, -.26, .32), (.34, 1.74, .20, .28)]
    crown(st, C, "blossom", 3800, .125, 186, 24, 3, .66); far_tree(st, "tree2", "blossom", [(-.02, 1.58, -.06, .66, .36, .60, 8, 3, .06), (.62, 1.46, .10, .44, .28, .42, 6, 3, 0), (-.60, 1.42, .06, .46, .28, .44, 6, 3, 0)], [(0, -.2, 0), (0, .6, .04), (.10, 1.3, .02)])


def bush(st, k):
    C = [[(0, .22, 0, .30), (.27, .16, .08, .22), (-.25, .17, -.06, .23), (.02, .15, -.24, .2)], [(0, .30, 0, .26), (.16, .16, .16, .22), (-.18, .18, .08, .22), (.04, .52, -.02, .17)]][k]
    crown(st, C, ["leafteal", "blossom"][k], 900, .125, 90, 10, 11 + k, .95, .05)


def rock(st, k):
    r = np.random.RandomState(20 + k)
    base = [[(0, .22, 0, .46, .36, .40), (.30, .12, .16, .26, .22, .28), (-.28, .10, -.10, .24, .20, .26)], [(0, .42, 0, .22, .62, .20), (.20, .24, .10, .18, .40, .16), (-.18, .18, -.08, .17, .30, .18)], [(0, .06, 0, .30, .16, .24), (.24, .04, .10, .14, .10, .13)]][k]
    def form():
        out = []
        for x, y, z, a, b, c in base:
            g = ico(1, 5); s = r.normal(size=(26, 3)); s /= np.linalg.norm(s, axis=1)[:, None]; h = r.uniform(.80, 1.0, 26)
            v = g.v; far = np.full(len(v), 9.)          # cut by planes: broken stone, not a potato
            for n, q in zip(s, h): d = v @ n; far = np.minimum(far, np.where(d > .05, q / np.maximum(d, .05), 9))
            g = Geo(v * np.minimum(far, 1)[:, None] * [a, b, c] + [x, y, z], g.f); out.append(g)
        return melt(out, .012, 3)
    f = form(); hi = push(f, fbm(f.v, 6, 5, k) * .030 + np.minimum(0, noise(f.v, 2.5, k + 9) + .15) * .03); st.hi(hi, "rockrose"); st.lo(reduce(f, [110, 96, 50][k]), "rockrose", cage=.03, dens=.95)


def rim(st, k):
    """A broken boulder for the ring around the cave mouth. +z looks into the hole: there the fire has scorched it.
    Thick layers with flat faces, moved against each other, and smaller pieces that lean on them."""
    r = np.random.RandomState(130 + k); hi = []
    def block(w, h, d, layers, at, tilt, turn, lean=0.0):
        """Layers of rock on top of each other. Each one is a box with broken corners."""
        edges = np.concatenate([[0], np.cumsum(r.uniform(.7, 1.4, layers))]); edges = edges / edges[-1] * h
        for a, b in zip(edges, edges[1:]):
            top = b == edges[-1]; ww, dd = w * r.uniform(.90, 1.06), d * r.uniform(.90, 1.06); g = box(ww, b - a, dd).move(0, (a + b) / 2, 0); planes = []
            for sx in (-1, 1):
                for sz in (-1, 1):
                    q = r.uniform(.14, .34); planes.append(((sx * ww * (.5 - q), (a + b) / 2, sz * dd * .5), (sx * dd * q * 1.3 + sx * .1, r.uniform(-.10, .14), sz * ww * q)))
            planes.append(((0, (a + b) / 2, dd * .5 * r.uniform(.86, .96)), (r.uniform(-.2, .2), r.uniform(-.25, .25), 1))); planes.append(((0, (a + b) / 2, -dd * .5 * r.uniform(.86, .96)), (r.uniform(-.2, .2), r.uniform(-.25, .25), -1)))
            if top: s = r.choice([-1, 1]); planes += [((0, b - (b - a) * .10, 0), (s * r.uniform(.15, .30), 1, r.uniform(-.25, .05))), ((-s * ww * .12, b - (b - a) * .10, 0), (-s * r.uniform(.45, .70), 1, r.uniform(-.1, .25)))]
            g = cut(g, [(c, np.array(n) / np.linalg.norm(n)) for c, n in planes]).move(r.uniform(-.05, .05) * w, 0, r.uniform(-.06, .06) * d).rot("y", r.uniform(-7, 7)).rot("x", tilt).rot("z", lean).rot("y", turn).move(*at)
            if g.v[:, 1].min() < -.2: g = cut(g, [((0, -.2, 0), (0, -1, 0))])
            st.lo(no_floor(g), "rimrock", cage=.05, dens=.62, hard=24); f = _fine(bevel(g, .028, 2, 18), .045); p = f.v; n = normals(f); steep = smoothstep(.75, .35, np.abs(n[:, 1]))
            lines = np.sin((p[:, 1] + .18 * p[:, 0] + .10 * noise(p, 1.2, k)) * 26 + 3 * noise(p, .9, 4)); crack = np.exp(-(noise(p * [1, .5, 1], 1.5, 21 + k) / .020) ** 2) * smoothstep(-.05, .2, noise(p, 1.2, 8)) * .045
            hi.append(push(f, fbm(p, 4, 4, 7) * .016 - np.maximum(0, lines) ** 3 * .012 * steep - np.maximum(0, noise(p, 5, 31) - .30) * .09 - crack))
    if k == 0: block(1.25, 1.95, .85, 3, (-.15, -.2, 0), 12, 0, 5); block(.72, 1.25, .66, 2, (.68, -.2, .06), 8, -24, 20); block(.46, .52, .50, 1, (-.72, -.2, .36), -6, 30, -14)
    if k == 1: block(.95, 2.55, .80, 3, (.12, -.2, -.04), 10, 8, -6); block(.74, 1.55, .62, 2, (-.58, -.2, .10), 14, 24, -18); block(.44, .48, .42, 1, (.70, -.2, .30), 0, -20, 12)
    if k == 2: block(1.55, 1.15, .92, 2, (-.18, -.2, 0), 10, -6, -4); block(.95, 1.45, .60, 2, (.62, -.2, -.14), 16, -12, 16); block(.50, .60, .46, 1, (-.98, -.2, .18), 6, 34, -20)
    st.hi(join(*hi), "rimrock", hard=50)


def flower(st, k):
    for x, z, h, s, a in ((0, 0, .36, 1, 0), (.12, .07, .27, .8, 50), (-.10, .09, .30, .85, 200))[:3 if k else 2]:
        st.both(lambda d: sweep(spline([(x, -.05, z), (x * 1.1, h * .5, z), (x * 1.3, h, z * 1.2)], HI(d, 16, 3)), .009, HI(d, 8, 3), caps=False), "stem", cage=.01, dens=.6)
        top = lambda g: g.scale(s).rot("x", 18).rot("y", a).move(x * 1.3, h, z * 1.2)
        n = 7 if k == 0 else 5
        def petals(d):
            out = []
            for i in range(n):
                m = HI(d, 8, 2); t = np.linspace(0, 1, m + 1); wd = .034 if k == 0 else .045
                w = np.interp(t, [0, .3, .7, 1], [.25, .85, 1, .12]) * wd; L = .115 if k == 0 else .12; r = t * L * (1 if k == 0 else .55); y = (.03 * np.sin(t * 2.4) if k == 0 else t ** .7 * L * .95)
                v = np.concatenate([np.stack([-w, y + .006, r], 1), np.stack([w * 0, y - .004, r], 1), np.stack([w, y + .006, r], 1)]); c = m + 1
                f = [(j * c + q, (j + 1) * c + q, (j + 1) * c + q + 1, j * c + q + 1) for j in range(2) for q in range(m)] if d else [(q, 2 * c + q, 2 * c + q + 1, q + 1) for q in range(m)]
                g = Geo(v, f); out += [push(q, np.full(len(q.v), .0015)).rot("y", 360 * i / n) for q in (g.flip(), g)]
            return join(*out)
        st.both(lambda d: top(petals(d)), ["petalwhite", "petalgold"][k], cage=.008, dens=.6)
        st.both(lambda d: top(ball(.028, HI(d, 20, 5), HI(d, 10, 2), .6).move(0, .012, 0)), "pollen", cage=.008, dens=.6)


# ------------------------------------------------------------------ burned houses: the walls stay, the roof is gone

def charred(st, kind):
    """Black beams and the remains of the roof. The walls come from the whole house (see `walls_of`)."""
    b = lambda p, q, w=.09: (st.hi(_beam(p, q, w, w), "char"), st.lo(_lo_beam(p, q, w), "char", cage=.02, dens=.5))
    if kind == 0:
        for z in (-.60, -.2, .2, .60):
            broken = z in (.2,); b((-.88, .96, z), (0, 2.18, z)); b((.88, .96, z), (0 if not broken else .42, 2.18 if not broken else 1.62, z))
        b((0, 2.18, -.66), (0, 2.16, .1)); b((-.80, 1.0, -.62), (-.80, 1.0, .62), .08); b((.80, 1.0, -.62), (.80, 1.0, .62), .08); b((.1, .30, .2), (.62, 1.5, -.1), .08); b((-.5, 1.52, -.64), (-.5, 1.50, .25), .06)
    if kind == 1:
        for a in range(0, 360, 45):
            t = math.radians(a); s = [1, .55, 1, .8, 1, .45, 1, .7][a // 45]; p = np.array([math.sin(t) * .88, 1.10, math.cos(t) * .88]); top = np.array([.10, 2.35, -.05]); b(p, p + (top - p) * s, .075)
        b((-.6, 1.12, .55), (.6, 1.12, -.55), .08); b((-.2, .3, 0), (.45, 1.4, .2), .07); inside(st, .745, .745, 1.16, 13, 1.0, 1.12)
    if kind == 2:
        for x in (-.72, -.25, .25, .72):
            k = .30 if x in (.25,) else 0; b((x, .86, -.92), (x * .9, 1.62 - .25 * abs(x), -.05)); b((x, .86, .92), (x * .9, (1.62 - .25 * abs(x)) * (1 - k) + .86 * k, .05 + k * .6))
        b((-.85, 1.46, 0), (.35, 1.60, 0), .10); b((.1, .3, .3), (.55, 1.25, -.2), .08); inside(st, 1.18 * .85, .85, .98, 16, .7, 1.053)


def inside(st, a, b, h, n, k, flare):
    """The black inner side of open walls, with a floor of ash."""
    def form(d):
        m = HI(d, 160, n); t = np.arange(m) / m * TAU + math.pi; e = lambda q: np.sign(q) * np.abs(q) ** k; x, z = e(np.sin(t)) * a, e(np.cos(t)) * b; ys = np.linspace(.10, h, 24) if d else np.array([.10, h - .23, h]); c = len(ys)
        w = lambda y: 1 + (flare - 1) * max(0, y - h + .23) / .23; v = [(x[i] * w(y), y, z[i] * w(y)) for y in ys for i in range(m)] + [(0, .10, 0)]; f = [(j * m + (i + 1) % m, j * m + i, (j + 1) * m + i, (j + 1) * m + (i + 1) % m) for j in range(c - 1) for i in range(m)] + [(i, (i + 1) % m, c * m) for i in range(m)]
        return Geo(v, f, [(i, (i + 1) % m) for i in range(m)] + [(j * m, (j + 1) * m) for j in range(c - 1)])
    st.both(form, "ash", cage=.03, dens=.45)


def _lo_beam(p, q, w):
    p, q = np.array(p, float), np.array(q, float); g = sweep([p, q], w * .70, 4, up=(0, 0, 1) if abs((q - p)[2]) < .8 * np.linalg.norm(q - p) else (1, 0, 0)); return g


WALLS = ("plastercream", "plastermint", "plasterpeach", "stonegray", "trim", "doorwood", "doorteal", "pane")


def surfaces():
    mats.plaster("plastercream", "#f3e3c3"); mats.plaster("plastermint", "#cfe6da", "#8fa79a"); mats.plaster("plasterpeach", "#f6cfa8", "#b9785a")
    mats.wood("timber", "#8a5a3a", "#4a2b22", (9, 1, 9)); mats.wood("trim", "#f0e0c0", "#b08a68", (7, 1.5, 7), .6); mats.wood("rafter", "#7a4f38", "#40261f", (6, 6, 1.2)); mats.wood("fencewood", "#c99468", "#7c4e38", (8, 1.2, 8))
    mats.wood("doorwood", "#c04a2c", "#7a2a20", (9, 1, 9), .5); mats.wood("doorteal", "#2f8f8a", "#1c5a60", (9, 1, 9), .5); mats.wood("shutterred", "#d0603a", "#8f3a28", (9, 1, 9), .6); mats.plain("ash", "#39323a", .95, vary=.5); mats.wood("char", "#3a3236", "#121014", (7, 7, 7), .9)
    mats.shingle("roofblue", "#2f68b8", "#173f80", "#5f9ed8"); mats.shingle("roofred", "#e0603c", "#a8382c", "#ffa070"); mats.shingle("roofgold", "#eab04a", "#b8752a", "#ffd98a")
    mats.stone("stonegray", "#a79aa6", "#6f6478", "#d8ccd0"); mats.stone("brick", "#b9695a", "#7e4048", "#dd9a80", scale=.5); mats.stone("rockrose", "#a8849c", "#64507a", "#e0b8c0", moss="#d8709a")
    s = mats.Surface("rimrock"); n = s.noise(2.6, 6, warp=.5); f = s.noise(15, 5, rough=.65); z = s.axis(2); e = s.edge(.05); c = s.mix(s.ramp(n, .3, .7), "#3a2a48", "#6d5070"); c = s.mix(s.mul(s.ramp(f, .55, .75), .4), c, "#937394"); c = s.mix(s.mul(e, .75), c, "#b592ac")
    hot = s.ramp(s.add(s.add(s.mul(s.normal(2), .55), s.mul(z, .55)), s.mul(s.sub(n, .5), .9)), .22, .62); soot = s.mix(s.ramp(f, .35, .65), "#241418", "#5c2e28"); soot = s.mix(s.mul(s.ramp(n, .45, .70), .8), soot, "#a85430"); soot = s.mix(s.mul(e, .8), soot, "#f0a468"); c = s.mix(hot, c, soot)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.13)), .85), c, "#140c1c"); s.finish(c, .82, s.add(n, s.mul(f, .5)), .6, .03)
    calm("leafteal", "#3fae92", "#1f7a78", "#8fdcae"); calm("leafblue", "#3a86a8", "#235a88", "#7fc8cf"); calm("blossom", "#ff9ec4", "#d85a98", "#ffe0e6")
    mats.steel("iron", "#4a4c58", .5, (8, 8, 8), "#25252e", metal=.7)
    mats.steel("gold", "#f0b83a", .28, (8, 8, 8), "#8a5a18")
    t = mats.Surface("thatch"); a = t.noise(1, 5, t.round_y(30, 2.2, 2)); b = t.noise(1, 3, t.round_y(90, 3, 3)); cl = t.noise(2.2, 3)
    c = t.mix(t.ramp(a, .3, .68), "#b06a2c", "#f0b850"); c = t.mix(t.mul(t.ramp(b, .5, .75), .6), c, "#ffdf92"); c = t.mix(t.mul(t.ramp(cl, .45, .7), .3), c, "#a8683a"); c = t.mix(t.mul(t.sub(1.0, t.cavity(.12)), .8), c, "#5a3020"); t.finish(c, .8, t.add(a, t.mul(b, .6)), .8, .02)
    p = mats.Surface("pane", glow=1.0, glass=1.0); n = p.noise(3, 2); y = p.noise(14, 2); p.finish(p.mix(p.ramp(n, .3, .7), "#ffb040", "#ffd470"), .16, y, .05)
    g = mats.Surface("lampglass", glow=1.0, glass=1.0); g.finish(g.mix(g.ramp(g.noise(6, 2), .3, .7), "#ffc050", "#ffe08a"), .15)
    w = mats.Surface("wellwater", glass=1.0); w.finish("#1f6f9a", .06)
    mats.plain("rope", "#d8b884", .85); mats.plain("stem", "#3f8a5a", .7); mats.plain("pollen", "#ffb52a", .7)
    for nm, a, b in (("petalwhite", "#fff4e0", "#ffc8b8"), ("petalgold", "#ffcf3a", "#ff8a3a")):
        q = mats.Surface(nm, sway=1); q.finish(q.mix(q.noise(30, 2), b, a), .6)
    leaf("leafteal", "#3fae92", "#1f7a78", "#8fdcae"); leaf("leafblue", "#3a86a8", "#235a88", "#7fc8cf"); leaf("blossom", "#ff9ec4", "#d85a98", "#ffe0e6")
    b = mats.Surface("bark"); g = b.noise(1, 6, b.round_y(5, 3.0, 4)); m = b.noise(4, 4); c = b.mix(b.ramp(g, .3, .7), "#4a2f38", "#94686a"); c = b.mix(b.mul(b.ramp(m, .5, .75), .4), c, "#c49a92"); c = b.mix(b.mul(b.sub(1.0, b.cavity(.12)), .7), c, "#2a1a28"); b.finish(c, .85, g, .8, .02)


def calm(name, color, dark, light):
    """The crown of a far tree: light from above, dark below, and soft dabs instead of leaves."""
    s = mats.Surface(name + "calm", sway=1); up = s.normal(1); i = s.cells(8.5, random=1.0, out=1); leafy = s.math("MULTIPLY", s.axis(0, i), 1.0); d = s.cells(8.5, random=1.0); n = s.noise(2.4, 2); lit = s.add(s.mul(up, .5), s.mul(s.sub(n, .5), .5))
    c = s.mix(s.ramp(lit, -.42, .30), s.mix(.25, dark, "#0c1420"), s.mix(.30, color, dark)); c = s.mix(s.mul(s.ramp(lit, .10, .62), .75), c, s.mix(.4, color, light)); c = s.mix(s.mul(s.ramp(leafy, .55, .85), .42), c, light); c = s.mix(s.mul(s.ramp(leafy, .42, .12), .50), c, s.mix(.2, dark, "#0c1420")); s.finish(s.mix(s.mul(s.ramp(d, .45, .75), .35), c, dark), .7)


def leaf(name, color, dark, light):
    s = mats.Surface(name, sway=1); s.soft = .42; i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; up = s.normal(1); n = s.noise(2.0, 2)
    c = s.mix(i, s.mix(.45, color, dark), color); c = s.mix(s.mul(s.ramp(i, .72, .95), .6), c, light); c = s.mix(s.mul(s.ramp(up, -.1, .9), .35), c, light); c = s.mix(s.mul(s.ramp(n, .5, .75), .35), c, dark)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .85), c, s.mix(.4, dark, "#0c1420")); s.finish(c, .62)
    d = mats.Surface(name + "deep", sway=1); d.finish(d.mix(.55, dark, "#0c1420"), .8)


ALL = {"house0": house_saddle, "house1": house_hat, "house2": house_dome, "lamp": lamp, "fence": fence, "bridge": bridge, "well": well,
       "tree0": tree_round, "tree1": tree_tall, "tree2": tree_blossom, "bush0": lambda s: bush(s, 0), "bush1": lambda s: bush(s, 1),
       "rock0": lambda s: rock(s, 0), "rock1": lambda s: rock(s, 1), "rock2": lambda s: rock(s, 2), "rim0": lambda s: rim(s, 0), "rim1": lambda s: rim(s, 1), "rim2": lambda s: rim(s, 2), "flower0": lambda s: flower(s, 0), "flower1": lambda s: flower(s, 1)}


def build(names):
    st = Studio("village", 1024, ao=.12, margin=.0028); surfaces()
    for i, n in enumerate(names):
        st.model(n, ((i % 6) * 6.0, 0, (i // 6) * -6.0)); ALL[n](st)
    for k in range(3):
        if f"house{k}" not in names: continue
        st.model(f"house{k}burned", (k * 6.0, 0, 9.0)); charred(st, k)
        # The burned house uses the walls of the whole one, with the same texture area. Flag w = 0.5 tells the shader to add soot (1 is sway).
        st.share(f"house{k}", f"house{k}burned", WALLS, w=.5)
    return st


if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = build(names); say(st.triangles())
    if "count" in DO: sys.exit()
    st.heavy(20); V = []
    for n in names:
        p = st.place[n]; s, h = {"h": (3.4, 1.15), "t": (3.0, 1.25), "l": (1.9, .7), "f": (1.3, .25), "b": (2.8, .4) if n == "bridge" else (1.1, .25), "w": (2.0, .8), "r": (3.0, .9) if n[:3] == "rim" else (1.3, .3)}[n[0]]
        c = tuple(p + [0, h, 0]); V += [(28, 14, c, s), (180 + 30, 22, c, s)] if n[0] in "htwb" else [(25, 14, c, s)]
    if len(names) == 1: V = [(0, 8, V[0][2], V[0][3]), (90, 8, V[0][2], V[0][3])] + V
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/village-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=24, size=520)
    if "bake" in DO: st.bake(tint=(.30, .32, .52))
    if "bake" in DO or "mesh" in DO: st.write((66, 58))
