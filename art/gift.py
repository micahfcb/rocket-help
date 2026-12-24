"""The giant present of the green planet: ribbon, paper, wooden box, and the way in. Used by green.py.

Ribbon and paper are strips. A strip lies in an upright plane, so its form at any moment is a line in (r, y): r away from the middle, y up.
A moment is stored as the angle of every short piece of that line, and one fixed place. Between two moments the angles are blended, so nothing
gets longer or shorter while it falls and rolls. src/scene/cast/gift.ts does the same with the same numbers (see `moves`).
The box is made of stiff sides on hinges (bones).
"""
import json, math, struct, zlib
import numpy as np
from geo import *
from bands import *
from studio import delta8, planes16
from village import _beam, _fine

W, D, BODY, LID, TOP = 4.60, 3.95, 4.50, 4.22, 5.90          # half width, half depth, top of the body, foot and top of the lid
OUT = .30                                                       # how far the lid stands out
FOOT = .80                                                      # the hinges of the box, just inside the moss
ROLL, PITCH, SINK = -6.0, 4.5, -.25                             # it leans to the right and toward the village
SEG, KEYS = 72, 25
APART = True                                                    # False for pictures: everything stays in its place


def lean(g): return g.rot("x", PITCH).rot("z", ROLL).move(0, SINK, 0)
def leaned(*p): return lean(Geo([p], [])).v[0]
TILT = np.stack([lean(Geo([e], [])).v[0] - lean(Geo([(0, 0, 0)], [])).v[0] for e in np.eye(3)], 1)
BALL = TILT.T @ (ARR(0, -GLOBE, 0) - ARR(0, SINK, 0))          # the middle of the planet, seen from the tilted present


def land(x, z):
    """The ground in the space of the tilted present, with the collar of moss."""
    x, z = np.asarray(x, float), np.asarray(z, float); y = BALL[1] + np.sqrt(np.maximum(GLOBE ** 2 - (x - BALL[0]) ** 2 - (z - BALL[2]) ** 2, 1))
    out = np.hypot(np.maximum(np.abs(x) - W, 0), np.maximum(np.abs(z) - D, 0)); return y + .95 * (1 - smoothstep(0, 2.4, out)) ** 1.15


# ------------------------------------------------------------------ strips

class Strip:
    """line: (r, y) from the free end outward. way: direction of r in degrees, 0 = +z, 90 = +x. width, slip(t): half width and shift across."""
    all = []

    def __init__(s, line, way=0.0, width=1.0, cup=0.0, slip=None, fork=0.0, foot=(0, 0), layer=0):
        p = resample(spline(line, 1200), SEG + 1) if len(line) < 100 else resample(np.asarray(line, float), SEG + 1); d = np.diff(p, axis=0); s.p, s.L = p, float(np.linalg.norm(d, axis=1).sum()); s.h = s.L / SEG; s.a0 = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        a = math.radians(way); s.dir = ARR(math.sin(a), math.cos(a)); s.side = ARR(math.cos(a), -math.sin(a)); s.foot = ARR(*foot); s.w = width if callable(width) else (lambda t: np.full(np.shape(t), float(width))); s.cup, s.fork = cup, fork
        s.slip = slip or (lambda t: np.zeros(np.shape(t))); s.pivot = SEG; s.keys = None; s.id = len(Strip.all); s.layer = layer; Strip.all.append(s)

    def line(s, a, pivot, at):
        """The points of the line from its angles."""
        q = np.concatenate([[[0, 0]], np.cumsum(np.stack([np.cos(a), np.sin(a)], 1) * s.h, 0)]); return q - q[pivot] + at

    def moment(s, k): a, at, flat = s.keys[k]; return s.line(a, s.pivot, at), flat

    def params(s, S, T, lift=0.0):
        """What every point of the light form knows: place across, direction, place along, height above the strip, and flap."""
        S, T = np.broadcast_arrays(np.asarray(S, float), np.asarray(T, float)); q = np.clip(T - s.fork * (1 - np.abs(S)) * smoothstep(.5, 1, T), 0, 1); w = s.w(T); a = w * S + s.slip(T); b = s.foot + s.side * a[..., None]
        return dict(x=b[..., 0].ravel(), z=b[..., 1].ravel(), dx=np.full(a.size, s.dir[0]), dz=np.full(a.size, s.dir[1]), t=q.ravel(), lift=(lift + s.cup * w * S * S).ravel(), flap=np.zeros(a.size))

    def band(s, slack=None):
        """The resting strip as a Band, for the detailed form."""
        t = np.linspace(0, 1, 400); r, y = (np.interp(t, np.linspace(0, 1, SEG + 1), s.p[:, i]) for i in (0, 1)); xz = s.foot + s.dir * r[:, None] + s.side * s.slip(t)[:, None]
        return Band(np.stack([xz[:, 0], y, xz[:, 1]], 1), (s.side[0], 0, s.side[1]), s.w, cup=s.cup, fork=s.fork, raw=True)


def pose(s, q, line, flat):
    """The same as in gift.ts: the points of a light form for one moment."""
    n = q["t"] * SEG; i = np.clip(n.astype(int), 0, SEG - 1); f = n - i; g = np.gradient(line, axis=0); g /= np.linalg.norm(g, axis=1)[:, None]; L = lambda a: a[i] * (1 - f)[:, None] + a[i + 1] * f[:, None]; p, t = L(line), unit(L(g))
    ang = flat * math.pi / 2; depth = np.abs(q["flap"]); lift = q["lift"] - depth * math.cos(ang); side = np.sign(q["flap"]) * depth * math.sin(ang); r = p[:, 0] - t[:, 1] * lift; y = p[:, 1] + t[:, 0] * lift
    return np.stack([q["x"] + q["dx"] * r + s.side[0] * side, y, q["z"] + q["dz"] * r + s.side[1] * side], 1)


