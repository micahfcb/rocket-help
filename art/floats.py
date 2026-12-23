"""Everything that floats in space, in one shared texture.
    python art/floats.py <picture folder> [clay|color|bake] [names ...]

Checklist, written before the first shape
 1. Each kind has its own outline: plug of land, disc with tread, four blunt points, ball with cap, box with bow, long racer, spikes, curved shard, rod.
 2. All stand in a circle of about 0.7 to 1.2 m radius, with the origin in the middle, because they tumble.
 3. Land: thick turf that hangs over the edge, layered rock and roots below. Never a cone under a disc.
 4. Wheel: a heavy racing tyre, 0.7 m radius, blocks 4 cm deep, steel dish with five holes. The tread matches the prints on the eggshell.
 5. Star: safe toy steel, tips 6 cm wide and round, ridge along each arm, ring in the middle.
 6. Ornament: mirror first, pattern second. Gold cap and wire ring.
 7. Presents: paper with folds and a cloth bow, three different bodies: cube, tall box, round box.
 8. Racing car: real proportions of a 1930s racer, length 5 times the wheel radius, driver's seat, grille, pipes.
 9. Ice: clear planes with white edges and cracks inside. Never blue plastic.
10. Eggshell: 5 cm thick, broken edge, pale inside, two rows of tyre marks.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from geo import _from_bm, _to_bm, bmesh
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
from studio import Studio, say
import mats

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO]
rnd = np.random.RandomState(9)
HI = lambda d, a, b: a if d else b


def around(n, make, axis="y", start=0): return join(*[make.rot(axis, start + 360 * k / n) for k in range(n)])


# ------------------------------------------------------------------ land

def broken(g, k, deep):
    """Turns the smooth underside into broken rock: large flat faces, a few ledges of uneven height, cracks and chips.
    Ledges only grow on steep faces. On a face that looks down they would draw rings like the height lines of a map."""
    r = np.random.RandomState(70 + k); p = g.v.copy(); n = normals(g); rock = smoothstep(.02, -.20, p[:, 1])
    # Flat faces: every point moves to the lowest of its nearest cutting planes, so two planes meet in a sharp edge.
    low = np.where(p[:, 1] < -.06)[0]; pick = [low[np.argmin(p[low, 1])]]; metric = np.array([1, .75, 1]); far = np.full(len(low), 9.)
    for _ in range(25): far = np.minimum(far, np.linalg.norm((p[low] - p[pick[-1]]) * metric, axis=1) * r.uniform(.8, 1.0)); pick.append(low[np.argmax(far)])
    c = p[pick]; m = n[pick] + r.normal(size=(len(pick), 3)) * .16; m /= np.linalg.norm(m, axis=1)[:, None]
    q = p + np.stack([noise(p, 2.1, 5), noise(p, 2.1, 6), noise(p, 2.1, 7)], 1) * .05; d = np.linalg.norm((q[:, None] - c[None]) * metric, axis=2); near = np.argsort(d, axis=1)[:, :3]; rows = np.arange(len(p))
    push_ = np.min([((c[near[:, i]] - p) * m[near[:, i]]).sum(1) for i in range(3)], axis=0); p = p + m[near[:, 0]] * (np.clip(push_, -.12, .08) * .9 * rock)[:, None]
    # Ledges: layers of very different height, a little tilted, broken into blocks that stand out by different amounts.
    steep = smoothstep(.62, .88, np.hypot(n[:, 0], n[:, 2])) * rock; h = -p[:, 1] + .16 * p[:, 0] * (1 if k % 2 else -1) + .10 * p[:, 2] + .07 * noise(p, 1.3, 11 + k)
    top = np.concatenate([[-9, .10], .10 + np.cumsum([deep * w for w in ((.13, .30, .16, .42), (.24, .11, .33, .30), (.17, .40, .22, .3))[k]]), [9]]); layer = np.searchsorted(top, h) - 1; a = np.degrees(np.arctan2(p[:, 0], p[:, 2])) + 8 * noise(p, 3, 4)
    out = np.zeros(len(p))
    for j in range(len(top) - 1):
        on = layer == j; cuts = np.sort(r.uniform(-180, 180, 6)); size = r.uniform(-.055, .075, 6) + (.03 if j % 2 else -.02); out[on] = size[np.searchsorted(cuts, a[on]) % 6]
        out[on] -= .035 * np.clip((h[on] - top[j]) / max(.05, min(top[j + 1] - top[j], 1)), 0, 1) ** 3          # undercut
    return Geo(p + n * (out * steep)[:, None], g.f)


def chipped(g, k):
    """Cracks, chips and grain on the broken rock."""
    p, n = g.v, normals(g); rock = smoothstep(.02, -.20, p[:, 1])
    crack = np.exp(-(noise(p * [1, .45, 1], 1.7, 31 + k) / .022) ** 2) * smoothstep(.0, .25, noise(p, 1.5, 41)) * .040
    return Geo(p + n * ((fbm(p, 5, 4, 7) * .009 - np.maximum(0, noise(p, 2.4, 51) - .25) * .05 - np.maximum(0, noise(p, 7, 21) - .32) * .06 - crack) * rock)[:, None], g.f)

def land(st, k):
    wide, deep = [(1.0, 1.15), (.86, 1.55), (1.2, .85)][k]; seeds = np.random.RandomState(40 + k).uniform(-1, 1, (7, 2)) * .62 * wide
    def warp(v, fine):
        v = v / np.linalg.norm(v, axis=1)[:, None]; a = np.arctan2(v[:, 0], v[:, 2]); flat = np.stack([np.sin(a), np.cos(a), a * 0], 1)
        edge = wide * (1 + .20 * noise(flat, 1.3, k + 3) + .10 * noise(flat, 3.1, k + 5)); r = np.sqrt(np.clip(1 - v[:, 1] ** 2, 0, 1))
        up = v[:, 1] > 0; x, z = v[:, 0] * edge, v[:, 2] * edge; p2 = np.stack([x, z], 1)
        top = .20 + .10 * noise(np.stack([x, x * 0, z], 1), 1.4, k) - .10 * smoothstep(.75, 1, r)
        # Below: a few hanging teeth of rock, longest near the middle, in layers.
        d = np.linalg.norm(p2[:, None] - seeds[None], axis=2); tooth = np.max(np.array([1, .8, .62, .55, .7, .45, .6])[None] * np.clip(1 - d / (.52 * wide), 0, 1) ** .75, axis=1)
        low = -.10 - .20 * (1 - r ** 9) - deep * (tooth * .85 + .15) * (1 - r ** 3.6)
        y = np.where(up, top, low * (1 - .02) ); lerp = smoothstep(-.12, .05, v[:, 1]); y = low * (1 - lerp) + top * lerp
        p = np.stack([x * (1 - .10 * (1 - lerp)), y, z * (1 - .10 * (1 - lerp))], 1)
        lip = .06 * np.exp(-((p[:, 1] - .02) / .10) ** 2) * smoothstep(.80, .97, r); p = p * np.stack([1 + lip, 0 * lip + 1, 1 + lip], 1)
        if fine:
            p = p + np.array([0, 1, 0]) * (fbm(p, 7, 3, 2) * .035 * lerp)[:, None]
        return p
    g = ico(1, 7); hi = chipped(melt([broken(melt([Geo(warp(g.v, True), g.f)], .013, 1), k, deep)], .011, 3), k); st.hi(hi, "landskin", hard=40)
    g = ico(1, 6); st.lo(reduce(melt([broken(melt([Geo(warp(g.v, False), g.f)], .02, 1), k, deep)], .025, 3), 230), "landskin", cage=.11, dens=1.0)
    # Round shrubs in small groups. They break the flat top against the sky.
    r = np.random.RandomState(k + 2)
    for i in range(3):
        a = i * 2.2 + 1.2 + k; q = r.uniform(.50, .80); p = warp(np.array([[math.sin(a) * q, math.sqrt(1 - q * q), math.cos(a) * q]]), False)[0]; h = r.uniform(.11, .17)
        lumps = [ico(1, 4).scale(h, h * .85, h).move(*(p + [0, h * .5, 0])), ico(1, 4).scale(h * .7, h * .62, h * .7).move(*(p + [h * .9, h * .30, h * .3])), ico(1, 4).scale(h * .6, h * .5, h * .6).move(*(p + [-h * .5, h * .25, h * .8]))]
        g = melt(lumps, h * .10, 3); st.hi(push(g, fbm(g.v, 16, 2, i) * h * .20), "blade"); st.lo(reduce(melt(lumps, h * .25, 4), 34), "blade", cage=h * .24, dens=.8)
    def hang(a):            # roots start inside the lip of the turf, so they always hold on to something
        p = warp(np.array([[math.sin(a), -.10, math.cos(a)]]) , False)[0]; q = p * [.90, 1, .90]; return [q + [0, .06, 0], q * [1.0, 1, 1.0] + [0, -.16, 0], q * [.93, 1, .93] + [.03, -.42, 0]]
    root = lambda d: join(*[sweep(spline(hang(a), HI(d, 16, 3)), np.linspace(.040, .010, HI(d, 16, 3)), HI(d, 10, 3), caps=False) for a in (.7 + k, 2.4 + k, 4.6 + k)])
    st.both(root, "root", cage=.015, dens=.5)
    if k != 1:
        s = ico(1, 4); s = Geo(np.sign(s.v) * np.abs(s.v) ** .8, s.f); s = push(s, fbm(s.v, 1.2, 4, k) * .22)
        for x, z, q in ((.30, .10, .22), (.05, -.30, .14)): st.hi(s.scale(q, q * .8, q).move(x, .28, z), "landstone"); st.lo(reduce(s, 36).scale(q, q * .8, q).move(x, .28, z), "landstone", cage=.055, dens=.8)
    else:       # a tree stump
        st.both(lambda d: lathe(fillet([(.24, .12), (.15, .24), (.13, .50), (.0, .50)], .02, HI(d, 4, 0)), HI(d, 60, 8)).move(.05, 0, .05), "root", cage=.02, dens=.7)


# ------------------------------------------------------------------ wheel

def tyre(st, R, W, rim, hub, n_lo=22, axis="z", place=lambda g: g, copies=None, lugs=26, simple=False):
    """Turned around y, then laid on its side so that it rolls along z."""
    lay = lambda g: place(g.rot("z", 90)); w = W / 2
    prof = [(R * .56, -w * .72), (R * .62, -w * .98), (R * .80, -w * 1.06), (R * .95, -w * .90), (R, -w * .60), (R, w * .60), (R * .95, w * .90), (R * .80, w * 1.06), (R * .62, w * .98), (R * .56, w * .72)]
    light = [prof[i] for i in (0, 2, 4, 5, 7, 9)] if simple else prof
    st.both(lambda d: lay(lathe(spline(prof, 90) if d else light, HI(d, 200, n_lo))), "tyre", cage=R * .08, dens=.8, copies=copies)
    if lugs:
        lug = bevel(box(R * .075, W * .40, TAU * R / lugs * .56), R * .012, 2)
        st.hi(lay(join(*[lug.rot("x", 24 * s).move(R * 1.0, s * W * .22, 0).rot("y", 360 * (k + (.5 if s > 0 else 0)) / lugs) for k in range(lugs) for s in (-1, 1)], *[lug.scale(.9, .42, .8).move(R * .955, s * W * .45, 0).rot("y", 360 * (k + (0 if s > 0 else .5)) / lugs) for k in range(lugs) for s in (-1, 1)])), "tyre")
        st.hi(lay(join(*[lathe(fillet([(r + .012 * R, w * q - .006), (r, w * (q + .035)), (r - .008 * R, w * q - .006)], .003, 2), 160).scale(1, s, 1) for s in (-1, 1) for r, q in ((R * .70, 1.03), (R * .76, 1.06))])), "tyre")
    dish = [(0, w * .52), (R * .10, w * .52), (R * .16, w * .40), (R * .40, w * .22), (R * .50, w * .62), (R * .575, w * .84), (R * .60, w * .84)]
    for s in (-1, 1):
        def face(d, s=s):
            g = lathe(fillet(dish[1:], R * .02, 4) if d else [dish[i] for i in ((1, 3, 6) if simple else (1, 2, 3, 4, 6))], HI(d, 160, n_lo * 2 // 3)).flip(); return lay(g if s > 0 else g.scale(1, -1, 1))
        st.both(face, rim, cage=R * .06, dens=1.0, copies=copies)
        cap = lambda d, s=s: lay((lambda g: g if s > 0 else g.scale(1, -1, 1))(lathe(fillet([(R * .17, w * .30), (R * .17, w * .62), (R * .12, w * .72), (0, w * .74)], R * .02, 4), 60) if d else lathe([(R * .17, w * .30), (R * .16, w * .66), (0, w * .74)], 6 if simple else 8)))
        st.both(cap, hub, cage=R * .05, dens=1.0, copies=copies)
        st.hi(lay(join(*[ball(R * .035, 12, 8).move(R * .24, s * w * .38, 0).rot("y", 72 * k) for k in range(5)])), "chrome")
        st.hi(lay(join(*[lathe([(0, w * .02), (R * .062, w * .02), (R * .075, w * .05)], 24).flip().scale(1, s, 1).move(R * .335, s * w * .26, 0).rot("y", 72 * k + 36) for k in range(5)])), "hole")


# ------------------------------------------------------------------ star, ornament, presents

def star(st):
    n = 4; P = .60
    def rho(a):         # a four-pointed star with blunt tips
        r = .74 * (np.abs(np.cos(a)) ** P + np.abs(np.sin(a)) ** P) ** (-1 / P); off = np.abs((a + math.pi / 4) % (math.pi / 2) - math.pi / 4)
        q = .070 ** 2 - (.63 * np.sin(off)) ** 2; ball_ = np.where((q > 0) & (off < .3), .63 * np.cos(off) + np.sqrt(np.maximum(q, 0)), 0)
        return (np.minimum(r, .70) ** 14 + ball_ ** 14) ** (1 / 14)
    def form(d):
        m = HI(d, 480, 32); ks = HI(d, np.linspace(0, 1, 40), [0, .42, .90, 1]); a = np.arange(m) / m * TAU; a = a if d else a - .19 * np.sin(4 * a); R = rho(a); v, f = [], []; hole = .115
        for side in (1, -1):
            for k in ks:
                r = hole + (R - hole) * k; arm = np.abs(np.cos(a * n / 2)) ** 6
                z = .10 * (1 - k ** 1.3) + .035 * arm * (1 - k) * min(1, k * 3) + .014; z = np.where(np.full(m, k) > .97, .012, z); v.append(np.stack([np.sin(a) * r, np.cos(a) * r, side * z], 1))
        c = len(ks); v = np.concatenate(v); J = lambda i: (i + 1) % m
        for s in (0, 1):
            for k in range(c - 1):
                for i in range(m):
                    b = (s * c + k) * m; q = (b + i, b + J(i), b + m + J(i), b + m + i); f.append(q[::-1] if s == 0 else q)
        e0, e1 = (c - 1) * m, (2 * c - 1) * m
        for i in range(m): f.append((e0 + i, e1 + i, e1 + J(i), e0 + J(i))); f.append((i, J(i), c * m + J(i), c * m + i))
        seams = [(e1 + i, e1 + J(i)) for i in range(m)] + [(c * m + i, c * m + J(i)) for i in range(m)]
        g = Geo(v, f, seams); return g.flip()
    st.both(form, "starsteel", cage=.03, dens=1.1)
    for s in (1, -1): st.both(lambda d, s=s: lathe(fillet([(.105, .02), (.105, .125), (.165, .130), (.185, .085)], .012, HI(d, 5, 0)), HI(d, 90, 16)).flip().rot("x", 90 * s), "starred", cage=.025, dens=1.0)
    st.both(lambda d: lathe([(.106, -.12), (.106, .12)], HI(d, 60, 12)).rot("x", 90).flip(), "hole", cage=.01, dens=.4)


def ornament(st, k):
    st.both(lambda d: ball(.70, HI(d, 160, 22), HI(d, 90, 13)), f"ornament{k}", cage=.03, dens=1.0)
    st.both(lambda d: lathe(fillet([(.19, .64), (.20, .71), (.17, .80), (.05, .82), (0, .82)], .012, HI(d, 4, 0)), HI(d, 80, 10)), "gold", cage=.03, dens=.9)
    st.hi(join(*[box(.03, .10, .02).move(0, .735, .187).rot("y", 30 * i) for i in range(12)]), "gold")
    st.both(lambda d: sweep([(.09 * math.sin(t), .90 + .09 * math.cos(t), 0) for t in np.linspace(-2.9, 2.9, HI(d, 40, 8))], .017, HI(d, 14, 4)), "gold", cage=.015, dens=.7)


def ribbon_loop(L, H, w, d, lean=0):
    """One loop of a bow: a cloth band that comes back to the knot."""
    p = spline([(0, 0, 0), (L * .45, H * .75, 0), (L * .95, H * .80, 0), (L * 1.0, H * .30, 0), (L * .5, H * .05, 0), (0, .01, 0)], HI(d, 60, 11)); n = len(p); wd = w * (0.42 + .58 * np.sin(np.linspace(0, math.pi, n)) ** .6)
    v, f = [], []; m = HI(d, 8, 1)
    for i in range(n):
        for j in range(m + 1): t = j / m - .5; v.append(p[i] + [0, (.05 * w * math.cos(t * 9 + i * .3) if d else 0), t * wd[i]])
    c = m + 1
    for i in range(n - 1):
        for j in range(m): f.append((i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j))
    g = Geo(v, f, []); back = g.flip(); t = .012
    g = push(g, np.full(len(g.v), t / 2)); back = push(back, np.full(len(back.v), t / 2)); return join(g, back).rot("z", lean)


def present(st, k):
    size = [(1.02, .92, 1.02), (.78, 1.25, .78), (1.16, .66, 1.16)][k]; X, Y, Z = size; top = Y / 2; paper, cloth = f"paper{k}", f"ribbon{k}"
    if k < 2:
        def body(d):
            g = bevel(box(X, Y * .80, Z), .02, HI(d, 3, 1)).move(0, -Y * .10, 0)
            if d: g = _cut(g, .05); g = push(g, np.minimum(0, fbm(g.v, 3.5, 3, k)) * .035)
            return g
        lid = lambda d: ((lambda g: push(g, fbm(g.v, 3, 2, 8) * .010))(_cut(bevel(box(X + .07, Y * .24, Z + .07), .025, 3), .06)) if d else bevel(box(X + .07, Y * .24, Z + .07), .025, 1)).move(0, Y * .40, 0)
        st.both(body, paper, cage=.04); st.both(lid, paper, cage=.035)
        # Cloth bands over the box, a little proud of the lid.
        for a in (0, 90):
            x = (X if a == 0 else Z) / 2; band = lambda d: join(box(.15, .012, 2 * x + .10).move(0, Y * .52 + .008, 0), *[box(.15, Y * .25, .012).move(0, Y * .40, s * (x + .044)) for s in (-1, 1)], *[box(.15, Y * .82, .012).move(0, -Y * .10, s * (x + .008)) for s in (-1, 1)], box(.15, .012, 2 * x + .02).move(0, -Y * .5 - .004, 0))
            st.both(lambda d: (bevel(band(d), .004, 1) if d else band(d)).rot("y", a), cloth, cage=.018, dens=.7)
        top = Y * .52 + .01
    else:
        R = X / 2; st.both(lambda d: lathe(fillet([(0, -Y / 2), (R, -Y / 2), (R, Y * .30), (0, Y * .30)], .02, HI(d, 4, 1)), HI(d, 160, 20)), paper, cage=.03)
        st.both(lambda d: lathe(fillet([(R, Y * .24), (R + .045, Y * .24), (R + .045, Y / 2), (0, Y / 2)], .02, HI(d, 4, 1)), HI(d, 160, 20)), paper, cage=.03)
        for a in (0, 90): st.both(lambda d: sweep([(0, -Y / 2 - .004, 0), (0, -Y / 2 - .004, R * .98), (0, -Y / 2 + .02, R + .008), (0, Y * .22, R + .008), (0, Y * .25, R + .052), (0, Y * .47, R + .052), (0, Y / 2 + .008, R + .02), (0, Y / 2 + .008, 0)], .085, 4, up=(1, 0, 0), shape=lambda t: 1 if abs(math.cos(t)) > .5 else .09).rot("y", a), cloth, cage=.02, dens=.6) if False else [st.both(lambda d, b=b: _strap(R, Y, b), cloth, cage=.02, dens=.6) for b in (a, a + 180)]
    for a, l, h, lean in ((20, .42, .30, 6), (200, .42, .30, 6), (105, .30, .24, 22), (285, .30, .24, 22)): st.both(lambda d: ribbon_loop(l, h, .17, d, lean).rot("y", a).move(0, top, 0), cloth, cage=.030, dens=.8)
    st.both(lambda d: (push(ball(.085, 40, 20, .8), lambda v: fbm(v, 14, 2, 1) * .012) if d else ico(.088, 1).scale(1, .8, 1)).move(0, top + .055, 0), cloth, cage=.02, dens=.8)
    for a in (60, 235):       # the loose ends of the ribbon
        q = [(0, .02, 0), (.16, .07, 0), (.32, .02, 0), (.46, .045, 0)]; w = [.05, .07, .075, .08]
        g = Geo([(x, y, s * ww) for (x, y, z), ww in zip(q, w) for s in (-1, 1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(3)]); g = join(g, g.flip().move(0, -.008, 0)); g = g if normals(g)[0][1] > 0 else g.flip()
        st.both(lambda d: g.rot("y", a).move(0, top, 0), cloth, cage=.012, dens=.6)


def _strap(R, Y, a):
    p = [(R * .0, Y / 2 + .010), (R + .02, Y / 2 + .010), (R + .054, Y * .47), (R + .054, Y * .24), (R + .010, Y * .22), (R + .010, -Y / 2), (0, -Y / 2 - .008)]
    v = [(s * .075, y, r) for r, y in p for s in (-1, 1)]; g = Geo(v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(p) - 1)], []); return g.rot("y", a)


def _cut(g, step):
    bm = _to_bm(g)
    for ax in range(3):
        no = [0, 0, 0]; no[ax] = 1
        for c in np.arange(g.v[:, ax].min() + step, g.v[:, ax].max() - step * .3, step):
            co = [0, 0, 0]; co[ax] = c; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    return _from_bm(bm)


# ------------------------------------------------------------------ racing car

def racecar(st):
    """Front is +z. Length 2.5 m, wheels 0.34 m."""
    Zs = np.array([-1.28, -1.12, -.80, -.45, -.10, .25, .70, 1.05, 1.18]); half = np.array([.02, .15, .30, .36, .36, .33, .28, .235, .205]); top = np.array([.02, .13, .27, .34, .27, .24, .22, .19, .165]); bot = np.array([-.02, -.12, -.19, -.22, -.22, -.22, -.21, -.19, -.165])
    def body(d):
        zs = np.linspace(-1.28, 1.18, HI(d, 150, 10)); n = HI(d, 96, 12); smooth = lambda y: spline(np.stack([Zs, y], 1), 300); at = lambda y: np.interp(zs, smooth(y)[:, 0], smooth(y)[:, 1])
        W, T, B = at(half), at(top), at(bot); a = np.arange(n) / n * TAU; v, f = [], []; e = .80
        for z, w, t, b in zip(zs, W, T, B):
            c, s = np.cos(a), np.sin(a); x = np.sign(s) * np.abs(s) ** e * w; y = np.sign(c) * np.abs(c) ** e; v.append(np.stack([x, np.where(y > 0, y * t, -y * b), np.full(n, z)], 1))
        for i in range(len(zs) - 1): f += [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for j in range(n)]
        f = [q[::-1] for q in f]; f += [tuple(range(n))[::1], tuple((len(zs) - 1) * n + j for j in range(n))[::-1]]; h = n // 2
        g = Geo(np.concatenate(v), f, [(i * n + h, (i + 1) * n + h) for i in range(len(zs) - 1)] + [((len(zs) - 1) * n + j, (len(zs) - 1) * n + (j + 1) % n) for j in range(n)])
        vol = np.sum([np.dot(g.v[q[0]], np.cross(g.v[q[1]], g.v[q[2]])) for q in g.f]); return g if vol > 0 else g.flip()
    b = body(True); r = b.v; louver = (np.abs(r[:, 0]) > .12) & (r[:, 1] > -.02) & (r[:, 2] > .35) & (r[:, 2] < .90); depth = np.where(louver, np.maximum(0, np.sin(r[:, 2] * 74)) * .012, 0); seam = -.008 * np.exp(-((r[:, 2] - .28) / .006) ** 2) - .008 * np.exp(-((r[:, 2] - .98) / .006) ** 2) - .008 * np.exp(-((r[:, 2] + .55) / .006) ** 2)
    st.hi(push(b, depth + seam), "carpaint"); st.lo(body(False), "carpaint", cage=.03)
    # Cockpit with a leather rim, seat back, wheel, small screen
    rim = [(.235 * math.sin(t) * (1 if math.cos(t) < 0 else .92), .285 + .045 * -math.cos(t), -.22 + .27 * math.cos(t)) for t in np.linspace(0, TAU, 60)]
    def ringed(d): p = np.array(rim)[:: HI(d, 1, 5)]; return sweep(p, .030, HI(d, 16, 5), caps=False)
    st.both(ringed, "carleather", cage=.02, dens=.8); hole = np.array(rim)[:-1:5]; st.both(lambda d: Geo(np.vstack([hole - [0, .012, 0], [[0, .20, -.22]]]), [(i, (i + 1) % len(hole), len(hole)) for i in range(len(hole))]).flip().flip(), "hole", cage=.03, dens=.6)
    st.both(lambda d: (bevel(box(.36, .26, .10), .04, HI(d, 5, 1))).rot("x", -14).move(0, .36, -.45), "carleather", cage=.02, dens=.8)
    st.both(lambda d: _screen(d), "carglass", cage=.012, dens=.8); st.both(lambda d: sweep([(.075 * math.sin(t), .345 + .075 * math.cos(t), -.10) for t in np.linspace(0, TAU, HI(d, 40, 9))], .010, HI(d, 10, 3), caps=False), "carleather", cage=.01, dens=.6)
    # Nose: chrome grille; tail fin; pipes
    st.both(lambda d: (lambda g: Geo(g.v * [1, .84, 1], g.f, g.seams))(lathe(fillet([(.0, .03), (.165, .03), (.185, .035), (.215, .02), (.21, -.05)], .008, HI(d, 4, 0)), HI(d, 90, 12)).rot("x", 90)).move(0, 0, 1.17), "chrome", cage=.025, dens=1.0)
    st.hi(join(*[box(.010, .30 * math.sqrt(max(.05, 1 - (x / .175) ** 2)), .03).move(x, 0, 1.205) for x in np.linspace(-.15, .15, 11)]), "chrome"); st.hi(lathe([(0, .036), (.165, .036)], 60).rot("x", 90).scale(1, .84, 1).flip().move(0, 0, 1.17), "hole")
    for s in (1, -1):
        st.both(lambda d: sweep(spline([(s * .26, .02, .62), (s * .36, .0, .50), (s * .385, -.06, .10), (s * .37, -.08, -.55), (s * .37, -.08, -1.0)], HI(d, 60, 5)), np.interp(np.linspace(0, 1, HI(d, 60, 5)), [0, .8, 1], [.034, .034, .042]), HI(d, 20, 5)), "chrome", cage=.02, dens=.7)
    fin = [(-1.24, .02), (-.62, .28), (-.86, .50), (-1.10, .47), (-1.26, .2)]
    st.both(lambda d: (lambda g: g.rot("y", -90))(bevel(prism(fin, .05), .02, HI(d, 4, 1), 40)), "carpaint", cage=.02, dens=.7)
    # Wheels: one made, four used. Axles and springs.
    spots = [(-.60, -.03, .74), (.60, -.03, .74), (-.62, .0, -.72), (.62, .0, -.72)]; I = np.eye(3); base = np.array(spots[0]); cp = [(I, np.array(p) - base, f"wheel{i}") for i, p in enumerate(spots)]
    for i, p in enumerate(spots): st.bone(f"wheel{i}", p)
    tyre(st, .335, .20, "carrim", "chrome", 12, place=lambda g: g.move(*spots[0]), copies=cp, lugs=0, simple=True)
    for z, y in ((.74, -.03), (-.72, .0)): st.both(lambda d: sweep([(-.58, y, z), (.58, y, z)], .026, HI(d, 16, 5)), "chrome", cage=.015, dens=.6)
    st.hi(join(*[sweep([(-.52, .0, -.72), (-.28, .10, -.40)], .018, 12), sweep([(.52, 0, -.72), (.28, .10, -.40)], .018, 12)]), "chrome")


def _screen(d):
    n = HI(d, 30, 6); a = np.linspace(-1.15, 1.15, n + 1); v = [(.26 * math.sin(t), .27 + h * .15 * math.cos(t * .9), .02 + .10 * math.cos(t) - .05 * h) for h in (0, 1) for t in a]
    g = Geo(v, [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], []); return join(g, g.flip().move(0, 0, -.008))


# ------------------------------------------------------------------ ice, eggshell, sprinkle

def icechunk(st):
    r = np.random.RandomState(3); out = []
    for d, L, w in (((0, 1, .1), .86, .34), ((.9, .3, .2), .70, .27), ((-.8, .35, .4), .66, .28), ((.2, -.9, .3), .62, .30), ((-.2, .1, -1), .70, .27), ((.3, .4, .9), .60, .25), ((-.55, -.6, -.3), .60, .26), ((.6, -.3, -.6), .56, .25)):
        d = np.array(d) / np.linalg.norm(d); a = np.arange(6) / 6 * TAU + r.rand(); k = w * r.uniform(.8, 1.15, 6); ring = lambda q, s: np.stack([np.sin(a) * k * s, np.full(6, q), np.cos(a) * k * s], 1)
        v = np.vstack([ring(-.2, .9), ring(L * .62, 1.0), [[r.uniform(-.05, .05), L, r.uniform(-.05, .05)]]]); f = [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)] + [tuple(range(6))[::-1]]
        y = d; x = np.cross(y, [.3, .1, .9]); x /= np.linalg.norm(x); z = np.cross(x, y); g = Geo(v @ np.stack([x, y, z]), f, []); out.append(g if np.linalg.det(np.stack([x, y, z])) > 0 else g.flip())
    whole = out[0]
    for g in out[1:]: whole = boolean(whole, g, "UNION")
    st.hi(bevel(whole, .022, 3, 14), "ice", hard=60); st.lo(whole, "ice", cage=.02, hard=20, dens=.8)


def shard(st, k):
    """A piece of a large egg: jagged outline, 5 cm thick, bent like the shell it came from."""
    r = np.random.RandomState([4, 9, 15][k]); n = [15, 13, 12][k]; ax, ay = [(.95, .70), (.70, .85), (.66, .52)][k]; a = np.arange(n) / n * TAU
    o = np.stack([np.sin(a) * ax, np.cos(a) * ay], 1) * (1 + np.where(np.arange(n) % 2 == 0, .12, -.10) * r.uniform(.5, 1.3, n))[:, None]; E = 1.55
    def bend(p, h): q = np.linalg.norm(p, axis=1); t = q / E; u = p / np.maximum(q, 1e-6)[:, None]; return np.stack([u[:, 0] * np.sin(t) * (E + h), np.cos(t) * (E + h) - .88 * E, u[:, 1] * np.sin(t) * (E + h)], 1)
    def form(d):
        out = o
        if d: out = np.vstack([o[i] + (o[(i + 1) % n] - o[i]) * t + (r.normal(size=2) * .012 if 0 < t else 0) for i in range(n) for t in np.linspace(0, 1, 10, endpoint=False)])
        m = len(out); step = HI(d, .035, .27); gx, gy = np.meshgrid(np.arange(-1.4, 1.4, step), np.arange(-1.4, 1.4, step)); inner = np.stack([gx.ravel(), gy.ravel()], 1); inner = inner[_inside(inner, out * (.97 if d else .84))]
        vs, _, fs, _, _, _ = delaunay_2d_cdt([Vector(p) for p in np.vstack([out, inner])], [], [list(range(m))], 1, 1e-6); P = np.array([v[:] for v in vs]); N = len(P)
        v = np.vstack([bend(P, 0), bend(P, -.055)]); f = [tuple(q) for q in fs]; f = [q if np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]])[1] > 0 else q[::-1] for q in f]
        F = f + [tuple(i + N for i in q)[::-1] for q in f]; edge = {}
        for q in f:
            for i in range(len(q)): e = (q[i], q[(i + 1) % len(q)]); edge[e] = 1
        rim = [e for e in edge if (e[1], e[0]) not in edge]; F += [(b_, a_, a_ + N, b_ + N) for a_, b_ in rim]
        g = Geo(v, F, [e for e in rim] + [(a_ + N, b_ + N) for a_, b_ in rim]); return push(g, fbm(g.v, 5, 3, k) * .012) if d else g
    st.both(form, "eggshell", cage=.045, hard=50)


def _inside(p, poly):
    c = np.zeros(len(p), bool); a = poly; b = np.roll(poly, -1, 0)
    for (x0, y0), (x1, y1) in zip(a, b): c ^= ((y0 > p[:, 1]) != (y1 > p[:, 1])) & (p[:, 0] < (x1 - x0) * (p[:, 1] - y0) / (y1 - y0 + 1e-12) + x0)
    return c


def sprinkle(st): st.both(lambda d: lathe([(0, -.17), (.05, -.150), (.075, -.10), (.075, .10), (.05, .150), (0, .17)] if not d else spline([(0, -.17), (.05, -.150), (.075, -.10), (.075, .10), (.05, .150), (0, .17)], 40), HI(d, 40, 6)), "sugar", cage=.015, dens=1.0)


# ------------------------------------------------------------------ surfaces

def surfaces():
    mats.rubber("tyre", "#2a282e", "#8a7a70"); mats.steel("rimsteel", "#c2c8d0", .30, (4, 4, 4)); mats.enamel("hubyellow", "#ffbe22", deep="#e8930f", wear=1.6); mats.steel("chrome", "#dfe4ea", .16, (3, 3, 3)); mats.plain("hole", "#14121a", .8, shade=False)
    mats.steel("starsteel", "#c4ccd8", .24, (2, 2, 30), "#6f7a8e"); mats.enamel("starred", "#d8322b", deep="#a81d28", wear=1.7); mats.steel("gold", "#f2bd45", .20, (6, 6, 6), "#8a5a18")
    s = mats.Surface.all["starsteel"]; r = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(1), s.axis(1)))); s.finish(s.mix(s.ramp(s.add(r, s.mul(s.sub(s.noise(22, 5), .5), .06)), .50, .515), s.color, "#e23a2e"), s.rough)
    s = mats.Surface("landskin"); up = s.normal(1); y = s.axis(1); n = s.noise(5, 6); turf = s.ramp(s.add(s.add(up, s.mul(y, 1.6)), s.mul(s.sub(n, .5), 1.1)), .28, .42); turf = s.mul(turf, s.inv(s.geo.outputs["Backfacing"]))          # a ray that slips through must not bring grass to the rock
    grass = s.mix(s.ramp(s.noise(9, 5), .3, .7), "#c83f86", "#ff86bd"); grass = s.mix(s.mul(s.ramp(s.noise(30, 3, s.stretch(1, .25, 1)), .55, .7), .5), grass, "#ffc4dc")
    # Rock: large calm patches of tone, bright chipped edges, dark cracks. No bands.
    lay = s.noise(1.5, 3); rock = s.mix(s.ramp(lay, .35, .65), "#765072", "#b5829b"); rock = s.mix(s.mul(s.edge(.03), .75), rock, "#efc3c0"); rock = s.mix(s.mul(s.ramp(s.noise(14, 5), .52, .72), .28), rock, "#69466a")
    c = s.mix(turf, rock, grass); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .6), c, "#3a2048"); s.finish(c, .82, s.add(n, s.mul(s.noise(22, 4), .5)), .45, .02)
    b = mats.Surface("blade"); b.finish(b.mix(b.mul(b.sub(1.0, b.cavity(.05)), .5), b.mix(b.ramp(b.add(b.noise(26, 3), b.mul(b.normal(1), .3)), .35, .75), "#9a58b8", "#f0b0ea"), "#4a2468"), .75); mats.wood("root", "#a87868", "#5c3a44", (5, 1, 5)); mats.stone("landstone", "#a8849c", "#64507a", "#e0b8c0")
    # Mirror balls: the colour lives in the metal, the pattern is matt lacquer.
    for k, (base, deep, line) in enumerate((("#e01f33", "#8f0f28", "#ffe2a0"), ("#1f66e8", "#0f2f9a", "#f4f8ff"), ("#14a866", "#06603f", "#ffd34a"))):
        s = mats.Surface(f"ornament{k}", metal=1.0); x, y, z = s.axis(0), s.axis(1), s.axis(2); a = s.math("ARCTAN2", x, z); wave = lambda n, amp, ph=0: s.mul(s.math("SINE", s.add(s.mul(a, n), ph)), amp)
        band = lambda c, w, f=0: s.ramp(s.math("ABSOLUTE", s.sub(s.add(y, f), c)), w, w * .75)
        if k == 0: p = s.big(band(.0, .030, wave(8, .085)), s.big(band(0, .030, wave(8, -.085)), s.big(band(.24, .018), band(-.24, .018))))
        if k == 1:
            cell = s.math("ABSOLUTE", s.sub(s.math("FRACT", s.mul(a, 9 / math.tau)), .5)); star_ = s.add(s.mul(cell, 1.55), s.math("ABSOLUTE", s.sub(y, 0.0))); cross = s.math("MULTIPLY", s.mul(cell, .7), s.math("ABSOLUTE", y)); p = s.big(s.ramp(s.add(star_, s.mul(cross, 40)), .22, .19), s.big(band(.28, .014), s.big(band(-.28, .014), s.big(band(.36, .03), band(-.36, .03)))))
        if k == 2: p = s.ramp(s.math("SINE", s.add(s.mul(a, 6), s.mul(y, 9))), .62, .70)
        g = s.noise(4, 3); c = s.mix(s.ramp(g, .35, .7), deep, base); glit = s.ramp(s.noise(120, 1), .60, .66); c = s.mix(p, s.mix(.62, c, base), s.mix(s.mul(glit, .6), line, "#ffffff")); s.finish(c, s.add(.06, s.mul(p, .34)), s.add(p, 0), .35, .004)
    for k, (base, print_, rib) in enumerate((("#2b5fd0", "#ffd45a", "#e8343a"), ("#e0393f", "#fff0dc", "#2fae7a"), ("#7a48c8", "#8fe8e0", "#ffc02e"))):
        s = mats.Surface(f"paper{k}"); x, y, z = s.axis(0), s.axis(1), s.axis(2)
        if k == 0: p = s.ramp(s.cells(4.6, random=.35), .24, .20)
        if k == 1: p = s.ramp(s.math("SINE", s.mul(s.add(s.add(x, z), y), 26)), .1, .25)
        if k == 2:
            a = s.math("ARCTAN2", x, z); p = s.ramp(s.math("SINE", s.add(s.mul(y, 34), s.mul(s.math("SINE", s.mul(a, 12)), 1.6))), .45, .6)
        fold = s.noise(3.2, 3, warp=.8); e = s.edge(.02); c = s.mix(p, base, print_); c = s.mix(s.mul(e, .45), c, "#fff6ea"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#1c1030"); s.finish(c, s.add(.34, s.mul(p, -.10)), fold, .5, .03)
        r = mats.Surface(f"ribbon{k}"); w = r.noise(60, 2, r.stretch(1, 4, 1)); r.finish(r.mix(r.mul(r.sub(1.0, r.cavity(.10)), .75), r.mix(r.noise(6, 2), rib, r.mix(.25, rib, "#ffffff")), "#30101c"), .46, w, .3, .004)
    mats.enamel("carpaint", "#e5342c", deep="#b81e25", wear=1.3); s = mats.Surface.all["carpaint"]; x, y, z = s.axis(0), s.axis(1), s.axis(2)
    stripe = s.mul(s.ramp(s.math("ABSOLUTE", x), .075, .068), s.ramp(y, .02, .06)); q = s.math("SQRT", s.add(s.mul(s.sub(z, .10), s.sub(z, .10)), s.mul(s.add(y, .01), s.add(y, .01)))); disc = s.mul(s.ramp(q, .145, .138), s.ramp(s.math("ABSOLUTE", x), .2, .24))
    ring = s.mul(s.ramp(s.math("ABSOLUTE", s.sub(q, .10)), .014, .010), s.ramp(s.math("ABSOLUTE", x), .2, .24)); s.finish(s.mix(ring, s.mix(s.big(stripe, disc), s.color, "#f8ecd2"), "#2b5fd0"), s.rough)
    mats.steel("carrim", "#c9ced6", .28, (3, 3, 3)); mats.leather("carleather", "#7a4a2c", scale=.5); g = mats.Surface("carglass", glass=1.0); g.finish("#a8d8ea", .06)
    s = mats.Surface("ice", glass=1.0); v = s.cells(3.2, "DISTANCE_TO_EDGE"); crack = s.ramp(v, .035, .0); cloud = s.noise(2.4, 5, warp=.8); e = s.edge(.05); c = s.mix(s.ramp(cloud, .32, .68), "#4aa8dc", "#c4efff"); c = s.mix(s.mul(crack, .7), c, "#ffffff"); c = s.mix(e, c, "#ffffff"); s.finish(c, s.add(.08, s.mul(s.ramp(cloud, .5, .75), .22)), s.add(cloud, s.mul(crack, .6)), .4, .02)
    s = mats.Surface("eggshell"); x, z = s.axis(0), s.axis(2); inside = s.ramp(s.normal(1), .1, -.1); pore = s.cells(46, random=1.0); sp = s.ramp(s.noise(16, 4), .62, .70); c = s.mix(s.noise(3, 4), "#c2a47c", "#d6bd94"); c = s.mix(s.mul(sp, .5), c, "#a07850")
    # Tyre prints: two rows of slanted blocks like on the wheel, but larger, so that they can be read on a small tablet.
    ang = .5; u = s.add(s.mul(x, math.cos(ang)), s.mul(z, math.sin(ang))); w = s.sub(s.mul(z, math.cos(ang)), s.mul(x, math.sin(ang))); aw = s.math("ABSOLUTE", w); block = s.ramp(s.math("SINE", s.mul(s.add(u, s.mul(aw, .55)), 19)), -.45, -.20); row = s.mul(s.ramp(aw, .345, .325), s.ramp(aw, .028, .046)); wearn = s.ramp(s.noise(6, 5), .20, .36); pr = s.mul(s.mul(block, row), wearn)
    c = s.mix(s.mul(s.ramp(aw, .37, .34), .30), c, "#6a5248"); c = s.mix(s.mul(pr, .96), c, "#241c22"); c = s.mix(inside, c, "#ead8ba"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .5), c, "#8a6a58"); s.finish(c, s.add(.42, s.mul(pr, .3)), s.sub(s.ramp(pore, 0, .35), s.mul(pr, .6)), .3, .006)
    mats.plain("sugar", "#fff8f2", .22, vary=.06)


ALL = {"land0": lambda s: land(s, 0), "land1": lambda s: land(s, 1), "land2": lambda s: land(s, 2), "wheel": lambda s: tyre(s, .70, .42, "rimsteel", "hubyellow"), "star": star,
       "ornament0": lambda s: ornament(s, 0), "ornament1": lambda s: ornament(s, 1), "ornament2": lambda s: ornament(s, 2), "present0": lambda s: present(s, 0), "present1": lambda s: present(s, 1), "present2": lambda s: present(s, 2),
       "racecar": racecar, "icechunk": icechunk, "shell0": lambda s: shard(s, 0), "shell1": lambda s: shard(s, 1), "shell2": lambda s: shard(s, 2), "sprinkle": sprinkle}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("floats", 1024, ao=.08, margin=.0032); surfaces()
    for i, n in enumerate(names): st.model(n, ((i % 6) * 8.0, 0, (i // 6) * -8.0)); ALL[n](st)
    say(st.triangles()); st.heavy(20); V = []
    for n in names:
        p = tuple(st.place[n]); s = {"l": 3.0, "w": 1.9, "s": 2.2, "o": 2.0, "p": 2.0, "r": 2.7, "i": 2.1}[n[0]]; s = .5 if n == "sprinkle" else 1.8 if n == "star" else s
        V += [(35, 22, p, s)] + ([(215, -18, p, s)] if len(names) < 6 else [])
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/floats-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=16, size=480)
    if "bake" in DO: st.bake(tint=(.32, .32, .46))
    if "bake" in DO or "mesh" in DO: st.write((68, 68))
