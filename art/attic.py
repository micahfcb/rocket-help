"""Inside the tall house on the orange planet: a doll's house with cut walls, a stairwell without end, and an attic full of old toys.
    python art/attic.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]
Helpers come from art/orange.py. The pack is loaded instead of the pack of the city.

Checklist, written before the first shape
 1. It is a doll's house: every wall ends in a clean cut that shows brick, wood and plaster, like a cake.
 2. The way up is one sign: the stair goes left, right, left, and each floor has another wallpaper color (tint of a copy).
 3. The front stays open. Nothing stands nearer than 2 m to the path of the rocket.
 4. Warm lamps on the walls, blue night in the windows: the same story as outside.
 5. The attic is wide after the narrow stair: a tent of old rafters with one round window and the moon behind it.
 6. The toys were loved: a patch on the bear, worn paint on the horse, one block with a tooth mark. Each reads as a black shape.
 7. Toys are large, because this is the house of dolls.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from studio import Studio, say
import mats
import orange as city
from orange import DO, HI, LIGHTS, ONLY, OUT, PAINT, alone, count, flat_sides, fbm, lit
from village import _fine, _flat, arch, frame_ring, no_floor, rect, soft_box

W, H, BACK, FRONT, T = 5.5, 5.5, -3.4, 1.0, .40          # half width, height of a floor, back wall, cut in front, thickness of a wall


def quad(a, b, c, d, toward):
    g = Geo([a, b, c, d], [(0, 1, 2, 3)], []); return g if normals(g)[0] @ np.array(toward, float) > 0 else g.flip()


def slab(st, corners, toward, mat, cage=.10, dens=.6, step=.10, bump=0.0):
    """A flat wall: two triangles in the light form."""
    g = quad(*corners, toward); h = _fine(g, step); st.hi(push(h, fbm(h.v, 1.3, 3, 2) * bump) if bump else h, mat); st.lo(g, mat, cage=cage, dens=dens)


def cut(st, x0, x1, y0, y1, z, upright=True, dens=.6):
    """A cut wall, seen from the front: bricks between two layers of plaster, or beams between boards."""
    slab(st, ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)), (0, 0, 1), "plastercut", cage=.06, dens=dens); q = np.random.RandomState(int(abs(x0) * 10 + abs(y0) * 7)); out = []; t = .07
    if upright:
        n = max(1, round((y1 - y0) / .22)); out = [soft_box((x1 - x0) - 2 * t, (y1 - y0) / n * .84, .10, .015, True, 3, .05, .008, i).scale(1, 1, q.uniform(.7, 1.1)).move((x0 + x1) / 2, y0 + (y1 - y0) * (i + .5) / n, z - .02) for i in range(n)]; st.hi(join(*out), "brick")
    else:
        n = max(1, round((x1 - x0) / .62)); out = [soft_box(.20, (y1 - y0) - .13, .10, .015, True, 3, .05, .008, i).move(x0 + (x1 - x0) * (i + .5) / n, (y0 + y1) / 2 - .02, z - .01) for i in range(n)] + [soft_box(x1 - x0, .06, .12, .01, True, 3, .08, .006).move((x0 + x1) / 2, y1 - .02, z)]; st.hi(join(*out[:-1]), "beam"); st.hi(out[-1], "boards")


def lamp(st, put, x, y, wall):
    """A lamp on the wall with a cloth shade."""
    p = lambda g: put(g.move(x, y, 0)); lit(wall, put(Geo([(x, y + .10, .05)], [], [])).v[0], 1.05)
    st.both(lambda d: p(lathe([(.24, .0), (.13, .34)] if not d else [(.24, 0), (.20, .12), (.13, .34)], HI(d, 48, 8)).move(0, 0, .30)), "shade", cage=.03, dens=1.0); st.both(lambda d: p(ball(.085, HI(d, 24, 6), HI(d, 14, 4)).move(0, .03, .30)), "bulb", cage=.02, dens=.8); st.both(lambda d: p(sweep([(0, -.16, .02), (0, -.20, .20), (0, -.02, .30)] if not d else spline([(0, -.16, .0), (0, -.22, .14), (0, -.16, .28), (0, .0, .30)], 24), .026, HI(d, 12, 4), up=(1, 0, 0), caps=False)), "brass", cage=.02, dens=.7); st.hi(p(lathe([(.12, 0), (.10, .04), (0, .05)], 30).rot("x", 90).move(0, -.16, 0)), "brass")


def night(st, put, w, h, wall, top="arch"):
    """A window with the blue night behind it."""
    o = lambda d: arch(w, h, HI(d, 30, 6)) if top == "arch" else [(math.sin(-a) * w / 2, h / 2 - math.cos(a) * h / 2) for a in np.arange(HI(d, 50, 14)) / HI(d, 50, 14) * -TAU]
    st.hi(put(prism(o(True), .01).move(0, 0, .015)), "night"); st.lo(put(_flat(o(False), .035)), "night", cage=.04, dens=.8); st.both(lambda d: put(frame_ring(o(d), .12, .12, -.02, d, .015)), "wood", cage=.03, dens=.7)
    st.hi(put(join(bevel(box(.05, h, .05).move(0, h / 2, .045), .008, 2), *[bevel(box(w, .05, .05).move(0, h * k, .045), .008, 2) for k in (.36, .68)])), "wood"); q = np.random.RandomState(int(w * 100)); st.hi(put(join(*[ico(q.uniform(.010, .022), 1).scale(1, 1, .3).move(q.uniform(-.4, .4) * w, q.uniform(.1, .85) * h, .024) for _ in range(16)])), "star"); st.hi(put(ball(.17, 30, 14).scale(1, 1, .05).move(w * .22, h * .70, .022)), "star")


FACES = {"cat": [(-.5, -.6), (.5, -.6), (.46, -.1), (.30, .1), (.36, .28), (.34, .62), (.16, .46), (-.16, .46), (-.34, .62), (-.36, .28), (-.30, .1), (-.46, -.1)], "duke": [(-.55, -.6), (.55, -.6), (.40, -.22), (.14, -.12), (.20, .06), (.22, .22), (.38, .24), (.38, .30), (.21, .32), (.20, .66), (-.20, .66), (-.21, .32), (-.38, .30), (-.38, .24), (-.22, .22), (-.20, .06), (-.14, -.12), (-.40, -.22)],
         "ship": [(-.5, -.25), (-.36, -.48), (.36, -.48), (.52, -.22), (.06, -.22), (.06, -.12), (.44, -.12), (.06, .56), (.0, .60), (-.02, -.12), (-.34, -.12), (-.03, .40), (-.03, -.22)]}


def painting(st, put, w, h, who):
    """A picture in a gold frame, all in relief."""
    st.hi(put(frame_ring([(x, y - h / 2) for x, y in rect(w, h)], .09, .07, -.02, True, .02)), "gold"); st.hi(put(box(w, h, .02).move(0, 0, .015)), "canvas"); k = min(w, h) * .74; st.hi(put(prism((np.array(FACES[who]) * k).tolist(), .012).move(0, 0, .028)), "shadow")


def storey(st, k):
    """One floor of the stairwell, 5.5 m high and 11 m wide. k 0: the stair goes up to the right, 1: up to the left. Put them on top of each other in turn."""
    s = 1 if k == 0 else -1; wall = f"paper{k}"; back = lambda g: g.move(0, 0, BACK); left = lambda g: g.rot("y", 90).move(-W, 0, 0); right = lambda g: g.rot("y", -90).move(W, 0, 0)
    slab(st, ((-W, 0, BACK), (W, 0, BACK), (W, H, BACK), (-W, H, BACK)), (0, 0, 1), wall, cage=.16, dens=.62, bump=.02)
    for x in (-W, W): slab(st, ((x, 0, BACK), (x, 0, FRONT), (x, H, FRONT), (x, H, BACK)), (-x, 0, 0), wall, cage=.16, dens=.55, bump=.02); cut(st, *sorted((x, x + math.copysign(T, x))), 0, H, FRONT)
    # Panels at the foot, a rail, and a dark line where the next floor begins.
    def trims(put, a, b):
        L = b - a; m = (a + b) / 2; n = max(1, round(L / .55)); st.hi(put(join(soft_box(L, .16, .07, .02, True, 3, .08, .006).move(m, .08, .03), soft_box(L, .07, .09, .02, True, 3, .08, .006).move(m, 1.02, .04), soft_box(L, .10, .10, .02, True, 3, .08, .006).move(m, H - .06, .04), *[bevel(box(L / n - .10, .66, .05), .02, 3).move(a + L * (i + .5) / n, .56, .01) for i in range(n)], box(L, .92, .02).move(m, .54, .005))), "panel")
    trims(back, -W, W); trims(left, -FRONT, -BACK); trims(right, BACK, FRONT)
    # The landing where this stair begins.
    a, b, z1, th = sorted((-s * W, -s * 3.35)) + [-1.85, .30]; slab(st, ((a, .02, BACK), (b, .02, BACK), (b, .02, z1), (a, .02, z1)), (0, 1, 0), "boards", cage=.05, dens=.6); st.hi(join(*[soft_box((b - a), .05, .20, .012, True, 3, .06, .006, i).move((a + b) / 2, .0, BACK + .11 + .218 * i) for i in range(7)]), "boards"); cut(st, a, b, -th, .02, z1, False); slab(st, ((a, -th, BACK), (b, -th, BACK), (b, -th, z1), (a, -th, z1)), (0, -1, 0), "plastercut", dens=.35); e = b if s > 0 else a; slab(st, ((e, -th, BACK), (e, .02, BACK), (e, .02, z1), (e, -th, z1)), (s, 0, 0), "beam", dens=.4)
    # The stair: 14 steps against the back wall.
    N, run, deep = 14, 6.7, 1.40; o = [(0, 0)] + [q for i in range(N) for q in ((run * i / N, H * (i + 1) / N), (run * (i + 1) / N, H * (i + 1) / N))] + [(run, H - .38), (.38, 0)]
    put = lambda g: (g if s > 0 else g.rot("y", 180)).move(-s * 3.35, 0, BACK + deep / 2 + .02); g = prism(o[::-1], deep); front = 1 if s > 0 else 0
    st.lo(put(flat_sides(Geo(g.v, [q for i, q in enumerate(g.f) if i != 1 - front], []))), "wood", cage=.07, dens=.62); st.hi(put(_fine(prism(o[::-1], deep - .06), .09)), "wood"); st.hi(put(join(*[soft_box(run / N + .06, .06, deep + .02, .015, True, 3, .07, .006, i).move(run * (i + .5) / N, H * (i + 1) / N - .03, 0) for i in range(N)])), "wood"); st.hi(put(join(*[soft_box(run / N * .96, .012, deep * .56, .005, True, 3, .06, .004, i).move(run * (i + .5) / N, H * (i + 1) / N + .004, 0) for i in range(N)], *[soft_box(.012, H / N * .98, deep * .56, .005, True, 3, .06, .004, i).move(run * i / N - .004, H * (i + .5) / N, 0) for i in range(N)])), "runner")
    zf = (deep / 2 - .06) * s; P = lambda i: np.array([run * (i + .5) / N, H * (i + 1) / N, zf])
    for i in range(0, N, 2): p_ = P(i); st.both(lambda d: put(lathe([(.055, -.02), (.055, .92)] if not d else fillet([(.06, -.02), (.06, .12), (.035, .18), (.055, .46), (.035, .74), (.055, .92)], .02, 4), HI(d, 20, 4)).move(*p_)), "wood", cage=.03, dens=.55)
    line = [P(0) + [-.35, .80, 0], P(0) + [0, .95, 0], P(N - 1) + [0, .95, 0], P(N - 1) + [.30, 1.0, 0]]; st.both(lambda d: put(sweep(line if not d else spline(line, 40), .075, HI(d, 20, 5), up=(0, 0, 1))), "rail", cage=.025, dens=.7); st.both(lambda d: put(lathe([(.11, 0), (.11, 1.0), (.0, 1.05)] if not d else fillet([(.12, 0), (.12, .20), (.08, .26), (.10, .80), (.12, .86), (.12, 1.0), (0, 1.02)], .02, 4), HI(d, 30, 6)).move(*(P(0) + [-.42, -.38, 0]))), "rail", cage=.03, dens=.7); st.both(lambda d: put(ball(.15, HI(d, 30, 8), HI(d, 18, 5)).move(*(P(0) + [-.42, .76, 0]))), "gold", cage=.02, dens=.8)
    # What hangs on the walls. The stair cuts the back wall from one corner to the other.
    b_ = lambda x, y: (lambda g: g.move(x * s, y, BACK + .01))
    if k == 0: night(st, b_(-1.9, 2.75), 1.5, 1.95, wall); painting(st, b_(-4.35, 3.35), .95, 1.25, "duke"); painting(st, b_(2.7, 1.75), 1.25, .90, "ship"); painting(st, b_(4.45, 2.6), .70, .90, "cat"); lamp(st, b_(0, 0), -3.35, 2.75, wall); lamp(st, b_(0, 0), 3.65, 1.65 + .9, wall)
    else: night(st, b_(-1.75, 3.0), 1.7, 1.7, wall, "round"); painting(st, b_(-4.3, 3.3), 1.0, 1.3, "cat"); painting(st, b_(2.6, 1.85), .85, 1.10, "duke"); painting(st, b_(4.45, 2.4), .9, .7, "ship"); lamp(st, b_(0, 0), -3.30, 2.7, wall); lamp(st, b_(0, 0), 3.55, 2.55, wall)
    d_ = (left if s > 0 else right); m = (lambda g: d_(g.move(2.35 if s > 0 else -2.35, .02, .01))); st.hi(m(frame_ring(rect(1.0, 2.15), .11, .09, -.02, True, .02)), "wood"); st.hi(m(join(*[bevel(box(w_, h_, .06), .025, 3).move(x, y, .02) for x in (-.24, .24) for y, w_, h_ in ((.55, .40, .80), (1.55, .40, .95))], box(1.0, 2.15, .03).move(0, 1.07, .0))), "door"); st.hi(m(ball(.05, 20, 12).move(.40 if s > 0 else -.40, 1.02, .09)), "gold")


AW, AK, AP, AD = 13.0, 2.2, 13.2, 3.0          # attic: half width, height of the low wall, height of the ridge, depth of one bay


def attic_floor(st):
    """A piece of floor, 5.2 by 3 m. Five make a bay. Leave some out, and there is a hole with a clean cut around it."""
    X, Z = AW / 5, AD / 2; g = box(2 * X, .34, 2 * Z).move(0, -.17, 0); st.lo(flat_sides(g), "boards", cage=.07, dens=.62); n = 7
    st.hi(join(*[soft_box(2 * X, .07, 2 * Z / n - .03, .014, True, 3, .12, .010, i).move(0, -.035, -Z + 2 * Z / n * (i + .5)) for i in range(n)]), "boards"); st.hi(_fine(box(2 * X - .02, .04, 2 * Z - .02).move(0, -.32, 0), .2), "plastercut"); st.hi(box(2 * X - .08, .28, 2 * Z - .08).move(0, -.19, 0), "plastercut")
    st.hi(join(*[soft_box(.20, .22, 2 * Z, .015, True, 3, .10, .008).move(x, -.19, 0) for x in np.linspace(-X + .35, X - .35, 6)], *[soft_box(.10, .22, .30, .015, True, 3, .06, .008).move(s_ * (X - .05), -.19, z) for s_ in (-1, 1) for z in np.linspace(-Z + .35, Z - .35, 4)]), "beam")


def attic_bay(st):
    """One bay of the attic, 26 m wide, 13 m tall, 3 m deep (z -1.5 to 1.5), without the floor. Put as many behind each other as the place needs."""
    z0, z1 = -AD / 2, AD / 2
    slope = math.hypot(AW, AP - AK)
    for s in (-1, 1):
        slab(st, ((s * AW, 0, z0), (s * AW, 0, z1), (s * AW, AK, z1), (s * AW, AK, z0)), (-s, 0, 0), "plank", cage=.10, dens=.40); slab(st, ((s * AW, AK, z0), (s * AW, AK, z1), (0, AP, z1), (0, AP, z0)), (-s * .6, -1, 0), "plank", cage=.12, dens=.34, step=.2); n = 18; u = np.array([-s * AW, AP - AK, 0]) / slope; ang = math.degrees(math.atan2(u[1], u[0]))
        st.hi(join(*[soft_box(slope / n - .06, .08, AD - .01, .015, True, 3, .15, .015, i).rot("z", ang).move(*(np.array([s * AW, AK, 0]) + u * slope * (i + .5) / n)) for i in range(n)]), "plank")
        a, b = np.array([s * (AW - .1), AK - .4, 0]), np.array([s * .1, AP - .35, 0]); inn = np.array([u[1] * s * -1, -abs(u[0]), 0]) * .22; st.both(lambda d: _beam4(a + inn, b + inn, .20, d), "beam", cage=.05, dens=.55); c, e = np.array([s * (AW - .35), 0, 0]), np.array([s * (AW - .35), AK + .4, 0]); st.both(lambda d: _beam4(c, e, .20, d), "beam", cage=.05, dens=.5); a2, b2 = np.array([s * (AW - .5), .9, 0]), np.array([s * (AW - 3.2), 4.4, 0]); st.both(lambda d: _beam4(a2, b2, .13, d), "beam", cage=.05, dens=.5)
    st.both(lambda d: _beam4(np.array([-5.4, 8.75, 0]), np.array([5.4, 8.75, 0]), .20, d), "beam", cage=.05, dens=.55)


def _beam4(a, b, r, d):
    g = sweep([a, b] if not d else [a + (b - a) * t for t in np.linspace(0, 1, 30)], r * 1.35, 4, up=(1, 1, .0) if abs((b - a)[0]) > .1 and abs((b - a)[1]) > .1 else (.7, .7, .7), caps=False); v = b - a; n = np.cross(v, [0, 0, 1.]); n /= np.linalg.norm(n)
    c = np.array([n * r + np.array([0, 0, r]), n * r - np.array([0, 0, r]), -n * r - np.array([0, 0, r]), -n * r + np.array([0, 0, r])]); m = 30 if d else 2; T_ = np.linspace(0, 1, m); g = Geo([a + v * t + q for t in T_ for q in c], [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for i in range(m - 1) for j in range(4)], []); mid = normals(g)[0] @ (c[0] + c[1]); g = g if mid != 0 else g
    f0 = g.f[0]; nn = np.cross(g.v[f0[1]] - g.v[f0[0]], g.v[f0[2]] - g.v[f0[0]]); g = g if nn @ (c[0] + c[1]) > 0 else g.flip()
    return flat_sides(g) if not d else (lambda h: push(h, fbm(h.v, 1.5, 3, 2) * .05))(_fine(g, .10))


def attic_wall(st):
    """The end wall of the attic, with the round window and the moon. The wall lies at z = 0 and looks to +z."""
    o = [(-AW, 0), (AW, 0), (AW, AK), (0, AP), (-AW, AK)]; st.lo(_flat(o, 0), "plank", cage=.14, dens=.36); q = np.random.RandomState(3); out = []
    n = 30
    for i in range(n): x = -AW + 2 * AW * (i + .5) / n; top = AP - (AP - AK) * abs(x) / AW; out.append(soft_box(2 * AW / n - .08, top, .10, .015, True, 3, .25, .015, i).move(x, top / 2, -.05 + q.uniform(-.01, .01)))
    st.hi(join(*out), "plank"); st.hi(_flat(o, -.075), "shadow"); put = lambda g: g.move(0, 5.1, .02); r = 2.1; ring = lambda d: [(math.sin(-a) * r, r - math.cos(a) * r) for a in np.arange(HI(d, 90, 20)) / HI(d, 90, 20) * -TAU]
    st.hi(put(prism(ring(True), .02).move(0, 0, .05)), "night"); st.lo(put(_flat(ring(False), .10)), "night", cage=.12, dens=.75); st.both(lambda d: put(frame_ring(ring(d), .30, .30, -.05, d, .04)), "wood", cage=.05, dens=.55); st.hi(put(join(bevel(box(.12, 2 * r, .10).move(0, r, .10), .02, 2), bevel(box(2 * r, .12, .10).move(0, r, .10), .02, 2))), "wood"); st.hi(put(ball(.80, 60, 30).scale(1, 1, .02).move(.72, r + .55, .07)), "star"); st.hi(put(join(*[ico(q.uniform(.02, .05), 1).scale(1, 1, .3).move(q.uniform(-1.3, 1.3), r + q.uniform(-1.3, 1.3), .075) for _ in range(30)])), "star")


# ------------------------------------------------------------------ old toys

def horse(st):
    """The rocking horse. 2.3 m tall, looks to +x. Rock it around z."""
    b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 4).scale(sx, sy, sz).move(x, y, z); P = [b(.46, -.10, 1.18, 0, 1.55, .92, .80), sweep(spline([(.42, 1.30, 0), (.66, 1.66, 0), (.76, 1.96, 0)], 20), np.linspace(.32, .22, 20), 24), b(.24, .86, 2.02, 0, 1.25, .95, .80), b(.17, 1.12, 1.90, 0, 1.15, .95, .85)] + [sweep(spline([(x0, 1.02, s * .20), (x1, .66, s * .27), (x2, .30, s * .30)], 20), np.linspace(.17, .085, 20), 20, up=(0, 0, 1)) for s in (-1, 1) for x0, x1, x2 in ((.38, .62, .80), (-.55, -.74, -.92))] + [lathe([(.075, 0), (.05, .10), (.0, .20)], 20).rot("x", s * 14).move(.72, 2.20, s * .10) for s in (-1, 1)]
    first = count(st); h = melt(P, .026, 5); st.hi(push(h, fbm(h.v, 3, 3, 2) * .012), "dapple"); st.lo(reduce(melt([Geo(p.v, p.f) for p in P], .05, 3), 330), "dapple", cage=.08, dens=1.1)
    for s in (-1, 1): st.hi(ball(.042, 24, 14).scale(1, 1.2, .5).move(.93, 2.08, s * .178), "ink"); st.hi(ball(.022, 14, 8).scale(1, 1, .5).move(1.26, 1.92, s * .10), "ink"); st.hi(sweep(spline([(1.27, 1.80, s * .05), (1.18, 1.80, s * .12), (1.08, 1.84, s * .145)], 14), .010, 8), "ink")
    for x, z, r in ((-.1, .39, .10), (-.45, .36, .08), (.2, .36, .07), (-.32, .30, .06)): [st.hi(ball(r, 20, 12).scale(1, 1, .12).move(x, 1.28, s * z), "spot") for s in (-1, 1)]
    st.hi(join(*[sweep(spline([(.98, 2.16, s * .17), (.94, 1.94, s * .20), (1.02, 1.82, s * .155)], 14), .020, 8) for s in (-1, 1)]), "harness"); alone(st, (0, 6, 0), *first)
    first = count(st); st.both(lambda d: sweep(spline([(.92, 2.28, 0), (.62, 2.18, 0), (.42, 1.86, 0), (.26, 1.56, 0)], HI(d, 60, 6)), np.interp(np.linspace(0, 1, HI(d, 60, 6)), [0, .2, .7, 1], [.05, .14, .15, .06]), HI(d, 24, 5), up=(0, 0, 1), shape=(lambda a: 1 + .16 * math.sin(a * 7)) if d else None), "mane", cage=.06, dens=.9); st.both(lambda d: sweep(spline([(-.76, 1.36, 0), (-1.02, 1.32, 0), (-1.14, .96, 0), (-1.10, .62, 0)], HI(d, 40, 5)), np.interp(np.linspace(0, 1, HI(d, 40, 5)), [0, .4, .8, 1], [.05, .12, .10, .01]), HI(d, 24, 5), up=(0, 0, 1), shape=(lambda a: 1 + .16 * math.sin(a * 6)) if d else None), "mane", cage=.05, dens=.8); alone(st, (0, 11, 0), *first)
    first = count(st); sad = lambda u, t: np.stack([-.36 + .66 * u, 1.70 - .10 * np.sin(np.pi * u) - .44 * np.abs(2 * t - 1) ** 2.6, (t - .5) * .92], 1); st.both(lambda d: city.sheet(sad, HI(d, 30, 2), HI(d, 40, 7), .05), "harness", cage=.05, dens=.9); alone(st, (0, 15, 0), *first)
    first = count(st)
    for s in (-1, 1): st.both(lambda d: sweep([(1.50 * math.sin(a) * 1.0, 2.75 - 2.62 * math.cos(a), s * .30) for a in np.linspace(-.62, .62, HI(d, 60, 7))], .062, HI(d, 20, 4), up=(0, 0, 1)), "redpaint", cage=.03, dens=.8)
    for x in (-.86, 0, .78): st.both(lambda d: sweep([(x, .26, -.30), (x, .26, .30)], .042, HI(d, 14, 4), up=(0, 1, 0), caps=False), "redpaint", cage=.02, dens=.6)
    alone(st, (0, 19, 0), *first)


def bear(st):
    """The old bear, sits. 1.7 m tall. One button eye hangs on a thread, one patch on the belly."""
    b = lambda r, x, y, z, sx=1, sy=1, sz=1: ico(r, 4).scale(sx, sy, sz).move(x, y, z); P = [b(.46, 0, .48, 0, 1.0, 1.05, .85), b(.36, 0, 1.18, .04, 1.08, .95, .92), b(.17, 0, 1.08, .34, 1.1, .85, .8), b(.13, .28, 1.48, 0, 1, 1, .6), b(.13, -.28, 1.48, 0, 1, 1, .6)] + [sweep(spline([(s * .36, .80, .05), (s * .58, .62, .18), (s * .60, .36, .32)], 16), np.linspace(.15, .14, 16), 20) for s in (-1, 1)] + [b(.15, s * .60, .34, .33) for s in (-1, 1)] + [sweep([(s * .22, .20, .18), (s * .40, .17, .62)], .17, 20, up=(0, 1, 0)) for s in (-1, 1)] + [b(.19, s * .42, .21, .68, 1, 1.1, .7) for s in (-1, 1)]
    first = count(st); h = melt(P, .022, 4); h = push(h, noise(h.v, 16, 2) * .008 + fbm(h.v, 3, 3, 4) * .009 - .018 * np.exp(-(h.v[:, 0] / .012) ** 2) * (h.v[:, 2] > .1) * (h.v[:, 1] < .95)); st.hi(h, "plush"); st.lo(reduce(melt([Geo(p.v, p.f) for p in P], .042, 3), 380), "plush", cage=.10, dens=1.2); st.hi(ball(.055, 24, 14).scale(1.4, .9, .7).move(0, 1.15, .475), "ink"); st.hi(join(*[sweep(spline([(0, 1.10, .475), (s * .05, 1.02, .465), (s * .11, 1.03, .43)], 12), .010, 8) for s in (-1, 1)]), "ink")
    st.hi(lathe([(.062, 0), (.062, .02), (.05, .028), (0, .022)], 30).rot("x", 80).move(-.14, 1.28, .345), "ink"); st.hi(lathe([(.062, 0), (.062, .02), (.05, .028), (0, .022)], 30).rot("x", 80).move(.17, 1.20, .355), "ink"); st.hi(sweep([(.13, 1.29, .355), (.17, 1.22, .375)], .006, 6), "canvas"); st.hi(join(*[ball(.10, 24, 12).scale(1, 1.1, .15).move(s * .42, .21, .815) for s in (-1, 1)]), "canvas"); p = soft_box(.26, .24, .03, .01, True, 3, .03, .006).rot("x", -6).rot("z", 12).rot("y", 17).move(.14, .52, .372); st.hi(p, "patch"); alone(st, (0, 6, 0), *first)


def blocks(st):
    """Four wooden blocks in a small tower that nearly falls. 1.7 m tall."""
    q = np.random.RandomState(4); star = [(math.sin(i * math.pi / 5) * (.20 if i % 2 == 0 else .085), math.cos(i * math.pi / 5) * (.20 if i % 2 == 0 else .085)) for i in range(10)][::-1]; heart = [(0, -.19), (.17, .02), (.18, .11), (.12, .17), (.05, .16), (0, .10), (-.05, .16), (-.12, .17), (-.18, .11), (-.17, .02)]; moon = [(.02 + .17 * math.cos(a), .18 * math.sin(a)) for a in np.linspace(.9, TAU - .9, 20)] + [(.08 + .10 * math.cos(a), .125 * math.sin(a)) for a in np.linspace(TAU - 1.3, 1.3, 14)]; disc = [(.17 * math.cos(a), .17 * math.sin(a)) for a in np.arange(30) / 30 * TAU]; tri = [(-.18, -.14), (.18, -.14), (0, .18)]
    for i, (x, y, z, t, m) in enumerate(((-.32, .28, 0, 12, "redpaint"), (.36, .28, .06, -14, "bluepaint"), (.02, .84, .02, 24, "goldpaint"), (.10, 1.40, .0, -8, "greenpaint"))):
        put = lambda g: g.rot("y", t).move(x, y, z); st.hi(put(_fine(bevel(box(.55, .55, .55), .035, 3), .04)), m); st.hi(put(join(*[bevel(prism(o, .03), .006, 2).move(0, 0, .272).rot(*a) for o, a in zip([(star, heart, moon, disc, tri)[(i + j) % 5] for j in range(5)], (("y", 0), ("y", 90), ("y", 180), ("y", 270), ("x", -90)))])), "canvas"); st.lo(put(flat_sides(box(.56, .56, .56))), m, cage=.05, dens=1.1)


def toydrum(st):
    """A tin drum with its sticks. 1.1 m tall."""
    st.both(lambda d: lathe([(.70, 0), (.70, .90)] if not d else [(.70, y) for y in np.linspace(0, .9, 20)], HI(d, 120, 14)), "bluepaint", cage=.06, dens=.9); st.lo(lathe([(.72, .93), (0, .93)], 14), "canvas", cage=.05, dens=.8); st.hi(lathe([(.69, .92), (.4, .915), (0, .92)], 90), "canvas")
    for y in (.02, .86): st.both(lambda d: lathe([(.70, y - .07), (.76, y - .05), (.76, y + .06), (.70, y + .08)] if not d else fillet([(.70, y - .07), (.76, y - .07), (.76, y + .08), (.70, y + .08)], .02, 4), HI(d, 120, 14)).rot("y", 180), "goldpaint", cage=.03, dens=.8)
    n = 10; st.hi(join(*[sweep([(math.sin(a) * .715, y0, math.cos(a) * .715), (math.sin((a + b) / 2) * .725, .45, math.cos((a + b) / 2) * .725), (math.sin(b) * .715, y1, math.cos(b) * .715)], .018, 8, up=(0, 1, 0)) for i in range(n) for a, b, y0, y1 in ((i / n * TAU, (i + .5) / n * TAU, .10, .80), ((i + .5) / n * TAU, (i + 1) / n * TAU, .80, .10))]), "canvas")
    for s in (-1, 1): first = count(st); a, b = np.array([s * .10 - .5, .99, .30 * s]), np.array([s * .22 + .50, 1.06, -.22 * s + .1]); st.both(lambda d: join(sweep([a, b], .030, HI(d, 14, 4), up=(0, 1, 0)), ball(.065, HI(d, 24, 6), HI(d, 14, 4)).move(*b)), "wood", cage=.02, dens=.8); alone(st, (0, 4 + s, 0), *first)


def spintop(st):
    """A humming top that leans. 1.3 m tall."""
    put = lambda g: g.rot("z", -17).move(0, .06, 0); st.both(lambda d: put(lathe([(0, 0), (.06, .11), (.32, .22), (.625, .50), (.60, .61), (.29, .79), (.08, .89)] if not d else spline([(0, 0), (.05, .10), (.30, .22), (.62, .50), (.60, .60), (.30, .78), (.09, .88), (0, .90)], 70), HI(d, 120, 14))), "swirl", cage=.08, dens=1.1); st.both(lambda d: put(lathe([(.045, .86), (.045, 1.15), (.12, 1.17), (.12, 1.28), (0, 1.33)] if not d else fillet([(.045, .86), (.045, 1.16), (.12, 1.18), (.12, 1.28), (0, 1.32)], .03, 4), HI(d, 30, 7))), "gold", cage=.05, dens=.9)


def chest(st):
    """The toy chest with its lid open and things looking out. 2.2 m wide."""
    WX, HY, DZ = 1.05, .95, .62; b = box(2 * WX, HY, 2 * DZ).move(0, HY / 2, 0); st.lo(flat_sides(Geo(b.v, [q for q in b.f if not all(b.v[i][1] < .01 for i in q) and not all(b.v[i][1] > HY - .01 for i in q)], [])), "goldpaint", cage=.08, dens=.75)
    hollow = lambda x, z: Geo((q := box(2 * x, HY - .04, 2 * z).move(0, HY / 2 - .02, 0)).v, [f for f in q.f if abs(q.v[f[0]][1] - q.v[f[1]][1]) + abs(q.v[f[1]][1] - q.v[f[2]][1]) > .1], []); w = hollow(WX - .045, DZ - .045); st.hi(w, "shadow"); st.lo(flat_sides(hollow(WX - .05, DZ - .05).flip()), "shadow", cage=.03, dens=.35)
    side = lambda L, D, put: st.hi(put(join(*[soft_box(L - .02, HY / 4 - .015, .07, .015, True, 3, .08, .008, i).move(0, HY / 4 * (i + .5), D - .03) for i in range(4)])), "goldpaint")
    for a, L, D in ((0, 2 * WX, DZ), (90, 2 * DZ, WX), (180, 2 * WX, DZ), (270, 2 * DZ, WX)): side(L, D, lambda g: g.rot("y", a))
    st.hi(join(*[soft_box(.13, HY, .13, .02, True, 3, .06, .008).move(x, HY / 2, z) for x in (-WX, WX) for z in (-DZ, DZ)], *[soft_box(2 * WX, .10, .10, .02, True, 3, .06, .008).move(0, y, DZ) for y in (.06, HY - .05)]), "wood"); inside = quad((-WX + .05, .52, -DZ + .05), (WX - .05, .52, -DZ + .05), (WX - .05, .52, DZ - .05), (-WX + .05, .52, DZ - .05), (0, 1, 0)); st.hi(inside, "shadow"); st.lo(inside, "shadow", cage=.05, dens=.3)
    lid = lambda d: city.sheet(lambda u, t: np.stack([(u - .5) * 2.2, HY + .02 + 1.18 * np.sin(np.clip(t, 0, 1) * 1.5) * .98, -DZ - .10 - .42 * np.sin(np.pi * t) - .30 * t], 1), HI(d, 60, 1), HI(d, 40, 4), .09); g = lid(True); st.hi(g, "goldpaint"); st.lo(lid(False), "goldpaint", cage=.08, dens=.7, hard=50)
    st.both(lambda d: ball(.40, HI(d, 80, 12), HI(d, 40, 8)).move(-.52, .80, .06), "beachball", cage=.03, dens=1.0); first = count(st); st.both(lambda d: soft_box(.44, .44, .44, .03, d, 3, .05, .006).rot("z", 24).rot("y", 20).move(.18, .84, .0) if d else flat_sides(box(.44, .44, .44)).rot("z", 24).rot("y", 20).move(.18, .84, .0), "greenpaint", cage=.03, dens=.8); st.both(lambda d: lathe([(.18, .40), (.18, 1.13), (.235, 1.14), (0, 1.55)] if not d else fillet([(.18, .40), (.18, 1.14), (.24, 1.14), (.02, 1.52), (0, 1.55)], .02, 3), HI(d, 50, 8)).rot("z", -14).move(.50, .16, .05), "redpaint", cage=.06, dens=.8); alone(st, (0, 5, 0), *first)


def hanglamp(st):
    """An old lamp on a long cord. Origin: the hook; the lamp hangs 2.4 m below."""
    st.both(lambda d: sweep([(0, 0, 0), (0, -1.95, 0)], .020, HI(d, 10, 3), up=(1, 0, 0), caps=False), "ink", cage=.02, dens=.4); st.both(lambda d: lathe([(.62, -2.42), (.55, -2.20), (.21, -2.045), (.0, -1.91)] if not d else spline([(.62, -2.42), (.54, -2.20), (.20, -2.05), (.10, -1.95), (0, -1.92)], 40), HI(d, 80, 10)), "greenpaint", cage=.05, dens=.8); first = count(st); st.both(lambda d: lathe([(.60, -2.41), (.51, -2.22), (.0, -2.06)] if not d else spline([(.60, -2.41), (.50, -2.22), (.18, -2.08), (0, -2.06)], 30), HI(d, 80, 10)).flip(), "shade", cage=.05, dens=.6); alone(st, (0, 7, 0), *first); st.both(lambda d: ball(.15, HI(d, 30, 8), HI(d, 20, 5), 1.15).move(0, -2.30, 0), "bulb", cage=.02, dens=.8)


# ------------------------------------------------------------------ surfaces

def paint(name, a, chip="#b08a60"):
    """Toy paint that many hands have worn at the edges."""
    s = mats.Surface(name); n = s.noise(5, 5); worn = s.ramp(s.add(s.mul(s.edge(.03), .6), s.sub(s.noise(9, 6), .5)), .34, .42); c = s.mix(s.mul(s.ramp(n, .35, .7), .35), a, "#2a1a34"); c = s.mix(worn, c, chip); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .7), c, "#2a1828"), s.add(.34, s.mul(worn, .4)), s.sub(0.0, worn), .3, .006); return s


def shine(s, c, lights):
    """Lamp light on the wallpaper, soft to its end. The game lets it shine, because the paper is gray and the light is not."""
    f = None
    for x, y, z, r in lights: n = s.n.new("ShaderNodeVectorMath"); n.operation = "DISTANCE"; s.l.new(s.pos, n.inputs[0]); n.inputs[1].default_value = (x, y, z); g = s.math("EXPONENT", s.mul(n.outputs["Value"], -1.9 / r)); f = g if f is None else s.big(f, g)
    return c if f is None else s.mix(s.mul(f, .95), c, "#ffb456")


def surfaces():
    for k, n in ((0, 5.0), (1, 3.6)):          # wallpaper: gray, so that the tint of a copy gives the color
        s = mats.Surface(f"paper{k}", sway=PAINT); wide = s.add(s.axis(0), s.axis(2)); v = s.ramp(s.math("SINE", s.mul(wide, n * TAU / 2)), -.1, .1) if k == 0 else s.ramp(s.mul(s.math("SINE", s.mul(wide, n * TAU / 2)), s.math("SINE", s.mul(s.axis(1), n * TAU / 2))), .30, .42); c = s.mix(v, "#b8b4b2", "#dedad8"); c = s.mix(s.mul(s.ramp(s.noise(.9, 5), .5, .75), .4), c, "#8a848c"); c = shine(s, c, LIGHTS.get(f"paper{k}", [])); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.25)), .7), c, "#3c3042"), .85, s.noise(20, 3), .15, .004)
    mats.wood("panel", "#d8c4a4", "#c0a88a", (1, 3, 1), .6); mats.wood("wood", "#a8683c", "#8a5232", (1, 2.5, 2.5), .6); mats.wood("rail", "#8a3a28", "#54201e", (4, 4, 4), .35); mats.wood("beam", "#8a5a3c", "#6c4434", (2, 2, 2), .8); mats.wood("boards", "#b47e4e", "#80523a", (1, 6, 6), .6); mats.wood("plank", "#946650", "#76504a", (1.5, 2, 1), .85); mats.wood("door", "#2c7a78", "#184e54", (8, 1, 8), .5)
    s = mats.Surface("runner"); e = s.ramp(s.math("ABSOLUTE", s.sub(s.axis(2), BACK + .72)), .29, .31); s.finish(s.mix(e, s.mix(s.noise(14, 3), "#a82c34", "#d04a42"), "#f0c060"), .9, s.noise(50, 2), .3, .004)
    mats.stone("brick", "#c0664a", "#84383c", "#eaa880"); mats.stone("plastercut", "#e8d8c0", "#b89c88", "#fff4dc"); mats.plain("shade", "#ffcf7c", .8, glow=.95, vary=.12); mats.plain("bulb", "#fff0c0", .3, glow=1.0, vary=.05, shade=False); mats.steel("brass", "#d0983c", .32, (8, 8, 8), "#5a3a18", metal=.85); mats.steel("gold", "#e0ac48", .35, (8, 8, 8), "#6a4418", metal=.7)
    s = mats.Surface("night", glow=.55); y = s.axis(1); s.finish(s.mix(s.noise(.7, 4), "#1c3c9c", "#4a78e0"), .2); mats.plain("star", "#fff6d8", .4, vary=.05, shade=False); mats.plain("canvas", "#f2dcb0", .8, vary=.2); mats.plain("shadow", "#4a2a34", .8, vary=.2); mats.plain("ink", "#1c1226", .35, shade=False)
    paint("redpaint", "#cc3a2e"); paint("bluepaint", "#2f6cb4"); paint("goldpaint", "#eaa632"); paint("greenpaint", "#3c9464"); paint("harness", "#b83040", "#f0c060"); s = paint("dapple", "#eee2d2"); mats.plain("spot", "#b8a8ac", .5, vary=.2); mats.wood("mane", "#e0a04c", "#8a4e28", (6, 2, 6), .85)
    s = mats.Surface("plush"); n = s.noise(3, 5); c = s.mix(s.ramp(n, .3, .7), "#a8703c", "#d49c5c"); c = s.mix(s.mul(s.ramp(s.noise(1.6, 4), .56, .7), .5), c, "#ecc890"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .75), c, "#4a2828"), .95, s.noise(30, 4), .5, .010); s = mats.Surface("patch"); a = s.ramp(s.math("SINE", s.mul(s.axis(0), 70)), -.2, .2); b = s.ramp(s.math("SINE", s.mul(s.axis(1), 70)), -.2, .2); s.finish(s.mix(s.mul(s.add(a, b), .5), "#c83c44", "#fff0d8"), .9)
    s = mats.Surface("swirl"); r_ = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2)))); y = s.math("SINE", s.add(s.mul(s.math("ARCTAN2", s.axis(0), s.axis(2)), 3), s.mul(r_, 14))); c = s.mix(s.ramp(y, -.55, -.45), "#cc3a2e", "#f4b43c"); c = s.mix(s.ramp(y, .15, .25), c, "#2f7cb4"); s.finish(s.mix(s.ramp(s.add(s.mul(s.edge(.03), .6), s.sub(s.noise(9, 6), .5)), .34, .42), c, "#e8d8c0"), .28)
    s = mats.Surface("beachball"); y = s.math("SINE", s.mul(s.math("ARCTAN2", s.sub(s.axis(0), -.52), s.sub(s.axis(1), .80)), 3)); s.finish(s.mix(s.ramp(y, -.05, .05), "#f4e8d8", "#cc3a2e"), .3)


ALL = {"storey0": lambda s: storey(s, 0), "storey1": lambda s: storey(s, 1), "atticbay": attic_bay, "atticfloor": attic_floor, "atticwall": attic_wall, "horse": horse, "bear": bear, "blocks": blocks, "toydrum": toydrum, "spintop": spintop, "chest": chest, "hanglamp": hanglamp}
VIEW = {"storey": (2.75, 13), "atticf": (0, 7), "attic": (6, 30), "horse": (1.15, 3.2), "bear": (.85, 2.3), "block": (.85, 2.3), "toydr": (.5, 2.2), "spint": (.6, 1.9), "chest": (.9, 3.2), "hangl": (-1.4, 3.2)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("attic", 1536, ao=.16, margin=.0022); city.st = st
    for i, n in enumerate(names): st.model(n, ((i % 4) * 34.0, 0, (i // 4) * -40.0)); ALL[n](st)
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(30); sys.exit()
    V = []
    for n in names: h, w = next(v for k, v in VIEW.items() if n.startswith(k)); c = tuple(st.place[n] + [0, h, 0]); V += [(18, 8, c, w), (-24, 16, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/attic-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=420)
    if "bake" in DO: st.bake(tint=(.32, .30, .42), far=.4)
    if "bake" in DO or "mesh" in DO: st.write((68, 58), low=(54, 42))