def grid(nt, ns, flip): return [q[::-1] if flip else q for q in [(j * (ns + 1) + i, (j + 1) * (ns + 1) + i, (j + 1) * (ns + 1) + i + 1, j * (ns + 1) + i + 1) for j in range(nt) for i in range(ns)]]


def light(st, s, q, faces, mat, cage, dens, away, outer=1):
    """Adds the light form of a strip. `away`: where it is baked, so that nothing shades it. outer: which side is baked."""
    rest = pose(s, q, s.p, 0.0); g = Geo(rest, faces); n = normals(g); up = pose(s, {**q, "lift": q["lift"] + outer * .1}, s.p, 0.0) - rest
    if (n * up).sum() < 0: g = g.flip()
    g.seams = [(0, 1)]; st.lo(lean(g), mat, cage=cage, dens=dens); st.los[-1].aside = ARR(*away); s.parts = getattr(s, "parts", []) + [(st.current, lean(g).v, q)]


def away_from(st, n, away):
    """Moves the newest n detailed forms to the baking place of their strip."""
    if not APART: return
    key = f"{st.current}/{len(st.his)}"; st.place[key] = st.place[st.current] + ARR(*away)
    for i in range(1, n + 1): g, mat, hard, _ = st.his[-i]; st.his[-i] = (g, mat, hard, key)


ease = lambda x: float(smoothstep(0, 1, np.clip(x, 0, 1)))
part = lambda u, a, b: float(np.clip((u - a) / (b - a), 0, 1))


def rolled(s, q, core, gap, both=False, rest=None):
    """Angles when the length q at the free end is rolled up (at both ends with `both`)."""
    t = np.arange(1, SEG) * s.h; k0 = np.diff(s.a0) / s.h if rest is None else rest; near = t if not both else np.minimum(t, s.L - t); m = 1 - smoothstep(q - .35, q + .35, near) if q > .01 else 0.0
    return np.concatenate([[0], np.cumsum((k0 * (1 - m) + m / np.sqrt(core ** 2 + gap * near / math.pi)) * s.h)])


def around(s, yaw): c, n = math.cos(yaw), math.sin(yaw); return ARR(s.dir[0] * c + s.dir[1] * n, s.dir[1] * c - s.dir[0] * n)


def roll_away(s, t0, t1, end, core=.42, gap=.25, tear=.55, hop=.0, bend=0):
    """Bands and tails: the knot is open, the strip rolls up toward its foot, then the roll runs out over the moss like a wheel and stays. bend: degrees that the wheel turns aside."""
    s.keys = []; s.pivot = 0; fixed = s.p[-1]; aEnd = s.a0[-1]; yaw = 0.0; floor = lambda r: float(land(*(around(s, yaw) * r)))
    keep = s.L * .10; c1 = None
    for k in range(KEYS):
        u = part(k / (KEYS - 1), t0, t1); q = (s.L - 2.3) * ease(u / tear) ** 1.1 if u < tear else s.L - 2.3 + (2.3 - keep) * part(u, tear, 1)
        a = rolled(s, q, core, gap); a += aEnd - a[-1]; p = s.line(a, SEG, fixed); mid = lambda a, p: p[0] + core * ARR(-math.sin(a[0]), math.cos(a[0])); big = math.sqrt(core ** 2 + gap * s.L / math.pi)
        if u <= tear: c1 = (mid(a, p), a[-1])
        else:
            v = part(u, tear, 1); yaw = math.radians(bend) * ease(v * 1.15); e = 1 - (1 - v) ** 2; r = c1[0][0] + (end - c1[0][0]) * e; y = c1[0][1] * (1 - ease(v * 2.2)) + ease(v * 2.2) * (floor(r) + big * .97) + hop * abs(math.sin(v * math.pi * 2)) * (1 - v); a = a - (r - c1[0][0]) / big; p = s.line(a, SEG, fixed); p = p + ARR(r, y) - mid(a, p)
        s.keys.append((a, p[0].copy(), .5 + yaw / math.pi))


def scroll(s, t0, t1, end, core=.42, gap=.25, keep=1.5):
    """Loops of the bow: they come off the knot, roll up from both ends and fall over the edge onto the moss."""
    s.keys = []; m = int(np.argmax(s.p[:, 0])); s.pivot = m; floor = lambda r: float(land(*(s.foot + s.dir * r))); k0 = np.diff(s.a0) / s.h; slope = math.atan2(floor(end + .5) - floor(end - .5), 1.0)
    for k in range(KEYS):
        u = part(k / (KEYS - 1), t0, t1); q = (s.L / 2 - keep) * ease(u / .80); f = part(u, .06, .80); fall = f ** 1.6; land_ = part(u, .80, 1); a = rolled(s, q, core, gap, True, k0 * (1 - ease((u - .22) / .5)) - ease((u - .22) / .5) / 16); turn = (s.a0[m] * (1 - ease((u - .1) / .72)) + slope * ease((u - .1) / .72)) + .16 * math.sin(land_ * math.pi * 2.5) * (1 - land_)
        a = a + turn - a[m]; r = s.p[m, 0] + (end - s.p[m, 0]) * ease(f * 1.05); y = s.p[m, 1] + .9 * math.sin(math.pi * min(f * 1.6, 1)) * (1 - f); y = y * (1 - fall) + (floor(end) + .06) * fall + .35 * abs(math.sin(land_ * math.pi)) * (1 - land_)
        s.keys.append((a, ARR(r, y), .5))


