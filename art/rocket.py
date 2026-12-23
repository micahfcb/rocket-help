"""The five rockets.  python art/rocket.py <picture folder> <1-5> [clay|color|bake ...]

Checklist for rocket 5, written before the first shape
 1. Outline at thumbnail size: short pointed nose, a band that sticks out like a collar, a body that widens to the base, three thin legs.
 2. 2.00 m from nozzle tip to foot, widest 1.3 m at the feet, body at most 0.84 m. Origin in the middle.
 3. Light blue nose, red band, cream body. The band is never a painted stripe: it stands out 3 to 4 cm and has bolts.
 4. The window is large (0.30 m glass), round, yellow, in a thick steel ring. Never a flat disc: domed glass with depth.
 5. The back is a place: water tank with a level, hose to the nose, red hatch with a small light, ladder.
 6. Legs never thicker than 0.055 m. Two tubes that slide into each other, a hinge, a round foot with a rubber sole.
 7. Fins grow out of the body where the legs sit. Never stuck-on plates: 4 cm at the root, 1.5 cm at the edge.
 8. Enamel chips on edges only, in 3 to 6 % of the area. The large areas stay calm.
 9. Brightest: cream body and the window. Darkest: engine deck and soles.
10. From below: a bell with heat colors, a glowing ring, ribs and bolts. It is the view during the climb.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from studio import Studio, say
import mats

OUT, N = sys.argv[1], int(sys.argv[2]); DO = sys.argv[3:] or ["clay"]
HI = lambda d, a, b: a if d else b


class Hull:
    """The outline of a body: radius for a height, and a way to lay flat things onto its skin."""
    def __init__(s, points):
        c = spline([(y, r) for r, y in points], 400); o = np.argsort(c[:, 0]); s.y, s.r = c[o, 0], c[o, 1]; s.top, s.bottom = s.y[-1], s.y[0]

    def R(s, y): return np.interp(y, s.y, s.r)

    def wrap(s, turn=180):
        """x runs along the skin, y up, z away from the skin. turn 180 is the back."""
        def fn(v):
            r = s.R(v[:, 1]); a = math.radians(turn) + v[:, 0] / r; k = r + v[:, 2]
            return np.stack([np.sin(a) * k, v[:, 1], np.cos(a) * k], 1)
        return fn

    def line(s, y0, y1, n): return [(float(s.R(y)), y) for y in np.linspace(y0, y1, n)]


def groove(d, width, depth): return -depth * np.exp(-(d / width) ** 2)


def skin(hull, y0, y1, detailed, rings=(), lines=(), n_lo=36, m_lo=8, seam=180):
    """A painted section of the body with panel gaps, tiny dents and rolled ends."""
    m = HI(detailed, int(abs(y1 - y0) / .0022), m_lo)
    line = np.array(hull.line(y0, y1, m + 1 if detailed else 600), float)
    if not detailed:            # few rows, so they gather where the outline bends
        t = np.diff(line, axis=0); a = np.unwrap(np.arctan2(t[:, 0], t[:, 1])); w = np.linalg.norm(t, axis=1) + .30 * np.abs(np.diff(a, prepend=a[0])); c = np.concatenate([[0], np.cumsum(w)])
        q = np.interp(np.linspace(0, c[-1], m_lo + 1), c, np.arange(600)); line = np.stack([np.interp(q, np.arange(600), line[:, k]) for k in (0, 1)], 1)
    g = lathe(line, HI(detailed, 420, n_lo), start=seam)
    if not detailed: return g
    v = g.v; r = np.hypot(v[:, 0], v[:, 2]); a = np.degrees(np.arctan2(v[:, 0], v[:, 2])); d = fbm(v, 5.5, 3, 4) * .0022
    for y in rings: d += groove(v[:, 1] - y, .0032, .006)
    for ang, ya, yb in lines:
        gap = np.radians((a - ang + 180) % 360 - 180) * r
        d += groove(gap, .0032, .006) * (smoothstep(ya - .003, ya + .003, v[:, 1]) * (1 - smoothstep(yb - .003, yb + .003, v[:, 1])))
    k = (r + d) / np.maximum(r, 1e-6)
    return Geo(np.stack([v[:, 0] * k, v[:, 1], v[:, 2] * k], 1), g.f, g.seams)


def rivets(hull, spots, size=.0058):
    """spots: (angle, y)"""
    out = []
    for ang, y in spots:
        r = float(hull.R(y)); out.append(ball(size, 10, 6, .75).rot("x", 90).move(0, 0, r + .0012).rot("y", ang).move(0, y, 0))
    return join(*out)


def around(n, make, start=0): return join(*[make.rot("y", start + 360 * k / n) for k in range(n)])


def ring_y(points, d, n_hi=160, n_lo=32, radius=.006, seam=100, soft=0):
    return lathe(fillet(points, radius, HI(d, 5, soft)), HI(d, n_hi, n_lo), start=seam)


# ------------------------------------------------------------------ parts that several rockets share

def nozzle(st, y, r=.05, mat="brass"):
    st.bone("nozzle", (0, y, 0))
    k = r / .05
    prof = [(.0, -.03), (.050, -.03), (.056, -.012), (.056, .012), (.044, .02), (.036, .036), (.036, .078), (.046, .086), (.046, .108), (.030, .112), (.026, .10), (.0, .09)]
    pr = [(a * k, b) for a, b in prof]
    st.both(lambda d: ring_y(pr, d, 96, 15, .005).move(0, y, 0), mat, bone="nozzle", cage=.008, dens=1.15)
    st.hi(around(10, box(.007, .02, .008).move(0, .097, .046 * k)).move(0, y, 0), mat)
    st.hi(around(2, sweep([(.034 * k, .028, 0), (.075 * k, .035, 0), (.078 * k, .06, 0), (.036 * k, .068, 0)], .006, 10), 90).move(0, y, 0), mat)


def engine(st, hull, y, glow="ember", bell="bellsteel"):
    R = float(hull.R(y))
    st.both(lambda d: ring_y([(R - .004, y + .012), (R + .014, y + .008), (R + .016, y - .045), (R - .035, y - .075), (R - .055, y - .072), (R - .06, y - .045), (.12, y - .035)], d, 260, 32, .010), "steelring", cage=.014)
    st.hi(around(24, ball(.007, 10, 6).move(0, y - .02, R + .015)), "steelring")
    st.hi(around(12, box(.012, .012, R - .24).move(0, y - .046, (R + .1) / 2 + .015)), "steelring")
    st.both(lambda d: ring_y([(R * .60, y - .040), (R * .60, y - .058), (R * .72, y - .058), (R * .72, y - .040)], d, 200, 20, .007), glow, cage=.01, dens=.6)
    b = [(.115, y - .03), (.120, y - .085), (.158, y - .15), (.214, y - .235), (.224, y - .243), (.204, y - .238), (.140, y - .15), (.09, y - .09), (0, y - .08)]
    st.both(lambda d: ring_y(b, d, 200, 19, .012), bell, cage=.016)
    st.hi(join(*[lathe(fillet([(r - .004, yy + .006), (r + .008, yy + .004), (r + .008, yy - .004), (r - .004, yy - .006)], .003, 3), 160) for r, yy in ((.145, y - .13), (.174, y - .172), (.200, y - .213))]), bell)
    st.hi(around(20, sweep([(0, y - .105, .118), (0, y - .15, .150), (0, y - .21, .192)], .0045, 8, up=(1, 0, 0))), bell)


def leg_points(spread, drop): return np.array([0, -drop, spread])


def legs(st, hip_r, hip_y, foot_r, angles=(0, 120, 240), foot_y=-1.0, thick=1.0, sole="rubber", pad=.078, metal="steelleg"):
    """One leg is made once and used three times. Bones: leg1..3 turn around the hinge, foot1..3 slide in."""
    drop, spread = hip_y - foot_y - .034, foot_r - hip_r; down = np.array([0, -drop, spread]); L = np.linalg.norm(down); u = down / L
    knee = u * L * .56; copies_u, copies_f = [], []
    for k, a in enumerate(angles):
        t = math.radians(a); m = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]]); at = m @ np.array([0, hip_y, hip_r])
        # The foot bone's y axis runs along the leg, so it slides with position.y.
        ax_y = m @ -u; ax_x = m @ np.array([1., 0, 0]); ax_z = np.cross(ax_x, ax_y)
        st.bone(f"leg{k + 1}", at, m); st.bone(f"foot{k + 1}", at + m @ knee, np.stack([ax_x, ax_y, ax_z], 1), f"leg{k + 1}")
        copies_u.append((m, at, f"leg{k + 1}")); copies_f.append((m, at, f"foot{k + 1}"))
    q = thick
    P = lambda s: u * L * s
    up = lambda d: join(
        sweep([P(-.02), P(.10), P(.30), P(.52), P(.56)], np.array([.024, .027, .0245, .0225, .0225]) * q, HI(d, 40, 7), up=(1, 0, 0)),
        sweep([P(.515), P(.53), P(.575), P(.59)], np.array([.024, .031, .031, .022]) * q, HI(d, 40, 7), up=(1, 0, 0)),
        sweep([(-.045 * q, 0, 0), (-.041 * q, 0, 0), (.041 * q, 0, 0), (.045 * q, 0, 0)], np.array([.024, .029, .029, .024]) * q, HI(d, 40, 7), up=(0, 1, 0)))
    brace = lambda d: join(sweep([P(.12) + [0.0, .0, -.052 * q], P(.34) + [0, 0, -.040 * q], P(.52) + [0, 0, -.020 * q]], .0085 * q, HI(d, 20, 4), up=(1, 0, 0)),
                           sweep([P(.10) + [0, 0, -.005], P(.12) + [0, 0, -.055 * q]], .011 * q, HI(d, 20, 5), up=(1, 0, 0)))
    low = lambda d: sweep([P(.40), P(.6), P(.93), P(1.0)], np.array([.0165, .0165, .0165, .0165]) * q, HI(d, 36, 8), up=(1, 0, 0), caps=False)
    foot = down
    fp = [(0, .040), (.018, .040), (.030, .026), (.034, .012), (pad * .72, .003), (pad, -.008), (pad, -.018)]
    shoe = [(pad * .97, -.014), (pad * 1.06, -.018), (pad * 1.06, -.030), (pad * .98, -.034), (0, -.030)]
    F = lambda pr, d, nl: ring_y([(a * (q if a < .04 else 1), b) for a, b in pr], d, 90, nl, .006, 0).move(*foot)
    here = lambda g, c: Geo(g.v @ c[0].T + c[1], g.f, g.seams)
    parts = [(up, metal, copies_u, .009, 1.0), (brace, metal, copies_u, .006, .8), (low, "chrome", copies_f, .006, .9),
             (lambda d: F(fp, d, 12), metal, copies_f, .008, 1.0), (lambda d: F(shoe, d, 12), sole, copies_f, .008, .7)]
    for make, mat, cp, cage, dens in parts:
        for c in cp: st.hi(here(make(True), c), mat)
        g = make(False); c = cp[0]
        # Bake on the first leg in place, then copy from there to the others.
        rel = [(k[0] @ c[0].T, k[1] - k[0] @ c[0].T @ c[1], k[2]) for k in cp]
        st.lo(here(g, c), mat, cage=cage, dens=dens, copies=rel)
    bolts = join(*[here(join(ball(.013 * q, 12, 6).move(.044 * q, 0, 0), ball(.013 * q, 12, 6).move(-.044 * q, 0, 0)), c) for c in copies_u]); st.hi(bolts, metal)


def fins(st, mat, lead, trail, angles, root=.024, edge=.0085, m_lo=7, trim=None, dens=.9):
    """lead, trail: curves (radius, height) from the body to the tip. The section is a lens, thick at the root."""
    def one(d, grow=0.0, a=0.0, b=1.0):
        m = HI(d, 60, m_lo); A, B = spline(lead, m), spline(trail, m); n = HI(d, 40, 4)
        c = .5 - .5 * np.cos(np.linspace(0, math.pi, n)); ts = np.concatenate([c, c[::-1][1:-1]]); side = np.array([1] * n + [-1] * (n - 2)); v, f = [], []
        for k in range(m):
            t = k / (m - 1); th = (root * (1 - t) ** .8 + edge) + grow
            for s, sd in zip(ts, side):
                s2 = a + (b - a) * s; p = A[k] * (1 - s2) + B[k] * s2; w = th * (4 * s2 * (1 - s2) + 1e-9) ** .42
                v.append((sd * w, p[1], p[0]))
        c = len(ts)
        for k in range(m - 1): f += [(k * c + i, k * c + (i + 1) % c, (k + 1) * c + (i + 1) % c, (k + 1) * c + i) for i in range(c)]
        f.append(tuple((m - 1) * c + i for i in range(c)))
        seams = [(k * c + i, (k + 1) * c + i) for k in range(m - 1) for i in (0, n - 1)]
        return Geo(v, f, seams)
    g = one(True); vol = sum(np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f[:2000])
    turn = lambda g, a: (g if vol > 0 else g.flip()).rot("y", a)
    for a in angles: st.hi(turn(one(True), a), mat)
    rel = []
    for a in angles:
        t = math.radians(a - angles[0]); rel.append((np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]]), np.zeros(3), None))
    st.lo(turn(one(False), angles[0]), mat, cage=.020, dens=dens, copies=rel)
    if trim:
        for a in angles: st.hi(turn(one(True, .0035, .0, .075), a), trim)


def porthole(st, hull, y, r, turn=0, glass="amber", ring="steelring", bolts=10, out=.03, n_lo=30, width=.36, lowglass=16):
    """A thick ring with domed glass. The ring stands level with the tilted skin."""
    R = float(hull.R(y)); tilt = math.degrees(math.atan2(float(hull.R(y - .05) - hull.R(y + .05)), .1)); w = r * width
    put = lambda g: g.rot("x", 90 - tilt).move(0, y, R).rot("y", turn)
    deep = R - math.sqrt(max(0.0001, R * R - min(R * .95, r + w) ** 2)) + .02
    pr = [(r + w, -deep), (r + w, out * .55), (r + w * .74, out), (r + w * .22, out), (r - .003, -.002)]
    st.both(lambda d: put(lathe(fillet(pr, r * .06, HI(d, 5, 0)), HI(d, 160, n_lo), start=180)), ring, cage=.017, dens=1.05)
    st.hi(join(*[put(lathe([(0, .012), (.008, .012), (.011, .008), (.011, -.004)], 6).move(0, out, r + w * .47).rot("y", 360 * k / bolts + 18)) for k in range(bolts)]), ring)
    dome = lambda d: put(lathe([(max(0, r * math.sin(t)) if t > 0 else 0, out * .15 + r * .20 * math.cos(t) - r * .06) for t in np.linspace(math.pi / 2, 0, HI(d, 24, 4))], HI(d, 120, lowglass), start=180))
    st.both(dome, glass, cage=.012, dens=1.0)
    return put


def tank(st, hull, y, length=.36, r=.066, caps="tankblue", rings="brass", upright=None, bone="water"):
    """The water tank on the back. Bone `water` starts at its left end, or at its foot if it stands: scale.x is the level.
    upright: distance from the middle line for a standing tank."""
    half = length / 2; g = length * .29
    if upright is None:
        z = -(float(hull.R(y)) + r * .72); turn = lambda q: q.rot("z", -90).rot("y", 180).move(0, y, z)      # +y of the turned form becomes the viewer's right
        base, axes = (g, y, z), np.array([[-1, 0, 0], [0, 1, 0], [0, 0, -1.]])
    else:
        lean = math.degrees(math.atan2(float(hull.R(y - g) - hull.R(y + g)), 2 * g)); R = float(hull.R(y)) + r * .78; z = -math.sqrt(R * R - upright ** 2)
        turn = lambda q: q.rot("x", lean).move(upright, y, z)
        a = math.radians(lean); up = np.array([0, math.cos(a), math.sin(a)]); base, axes = np.array([upright, y, z]) - up * g, np.stack([up, [1., 0, 0], np.cross(up, [1., 0, 0])], 1)
    capsule = lambda s: [(0, s * half), (r * .55, s * (half - r * .10)), (r * .9, s * (half - r * .42)), (r, s * (half - r * .9)), (r, s * g)]
    for s in (-1, 1):
        st.both(lambda d: turn(lathe(spline(capsule(s), HI(d, 60, 6)) if d else capsule(s), HI(d, 90, 14), start=0)), caps, cage=.010, dens=1.0)
        rp = [(r * .9, s * (g + .026)), (r * 1.10, s * (g + .024)), (r * 1.10, s * (g - .004)), (r * .9, s * (g - .006))]
        st.both(lambda d: turn(ring_y(rp, d, 90, 14, .005, 0)), rings, cage=.007, dens=.9)
    st.both(lambda d: turn(lathe([(r * HI(d, .895, .93), -g), (r * HI(d, .895, .93), g)], HI(d, 80, 14), start=0)), "tankglass", cage=.0004, dens=.8)      # tighter than the water around it
    st.bone(bone, base, axes)
    st.both(lambda d: turn(lathe([(r * .955, -g + .003), (r * .955, g - .003)], HI(d, 80, 14), start=0)), "water", bone=bone, cage=.004, dens=.7)
    hold = lambda d, s: bevel(box(.05, r * 1.7, .07), .008, HI(d, 4, 1)).move(s * (half - r * .95), y - .006, z + r * 1.02) if upright is None else bevel(box(r * 1.3, .05, r * 1.3), .008, HI(d, 4, 1)).rot("x", lean).move(upright * .96, y + s * g * 1.05, z + r * .75 + s * -g * math.tan(math.radians(-lean)))
    bracket = lambda d: join(*[hold(d, s) for s in (-1, 1)])
    st.both(bracket, "steelring", cage=.007, dens=.6)
    return z


def hose(st, hull, y0, y1, clear, mat="hose", r=.0145, turn=180, wobble=.0):
    """The pipe from the tank to the nozzle, held by clips."""
    ys = np.linspace(y0, y1, 9); pts = [(wobble * math.sin(k * .8), yy, float(hull.R(yy)) + clear(yy)) for k, yy in enumerate(ys)]
    st.both(lambda d: sweep(spline(pts, HI(d, 160, 12)), r, HI(d, 28, 6), up=(1, 0, 0), caps=False).rot("y", turn), mat, cage=.006, dens=.8)
    for yy in (y0 + .02, (y0 + y1) / 2, y1 - .03):
        q = min(range(9), key=lambda k: abs(ys[k] - yy)); p, n = np.array(pts[q]), np.array(pts[min(q + 1, 8)]) - np.array(pts[max(q - 1, 0)]); n = n / np.linalg.norm(n)
        st.both(lambda d: sweep([p - n * .016, p - n * .012, p + n * .012, p + n * .016], np.array([.0155, .021, .021, .0155]) * r / .0145, HI(d, 30, 6), up=(1, 0, 0)).rot("y", turn), "brass", cage=.006, dens=.8)


def rounded_rect(w, h, r, steps):
    return fillet([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], r, steps, closed=True)


def plate(w, h, r, depth, d, bev=.004, cut=None):
    """A rounded plate, fine enough to bend around the body."""
    g = prism(rounded_rect(w, h, r, HI(d, 8, 3)), depth); g = bevel(g, bev, HI(d, 4, 1), 50)
    return _slice(g, HI(d, .008, w / 2.99))


def _slice(g, step):
    """Cuts the plate along x, so that it can bend."""

    from geo import _to_bm, _from_bm, bmesh
    bm = _to_bm(g); lo, hi = g.v[:, 0].min(), g.v[:, 0].max()
    for x in np.arange(lo + step, hi - step * .4, step):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    return _from_bm(bm)


def hatch(st, hull, y, w=.20, h=.25, mat="red", light="amber", turn=180, porthole_r=.034):
    W = hull.wrap(turn); at = lambda g: g.move(0, y, 0).warp(W)
    st.both(lambda d: at(plate(w + .034, h + .034, .052, .018, d).move(0, 0, .006)), "steelring", cage=.008, dens=.9)
    st.both(lambda d: at(plate(w, h, .040, .016, d).move(0, 0, .018)), mat, cage=.008)
    R = float(hull.R(y)); lift = .024
    put = lambda g: g.rot("x", 90).move(0, h * .20, lift)
    pr = [(porthole_r + .014, -.004), (porthole_r + .014, .008), (porthole_r + .008, .012), (porthole_r, .010), (porthole_r - .002, .002)]
    st.both(lambda d: at(put(lathe(fillet(pr, .003, HI(d, 3, 0)), HI(d, 60, 12)))), "steelring", cage=.006, dens=1.0)
    st.both(lambda d: at(put(lathe([(porthole_r, .002), (porthole_r * .7, .007), (0, .010)], HI(d, 50, 10)))), light, cage=.006, dens=1.2)
    # Hinges on the left, a wheel to open it below the light.
    for s in (-1, 1): st.both(lambda d: at(sweep([(-w / 2 - .001, s * h * .27 - .026, .022), (-w / 2 - .001, s * h * .27 + .026, .022)], .011, HI(d, 24, 6), up=(1, 0, 0))), "steelring", cage=.005, dens=.7)
    wh = lambda d: at(join(lathe([(.036 + .007 * math.cos(t), .007 * math.sin(t) + .016) for t in np.linspace(0, -2 * math.pi, HI(d, 14, 5))], HI(d, 50, 12)).rot("x", 90),
                           *[box(.006, .068, .006).rot("z", k * 60).move(0, 0, .014) for k in range(3 if d else 0)], sweep([(0, 0, -.004), (0, 0, .02)], .012, HI(d, 20, 6), up=(1, 0, 0))).move(0, -h * .19, lift))
    st.both(wh, "chrome", cage=.012, dens=.9)
    st.hi(join(*[at(ball(.0055, 10, 6).move(x, yy, .016)) for x in np.linspace(-w * .36, w * .36, 4) for yy in (-h / 2 - .009, h / 2 + .009)]), "steelring")


def ladder(st, hull, y0, y1, rungs, w=.13, off=.030, turn=180, mat="steelleg"):
    W = hull.wrap(turn)
    rail = lambda d: join(*[sweep(fillet([(s * w / 2, y1, -.004), (s * w / 2, y1, off), (s * w / 2, y0, off), (s * w / 2, y0, -.004)], .016, HI(d, 6, 1)), .0085, HI(d, 20, 5), up=(1, 0, 0), caps=False) for s in (-1, 1)]).warp(W)
    st.both(rail, mat, cage=.005, dens=.7)
    st.both(lambda d: join(*[sweep([(-w / 2, y, off), (0, y, off), (w / 2, y, off)], .0085, HI(d, 20, 5), caps=False, up=(0, 1, 0)) for y in np.linspace(y0 + .022, y1 - .03, rungs)]).warp(W), mat, cage=.005, dens=.7)


def surfaces(tint="#a9d8ee"):
    mats.steel("steelring", "#aab0ba", .36, (3, 26, 3)); mats.steel("steelleg", "#b4bac4", .32, (26, 1.4, 26)); mats.steel("chrome", "#dfe4ea", .14, (30, 1, 30))
    mats.steel("brass", "#d9a441", .28, (3, 24, 3), "#7a4d16"); mats.rubber("rubber"); mats.enamel("tankblue", "#3f93c9", deep="#2f78ae")
    mats.plain("tankglass", "#0b2a44", .12, glass=.6, vary=.2)
    w = mats.Surface("water", glow=.55, glass=.6); y = w.axis(1); n = w.noise(26, 3); w.finish(w.mix(w.ramp(n, .35, .7), "#1fb4ec", "#7fe6ff"), .12)
    h = mats.Surface("hose"); wave = h.math("SINE", h.mul(h.axis(1), 700)); h.finish(h.mix(h.ramp(wave, -.4, .8), "#1d5f86", "#4aa6d2"), .5, wave, .5, .004)
    # The bell carries heat colors: straw, purple and blue toward its edge.
    b = mats.Surface("bellsteel", metal=.9); yy = b.axis(1); n = b.noise(14, 4, b.round_y(2, 6)); t = b.add(yy, b.mul(b.sub(n, .5), .05))
    return b, t


def amber(name, center, r, deep="#f29a08", mid="#ffc81a", pale="#fff09a"):
    """Yellow glass with a lamp behind it: pale off-centre glow, deep rim, a faint cabin shape inside."""
    s = mats.Surface(name, glow=.8, glass=1.0)
    d = s.n.new("ShaderNodeVectorMath"); d.operation = "DISTANCE"; s.l.new(s.pos, d.inputs[0]); d.inputs[1].default_value = center
    q = s.math("DIVIDE", d.outputs["Value"], r)
    e = s.n.new("ShaderNodeVectorMath"); e.operation = "DISTANCE"; s.l.new(s.pos, e.inputs[0]); e.inputs[1].default_value = (center[0] - r * .28, center[1] + r * .30, center[2])
    h = s.math("DIVIDE", e.outputs["Value"], r)
    c = s.mix(s.ramp(q, .35, 1.0), mid, deep); c = s.mix(s.ramp(h, .75, .0), c, pale); c = s.mix(s.ramp(q, .84, 1.02), c, "#7a3206")
    # Cabin: seat back and a console, softly out of focus.
    x, y = s.sub(s.axis(0), center[0]), s.sub(s.axis(1), center[1])
    seat = s.mul(s.ramp(s.math("ABSOLUTE", x), r * .36, r * .24), s.ramp(y, -r * .02, -r * .16)); cons = s.ramp(s.add(y, s.mul(s.math("ABSOLUTE", x), -.12)), -r * .50, -r * .60)
    c = s.mix(s.mul(s.big(seat, cons), .42), c, "#a84a08")
    s.finish(c, .07)


# ------------------------------------------------------------------ rocket 5

def rocket5():
    st = Studio("rocket5", 1024, ao=.06, margin=.005)
    H = Hull([(.048, .875), (.100, .80), (.166, .70), (.220, .59), (.255, .485), (.276, .40), (.308, .29), (.350, .15), (.385, .0), (.407, -.15), (.412, -.29), (.404, -.40)])
    b, t = surfaces(); c = b.mix(b.ramp(t, -.62, -.50), "#6f86b8", "#8b6a86"); c = b.mix(b.ramp(t, -.54, -.47), c, "#b08a5a"); c = b.mix(b.ramp(t, -.48, -.42), c, "#4a4d55"); b.finish(c, .34, b.noise(20, 3, b.round_y(20, 1)), .1, .003)
    mats.enamel("cream", "#f7ecd6", deep="#e9d7b6", wear=1.5); mats.enamel("blue", "#7fcdea", deep="#5bb2da", wear=1.9, worn="#9aa3ad"); mats.enamel("red", "#d8322b", deep="#b01f24", worn="#b9b2ab", wear=2.1)
    amber("amber", (0, .15, .39), .155); amber("smallamber", (0, -.05, -.42), .036); mats.plain("ember", "#ff9a3c", .4, glow=1.0, vary=.1, shade=False)
    # Skin
    st.both(lambda d: skin(H, .500, .868, d, rings=(.815,), lines=((60, .5, .80), (-60, .5, .80), (180, .5, .80)), n_lo=26, m_lo=5), "blue", cage=.012)
    st.both(lambda d: skin(H, -.398, .385, d, rings=(-.215,), lines=((90, -.4, .37), (-90, -.4, .37), (35, -.4, -.215), (-35, -.4, -.215)), n_lo=34, m_lo=6), "cream", cage=.016)
    band = [(H.R(.375) - .004, .372), (.306, .378), (.316, .394), (.308, .486), (.294, .504), (H.R(.50) - .004, .507)]
    st.both(lambda d: ring_y(band, d, 320, 32, .012), "red", cage=.012)
    for yy, r in ((.371, .298), (.508, .272)): st.both(lambda d: ring_y([(r - .02, yy - .007), (r + .004, yy - .007), (r + .004, yy + .007), (r - .02, yy + .007)], d, 260, 28, .003), "steelring", cage=.006, dens=.6)
    st.hi(around(18, lathe([(0, .008), (.008, .008), (.012, .004), (.012, -.006)], 24).rot("x", 90).move(0, .440, .306), 10), "steelring")
    st.hi(rivets(H, [(a, -.206) for a in range(0, 360, 10)] + [(a, -.224) for a in range(5, 365, 10)] + [(s * 90 + o, y) for s in (-1, 1) for o in (-2, 2) for y in np.arange(-.36, .36, .045) if abs(y + .215) > .02]), "cream")
    st.hi(rivets(H, [(a, .807) for a in range(0, 360, 24)] + [(a + o, y) for a in (60, -60) for o in (-3, 3) for y in np.arange(.54, .79, .05)]), "blue")
    # Front
    porthole(st, H, .150, .150, 0, "amber", bolts=12, out=.040)
    # Back
    tank(st, H, .235); hose(st, H, .262, .846, lambda y: .018 + .036 * float(smoothstep(.33, .372, y) * (1 - smoothstep(.505, .56, y))) + .042 * float(1 - smoothstep(.262, .30, y)))
    hatch(st, H, -.065, .205, .275, "red", "smallamber"); ladder(st, H, -.425, -.225, 3)
    # Legs and engine
    A = (0, 120, 240)
    fins(st, "blue", [(.34, .06), (.425, -.06), (.500, -.19), (.565, -.33), (.580, -.395)], [(.34, -.385), (.43, -.405), (.50, -.435), (.555, -.482), (.576, -.515)], A, trim="steelring", root=.034, edge=.011)
    legs(st, .540, -.420, .680, A); engine(st, H, -.40); nozzle(st, .872)
    st.checks = [(180, 12), (150, 25), (0, 6), (35, 10), (90, 0), (205, -35)]
    return st


# ------------------------------------------------------------------ rockets 1 to 4: the same family, other outlines and backs

def collar(st, H, y0, y1, out, mat, trim="steelring", bolts=18, nl=30):
    """A band that stands out from the skin, with a steel line above and below."""
    r0, r1 = float(H.R(y0)), float(H.R(y1)); k = min(.014, (y1 - y0) * .2)
    pr = [(r0 - .004, y0 - .003), (r0 + out, y0 + .002), (r0 + out + .008, y0 + k), (r1 + out + .004, y1 - k), (r1 + out - .008, y1 - .002), (r1 - .004, y1 + .003)]
    st.both(lambda d: ring_y(pr, d, 320, nl, .010), mat, cage=.012)
    for yy, r in ((y0 - .003, r0 + out - .004), (y1 + .004, r1 + out - .014)): st.both(lambda d: ring_y([(r - .02, yy - .006), (r + .004, yy - .006), (r + .004, yy + .006), (r - .02, yy + .006)], d, 260, nl - 4, .003), trim, cage=.006, dens=.6)
    if bolts: m = (y0 + y1) / 2; r = float(H.R(m)) + out + .004; st.hi(around(bolts, lathe([(0, .008), (.008, .008), (.012, .004), (.012, -.006)], 20).rot("x", 90).move(0, m, r), 10), trim)


def tall_window(st, H, y, w, h, turn=0, glass="amberwarm", ring="steelring"):
    """The upright window of rockets 1 and 2: a rounded slot in a thick frame."""
    W = H.wrap(turn); at = lambda g: g.move(0, y, 0).warp(W); fr = .040
    st.both(lambda d: at(plate(w + 2 * fr, h + 2 * fr, w * .42, .034, d, .010).move(0, 0, .012)), ring, cage=.012, dens=1.0)
    st.both(lambda d: at(plate(w, h, w * .34, .020, d, .007).move(0, 0, .026)), glass, cage=.010, dens=1.2)
    st.hi(join(*[at(ball(.0075, 12, 8).move(x, yy, .029)) for x in (-w / 2 - fr * .5, w / 2 + fr * .5) for yy in np.linspace(-h * .36, h * .36, 4)]), ring)


def slot_glass(name, y, h):
    s = mats.Surface(name, glow=.8, glass=1.0); t = s.math("DIVIDE", s.sub(s.axis(1), y - h / 2), h); x = s.math("ABSOLUTE", s.axis(0)); n = s.noise(5, 2)
    c = s.mix(s.ramp(s.add(t, s.mul(s.sub(n, .5), .2)), .05, .85), "#f07a10", "#ffb62e"); c = s.mix(s.mul(s.ramp(t, .45, .8), s.ramp(x, .05, .0)), c, "#ffe08a"); c = s.mix(s.ramp(s.math("ABSOLUTE", s.sub(t, .30)), .035, .02), c, "#9a3f06"); s.finish(c, .08)


def star_plate(st, H, y, r, turn, mat, rim="brass"):
    """The red star of rocket 4, a thick enamel badge."""
    W = H.wrap(turn); at = lambda g: g.move(0, y, 0).warp(W); pts = lambda q: [(math.sin(k * math.pi / 5) * (q if k % 2 == 0 else q * .50), math.cos(k * math.pi / 5) * (q if k % 2 == 0 else q * .50)) for k in range(10)][::-1]
    form = lambda q, t, b: (lambda d: at(_slice(bevel(prism(fillet(pts(q), q * .10, HI(d, 6, 1), closed=True), t), b, HI(d, 4, 1), 50), HI(d, .012, q * .5))))
    st.both(lambda d: form(r * 1.13, .022, .006)(d).copy(), rim, cage=.012, dens=.8); st.both(lambda d: at(_slice(bevel(prism(fillet(pts(r), r * .10, HI(d, 6, 1), closed=True), .024), .008, HI(d, 4, 1), 50).move(0, 0, .010), HI(d, .012, r * .5))), mat, cage=.012, dens=1.0)


def common(bells=(-.62, -.42)):
    b, t = surfaces(); c = b.mix(b.ramp(t, -.62, -.50), "#6f86b8", "#8b6a86"); c = b.mix(b.ramp(t, -.54, -.47), c, "#b08a5a"); c = b.mix(b.ramp(t, -.48, -.42), c, "#4a4d55"); b.finish(c, .34, b.noise(20, 3, b.round_y(20, 1)), .1, .003)
    mats.plain("ember", "#ff9a3c", .4, glow=1.0, vary=.1, shade=False)
    mats.enamel("pink", "#f26ab4", deep="#d8479a", wear=1.6, worn="#b9b2b8"); mats.enamel("wine", "#a81f3c", deep="#7c1530", wear=1.9, worn="#b0a4a6"); mats.enamel("yellow", "#ffc62a", deep="#eda214", wear=1.7, worn="#a8a39a"); mats.enamel("red", "#dc322c", deep="#b01f24", wear=1.9, worn="#b9b2ab")


def rocket1():
    """The pointed cone. Tall slot window, two standing tanks on the back, wide yellow skirt, long swept fins."""
    st = Studio("rocket1", 1024, ao=.06, margin=.005); common()
    H = Hull([(.048, .875), (.082, .80), (.126, .68), (.170, .55), (.214, .41), (.254, .27), (.292, .12), (.330, -.04), (.372, -.20), (.418, -.33), (.436, -.40)])
    slot_glass("amberwarm", .19, .26); amber("smallamber", (0, -.245, -.41), .036)
    st.both(lambda d: skin(H, .005, .868, d, rings=(.80, .46), lines=((90, .02, .46), (-90, .02, .46)), n_lo=30, m_lo=7), "pink", cage=.014)
    collar(st, H, -.125, -.005, .024, "wine"); st.both(lambda d: skin(H, -.398, -.135, d, rings=(-.36,), lines=((45, -.36, -.13), (-45, -.36, -.13), (135, -.36, -.13), (-135, -.36, -.13)), n_lo=34, m_lo=3), "yellow", cage=.014)
    st.hi(rivets(H, [(a, -.35) for a in range(0, 360, 12)] + [(a, .475) for a in range(0, 360, 15)] + [(s * 90 + o, y) for s in (-1, 1) for o in (-2.5, 2.5) for y in np.arange(.04, .45, .05)]), "pink")
    tall_window(st, H, .19, .13, .26)
    tank(st, H, .20, .34, .052, "tankblue", upright=.075); tank(st, H, .20, .34, .052, "tankblue", upright=-.075, bone="water2")
    hose(st, H, .37, .846, lambda y: .018 + .034 * float(1 - smoothstep(.37, .43, y)))
    st.both(lambda d: sweep(spline([(-.075, .355, -float(H.R(.36)) - .040), (0, .395, -float(H.R(.39)) - .045), (.075, .355, -float(H.R(.36)) - .040)], HI(d, 40, 6)), .014, HI(d, 20, 6)), "brass", cage=.008, dens=.8)
    hatch(st, H, -.262, .17, .185, "pink", "smallamber", porthole_r=.028)
    A = (0, 120, 240); fins(st, "wine", [(.30, .0), (.42, -.16), (.52, -.30), (.60, -.43), (.618, -.49)], [(.36, -.375), (.45, -.40), (.53, -.44), (.595, -.52), (.612, -.56)], A, trim="steelring", root=.030, edge=.011)
    legs(st, .570, -.455, .690, A); engine(st, H, -.40); nozzle(st, .872); return st


def rocket2():
    """The dart. A long dark nose, a waist with a yellow ring, a round pink base. One standing tank, small blade fins."""
    st = Studio("rocket2", 1024, ao=.06, margin=.005); common()
    H = Hull([(.048, .875), (.088, .80), (.134, .68), (.172, .54), (.198, .40), (.214, .27), (.226, .16), (.262, .07), (.322, -.04), (.366, -.16), (.376, -.27), (.352, -.36), (.330, -.40)])
    slot_glass("amberwarm", .40, .19); amber("smallamber", (0, .02, -.30), .034)
    st.both(lambda d: skin(H, .245, .868, d, rings=(.80, .52), lines=((60, .25, .52), (-60, .25, .52), (180, .25, .52)), n_lo=26, m_lo=6), "wine", cage=.012)
    collar(st, H, .125, .235, .032, "yellow", nl=28); st.both(lambda d: skin(H, -.398, .118, d, rings=(-.30,), lines=((90, -.30, .11), (-90, -.30, .11)), n_lo=34, m_lo=8), "pink", cage=.016)
    st.hi(rivets(H, [(a, -.29) for a in range(0, 360, 12)] + [(a, .535) for a in range(0, 360, 20)] + [(s * 90 + o, y) for s in (-1, 1) for o in (-2.5, 2.5) for y in np.arange(-.26, .10, .05)]), "pink")
    tall_window(st, H, .40, .115, .19)
    tank(st, H, .40, .40, .066, "tankblue", upright=0.0); hose(st, H, .60, .846, lambda y: .018 + .040 * float(1 - smoothstep(.60, .66, y)))
    hatch(st, H, -.12, .19, .24, "yellow", "smallamber")
    A = (0, 120, 240); fins(st, "yellow", [(.30, -.09), (.41, -.17), (.48, -.27), (.52, -.38), (.525, -.42)], [(.28, -.36), (.38, -.385), (.45, -.42), (.50, -.465), (.515, -.49)], A, trim="steelring", root=.026)
    legs(st, .490, -.415, .670, A); engine(st, H, -.40); nozzle(st, .872); return st


def rocket3():
    """The beehive. Five swelling rings in red and yellow, a drum tank with a red lid, a long ladder, short thick fins."""
    st = Studio("rocket3", 1024, ao=.06, margin=.005); common(); amber("amber", (0, .10, .37), .105); amber("smallamber", (0, -.13, -.44), .034)
    base = Hull([(.048, .875), (.120, .81), (.196, .70), (.246, .58), (.280, .45), (.310, .30), (.338, .14), (.366, -.03), (.390, -.20), (.396, -.32), (.380, -.40)])
    cuts = [-.40, -.205, -.02, .165, .345, .868]; pts = []
    for y0, y1 in zip(cuts, cuts[1:]):
        for t in np.linspace(0, 1, 33)[:-1] if y1 != cuts[-1] else np.linspace(0, 1, 60): pts.append((y0 + (y1 - y0) * t, float(base.R(y0 + (y1 - y0) * t)) + .034 * (4 * t * (1 - t)) ** .6 * (1 if y1 != cuts[-1] else .4)))
    H = Hull([(r, y) for y, r in pts]); H.y, H.r = np.array([p[0] for p in pts]), np.array([p[1] for p in pts]); H.top, H.bottom = H.y[-1], H.y[0]
    for i, (y0, y1) in enumerate(zip(cuts, cuts[1:])):
        last = i == 4; st.both(lambda d: skin(H, y0 + .004, y1 - .004 if not last else y1, d, rings=(.80,) if last else (), n_lo=27, m_lo=5 if last else 4), "red" if i % 2 == 0 else "yellow", cage=.014)
        if i: st.both(lambda d: ring_y([(float(base.R(y0)) - .02, y0 - .008), (float(base.R(y0)) + .012, y0 - .008), (float(base.R(y0)) + .012, y0 + .008), (float(base.R(y0)) - .02, y0 + .008)], d, 240, 22, .004), "steelring", cage=.008, dens=.6)
        st.hi(rivets(H, [(a + i * 5, y0 + .022) for a in range(0, 360, 12)]), "steelring")
    porthole(st, H, .075, .105, 0, "amber", bolts=8, out=.036, n_lo=24)
    tank(st, H, .262, .34, .078, "red"); hose(st, H, .300, .846, lambda y: .018 + .055 * float(1 - smoothstep(.30, .36, y)))
    hatch(st, H, -.112, .18, .17, "red", "smallamber"); ladder(st, H, -.425, -.215, 3, off=.05)
    A = (0, 120, 240); fins(st, "yellow", [(.36, -.06), (.46, -.13), (.54, -.24), (.57, -.36), (.565, -.42)], [(.34, -.37), (.43, -.395), (.50, -.43), (.545, -.47), (.555, -.49)], A, trim="steelring", root=.044, edge=.016)
    legs(st, .520, -.420, .670, A, thick=1.1); engine(st, H, -.40); nozzle(st, .872); return st


def rocket4():
    """The barrel. Slim, a round yellow head, a red star in front and behind, cross fins, tank low on the back."""
    st = Studio("rocket4", 1024, ao=.06, margin=.005); common(); amber("smallamber", (0, .53, .27), .072)
    H = Hull([(.048, .875), (.150, .845), (.222, .78), (.264, .68), (.284, .56), (.294, .40), (.304, .20), (.314, 0), (.324, -.18), (.332, -.32), (.334, -.40)])
    st.both(lambda d: skin(H, -.215, .868, d, rings=(.70, .40), lines=((90, -.21, .70), (-90, -.21, .70)), n_lo=32, m_lo=11), "yellow", cage=.014)
    collar(st, H, -.300, -.222, .018, "red"); st.both(lambda d: skin(H, -.398, -.308, d, n_lo=32, m_lo=1), "yellow", cage=.012)
    st.hi(rivets(H, [(a, .712) for a in range(0, 360, 15)] + [(a, .388) for a in range(0, 360, 12)] + [(s * 90 + o, y) for s in (-1, 1) for o in (-3, 3) for y in np.arange(-.18, .38, .05)]), "yellow")
    star_plate(st, H, .175, .185, 0, "red"); star_plate(st, H, .205, .165, 180, "red")
    porthole(st, H, .530, .070, 0, "smallamber", bolts=8, out=.028, n_lo=20)
    tank(st, H, -.075, .34, .064, "tankblue"); hose(st, H, .46, .846, lambda y: .018)
    st.both(lambda d: sweep(spline([(.148, -.035, -.385), (.158, .03, -.355), (.180, .12, -.282), (.160, .30, -.278), (.06, .43, -.318), (0, .48, -.308)], HI(d, 60, 9)), .0145, HI(d, 24, 6), up=(1, 0, 0), caps=False), "hose", cage=.006, dens=.8)
    A = (0, 120, 240); fins(st, "red", [(.26, -.06), (.37, -.14), (.46, -.24), (.53, -.35), (.545, -.41)], [(.28, -.385), (.36, -.395), (.44, -.42), (.51, -.465), (.535, -.50)], A, trim="brass", root=.028)
    legs(st, .505, -.420, .660, A); engine(st, H, -.40); nozzle(st, .872); return st


BUILD = {1: rocket1, 2: rocket2, 3: rocket3, 4: rocket4, 5: rocket5}


if __name__ == "__main__":
    st = BUILD[N](); say(st.triangles()); st.heavy(); f = f"{OUT}/rocket{N}"
    V = [(180, 12), (0, 6), (90, 0), (212, 22), (150, -38), (180, 5, (0, .0, -.3), .95), (0, 5, (0, .2, .3), .95), (200, -50, (0, -.5, 0), 1.3)]
    if "clay" in DO: st.picture(f + "-clay.png", V, clay=True, samples=24, span=2.15)
    if "color" in DO: st.picture(f + "-color.png", V, samples=48, span=2.15)
    if "bake" in DO: st.bake()
    if "bake" in DO or "mesh" in DO: st.write()
