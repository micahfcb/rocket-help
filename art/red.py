"""The village on the red planet, its rocks and hot springs, and the things that the sleeping animal swallowed.
    python art/red.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]
The animal itself is made in art/sleeper.py.

Checklist, written before the first shape
 1. Third world: everything is round and made by hand of clay. No timber frames, no logs, no tiles on the roofs.
 2. Three houses that differ as black shapes: a drum under a tent, a tower of two drums with a terrace, a beehive with a small one.
 3. Roofs and awnings are striped cloth, pulled over ropes, with a hem that hangs in bows. They sway and let the sun through.
 4. Clay is thick: deep doors and windows, soft edges, marks of hands, a paler rim on top, dark cracks near the ground.
 5. Teal is the one cool color: curtains, glazed tiles, water, lichen. Nothing else is blue or green, except the cactus in dull olive.
 6. Rock comes in flat layers that broke at different depths, with gullies down the sides and scree at the foot.
 7. The cactus has a character: a thick ribbed trunk, arms that hold round heads, one flower.
 8. The spring steps down in basins with dripping rims. The water is flat, clear and brighter toward the shore.
 9. Inside the belly things are old and loved: a street lamp that still burns, a clock with a face, a comet with a blue heart.
10. Everything on the ground goes 0.15 m into it.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import studio
from studio import Studio, say
import mats
from village import _fine, _flat, arch, frame_ring, no_floor, soft_box

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO and not a.startswith("to=")]
studio.MODELS = next((a[3:] for a in sys.argv if a.startswith("to=")), studio.MODELS)
rnd = np.random.RandomState(21)
HI = lambda d, a, b: a if d else b
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
gauss = lambda x, m, w: np.exp(-((x - m) / w) ** 2)


def alone(st, off, his, los):
    """While baking, moves the parts added since these counts to an empty place, so that nothing that crosses them leaves marks."""
    if "bake" not in DO: return
    for i in range(his, len(st.his)): g, mat, hard, m = st.his[i]; key = f"{m}/{off}"; st.place[key] = st.place[m] + np.array(off, float); st.his[i] = (g, mat, hard, key)
    for p in st.los[los:]: p.aside = np.array(off, float)


def open_top(g, y): return Geo(g.v, [q for q in g.f if g.v[list(q), 1].min() > -.14 or g.v[list(q), 1].max() > y], g.seams)


# ------------------------------------------------------------------ clay

def drum(st, c, prof, mat="clay", n=14, dens=.85, cage=.11):
    """A thrown wall: a turned form with marks of hands, never quite round."""
    c = np.array(c, float)
    def form(d):
        g = lathe([q for i, q in enumerate(prof) if i != 1] if not d else np.concatenate([resample(np.array(prof[i:i + 2], float), 12)[:-1] for i in range(len(prof) - 1)] + [np.array([prof[-1]], float)]), HI(d, 150, n)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); w = 1 + .018 * np.sin(a * 2 + c[0] * 3) + .012 * np.sin(a * 3 + 1); g = Geo(g.v * np.stack([w, np.ones(len(w)), w], 1), g.f, g.seams)
        if d: p = g.v; g = push(g, fbm(p, 1.5, 3, 4) * .022 + np.maximum(0, noise(p * [1, 2.2, 1], 3.2, 7)) * .016 - np.exp(-(noise(p, 1.5, 13) / .022) ** 2) * .016 * smoothstep(.9, .0, p[:, 1]) - np.maximum(0, noise(p, 6, 9) - .45) * .05)
        return g.move(*c)
    st.both(form, mat, cage=cage, dens=dens)


def tiles(st, c, r, y, n=30, s=.105):
    """A band of glazed tiles, pressed into the wet clay."""
    st.hi(join(*[bevel(box(TAU * r / n * .86, s, .06), .012, 2).move(0, y, r + .022).rot("y", 360 * (i + .5) / n) for i in range(n)]).move(c[0], 0, c[2]), "glaze")


def opening(st, put, w, h, kind):
    """A deep hole in the thick wall with a soft rim. put: moves a form from the wall (z outward, foot at 0) into place."""
    o = lambda d: np.array(arch(w, h, HI(d, 26, 5))) if kind != "round" else np.array([(math.sin(a) * w / 2, h / 2 - math.cos(a) * h / 2) for a in np.arange(HI(d, 40, 8)) / HI(d, 40, 8) * TAU])[::1]
    ring = lambda d: (lambda g: push(g, fbm(g.v, 5, 2, 3) * .008) if d else g)(frame_ring(o(d), .085, .085, -.06, d, .030)); st.both(lambda d: put(ring(d)), "rimclay", cage=.035, dens=1.0)
    if kind == "door":          # a curtain in soft folds, a little open at the foot
        def curtain(d):
            n, m = HI(d, 70, 1), HI(d, 30, 1); v = []
            for j in range(m + 1):
                y = h * j / m
                for i in range(n + 1): x = (i / n - .5) * w; top = h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x)); v.append((x, min(y, top), .050 + (.022 * math.sin(i / n * 34 + .8 * math.sin(j * .2)) * (1.1 - .5 * j / m) if d else 0)))
            g = Geo(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], []); return g
        st.hi(put(curtain(True)), "curtain"); st.lo(put(_flat(o(False), .055)), "curtain", cage=.05, dens=1.2)
        st.both(lambda d: put(soft_box(w + .34, .20, .30, .05, d, 4, .03, .02, 5).move(0, -.13, .15)), "rimclay", cage=.03, dens=.7)
    else:
        st.hi(put(prism(o(True), .01).move(0, 0, .004)), "pane"); st.lo(put(_flat(o(False), .010)), "pane", cage=.03, dens=1.3); st.hi(put(join(*[bevel(box(.024, h * 1.02, .03), .008, 2).rot("z", a).move(0, h / 2, .020) for a in ((0, 90) if kind == "round" else (0,))])), "stick")


def wall(c, r, turn, y, tilt=0.0): return lambda g: g.rot("x", -tilt).move(0, y, r).rot("y", turn).move(c[0], 0, c[2])


def beams(st, c, r, y, n, seed, mat="stick", out=.16):
    """Ends of the roof beams that stand out of the wall."""
    q = np.random.RandomState(seed)
    for i in range(n):
        a = 360 * i / n + q.uniform(-5, 5); k = lambda d: sweep([(0, y, r - .10), (0, y + .004, r + out * .5), (0, y, r + out)] if d else [(0, y, r - .05), (0, y, r + out)], .042, HI(d, 16, 4), up=(0, 1, 0)).rot("y", a).move(c[0], 0, c[2]); st.hi(k(True), mat); g = k(False); st.lo(Geo(g.v, g.f[:-2] + [g.f[-1]], g.seams), mat, cage=.012, dens=.6)


# ------------------------------------------------------------------ cloth

def tent(st, c, r, y0, y1, n, mat, seed, flap=.15):
    """Striped cloth over a pole in the middle and n ropes: a dip between the ropes, a hem that hangs in bows."""
    c = np.array(c, float); q = np.random.RandomState(seed); lift = q.uniform(-.05, .05, n)
    def skin(a, t):
        k = (a / TAU * n) % 1; near = np.cos(k * TAU) * .5 + .5; i = np.floor(a / TAU * n + .5).astype(int) % n; R = r * (1 + .045 * near)
        y = y1 - (y1 - y0) * (1.24 * t ** .72 - .24 * t ** 2.2) - .075 * (1 - near) * np.sin(np.clip(t, 0, 1) * 1.9) + lift[i] * near * t
        return np.stack([c[0] + np.sin(a) * R * t, y, c[2] + np.cos(a) * R * t], 1)
    def form(d):
        m = HI(d, 24 * n, 2 * n); a = np.arange(m) / m * TAU; ts = np.linspace(0, 1, 34)[1:] if d else [.30, .66, 1.0]; rows = [skin(a, np.full(m, t)) for t in ts]
        k = (a / TAU * n) % 1; bow = .55 + .45 * np.abs(np.sin(k * math.pi)); edge = rows[-1]; out = edge - c; out[:, 1] = 0; out /= np.linalg.norm(out, axis=1)[:, None]
        for h in (np.linspace(.12, 1, 8) if d else [1.0]): rows.append(edge + out * .035 * math.sin(h * 2) - np.stack([0 * a, flap * h * bow, 0 * a], 1))
        v = np.concatenate([[skin(np.zeros(1), np.zeros(1))[0]], *rows]); f = [(0, 1 + (i + 1) % m, 1 + i) for i in range(m)] + [(1 + j * m + i, 1 + j * m + (i + 1) % m, 1 + (j + 1) * m + (i + 1) % m, 1 + (j + 1) * m + i) for j in range(len(rows) - 1) for i in range(m)]
        g = Geo(v, f, [(1 + (len(rows) - 2) * m + i, 1 + (len(rows) - 2) * m + (i + 1) % m) for i in range(m)] if not d else []); g = g if normals(g)[0][1] > 0 else g.flip()
        if d: g = push(g, noise(g.v * [1, .3, 1], 5, seed) * .010 + .010 * np.sin(np.arctan2(g.v[:, 0] - c[0], g.v[:, 2] - c[2]) * n * 4) * smoothstep(r * .4, r, np.hypot(g.v[:, 0] - c[0], g.v[:, 2] - c[2])))
        inside = Geo(g.v - [0, .02, 0], [f[::-1] for f in g.f], g.seams); return g, inside
    h, hin = form(True); l, lin_ = form(False); m2 = 2 * n; lin_ = Geo(np.concatenate([lin_.v[:1] - [0, .65 * (y1 - y0), 0], lin_.v[1 + 2 * m2:1 + 3 * m2]]), [(0, 1 + i, 1 + (i + 1) % m2) for i in range(m2)], []); lin_ = lin_ if normals(lin_)[0][1] < 0 else lin_.flip(); first = len(st.his), len(st.los); st.hi(h, mat); st.lo(l, mat, cage=.09, dens=.9); alone(st, (0, 12 + seed, 0), *first)
    first = len(st.his), len(st.los); st.hi(hin, mat); st.lo(lin_, mat, cage=.35, dens=.30); alone(st, (0, 22 + seed, 0), *first)
    return lambda i: skin(np.array([TAU * i / n]), np.ones(1))[0]


def awning(st, a, b, depth, drop, mat, seed, turn=0.0, at=(0, 0, 0)):
    """A cloth from the wall (a to b) to two sticks in front."""
    a, b = np.array(a, float), np.array(b, float); put = lambda g: g.rot("y", turn).move(*at)
    def form(d):
        n, m = HI(d, 90, 6), HI(d, 60, 3); v = []
        for j in range(m + 2 + HI(d, 6, 0)):
            t = min(j / m, 1); h = max(0, j - m) / HI(d, 7, 1)
            for i in range(n + 1): u = i / n; p = a + (b - a) * u; sag = .10 * math.sin(math.pi * t) * (1 + .5 * math.sin(math.pi * u)); bow = .6 + .4 * abs(math.sin(u * math.pi * 3)); v.append((p[0], p[1] - drop * t - sag + .05 * (abs(2 * u - 1) ** 2) * t - .13 * h * bow, p[2] + depth * t + .02 * h))
        r = m + 2 + HI(d, 6, 0); f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(r - 1) for i in range(n)]; g = Geo(v, f, []); g = g if normals(g)[n + 2][1] > 0 else g.flip(); g = push(g, noise(g.v, 4, seed) * .012) if d else g
        return put(join(g, Geo(g.v - [0, .02, .004], [q[::-1] for q in g.f], [])))
    first = len(st.his), len(st.los); st.both(form, mat, cage=.05, dens=.8); alone(st, (0, 34 + seed, 0), *first)
    for p in (a, b): foot = (p[0] * 1.02, -.15, p[2] + depth); st.both(lambda d: put(sweep([foot, (p[0], p[1] - drop + .09, p[2] + depth - .01)], [.032, .024], HI(d, 14, 5), up=(1, 0, 0))), "stick", cage=.012, dens=.6)


# ------------------------------------------------------------------ houses. Door +z

def clay_tent(st):
    c = (0, 0, 0); drum(st, c, [(1.02, -.15), (.96, .02), (.92, .30), (.90, 1.10), (.93, 1.24), (.86, 1.30), (.0, 1.22)], n=14); tiles(st, c, .905, .98, 32); beams(st, c, .88, 1.13, 9, 3)
    opening(st, wall(c, .915, 8, .06), .50, .82, "door"); opening(st, wall(c, .90, 62, .42), .32, .36, "round"); opening(st, wall(c, .90, -52, .42), .32, .36, "round"); opening(st, wall(c, .90, 180, .42), .36, .40, "round")
    st.both(lambda d: sweep([(0, 1.1, 0), (.02, 2.45, 0)], [.05, .03], HI(d, 16, 5), up=(1, 0, 0)), "stick", cage=.012, dens=.6); rope = tent(st, c, 1.30, 1.42, 2.26, 8, "clothteal", 1)
    for i in range(8): p = rope(i); q = p * [.72, 0, .72] + [0, 1.20, 0]; st.both(lambda d: sweep([q, p - [0, .01, 0]], [.026, .020], HI(d, 12, 4), up=(1, 0, 0), caps=False), "stick", cage=.01, dens=.45)
    st.both(lambda d: ball(.075, HI(d, 30, 7), HI(d, 16, 4)).move(.02, 2.48, 0), "glaze", cage=.015, dens=1.0); pot(st, (.92, 0, .78), .36, 5)


def clay_tower(st):
    c = (-.10, 0, 0); drum(st, c, [(1.10, -.15), (1.04, .02), (1.00, .30), (.97, 1.12), (1.02, 1.30), (.95, 1.38), (.88, 1.24), (.0, 1.20)], n=14); u = (-.34, 0, -.18); drum(st, u, [(.60, 1.15), (.58, 1.5), (.56, 1.98), (.60, 2.08), (.54, 2.13), (.48, 2.06), (.0, 2.02)], n=10); beams(st, c, .96, 1.08, 6, 4); beams(st, u, .55, 1.90, 4, 5, out=.13); tiles(st, u, .575, 1.72, 22, .10)
    opening(st, wall(c, .985, 20, .06), .50, .84, "door"); opening(st, wall(c, .985, -38, .44), .32, .36, "round"); opening(st, wall(c, .985, 130, .44), .34, .38, "round"); opening(st, wall(u, .575, 20, 1.26), .32, .40, "arch")
    awning(st, (-.42, 1.32, .88), (.46, 1.32, .88), .62, .26, "clothplum", 2, 20, (-.10, 0, 0)); tent(st, (u[0], 0, u[2]), .80, 2.18, 2.72, 7, "clothplum", 3, .11); st.both(lambda d: sweep([(u[0], 2.0, u[2]), (u[0] + .02, 2.92, u[2])], [.04, .02], HI(d, 14, 5), up=(1, 0, 0)), "stick", cage=.01, dens=.6)
    st.both(lambda d: (lambda g: push(g, fbm(g.v, 3, 3, 2) * .012) if d else g)(lathe([(.15, 1.1), (.13, 1.55), (.17, 1.72), (.10, 1.90), (.075, 1.90), (.075, 1.8)], HI(d, 60, 8)).move(.52, 0, -.36)), "clay", cage=.03, dens=.8); pot(st, (.44, 1.24, .30), .26, 7)


def clay_hive(st):
    c = (-.22, 0, 0); dome = lambda r, h, n, y0=-.15: [(r * 1.07, y0), (r * 1.02, .02)] + [(r * math.cos(t) ** .75, h * math.sin(t)) for t in np.linspace(.16, 1.50, n)] + [(0, h * 1.01)]; drum(st, c, dome(1.12, 1.95, 5), n=14, dens=.8, cage=.10); s = (.98, 0, .20); drum(st, s, dome(.62, 1.12, 4), n=9, dens=.8, cage=.08)
    slope = lambda a, y, tilt, cc=c, r=1.12, h=1.95: wall(cc, r * math.cos(math.asin(min(.99, (y + .2) / h))) ** .75 + .02, a, y, tilt)
    opening(st, wall(c, 1.15, 6, .06, 9), .54, .88, "door"); opening(st, slope(-52, .56, 20), .34, .38, "round"); opening(st, slope(178, .56, 20), .36, .40, "round"); opening(st, wall(s, .565, 40, .34, 14), .26, .30, "round"); tiles(st, c, 1.075, .27, 36, .10)
    awning(st, (-.52, 1.32, .84), (.56, 1.32, .84), .80, .28, "clothsun", 4, 6, (-.22, 0, 0)); st.both(lambda d: (lambda g: push(g, fbm(g.v, 3, 3, 2) * .012) if d else g)(lathe([(.20, 1.78), (.16, 2.02), (.21, 2.14), (.15, 2.26), (.10, 2.26), (.10, 2.1)], HI(d, 60, 9)).move(-.22, 0, 0)), "rimclay", cage=.03, dens=.8)
    for i in range(6): a = i / 6 * TAU + .3; y = .95 + .35 * (i % 2); r = 1.12 * math.cos(math.asin((y) / 1.95)) ** .75; g = lambda d: sweep([(0, y, r - .08), (0, y + .02, r + .12)], .036, HI(d, 14, 4), up=(0, 1, 0)).rot("y", math.degrees(a)).move(*c); st.both(g, "stick", cage=.012, dens=.5)
    pot(st, (-1.10, 0, .92), .40, 8); pot(st, (-1.36, 0, .52), .26, 9)


def pot(st, at, h, seed, dens=.9):
    k = h / .72; P = [(.12, -.03), (.17, .0), (.27, .22), (.28, .36), (.20, .55), (.125, .62), (.17, .72), (.13, .72), (.09, .60), (.0, .55)]
    st.both(lambda d: (lambda g: push(g, fbm(g.v, 4, 3, seed) * .010 + .004 * np.sin(g.v[:, 1] * 90)) if d else g)(lathe([P[0], P[2], P[3], P[5], P[6], (.0, .66)] if not d else spline(P, 60), HI(d, 60, 8))).scale(k * (1 if d else 1.04), k, k * (1 if d else 1.04)).move(*at), "pot" if seed % 2 else "potteal", cage=.085 * k, dens=dens)


def ruin(st, k):
    """What the fire leaves: the walls with soot, black poles, no cloth."""
    q = np.random.RandomState(60 + k); hi, lo = [], []
    P = [[((0, 1.1, 0), (.10, 2.0, .06), .05), ((.55, 1.15, .4), (.10, 1.9, .06), .035), ((-.62, 1.15, .2), (.02, 1.62, .1), .035), ((.2, 1.15, -.62), (.5, 1.6, -.9), .03)], [((-.34, 2.0, -.18), (-.28, 2.62, -.14), .045), ((-.32, 1.05, 1.5), (-.36, -.1, 1.62), .035), ((.50, 1.2, 1.2), (.42, -.1, 1.45), .035), ((-.7, 2.05, .1), (-.2, 2.42, -.2), .03)], [((-.6, -.1, 1.5), (-.56, .95, 1.45), .035), ((.55, -.1, 1.45), (.36, .62, 1.52), .035), ((-.6, 1.2, .8), (.1, .84, 1.5), .03)]][k]
    for a, b, r in P: line = [a, (np.array(a) + b) / 2 + q.uniform(-.03, .03, 3), b]; st.hi((lambda g: push(g, fbm(g.v, 7, 3, k) * .012))(sweep(spline(line, 20), np.linspace(r, r * .6, 20), 14, up=(1, 0, .1))), "char"); st.lo(sweep([a, b], [r, r * .6], 5, up=(1, 0, .1)), "char", cage=.03, dens=.6)


# ------------------------------------------------------------------ plants and rocks

def cactus(st, k):
    """A thick ribbed trunk whose arms hold round heads. The far form is two sweeps and balls."""
    name = f"cactus{k}"; q = np.random.RandomState(80 + k); flutes = 11
    parts = [[([(0, -.2, 0), (.02, .8, 0), (-.03, 1.7, .02), (0, 2.25, 0)], .25, .46, (0, 2.55, 0)), ([(.12, .95, 0), (.52, 1.02, .05), (.72, 1.30, .08), (.74, 1.62, .08)], .15, .31, (.74, 1.80, .08)), ([(-.12, 1.25, 0), (-.46, 1.30, -.10), (-.62, 1.52, -.14), (-.63, 1.82, -.15)], .135, .27, (-.63, 1.98, -.15))],
             [([(0, -.2, 0), (.03, .30, 0), (.12, .72, 0)], .25, .46, (.18, 1.00, 0)), ([(.10, .30, .06), (-.30, .38, .16), (-.50, .58, .20)], .14, .25, (-.56, .78, .22)), ([(.42, 1.22, .05), (.50, 1.32, .06), (.54, 1.38, .06)], .07, .14, (.57, 1.46, .07))]][k]
    def ribbed(g, axis_c, amount, fl, seed):
        a = np.arctan2(g.v[:, 0] - axis_c[0], g.v[:, 2] - axis_c[2]); return push(g, np.abs(np.cos(a * fl / 2)) ** .7 * amount - amount * .5 + fbm(g.v, 4, 2, seed) * .008)
    far = []
    for i, (path, r, R, c) in enumerate(parts):
        c = np.array(c); n = len(path); rad = lambda m: np.interp(np.linspace(0, 1, m), [0, .3, 1], [r * 1.05, r, r * .82])
        h = sweep(spline(path, 70), rad(70), 90, up=(0, 0, 1), shape=lambda a: 1 + .10 * abs(math.cos(a * 4.5)) ** .7); st.hi(push(h, fbm(h.v, 4, 3, i) * .010), "cactus"); low = sweep(path, rad(n), 8 if i == 0 else 6, up=(0, 0, 1), caps=False); st.lo(low, "cactus", cage=.05, dens=.8)
        first = len(st.his), len(st.los); st.hi(ribbed(ball(R, 160, 60, .92).move(*c), c, R * .13, flutes, i), "cactushead"); st.lo(ball(R * 1.03, [12, 9, 8][i], [7, 5, 5][i], .92).move(*c), "cactushead", cage=.06, dens=.85); alone(st, (0, 10 + 4 * i, 0), *first); far.append((path, r, R, c, i))
        m = 46; a = q.uniform(0, TAU, m); y = q.uniform(-.4, .95, m); s = np.sqrt(1 - y * y); P = np.stack([np.sin(a) * s, y * .92, np.cos(a) * s], 1) * R * 1.05 + c; first = len(st.his); st.hi(join(*[ico(.014, 1).move(*p) for p in P]), "spine"); alone(st, (0, 10 + 4 * i, 0), first, len(st.los))
        if i == k:          # one flower, on the highest head or on the low arm
            t = c + [0, R * .90, 0]
            def flower(d):
                out = []
                for j in range(6): a = j / 6 * TAU; o = np.array([math.sin(a), 0, math.cos(a)]); sd = np.array([math.cos(a), 0, -math.sin(a)]); w = .055; g = Geo([t + sd * -w * .4, t + sd * w * .4, t + o * .10 + sd * w + [0, .07, 0], t + o * .15 + [0, .10, 0], t + o * .10 - sd * w + [0, .07, 0]], [(0, 1, 2, 3, 4)], []); g = g if normals(g)[3][1] > 0 else g.flip(); out += [g, Geo(g.v - [0, .030, 0], [g.f[0][::-1]], [])]
                return join(*out)
            st.both(flower, "flower", cage=.012, dens=.8); alone(st, (0, 26, 0), len(st.his) - 1, len(st.los) - 1)
    st.model(name + "far", st.place[name])
    for path, r, R, c, i in far:
        st.lo(sweep([path[0], path[-1]] if i == 0 else [path[0], path[1], path[-1]], [r, r * .85] if i == 0 else [r] * 3, 5 if i == 0 else 4, up=(0, 0, 1), caps=False), "cactus", cage=.15, dens=.4); st.lo(ball(R * 1.10, 7 if i == 0 else 6, 4, .92).move(*c), "cactushead", cage=.18, dens=.45); alone(st, (0, 10 + 4 * i, 0), len(st.his), len(st.los) - 1)


def layers(p, n, seed, size=.34, deep=.10):
    """Flat layers that broke at different depths, gullies down the sides, chips."""
    steep = 1 - smoothstep(.6, .92, np.abs(n[:, 1])); h = (p[:, 1] + .22 * noise(p, .35, seed) + .06 * noise(p, 1.4, seed + 1)) / size; fr = h - np.floor(h); shelf = smoothstep(.0, .16, fr) * smoothstep(1.0, .70, fr); hard = .5 + .5 * np.sin(np.floor(h) * 2.4 + seed)
    a = np.arctan2(p[:, 0], p[:, 2]); gully = np.maximum(0, noise(np.stack([np.sin(a) * 2.2, p[:, 1] * .16, np.cos(a) * 2.2], 1), 1.6, seed + 5) - .10)
    return steep * (shelf * deep * (.3 + hard) - deep * .6 - gully * deep * 2.6) + fbm(p, 1.6, 4, seed + 7) * .035 - np.maximum(0, noise(p, 3.4, seed + 9) - .40) * .20


def open_foot(g): return Geo(g.v, [q for q in g.f if g.v[list(q), 1].max() > -.12], [])          # without what lies in the sand


def mesa(st, k):
    """A table of rock in steps, with scree at the foot."""
    S = [(9, [(1.95, -.3), (1.70, .35), (1.32, .95), (1.20, 1.0), (1.10, 2.35), (1.24, 2.45), (1.16, 3.05), (.62, 3.15)], 1), (8, [(1.35, -.3), (1.10, .40), (.72, 1.1), (.60, 2.6), (.78, 2.75), (.86, 3.35), (.70, 4.25), (.30, 4.35)], 2), (10, [(2.60, -.3), (2.25, .30), (1.75, .75), (1.62, .80), (1.55, 1.45), (1.66, 1.50), (1.58, 1.90), (.85, 1.98)], 3)][k]; n, prof, seed = S; q = np.random.RandomState(90 + k); a = (np.arange(n) + q.uniform(-.28, .28, n)) / n * TAU; w = q.uniform(.82, 1.16, n); v = []
    for r, y in prof: j = q.uniform(.95, 1.05, n); v += [(math.sin(t) * r * s * u * 1.12, y + (.05 * q.normal() if 0 < y < prof[-1][1] else 0), math.cos(t) * r * s * u * .92) for t, s, u in zip(a, w, j)]
    m = len(prof); f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)] + [tuple(range((m - 1) * n, m * n))]; g = Geo(v, f, [(j * n, (j + 1) * n) for j in range(m - 1)]); g = g if normals(g)[(m // 2) * n] @ (np.array(v[(m // 2) * n]) * [1, 0, 1]) > 0 else g.flip()
    solid = Geo(g.v, g.f + [tuple(range(n))], g.seams); fine = _fine(bevel(solid, .05, 2, 20), .075); h = push(fine, layers(fine.v, normals(fine), seed)); st.hi(h, "redrock", hard=60); st.lo(open_foot(reduce(h, 340)), "redrock", cage=.16, dens=.42, hard=50)


def rock_arch(st):
    path = [(-1.75, -.35, 0), (-1.62, .9, .05), (-1.25, 2.1, .02), (-.35, 2.85, 0), (.65, 2.72, -.03), (1.38, 1.9, 0), (1.70, .8, .06), (1.85, -.35, .08)]; R = [.92, .66, .56, .46, .44, .50, .62, .95]
    f = lambda d: sweep(spline(path, HI(d, 170, 11)), np.interp(np.linspace(0, 1, HI(d, 170, 11)), np.linspace(0, 1, 8), R), HI(d, 90, 8), up=(0, 0, 1), caps=False)
    h = f(True); h = push(h, layers(h.v, normals(h), 4, .30, .085)); st.hi(h, "redrock", hard=60); st.lo(open_foot(reduce(h, 360)), "redrock", cage=.14, dens=.5, hard=60)
    for x, z, r in ((-1.0, .75, .34), (1.2, .85, .42), (1.75, -.85, .30)): g = cut(box(2 * r, 1.4 * r, 1.7 * r), [(unit(n) * r * .75, unit(n)) for n in np.random.RandomState(int(r * 100)).normal(size=(5, 3))]).rot("y", r * 400).move(x, r * .3, z); h = _fine(bevel(g, .03, 2, 20), .05); st.hi(push(h, fbm(h.v, 2, 4, 3) * .04), "redrock", hard=60); st.lo(no_floor(g), "redrock", cage=.06, dens=.5, hard=30)


def spring(st):
    """Hot water that runs down through four basins. The highest lies at the back."""
    for i, (x, y, z, r) in enumerate(((-.10, .92, -.95, .78), (.80, .60, -.20, .72), (-.62, .42, .30, .80), (.42, .20, .98, .74))):
        q = np.random.RandomState(110 + i); w = lambda a: 1 + .10 * np.sin(a * 2 + i) + .06 * np.sin(a * 3 + i * 2); prof = [(r * 1.42, -y - .18), (r * 1.16, -y * .45), (r * 1.03, -.06), (r * 1.00, .035), (r * .93, .04), (r * .88, -.05)]
        def form(d):
            g = lathe(prof if not d else np.concatenate([resample(np.array(prof[j:j + 2]), 16)[:-1] for j in range(5)] + [np.array([prof[-1]])]), HI(d, 200, 10)); a = np.arctan2(g.v[:, 0], g.v[:, 2]); g = Geo(g.v * np.stack([w(a), np.ones(len(a)), w(a)], 1), g.f, g.seams)
            if d: drip = np.abs(np.sin(a * 13 + 2 * noise(g.v, 1.2, i))) ** .6; g = push(g, (drip - .5) * .055 * smoothstep(.0, -.12, g.v[:, 1]) + fbm(g.v, 3, 4, i) * .022)
            return g.move(x, y, z)
        first = len(st.his), len(st.los); st.hi(form(True), "sinter"); st.lo(form(False), "sinter", cage=.09, dens=.7); disc = lambda d: (lambda g: g if normals(g)[0][1] > 0 else g.flip())((lambda g: Geo(g.v * np.stack([w(np.arctan2(g.v[:, 0], g.v[:, 2])), np.ones(len(g.v)), w(np.arctan2(g.v[:, 0], g.v[:, 2]))], 1), g.f, []))(lathe([(r * .93, -.008), (r * .5, -.008), (0, -.008)] if d else [(r * .93, -.008), (0, -.008)], HI(d, 60, 10)))).move(x, y, z); st.both(disc, "spa", cage=.05, dens=.8); alone(st, (0, 8 + 5 * i, 0), *first)


# ------------------------------------------------------------------ small things

def jar(st): pot(st, (0, 0, 0), .78, 11, 1.1)


def chime(st):
    """Clay bells and glazed tubes on a bent stick. The cloth flag lets it swing with the wind of the breath."""
    st.both(lambda d: sweep(spline([(-.42, -.15, 0), (-.40, .8, 0), (-.26, 1.55, 0), (.10, 1.78, 0), (.34, 1.66, 0)], HI(d, 60, 7)), np.linspace(.050, .022, HI(d, 60, 7)), HI(d, 16, 5), up=(0, 0, 1)), "stick", cage=.015, dens=.9)
    st.both(lambda d: lathe([(.0, 1.44), (.17, 1.40), (.19, 1.36), (.17, 1.34), (0, 1.35)], HI(d, 50, 9)).move(.22, 0, 0), "hang", cage=.02, dens=1.0); st.both(lambda d: sweep([(.22, 1.44, 0), (.24, 1.70, 0)], .008, HI(d, 8, 3), up=(1, 0, 0), caps=False), "hang", cage=.01, dens=.5)
    for i in range(5): a = i / 5 * TAU; L = .34 + .09 * i; x, z = .22 + .13 * math.sin(a), .13 * math.cos(a); st.both(lambda d: lathe([(.026, 1.29), (.028, 1.27 - L * .8), (.044, 1.27 - L)] if not d else spline([(.012, 1.30), (.026, 1.27), (.030, 1.27 - L * .8), (.044, 1.27 - L)], 24), HI(d, 30, 5)).move(x, 0, z), "hangglaze", cage=.012, dens=1.0)


def feather(st):
    """White and fluffy. A dark tint (instanceColor) makes the painted one that falls in space. Lies in the plane x, y; tip up."""
    line = lambda n: spline([(0, -.62, 0), (.02, -.2, .05), (.05, .25, .05), (.16, .66, -.03)], n)
    def vane(d):
        n, m = HI(d, 130, 7), HI(d, 20, 2); mid = line(n + 1); t = np.linspace(0, 1, n + 1); tn = np.gradient(mid, axis=0); tn /= np.linalg.norm(tn, axis=1)[:, None]; sd = np.cross(tn, [0, 0, 1.]); w = .25 * np.clip(np.sin(np.clip((t - .16) / .84, 0, 1) * 3.08), 0, 1) ** .55; v = []
        for i in range(n + 1):
            for j in range(m + 1): u = j / m * 2 - 1; notch = 1 - (.16 * max(0, math.sin(i * .75 + (3 if u > 0 else 0))) ** 6 if d else 0); v.append(mid[i] + sd[i] * u * w[i] * notch + tn[i] * abs(u) * .10 * w[i] / .21 + np.array([0, 0, -.05 * u * u + (.006 * math.sin(i * 1.5 + abs(u) * 5) if d else 0)]))
        g = Geo(v, [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)], []); g = g if normals(g)[len(v) // 2][2] > 0 else g.flip(); return join(g, Geo(g.v - [0, 0, .010], [q[::-1] for q in g.f], []))
    st.both(vane, "down", cage=.03, dens=1.3); st.both(lambda d: sweep(line(HI(d, 60, 6)), np.linspace(.022, .005, HI(d, 60, 6)), HI(d, 14, 4), up=(1, 0, 0)), "quill", cage=.012, dens=.9)


def rib(st):
    """One frame of the hull that is a rib: an arch 9 m wide and 6 m tall inside, foot to foot along x."""
    path = [(math.sin(a) * 4.9 * (1 + .06 * math.cos(a * 2)), -.6 + 6.6 * max(0, math.cos(a)) ** .72 if abs(a) < math.pi / 2 else -.6, 0) for a in np.linspace(-1.56, 1.56, 15)]
    def form(d):
        n = HI(d, 260, 15); g = sweep(spline(path, n), np.interp(np.linspace(0, 1, n), [0, .2, .5, .8, 1], [.46, .36, .30, .36, .46]), HI(d, 60, 6), up=(0, 0, 1), caps=False, shape=lambda a: 1 / (abs(math.cos(a)) ** 3 + abs(math.sin(a)) ** 3) ** (1 / 3))
        return push(g, fbm(g.v, .9, 4, 3) * .06 - np.exp(-(noise(g.v * [.6, .6, 2.2], 1.4, 8) / .04) ** 2) * .05) if d else g
    st.both(form, "ribbone", cage=.20, dens=.35)
    for s in (-1, 1): st.both(lambda d: (lambda g: push(g, fbm(g.v, 2, 3, 4) * .03) if d else g)(ball(.62, HI(d, 60, 9), HI(d, 30, 5), .8).move(s * 4.75, -.30, 0)), "ribbone", cage=.22, dens=.4)


def street_lamp(st):
    st.both(lambda d: lathe(fillet([(.30, -.15), (.30, .06), (.20, .14), (.16, .42), (.085, .56), (.065, 1.5), (.085, 1.56), (.05, 1.64), (.045, 2.30), (.08, 2.36), (.05, 2.42), (.0, 2.43)], .02, HI(d, 4, 0)), HI(d, 70, 8)), "iron", cage=.025, dens=.9)
    st.both(lambda d: sweep([(-.32, 2.08, 0), (.32, 2.08, 0)], .022, HI(d, 14, 5), up=(0, 1, 0)), "iron", cage=.012, dens=.7); glass = lambda d: lathe([(.11, 2.42), (.20, 2.84)], 4, start=45) if not d else lathe([(.11, 2.42), (.20, 2.84)], 4, start=45); st.both(glass, "lampglow", cage=.02, dens=1.4)
    st.both(lambda d: lathe(fillet([(.27, 2.83), (.27, 2.88), (.12, 3.02), (.10, 3.10), (.0, 3.13)], .008, HI(d, 3, 0)), 4, start=45), "iron", cage=.02, dens=1.0); st.both(lambda d: ball(.05, HI(d, 24, 6), HI(d, 14, 4)).move(0, 3.16, 0), "brass", cage=.012, dens=.9)
    st.hi(join(*[sweep([(math.sin(a) * .115, 2.42, math.cos(a) * .115), (math.sin(a) * .205, 2.85, math.cos(a) * .205)], .014, 8, up=(1, 0, .2)) for a in np.arange(4) / 4 * TAU + math.pi / 4], *[lathe([(r, y - .02), (r + .02, y), (r, y + .02)], 40) for r, y in ((.066, .9), (.064, 1.2))]), "iron")


def clock(st):
    """An old station clock with two sides. Bones: hour and minute, they turn around z. Origin at the foot, 1.75 m tall."""
    c = np.array([0, 1.12, 0]); st.both(lambda d: lathe(fillet([(.0, -.13), (.56, -.13), (.62, -.10), (.62, .10), (.56, .13), (.0, .13)], .02, HI(d, 4, 0)), HI(d, 120, 18)).rot("x", 90).move(*c), "brass", cage=.03, dens=.8)
    for s in (1, -1): st.lo(lathe([(.545, .134), (0, .134)], 18).rot("x", 90 if s > 0 else -90).move(*c), "dial", cage=.03, dens=1.2, hard=30); st.hi(lathe([(.50, .131), (0, .131)], 80).rot("x", 90 if s > 0 else -90).move(*c), "dial"); st.hi(join(*[bevel(box(.045 if i % 3 else .065, .10 if i % 3 else .15, .012), .003, 1).move(0, .40, .140).rot("z", 30 * i) for i in range(12)]).rot("y", 0 if s > 0 else 180).move(*c), "lash")
    st.both(lambda d: lathe(fillet([(.34, -.15), (.34, .04), (.24, .10), (.10, .30), (.09, .52)], .02, HI(d, 4, 0)), HI(d, 60, 9)), "iron", cage=.025, dens=.8); st.both(lambda d: lathe(fillet([(.16, 1.72), (.10, 1.80), (.05, 1.92), (.0, 1.94)], .01, HI(d, 3, 0)), HI(d, 40, 8)), "brass", cage=.02, dens=.8)
    st.bone("hour", c); st.bone("minute", c)
    for n, L, w, z in (("hour", .26, .055, .155), ("minute", .40, .038, .170)): st.both(lambda d: join(*[prism([(-w * .6, -.08), (w * .6, -.08), (w, L * .7), (0, L), (-w, L * .7)], .014).move(0, 0, s * z) for s in (1, -1)]).move(*c), "lash", bone=n, cage=.01, dens=.9); alone(st, (0, 6 if n == "hour" else 9, 0), len(st.his) - 1, len(st.los) - 1)


def comet(st):
    """The small star that it swallowed: a dark crust, cracked open, blue light in the heart. 1.8 m across."""
    base = melt([ico(.78, 4), ico(.42, 3).move(.42, .30, .20), ico(.40, 3).move(-.40, -.22, .30), ico(.36, 3).move(-.10, .46, -.36), ico(.34, 3).move(.20, -.48, -.25)], .035, 5); p = base.v; seeds = np.random.RandomState(4).normal(size=(17, 3)); seeds = seeds / np.linalg.norm(seeds, axis=1)[:, None] * .85; a, b, _ = cells(p, seeds); crack = smoothstep(.10, .0, b - a)
    st.hi(push(base, fbm(p, 2.4, 4, 5) * .05 - crack * .13 - np.maximum(0, noise(p, 2.6, 6) - .3) * .25), "crust"); st.lo(reduce(melt([ico(.80, 3), ico(.44, 2).move(.42, .30, .20), ico(.42, 2).move(-.40, -.22, .30), ico(.38, 2).move(-.10, .46, -.36), ico(.36, 2).move(.20, -.48, -.25)], .10, 4), 300), "crust", cage=.12, dens=1.0)


# ------------------------------------------------------------------ surfaces

def striped(name, a, b, centre, n, dusty="#e8c090"):
    """Woven stripes from the pole to the hem, faded by the sun. centre None: stripes along x."""
    s = mats.Surface(name, sway=1); s.soft = .25; x, z = s.axis(0), s.axis(2); wob = s.mul(s.sub(s.noise(2, 2), .5), .05)
    v = s.math("SINE", s.mul(s.add(s.math("ARCTAN2", s.sub(x, centre[0]), s.sub(z, centre[1])), wob), n)) if centre is not None else s.math("SINE", s.mul(s.add(x, wob), n))
    c = s.mix(s.ramp(v, -.10, .10), a, b); c = s.mix(s.mul(s.ramp(s.noise(1.6, 4), .45, .75), .30), c, dusty); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .4), c, "#4a2434"); return s.finish(c, .86, s.add(s.noise(60, 2, s.stretch(1, .3, 1)), s.noise(4, 3)), .25, .008)


def drop(st):
    """A ball of lake water that floats: heavy at the bottom, bright where the light comes out below, with a window of light on both sides."""
    q = np.random.RandomState(9); body = lambda d: (lambda g: Geo(g.v * [1, 1, 1] + np.stack([0 * g.v[:, 0], .05 * np.maximum(0, g.v[:, 1]) ** 3, 0 * g.v[:, 0]], 1), g.f, g.seams))(ball(.72, HI(d, 90, 17), HI(d, 50, 11), .97)); st.both(body, "lakewater", cage=.05, dens=1.3)
    on = lambda g, a, b: g.move(0, 0, .705).rot("x", -b).rot("y", a)
    for a in (-32, 148): st.hi(on(ball(.12, 30, 16).scale(1.35, .72, .10).rot("z", 28), a, 40), "shine"); st.hi(on(ball(.045, 20, 10).scale(1, 1, .2), a + 26, 26), "shine"); ts = np.linspace(0, 1, 40); st.hi(sweep([(.700 * math.cos(-.62 - .10 * math.sin(math.pi * t)) * math.sin(math.radians(a + 38 + 62 * t)), .700 * math.sin(-.62 - .10 * math.sin(math.pi * t)), .700 * math.cos(-.62 - .10 * math.sin(math.pi * t)) * math.cos(math.radians(a + 38 + 62 * t))) for t in ts], .002 + .036 * np.sin(ts * math.pi) ** .7, 14, up=(0, 1, 0)), "shine")
    st.hi(join(*[on(ball(q.uniform(.02, .05), 18, 10).scale(1, 1, .25), q.uniform(0, 360), q.uniform(-50, 5)) for _ in range(12)]), "bubble")


def surfaces():
    for nm, a, b in (("clay", "#d9a878", "#f0cfa2"), ("rimclay", "#e8c296", "#fbe4c0")):
        s = mats.Surface(nm); n = s.noise(1.6, 5); c = s.mix(s.ramp(n, .3, .7), a, b); low = s.ramp(s.add(s.axis(1), s.mul(s.noise(3, 4), .35)), .55, .12); c = s.mix(s.mul(low, .65), c, "#a85c3e"); c = s.mix(s.mul(s.edge(.035), .5), c, "#fff0d4"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .75), c, "#7a3e34"); s.finish(c, .86, s.add(s.noise(6, 5), s.noise(30, 3)), .35, .014)
    for nm, a, b in (("glaze", "#0e8272", "#3cd0ae"), ("hangglaze", "#0e8272", "#3cd0ae")): s = mats.Surface(nm, sway=1 if nm[0] == "h" else 0); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; s.finish(s.mix(s.mul(s.edge(.012), .6), s.mix(s.add(s.mul(i, .7), s.mul(s.noise(9, 3), .3)), a, b), "#e0fff4"), .16)
    s = mats.Surface("curtain"); c = s.mix(s.noise(3, 3), "#0f8474", "#2bb89a"); band = s.ramp(s.math("SINE", s.mul(s.axis(1), 26)), .80, .95); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .75), s.mix(s.mul(band, .8), c, "#f4deb0"), "#0a343f"), .85, s.noise(60, 2), .2, .004)
    p = mats.Surface("pane", glow=1.0); p.finish(p.mix(p.ramp(p.noise(3, 2), .3, .7), "#ff9a34", "#ffcc66"), .16); mats.wood("stick", "#a87a50", "#5e3c2c", (4, 1, 4), .75)
    striped("clothteal", "#17917e", "#f6e2ba", (0, 0), 12); striped("clothplum", "#8e3a5a", "#f6e2ba", None, 26); striped("clothsun", "#e09a34", "#f8e6c0", None, 24)
    for nm, a, b in (("pot", "#b05a38", "#d88a58"), ("potteal", "#b86a44", "#e0a070")): s = mats.Surface(nm); y = s.axis(1); c = s.mix(s.noise(3, 4), a, b); c = s.mix(s.ramp(s.cavity(.10), .9, .2), c, "#5a2a26"); drip = s.ramp(s.add(s.noise(3.2, 3), s.mul(s.normal(1), .35)), .48, .56); c = s.mix(drip, c, "#17917e") if nm == "potteal" else s.mix(s.mul(drip, .75), c, "#f2d6a4"); s.finish(s.mix(s.mul(s.edge(.02), .5), c, "#fff0d8"), .45, s.noise(9, 4), .3, .008)
    mats.wood("char", "#3a3236", "#121014", (7, 7, 7), .9); mats.plain("lash", "#2a1a26", .5); mats.plain("spine", "#fff0c8", .6)
    for nm, a, b in (("cactus", "#5c6a3a", "#8c9a50"), ("cactushead", "#6a7a40", "#a8b05c")): s = mats.Surface(nm); s.soft = .2; r = s.sub(1.0, s.cavity(.09)); c = s.mix(s.noise(2, 4), a, b); c = s.mix(s.mul(r, .85), c, "#2c3a30"); c = s.mix(s.mul(s.edge(.03), .45), c, "#e0dc98"); s.finish(s.mix(s.mul(s.ramp(s.axis(1), .35, -.05), .6), c, "#a8683e"), .7, s.noise(12, 3), .3, .008)
    mats.plain("flower", "#ff6a8a", .5, vary=.2).soft = .8
    s = mats.Surface("redrock"); s.soft = .1; h = s.add(s.axis(1), s.mul(s.noise(.35, 3), .5)); n = s.n.new("ShaderNodeCombineXYZ"); s.l.new(h, n.inputs[1]); a = s.noise(2.1, 2, n.outputs[0]); b = s.noise(6.0, 2, n.outputs[0]); c = s.mix(s.ramp(a, .36, .50), "#5e2c40", "#9c4830"); c = s.mix(s.ramp(a, .52, .64), c, "#c97a4a"); c = s.mix(s.mul(s.ramp(b, .58, .66), .75), c, "#f0d0a0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.30)), .75), c, "#401a2e"); c = s.mix(s.mul(s.edge(.05), .55), c, "#ffdcb0")
    up = s.mul(s.ramp(s.normal(1), .62, .90), s.ramp(s.noise(1.1, 5), .34, .58)); foot = s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(1, 3), .5), .7)), .45, .0); c = s.mix(s.mul(s.big(up, foot), .85), c, s.mix(s.noise(2, 3), "#c98c56", "#ecc48c")); s.finish(c, .88, s.add(s.noise(4, 6), s.noise(14, 3)), .5, .03)
    l = mats.Surface("sinter"); n = l.noise(3.5, 5); c = l.mix(l.ramp(n, .3, .7), "#e8c8a0", "#fff2dc"); inner = l.mul(l.ramp(l.normal(1), .3, .0), l.ramp(l.cavity(.18), .85, .35)); c = l.mix(l.mul(l.sub(1.0, l.cavity(.10)), .7), c, "#b0684a"); c = l.mix(l.mul(l.ramp(l.noise(2, 3, l.stretch(5, .5, 5)), .52, .62), .5), c, "#d98a5a"); l.finish(l.mix(l.mul(l.edge(.03), .7), c, "#ffffff"), .55, n, .4, .012)
    s = mats.Surface("spa", glow=.10); shore = s.sub(1.0, s.ramp(s.cavity(.13), .55, .95)); s.finish(s.mix(s.mul(shore, .8), s.mix(s.noise(1.6, 3), "#088a7a", "#2ccaa6"), "#8ce8d4"), .06, s.noise(5, 2), .10, .01)
    s = mats.Surface("hang", sway=1); s.finish(s.mix(s.noise(5, 3), "#b06a40", "#e0a870"), .7); mats.plain("down", "#fbf6ee", .85, vary=.12); mats.plain("quill", "#f0dcc0", .5, vary=.1)
    s = mats.Surface("ribbone"); g = s.noise(1.6, 5, s.stretch(1, 1, 3)); c = s.mix(s.ramp(g, .3, .7), "#b87848", "#f0cc94"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.40)), .8), c, "#5a2a26"); s.finish(s.mix(s.mul(s.edge(.10), .5), c, "#fff0cc"), .6, g, .4, .04)
    mats.steel("iron", "#4a4c58", .5, (8, 8, 8), "#25252e", metal=.6); mats.brass("brass") if hasattr(mats, "brass") else mats.steel("brass", "#c8923c", .32, (8, 8, 8), "#5a3a18", metal=.85); mats.plain("lampglow", "#ffc060", .3, glow=1.0, vary=.1, shade=False); mats.plain("dial", "#fbeecb", .35, glow=.12, vary=.12)
    s = mats.Surface("crust", glow=.95); s.soft = 1; k = s.ramp(s.cavity(.16), .80, .35); c = s.mix(s.noise(3, 5), "#0c1024", "#1c2444"); c = s.mix(k, c, "#5cc0ff"); s.finish(s.mix(s.ramp(k, .75, 1.0), c, "#e0f8ff"), .6, s.noise(7, 5), .5, .02)


    s = mats.Surface("lakewater", glass=1.0, sway=1, glow=.22); y = s.axis(1); c = s.mix(s.ramp(y, -.62, .10), "#9ff2dc", "#1c9a90"); c = s.mix(s.ramp(y, .05, .70), c, "#0a6c80"); rip = s.math("ABSOLUTE", s.sub(s.noise(2.6, 2), .5)); c = s.mix(s.mul(s.ramp(rip, .035, .0), s.ramp(y, .25, -.35)), c, "#dcfff2"); s.finish(c, .06, s.noise(2, 2), .10, .01)
    mats.plain("shine", "#f4fffb", .1, glow=.5, vary=.02, shade=False); mats.plain("bubble", "#c8fff0", .1, glow=.35, vary=.1, shade=False)


CLOTH = ("clothteal", "clothplum", "clothsun")
ALL = {"clay0": clay_tent, "clay1": clay_tower, "clay2": clay_hive, "cactus0": lambda s: cactus(s, 0), "cactus1": lambda s: cactus(s, 1), "arch0": rock_arch, "mesa0": lambda s: mesa(s, 0), "mesa1": lambda s: mesa(s, 1), "mesa2": lambda s: mesa(s, 2), "spring": spring,
       "jar": jar, "chime": chime, "feather": feather, "rib": rib, "streetlamp": street_lamp, "clock": clock, "comet": comet, "drop": drop}
WALLS = ("clay", "rimclay", "pane", "pot", "potteal")          # what stays after a fire
VIEW = {"clay0": (1.1, 3.4), "clay1": (1.35, 3.7), "clay2": (1.0, 3.6), "cactu": (1.3, 3.4), "arch0": (1.4, 4.8), "mesa0": (1.4, 5), "mesa1": (2.0, 5.4), "mesa2": (.9, 5.4), "sprin": (.4, 4.2), "jar": (.36, 1.1), "chime": (.85, 2.3), "feath": (0, 1.6), "rib": (2.8, 11), "stree": (1.6, 3.8), "clock": (.9, 2.3), "comet": (0, 2.3), "drop": (0, 1.8)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("red", 1024, ao=.14, margin=.0028); surfaces()
    for i, n in enumerate(names): st.model(n, ((i % 5) * 14.0, 0, (i // 5) * -14.0)); ALL[n](st)
    for k in range(3):
        if f"clay{k}" not in names: continue
        st.model(f"clay{k}burned", (k * 14.0, 0, 14.0)); ruin(st, k); st.share(f"clay{k}", f"clay{k}burned", WALLS, w=.5)
    say(st.triangles())
    if "count" in DO: sys.exit()
    V = []
    for n in names: h, w = VIEW[n[:5]]; c = tuple(st.place[n] + [0, h, 0]); V += [(28, 14, c, w), (205, 20, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/red-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=400)
    if "bake" in DO: st.bake(tint=(.28, .38, .34))
    if "bake" in DO or "mesh" in DO: st.write((70, 60), low=(54, 42))