def slide(s, t0, t1, path, foot, far, fold=1.5, wave=1.25, sag=.10, flap=False, seed=0.0):
    """Wet paper: it sags, then slides along `path` (down the box, then over the ground from point `foot` on), and folds up where it reaches the moss. far: how far it slides."""
    s.keys = []; s.pivot = 0; d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(path, float), axis=0), axis=1))]); ground_from = d[foot]; path = resample(np.array(path, float), 900); at = np.linspace(0, d[-1], 900); e = np.diff(path, axis=0); an = np.unwrap(np.arctan2(e[:, 1], e[:, 0])); an = np.convolve(np.pad(an, 12, mode="edge"), np.ones(25) / 25, "valid")
    t = (np.arange(SEG) + .5) * s.h; here = lambda q: np.interp(q, (at[1:] + at[:-1]) / 2, an)
    for k in range(KEYS):
        x = k / (KEYS - 1); u = part(x, t0, t1); wet = ease(x / max(t0 + .05, .2)); go = sag * wet + (far - sag) * u * u * (2.2 - 1.2 * u); q = go + t; lying = smoothstep(ground_from - .6, ground_from + 1.0, q); w = wave * lying * ease(u * 1.6) + .16 * wet * (1 - lying) * (.4 + .6 * t / s.L)
        a = s.a0 * (1 - wet) + here(q) * wet + w * np.sin(TAU * t / fold + seed) * (1 + .25 * np.sin(t * 1.7 + seed)); p = ARR(np.interp(go, at, path[:, 0]), np.interp(go, at, path[:, 1])); s.keys.append((a, p + ARR(.10, .10) * ease(u * 3), ease(part(u, .05, .45)) if flap else 0.0))


# ------------------------------------------------------------------ the bow and its bands

WIDE = 1.18          # half width of the bands


def cloth(st, s, nt, ns=2, mat="ribbon", dens=.42, cage=.14, soft=.05, seed=0, outer=1, away=(0, 0, 0), hi_t=260, even=2.2):
    """Heavy woven ribbon: a satin face with two pale lines near the edges, waves along it, and worn edges."""
    b = s.band(); n0 = len(st.his)
    folds = lambda S, T: noise(np.stack([S.ravel() * 1.2, T.ravel() * b.length * .40, S.ravel() * 0 + seed], 1), 1.0, seed).reshape(S.shape) * soft + noise(np.stack([S.ravel() * 5, T.ravel() * b.length * .35, S.ravel() * 0 + seed], 1), 1.0, seed + 3).reshape(S.shape) * soft * .35
    fray = lambda S, T: noise(np.stack([T.ravel() * b.length * 5, S.ravel() * 9, T.ravel() * 0], 1), 1.0, seed + 5).reshape(S.shape) * .016
    st.hi(lean(thick(b, 30, hi_t, .06, relief=folds, edge=fray)), mat)
    for a, z in ((-.90, -.81), (.81, .90), (-.745, -.715), (.715, .745)):
        S, T = table(4, hi_t, a, z, .003, .997)
        for side in (1, -1): g = patch(b, S, T, 0, side < 0); n = patch(b, S, T, 1.0); st.hi(lean(Geo(g.v + (n.v - g.v) * (folds(S, T).reshape(-1, 1) + side * .036), g.f)), "ribbonline")
    t = steps(b, nt, even); S, T = np.meshgrid(np.linspace(-1, 1, ns + 1), t); q = s.params(S, T, .0); light(st, s, q, grid(nt, ns, False), mat, cage, dens, away, outer); away_from(st, len(st.his) - n0, away)


def deck(st, s, away):
    """A narrow path of planks, sewn on the upper side of a loop: people of this planet walk over the bow. It has its own light form, or it would show inside the loop too."""
    b = s.band(); planks = []; t0, t1 = .55, .92; n = 34; half = .46 / 1.62; n0 = len(st.his)
    for i in range(n):
        t = t0 + (t1 - t0) * i / (n - 1); S, T = table(6, 2, -half, half, t - .0043, t + .0043); lo = b.at(S, T, -.06).reshape(-1, 3); up = b.at(S, T, -.13).reshape(-1, 3); c = 7; f = [(j * c + a, (j + 1) * c + a, (j + 1) * c + a + 1, j * c + a + 1) for j in range(2) for a in range(6)]
        rim = [0, 7, 14] + list(range(15, 21)) + [13, 6] + list(range(5, 0, -1)); m = len(rim); g = Geo(np.vstack([up, lo]), f + [tuple(a + 21 for a in q[::-1]) for q in f] + [(rim[a], rim[a] + 21, rim[(a + 1) % m] + 21, rim[(a + 1) % m]) for a in range(m)]); planks.append(bevel(g.flip(), .016, 2, 50))
    st.hi(lean(join(*planks)), "plank"); S, T = table(6, 120, -half, half, t0 - .003, t1 + .003); st.hi(lean(patch(b, S, T, -.045, True)), "plankdeep")
    for e in (-.80, .80): st.hi(lean(sweep(b.at(np.full(120, e * half), np.linspace(t0 - .003, t1 + .003, 120), -.15), .032, 8)), "rope")
    t = np.linspace(t0 - .003, t1 + .003, 15); S, T = np.meshgrid(ARR(-half, half), t); light(st, s, s.params(S, T, -.13), grid(14, 1, False), "plank", .10, .55, away, -1); away_from(st, len(st.his) - n0, away)


def bow_line(k=1.0, up=0.0): return [(r * k, TOP + up + y * k) for r, y in ((.35, .62), (2.0, .42), (3.9, .30), (5.5, -.30), (6.7, -1.25), (7.75, -1.15), (8.35, .15), (8.10, 2.05), (6.85, 3.75), (4.8, 4.45), (2.6, 3.45), (.35, 1.15))]


