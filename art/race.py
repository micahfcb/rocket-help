"""The race planet: a looping of boards, a pit garage, houses in stacked tyres, soapbox cars with drivers, and a tanker full of lemonade.
    python art/race.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]

Checklist, written before the first shape
 1. Children and good mechanics built all of this: painted wood, hammered steel, old tyres. Nothing is cast plastic. Boards end unevenly, one is always a repair in another color.
 2. Noon in the desert. Everything is yellow sand and orange rock, so what belongs to the track is red, cream and petrol. Green is only the lamp.
 3. Cars and tanker are characters: lamps are eyes with lids, the grille is a mouth. The car is awake and quick, the tanker is heavy and gentle.
 4. The player sees the cars from behind and above, at 10 m/s: large rear tyres, one cream stripe, a number on the bonnet and on the tail, a driver with ears who waves a white cloth.
 5. The fire has its own place: a scorched steel plate behind the driver, on the tanker a walkway on top. Nothing else stands there.
 6. The lights are small relatives of the boss: petrol case, cream border, deep hoods, a cone as a hat. Red is above with a cross, green is below with a star, and at red a wooden glove goes up.
 7. The outline of the planet is a ring on masts, and beside it a barn with a wrench as tall as a house.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sea
from sea import *
from village import _beam, _fine, _flat, frame_ring, grow, soft_box, arch

RAD = math.radians
polar = lambda deg, r, y=0.0: np.array([math.sin(RAD(deg)) * r, y, math.cos(RAD(deg)) * r])
circle = lambda r, n, z=0.0: [(math.cos(a) * r, math.sin(a) * r, z) for a in np.arange(n) / n * TAU]
drop = lambda d: np.sqrt(np.maximum(1, 17.0 ** 2 - np.asarray(d, float) ** 2)) - 17.0      # the round ground falls away from the middle of a large thing


# ------------------------------------------------------------------ helpers

def solid(g): return g if sum(np.dot(g.v[q[0]], np.cross(g.v[q[i]], g.v[q[i + 1]])) for q in g.f for i in range(1, len(q) - 1)) > 0 else g.flip()
def put(st, make, mat, t=None, **kw): t = t or T(); st.both(lambda d: moved(make(d), t), mat, **kw)
def upward(g): return Geo(g.v, [q if normals_of_face(g, q)[1] > 0 else q[::-1] for q in g.f], g.seams)
def quad(w, h): return Geo([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [(0, 1, 2, 3)], [(0, 1)])
def disc(r, n): return _flat([p[:2] for p in circle(r, n)], 0)


def loft(Z, W, top, low, n, e, steps=0):
    """A body along z, made of rings that are more or less square (e: 1 round, 0.4 square). The seam lies below. steps: how many rings of a smooth curve, 0 takes the given ones."""
    q = np.stack([np.asarray(k, float) * np.ones(len(Z)) for k in (Z, W, top, low, e)], 1)
    if steps: s = spline(q, 400); z = np.linspace(Z[0], Z[-1], steps); q = np.stack([z] + [np.interp(z, s[:, 0], s[:, k]) for k in range(1, 5)], 1)
    a = math.pi + np.arange(n) / n * TAU; c, s = np.cos(a), np.sin(a); v = []; m = len(q)
    for z, w, t, b, k in q: v.append(np.stack([np.sign(s) * np.abs(s) ** k * w, (t + b) / 2 + np.sign(c) * np.abs(c) ** k * (t - b) / 2, np.full(n, z)], 1))
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)] + [tuple(range(n))[::-1], tuple((m - 1) * n + j for j in range(n))]
    return solid(Geo(np.concatenate(v), f, [(i * n, (i + 1) * n) for i in range(m - 1)] + [(r * n + j, r * n + (j + 1) % n) for r in (0, m - 1) for j in range(n)]))


def dashes(st, path, r, long_, mats_=("postred", "postcream"), n=16, shape=None, seed=0):
    """Painted logs, one after the other, in two colors. Only detailed."""
    p = resample(np.asarray(path, float), 400); L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); k = max(2, round(L / long_)); q = np.random.RandomState(seed); out = ([], [])
    for i in range(k):
        a, b = int(i * 399 / k), int((i + 1) * 399 / k); s = p[a:b + 1]; g = sweep(resample(s, 14), r * q.uniform(.94, 1.05) * np.array([.82, .97] + [1] * 10 + [.97, .82]), n, shape=shape); out[i % 2].append(push(g, fbm(g.v, 5, 2, i) * r * .06))
    for m, g in zip(mats_, out): st.hi(join(*g), m)


def rivets(st, places, r=.014, mat="steel"): st.hi(join(*[ball(r, 8, 5).move(*p) for p in places]), mat)
STROKES = {1: [[(-.13, .13), (.03, .26), (.03, -.26)], [(-.10, -.26), (.16, -.26)]], 2: [[(-.15, .13), (-.08, .24), (.05, .26), (.15, .16), (.12, .02), (-.04, -.12), (-.16, -.25)], [(-.17, -.25), (.17, -.25)]], 3: [[(-.14, .19), (-.02, .27), (.12, .20), (.12, .08), (-.02, .01), (.13, -.06), (.14, -.19), (-.01, -.27), (-.15, -.19)]]}
def shrink(st, first, k):
    """Everything built since `first`, k times as large. Its paint asks for the place on the form through `ax`."""
    h, l = first; st.his[h:] = [(g.scale(k), *x) for g, *x in st.his[h:]]
    for p in st.los[l:]: p.geo, p.cage = p.geo.scale(k), p.cage * k; p.copies = [(R, np.asarray(o) * k, b) for R, o, b in p.copies] if p.copies else p.copies
def number(k, size, w=.052):
    """A number painted with a brush."""
    return join(*[sweep(np.c_[spline([(x, y, 0) for x, y in s], 40)[:, :2] if len(s) > 3 else resample(np.c_[np.array(s), np.zeros(len(s))], 30)[:, :2], np.zeros(40 if len(s) > 3 else 30)], w * np.interp(np.linspace(0, 1, 40 if len(s) > 3 else 30), [0, .1, .8, 1], [.8, 1.05, 1, .7]), 10, up=(0, 0, 1)).scale(1, 1, .25) for s in STROKES[k]]).scale(size)
def star(r, k=.46, n=5): return [(math.sin(i * math.pi / n) * r * (1 if i % 2 == 0 else k), math.cos(i * math.pi / n) * r * (1 if i % 2 == 0 else k)) for i in range(2 * n)][::-1]
def cross(r, w): return [(w, w), (r, w), (r, -w), (w, -w), (w, -r), (-w, -r), (-w, -w), (-r, -w), (-r, w), (-w, w), (-w, r), (w, r)][::-1]


TYRE = [(.60, -.40), (.86, -.50), (.985, -.36), (1.0, 0), (.985, .36), (.86, .50), (.60, .40)]
def tyre_form(d, R, w, lugs=26, n=12, seed=0, deep=1.0):
    """An old tyre that lies flat, its middle at the origin."""
    if not d: return lathe([(r * R, y * w) for r, y in (TYRE if n > 9 else [TYRE[i] for i in (0, 1, 3, 5, 6)])], n)
    pr = [tuple(q[:2]) for q in spline([(r * R, y * w, 0) for r, y in TYRE], 70)]; g = lathe(pr, 300); r = np.hypot(g.v[:, 0], g.v[:, 2]) / R; b = np.arctan2(g.v[:, 0], g.v[:, 2]) / TAU; y = g.v[:, 1] / w; on = smoothstep(.93, .97, r)
    k = lambda x: np.exp(-(((x % 1) - .5) / .13) ** 2); groove = on * np.maximum(np.maximum(k(b * lugs + y * 1.1), k(b * lugs - y * 1.1)), np.exp(-(y / .035) ** 2)); ring = np.exp(-((r - .76) / .02) ** 2) * (np.abs(y) > .3)
    return push(g, -.030 * R * deep * groove + .012 * R * ring + fbm(g.v, 3 / R, 3, seed) * .010 * R)
def tyre(st, t, R, w, mat="rubber", n=12, lugs=26, seed=0, dens=.7, cage=.05, patches=2, sides=True):
    put(st, lambda d: tyre_form(d, R, w, lugs, n, seed), mat, t, cage=cage, dens=dens); q = np.random.RandomState(seed + 3)
    for i in range(patches): patch(st, t, R, w, q.uniform(0, 360), ("patchorange", "patchpetrol")[i % 2], q)
def patch(st, t, R, w, deg, mat, q):
    """A piece of colored rubber glued over a hole, with a plaster of thread."""
    s = R * q.uniform(.17, .23); g = _fine(bevel(box(s * 1.5, s * 1.15, .010), .004, 2), s * .15); v = g.v; a = RAD(deg) + v[:, 0] / R; r = R * (1.007 - .06 * np.abs(v[:, 1] / w) ** 2) + v[:, 2]; st.hi(moved(Geo(np.stack([np.sin(a) * r, v[:, 1], np.cos(a) * r], 1), g.f), t), mat)


# ------------------------------------------------------------------ the looping

RING, LX, HALF, FOOT, RUN = 3.35, -.85, .72, .06, 3.8            # as LOOP_R and LOOP_ASIDE in src/sim/track.ts: the rocket flies .9 m inside; half of the step to the side, half width of the road, height of the lowest board, length of a ramp
def loop_at(k):
    """The middle of the road. k from 0 to 1 is the ring, below and above that the ramps, one unit for one metre."""
    k = np.asarray(k, float); a = np.clip(k, 0, 1) * TAU; s = np.clip(k, 0, 1); s = s * s * (3 - 2 * s); z = RING * np.sin(a) + np.minimum(k, 0) + np.maximum(k - 1, 0); far_ = np.maximum(np.maximum(-k, k - 1), 0)
    return np.stack([-LX + 2 * LX * s, FOOT + RING * (1 - np.cos(a)) + drop(far_) - .10 * np.clip(far_ / RUN, 0, 1), z], -1)
def loop_frame(k):
    p = loop_at(k); t = loop_at(k + 2e-3) - loop_at(k - 2e-3); t /= np.linalg.norm(t, axis=-1)[..., None]; x = np.array([1., 0, 0]); x = x - t * (t @ x)[..., None]; x /= np.linalg.norm(x, axis=-1)[..., None]; return p, x, np.cross(t, x), t
def half(k): f = np.clip(np.maximum(-k, k - 1) / RUN, 0, 1); return HALF + .12 * f * f * (3 - 2 * f)
def strip(ks, section):
    """A band along the road. section(k) gives (sideways, up) places."""
    v, f = [], []; m = len(section(0.0))
    for k in ks: p, x, n, _ = loop_frame(float(k)); v += [p + x * a + n * b for a, b in section(float(k))]
    for i in range(len(ks) - 1): f += [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for j in range(m)]
    return solid(Geo(v, f + [tuple(range(m))[::-1], tuple((len(ks) - 1) * m + j for j in range(m))], [((i) * m + j, (i + 1) * m + j) for i in range(len(ks) - 1) for j in range(m)] + [(r * m + j, r * m + (j + 1) % m) for r in (0, len(ks) - 1) for j in range(m)]))


def looping(st):
    """Blocks of red and cream boards on two bent rails, logs at the edges, four masts that hold it at its widest place. The road comes from -z at x .85 and leaves to +z at x -.85."""
    q = np.random.RandomState(4); L = 1 / (RING * TAU); ks = np.concatenate([np.arange(-RUN, 0, .20), np.arange(0, 1, .20 * L), np.arange(1, 1 + RUN, .20)]); out = {m: [] for m in ("trackwood", "trackred", "trackcream", "trackpetrol")}
    for i, k in enumerate(ks):
        p, x, n, t = loop_frame(k); w = float(half(k)); g = soft_box(2 * w + q.uniform(-.02, .08), .055, .188, .012, True, 3, .06, .008, i).rot("y", q.uniform(-1.2, 1.2)); R = np.stack([x, n, t], 1); mat = "trackwood" if k < 0 or k > 1 or i in (47, 88) else "trackpetrol" if i in (61, 117) else ("trackred", "trackcream")[int(k * 21) % 2]; out[mat].append(Geo(g.v @ R.T + p - n * .028 + x * q.uniform(-.02, .02) + n * q.uniform(-.006, .006), g.f))
    for m, g in out.items(): st.hi(join(*g), m)
    lo_ks = np.concatenate([np.linspace(-RUN, 0, 4)[:-1], np.linspace(0, 1, 26), np.linspace(1, 1 + RUN, 4)[1:]]); fine = np.concatenate([np.linspace(-RUN, 0, 60)[:-1], np.linspace(0, 1, 320), np.linspace(1, 1 + RUN, 60)[1:]])
    st.lo(strip(lo_ks, lambda k: [(-half(k) - .02, 0), (-half(k) - .02, -.14), (half(k) + .02, -.14), (half(k) + .02, 0)]), "trackwood", cage=.10, dens=.56)
    # Rubber on the boards: two dark tracks, wider where the push was hardest, and one car that slid.
    for c, wide, a, b, wob in ((-.34, .085, -RUN, 1 + RUN, .03), (.34, .085, -RUN, 1 + RUN, .03), (.02, .05, -2.5, .30, .22), (-.10, .05, -1.8, .22, .18)):
        s = np.array([k for k in fine if a <= k <= b]); v = []
        for k in s: p, x, n, _ = loop_frame(float(k)); w = wide * (1 + .35 * math.sin(k * 23 + c * 9)) * min(1, (b - k) * 9 + .15); o = c + wob * math.sin(k * 7 + c * 20); v += [p + x * (o - w) + n * .010, p + x * (o + w) + n * .010]
        st.hi(facing(Geo(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(s) - 1)]), 0, loop_frame(float(s[0]))[2]), "skid")
    for s in (-1, 1):       # rails below, thick logs at the edge
        line = lambda k, a, b: (lambda p, x, n, _: p + x * a * s + n * b)(*loop_frame(float(k))); st.hi(sweep([line(k, .50, -.10) for k in fine], .055, 10), "steel")
        dashes(st, [line(k, half(k) + .02, .05) for k in fine], .105, .66, seed=s + 2); st.lo(sweep([line(k, half(k) + .02, .05) for k in lo_ks], .122, 4), "postred", cage=.07, dens=.80)
    # Four masts beside the ring. The upper half of the ring stands free against the sky.
    X, Z, H = 1.72, 3.36, 5.1; G = float(drop(4.2)); tops = [np.array([x, H, z]) for x in (-X, X) for z in (-Z, Z)]; feet = [np.array([x * 1.34, G - .15, z * 1.12]) for x in (-X, X) for z in (-Z, Z)]; on = lambda i, y: feet[i] + (tops[i] - feet[i]) * (y - feet[i][1]) / (tops[i][1] - feet[i][1])
    for i in range(4): dashes(st, [feet[i], tops[i]], .115, 1.1, ("postcream", "postpetrol"), seed=i); st.lo(sweep([feet[i], tops[i]], [.135, .115], 5, caps=False), "postcream", cage=.05, dens=.62); st.both(lambda d: ball(.17, HI(d, 40, 6), HI(d, 24, 3)).move(*(tops[i] + [0, .10, 0])), "goldpaint", cage=.03, dens=.6); tyre(st, T(20 * i, feet[i] * [1, 0, 1] + [0, G + .10, 0]), .42, .28, n=9, lugs=16, seed=i, dens=.6, patches=1)
    for a, b, y in ((0, 2, 4.75), (1, 3, 4.75), (0, 1, 4.75), (2, 3, 4.75), (0, 1, 2.10), (2, 3, 2.10)):
        p, r = on(a, y), on(b, y); st.hi(_beam(p, r, .15, .12, seed=a + 5), "beam"); st.lo(sweep([p, r], .10, 4, caps=False), "beam", cage=.05, dens=.55)
    cand = np.linspace(0, 1, 400); ring = loop_at(cand)
    for i in range(4):      # short arms hold the ring
        for y in (2.10, 4.75):
            m = on(i, y); kk = float(cand[np.argmin(np.linalg.norm((ring - m) * [.2, 1, 1], axis=1))]); p, x, n, _ = loop_frame(kk); e = p + x * math.copysign(.50, m[0]) - n * .10
            st.hi(_beam(m, e, .10, .10, seed=i * 3), "beam"); st.lo(sweep([m, e], .075, 3, caps=False), "beam", cage=.05, dens=.5)
    # A line of flags from every mast to the ground.
    for i in range(4):
        first = count(st); a, b = tops[i], [math.copysign(3.4, feet[i][0]), float(drop(6.7)) + .1, math.copysign(5.8, feet[i][2])]; bunting(st, slack(a, b, .40, 80), 6, i); aside(st, first)
    # On the crown of the ring a sign for the drivers.
    top = FOOT + 2 * RING; st.hi(join(_beam((0, top - .1, -.10), (0, top + .75, -.02), .13, .09, seed=3), _beam((-.45, top + .02, 0), (.45, top + .02, 0), .12, .10, seed=4)), "beam"); st.lo(sweep([(0, top - .1, -.10), (0, top + .6, -.04)], .085, 4, caps=False), "beam", cage=.05, dens=.5); arrow_sign(st, T(0, (0, top + 1.02, 0)))


FLAGS = ("clothred", "clothcream", "clothpetrol", "clothyellow")
def bunting(st, line, n, seed, w=.34, h=.80, mat="bunting"):
    """A rope with small flags. One cut-out sheet for all of them."""
    line = np.asarray(line, float); st.hi(sweep(line, .016, 8), "rope"); at = lambda k: np.array([np.interp(k, np.linspace(0, 1, len(line)), line[:, i]) for i in range(3)]); side = unit(np.cross(line[-1] - line[0], [0, 1, 0]))
    for i in range(n): k = (i + .5) / n; p = at(k); s = unit(at(min(k + .02, 1)) - at(max(k - .02, 0))); g = facing(surf(lambda u, v: p + np.outer((u - .5) * 2 * w * (1 - v * .96), s) + np.outer(v * h, [0, -1, 0]) + np.outer(.03 * np.sin(v * 4 + i), side), 12, 14), 0, side); st.hi(g, FLAGS[(i + seed) % 4])
    st.lo(facing(surf(lambda u, v: np.array([at(k) + [0, .04 - (h + .08) * w_, 0] for k, w_ in zip(u, v)]), 5, 1), 0, side), mat, cage=.10, dens=.60)


def arrow_sign(st, S):
    """A large arrow that bends once around: this way through the ring."""
    a = np.radians(np.linspace(-210, 60, 60)); r = .46; path = [(math.cos(k) * r, math.sin(k) * r + .10, 0) for k in a]
    st.hi(moved(lathe([(0, -.05), (.72, -.05), (.74, .0), (.72, .05), (0, .05)], 90).rot("x", 90).move(0, .10, 0), S), "signcream"); st.lo(moved(flat_sides(solid(prism(circle_flat(.74, 14), .12))).move(0, .10, 0), S), "signcream", cage=.05, dens=1.1, hard=50)
    for s in (-1, 1):
        t = after(S, (rot("y", 0 if s > 0 else 180), np.array([0, 0, 0]))); st.hi(moved(sweep(path, .085, 12, up=(0, 0, 1)).scale(1, 1, .25).move(0, 0, .055), t), "postred"); e = np.array(path[-1][:2]); st.hi(moved(solid(prism([(-.13, .24), (-.24, -.19), (.17, -.02)], .04)).move(e[0] - .04, e[1] + .02, .056), t), "postred"); st.hi(moved(sweep(np.array(circle(.68, 60, .05) + circle(.68, 60, .05)[:1]) + [0, .10, 0], .035, 10), t), "postpetrol")


# ------------------------------------------------------------------ the great pit garage

PW, PD, WALL, GW, GH = 3.0, 2.6, 3.1, 1.55, 2.95           # half width, half depth, height of the walls, half width and height of the gate
def vault(x, out=0.0): return WALL + (1.55 + out) * np.sqrt(np.maximum(0, 1 - (np.asarray(x, float) / (PW + .22 + out)) ** 2)) - .10
def pit(st):
    """A barn for the tanker. The gate is its own model. Front +z, the floor at y 0."""
    F = T(0, (0, 0, PD)); q = np.random.RandomState(9)
    # The front: boards with a hole for the gate, and an arch that is higher than the roof.
    xs = np.arange(-PW, PW - .01, .20)
    for i, x in enumerate(xs):
        w = .20; mid = x + w / 2; y0 = GH if abs(mid) < GW else -.45; top = float(vault(mid, .22)) + q.uniform(-.02, .03); g = _fine(bevel(box(w - .010, top - y0, .06), .010, 2), .10); st.hi(moved(push(g, fbm(g.v, 3, 2, i) * .012).move(mid, (top + y0) / 2, q.uniform(-.012, .012)), F), "pitwall")
    arc = np.linspace(-PW, PW, 9); st.lo(moved(Geo([(-PW, -.45, .03), (-GW, -.45, .03), (-GW, GH, .03), (-PW, GH, .03)], [(0, 1, 2, 3)], [(0, 1)]), F), "pitwall", cage=.06, dens=.72); st.lo(moved(Geo([(GW, -.45, .03), (PW, -.45, .03), (PW, GH, .03), (GW, GH, .03)], [(0, 1, 2, 3)], [(0, 1)]), F), "pitwall", cage=.06, dens=.72)
    st.lo(moved(Geo([(-PW, GH, .03), (PW, GH, .03)] + [(x, float(vault(x, .22)), .03) for x in arc[::-1]], [tuple(range(2 + len(arc)))], [(0, 1)]), F), "pitwall", cage=.06, dens=.80)
    line = [(x, float(vault(x, .24)), PD + .02) for x in np.linspace(-PW, PW, 60)]; line = [(-PW, 2.75, PD + .02)] + line + [(PW, 2.75, PD + .02)]; dashes(st, line, .10, .55, seed=6); st.lo(sweep([line[0], *[(x, float(vault(x, .24)), PD + .02) for x in arc], line[-1]], .115, 4, up=(0, 0, 1)), "postred", cage=.06, dens=.7)
    # Frame of the gate, striped, so that the opening reads when it is dark behind it.
    fr = [(-GW - .10, -.35), (-GW - .10, GH + .10), (GW + .10, GH + .10), (GW + .10, -.35)]
    for a, b in zip(fr, fr[1:]): dashes(st, [(*a, PD + .08), (*b, PD + .08)], .10, .42, ("goldpaint", "tarpaint"), n=4, shape=None, seed=int(a[0] * 9) % 7); st.lo(sweep([(*a, PD + .08), (*b, PD + .08)], .125, 4, up=(0, 0, 1)), "goldpaint", cage=.06, dens=.7)
    # Sides and back.
    for s in (-1, 1): boards(st, 2 * PD, WALL + .55, "pitwall", lambda g, s=s: g.move(0, -.45, 0).rot("y", 90 * s).move(PW * s, 0, 0), 20 + s, dens=.55, cage=.06)
    boards(st, 2 * PW, 0, "pitwall", lambda g: g.move(0, -.45, 0).rot("y", 180).move(0, 0, -PD), 24, dens=.42, cage=.06, cut=lambda x: float(vault(x)) + .45)
    # Corrugated iron on top.
    def roof(d):
        f = lambda u, v: (lambda a: np.stack([(PW + .30) * np.sin(a), WALL - .28 + 1.80 * np.cos(a), -PD - .28 + v * (2 * PD + .24)], 1))((u - .5) * 2 * RAD(86)); g = facing(surf(f, HI(d, 240, 8), HI(d, 60, 1)), 3, (0, 1, 0))
        if not d: return g
        u = np.arctan2(g.v[:, 0] / (PW + .3), (g.v[:, 1] - WALL + .28) / 1.8); return push(g, np.sin(u * 62) * .028 + fbm(g.v, 1.2, 3, 4) * .035 - .012 * (np.abs((g.v[:, 2] + 1.0) % 1.9 - .95) > .93))
    st.both(roof, "redroof", cage=.14, dens=.62)
    for i, (a, z, w, h, m) in enumerate(((-.62, .6, .9, .8, "patchtin"), (.45, -1.0, 1.1, .7, "patchpetrol"), (.9, 1.2, .7, .9, "patchtin"))): c = np.array([(PW + .33) * math.sin(a), WALL - .28 + 1.83 * math.cos(a), z]); n = np.array([math.sin(a), math.cos(a) * 1.3, 0]); g = _fine(bevel(box(w, h, .03), .01, 2), .08); st.hi(moved(push(g, np.sin(g.v[:, 0] * 18) * .012), (frame(c, n, (0, 0, 1))[0] @ rot("z", 7 * i - 6), c)), m)
    # Inside: dark boards, tools on the back wall, a lamp, a floor with old oil.
    inn = [(-GW - 1.0, GW + 1.0)]; X, Z0, Z1, H = 2.86, -PD + .12, PD - .06, 3.05; ins = lambda g, m, dens, cage=.16: st.lo(g, m, cage=cage, dens=dens); first = count(st)
    st.hi(_fine(box(2 * X, .04, Z1 - Z0).move(0, 0, (Z0 + Z1) / 2), .2), "pitfloor"); ins(upward(Geo([(-X, .02, Z0), (X, .02, Z0), (X, .02, Z1), (-X, .02, Z1)], [(0, 1, 2, 3)], [(0, 1)])), "pitfloor", .40); g = Geo([(-GW - .1, .02, Z1), (GW + .1, .02, Z1), (GW + .1, -.42, Z1 + 1.0), (-GW - .1, -.42, Z1 + 1.0)], [(0, 1, 2, 3)], [(0, 1)]); ins(upward(g), "pitfloor", .40); st.hi(_fine(upward(g), .1), "pitfloor")
    tool = lambda g, x, y, z=.0: g.move(x, y, Z0 + .10 + z); st.hi(box(2 * X, H, .04).move(0, H / 2, Z0 - .02), "inside"); st.hi(join(*[box(.17, H, .03).move(x, H / 2, Z0 + .01) for x in np.arange(-X + .1, X, .19)]), "inside")
    st.hi(tool(bevel(box(3.6, 1.3, .05), .02, 2), 0, 1.75), "pegboard"); [st.hi(tool(wrench(L, True).rot("z", a), x, y, .06), m) for x, y, L, a, m in ((-1.4, 1.75, .9, 8, "steel"), (-1.05, 1.80, .75, -5, "steel"), (-.75, 1.82, .6, 4, "steel"), (.35, 1.8, .85, -8, "postred"))]; st.hi(join(*[tool(bevel(box(.07, .62, .05), .02, 2).rot("z", a), x, 1.72, .05) for x, a in ((-.40, 5), (-.15, -4))]), "goldpaint"); st.hi(join(*[tool(bevel(box(.26, .12, .10), .02, 2).rot("z", a), x, 2.04, .06) for x, a in ((-.40, 5), (-.15, -4))]), "steel")
    for x in (1.0, 1.45): st.hi(moved(tyre_form(True, .30, .16), (rot("x", 90), np.array([x, 1.75, Z0 + .2]))), "rubber")
    st.hi(tool(bevel(box(4.2, .10, .5), .02, 2), 0, .92, .22), "deckwood"); [st.hi(tool(bevel(box(.10, .92, .10), .02, 2), x, .46, .4), "beam") for x in (-2, 0, 2)]; [st.hi(tool(lathe([(0, 0), (.09, 0), (.09, .2), (.04, .26), (.04, .3), (0, .3)], 24), x, .97, .2), m) for x, m in ((-1.7, "postred"), (-1.4, "goldpaint"), (1.5, "postpetrol"), (1.75, "postred"))]
    ins(Geo([(-X, .02, Z0 + .05), (X, .02, Z0 + .05), (X, H, Z0 + .05), (-X, H, Z0 + .05)], [(0, 1, 2, 3)], [(0, 1)]), "inside", .62, .60)
    for s in (-1, 1): st.hi(join(*[box(.03, H, .17).move(s * (X + .02), H / 2, z) for z in np.arange(Z0 + .1, Z1, .19)], box(.02, H, Z1 - Z0).move(s * (X + .04), H / 2, 0)), "inside"); ins(facing(Geo([(s * X, .02, Z0), (s * X, .02, Z1), (s * X, H, Z1), (s * X, H, Z0)], [(0, 1, 2, 3)], [(0, 1)]), 0, (-s, 0, 0)), "inside", .34)
    st.hi(box(2 * X, .04, Z1 - Z0).move(0, H + .02, 0), "inside"); ins(Geo([(-X, H, Z0), (X, H, Z0), (X, H, Z1), (-X, H, Z1)], [(0, 1, 2, 3)], [(0, 1)]), "inside", .22); aside(st, first)
    C = T(0, (0, H, .3)); st.hi(moved(sweep([(0, 0, 0), (0, -.35, 0)], .012, 8), C), "iron"); st.both(lambda d: moved(lathe([(0, -.33), (.10, -.35), (.34, -.55), (.0, -.50)] if d else [(0, -.33), (.34, -.55)], HI(d, 40, 7)), C), "petroltin", cage=.03, dens=.6); st.both(lambda d: moved(ball(.13, HI(d, 24, 6), HI(d, 16, 3)).move(0, -.55, 0), C), "lampglass", cage=.03, dens=.8)
    # The wrench on the roof, as tall as a house. Two wires hold it.
    W = (rot("z", -9), np.array([0, 5.85, 1.0])); st.hi(moved(wrench(3.3, True), W), "bigwrench"); st.lo(moved(wrench(3.3, False), W), "bigwrench", cage=.07, dens=.75, hard=50); st.both(lambda d: soft_box(1.0, .30, .7, .05, d, 4, .06, .02, 3).move(-.1, 4.62, 1.0), "beam", cage=.05, dens=.5)
    # Chimney at the back: here the dark smoke comes out.
    ch = [(1.7, 3.6, -1.6), (1.7, 5.35, -1.6)]; st.both(lambda d: sweep(ch, .20, HI(d, 40, 7), caps=False), "soottin", cage=.05, dens=.6); st.both(lambda d: lathe([(0, .42), (.36, .20), (.34, .16), (0, .30)] if d else [(.36, .18), (0, .42)], HI(d, 48, 8)).move(1.7, 5.32, -1.6), "soottin", cage=.05, dens=.6); st.hi(join(*[sweep([(1.7 + .19 * math.sin(a), 5.3, -1.6 + .19 * math.cos(a)), (1.7 + .22 * math.sin(a), 5.58, -1.6 + .22 * math.cos(a))], .015, 8) for a in (0, 2.1, 4.2)]), "iron")
    # Things along the walls.
    for k, y in enumerate((.16, .48, .80)): tyre(st, T(40 * k, (-PW - .62, y - .12, 1.4 + .04 * k)), .56, .32, n=10, lugs=18, seed=k + 11, dens=.55, patches=1)
    tyre(st, (rot("z", 74) @ rot("y", 30), np.array([-PW - .34, .42, .25])), .56, .28, n=10, lugs=18, seed=17, dens=.55, patches=2)
    for k, (x, z, m) in enumerate(((PW + .50, 1.75, "drumred"), (PW + .55, .95, "drumpetrol"))): drum(st, T(30 * k, (x, -.12, z)), m, k)
    window(st, (rot("y", 90), np.array([PW + .03, 1.35, -1.0])), 1.0, .8); window(st, (rot("y", -90), np.array([-PW - .03, 1.35, -1.1])), 1.0, .8)


def wrench(L, d, w=None):
    """An open wrench, the jaw up, its middle at the origin."""
    w = w or L * .062; R = L * .165; jaw = []
    for a in np.linspace(-218, 38, 26 if d else 11): jaw.append((math.cos(RAD(a)) * R, L * .5 - R * .55 + math.sin(RAD(a)) * R))
    slot = [(R * .42, L * .5 - R * .10), (R * .30, L * .5 - R * .95), (-R * .30, L * .5 - R * .95), (-R * .42, L * .5 - R * .10)]; head = [p for p in jaw]; out = head + slot
    # The handle grows out of the lower half of the head, and ends in a ring.
    a = np.radians(np.linspace(110, 430, 24 if d else 9)); r2 = L * .115; foot = [(math.cos(k) * r2, -L * .5 + r2 + math.sin(k) * r2) for k in a]; handle = [(-w, L * .5 - R * 1.45), *foot, (w, L * .5 - R * 1.45)]
    t = L * .035; f = lambda o: bevel(prism(o, 2 * t), L * .010, 3, 40) if d else prism(o, 2 * t); g = [solid(f(o)) for o in (out, handle)]
    return join(*[_fine(k, L / 14) if d else flat_sides(k) for k in g])


def drum(st, t, mat, seed):
    pr = [(0, 0), (.32, 0), (.33, .02), (.33, .92), (.30, .92), (.30, .89), (0, .89)]
    def f(d):
        if not d: return lathe([(.335, 0), (.335, .92), (0, .90)], 10)
        g = lathe([tuple(p[:2]) for p in fillet([(*p, 0) for p in pr], .01, 3)][:-1] + [(0, .89)], 90); g = _fine(g, .05); y = g.v[:, 1]; r = np.hypot(g.v[:, 0], g.v[:, 2]); return push(g, (.018 * (np.exp(-((y - .32) / .02) ** 2) + np.exp(-((y - .62) / .02) ** 2)) + fbm(g.v, 3, 3, seed) * .018) * (r > .29))
    put(st, f, mat, t, cage=.05, dens=.62, hard=50)


def window(st, t, w, h, mat="pane", frame_="postcream"):
    """A window with a wooden cross. t: its lower middle on the wall, z outward."""
    o = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]; st.hi(moved(prism(o, .02), t), mat); st.lo(moved(_flat(grow(o, .07).tolist(), .06), t), mat, cage=.08, dens=.85); st.hi(moved(frame_ring(o, .07, .07, -.05, True, .012), t), frame_); st.hi(moved(join(bevel(box(.04, h, .05), .008, 2).move(0, h / 2, .02), bevel(box(w, .04, .05), .008, 2).move(0, h * .55, .02)), t), frame_)
    st.both(lambda d: moved(soft_box(w + .30, .06, .16, .014, d, 3, .06, .008, 5, 0).move(0, -.10, .08), t), frame_, cage=.03, dens=.6)


def pit_gate(st):
    """The gate of the pit. It hangs on its upper edge: the origin is the hinge. Open is rotation.x = -1.65, then it is a roof over the way."""
    q = np.random.RandomState(3); w, h = GW - .02, GH - .04; n = 13
    for i in range(n): b = 2 * w / n; g = _fine(bevel(box(b - .010, h, .07), .010, 2), .10); st.hi(push(g, fbm(g.v, 3, 2, i) * .012).move(-w + b * (i + .5), -h / 2, q.uniform(-.010, .010)), "gatepaint")
    fr = lambda d: frame_ring([(-w + .13, -h + .13), (w - .13, -h + .13), (w - .13, -.13), (-w + .13, -.13)], .13, .075, -.06, d, .014); st.hi(fr(True), "postcream"); st.hi(_beam((-w + .1, -h * .985 + .16, -.07), (w - .1, -.16, -.07), .16, .06, seed=2), "beam"); st.hi(join(*[bevel(box(2 * w - .1, .14, .06), .012, 2).move(0, y, -.07) for y in (-.35, -h + .35)]), "beam")
    st.lo(bevel(box(2 * w, h, .15), .0, 1).move(0, -h / 2, 0) if False else flat_sides(box(2 * w, h, .15)).move(0, -h / 2, 0), "gatepaint", cage=.07, dens=.95)
    for s in (-1, 1): st.hi(join(bevel(box(.10, .5, .04), .01, 2).move(s * 1.0, -.25, .09), ball(.05, 20, 10).move(s * 1.0, -.45, .11)), "iron")
    st.both(lambda d: sweep([(-.28, -h + .34, .06), (-.24, -h + .34, .17), (.24, -h + .34, .17), (.28, -h + .34, .06)], HI(d, .030, .034), HI(d, 12, 4), caps=False), "iron", cage=.03, dens=.7)


# ------------------------------------------------------------------ a house of the mechanics

def garage0(st):
    """Three tractor tyres and the helmet of a giant. The visor is the window of the bedroom."""
    R = 1.38; q = np.random.RandomState(6)
    for k, (y, r, mat) in enumerate(((.24, 1.42, "rubber"), (.78, 1.38, "rubberred"), (1.30, 1.33, "rubber"))): tyre(st, T(50 * k + 8, (.02 * k, y, -.02 * k)), r, .56, mat, 14, 30, k + 2, .72, .08, 3)
    # The door: a wooden porch grows out of the tyres.
    D = T(0, (0, 0, 1.37)); w, h = .96, 1.42; porch = lambda d: frame_ring(arch(w, h, HI(d, 30, 6)), .13, .30, -.35, d, .02); st.hi(moved(_fine(porch(True), .10), D), "beam"); st.lo(moved(porch(False), D), "beam", cage=.05, dens=.75); o = arch(w, h, 40)
    for s in (-1, 1): half_ = [(max(0, x * s) * s, y) for x, y in o]; st.hi(moved(solid(bevel(prism([p for p in half_], .05), .008, 2, 50)), after(D, T(0, (s * .006, 0, .12)))), "doororange")
    st.hi(moved(join(*[bevel(box(.40, .07, .03), .008, 2).move(s * .24, y, .155) for s in (-1, 1) for y in (.28, .92)]), D), "iron"); st.hi(moved(join(*[ball(.035, 16, 10).move(s * .07, .66, .17) for s in (-1, 1)]), D), "brass"); st.lo(moved(_flat(arch(w, h, 6), .15), D), "doororange", cage=.07, dens=1.0)
    for s in (-1, 1): st.hi(moved(prism(circle_flat(.12, 30), .03).move(s * .24, 1.10, .14), D), "pane"); st.hi(moved(loop([(s * .24 + math.cos(a) * .12, 1.10 + math.sin(a) * .12, .16) for a in np.arange(40) / 40 * TAU], .020, 10), D), "brass")
    st.both(lambda d: soft_box(1.30, .30, .62, .05, d, 4, .06, .02, 3, 1).move(0, -.08, 2.01), "concrete", cage=.13, dens=.8); dashes(st, [(-.66, .05, 2.32), (.66, .05, 2.32)], .055, .26, seed=3)
    # The helmet. It leans back a little.
    H = (rot("x", -4) @ rot("z", 3), np.array([0, 1.52, -.02])); S = 1.46; cap = [(1.03, -.02), (1.05, .10), (1.045, .34), (.98, .60), (.84, .83), (.62, 1.0), (.33, 1.10), (0, 1.13)]
    def shell(d):
        g = lathe([tuple(p[:2]) for p in spline([(a * S, b * S * .96, 0) for a, b in cap], 90)][:-1] + [(0, cap[-1][1] * S * .96)], 260, start=180) if d else lathe([(a * S, b * S * .96) for a, b in cap], 16, start=180)
        if d: a = np.degrees(np.arctan2(g.v[:, 0], g.v[:, 2])); y = g.v[:, 1]; g = push(g, fbm(g.v, 1.6, 3, 5) * .035 - .06 * np.exp(-(((a + 140) / 16) ** 2 + ((y - .9) / .22) ** 2)) - .010 * np.exp(-((np.abs(g.v[:, 0]) - .30) / .012) ** 2) * (y > .1))
        return g
    st.both(lambda d: moved(shell(d), H), "helmetpaint", cage=.09, dens=1.0, smooth=False)
    st.hi(moved(sweep([polar(a, 1.055 * S, .02) for a in np.linspace(0, 360, 90)], .055, 12), H), "leather"); st.lo(moved(lathe([(1.025 * S, -.045), (1.094 * S, -.005), (1.080 * S, .068)], 16, start=180), H), "leather", cage=.07, dens=.55)
    band = lambda y0, y1, r, a1, d, nu, nv: facing(surf(lambda u, v: np.stack([np.sin((u - .5) * 2 * RAD(a1)) * np.interp(y0 + v * (y1 - y0), [b * S * .96 for _, b in cap], [c * S for c, _ in cap]) * r, y0 + v * (y1 - y0) - .10 * np.abs((u - .5) * 2) ** 3 * (1 - v), np.cos((u - .5) * 2 * RAD(a1)) * np.interp(y0 + v * (y1 - y0), [b * S * .96 for _, b in cap], [c * S for c, _ in cap]) * r], 1), nu, nv), nu // 2, (0, 0, 1))
    st.hi(moved(band(.30, .86, 1.040, 58, True, 60, 20), H), "pane"); st.lo(moved(band(.27, .90, 1.062, 60, False, 8, 1), H), "pane", cage=.07, dens=1.0)
    ring = lambda y, r: [np.array([math.sin(RAD(a)) * r(y), y - .10 * abs(a / 58) ** 3 * (y < .5), math.cos(RAD(a)) * r(y)]) for a in np.linspace(-58, 58, 50)]; rr = lambda y: float(np.interp(y, [b * S * .96 for _, b in cap], [c * S for c, _ in cap])) * 1.045; edge = ring(.30, rr) + ring(.86, rr)[::-1]; st.hi(moved(sweep(edge + edge[:1], .040, 12), H), "tarpaint"); st.hi(moved(join(*[sweep([polar(a, rr(.30), .28), polar(a, rr(.60) + .01, .58), polar(a, rr(.86), .86)], .022, 10) for a in (-30, 0, 30)]), H), "tarpaint")
    # The visor is pushed up and makes shade for the window.
    vis = lambda d: facing(surf(lambda u, v: np.stack([np.sin((u - .5) * 2 * RAD(64)) * (rr(.92) + .02 + v * .46 * np.cos((u - .5) * 2.4)), .94 - v * .02 + .05 * v * (1 - v) * 4 - .0 * u, np.cos((u - .5) * 2 * RAD(64)) * (rr(.92) + .02 + v * .46 * np.cos((u - .5) * 2.4))], 1), HI(d, 60, 7), HI(d, 14, 1)), 0, (0, 1, 0)); st.hi(moved(vis(True), H), "visor"); st.hi(moved(vis(True).move(0, -.04, 0), H), "visor"); st.lo(moved(vis(False), H), "visor", cage=.06, dens=.8)
    for s in (-1, 1):       # round plate with the strap, like an ear
        P = after(H, (rot("y", 90 * s), np.array([s * 1.045 * S, .42, 0]))); st.both(lambda d: moved(lathe([(0, .10), (.20, .10), (.25, .05), (.26, -.05)][::-1] if d else [(.27, -.05), (.24, .09), (0, .10)], HI(d, 60, 9)).rot("x", 90), P), "postcream", cage=.04, dens=.8); st.hi(moved(prism(star(.15), .03).move(0, 0, .11), P), "postred")
        st.hi(moved(join(*[_fine(bevel(box(.17, .72, .035), .012, 2), .08).rot("x", 4).move(0, -.52, .05)]), P), "leather"); st.lo(moved(flat_sides(box(.18, .72, .05)).rot("x", 4).move(0, -.52, .05), P), "leather", cage=.04, dens=.6); st.hi(moved(frame_ring([(-.07, -.05), (.07, -.05), (.07, .05), (-.07, .05)], .03, .05, -.0, True, .008).move(0, -.72, .06), P), "brass")
    # Exhaust pipe as a chimney.
    pp = spline([(-.75, 1.0, -1.30), (-.80, 1.7, -1.62), (-.80, 2.5, -1.62), (-.80, 3.25, -1.56)], 60); st.hi(sweep(pp, .085, 24), "chrome"); st.hi(sweep(pp[20:44], .13, 24), "chrome"); st.lo(sweep([(-.75, 1.0, -1.30), (-.80, 1.72, -1.62), (-.80, 2.4, -1.62), (-.80, 3.28, -1.56)], [.09, .12, .13, .09], 6), "chrome", cage=.06, dens=.7)
    # What stands around: a spare wheel, a bench with a can, a cone.
    tyre(st, (rot("y", 52) @ rot("x", 78), polar(52, 1.72, .30)), .36, .22, "rubber", 9, 16, 21, .6, .04, 1); cone(st, T(20, polar(-40, 1.95, -.10)), .55)
    B = T(-78, polar(-78, 1.78, -.05)); st.both(lambda d: moved(soft_box(.95, .07, .40, .012, d, 3, .06, .01, 7, 0).move(0, .52, 0), B), "deckwood", cage=.04, dens=.7); st.hi(moved(join(*[_beam((x, 0, z), (x * .92, .50, z * .8), .07, .07, seed=int(x * 9 + z * 5)) for x in (-.4, .4) for z in (-.14, .14)]), B), "beam"); st.lo(moved(join(*[flat_sides(box(.08, .5, .34)).move(x, .25, 0) for x in (-.38, .38)]), B), "beam", cage=.05, dens=.4)
    st.both(lambda d: moved(soft_box(.30, .36, .16, .035, d, 4, .05, .01, 2, 1).move(-.18, .74, 0), B), "postred", cage=.03, dens=.8); st.hi(moved(sweep([(-.28, .92, 0), (-.26, .99, 0), (-.10, .99, 0), (-.08, .92, 0)], .016, 10), B), "steel"); st.hi(moved(wrench(.42, True).rot("x", -90).rot("y", 50).move(.22, .575, 0), B), "steel")


def circle_flat(r, n): return [p[:2] for p in circle(r, n)]
def cone(st, t, h, bone=None):
    """A traffic cone, h metres high."""
    pr = [(0, 1), (.10, .985), (.34, .10), (.36, .06)]; st.both(lambda d: moved(lathe([(r * h, y * h) for r, y in (pr if d else [(.35, .08), (.10, 1.0), (0, 1.0)])], HI(d, 60, 8)), t), "conepaint", cage=.03, dens=.8); r = lambda y: .10 + (.985 - y) * .271; st.hi(moved(join(*[lathe([(r(a) * h + .003, a * h), (r(b) * h + .003, b * h)], 60) for a, b in ((.70, .52), (.34, .20))]), t), "postcream"); st.both(lambda d: moved(soft_box(.86 * h, .09 * h, .86 * h, .03 * h, d, 3, .05, .008, 2, 0).move(0, .045 * h, 0), t), "conebase", cage=.03, dens=.5)


# ------------------------------------------------------------------ the bow with its light

HIGH, KS, LAMP_R, LAMP_G, LR = 3.20, .66, .62, -.62, .44     # middle of the case over the road; the light is drawn at 1 / KS of its size: the two lamps over and under its middle, their size
HAND, KH = (.66, .02, .20), .62                              # the bolt of the glove, from the middle of the light
def faces(st, first): repeat(st, first, [(np.eye(3), np.zeros(3)), (rot("y", 180), np.zeros(3))])
def bow(st):
    """A bow of pipes over the road for one `signal` at (0, 3.2, 0). Its legs stand in tyres. The rocket flies over it, the tanker drives under it."""
    X = 1.98; top = 3.86; pts = [(-X, 0, 0), (-X, 1.7, 0), (-X * .93, 2.75, 0), (-X * .60, 3.52, 0), (0, top, 0), (X * .60, 3.52, 0), (X * .93, 2.75, 0), (X, 1.7, 0), (X, 0, 0)]; line = spline(pts, 160)
    dashes(st, line[:58], .125, .42, ("postcream", "postpetrol"), seed=3); dashes(st, line[102:], .125, .42, ("postpetrol", "postcream"), seed=4); st.hi(push(sweep(line[56:104], .118, 24), 0), "postpetrol"); st.hi(join(*[sweep(line[k:k + 3], .145, 24) for k in (56, 101)]), "steel")
    lo_ = [np.array([-X, -.1, 0]), np.array([-X, 1.2, 0])] + [line[k] for k in (38, 45, 51, 57, 64, 72, 80, 88, 96, 103, 109, 115, 122)] + [np.array([X, 1.2, 0]), np.array([X, -.1, 0])]; st.lo(sweep(lo_, .148, 7, up=(0, 0, 1)), "postcream", cage=.06, dens=.95)
    for s in (-1, 1): tyre(st, T(30 * s, (X * s, .06, 0)), .50, .34, n=10, lugs=18, seed=s + 5, dens=.7, patches=1)


def signal(st):
    """The light by itself, with two faces: it hangs in the bow, and it floats on the climb. The origin is the middle of its case. 1.6 m high, with its hat 1.9 m."""
    all_ = count(st); st.both(lambda d: soft_box(1.0, 2.12, .44, .12, d, 6, .05, .012, 3, 1), "case", cage=.05, dens=1.1)
    o = [fillet([(-.74, -1.22), (.74, -1.22), (.74, 1.22), (-.74, 1.22)], .30, k, closed=True) for k in (10, 1)]; st.hi(_fine(bevel(prism(o[0], .07), .015, 2, 50), .10), "board"); st.lo(prism(o[1], .08), "board", cage=.05, dens=1.0, hard=50)
    # One face: two dark lamps in deep hoods, and between them an eye that sleeps. The other face is the same.
    first = count(st)
    for y, mark, m in ((LAMP_R, "cross", "glassred"), (LAMP_G, "star", "glassgreen")):
        P = T(0, (0, y, .23)); st.both(lambda d: moved(ball(LR, HI(d, 60, 10), HI(d, 40, 5)).rot("x", 90).scale(1, 1, .30) if d else lathe([(LR, 0), (LR * .7, LR * .22), (0, LR * .30)], 10).rot("x", 90), P), m, cage=.042, dens=1.2); st.hi(moved(prism(cross(.29, .088), .016).rot("z", 45).move(0, 0, .124) if mark == "cross" else prism(star(.31), .016).move(0, 0, .124), P), "lampmark")
        hood = lambda d: visor_(LR + .03, .46, HI(d, 60, 7), HI(d, .03, 0)); st.both(lambda d: moved(hood(d), P), "hood", cage=.05, dens=.72); st.hi(moved(sweep(np.array(circle(LR + .04, 60) + circle(LR + .04, 1)), .035, 10), P), "steel")
    E = (np.eye(3) * .72, np.array([0, 0, .22])); st.both(lambda d: moved(ball(.175, HI(d, 40, 8), HI(d, 24, 4)).scale(1.35, .82, .5), E), "eyelid", cage=.03, dens=1.1); st.hi(moved(join(sweep([(x, -.055 + .30 * x * x, .088 - .35 * x * x) for x in np.linspace(-.21, .21, 24)], .018, 8), *[sweep([(x, -.055 + .3 * x * x, .085), (x * 1.18, -.135 + .5 * x * x, .102)], .012, 6) for x in (-.15, -.05, .05, .15)]), E), "tarpaint"); faces(st, first)
    cone(st, T(12, (0, 1.03, 0)), .46); shrink(st, all_, KS)


def visor_(R, L, n, thick):
    """A hood over a lamp, open below. It is longest above."""
    a = np.radians(np.linspace(-118, 118, n)); v = []; long = L * (.42 + .58 * np.maximum(np.cos(a * .74), 0) ** 1.2); m = 2 if not thick else 4
    for k, q in zip(a, long): ring = [(R, -.02), (R * 1.05, q)] + ([(R * 1.05 + thick, q), (R + thick, -.02)] if thick else []); v += [(r * math.sin(k), r * math.cos(k), z) for r, z in ring]
    f = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]; g = Geo(v, f, [(0, 1)]); mid = (n // 2) * m; g = facing(g, mid + 1, (0, -1, 0)) if m == 2 else facing(g, mid + 2, (0, 1, 0)); return g


def lamp_lit(st, y, mark, mat):
    """The lit lamp. It lies over the dark one, on both sides, and is shown only while it is on."""
    first = count(st); all_ = first; P = T(0, (0, y, .235)); st.both(lambda d: moved(ball(LR, HI(d, 60, 12), HI(d, 40, 6)).rot("x", 90).scale(1.0, 1.0, .33) if d else lathe([(LR, 0), (LR * .72, LR * .235), (0, LR * .335)], 12).rot("x", 90), P), mat, cage=.055, dens=1.3); st.hi(moved(prism(cross(.31, .095), .020).rot("z", 45).move(0, 0, .138) if mark == "cross" else prism(star(.35), .020).move(0, 0, .138), P), "marklit"); faces(st, first); shrink(st, all_, KS)


def signal_hand(st):
    """A glove of painted wood on an arm. The origin is its bolt, it goes to HAND. Up (rotation.z 0) is stop, down (rotation.z -2.7) is go."""
    first = count(st); st.both(lambda d: soft_box(.11, .92, .06, .015, d, 4, .06, .008, 4, 0).move(.02, .44, 0), "postpetrol", cage=.03, dens=.8); o = glove_outline(); st.hi(_fine(bevel(prism(o, .10), .025, 3, 40), .08).move(.02, .86, 0), "glovewood"); st.lo(prism(glove_outline(True), .10).move(.02, .86, 0), "glovewood", cage=.05, dens=1.2, hard=50)
    st.hi(join(*[sweep([(x + .02, 1.14, s * .055), (x * 1.05 + .02, 1.36, s * .055)], .012, 6) for x in (-.11, .0, .11) for s in (-1, 1)]), "tarpaint"); st.hi(bevel(box(.40, .10, .15), .03, 3).move(.02, .90, 0), "postred"); st.hi(join(*[ball(.045, 16, 8).move(0, y, s * .035) for y in (0, .62) for s in (-1, 1)]), "brass"); shrink(st, first, KH)
def glove_outline(lo=False):
    """An open hand, the wrist at the origin."""
    p = [(-.14, 0), (.14, 0), (.21, .20), (.34, .28), (.45, .36), (.44, .47), (.34, .48), (.22, .42), (.24, .60), (.31, .82), (.22, .90), (.15, .84), (.115, .62), (.10, .90), (.03, 1.0), (-.05, .92), (-.045, .62), (-.12, .88), (-.20, .94), (-.25, .85), (-.19, .60), (-.29, .74), (-.37, .76), (-.38, .67), (-.27, .42), (-.22, .20)]
    return p if lo else fillet(p, .05, 4, closed=True)


# ------------------------------------------------------------------ the race car

Z_ = (-1.27, -1.18, -.95, -.52, -.10, .35, .78, 1.08, 1.24, 1.32); W_ = (.30, .39, .45, .46, .45, .42, .385, .36, .31, .21); TOP = (.50, .56, .62, .79, .81, .82, .79, .74, .67, .58); LOW = (.42, .33, .27, .25, .25, .25, .27, .31, .37, .45); EE = (.60, .56, .52, .54, .66, .80, .84, .88, .92, .95)
SEAT, WHEELS = (0, .60, -.12), ((-.68, .37, .84, .88), (.68, .37, .84, .88), (-.73, .42, -.86, 1.0), (.73, .42, -.86, 1.0))      # driver; wheels: x, y, z, size
def on_body(x, z, up=0.0):
    """The height of the bonnet."""
    w, t, b, e = (float(np.interp(z, Z_, k)) for k in (W_, TOP, LOW, EE)); s = min(abs(x) / w, 1) ** (1 / e); return np.array([x, (t + b) / 2 + max(0, 1 - s * s) ** (e / 2) * (t - b) / 2 + up, z])
def car(st):
    """Front +z, the ground at y 0, 1.76 m wide with its wheels. The fire sits on the black plate at CAR_FIRE."""
    def body(d):
        g = loft(Z_, W_, TOP, LOW, HI(d, 120, 12), EE, HI(d, 150, 0))
        if not d: return g
        x, y, z = g.v.T; seam = sum(np.exp(-((z - k) / .007) ** 2) for k in (-.50, .33, 1.02)); lou = (np.abs(x) > .20) & (y > .46) & (y < .66) & (z > .42) & (z < .92); return push(g, fbm(g.v, 2.4, 3, 2) * .014 - .012 * seam + np.where(lou, np.maximum(0, np.sin(z * 70)) * .016, 0))
    st.both(body, "racepaint", cage=.05, dens=1.25, smooth=False); rivets(st, [on_body(x, z, .002) for z in (-.47, .30, .36, .99, 1.05) for x in np.linspace(-.34, .34, 9)], .011)
    # The plate for the fire: a small loading bed behind the axle, as far from the driver as it can be. Under its edge a board with number and lamps.
    fz, fy = CAR_FIRE[2], CAR_FIRE[1]; st.hi(_fine(bevel(box(.84, .035, .62), .012, 2), .05).move(0, fy - .035, fz), "scorched"); st.lo(flat_sides(box(.84, .05, .62)).move(0, fy - .04, fz), "scorched", cage=.035, dens=.85); rim_ = [(-.42, fy, fz - .30), (.42, fy, fz - .30), (.42, fy, fz + .30), (-.42, fy, fz + .30)]; st.hi(sweep(fillet(rim_ + rim_[:1], .05, 5), .024, 12), "steel"); [st.lo(sweep([a, b], .030, 3, caps=False), "steel", cage=.02, dens=.5) for a, b in ((rim_[0], rim_[1]), (rim_[1], rim_[2]), (rim_[3], rim_[0]))]
    st.both(lambda d: soft_box(.98, .30, .05, .02, d, 4, .06, .008, 8, 0).move(0, .50, -1.40), "postcream", cage=.03, dens=.7); st.both(lambda d: sweep([(0, .46, -1.40), (0, .46, -1.1)], .05, HI(d, 12, 4), caps=False), "steel", cage=.02, dens=.4)
    # Cockpit: leather around a dark hole, a hoop behind it.
    ring = np.array([(.285 * math.sin(a), 0, -.10 + .30 * math.cos(a)) for a in np.linspace(0, TAU, 60)]); ring[:, 1] = [on_body(0, z)[1] + .020 for _, _, z in ring]; st.hi(sweep(ring, .042, 14), "leather"); st.lo(sweep(ring[[0, 7, 15, 22, 30, 37, 44, 52, 59]], .050, 4, caps=False), "leather", cage=.03, dens=.7); hole = ring[:-1:6] - [0, .004, 0]; st.both(lambda d: upward(_fan(hole)), "tarpaint", cage=.04, dens=.5)
    hoop = [(-.25, .78, -.46), (-.25, 1.02, -.47), (-.15, 1.16, -.48), (.15, 1.16, -.48), (.25, 1.02, -.47), (.25, .78, -.46)]; st.hi(sweep(spline(hoop, 50), .030, 14), "postcream"); st.lo(sweep(hoop, .034, 4, caps=False), "postcream", cage=.02, dens=.6)
    st.hi(sweep([(.115 * math.sin(a), .90 + .115 * math.cos(a) * .8, .16 + .07 * math.cos(a)) for a in np.linspace(0, TAU, 40)], .018, 10), "leather"); st.lo(sweep([(.115 * math.sin(a), .90 + .115 * math.cos(a) * .8, .16 + .07 * math.cos(a)) for a in np.linspace(0, TAU, 8)], .020, 3, caps=False), "leather", cage=.02, dens=.5); st.hi(sweep([(0, .90, .16), (0, .80, .28)], .018, 8), "steel")
    # Two plates for the numbers: on the bonnet, and at the tail for everybody who comes from behind.
    for t in (NO_FRONT, NO_BACK): st.both(lambda d: moved(lathe([(0, .022), (.215, .022), (.228, .012), (.228, -.03)][::-1] if d else [(.232, -.03), (.222, .022), (0, .022)], HI(d, 60, 12)).rot("x", 90), t), "signcream", cage=.03, dens=1.1)
    # The face: lamps with lids, a mouth of chrome, a bumper of wood.
    for s in (-1, 1): lamp_eye(st, T(s * 7, (s * .30, .83, 1.02), -4), .175, s, .36)
    mouth(st, .27, .52, 1.36, .13, .42); board_ = [(-.62, .30, 1.30), (-.35, .30, 1.45), (.35, .30, 1.45), (.62, .30, 1.30)]; dashes(st, spline(board_, 60), .070, .21, seed=5); st.lo(sweep(board_, .085, 4), "postred", cage=.04, dens=.8); st.hi(join(*[sweep([(s * .22, .30, 1.42), (s * .20, .38, 1.15)], .025, 10) for s in (-1, 1)]), "steel")
    # Axles, springs, exhaust pipes that turn up behind the wheels, red lamps.
    for z, y in ((.84, .37), (-.86, .42)): st.both(lambda d: sweep([(-.70, y, z), (.70, y, z)], HI(d, .034, .038), HI(d, 14, 4), caps=False), "steel", cage=.02, dens=.5)
    for s in (-1, 1):
        pipe = [(s * .40, .50, .60), (s * .50, .44, .42), (s * .52, .38, .0), (s * .50, .38, -.40)]; st.hi(sweep(spline(pipe, 60), .045, 16), "chrome"); st.lo(sweep(pipe, .050, 5), "chrome", cage=.03, dens=.6); st.hi(join(*[sweep([(s * .36, .56, z), (s * .46, .50, z - .05), (s * .50, .44, z - .14)], .026, 12) for z in (.56, .70)]), "chrome")
        st.both(lambda d: moved(lathe([(0, .05), (.05, .045), (.075, .015), (.080, -.04)][::-1] if d else [(.082, -.04), (.06, .045), (0, .05)], HI(d, 30, 7)).rot("x", 90), T(180, (s * .37, .50, -1.43))), "taillamp", cage=.02, dens=1.0)


CAR_FIRE = (0, .70, -1.14)
NO_FRONT, NO_BACK = (rot("x", -85), np.array([0, .835, .60])), (rot("y", 180), np.array([0, .50, -1.455]))
def _fan(p): p = np.asarray(p, float); return Geo(p, [tuple(range(len(p)))], [(0, 1)])
def lamp_eye(st, t, r, s, lid_=.4, paint="racepaint"):
    """A headlamp that is an eye. lid_: how much of it the lid covers."""
    st.both(lambda d: moved(lathe([(0, -.95), (.45, -.90), (.85, -.55), (1.0, -.05), (1.06, 0), (1.06, .06), (.98, .08)] if d else [(0, -.95), (.80, -.60), (1.06, .05)], HI(d, 60, 9)).scale(r).rot("x", 90), t), paint, cage=r * .16, dens=1.0)
    dome = lambda d: lathe([(math.cos(a) * .97, .04 + math.sin(a) * .42) for a in np.linspace(0, math.pi / 2, HI(d, 20, 4))][:-1] + [(0, .46)], HI(d, 60, 10)).scale(r).rot("x", 90); st.both(lambda d: moved(dome(d), t), "eyeglass", cage=r * .10, dens=1.7)
    p = np.array([-s * .16 * r, -.08 * r]); z = lambda q: (.04 + .42 * math.sqrt(max(0, 1 - (np.hypot(*q) / (.97 * r)) ** 2))) * r; on = lambda c, k, up: lathe([(k, 0), (k * .7, k * .07), (0, k * .10)], 40).rot("x", 90).move(*c, z(c) - k * .12 + up); st.hi(moved(on(p, r * .56, .001), t), "iris"); st.hi(moved(on(p, r * .36, .008), t), "inkpaint"); st.hi(moved(on(p + [.17 * r, .19 * r], r * .15, .016), t), "glint")
    def cover(d): a = np.linspace(-90, 90, HI(d, 50, 7)); v = np.linspace(0, 1, HI(d, 16, 3)); g = facing(surf(lambda u, w: (lambda th, ph: np.stack([np.cos(ph) * np.sin(th) * 1.05 * r, np.sin(ph) * 1.07 * r, np.cos(ph) * np.cos(th) * .55 * r + .02 * r], 1))((u - .5) * math.pi, RAD(90 - lid_ * 115) + w * RAD(lid_ * 115)), 0, 0, us=(a + 90) / 180, vs=v), len(a) // 2, (0, .4, 1)); return g
    st.both(lambda d: moved(cover(d), t), paint, cage=r * .14, dens=1.1)
def mouth(st, w, y, z, h, bend_, bars=5):
    """A grille that smiles."""
    curve = lambda x, k: (x, y + k * (h * (1 - .55 * (x / w) ** 2)) * .5 + bend_ * x * x / w * .8, z - .55 * x * x); xs = np.linspace(-w, w, 24); ring = [curve(x, -1) for x in xs] + [curve(x, 1) for x in xs[::-1]]; st.hi(sweep(ring + ring[:1], h * .15, 12, up=(0, 0, 1)), "chrome"); st.hi(Geo([np.array(p) - [0, 0, .012] for p in ring], [tuple(range(len(ring)))], []), "tarpaint")
    st.hi(join(*[sweep([curve(x, -1), curve(x, 1)], h * .075, 8, up=(1, 0, 0)) for x in np.linspace(-w, w, bars + 2)[1:-1]]), "chrome"); xl = np.linspace(-w * 1.10, w * 1.10, 5); lo_ = [(x, curve(min(max(x, -w), w), k)[1] + k * h * .13, z - .55 * x * x + .02) for k in (-1, 1) for x in xl]; st.lo(facing(Geo(lo_, [(i, i + 1, i + 6, i + 5) for i in range(4)], [(0, 1)]), 2, (0, 0, 1)), "chrome", cage=.05, dens=1.2)


def racewheel(st):
    """A wheel of the cars, .42 m, its axle along x and its middle at the origin. The tanker uses it 1.18 times larger."""
    A = (rot("z", 90), np.zeros(3)); tyre(st, A, .42, .30, "rubber", 12, 22, 8, 1.0, .03, 0); q = np.random.RandomState(2); patch(st, A, .42, .30, 40, "patchorange", q); patch(st, A, .42, .30, 215, "patchpetrol", q)
    for s in (-1, 1): F = (rot("y", 90 * s), np.zeros(3)); pr = [(.265, .125), (.245, .135), (.215, .085), (.10, .075), (.075, .125), (0, .135)]; st.both(lambda d: moved(lathe(pr if d else [(.268, .125), (.10, .09), (0, .135)], HI(d, 80, 9)).rot("x", 90), F), "rimpaint", cage=.03, dens=1.0); st.hi(moved(join(*[ball(.017, 10, 6).move(*(np.array([math.cos(a), math.sin(a), 0]) * .155 + [0, 0, .088])) for a in np.arange(5) / 5 * TAU]), F), "steel"); st.hi(moved(join(*[bevel(box(.035, .12, .012), .004, 2).move(0, .165, .085).rot("z", a) for a in range(36, 396, 72)]), F), "tarpaint")


def number_plate(st, k):
    """The number of one car for its two plates."""
    for t, m in ((NO_FRONT, 1.0), (NO_BACK, 1.0)): t2 = after(t, T(180 if False else 0, (0, 0, .028))); st.hi(moved(number(k, .60 * m), t2), "numpaint"); st.lo(moved(quad(.30, .38), t2), "numsheet", cage=.03, dens=2.2)


# ------------------------------------------------------------------ the drivers

SH = (-.185, .235, .02)
def racer(st):
    """A child with a helmet, from the belt up. The origin is the seat. The waving arm is its own model. The helmet takes the color of the copy."""
    body = [(0, -.05), (.17, -.05), (.215, .06), (.205, .18), (.15, .27), (.10, .30)]; st.both(lambda d: (lambda g: push(g, fbm(g.v, 4, 2, 2) * .006 + .005 * np.sin(g.v[:, 1] * 60) * (np.abs(g.v[:, 0]) > .12)) if d else g)(lathe(spline([(*p, 0) for p in body], 60)[:, :2] if d else body[1:], HI(d, 120, 9), start=180).scale(1, 1, .85)), "overall", cage=.04, dens=.8)
    st.both(lambda d: sweep(spline([(.18, .22, .0), (.27, .16, .12), (.22, .20, .26), (.12, .30, .30)], 40) if d else [(.18, .22, 0), (.27, .16, .12), (.12, .31, .30)], HI(d, .058, .062), HI(d, 20, 5)), "overall", cage=.03, dens=.7); st.both(lambda d: ball(.075, HI(d, 30, 6), HI(d, 20, 4)).move(.10, .34, .31), "mitten", cage=.03, dens=.7)
    st.both(lambda d: (lambda g: push(g, np.abs(np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 9)) * .008) if d else g)(lathe([(.10, .235), (.17, .25), (.19, .295), (.16, .335), (.10, .34)], HI(d, 160, 9), start=180)), "scarfyellow", cage=.04, dens=.8)
    tail_ = lambda d: facing(surf(lambda u, v: np.stack([.04 + (u - .5) * (.13 + .05 * v) + .05 * np.sin(v * 5), .30 + .05 * np.sin(v * 6.0) + .05 * v, -.15 - .46 * v], 1), HI(d, 14, 1), HI(d, 60, 3)), 0, (0, 1, 0)); st.hi(tail_(True), "scarfyellow"); st.lo(tail_(False), "scarfyellow", cage=.04, dens=.9)
    c = np.array([0, .545, 0]); R = .235; st.both(lambda d: (lambda g: push(g, fbm(g.v, 14, 3, 4) * .008) if d else g)(ball(R, HI(d, 160, 11), HI(d, 100, 7), .92)).move(*c), "furface", cage=.045, dens=2.2)
    # Helmet: a shell over the back and the top, with an edge of leather, a stripe and two goggles pushed up.
    def shell(d, k=1.0):
        a = np.linspace(-180, 180, HI(d, 140, 13)); v = np.linspace(0, 1, HI(d, 40, 5)); low = lambda th: np.where(np.abs(th) < 70, 24 + 10 * np.cos(np.radians(th) * 1.28), 24 - np.minimum(1, (np.abs(th) - 70) / 45) * 50)
        def f(u, w): th = (u - .5) * 360; ph = low(th) * (1 - w) + 90 * w; r = R * 1.13 * k; return c + np.stack([np.sin(np.radians(th)) * np.cos(np.radians(ph)) * r, np.sin(np.radians(ph)) * r * .97, np.cos(np.radians(th)) * np.cos(np.radians(ph)) * r], 1)
        g = surf(f, 0, 0, us=(a + 180) / 360, vs=v if d else (0, .35, .70, 1.0)); return facing(g, len(a) + 2, g.v[len(a) + 2] - c), f
    g, f = shell(True); st.hi(g, "helmetsmall"); st.lo(shell(False)[0], "helmetsmall", cage=.045, dens=1.3); st.hi(sweep(f(np.linspace(0, 1, 120), np.zeros(120)), .017, 10), "leather")
    for s in (-1, 1): G = after((np.eye(3), c), frame(np.array([s * .088, .155, .205]), (s * .25, .55, 1))); st.hi(moved(sweep(np.array(circle(.066, 40) + circle(.066, 1)), .020, 12), G), "brass"); st.lo(moved(lathe([(.090, -.03), (.082, .022), (0, .024)], 8).rot("x", 90), G), "goggle", cage=.03, dens=1.4); st.hi(moved(lathe([(.066, 0), (.04, .015), (0, .02)], 30).rot("x", 90), G), "goggle")
    st.hi(sweep(f(np.linspace(0, 1, 90), np.full(90, .30)) * [1.02, 1, 1.02], .016, 8), "leather")
    # Ears come out of two holes.
    def ear(d, s):
        n = HI(d, 40, 5); m = HI(d, 16, 2); mid = spline([(s * .13, .72, -.02), (s * .19, .88, -.05), (s * .29, 1.02, -.10), (s * .41, 1.05, -.15)], n); w = np.interp(np.linspace(0, 1, n), [0, .35, .7, 1], [.062, .115, .092, .010]); g = surf(lambda u, v: np.array([mid[int(round(b * (n - 1)))] + (a - .5) * 2 * w[int(round(b * (n - 1)))] * unit(np.cross(np.gradient(mid, axis=0)[int(round(b * (n - 1)))], [0, .25, 1.0])) + np.array([0, 0, 1]) * -.030 * (1 - (2 * a - 1) ** 2) for a, b in zip(u, v)]), m, n - 1); return facing(g, m, (0, 0, 1))
    for s in (-1, 1): st.hi(ear(True, s), "earskin"); st.lo(ear(False, s), "earskin", cage=.05, dens=1.0); st.hi(sweep([c + np.array([s * .13, .175, -.02]) + [math.sin(a) * .055, math.cos(a) * .02 * -s * s, math.cos(a) * .055] for a in np.linspace(0, TAU, 30)], .014, 8), "leather")
    # The face calls for help, and it is not hurt.
    for s in (-1, 1): E = after((np.eye(3), c), frame(np.array([s * .092, .015, .205]), (s * .40, .0, 1))); st.hi(moved(lathe([(.044, 0), (.031, .016), (0, .022)], 30).scale(1, 1, 1.25).rot("x", 90), E), "kideye"); st.hi(moved(ball(.014, 12, 8).move(.012, .020, .018), E), "glint")       # only painted: the face catches them
    st.hi(ball(.024, 20, 12, .8).move(*(c + [0, -.035, .234])), "nosebrown"); st.hi(lathe([(.040, 0), (.0, .004)], 30).scale(1, 1, 1.25).rot("x", 90).move(*(c + [0, -.098, .216])), "mouthred"); st.hi(sweep(np.array(circle(.041, 30) + circle(.041, 1)) * [1, 1.25, 1] + c + [0, -.098, .216], .008, 8), "nosebrown")


def racer_arm(st):
    """The right arm with a white cloth. The origin is the shoulder, the arm points up. It waves around z."""
    st.both(lambda d: sweep(spline([(0, -.02, 0), (-.02, .16, 0), (0, .34, 0)], 30) if d else [(0, -.02, 0), (-.02, .16, 0), (0, .34, 0)], HI(d, .056, .060), HI(d, 20, 5)), "overall", cage=.03, dens=.8); st.both(lambda d: ball(.080, HI(d, 30, 7), HI(d, 20, 4)).move(0, .39, 0), "mitten", cage=.03, dens=.9)
    cloth = lambda d: facing(surf(lambda u, v: np.stack([-.02 - .50 * u, .44 + (v - .5) * (.12 + .30 * np.minimum(1, u * 2.2)) + .06 * np.sin(u * 4.5) - .10 * u, .05 * np.sin(u * 7) * u], 1), HI(d, 50, 4), HI(d, 30, 1)), 0, (0, 0, 1)); g = cloth(True); st.hi(push(g, fbm(g.v, 5, 3, 3) * .02), "clothwhite"); st.lo(cloth(False), "clothwhite", cage=.06, dens=1.0)


# ------------------------------------------------------------------ the tanker

TANK, TANK_Z = (0, 1.64, 0), (-2.36, .56)
KT = .84           # the tanker is drawn larger and then made smaller, so that it fits under the lights
TW = tuple((s * .84 * KT, .495 * KT, z * KT, 1.0) for z in (1.62, -.78, -1.80) for s in (-1, 1))
def tanker(st):
    """Front +z, 4.1 m long, 1.8 m wide, 2.15 m high. The fire sits on the walkway at (0, 2.05, -1.09). The driver sits at (0, 1.00, .84). The lid is its own model at LID * KT."""
    first = count(st); zz = np.array([-2.36, -2.30, -2.12, .32, .50, .56]); rr = np.array([.34, .70, .88, .88, .70, .34]); squash = .82
    def tank(d):
        g = lathe([(0, zz[0])] + ([(float(a), float(b)) for b, a in fillet([(z, r, 0) for z, r in zip(zz, rr)], .10, 8)[:, :2]] if d else list(zip(rr, zz))) + [(0, zz[-1])], HI(d, 200, 14), start=0)
        g = _fine(g, .10) if d else g; g = g.rot("x", 90).scale(1, squash, 1).move(*TANK)
        if not d: return g
        z = g.v[:, 2]; return push(g, fbm(g.v, 1.8, 3, 7) * .022 - .010 * sum(np.exp(-((z - k) / .010) ** 2) for k in (-1.55, -.90, -.25)))
    st.both(tank, "tankpaint", cage=.08, dens=1.05); hoop = lambda z, r=.905: [(math.sin(a) * r, math.cos(a) * r * squash + TANK[1], z) for a in np.linspace(0, TAU, 80)]
    for z in (-1.96, -1.24, .24): st.hi(sweep(hoop(z), .032, 10), "petroltin")
    rivets(st, [(math.sin(a) * .90, math.cos(a) * .90 * squash + TANK[1], z) for z in (-1.50, -.85, -.20) for a in np.arange(26) / 26 * TAU], .016)
    # The walkway for the fire, scorched, with two low rails.
    st.hi(join(*[_fine(bevel(box(.13, .04, 1.36), .012, 2), .08).move(x, 2.385, -1.30) for x in np.linspace(-.36, .36, 6)]), "scorched"); st.lo(flat_sides(box(.90, .10, 1.38)).move(0, 2.36, -1.30), "scorched", cage=.05, dens=.8)
    for s in (-1, 1): r = [(s * .48, 2.34, -2.0), (s * .48, 2.55, -1.96), (s * .48, 2.55, -.66), (s * .48, 2.34, -.62)]; st.hi(sweep(fillet(r, .06, 5), .024, 12), "postred"); st.lo(sweep(r, .028, 3, caps=False), "postred", cage=.02, dens=.6)
    st.both(lambda d: lathe([(.24, -.12), (.31, -.12), (.31, .06), (.35, .08), (.35, .11), (.24, .11)] if d else [(.32, -.10), (.34, .11), (.22, .11)], HI(d, 60, 10)).move(LID[0], LID[1] - .09, LID[2] + .32), "petroltin", cage=.03, dens=.7); st.both(lambda d: disc(.26, HI(d, 40, 10)).rot("x", -90).move(LID[0], LID[1] - .02, LID[2] + .32), "lemonade", cage=.03, dens=.6)
    # Frame, fenders, cab.
    for s in (-1, 1):
        st.both(lambda d: soft_box(.16, .20, 4.3, .02, d, 4, .10, .012, 6 + s, 0).move(s * .42, .72, -.10), "beam", cage=.04, dens=.55); st.hi(join(*[_beam((s * .42, .80, z), (s * .62, 1.12, z), .14, .16, seed=int(z * 5 + 20)) for z in (-1.96, -1.24, .24)]), "beam")
        for z0, z1 in ((-2.42, -.18), (1.02, 2.20)):
            c = (z0 + z1) / 2; L = (z1 - z0) / 2; pr = lambda d: facing(surf(lambda u, v: np.stack([s * (.66 + .40 * v), .62 + (.50 if L > .7 else .46) * np.maximum(0, 1 - np.abs(2 * u - 1) ** (5 if L > .7 else 2.4)) ** .5 - .06 * v ** 3, c + (2 * u - 1) * L], 1), HI(d, 80, 8), HI(d, 14, 1)), 3, (0, 1, 0)); g = pr(True); st.hi(push(g, fbm(g.v, 3, 3, 5) * .014), "cabpaint"); st.lo(pr(False), "cabpaint", cage=.06, dens=.75); st.hi(sweep(g.v[-81:], .020, 8), "postcream")
    ZC, WC, TC, BC, EC = (.68, .74, 1.0, 1.36, 1.62, 1.98, 2.24, 2.36), (.70, .78, .80, .78, .66, .58, .50, .34), (1.38, 1.44, 1.44, 1.42, 1.38, 1.32, 1.20, 1.04), (.62, .56, .54, .54, .54, .56, .62, .74), (.6, .5, .48, .55, .7, .8, .88, .95)
    def cab(d):
        g = loft(ZC, WC, TC, BC, HI(d, 120, 12), EC, HI(d, 120, 0))
        if not d: return g
        x, y, z = g.v.T; return push(g, fbm(g.v, 2.2, 3, 3) * .016 - .012 * sum(np.exp(-((z - k) / .008) ** 2) for k in (1.50, .84)) - .010 * np.exp(-((z - 1.30) / .008) ** 2) * (y < 1.3) + np.where((np.abs(x) > .34) & (y > .86) & (y < 1.12) & (z > 1.62) & (z < 2.05), np.maximum(0, np.sin(z * 60)) * .018, 0))
    st.both(cab, "cabpaint", cage=.06, dens=.95); ring = np.array([(.50 * math.sin(a), 1.455, 1.02 + .27 * math.cos(a)) for a in np.linspace(0, TAU, 60)]); st.hi(sweep(ring, .045, 14), "leather"); st.lo(sweep(ring[[0, 8, 15, 22, 30, 37, 45, 52, 59]], .052, 4, caps=False), "leather", cage=.03, dens=.6); hole = ring[:-1:6] - [0, .008, 0]; st.both(lambda d: upward(_fan(hole)), "tarpaint", cage=.04, dens=.4)
    shield = [(-.52, 1.40, 1.44), (-.50, 1.84, 1.38), (.50, 1.84, 1.38), (.52, 1.40, 1.44)]; st.hi(sweep(fillet(shield, .06, 5), .030, 12), "brass"); st.hi(sweep([(0, 1.42, 1.44), (0, 1.84, 1.38)], .020, 10), "brass"); st.lo(sweep(shield, .034, 4, caps=False), "brass", cage=.02, dens=.6); st.lo(sweep([(0, 1.42, 1.44), (0, 1.84, 1.38)], .024, 3, caps=False), "brass", cage=.02, dens=.5)
    # The face: two large lamps with heavy lids, a wide mouth, a bumper.
    for s in (-1, 1): lamp_eye(st, T(s * 8, (s * .47, 1.40, 1.96), -3), .25, s, .52, "cabpaint")
    mouth(st, .40, .90, 2.42, .20, .34, 7); board_ = [(-1.0, .50, 2.18), (-.62, .50, 2.46), (.62, .50, 2.46), (1.0, .50, 2.18)]; dashes(st, spline(board_, 60), .10, .30, seed=8); st.lo(sweep(board_, .12, 4), "postred", cage=.05, dens=.7)
    for z in (1.62, -.78, -1.80): st.both(lambda d: sweep([(-.8, .495, z), (.8, .495, z)], HI(d, .05, .055), HI(d, 14, 4), caps=False), "iron", cage=.03, dens=.35)
    # Behind: a board with two red lamps. The wheel of a lemon is painted on the end of the tank.
    st.both(lambda d: soft_box(1.70, .20, .08, .02, d, 4, .08, .01, 5, 0).move(0, .74, -2.42), "postcream", cage=.04, dens=.7)
    for s in (-1, 1): st.both(lambda d: moved(lathe([(0, .07), (.07, .06), (.105, .02), (.11, -.04)][::-1] if d else [(.112, -.04), (.085, .06), (0, .07)], HI(d, 30, 8)).rot("x", 90), T(180, (s * .66, .74, -2.46))), "taillamp", cage=.02, dens=.9)
    for s in (-1, 1): pipe = [(s * .70, 1.0, .74), (s * .92, 1.05, .70), (s * .95, 1.5, .68), (s * .95, 2.15, .66)]; st.hi(sweep(spline(pipe, 50), .055, 16), "chrome"); st.lo(sweep(pipe, .062, 5), "chrome", cage=.03, dens=.55)
    shrink(st, first, KT)


LID, LEMON = (0, 2.50, -.34), (-.52, 1.62)
def tanker_lid(st):
    """The lid of the tank. The origin is the hinge behind it. Open is rotation.x = -1.9."""
    first = count(st); st.both(lambda d: (lambda g: push(g, fbm(g.v, 5, 3, 4) * .012) if d else g)(lathe([(0, .17), (.16, .15), (.30, .08), (.37, .02), (.37, -.02)][::-1] if d else [(.375, -.02), (.32, .08), (0, .17)], HI(d, 70, 11)).move(0, .02, .32)), "drumred", cage=.04, dens=1.0); wheel_ = [(math.sin(a) * .15, .22, .32 + math.cos(a) * .15) for a in np.linspace(0, TAU * 1.04, 42)]; st.hi(sweep(wheel_, .022, 10), "goldpaint"); st.lo(sweep(wheel_[:-1:6][:7] + wheel_[:1], .026, 3, caps=False), "goldpaint", cage=.02, dens=.7); st.hi(join(*[sweep([(0, .22, .32), (math.sin(a) * .15, .22, .32 + math.cos(a) * .15)], .014, 8) for a in (0, 2.1, 4.2)], sweep([(0, .16, .32), (0, .23, .32)], .022, 10)), "goldpaint"); shrink(st, first, KT)


# ------------------------------------------------------------------ a second house, the grandstand, and what stands around

def front_door(st, D, w, h, mat="doororange"):
    """The double door of the mechanics in its wooden arch."""
    porch = lambda d: frame_ring(arch(w, h, HI(d, 30, 5)), .13, .30, -.35, d, .02); st.hi(moved(_fine(porch(True), .10), D), "beam"); st.lo(moved(porch(False), D), "beam", cage=.05, dens=.6); o = arch(w, h, 40)
    for s in (-1, 1): st.hi(moved(solid(bevel(prism([(max(0, x * s) * s, y) for x, y in o], .05), .008, 2, 50)), after(D, T(0, (s * .006, 0, .12)))), mat); st.hi(moved(ball(.035, 16, 10).move(s * .07, .66, .17), D), "brass"); st.hi(moved(prism(circle_flat(.12, 30), .03).move(s * .24, 1.10, .14), D), "pane"); st.hi(moved(loop([(s * .24 + math.cos(a) * .12, 1.10 + math.sin(a) * .12, .16) for a in np.arange(40) / 40 * TAU], .020, 10), D), "brass")
    st.hi(moved(join(*[bevel(box(.40, .07, .03), .008, 2).move(s * .24, y, .155) for s in (-1, 1) for y in (.28, .86)]), D), "iron"); st.lo(moved(_flat(arch(w, h, 5), .15), D), mat, cage=.07, dens=.9)


def garage1(st):
    """An oil can for a giant. The spout is the chimney, the handle carries a swing."""
    R = 1.26; pr = [(R, -.40), (R, .10), (R + .05, .14), (R + .05, .22), (R, .26), (R, 1.96), (R + .06, 2.0), (R + .06, 2.12), (R - .04, 2.16)]
    def tin(d):
        if not d: return lathe([(R + .01, -.40), (R + .02, 1.0), (R + .06, 2.13)], 15, start=180)
        g = lathe([tuple(q[:2]) for q in fillet([(*q, 0) for q in pr], .02, 4)], 260, start=180); g = _fine(g, .09); a = np.degrees(np.arctan2(g.v[:, 0], g.v[:, 2])); y = g.v[:, 1]; return push(g, fbm(g.v, 1.5, 3, 3) * .035 - .055 * np.exp(-(((a - 95) / 13) ** 2 + ((y - 1.3) / .25) ** 2)) - .010 * np.exp(-(((a + 165) / .7) ** 2)))
    st.both(tin, "canpaint", cage=.09, dens=.62); cone_ = [(R + .02, 2.12), (.95, 2.42), (.44, 2.80), (.27, 2.92), (.27, 3.10)]; st.both(lambda d: (lambda g: push(g, fbm(g.v, 2, 3, 5) * .03) if d else g)(lathe([tuple(q[:2]) for q in spline([(*q, 0) for q in cone_], 60)] if d else [cone_[k] for k in (0, 2, 4)], HI(d, 200, 13), start=180)), "canred", cage=.08, dens=.55)
    rivets(st, [polar(a, R + .05, 2.06) for a in np.arange(40) * 9], .020); sp = [(0, 3.0, 0), (.02, 3.38, 0), (.30, 3.86, 0), (.92, 4.28, 0)]; st.hi(sweep(spline(sp, 60), np.linspace(.20, .085, 60), 24), "brass"); st.lo(sweep(spline(sp, 6), np.linspace(.205, .095, 6), 6), "brass", cage=.04, dens=.5); st.hi(sweep([(-.0, 3.06, 0), (0, 3.16, 0)], .30, 40), "steel"); st.lo(lathe([(.31, 3.05), (.31, 3.17), (.18, 3.18)], 8), "steel", cage=.03, dens=.4)
    H = [(-1.24, 1.84, 0), (-1.74, 1.86, 0), (-2.06, 1.62, 0), (-2.04, 1.12, 0), (-1.70, .74, 0), (-1.24, .62, 0)]; st.hi(sweep(spline(H, 60), .085, 20), "canred"); st.lo(sweep(spline(H, 8), .095, 5), "canred", cage=.04, dens=.5)
    # A swing on the spout side: a rope and a tyre. A child has just jumped off.
    B = [(.9, 2.35, .55), (2.05, 2.72, .75)]; st.both(lambda d: _beam(B[0], B[1], .11, .11, seed=3) if d else sweep(B, .068, 4), "beam", cage=.03, dens=.5); ropes(st, [(1.92, 2.66, .73), (2.0, 1.1, .73)], .022, steps=1, n=3, cage=.02, dens=.5); tyre(st, (rot("z", 5) @ rot("x", 84) , np.array([2.02, .70, .73])), .38, .24, "rubbercream", 9, 16, 33, .55, .05, 1)
    D = T(0, (0, 0, 1.20)); front_door(st, D, .90, 1.34, "doorpetrol"); st.both(lambda d: soft_box(1.24, .28, .56, .05, d, 4, .06, .02, 4, 1).move(0, -.09, 1.80), "concrete", cage=.05, dens=.5)
    first = count(st); o = circle_flat(.22, 40); st.hi(prism(o, .03), "pane"); st.hi(loop([(x, y, .03) for x, y in circle_flat(.235, 50)], .040, 12), "brass"); st.hi(join(box(.03, .42, .03).move(0, 0, .03), box(.42, .03, .03).move(0, 0, .03)), "brass"); st.lo(_flat(circle_flat(.275, 9), .04), "pane", cage=.05, dens=.95)
    repeat(st, first, [(rot("y", a), polar(a, R + .03, y)) for a, y in ((-44, 1.38), (47, 1.30), (150, 1.45), (205, 1.05))]); drum(st, T(0, (-1.25, -.14, 1.30)), "drumred", 6)


SEATS = [(-1.45, .42, .78), (-.35, .42, .74), (.95, .42, .80), (-.95, .92, .10), (.35, .92, .14), (1.50, .92, .08), (-1.55, 1.42, -.56), (.0, 1.42, -.52), (1.05, 1.42, -.56)]      # the same list is in racers.ts
def stand(st):
    """Three rows under a striped cloth. The children are copies of `racerfar`, so they can turn their heads."""
    W = 4.4; steps_ = [(1.10, -.50), (1.10, .40), (.45, .40), (.45, .90), (-.20, .90), (-.20, 1.40), (-.95, 1.40), (-.95, 1.95)]
    for k, (y, z0, z1) in enumerate(((.40, .45, 1.10), (.90, -.20, .45), (1.40, -.95, -.20))):
        for i in range(3): b = (z1 - z0) / 3; st.hi(_fine(bevel(box(W + .06 * ((i + k) % 2), .05, b - .012), .012, 2), .14).move(.02 * (i - 1), y - .025, z0 + b * (i + .5)), "deckwood")
        for i in range(22): x = -W / 2 + W / 22 * (i + .5); st.hi(_fine(bevel(box(W / 22 - .010, .54 if k else .92, .04), .010, 2), .10).move(x, y - (.30 if k else .50), z1 - .02), ("postred", "postcream")[(i // 2 + k) % 2])
    v = [(s * W / 2, y, z) for z, y in steps_[:-1] for s in (-1, 1)]; st.lo(Geo(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(6)], [(0, 1)]), "deckwood", cage=.07, dens=.42)
    for s in (-1, 1): side = [(s * W / 2, y, z) for z, y in [(1.10, -.50), (1.10, .40), (.45, .40), (.45, .90), (-.20, .90), (-.20, 1.40), (-.95, 1.40), (-.95, -.50)]]; g = facing(Geo(side, [tuple(range(8))], [(0, 1)]), 0, (s, 0, 0)); st.lo(g, "postpetrol", cage=.06, dens=.25); st.hi(facing(Geo([(x - s * .0, y, z) for x, y, z in side], [tuple(range(8))], [(0, 1)]), 0, (s, 0, 0)), "postpetrol"); st.hi(join(*[_beam((s * (W / 2 + .02), -.45, z), (s * (W / 2 + .02), y, z), .06, .10, seed=k) for k, (z, y) in enumerate(((1.0, .36), (.35, .86), (-.30, 1.36)))]), "beam")
    # The back: few wide boards, because fine planks flicker in so small a picture.
    for i in range(9): b = W / 9; st.hi(_fine(bevel(box(b + .002, 2.55, .05), .022, 3), .07).move(-W / 2 + b * (i + .5), .775, -.96 - .006 * (i % 2)), "postpetrol")
    st.lo(facing(Geo([(-W / 2, -.5, -.995), (W / 2, -.5, -.995), (W / 2, 2.05, -.995), (-W / 2, 2.05, -.995)], [(0, 1, 2, 3)], [(0, 1)]), 0, (0, 0, -1)), "postpetrol", cage=.05, dens=.42)
    # Posts and the cloth: red and cream stripes, torn at one corner and sewn again.
    P = [(-W / 2 + .08, 1.06, 2.45), (W / 2 - .08, 1.06, 2.45), (-W / 2 + .08, -.90, 3.05), (W / 2 - .08, -.90, 3.05)]
    for x, z, y in P: st.both(lambda d: sweep([(x, -.4, z), (x, y, z)], .055, HI(d, 16, 4), caps=False), "postcream", cage=.03, dens=.4)
    roof = lambda d, up=0.0: facing(surf(lambda u, v: np.stack([(u - .5) * (W + .5), 3.12 - .72 * v - .10 * np.sin(np.pi * v) - .06 * np.cos(u * TAU * 2) * v + up - .30 * np.maximum(0, v - .86) / .14, -1.12 + 2.45 * np.minimum(v, .90) / .90], 1), HI(d, 120, 6), 0, vs=np.linspace(0, 1, 40) if d else (0, .5, .86, 1)), HI(d, 130, 1), (0, 1, 0)); g = roof(True); st.hi(g, "awning"); st.hi(g.move(0, -.03, -.03).flip(), "awning"); st.lo(roof(False), "awning", cage=.10, dens=.50)


def racer_far(st):
    """The same child with few triangles: the audience, and everybody who is far away."""
    c = np.array([0, .545, 0]); lo = lambda g, m, dens=.8, cage=.10: st.lo(g, m, cage=cage, dens=dens); lo(lathe([(.21, -.05), (.20, .18), (.10, .32)], 6, start=180).scale(1, 1, .9), "overall", .6); lo(lathe([(.10, .32), (.235, .46), (.23, .58), (.17, .66)], 8, start=180), "furface", 1.6, .06); lo(lathe([(.272, .50), (.262, .66), (.16, .80), (0, .83)], 8, start=180).warp(lambda p: p + np.stack([0 * p[:, 0], .10 * np.maximum(0, p[:, 2]) / .27 * (p[:, 1] < .55), 0 * p[:, 0]], 1)), "helmetsmall", 1.5, .07)
    for s in (-1, 1): lo(facing(Geo([(s * .09, .74, -.02), (s * .20, .72, -.02), (s * .40, .98, -.09), (s * .36, 1.09, -.13), (s * .16, .94, -.07)], [(0, 1, 2, 3, 4)], [(0, 1)]), 0, (0, 0, 1)), "earskin", .8)


# ------------------------------------------------------------------ the skyline: table rocks of the desert

ROCKS = ((3.4, 5.6, [(1.22, -1.6), (1.12, .3), (.94, .8), (.90, 2.2), (.80, 2.5), (.78, 4.2), (.84, 4.5), (.80, 5.4), (.62, 5.6)], 3, .16), (1.9, 7.4, [(1.70, -1.6), (1.35, .5), (.86, 1.2), (.70, 3.2), (.52, 4.4), (.60, 5.2), (.98, 5.7), (1.02, 6.9), (.70, 7.4)], 8, .13), (4.8, 2.9, [(1.16, -1.8), (1.08, .2), (.92, .6), (.90, 1.4), (.70, 1.7), (.68, 2.7), (.55, 2.9)], 5, .22))
def rock(st, k):
    """A table rock in layers. The foot goes deep into the round ground. Large and with few colors, for the edge of the picture."""
    R, H, prof, seed, wild = ROCKS[k]; q = np.random.RandomState(seed); ph = q.uniform(0, TAU, 4); long_ = (1.25, 1.0, 1.5)[k]
    def out(a, y): return 1 + wild * (np.sin(2 * a + ph[0]) * .5 + np.sin(3 * a + ph[1] + y * .15) * .6 + np.sin(5 * a + ph[2]) * .4)
    def f(d):
        pr = [tuple(p[:2]) for p in spline([(r_ * R, y, 0) for r_, y in prof], 150)] if d else [(r_ * R, y) for r_, y in prof]; g = lathe(pr + [(0, H + .05)], HI(d, 280, 15), start=180); v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); m = out(a, v[:, 1]); v = v * np.stack([m * long_, np.ones(len(v)), m], 1); v[:, 0] += .10 * v[:, 1] * (k == 1) * np.sin(v[:, 1] * .5); g = Geo(v, g.f, g.seams)
        if not d: return g
        y = v[:, 1] + .12 * np.sin(a * 3); crack = np.abs(np.sin(a * 7 + ph[3] + .4 * np.sin(y * 1.3))); return push(g, fbm(v, .55, 4, seed) * .30 + .10 * np.sign(np.sin(y * 4.6)) * smoothstep(0, .3, np.abs(np.sin(y * 4.6))) * (y > .2) - .22 * np.exp(-(crack / .10) ** 2) * (y > .4) * (y < H - .3))
    st.both(f, "mesa", cage=.95, dens=.17, smooth=True)


def flags(st):
    """A string of flags over the road, 3 m above it: the cars and the tanker drive under it."""
    for s in (-1, 1): dashes(st, [(s * 2.15, -.2, 0), (s * 2.22, 3.75, 0)], .07, .62, ("postcream", "postred"), seed=s + 4); st.lo(sweep([(s * 2.15, -.2, 0), (s * 2.22, 3.75, 0)], .082, 5, caps=False), "postcream", cage=.04, dens=.5); st.both(lambda d: ball(.12, HI(d, 30, 6), HI(d, 20, 3)).move(s * 2.22, 3.82, 0), "goldpaint", cage=.03, dens=.5); tyre(st, T(20 * s, (s * 2.15, .04, 0)), .34, .24, n=8, lugs=14, seed=s + 40, dens=.45, patches=0)
    first = count(st); bunting(st, slack((-2.2, 3.66, 0), (2.2, 3.66, 0), .42, 80), 9, 2, .20, .52); aside(st, first)


def cactus(st):
    """It found a helmet. Two arms, one is waving. Dusty blue, because green belongs to the lamps."""
    trunk_ = [(0, -.25, 0), (.03, .5, 0), (-.02, 1.1, .02), (0, 1.52, 0)]; a1 = [(.12, .62, 0), (.50, .66, .04), (.62, .90, .05), (.60, 1.28, .04)]; a2 = [(-.12, .86, 0), (-.44, .90, -.04), (-.56, 1.10, -.05), (-.60, 1.36, -.02)]
    for path, r_, n, m in ((trunk_, .25, 8, 5), (a1, .145, 6, 5), (a2, .135, 6, 5)):
        k = 90; u = np.linspace(0, 1, k); rr = r_ * np.sqrt(np.clip(1 - np.maximum(0, (u - .86) / .145) ** 2, .02, 1)); g = sweep(spline(path, k), rr, 72); a = (np.arange(len(g.v)) % 72) / 72 * TAU; st.hi(push(g, (np.abs(np.cos(a * (5 if r_ > .2 else 4))) - .6) * r_ * .20), "cactusblue"); ul = np.array([0, .33, .66, .90, 1.0]); st.lo(sweep(spline(path, 101)[(ul * 100).astype(int)], [r_ * 1.06, r_ * 1.06, r_ * 1.06, r_ * 1.02, r_ * .45], n), "cactusblue", cage=.07, dens=.75)
    q = np.random.RandomState(4); st.hi(join(*[sweep([p, p + d_ * .055], [.006, .002], 5) for p, d_ in ((np.array([math.sin(a) * .26, y, math.cos(a) * .26]), unit(np.array([math.sin(a), .3, math.cos(a)]))) for a, y in zip(q.uniform(0, TAU, 60), q.uniform(.1, 1.3, 60)))]), "postcream")
    c = np.array([0, 1.42, 0]); st.both(lambda d: lathe([(.330, -.02), (.345, .10), (.30, .25), (.17, .345), (0, .37)] if d else [(.335, -.03), (.335, .16), (.18, .34), (0, .375)], HI(d, 90, 10), start=180).rot("z", 7).move(*c), "drumred", cage=.04, dens=.9, smooth=True); st.hi(sweep([(math.sin(a) * .335, 0, math.cos(a) * .335) for a in np.linspace(0, TAU, 60)], .024, 10).rot("z", 7).move(*c), "leather")
    for s in (-1, 1): G = after((rot("z", 7), c), frame(np.array([s * .115, .13, .315]), (s * .3, .25, 1))); st.hi(moved(sweep(np.array(circle(.082, 40) + circle(.082, 1)), .024, 12), G), "brass"); st.lo(moved(lathe([(.110, -.04), (.10, .025), (0, .028)], 7).rot("x", 90), G), "goggle", cage=.03, dens=1.1); st.hi(moved(lathe([(.082, 0), (.05, .018), (0, .024)], 30).rot("x", 90), G), "goggle")
    F = (rot("z", -14), np.array([.60, 1.265, .04])); st.hi(moved(join(*[ball(.075, 14, 8, .5).move(.075, .0, 0).rot("z", 28).rot("y", 72 * i) for i in range(5)]), F), "pinkflower"); st.hi(moved(ball(.040, 14, 8).move(0, .040, 0), F), "goldpaint"); st.lo(moved(lathe([(.03, -.03), (.150, .08), (0, .06)], 7), F), "pinkflower", cage=.04, dens=1.0)
    st.hi(join(*[_fine(bevel(box(.17, .055, .012), .004, 2), .04).rot("z", a).move(-.05, .62, .268 + z) for a, z in ((40, 0), (-40, .010))]), "patchorange")


def pump(st):
    """A petrol pump for water. The glass on top shows blue water, the hose hangs ready for the rocket."""
    st.both(lambda d: soft_box(1.10, .30, .90, .05, d, 4, .05, .02, 3, 1).move(0, -.02, 0), "concrete", cage=.05, dens=.45); st.both(lambda d: soft_box(.62, 1.10, .46, .10, d, 6, .05, .012, 5, 1).move(0, .68, 0), "pumpred", cage=.04, dens=1.2)
    drop_ = [(0, .20), (.055, .09), (.105, -.01), (.10, -.10), (.05, -.155), (0, -.165), (-.05, -.155), (-.10, -.10), (-.105, -.01), (-.055, .09)][::-1]
    for s in (0, 180): D = (rot("y", s), np.array([0, .74, 0])); st.hi(moved(prism(circle_flat(.225, 50), .02).move(0, 0, .232), D), "signcream"); st.hi(moved(solid(prism([p[:2] for p in fillet([(*p, 0) for p in drop_], .03, 3, closed=True)], .03)).move(0, 0, .238), D), "waterpaint")
    st.both(lambda d: lathe([(.24, 1.22), (.27, 1.24), (.27, 1.30), (.24, 1.32)] if d else [(.27, 1.22), (.27, 1.32)], HI(d, 60, 10)), "steel", cage=.03, dens=.4); st.both(lambda d: lathe([(.205, 1.30), (.205, 1.92)] if d else [(.21, 1.30), (.21, 1.92)], HI(d, 60, 10)), "waterglass", cage=.03, dens=.7); st.hi(join(*[sweep([polar(a, .225, 1.28), polar(a, .225, 1.95)], .014, 8) for a in range(0, 360, 60)]), "brass")
    st.both(lambda d: lathe([(.24, 1.90), (.29, 1.92), (.29, 1.98), (.20, 2.10), (.07, 2.17), (0, 2.18)] if d else [(.30, 1.90), (.30, 1.99), (.21, 2.115), (0, 2.20)], HI(d, 60, 9)), "pumpred", cage=.05, dens=.8)
    h = [(.31, 1.02, .05), (.52, .92, .08), (.60, .52, .12), (.50, .22, .16), (.42, .50, .20), (.38, .86, .16)]; st.hi(sweep(spline(h, 70), .034, 14), "rubber"); st.lo(sweep(spline(h, 9), .040, 4), "rubber", cage=.03, dens=.5); st.both(lambda d: sweep([(.38, .84, .16), (.37, 1.00, .17), (.40, 1.12, .27)], HI(d, .030, .036), HI(d, 14, 4)), "brass", cage=.03, dens=.6)
    st.both(lambda d: sweep([(-.31, .80, 0), (-.43, .80, 0), (-.43, 1.06, .10), (-.56, 1.06, .10)], HI(d, .026, .030), HI(d, 12, 3)), "iron", cage=.02, dens=.5)


def mechanic(st):
    """A tortoise with a cap: the slowest animal at the race track, and it is proud of its job. The hands hold a `cone` at HOLD."""
    st.both(lambda d: ball(1, HI(d, 90, 9), HI(d, 60, 6)).scale(.25, .33, .20).move(0, .44, .05), "tortbelly", cage=.04, dens=.8, smooth=True)
    def shell(d):
        g = ball(1, HI(d, 160, 11), HI(d, 100, 7)); v = g.v; g = Geo(np.stack([v[:, 0] * .36, v[:, 1] * .42, np.where(v[:, 2] > 0, v[:, 2] * .10, v[:, 2] * .30)], 1) + [0, .47, -.04], g.f, g.seams)
        if d: k = cells(g.v * [1, 1, .6], [(math.sin(a) * r_, .47 + math.cos(a) * r_ * 1.15, -.3) for r_, n in ((0, 1), (.20, 6), (.37, 10)) for a in np.arange(n) / n * TAU])[1] if False else np.minimum(np.abs(np.sin(g.v[:, 0] * 14)), np.abs(np.sin((g.v[:, 1] - .47) * 12))); g = push(g, -.016 * np.exp(-(k / .16) ** 2) * (g.v[:, 2] < -.06))
        return g
    st.both(shell, "tortshell", cage=.04, dens=.8, smooth=True); st.hi(sweep([(math.sin(a) * .365, .47 + math.cos(a) * .425, -.035) for a in np.linspace(0, TAU, 80)], .030, 12), "leather")
    for s in (-1, 1):
        st.both(lambda d: sweep([(s * .13, .24, .03), (s * .15, .0, .05)], [.085, .105], HI(d, 24, 6)), "tortskin", cage=.03, dens=.6); st.both(lambda d: ball(.115, HI(d, 30, 6), HI(d, 16, 3), .6).move(s * .15, .03, .09), "bootbrown", cage=.03, dens=.6)
        arm = [(s * .22, .60, .08), (s * .32, .48, .20), (s * .17, .44, .37)]; st.hi(sweep(spline(arm, 40), .062, 18), "tortskin"); st.lo(sweep(arm, [.066, .066, .078], 5), "tortskin", cage=.04, dens=.6); st.hi(ball(.078, 24, 14).move(*arm[-1]), "tortskin")
    head = np.array([0, .93, .13]); st.hi(sweep([(0, .66, .02), (0, .86, .09)], [.10, .085], 24), "tortskin"); st.lo(sweep([(0, .66, .02), (0, .86, .09)], [.105, .09], 6, caps=False), "tortskin", cage=.03, dens=.5); st.both(lambda d: ball(1, HI(d, 80, 10), HI(d, 50, 7)).scale(.155, .145, .185).move(*head), "tortskin", cage=.05, dens=3.2, smooth=True)
    for s in (-1, 1): E = after((np.eye(3), head), frame(np.array([s * .085, .035, .140]), (s * .5, .15, 1))); st.hi(moved(ball(.056, 24, 16, 1.2).scale(1, 1, .45), E), "signcream"); st.hi(moved(ball(.033, 16, 10).scale(1, 1.2, .5).move(-s * .004, -.004, .019), E), "inkpaint"); st.hi(moved(ball(.012, 8, 6).move(.009, .014, .033), E), "glint")
    st.hi(sweep([head + np.array([x, -.062 + 2.2 * x * x, .172 - 3.0 * x * x]) for x in np.linspace(-.085, .085, 20)], .009, 8), "nosebrown")
    st.both(lambda d: lathe([(.166, .0), (.168, .06), (.12, .125), (0, .145)], HI(d, 60, 9), start=180).rot("x", -8).scale(1.06, 1.1, 1.08).move(*(head + [0, .066, -.03])), "drumpetrol", cage=.03, dens=.8, smooth=True); st.both(lambda d: facing(surf(lambda u, v: np.stack([np.sin((u - .5) * 2.4) * (.15 + .13 * v), .06 - .03 * v - .02 * np.abs(u - .5), np.cos((u - .5) * 2.4) * (.15 + .13 * v)], 1), HI(d, 30, 4), HI(d, 6, 1)), 0, (0, 1, 0)).move(*(head + [0, .062, -.02])), "postred", cage=.03, dens=.7)
    st.hi(sweep([(math.sin(a) * .262, .30, .05 + math.cos(a) * .205) for a in np.linspace(-2, 2, 40)], .030, 10), "leather"); st.both(lambda d: moved(wrench(.30, True) if d else sweep([(0, -.15, 0), (0, .15, 0)], .030, 3), (rot("y", 60) @ rot("z", 14), np.array([.25, .25, .16]))), "steel", cage=.04, dens=.7)


def cone_model(st):
    n = len(st.los); cone(st, T(), .62)
    for p in st.los[n:]: p.dens *= 1.5
def tyres(st):
    """A soft wall beside a bend: three stacks in red, cream and black."""
    first = count(st)
    for k, m in enumerate(("rubber", "rubberred", "rubbercream")): st.hi(moved(tyre_form(True, .46, .30, 18, 12, k + 60), T(40 * k, (.015 * (k - 1), .12 + .285 * k, .01 * k))), m)
    st.lo(lathe([(.40, -.05), (.465, .05), (.465, .20), (.425, .262), (.465, .32), (.465, .49), (.425, .547), (.465, .61), (.44, .80), (.30, .835), (.22, .70)], 9), "rubber", cage=.10, dens=.75); repeat(st, first, [T(0, (-.96, 0, .04)), T(130, (0, 0, -.05)), T(245, (.95, .0, .06))])


def bridge(st):
    """Rails for a piece of the road, 5.6 m long, bent like the ground. The road itself goes through."""
    first = count(st); z = np.linspace(-2.8, 2.8, 40); up = lambda z: drop(z) + .16 * np.cos(np.clip(z / 2.8, -1, 1) * math.pi / 2); L = lambda y, zz: np.stack([np.full(len(zz), 1.72), up(zz) + y, zz], 1); zl = np.linspace(-2.8, 2.8, 5)
    dashes(st, L(.86, z), .10, .62, seed=2); st.lo(sweep(L(.86, zl), .115, 4), "postred", cage=.05, dens=.6); st.hi(sweep(L(.40, z), .055, 14), "beam"); st.lo(sweep(L(.40, zl), .062, 3, caps=False), "beam", cage=.03, dens=.45)
    for k, zz in enumerate((-2.6, -1.3, 0, 1.3, 2.6)): a, b = L(-.45, np.array([zz]))[0], L(1.06, np.array([zz]))[0]; dashes(st, [a, b], .085, .5, ("postpetrol", "postcream"), seed=k); st.lo(sweep([a, b], .098, 4), "postpetrol", cage=.04, dens=.5)
    st.both(lambda d: sweep(L(.02, z if d else zl), HI(d, .10, .11), HI(d, 12, 4), shape=None), "beam", cage=.04, dens=.4); repeat(st, first, [(np.eye(3), np.zeros(3)), (rot("y", 180), np.zeros(3))])


# ------------------------------------------------------------------ far away

def far(st, name):
    """Seen from more than about 18 m, painted from the detailed forms of the near model."""
    lo = lambda g, m, cage=.12, dens=.32: st.lo(g, m, cage=cage, dens=dens); q4 = lambda *c: Geo(list(c), [(0, 1, 2, 3)], [(0, 1)])
    if name == "looping":
        ks = np.concatenate([[-RUN], np.linspace(0, 1, 15), [1 + RUN]]); lo(strip(ks, lambda k: [(-half(k) - .10, .10), (-half(k) - .10, -.14), (half(k) + .10, -.14), (half(k) + .10, .10)]), "trackwood", .16, .30)
        X, Z, H = 1.72, 3.36, 5.1; G = float(drop(4.2)); P = [(x, z) for x in (-X, X) for z in (-Z, Z)]; [lo(sweep([(x * 1.34, G - .1, z * 1.12), (x, H + .2, z)], .13, 3, caps=False), "postcream", .07, .30) for x, z in P]; on = lambda i, y: np.array([P[i][0] * (1 + .34 * (1 - (y - G) / (H - G))), y, P[i][1] * (1 + .12 * (1 - (y - G) / (H - G)))]); [lo(sweep([on(a, y), on(b, y)], .10, 3, caps=False), "beam", .06, .2) for a, b, y in ((0, 2, 4.75), (1, 3, 4.75), (0, 1, 4.75), (2, 3, 4.75))]
        top = FOOT + 2 * RING + 1.02 + .10; lo(sweep([(0, top - 1.3, 0), (0, top - .6, 0)], .05, 3, caps=False), "beam", .04, .3); lo(prism(circle_flat(.74, 8), .13).move(0, top, 0), "signcream", .05, .6)
    if name == "pit":
        z = PD + .05; xs = np.linspace(-PW, PW, 7); arc = [(x, float(vault(x, .30)), z) for x in xs]; b = -.45
        lo(Geo([(-PW, b, z), (-GW, b, z), (-GW, GH, z), (-PW, GH, z)], [(0, 1, 2, 3)], [(0, 1)]), "pitwall", .10, .42); lo(Geo([(GW, b, z), (PW, b, z), (PW, GH, z), (GW, GH, z)], [(0, 1, 2, 3)], [(0, 1)]), "pitwall", .10, .42); lo(Geo([(-PW, GH, z), (PW, GH, z)] + arc[::-1], [tuple(range(9))], [(0, 1)]), "pitwall", .16, .42)
        lo(q4((-GW, 0, PD - 1.2), (GW, 0, PD - 1.2), (GW, GH, PD - 1.2), (-GW, GH, PD - 1.2)), "inside", .02, .15); lo(upward(q4((-GW, .02, PD - 1.2), (GW, .02, PD - 1.2), (GW, -.35, PD + 1), (-GW, -.35, PD + 1))), "pitfloor", .06, .2)
        for s in (-1, 1): lo(facing(q4((s * PW, b, -PD), (s * PW, b, PD), (s * PW, 3.2, PD), (s * PW, 3.2, -PD)), 0, (s, 0, 0)), "pitwall", .12, .30)
        lo(facing(Geo([(-PW, b, -PD), (PW, b, -PD)] + [(x, float(vault(x, .1)), -PD) for x in xs[::-1]], [tuple(range(9))], [(0, 1)]), 0, (0, 0, -1)), "pitwall", .12, .22)
        lo(facing(surf(lambda u, v: (lambda a: np.stack([(PW + .32) * np.sin(a), WALL - .26 + 1.82 * np.cos(a), -PD - .28 + v * (2 * PD + .26)], 1))((u - .5) * 2 * RAD(86)), 5, 1), 2, (0, 1, 0)), "redroof", .20, .34); lo(sweep([(1.7, 4.2, -1.6), (1.7, 5.7, -1.6)], [.21, .26], 4), "soottin", .08, .3)
        lo(moved(prism([(-.20, -1.65), (.20, -1.65), (.22, .75), (.56, 1.15), (.50, 1.72), (.20, 1.62), (.17, 1.25), (-.17, 1.25), (-.20, 1.62), (-.50, 1.72), (-.56, 1.15), (-.22, .75)], .23), (rot("z", -9), np.array([0, 5.85, 1.0]))), "bigwrench", .10, .40)
    if name == "garage0":
        S = 1.46; lo(lathe([(1.42, -.05), (1.44, .8), (1.36, 1.56)], 9, start=180), "rubberred", .14, .45); lo(moved(lathe([(1.10 * S, -.04), (1.06 * S, .48), (.86 * S, 1.16), (.40 * S, 1.56), (0, 1.60)], 10, start=180), (rot("x", -4) @ rot("z", 3), np.array([0, 1.52, -.02]))), "helmetpaint", .16, .55)
        w = [(math.sin(a) * 1.62, y, math.cos(a) * 1.62 - .02) for y in (1.76, 2.44) for a in (-1.0, -.35, .35, 1.0)]; lo(Geo(w, [(i, i + 1, i + 5, i + 4) for i in range(3)], [(0, 1)]), "pane", .14, .6); lo(q4((-.62, 0, 1.76), (.62, 0, 1.76), (.62, 1.56, 1.70), (-.62, 1.56, 1.70)), "doororange", .16, .55); lo(sweep([(-.8, 1.6, -1.62), (-.8, 3.28, -1.56)], .13, 3), "chrome", .06, .3)
    if name == "garage1":
        lo(lathe([(1.30, -.3), (1.32, 2.12), (.40, 2.86), (.24, 3.12), (0, 3.14)], 10, start=180), "canpaint", .14, .48); sp = spline([(0, 3.0, 0), (.02, 3.38, 0), (.30, 3.86, 0), (.92, 4.28, 0)], 4); lo(sweep(sp, [.22, .19, .14, .10], 4), "brass", .06, .3); lo(sweep([(-1.24, 1.84, 0), (-2.0, 1.72, 0), (-2.0, .9, 0), (-1.24, .62, 0)], .10, 3, caps=False), "canred", .06, .3); lo(q4((-.58, 0, 1.58), (.58, 0, 1.58), (.58, 1.48, 1.54), (-.58, 1.48, 1.54)), "doorpetrol", .18, .55); [lo(moved(quad(.46, .46), (rot("y", a), polar(a, 1.34, y))), "pane", .08, .7) for a, y in ((-44, 1.38), (47, 1.30))]
    if name == "stand":
        W = 4.4; pr = [(1.12, -.45), (1.12, .42), (-.95, 1.44), (-.98, -.45)]; lo(Geo([(s * W / 2, y, z) for z, y in pr for s in (-1, 1)], [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6)], [(0, 1)]), "deckwood", .30, .26); [lo(facing(Geo([(s * W / 2, y, z) for z, y in pr], [(0, 1, 2, 3)], [(0, 1)]), 0, (s, 0, 0)), "postpetrol", .10, .16) for s in (-1, 1)]; lo(facing(q4((-W / 2, .9, -.98), (W / 2, .9, -.98), (W / 2, 2.08, -.98), (-W / 2, 2.08, -.98)), 0, (0, 0, 1)), "postpetrol", .1, .16)
        lo(upward(Geo([(-2.45, 3.12, -1.12), (2.45, 3.12, -1.12), (2.45, 2.44, 1.30), (-2.45, 2.44, 1.30), (2.45, 2.12, 1.36), (-2.45, 2.12, 1.36)], [(0, 1, 2, 3), (3, 2, 4, 5)], [])), "awning", .16, .42); [lo(sweep([(x, .3, 1.06), (x, 2.4, 1.06)], .06, 3, caps=False), "postcream", .04, .25) for x in (-2.12, 2.12)]
    if name == "car":
        k = (0, 2, 4, 6, 9); lo(loft([Z_[i] for i in k], [W_[i] + .01 for i in k], [TOP[i] + .01 for i in k], [LOW[i] for i in k], 6, [.6, .7, .8, .9, .9]), "racepaint", .10, .9)
        for x, y, z, s in WHEELS: lo(lathe([(0, -.16), (.42, -.14), (.42, .14), (0, .16)], 7).scale(s).rot("z", 90).move(x, y, z), "rubber", .06, .45)
        lo(upward(q4(*[(x, CAR_FIRE[1] + .01, CAR_FIRE[2] + z) for x, z in ((-.42, -.31), (.42, -.31), (.42, .31), (-.42, .31))])), "scorched", .06, .6); lo(facing(q4((-.48, .32, -1.48), (.48, .32, -1.48), (.48, .68, -1.46), (-.48, .68, -1.46)), 0, (0, 0, -1)), "signcream", .08, 1.3)
        lo(Geo([(-.60, .24, 1.36), (.60, .24, 1.36), (.60, .37, 1.40), (-.60, .37, 1.40)], [(0, 1, 2, 3)], [(0, 1)]), "postred", .10, .5); [lo(ball(.185, 6, 4).move(s * .30, .84, 1.02), "eyeglass", .05, 1.0) for s in (-1, 1)]
    if name == "tanker":
        k = KT; lo(lathe([(0, -2.38), (.66, -2.32), (.90, -2.1), (.90, .3), (.66, .52), (0, .58)], 9).rot("x", 90).scale(1, .82, 1).move(0, 1.64, 0).scale(k), "tankpaint", .12, .62); lo(loft((.68, 1.36, 1.98, 2.36), (.71, .80, .60, .36), (1.40, 1.45, 1.34, 1.06), (.60, .54, .56, .72), 6, (.6, .6, .9, .95)).scale(k), "cabpaint", .10, .6)
        for z0, z1 in ((-2.42, -.18), (1.02, 2.20)): c, L = (z0 + z1) / 2, (z1 - z0) / 2; [lo(upward(Geo([(s * (.62 if j == 0 else 1.08), y, c + z * L) for z, y in ((-1, .62), (-.7, 1.08), (.7, 1.08), (1, .62)) for j in (0, 1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(3)], [])).scale(k), "cabpaint", .08, .4) for s in (-1, 1)]
        for x, y, z, _ in TW: lo(lathe([(0, -.16), (.42, -.14), (.42, .14), (0, .16)], 6).rot("z", 90).move(x, y, z), "rubber", .06, .4)
        lo(q4((-.98, .40, 2.30), (.98, .40, 2.30), (.98, .62, 2.34), (-.98, .62, 2.34)).scale(k), "postred", .14, .45); [lo(ball(.26, 6, 4).move(s * .47, 1.40, 1.96).scale(k), "eyeglass", .06, .9) for s in (-1, 1)]; lo(upward(q4(*[(x * k, 2.42 * k, z * k) for x, z in ((-.45, -2.0), (.45, -2.0), (.45, -.62), (-.45, -.62))])), "scorched", .08, .5); lo(lathe([(.34, 2.35), (.36, 2.52), (.16, 2.66), (0, 2.68)], 6).move(0, 0, LID[2] + .32).scale(k), "drumred", .06, .4)
def with_parts(st, name, forms):
    """A far car is one mesh: body, wheels, and number plate are painted into it. The driver is a copy of `racerfar`."""
    if name not in ("car", "tanker"): return forms
    out = list(forms); put_ = lambda src, t: out.extend((moved(g, t), m, h) for g, m, h, n in st.his if n == src)
    for x, y, z, s in WHEELS if name == "car" else TW: put_("racewheel", (np.eye(3) * s, np.array([x, y, z])))
    if name == "tanker": put_("tanker-lid", (np.eye(3), np.array(LID) * KT))
    return out
TANKER_SEAT = (0, .99, .86)


# ------------------------------------------------------------------ surfaces

RED, CREAM, PETROL, SUNNY = "#c8301e", "#f7e6c2", "#1d6a76", "#f0b23a"
def sum_(s, xs):
    t = xs[0]
    for x in xs[1:]: t = s.add(t, x)
    return t
def ax(s, i, k): return s.mul(s.axis(i), 1 / k)
def lemon(s, c, u, v, size, leaf=True):
    """A lemon painted by hand. u, v: sockets with the place on the wall, 0 in its middle."""
    n = s.mul(s.sub(s.noise(5, 3), .5), .05); u, v = s.mul(u, 1 / size), s.mul(v, 1 / size); r = s.add(s.math("SQRT", s.add(s.math("POWER", s.mul(u, .80), 2.0), s.math("POWER", v, 2.0))), n); tip = lambda x: s.add(s.math("SQRT", s.add(s.math("POWER", s.sub(u, x), 2.0), s.math("POWER", s.mul(v, 1.3), 2.0))), n); r2 = s.low(s.mul(r, 1.0), s.low(s.add(tip(1.16), .58), s.add(tip(-1.10), .66)))
    if leaf: a, b = s.add(s.mul(s.sub(u, .55), .80), s.mul(s.sub(v, 1.05), .60)), s.sub(s.mul(s.sub(v, 1.05), .80), s.mul(s.sub(u, .55), .60)); lf = s.add(s.math("SQRT", s.add(s.math("POWER", a, 2.0), s.math("POWER", s.mul(b, 2.3), 2.0))), n); c = s.mix(s.ramp(lf, .52, .49), c, s.mix(s.ramp(s.math("ABSOLUTE", b), .03, .015), "#3f7a5c", "#d8e0a0"))
    c = s.mix(s.ramp(r2, .93, .90), c, "#8a4a14"); y = s.mix(s.ramp(s.add(s.mul(u, .5), v), -.9, .5), "#f09a18", "#ffd22e"); y = s.mix(s.ramp(s.add(s.math("POWER", s.add(u, .30), 2.0), s.math("POWER", s.sub(v, .42), 2.0)), .060, .035), y, "#fff6c8"); return s.mix(s.ramp(r2, .85, .82), c, y)
def slice_(s, c, u, v, size):
    """The wheel of a lemon."""
    n = s.mul(s.sub(s.noise(5, 3), .5), .04); r = s.add(s.mul(s.math("SQRT", s.add(s.math("POWER", u, 2.0), s.math("POWER", v, 2.0))), 1 / size), n); a = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.add(s.math("ARCTAN2", u, v), TAU), 8 / TAU)), .5)); c = s.mix(s.ramp(r, 1.03, 1.0), c, "#8a4a14"); c = s.mix(s.ramp(r, .97, .94), c, "#ffc41e"); c = s.mix(s.ramp(r, .85, .82), c, "#fff4cc"); seg = s.mul(s.mul(s.ramp(r, .78, .74), s.ramp(r, .13, .18)), s.ramp(s.mul(a, s.add(r, .10)), .43, .36)); return s.mix(s.mul(seg, s.ramp(a, .455, .42)), c, "#ffd84a")
def worn(name, main, deep, under="#7a5238", rough=.45, wear=1.0, scale=1.0, mark=None, metal=0.0, sway=0.0, grime="#5a3a24", relief=.35):
    """Paint from a brush over wood or steel: strokes, chips down to `under`, sand in the corners, pale from the sun above. mark(s, c): what is painted on it."""
    s = mats.Surface(name, metal=metal, sway=sway); a = s.noise(1.6 / scale, 5, warp=.4); b = s.noise(9 / scale, 6, rough=.66); e = s.edge(.022 * scale); c = s.mix(s.ramp(a, .30, .70), deep, main); c = mark(s, c) if mark else c
    k = s.add(s.mul(e, .55), s.sub(b, .5)); chip = s.ramp(k, .235 / wear, .26 / wear); c = s.mix(s.mul(s.ramp(k, .17 / wear, .235 / wear), .45), c, s.mix(.5, main, "#ffffff")); c = s.mix(chip, c, s.mix(s.noise(7 / scale, 4), under, s.mix(.4, under, "#ffffff"))); c = s.mix(s.mul(s.sub(1.0, s.cavity(.09 * scale)), .70), c, grime); c = s.mix(s.mul(s.ramp(s.noise(2.2 / scale, 5), .56, .80), .20), c, "#e8c48c")
    return s.finish(c, s.add(rough, s.add(s.mul(chip, .25), s.mul(s.sub(a, .5), .15))), s.sub(s.mul(s.noise(12 / scale, 4), .35), s.mul(chip, .8)), relief, .008 * scale)
def surfaces():
    near = lambda s, ax, c, w, soft=.006: s.ramp(s.math("ABSOLUTE", s.sub(s.axis(ax), c)), w + soft, w - soft)
    # Wood and paint of the track.
    timber("trackwood", "#c9a27a", "#7e5a42", (1.0, 5, 5), .78); worn("trackred", RED, "#a02416", "#b08a62"); worn("trackcream", CREAM, "#e6cfa0", "#a87a52"); s = mats.Surface("skid"); n = s.noise(9, 5); s.finish(s.mix(s.ramp(n, .35, .62), "#2a2428", "#6a5448"), .8); worn("trackpetrol", "#2a7c86", PETROL, "#b08a62"); timber("beam", "#a87a50", "#5e3e2c", (3, 3, 3), .8); timber("deckwood", "#c89a68", "#80583c", (1.2, 4, 4), .75); timber("inside", "#6e4c3a", "#38261f", (4, .8, 4), .85)
    worn("postred", "#d63a24", "#b02a1a", "#c09a70"); worn("postcream", CREAM, "#e6cfa0", "#a87a52"); worn("postpetrol", "#22747f", "#185560", "#c09a70"); worn("goldpaint", "#f4b838", "#d8942a", "#7a4a2c"); worn("tarpaint", "#26242a", "#1a181e", "#6a5a50", .5); worn("signcream", CREAM, "#eed9ae", "#8f9296", .42, .8)
    worn("pitwall", CREAM, "#e8d2a4", "#a87a52", .7, 1.0, 1.4, lambda s, c: s.mix(s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(3, 3), .5), .04)), 1.12, 1.10), s.mix(near(s, 1, 1.20, .05), c, "#d63a24"), s.mix(s.noise(2, 4), "#185560", "#2a7f8a")))
    def gate(s, c): c = lemon(s, c, s.axis(0), s.add(s.axis(1), 1.62), .92); k = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(s.axis(0), 1.62)), .5)); row = s.math("FRACT", s.mul(s.axis(1), 1 / .50)); odd = s.math("ABSOLUTE", s.sub(s.ramp(k, .24, .26), s.ramp(s.math("ABSOLUTE", s.sub(row, .75)), .24, .26))); c = s.mix(s.ramp(s.axis(1), -.66, -.64), c, s.mix(odd, CREAM, "#26242a")); soot = s.mul(s.ramp(s.axis(1), -1.0, -.05), s.ramp(s.noise(2.2, 5), .40, .62)); return s.mix(s.mul(soot, .55), c, "#2a2224")
    worn("gatepaint", "#22747f", "#185560", "#b08a62", .55, .9, 1.2, gate)
    s = mats.Surface("redroof"); a = s.noise(1.0, 5, warp=.5); b = s.noise(7, 6, rough=.66); c = s.mix(s.ramp(a, .3, .7), "#a83220", "#cf4a30"); c = s.mix(s.mul(s.ramp(b, .56, .66), .8), c, "#8a5236"); c = s.mix(s.mul(s.ramp(s.axis(1), 3.9, 4.6), .25), c, "#e89a78"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .8), c, "#571c14"); s.finish(c, .62, b, .4, .012)
    worn("bigwrench", "#d8402a", "#b22a1a", "#a8adb2", .38, 1.1, 1.6, lambda s, c: s.mix(s.ramp(s.math("ABSOLUTE", s.sub(s.axis(1), 5.55)), .32, .30), c, CREAM)); worn("soottin", "#5a5450", "#2c2826", "#7a5a48", .7); worn("patchtin", "#a8a49c", "#7e7a74", "#8a5a3c", .5)
    s = mats.Surface("pitfloor"); a = s.noise(1.2, 5); b = s.noise(1.1, 4, s.stretch(1, 1, .6), warp=1.0); c = s.mix(s.ramp(a, .3, .7), "#7c7068", "#a49687"); c = s.mix(s.mul(s.ramp(b, .57, .64), .85), c, "#231e22"); s.finish(c, s.sub(.8, s.mul(s.ramp(b, .57, .64), .5)), a, .3, .01); worn("pegboard", "#c08a4a", "#a06a34", "#6a4a34", .7)
    def label(s, c):
        """A cream band around the can with red lines, and drops of oil all around."""
        y = ax(s, 1, 1); on = near(s, 1, 1.22, .40, .012); c = s.mix(on, c, CREAM); c = s.mix(near(s, 1, 1.22, .46, .010), c, s.mix(on, "#d63a24", CREAM)); return s.mix(s.ramp(y, .16, .12), c, "#1a3f4a")
    worn("canpaint", "#2a7c86", PETROL, "#a8683a", .36, 1.0, 1.4, label); worn("canred", "#d8402a", "#a82a1a", "#8a6a58", .36, 1.0, 1.2); worn("doorpetrol", "#ec7a24", "#c85a14", "#b08a62", .5); worn("pumpred", "#d8402a", "#b22a1a", "#a8adb2", .34, .9, .7)
    s = mats.Surface("mesa"); y = s.add(s.axis(1), s.mul(s.sub(s.noise(.35, 3), .5), .9)); band = s.math("FRACT", s.mul(y, .62)); n = s.noise(.8, 5); c = s.mix(s.ramp(n, .3, .7), "#c8622e", "#e08a48"); c = s.mix(s.mul(s.ramp(band, .55, .62), s.ramp(band, .98, .90)), c, "#a84a28"); c = s.mix(s.mul(near(s, 1, 0, 0) if False else s.ramp(s.math("ABSOLUTE", s.sub(band, .25)), .11, .07), .8), c, "#f0b070"); c = s.mix(s.mul(s.ramp(s.normal(1), .45, .85), .75), c, "#f2bc78"); c = s.mix(s.mul(s.ramp(s.axis(1), 1.2, -.4), .55), c, "#dba458"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.6)), .55), c, "#7a3426"); s.finish(c, .9, n, .3, .05)
    s = mats.Surface("awning"); s.soft = .3; k = s.math("FRACT", s.mul(s.axis(0), 1 / 1.10)); f = s.noise(3, 4); c = s.mix(s.mul(s.ramp(k, .245, .255), s.ramp(k, .755, .745)), "#fbeccc", "#d63a24"); s.finish(s.mix(s.mul(s.ramp(f, .4, .75), .25), c, "#e8c48c"), .85, f, .2, .004)
    s = mats.Surface("cactusblue"); n = s.noise(6, 4); c = s.mix(s.ramp(n, .3, .7), "#3f7088", "#6fa0b0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .85), c, "#20405a"); s.finish(s.mix(s.mul(s.edge(.03), .5), c, "#c4dcd8"), .7, n, .3, .006); s = mats.Surface("pinkflower"); s.soft = .4; s.finish(s.mix(s.noise(8, 3), "#f0487a", "#ff8aa8"), .6)
    s = mats.Surface("waterglass", glow=.25); s.soft = .5; y = s.axis(1); c = s.mix(s.ramp(y, 1.70, 1.73), s.mix(s.noise(4, 3), "#1f8fe0", "#5cc8ff"), "#d8f0fa"); s.finish(c, .08); mats.plain("waterpaint", "#2a8fe0", .35)
    s = mats.Surface("tortskin"); n = s.noise(9, 4); c = s.mix(s.ramp(n, .3, .7), "#b07a58", "#d8a47c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .6), c, "#5a3426"), .75, n, .3, .005); s = mats.Surface("tortbelly"); n = s.noise(5, 4); k = s.math("FRACT", s.mul(s.axis(1), 8)); c = s.mix(s.ramp(n, .3, .7), "#ecca90", "#fbe6b8"); c = s.mix(s.mul(s.ramp(k, .10, .04), .8), c, "#a8744a"); s.finish(c, .8, n, .2, .004)
    def number_(s, c): return s.mix(near(s, 0, 0, .085), c, CREAM)
    worn("tortshell", "#7a4028", "#4a2418", "#c08a5a", .45, .9, .5, number_); worn("bootbrown", "#4a3a3c", "#2e2428", "#8a7a6c", .6, .7, .5)
    worn("concrete", "#c9bca6", "#a2937e", "#8a7a68", .85); worn("drumred", "#d63a24", "#a82818", "#7a5a48", .42, 1.1); worn("drumpetrol", "#2a7c86", "#1a5a64", "#7a5a48", .42, 1.1); worn("petroltin", "#2a7c86", "#1a5a64", "#9aa0a4", .40, 1.0, .6); worn("doororange", "#ec7a24", "#c85a14", "#b08a62", .5); worn("conebase", "#e8611a", "#c04a10", "#3a3030", .6)
    worn("conepaint", "#f2661c", "#d4500e", "#7a3a20", .5, .6, 1.0); s = mats.Surface.all["conepaint"]
    for nm, a, b in (("rubber", "#3a383c", "#28262a"), ("rubbercream", "#efdcb4", "#d6bd8e"), ("rubberred", "#c23c28", "#8e2618")):
        s = mats.Surface(nm); n = s.noise(5, 5); d = s.noise(2.0, 5); e = s.edge(.03); c = s.mix(s.ramp(n, .3, .7), b, a); c = s.mix(s.mul(s.ramp(d, .40, .85), .30), c, "#7c7068" if nm == "rubber" else "#c08a74"); c = s.mix(s.mul(e, .35), c, "#7e7874"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .75), c, {"rubber": "#121014", "rubberred": "#3a1410"}.get(nm, "#6a4c34")); s.finish(c, .82, n, .3, .006)
    for nm, a in (("patchorange", "#ec7a24"), ("patchpetrol", "#2f8a94")): worn(nm, a, a, "#3a3030", .75, .7, .5)
    mats.leather("leather", "#7a4628", "#c08a5a", .6); mats.steel("steel", "#aeb4ba", .42, (8, 8, 8), "#6a5a50", .7); mats.steel("chrome", "#d4dae0", .22, (8, 8, 8), "#7a828a", .85); mats.steel("brass", "#e0ac4c", .32, (8, 8, 8), "#7a5424", .75); mats.steel("iron", "#4c4a4c", .5, (6, 6, 6), "#2c2424", .4)
    # Cars. A gray paint takes the color of the copy, and everything warm in the picture keeps its own.
    def stripe(s, c): on = s.mul(near(s, 0, 0, .150), s.ramp(s.axis(1), .62, .66)); return s.mix(on, c, "#ffe9b4")
    worn("racepaint", "#e6e6e6", "#cfcfcf", "#a8683a", .32, .75, .5, stripe, sway=.15, grime="#5e4a3a"); worn("helmetsmall", "#e6e6e6", "#d0d0d0", "#a8683a", .30, .6, .4, lambda s, c: s.mix(near(s, 0, 0, .042), c, "#ffe9b4"), sway=.15, grime="#5e4a3a")
    worn("rimpaint", CREAM, "#e6cfa0", "#8f8a86", .42, .9, .4); s = mats.Surface("scorched"); n = s.noise(4, 5); c = s.mix(s.ramp(n, .3, .7), "#1c181a", "#4a403c"); c = s.mix(s.mul(s.ramp(s.noise(7, 5), .55, .72), .5), c, "#8a6a52"); s.finish(c, .85, n, .4, .008)
    s = mats.Surface("taillamp", glow=.55); s.finish(s.mix(s.noise(12, 2), "#e01c14", "#ff4a30"), .2)
    s = mats.Surface("eyeglass"); s.soft = .8; s.finish("#fff6dc", .10); s = mats.Surface("iris"); s.soft = .8; s.finish("#d88a1e", .10); mats.plain("inkpaint", "#17131c", .08, shade=False); mats.plain("glint", "#ffffff", .1, shade=False)
    for nm in ("inkpaint", "glint"): mats.Surface.all[nm].soft = .8
    # Numbers and other sheets.
    for nm in ("numpaint", "numsheet", "bunting"): s = mats.Surface(nm, glass=1); s.cut = True; s.soft = .4; s.finish("#2a2028" if nm != "bunting" else "#c8a070", .6)
    for nm, a in (("clothred", "#d63a24"), ("clothcream", "#fbeccc"), ("clothpetrol", "#2a7c86"), ("clothyellow", "#f4b838")): s = mats.Surface(nm, glass=1); s.cut = True; s.soft = .4; f = s.noise(5, 4); s.finish(s.mix(s.mul(s.ramp(f, .4, .7), .3), a, "#ffffff"), .85, f, .2, .004)
    s = mats.Surface("rope"); s.cut = False; f = s.noise(26, 4); s.finish(s.mix(s.ramp(f, .3, .7), "#8f6f4c", "#d8bf90"), .9)
    # The drivers.
    s = mats.Surface("furface"); s.soft = .3; n = s.noise(26, 3, s.stretch(1, 1, .4)); c = s.mix(s.ramp(n, .3, .7), "#f0c896", "#fff0d4"); ch = s.ramp(s.math("SQRT", s.add(s.math("POWER", s.sub(s.math("ABSOLUTE", s.axis(0)), .145), 2.0), s.math("POWER", s.sub(s.axis(1), .490), 2.0))), .060, .02); c = s.mix(s.mul(s.mul(ch, s.ramp(s.axis(2), 0, .1)), .65), c, "#ee7c5c"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.04)), .4), c, "#8a5a3c"), .85, n, .3, .005)
    s = mats.Surface("earskin"); n = s.noise(12, 3); c = s.mix(s.ramp(s.normal(2), -.2, .5), "#f4d8ae", "#f7b8a0"); s.finish(s.mix(s.mul(n, .2), c, "#ffffff"), .8, n, .2, .004)
    s = mats.Surface("overall"); n = s.noise(5, 4); c = s.mix(s.ramp(n, .3, .7), "#2c6a86", "#4a92ac"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .7), c, "#16303e"), .9, s.noise(40, 2), .2, .003); s = mats.Surface("mitten"); n = s.noise(8, 4); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .5), s.mix(s.ramp(n, .3, .7), "#c85a2a", "#ec7a34"), "#5a2414"), .7, n, .3, .005)
    s = mats.Surface("scarfyellow"); n = s.noise(6, 4); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.03)), .7), s.mix(s.ramp(n, .3, .7), "#f0a818", "#ffcc3c"), "#8a4c14"), .85, s.noise(40, 2), .3, .004); s = mats.Surface("clothwhite"); s.soft = .5; n = s.noise(4, 4); s.finish(s.mix(s.ramp(n, .3, .7), "#f0ead8", "#ffffff"), .85, n, .2, .005)
    s = mats.Surface("kideye"); s.soft = .8; s.finish("#1c1016", .06); mats.plain("nosebrown", "#7a4038", .3); mats.plain("mouthred", "#b03a34", .5); mats.plain("goggle", "#2b4a5c", .10)
    # The tanker.
    def tank(s, c):
        side = s.ramp(s.math("ABSOLUTE", ax(s, 0, KT)), .45, .55); z = s.mul(s.sub(ax(s, 2, KT), LEMON[0] - .28), s.math("SIGN", ax(s, 0, KT))); back = s.ramp(ax(s, 2, KT), -2.16, -2.20); c = s.mix(s.mul(s.ramp(s.math("ABSOLUTE", s.sub(ax(s, 1, KT), 1.24)), .075, .06), s.inv(back)), c, "#d63a24"); c = s.mix(side, c, lemon(s, c, s.mul(z, -1.0), s.sub(ax(s, 1, KT), 1.70), .50, False)); c = s.mix(back, c, slice_(s, c, ax(s, 0, KT), s.sub(ax(s, 1, KT), TANK[1]), .54))
        run = s.mul(s.ramp(s.noise(3.4, 5, s.stretch(1, .30, 2.6)), .54, .70), s.ramp(ax(s, 1, KT), 1.7, 2.3)); return s.mix(s.mul(run, .45), c, "#5a4a40")
    worn("tankpaint", CREAM, "#ecd8ae", "#8f8a86", .36, .8, 1.0, tank); worn("cabpaint", "#22747f", "#185560", "#a8683a", .34, .85, .8); s = mats.Surface("lemonade", glow=.15); s.finish(s.mix(s.noise(5, 3), "#ffd23c", "#fff0a0"), .1)
    # The light.
    worn("case", "#2f98a0", "#1f727c", "#d87430", .30, .9, .7); worn("board", "#1a6672", "#0f4a56", "#4a9aa0", .5, .7, .8, board_border); worn("eyelid", "#3a9298", "#23666e", "#f0a060", .35, .7, .4)
    s = mats.Surface("hood"); g = s.n.new("ShaderNodeNewGeometry"); n = s.noise(3, 5); y = ax(s, 1, KS); inner = s.ramp(s.math("ABSOLUTE", s.sub(s.math("SQRT", s.add(s.math("POWER", ax(s, 0, KS), 2.0), s.math("POWER", s.low(s.math("ABSOLUTE", s.sub(y, LAMP_R)), s.math("ABSOLUTE", s.sub(y, LAMP_G))), 2.0))), 0.0)), .495, .485); c = s.mix(s.ramp(n, .3, .7), "#22747e", "#3c9ca2"); c = s.mix(s.mul(s.edge(.03), .8), c, "#f0a060"); s.finish(s.mix(inner, c, "#0a0d11"), .4, n, .1, .005)
    for nm, a in (("glassred", "#4a0d10"), ("glassgreen", "#0c3a22")): mats.plain(nm, a, .10)
    mats.plain("lampmark", "#a89a84", .4)
    for nm, a, b in (("litred", "#ff2a1c", "#ff5a3c"), ("litgreen", "#18e06a", "#5cff9a")): s = mats.Surface(nm, glow=.90); s.soft = .8; s.finish(s.mix(s.noise(12, 2), a, b), .15)
    s = mats.Surface("marklit"); s.soft = .8; s.finish("#1c0c12", .4); worn("glovewood", "#fff2d8", "#eedcb6", "#b08a62", .6, .7, .6)
    # Glass, lamps, the helmet house.
    s = mats.Surface("pane", glow=1.0); s.finish(s.mix(s.noise(3, 4), "#ffb03c", "#ffde88"), .25); s = mats.Surface("lampglass", glow=.85); s.finish(s.mix(s.noise(4, 3), "#ffb84c", "#ffe6a0"), .2)
    def helmet(s, c): c = s.mix(near(s, 0, 0, .30), c, CREAM); return s.mix(near(s, 0, 0, .10), c, PETROL)
    worn("helmetpaint", "#ee7a22", "#cf5c12", "#9a9ea2", .32, 1.0, 1.4, helmet); worn("visor", "#22747f", "#185560", "#9a9ea2", .3, .8, .8)
def board_border(s, c):
    x, y = s.math("ABSOLUTE", ax(s, 0, KS)), s.math("ABSOLUTE", ax(s, 1, KS)); qx, qy = s.sub(x, .44), s.sub(y, .92); d = s.sub(.30, s.add(s.math("SQRT", s.add(s.math("POWER", s.big(qx, 0.0), 2.0), s.math("POWER", s.big(qy, 0.0), 2.0))), s.low(s.big(qx, qy), 0.0))); return s.mix(s.mul(s.ramp(d, .020, .028), s.ramp(d, .105, .097)), c, "#fff0cc")


FAR = ("looping", "pit", "garage0", "garage1", "stand", "car", "tanker")
ALL = {"looping": looping, "pit": pit, "pit-gate": pit_gate, "garage0": garage0, "bow": bow, "signal": signal, "signal-red": lambda s: lamp_lit(s, LAMP_R, "cross", "litred"), "signal-green": lambda s: lamp_lit(s, LAMP_G, "star", "litgreen"), "signal-hand": signal_hand,
       "car": car, "racewheel": racewheel, "carno0": lambda s: number_plate(s, 1), "carno1": lambda s: number_plate(s, 2), "carno2": lambda s: number_plate(s, 3), "racer": racer, "racer-arm": racer_arm, "tanker": tanker, "tanker-lid": tanker_lid,
       "garage1": garage1, "stand": stand, "racerfar": racer_far, **{f"racerock{k}": (lambda s, k=k: rock(s, k)) for k in range(3)}, "flags": flags, "cactus": cactus, "pump": pump, "mechanic": mechanic, "cone": cone_model, "tyres": tyres, "racebridge": bridge}
VIEW = {"looping": (3.6, 12.0), "pit": (2.9, 9.8), "pit-gate": (-1.5, 4.2), "garage": (1.5, 5.0), "bow": (2.0, 5.6), "signal": (.1, 2.6), "signal-hand": (.4, 1.3), "car": (.7, 3.4), "racewheel": (0, 1.2), "racer": (.4, 1.5), "tanker": (1.1, 5.0), "tanker-lid": (.1, 1.1), "stand": (1.3, 5.6), "racerfar": (.4, 1.5), "racerock": (2.6, 14), "racerock1": (3, 11), "flags": (1.8, 5.2), "cactus": (.8, 2.6), "pump": (1.0, 2.8), "mechanic": (.5, 1.4), "cone": (.3, .9), "tyres": (.4, 3.2), "racebridge": (.3, 6.4)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("race", 1536, ao=.12, margin=.0020); city.st = st
    # The numbers are cut out: a ray through them must not hit another model, so they lie at an empty height.
    for i, n in enumerate(names): st.model(n, ((i % 7) * 36.0, -30.0 * n.startswith("carno"), (i // 7) * -36.0)); ALL[n](st)
    near = {n: with_parts(st, n, [h[:3] for h in st.his if h[3] == n] + ([] if n == "looping" else KEPT.get(n, []))) for n in names if n in FAR}
    if "racerfar" in names and BAKE: near["racerfar"] = [h[:3] for h in st.his if h[3] == "racer"]
    for n, forms in near.items():
        if n != "racerfar": place = st.place[n]; st.model(n + "far", (place[0], -60.0, place[2])); far(st, n)
        else: st.current = n
        if BAKE: [st.hi(*h) for h in forms]
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(60); sys.exit()
    V = []
    for n in names: h, w = VIEW[max((k for k in VIEW if n.startswith(k)), key=len)]; c = tuple(st.place[n] + [0, h, 0]); V += [(28, 12, c, w), (205, 22, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/race-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=640, sky="#a8c4dc")
    if BAKE and not MESH: st.bake(tint=(.16, .24, .30), far=.3, ao_strength=.70)
    if BAKE: st.write((56, 48), low=(48, 34))