def gift_ribbon(st):
    Strip.all = [s for s in Strip.all if s.layer != 0]; pinch = lambda big, small=.42, a=.20, b=.80: (lambda t: big * (small + (1 - small) * smoothstep(.0, a, t) * smoothstep(1, b, t)))
    # Four bands: from the knot over the edge of the lid, down the side and into the moss.
    for i, (way, half, end) in enumerate(((0, D, 10.0), (90, W, 11.4), (180, D, 10.6), (270, W, 10.9))):
        o = half + OUT; P = [(.0, TOP + .08), (o - 1.0, TOP + .08), (o - .28, TOP + .06), (o + .02, TOP - .14), (o + .10, TOP - .55), (o + .09, LID + .30), (o + .02, LID - .08), (half + .20, LID - .55), (half + .17, LID - 1.4), (half + .16, 1.5), (half + .14, -.75)]
        s = Strip(P, way, WIDE, cup=0.0); roll_away(s, .26 + .05 * i, .90 + .033 * min(i, 3), end, hop=.35, bend=(40, 8, -14, -8)[i]); cloth(st, s, 36, 2, dens=.36, seed=3 + i, soft=.035, away=(0, 14 + 14 * i, 0))
    # The bow: two large loops that hang over the edge of the lid, and two smaller ones behind them.
    for i, (way, k, up, end, t0, t1, big) in enumerate(((112, 1.0, 0, 10.4, .03, .80, 1.62), (248, .96, .06, 10.2, .07, .86, 1.62), (142, .62, .55, 10.2, .00, .66, 1.12), (220, .60, .50, 10.0, .05, .72, 1.12))):
        s = Strip(bow_line(k, up), way, pinch(big), cup=.10); scroll(s, t0, t1, end, core=.45 * (1 if k > .8 else .75)); cloth(st, s, 54 if k > .8 else 38, 3 if k > .8 else 2, dens=.42 if k > .8 else .36, seed=20 + i, soft=.06, cage=.24, outer=-1, away=(0, 70 + 14 * i, 0), hi_t=360)
        if k > .8: deck(st, s, (0, 156 + 14 * i, 0))
    # Two ends in front. The long one runs out over the moss, where the burning ribbons of the land begin.
    f = D + OUT; g = lambda r, way, up: (r, float(land(math.sin(math.radians(way)) * r, math.cos(math.radians(way)) * r)) + up)
    a = -23; e = f / math.cos(math.radians(a)); long = [(.30, TOP + .75), (1.4, TOP + .34), (2.8, TOP + .20), (e - .35, TOP + .14), (e + .10, TOP - .25), (e + .18, LID + .2), (e + .16, 2.6), (e + .55, 1.5), g(e + 1.9, a, .22), g(e + 3.0, a, .10), g(e + 4.1, a, .26), g(e + 5.2, a, .10)]
    s = Strip(long, a, pinch(1.02, .45, .16, 2.0), fork=.06); roll_away(s, .14, .84, 11.6, tear=.62, bend=-36); cloth(st, s, 44, 2, dens=.40, seed=31, away=(0, 128, 0), hi_t=320)
    a = 21; e = f / math.cos(math.radians(a)); short = [(.30, TOP + .75), (1.4, TOP + .34), (2.8, TOP + .20), (e - .35, TOP + .14), (e + .10, TOP - .25), (e + .20, LID + .2), (e + .16, 3.3), (e + .42, 2.35), (e + .62, 1.75)]
    s = Strip(short, a, pinch(1.02, .45, .20, 2.0), fork=.11); roll_away(s, .18, .92, 11.3, tear=.35, hop=.3, bend=40); cloth(st, s, 32, 2, dens=.40, seed=33, away=(0, 142, 0))


KNOT = ARR(0, TOP + 1.00, .05)


def gift_knot(st):
    """The knot: gathered cloth, wider than deep. Its origin is its middle."""
    def form(d, only=None):
        n, m = HI(d, 220, 9), HI(d, 220, 14); g = lathe([(max(0.0, 1 - abs(x) ** 5) ** .42, x) for x in np.sin(np.linspace(-math.pi / 2, math.pi / 2, n + 1))], m, start=90).rot("z", -90); x, y, z = g.v.T; a = np.arctan2(y, z)          # a barrel along x: a piece of ribbon that goes around
        v = np.stack([x * 1.34, y * (.98 + .10 * x * x), z * (1.16 + .10 * x * x)], 1); v[:, 1] = np.sign(v[:, 1]) * np.abs(v[:, 1]) ** .9; q = Geo(v, g.f, g.seams); w = smoothstep(.0, .5, np.hypot(y, z))
        if d: q = push(q, (np.sin(x * 9.5 + 1.1 * noise(v, .9, 5)) * .050 + noise(np.stack([x * 4.2, np.sin(a) * .8, np.cos(a) * .8], 1), 1, 7) * .10) * w)
        if only: keep = [f for f in q.f if only[0] < abs(x[list(f)].mean()) < only[1]]; q = push(q, .014); q = Geo(q.v, keep)
        return Geo(q.v @ TILT.T, q.f, q.seams)
    st.hi(form(True, (.70, .78)), "ribbonline"); st.hi(form(True, (.60, .625)), "ribbonline")
    st.both(form, "ribbon", cage=.26, dens=.55)


# ------------------------------------------------------------------ the paper

def ring(hw, hd, r, side, corner):
    """A rectangle with round corners, seen from above, from the middle of the back over the right side. side, corner: steps."""
    out = []
    for cx, cz, a0 in ((1, -1, 180), (1, 1, 90), (-1, 1, 0), (-1, -1, -90)):          # corners, walked around with (sin, cos)
        c = ARR(cx * (hw - r), cz * (hd - r)); out.append([c + r * ARR(math.sin(math.radians(a)), math.cos(math.radians(a))) for a in np.linspace(a0, a0 - 90, corner + 1)])
    pts = []
    for k in range(4): a, b = out[k][-1], out[(k + 1) % 4][0]; pts += out[k] + [a + (b - a) * j / side for j in range(1, side)]
    return np.array(pts)[::-1]


def carton(hw, hd, r, rows, side, corner, cap=()):
    """A box from rings. rows: (height, how much wider). cap: shrink factors toward the middle of the top."""
    base = ring(hw, hd, r, side, corner); m = len(base); v, f = [], []
    for y, o in rows: q = base * [(hw + o) / hw, (hd + o) / hd]; v += [(x, y, z) for x, z in q]
    y, o = rows[-1]; top = base * [(hw + o) / hw, (hd + o) / hd]
    for c in cap: v += [(x * c, y, z * c) for x, z in top]
    n = len(rows) + len(cap); f = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(n - 1) for i in range(m)]
    if cap: v.append((0, y, 0)); f += [((n - 1) * m + i, (n - 1) * m + (i + 1) % m, n * m) for i in range(m)]
    return Geo(v, f, [(j * m, (j + 1) * m) for j in range(len(rows) - 1)])


def swell(v, hw, hd, y0, y1, amount, pinch):
    """The soft form of a wrapped box: the sides belly out, and the ribbon pulls the middle in."""
    x, y, z = v.T; belly = np.sin(np.clip((y - y0) / (y1 - y0), 0, 1) * math.pi) * amount; nx, nz = np.clip((np.abs(x) - hw + .4) / .4, 0, 1), np.clip((np.abs(z) - hd + .4) / .4, 0, 1); up = np.clip((y - y1 + .06) / .06, 0, 1); e = lambda a: np.exp(-(a / 1.0) ** 2)
    waist = e(x) * nz + e(z) * nx; o = v.copy(); o[:, 0] += np.sign(x) * nx * (belly * (1 - (z / hd) ** 2 * .6) - pinch * waist); o[:, 2] += np.sign(z) * nz * (belly * (1 - (x / hw) ** 2 * .6) - pinch * waist)
    o[:, 1] += up * (.12 * (1 - (x / hw) ** 2) * (1 - (z / hd) ** 2) - pinch * .8 * np.maximum(e(x), e(z)) * (1 - np.maximum(np.abs(x) / hw, np.abs(z) / hd) ** 6)); return o


def creases(p, seed, size=1.0):
    """Paper that was folded and pressed flat again: flat fields with sharp lines between them."""
    out = 0
    for k, (s, a) in enumerate(((.45, .055), (1.1, .026), (2.7, .010))): n = noise(p + fbm(p, .8, 2, seed + 40)[:, None] * .28, s, seed + k); out = out - a * np.exp(-(np.abs(n) / .055) ** 1.3) + a * .8 * n
    return out * size


def gift_paper(st):
    Strip.all = [s for s in Strip.all if s.layer != 1]; torn = lambda x, y, seed: np.exp(-((x + .10 * np.sin(y * 2.3) + .05 * np.sin(y * 7)) / .045) ** 2) * -.05
    g = carton(W, D, .30, [(y, 0) for y in np.linspace(-.2, LID + .20, 120)], 110, 16); g = Geo(swell(g.v, W, D, -.6, BODY + .4, .12, .11), g.f); v = g.v; lap = smoothstep(-2.42, -2.38, v[:, 0] + .10 * np.sin(v[:, 1] * 2)) * (v[:, 2] > D - .5) * .035; st.hi(lean(push(g, creases(v, 3) + lap)), "paper")
    # The walls: two sheets around a corner each. They tear at the other two corners.
    n = 5; wall_y = LID + .12
    for i in range(2):
        cx, cz = ((1, 1), (-1, -1))[i]
        o = [(x, D, 0, 1) for x in np.linspace(-W + .30, W - .30, n)] + [(W - .30 + .30 * math.sin(a), D - .30 + .30 * math.cos(a), math.sin(a) * 1.12, math.cos(a) * 1.12) for a in np.radians([22.5, 45, 67.5])] + [(W, z, 1, 0) for z in np.linspace(D - .30, -D + .30, n)] + [(W - .30 + .30 * math.sin(a), -D + .30 + .30 * math.cos(a), math.sin(a) * 1.12, math.cos(a) * 1.12) for a in np.radians([112.5, 135, 157.5])] + [(W - .30, -D, 0, -1)]
        o = np.array(o) * (cx, cz, cx, cz) if cx < 0 else np.array(o); s = Strip([(0, y) for y in np.linspace(wall_y, .20, 120)], 0, 1, layer=1); rows = 17; T = np.linspace(0, 1, rows + 1); c = len(o); q = dict(x=np.tile(o[:, 0], rows + 1), z=np.tile(o[:, 1], rows + 1), dx=np.tile(o[:, 2], rows + 1), dz=np.tile(o[:, 3], rows + 1), t=np.repeat(T, c), flap=np.zeros(c * (rows + 1)))
        y = wall_y + (.20 - wall_y) * q["t"]; flatv = np.stack([q["x"], y, q["z"]], 1); q["lift"] = ((swell(flatv, W, D, -.6, BODY + .4, .12, .11) - flatv) * np.stack([q["dx"], 0 * y, q["dz"]], 1)).sum(1) + .01
        path = [(0, wall_y), (0, 1.15), (.15, .92), (.5, .70), (1.1, .34), (2.0, -.06), (2.8, -.46), (9.0, -4.5)]; slide(s, .42 + .10 * i, .92 + .08 * i, path, 2, 3.62, fold=1.35, wave=1.15, seed=i * 2.0); light(st, s, q, grid(rows, c - 1, False), "paper", .20, .34, (0, 0, 0)); 
    # The paper of the lid tears in the middle, and each half slides off to its side with its flaps.
    hw, hd = W + OUT, D + OUT; rows = [(y, 0) for y in np.linspace(LID, TOP - .10, 46)] + [(TOP - .10 + .10 * math.sin(a), -.10 + .10 * math.cos(a)) for a in np.linspace(.2, math.pi / 2, 7)]
    g = carton(hw, hd, .14, rows, 110, 8, cap=tuple(np.linspace(.985, .03, 70))); g = Geo(swell(g.v, hw, hd, LID - .3, TOP, .05, .08), g.f); v = g.v; st.hi(lean(push(g, creases(v + 20, 5) + torn(v[:, 0], v[:, 2] + v[:, 1], 1) * (np.abs(v[:, 0]) < .4))), "paper"); inner = carton(hw - .05, hd - .05, .14, [(LID, 0), (LID + .35, 0)], 60, 8).flip(); st.hi(lean(inner), "paper")
    away_from(st, 2, (0, 14, 0))
    for i, way in enumerate((90, 270)):
        L = hw + (TOP - LID); line = fillet([(0, TOP), (hw, TOP), (hw, LID)], .07, 8); s = Strip(resample(np.array(line), 400), way, hd, layer=1); s.L = float(s.L); edge = hw / s.L
        ts = np.concatenate([np.linspace(0, edge - .02, 13), [edge], np.linspace(edge + .02, 1, 5)]); cols = [(-1, 0), (-.5, 0), (0, 0), (.5, 0), (1, 0)]; q = {k: [] for k in ("x", "z", "dx", "dz", "t", "lift", "flap")}; faces = []; deep = TOP - LID
        def add(S, T, fl): p = s.params(S, T); p["flap"] = p["flap"] + fl; [q[k].extend(p[k]) for k in q]
        for t in ts:
            for c, _ in cols: add(c, t, 0.0)
        faces += grid(len(ts) - 1, len(cols) - 1, False); n0 = len(ts) * len(cols); tf = ts[:14]; tf = np.append(tf[:-1], edge - .10 / s.L)
        for sg in (-1, 1):
            b0 = len(q["t"])
            for t in tf:
                for fl in (0.0, .5 * deep, deep):
                    add(sg, t, sg * fl)
                    if t == tf[-1]: q["x"][-1] += s.dir[0] * .10; q["z"][-1] += s.dir[1] * .10          # closes the corner, where the strip already bends
            faces += [tuple(i + b0 for i in (fq if sg > 0 else fq[::-1])) for fq in grid(len(tf) - 1, 2, False)]
        q = {k: np.array(v) for k, v in q.items()}; rest = pose(s, q, s.p, 0.0); sw = swell(rest, hw, hd, LID - .3, TOP, .05, .08) - rest; topy = q["flap"] == 0; q["lift"] = q["lift"] + np.where(topy, np.where(q["t"] < edge - .01, sw[:, 1], np.abs(sw[:, 0]) * np.sign(sw[:, 0] * (1 if way == 90 else -1))), 0) + .01
        ground_r = [hw + .25, hw + .7, hw + 1.6, hw + 3.0, hw + 9.0]; path = [(0, TOP), (hw - .1, TOP), (hw + .14, TOP - .15), (hw + .22, TOP - .8), (hw + .16, 2.2), (hw + .30, 1.45)] + [(r, float(land(math.sin(math.radians(way)) * r, 0)) + .42) for r in ground_r[1:]]
        slide(s, .10 + .06 * i, .74 + .08 * i, path, 5, hw + TOP - .15, fold=1.5, wave=1.05, flap=True, seed=1 + i * 2.6); light(st, s, q, faces, "paper", .16, .40, (0, 14, 0))


# ------------------------------------------------------------------ the wooden box and the way in

def star(r, n=5, k=.45): return [(math.sin(a) * (r if i % 2 == 0 else r * k), math.cos(a) * (r if i % 2 == 0 else r * k)) for i, a in enumerate(np.linspace(0, -TAU, 2 * n + 1)[:-1])]


def gift_box(st):
    """Four sides on hinges and a lid. Inside, the boards are painted like the wall of a child's room."""
    q = np.random.RandomState(8); T = .30; high = BODY - FOOT; place = lambda way, half: (lambda g: lean(g.move(0, FOOT, half).rot("y", way)))
    for k, (way, half, L) in enumerate(((0, D - .20, W - .02), (90, W - .20, D - .34), (180, D - .20, W - .02), (270, W - .20, D - .34))):
        fix = place(way, half); n0 = len(st.his); away = (0, 16 * (k + 1), 0); y = -.02; i = 0; hi = []; ins = []
        while y < high - .05:
            h = min(q.uniform(.50, .72), high - y); h = high - y if high - y - h < .3 else h; b = _fine(bevel(box(2 * L - .06, h - .05, .12), .022, 2), .16); b = push(b, fbm(b.v * [.35, 2.2, 1] + k * 9 + i * 3.1, 1.6, 3, i) * .02).rot("z", q.uniform(-.3, .3)); hi.append(b.move(0, y + h / 2, .03 + q.uniform(-.015, .015))); ins.append(_fine(bevel(box(2 * L - .06, h - .04, .06), .015, 2), .16).move(0, y + h / 2, -.09)); y += h; i += 1
        st.hi(fix(join(*hi)), "crate"); st.hi(fix(join(*ins)), "paint"); fr = []
        for x in (-1, 1): fr.append(_fine(bevel(box(.50, high, .24), .04, 3), .2).move(x * (L - .25), high / 2, .03))
        for yy in (.22, high - .24): fr.append(_fine(bevel(box(2 * L - 1.0, .44, .20), .04, 3), .2).move(0, yy, .04))
        s = 1 if k % 2 else -1; fr.append(_beam((s * (-L + .5), .45, .13), (s * (L - .5), high - .47, .13), .42, .12, wob=.02)); st.hi(fix(join(*fr)), "crateframe")
        stars = [(q.uniform(-L + .8, L - .8), q.uniform(.6, high - .6), q.uniform(.20, .46), q.uniform(0, 70)) for _ in range(11)]; keep = [];
        for p in stars:
            if all(math.hypot(p[0] - o[0], p[1] - o[1]) > p[2] + o[2] + .12 for o in keep): keep.append(p)
        st.hi(fix(join(*[prism(star(r), .03).rot("z", t).move(x, y, -.125) for x, y, r, t in keep])), "paintstar"); st.hi(fix(join(*[bevel(box(.5, .30, .03), .008, 2).move(x * (L - .25), yy, .165) for x in (-1, 1) for yy in (.45, high - .45)])), "iron")
        R = TILT @ np.stack([ARR(math.cos(math.radians(way)), 0, -math.sin(math.radians(way))), ARR(0, 1, 0), ARR(math.sin(math.radians(way)), 0, math.cos(math.radians(way)))], 1); st.bone(f"side{k}", fix(Geo([(0, 0, 0)], [])).v[0], R)
        g = box(2 * L, high, T).move(0, high / 2, .02); g = Geo(g.v, [f for f in g.f if not (np.abs(g.v[list(f)][:, 1]) < .01).all()]); st.lo(fix(g), "crate", bone=f"side{k}", cage=.12, dens=.36); st.los[-1].aside = ARR(*away); away_from(st, len(st.his) - n0, away)
    # The lid, a tray of boards.
    a, b = W + .08, D + .08; low = .10; n0 = len(st.his); n = 8; w = 2 * b / n; h = TOP - .10 - low - LID
    st.hi(lean(join(*[push(_fine(bevel(box(2 * a, .13, w - .04), .025, 2), .16), lambda v: fbm(v * [.35, 1, 2.2] + i * 5, 1.6, 3, i) * .02).move(0, TOP - .17 - low, -b + w * (i + .5)) for i in range(n)])), "crate"); st.hi(lean(box(2 * a - .1, .06, 2 * b - .1).move(0, TOP - .27 - low, 0)), "paint")
    st.hi(lean(join(*[(e.rot("y", 90) if t else e).move(x, LID + h / 2, z) for x, z, L, t in ((0, b, 2 * a, 0), (0, -b, 2 * a, 0), (a, 0, 2 * b, 1), (-a, 0, 2 * b, 1)) for e in [_fine(bevel(box(L + .1, h, .16), .03, 2), .2)]])), "crateframe"); st.hi(lean(join(*[_fine(bevel(box(.5, .10, 2 * b + .3), .03, 2), .2).move(x, TOP - .06 - low, 0) for x in (-2.6, 2.6)])), "crateframe")
    st.hi(lean(join(*[bevel(box(.7, .55, .03), .01, 2).move(x * (a - .4), LID + .6, z * (b + .10)) for x in (-1, 1) for z in (-1, 1)])), "iron")
    st.bone("lid", leaned(0, TOP - .8, 0), TILT); outer = box(2 * a + .16, h + .06, 2 * b + .16).move(0, LID + h / 2 + .03, 0); outer = Geo(outer.v, [f for f in outer.f if not (np.abs(outer.v[list(f)][:, 1] - LID) < .02).all()]); inner = box(2 * a - .16, h - .16, 2 * b - .16).move(0, LID + h / 2 - .08, 0).flip(); inner = Geo(inner.v, [f for f in inner.f if not (np.abs(inner.v[list(f)][:, 1] - LID) < .02).all()])
    o4 = [i for i in range(8) if abs(outer.v[i, 1] - LID) < .02]; i4 = [i for i in range(8) if abs(inner.v[i, 1] - LID) < .02]
    lip = Geo(np.vstack([outer.v[o4], inner.v[i4]]), [(0, 1, 5, 4), (1, 3, 7, 5), (3, 2, 6, 7), (2, 0, 4, 6)]); lip = lip if normals(lip)[:, 1].mean() < 0 else lip.flip()
    for g, mat, dens in ((outer, "crate", .36), (inner, "paint", .20), (lip, "crateframe", .3)): st.lo(lean(g), mat, bone="lid", cage=.07, dens=dens); st.los[-1].aside = ARR(0, 90, 0)
    away_from(st, len(st.his) - n0, (0, 90, 0))
    # The fire inside shows as a broken line under the lid. It goes away with the lid.
    st.both(lambda d: lean(carton(W + .06, D + .06, .24, [(LID - .16, 0), (LID + .14, 0)], HI(d, 60, 2), HI(d, 10, 2))), "embers", bone="lid", cage=.05, dens=.45)


def gift_gate(st):
    """What stands in the open box: a floor with a round brass gate. The rocket flies down into the light."""
    a, b, R, y = W - .30, D - .30, 2.35, FOOT + .02
    def floor(d):
        n = HI(d, 96, 16); ang = (np.arange(n) + .5) / n * TAU; m = HI(d, 24, 1); v = []
        for j in range(m + 1):
            for t in ang: s, c = math.sin(t), math.cos(t); k = min(a / max(abs(s), 1e-6), b / max(abs(c), 1e-6)); r = R + (k - R) * j / m; v.append((s * r, y, c * r))
        return lean(Geo(v, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m) for i in range(n)], [(0, n)] if not d else []))
    st.both(floor, "gatefloor", cage=.10, dens=.40)
    st.both(lambda d: lean(sweep([(math.sin(t) * R, y + .06, math.cos(t) * R) for t in np.linspace(0, TAU, HI(d, 90, 17))], .24, HI(d, 24, 5), up=(0, 1, 0), caps=False)), "brass", cage=.06, dens=.55)
    st.hi(lean(join(*[ball(.07, 16, 10).move(math.sin(t) * R, y + .30, math.cos(t) * R) for t in np.linspace(0, TAU, 25)[:-1]])), "brass")
    st.both(lambda d: lean(lathe([(0, y - .42), (R * .72, y - .40), (R - .06, y + .02)], HI(d, 80, 12)).flip()), "gateglow", cage=.05, dens=.30)
    for x, z, s, t, up, mat in ((-3.45, -2.75, 1.25, 18, 0, "blockblue"), (-3.35, -2.70, .95, -14, 1.25, "blockyellow"), (3.40, -2.65, 1.10, -24, 0, "blockyellow"), (-3.55, 2.75, .90, 32, 0, "blockgreen"), (3.55, 2.65, .80, 12, 0, "blockblue"), (3.45, 1.45, .62, 50, 0, "blockgreen")):
        st.both(lambda d: lean((bevel(box(s, s, s), .07 * s, HI(d, 4, 1)) if d else box(s, s, s)).rot("y", t).move(x, y + up + s / 2, z)), mat, cage=.03, dens=.55); st.hi(lean(join(*[prism(star(s * .30), .02).rot("y", 90 * r).move(*(ARR(math.sin(math.radians(90 * r)), 0, math.cos(math.radians(90 * r))) * (s / 2 + .004))).rot("y", t).move(x, y + up + s / 2, z) for r in range(4)])), "paintstar")


def gift_moss(st):
    """The land that swallowed the present: a thick collar of moss around its foot, higher where it leans. It stays in every state."""
    def form(d):
        n, m = HI(d, 420, 30), HI(d, 70, 4); inner = ring(W - .22, D - .22, .6, 40, 12); i = np.linspace(0, len(inner), n, endpoint=False); inner = np.stack([np.interp(i, np.arange(len(inner) + 1), np.append(inner[:, k], inner[0, k])) for k in (0, 1)], 1); v = []
        for j in range(m + 1):
            k = j / m; a = np.arctan2(inner[:, 0], inner[:, 1]); wob = noise(np.stack([np.sin(a) * 2, np.cos(a) * 2, a * 0], 1), 1, 6); e = inner + unit(inner) * (2.7 * k + wob * .6 * k)[:, None]
            bare = BALL[1] + np.sqrt(GLOBE ** 2 - (e[:, 0] - BALL[0]) ** 2 - (e[:, 1] - BALL[2]) ** 2); top = FOOT + .13 + .16 * wob; fall = (1 - smoothstep(0, 1, k)) ** 1.15; v += list(np.stack([e[:, 0], bare + np.maximum(top - bare, .2) * fall - .45 * k ** 2, e[:, 1]], 1))          # its inner edge follows the tilted box
        f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m) for i in range(n)]; g = Geo(v, f, [(j * n, (j + 1) * n) for j in range(m)]); g = g if normals(g)[:, 1].mean() > 0 else g.flip()
        if d: p = g.v; g = push(g, np.abs(noise(p, .95, 3)) * .28 - .06 + np.abs(noise(p, 3.6, 4)) * .08 + noise(p, 11, 5) * .02)
        return lean(g)
    st.both(form, "moss", cage=.32, dens=.36)


# ------------------------------------------------------------------ the moves, written behind the models

def moves(file):
    """Adds to a written .bin what gift.ts needs to move the strips. For `giftribbon` and `giftpaper`: one entry `<name>.at` (x, z, flap; along, number of the strip / 64)
    and one `<name>.way` (direction, lift), point by point like the model. Then `gift.moves`: for every strip and moment SEG + 1 rows (angle, r, y of the fixed place; which place, flap). The last row holds the length of a step, times 20."""
    raw = zlib.decompress(open(file, "rb").read()); n = struct.unpack("<I", raw[:4])[0]; head = json.loads(raw[4:4 + n]); blob = raw[4 + n:]; at = 0; add = []
    def put(name, P, uv, bone):
        P, uv = np.asarray(P, float), np.asarray(uv, float); lo, hi = P.min(0), np.maximum(P.max(0), P.min(0) + 1e-6); k = len(P); head["meshes"].append({"name": name, "verts": k, "tris": 0, "min": [round(float(x), 5) for x in lo], "max": [round(float(x), 5) for x in hi], "bones": []})
        add.append(b"".join([planes16(np.round((P[:, i] - lo[i]) / (hi[i] - lo[i]) * 65535)) for i in range(3)] + [planes16(np.round(np.clip(uv[:, i], 0, 1) * 65535)) for i in range(2)] + [delta8(np.zeros(k))] * 7 + [delta8(np.asarray(bone))]))
    for m in list(head["meshes"]):
        k = m["verts"]; size = k * (6 + 4 + 8) + m["tris"] * 6
        if m["name"] in ("giftribbon", "giftpaper"):
            P = np.zeros((k, 3))
            for i in range(3): z = np.frombuffer(blob, np.uint8, 2 * k, at + 2 * k * i).astype(int); z = z[:k] | z[k:] << 8; P[:, i] = (np.cumsum((z >> 1) ^ -(z & 1)) & 65535) / 65535 * (m["max"][i] - m["min"][i]) + m["min"][i]
            own = [(s, v, q) for s in Strip.all for name, v, q in getattr(s, "parts", []) if name == m["name"]]; V = np.concatenate([v for _, v, _ in own]); Q = {c: np.concatenate([q[c] for _, _, q in own]) for c in own[0][2]}; I = np.concatenate([np.full(len(v), s.id) for s, v, _ in own]); near = np.array([np.argmin(((V - p) ** 2).sum(1)) for p in P]); err = np.linalg.norm(V[near] - P, axis=1).max(); assert err < .004, (m["name"], err)
            put(m["name"] + ".at", np.stack([Q["x"], Q["z"], Q["flap"]], 1)[near], np.stack([Q["t"], I / 64], 1)[near], I[near]); put(m["name"] + ".way", np.stack([Q["dx"], Q["dz"], Q["lift"]], 1)[near], np.zeros((k, 2)), I[near])
        at += size
    P, uv, bone = [], [], []
    for s in sorted(Strip.all, key=lambda s: s.id):
        for a, p, flat in s.keys: P += [(x, p[0], p[1]) for x in np.append(a, s.h * 20)]; uv += [(s.pivot / SEG, flat)] * (SEG + 1); bone += [s.id] * (SEG + 1)
    put("gift.moves", P, uv, bone); h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(file, "wb").write(zlib.compress(struct.pack("<I", len(h)) + h + blob + b"".join(add), 9))
