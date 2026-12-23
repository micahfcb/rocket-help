"""The huge friendly animal that sleeps around the red planet. Its back is the mountain ridge.
    python art/sleeper.py <picture folder> [clay|color|bake|mesh|count] [to=<folder for the files>]

It is sculpted lying straight, in metres: x to its right side, y up, z from the nose (0) to the tail (57). The scene bends
it around the globe (src/scene/cast/sleeper.ts), so every place on it can be named with three simple numbers.

Checklist, written before the first shape
 1. First sight: land. Layers of sandstone, gullies, dust on everything that looks up, slabs of rock along the crest.
 2. Second sight: an animal. The gullies are ribs, the slabs are plates of a back, the caves are nostrils.
 3. Dear, never scary: an old kind dog the size of a mountain. Cream muzzle, heavy lids, floppy ears, round paws, one crooked tooth.
 4. The back rises and falls: shoulders, belly, high haunch, then a long calm tail. No even sausage.
 5. The head lies on the ground. Head and jaw are one skin, sculpted with the mouth open. The scene closes it: the cheeks fold.
 6. The mouth is a round, soft gate. Tongue and palate are soft rose, small round teeth, amber light from deep inside.
 7. Paint: brick, rust, plum and cream in layers on the back. Along the neck the layers fade into short fur. No bare skin.
 8. Teal only as small lichen on the plates. It belongs to the springs of the planet.
 9. The foot of everything runs into the sand, 0.6 m deep, with dust drifted against it.
10. Seen from 11 m above the ground: forms are large and few, detail only where the player flies near (head, ear, paws).
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import studio
from studio import Studio, say
import mats
from village import _fine

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]
studio.MODELS = next((a[3:] for a in sys.argv if a.startswith("to=")), studio.MODELS)
rnd = np.random.RandomState(5)
HI = lambda d, a, b: a if d else b
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
gauss = lambda x, m, w: np.exp(-((x - m) / w) ** 2)

# half width and height of the body along z
Z = [7.6, 9.0, 11.5, 15.0, 19.0, 23.0, 26.0, 29.5, 33.0, 37.0, 42.0, 48.0, 54.0, 57.0]
W = [2.85, 3.3, 3.9, 4.5, 4.7, 4.3, 4.2, 4.6, 3.9, 2.7, 1.9, 1.35, .95, .5]
T = [4.0, 4.45, 5.0, 5.4, 5.3, 4.7, 4.8, 5.7, 4.7, 3.2, 2.3, 1.6, 1.05, .55]
HINGE = np.array([0, 2.2, 6.2])          # the upper head turns here
OPEN = math.radians(26)                  # how far the mouth stands open in this model. `head` places are given with a closed mouth.


# ------------------------------------------------------------------ the mouth. src/scene/cast/sleeper.ts has the same formulas

def polar(p):
    """Distance from the hinge, and the angle above the line of the lips. The angle is 0 at the lower lip and OPEN at the upper one."""
    y, z = p[:, 1] - HINGE[1], HINGE[2] - p[:, 2]; far = np.hypot(y, z); a = np.arctan2(y, z); x = np.abs(p[:, 0])
    line = np.radians(-10.5 - 3.4 * gauss(far, 4.55, .75) - .6 * smoothstep(4.6, 5.8, far) + 1.8 * gauss(x, 0, .34) * smoothstep(4.8, 5.6, far)); return far, a, a - line


def follow(p):
    """How much a place goes with the upper head: 0 for the jaw, 1 for the head, between them in the cheeks and the neck."""
    far, a, b = polar(p); e = np.radians(26) * smoothstep(3.5, 1.6, far); return np.clip((b + e) / (OPEN + 2 * e), 0, 1) * (1 - smoothstep(math.radians(105), math.radians(175), a))


def swing(p, angle):
    """Turns points around the hinge. Positive opens."""
    c, s = np.cos(angle), np.sin(angle); y, z = p[:, 1] - HINGE[1], p[:, 2] - HINGE[2]; return np.stack([p[:, 0], HINGE[1] + y * c - z * s, HINGE[2] + y * s + z * c], 1)


opened = lambda g: Geo(swing(g.v, OPEN), g.f, g.seams)
UP = np.array([[1, 0, 0], [0, math.cos(OPEN), -math.sin(OPEN)], [0, math.sin(OPEN), math.cos(OPEN)]])


# ------------------------------------------------------------------ soft solids as distances

def egg(p, c, r): q = p - np.array(c, float); r = np.array(r, float); a = np.linalg.norm(q / r, axis=1); return a * (a - 1) / np.maximum(np.linalg.norm(q / r ** 2, axis=1), 1e-6)


def soft_or(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25


def soft_and(a, b, k): return -soft_or(-a, -b, k)


def skin_of(field, lo, hi, step):
    """The surface where a field is 0, as calm four-sided faces."""
    ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]; n = [len(a) for a in ax]; F = np.empty(n, np.float32)
    for i, x in enumerate(ax[0]): Y, Z = np.meshgrid(ax[1], ax[2], indexing="ij"); F[i] = field(np.stack([np.full(Y.size, x), Y.ravel(), Z.ravel()], 1)).reshape(Y.shape)
    ins = F < 0; total, hits = np.zeros([k - 1 for k in n] + [3], np.float32), np.zeros([k - 1 for k in n], np.float32); c = lambda A, d: A[d[0]:n[0] - 1 + d[0], d[1]:n[1] - 1 + d[1], d[2]:n[2] - 1 + d[2]]
    for k in range(3):
        for u in (0, 1):
            for v in (0, 1): a = np.insert([u, v], k, 0); b = np.insert([u, v], k, 1); f0, f1 = c(F, a), c(F, b); m = (f0 < 0) != (f1 < 0); t = np.where(m, f0 / np.where(m, f0 - f1, 1), 0); w = np.stack([np.full(m.shape, float(a[j])) if j != k else t for j in range(3)], -1); total += w * m[..., None]; hits += m
    m = hits > 0; idx = -np.ones(m.shape, int); idx[m] = np.arange(m.sum()); V = np.argwhere(m) + total[m] / hits[m][:, None]; faces = []
    for k in range(3):
        u, v = [j for j in range(3) if j != k]; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[k] = slice(0, -1); s1[k] = slice(1, None); d = ins[tuple(s0)] != ins[tuple(s1)]; at = np.argwhere(d); at = at[(at[:, u] > 0) & (at[:, v] > 0) & (at[:, u] < n[u] - 1) & (at[:, v] < n[v] - 1)]; e, g = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
        q = np.stack([idx[tuple((at - e - g).T)], idx[tuple((at - g).T)], idx[tuple(at.T)], idx[tuple((at - e).T)]], 1); inside = ins[tuple(at.T)] ^ (k == 1); q[~inside] = q[~inside][:, ::-1]; faces.append(q)
    return Geo(V * step + np.array(lo), np.concatenate(faces).tolist(), [])


def part(g, marks, k, sign=1):
    """The part of a surface where mark k is above 0 (or below, with sign -1), cut cleanly along the line. Gives the marks of the new points too."""
    h = marks[k] * sign; v = [g.v]; M = np.stack(marks, 1); extra, new, faces, n = [], {}, [], len(g.v)
    def mid(a, b):
        key = (min(a, b), max(a, b))
        if key not in new: t = h[a] / (h[a] - h[b]); new[key] = n + len(extra); extra.append((g.v[a] * (1 - t) + g.v[b] * t, M[a] * (1 - t) + M[b] * t))
        return new[key]
    for q in g.f:
        up = [h[i] > 0 for i in q]
        if all(up): faces.append(list(q))
        elif any(up):
            o = []
            for a, b, u, w in zip(q, list(q[1:]) + [q[0]], up, up[1:] + up[:1]):
                if u: o.append(a)
                if u != w: o.append(mid(a, b))
            if len(o) > 2: faces.append(o)
    if extra: v.append(np.array([e[0] for e in extra])); M = np.concatenate([M, np.array([e[1] for e in extra])])
    return Geo(np.concatenate(v), faces, []), list(M.T)


def solid(p):
    """Head and jaw with a closed mouth."""
    x = np.abs(p[:, 0]); q = np.stack([x, p[:, 1], p[:, 2]], 1); d = egg(q, (0, 3.35, 6.0), (2.70, 2.05, 2.45))          # the wide brow
    for c, r_, k in (((1.70, 2.15, 5.2), (1.30, 1.35, 1.75), .7), ((0, 2.10, 2.95), (1.72, 1.12, 2.25), .8), ((.80, 1.62, 1.80), (1.08, .86, 1.36), .35), ((0, 2.95, 3.35), (.72, .50, 2.0), .5), ((1.16, 4.42, 4.55), (1.0, .50, .85), .45), ((1.40, 2.92, 3.80), (.95, .42, .60), .30), ((0, 2.2, 8.6), (2.35, 1.80, 2.6), 1.2)): d = soft_or(d, egg(q, c, r_), k)
    j = egg(q, (0, .72, 3.5), (1.62, .98, 2.75))
    for c, r_, k in (((0, .66, 1.45), (1.12, .72, .92), .5), ((0, 1.0, 6.6), (2.35, 1.6, 2.1), 1.0)): j = soft_or(j, egg(q, c, r_), k)
    d = soft_and(d, -(np.linalg.norm(q - EYES[0][1], axis=1) - EYE * 1.03), .12); return soft_or(d, j, .22)          # with sockets for the eyes


def cavity(p):
    """The open mouth: the gap between the lips, and a soft round room that runs into the throat."""
    far, a, b = polar(p); gap = np.maximum(np.maximum(-b, b - OPEN) * far, 3.15 - far); return soft_or(soft_and(gap, np.abs(p[:, 0]) - 9, .1), egg(p, (0, 2.22, 4.5), (1.26, 1.42, 3.7)), .30)


def muzzle(p):
    """Head, jaw and mouth in the pose of this model."""
    return soft_and(solid(swing(p, -OPEN * follow(p))), -cavity(p), .16)


def smooth_table(z, table):
    """A soft curve through the table, without overshoot."""
    k = np.linspace(-1.6, 1.6, 9); w = np.exp(-k ** 2); return sum(np.interp(z + a, Z, table) * b for a, b in zip(k, w)) / w.sum()


def loft(nz, na, back=0.0):
    """The trunk: rings from the neck to the tip of the tail. Flanks bulge, the crest is a little sharper than a circle."""
    zs = np.linspace(Z[0], Z[-1], nz); v = []
    for z in zs:
        w, t = float(smooth_table(z, W)), float(smooth_table(z, T))
        for a in np.linspace(-.30, math.pi + .30, na):
            c, s = math.cos(a), math.sin(a); x = w * np.sign(c) * abs(c) ** .82; y = t * (abs(s) ** .90 if s > 0 else -abs(s) * .9); v.append((x, y - .0, z))
    f = [(i * na + j, i * na + j + 1, (i + 1) * na + j + 1, (i + 1) * na + j) for i in range(nz - 1) for j in range(na - 1)] + [((i + 1) * na - 1, i * na, (i + 1) * na, (i + 2) * na - 1) for i in range(nz - 1)] + [tuple(range(na))[::-1], tuple(range((nz - 1) * na, nz * na))]
    g = Geo(v, f, []); return g if normals(g)[na // 2][1] > 0 else g.flip()


def blob(c, r, sub=4): return ico(1, sub).scale(*r).move(*c)


def limbs(s):
    """Haunch, folded hind leg, shoulder, and the arm that lies under the chin."""
    return [blob((s * 3.7, 2.3, 29.3), (1.75, 2.5, 3.0)), blob((s * 4.7, .75, 26.6), (1.05, .95, 2.4)), *[blob((s * (4.35 + .62 * i), .62, 24.3 + .18 * abs(i - 1)), (.46, .62, .72), 3) for i in range(3)],
            blob((s * 3.5, 2.3, 12.4), (1.35, 2.2, 2.1)), blob((s * 4.0, 1.0, 10.2), (.90, .95, 1.8))]


def paw(st, s):
    """The arm that lies beside the chin, with round toes and dark pads."""
    toes = [np.array([s * (2.92 + .66 * i), .64, 3.30 - .22 * (i == 1)]) for i in range(3)]; parts = lambda k: [blob((s * 3.95, 1.0, 8.0), (.86, .92, 2.2), k), blob((s * 3.58, .86, 4.75), (1.10, .92, 1.55), k), *[blob(t, (.46, .62, .74), k) for t in toes]]
    first = len(st.his), len(st.los); g = melt(parts(4), .05, 8); p = g.v; g = push(g, .07 * strands(p, 3) - .10 * sum(gauss(p[:, 0], s * (3.25 + .66 * i), .07) for i in range(2)) * smoothstep(4.3, 3.6, p[:, 2])); st.hi(g, "pawfur", hard=180)
    st.hi(join(*[(lambda g: push(g, fbm(g.v, 3, 2, 4) * .02))(blob(t + [0, -.20, -.56], (.33, .30, .22))) for t in toes]), "pad", hard=180); st.lo(ground_cut(reduce(melt(parts(3), .14, 7), 340), -.2), "pawfur", cage=.17, dens=1.0); alone(st, (s * 16, -16, 0), *first)


EYE = 1.06          # a large ball that sits deep, so that the lid is a flat curve and no round button
EYES = [(s, np.array([s * 1.18, 3.62, 3.94]) - unit((s * .40, .10, -.90)) * .50, unit((s * .40, .10, -.90))) for s in (1, -1)]


def rocky(p):
    """How much a place looks like rock: none in the face, all on the back."""
    return smoothstep(7.6, 12.5, p[:, 2]) * (1 - .55 * smoothstep(1.2, .4, p[:, 1]) * (np.abs(p[:, 0]) > 3.2))


def strands(p, seed=0):
    """Short dense fur: locks that run back from the nose and hang down on the sides."""
    w = np.stack([p[:, 0] * 3.2 + .5 * noise(p, .9, seed), p[:, 1] * 2.6 + p[:, 2] * .8 * smoothstep(.4, 1.6, np.abs(p[:, 0])), p[:, 2] * .85], 1); return np.abs(noise(w, 1.0, seed + 1)) * 1.6 + .55 * np.abs(noise(w * [2.2, 2.2, 1.5], 1.0, seed + 2))


def weather(g):
    p = g.v; n = normals(g); rock = rocky(p); steep = 1 - smoothstep(.55, .92, n[:, 1])
    warp = .55 * noise(p, .16, 3) + .22 * noise(p, .55, 4); h = (p[:, 1] + warp + .06 * np.abs(p[:, 0])) / .62; fr = h - np.floor(h); shelf = smoothstep(.0, .22, fr) * smoothstep(1.0, .62, fr)          # shelves of sandstone
    hard = .5 + .5 * np.sin(np.floor(h) * 2.4 + 1); rib = np.cos((p[:, 2] + .25 * p[:, 1] + .4 * noise(p, .2, 6)) * TAU / 1.75); flank = smoothstep(.10, .5, p[:, 1] / 5.4) * smoothstep(5.2, 3.6, p[:, 1])
    a = rock * steep * (shelf * (.10 + .16 * hard) - .10) + rock * flank * (gauss(p[:, 2], 18.5, 6.5) * .20 + .05) * rib + rock * (fbm(p, .8, 4, 8) * .10 - np.maximum(0, noise(p, 1.6, 12) - .35) * .35)
    return push(g, a + (1 - rock) * (.13 * strands(p) + .05 * fbm(p, .8, 2, 5)))


def ground_cut(g, low=-.60):
    """Without the faces that lie deep in the sand."""
    return Geo(g.v, [q for q in g.f if g.v[list(q), 1].max() > low + .02], [])


def alone(st, off, his, los):
    """While baking, moves the parts added since these counts to an empty place, so that nothing that crosses them leaves marks."""
    if "bake" not in DO: return
    key = f"alone{off}"; st.place[key] = st.place["sleeper"] + np.array(off, float)
    for i in range(his, len(st.his)): st.his[i] = (*st.his[i][:3], key)
    for p in st.los[los:]: p.aside = np.array(off, float)


def body(st):
    parts = lambda n, a, k: [loft(n, a)] + [b for s in (1, -1) for b in limbs(s)]
    fine = melt(parts(260, 60, 4), .085, 10); st.hi(weather(fine), "hide", hard=180)
    low = reduce(melt(parts(120, 40, 3), .24, 8), 1700); st.lo(ground_cut(low), "hide", cage=.55, dens=.85); alone(st, (0, -60, 0), 0, 0)


def head(st):
    st.bone("head", HINGE); lo_, hi_ = (-3.4, -.9, .1), (3.4, 6.6, 9.4); g = skin_of(muzzle, lo_, hi_, .05); p = g.v; far, _, b = polar(p); out = solid(swing(p, -OPEN * follow(p))); mouth = -cavity(p) > out + .02; rim = mouth & (out > -.17); shut = swing(p, -OPEN * follow(p)); fur = (1 - mouth) * smoothstep(1.9, 3.6, shut[:, 2])
    g = push(g, fur * (.15 * strands(shut) - .13) + (~mouth) * (.035 * strands(shut * [1.5, 1.5, 1.5], 7) + .02 * fbm(shut, 1.2, 2, 6)) - (~mouth) * .10 * gauss(shut[:, 0], 0, .07) * smoothstep(2.4, 1.2, shut[:, 2]) * (shut[:, 1] < 2.3) + (mouth & ~rim) * .05 * np.sin(p[:, 2] * 7) * (b > OPEN * .5))
    first = len(st.his), len(st.los); marks = [-cavity(p) - out - .02, out + .15 + .03 * noise(p, 1.5, 4), b - OPEN / 2]; fur_, m = part(g, marks, 0, -1); inside_, mi = part(g, marks, 0); st.hi(part(fur_, m, 2)[0], "face", hard=180); st.hi(part(fur_, m, 2, -1)[0], "jawfur", hard=180); st.hi(part(inside_, mi, 1)[0], "lipline", hard=180); st.hi(part(inside_, mi, 1, -1)[0], "gum", hard=180)
    low = ground_cut(reduce(skin_of(muzzle, lo_, hi_, .13), 1950), -.25); low = Geo(low.v, [q for q in low.f if low.v[list(q), 2].min() < 8.9], []); c = np.array([low.v[list(q)].mean(0) for q in low.f]); inner = (-cavity(c) > solid(swing(c, -OPEN * follow(c))) + .02) & (solid(swing(c, -OPEN * follow(c))) < -.15); pick = lambda w: Geo(low.v, [q for q, i in zip(low.f, inner) if i == w], [])
    st.lo(pick(False), "skin", cage=.32, dens=1.45); st.lo(pick(True), "gum", cage=.16, dens=.55); alone(st, (0, -30, 0), *first)
    both = lambda make, mat, bone, off, **kw: (st.both(lambda k: opened(make(k)), mat, bone=bone, **kw), st.apart(off) if "bake" in DO else None)
    def nose(d):          # a smooth boulder with two caves
        g = (ico(1, 5) if d else ball(1.0, 14, 8)).scale(.98, .62, .66); g = Geo(g.v * np.stack([1 + .16 * g.v[:, 1], np.ones(len(g.v)), np.ones(len(g.v))], 1), g.f, g.seams).move(0, 2.56, 1.0)
        if d:
            for s in (1, -1): g = push(g, -.30 * smoothstep(.27, .11, np.linalg.norm((g.v - [s * .42, 2.52, .40]) * [1, .85, .6], axis=1)))
            g = push(g, fbm(g.v, 2.2, 3, 4) * .025 - .05 * gauss(g.v[:, 0], 0, .05) * (g.v[:, 1] < 2.55))
        return g
    both(nose, "nose", "head", (0, -20, 0), cage=.14, dens=1.2)
    for s, c, d in EYES:
        nm = "L" if s > 0 else "R"; side = unit(np.cross(d, [0, 1, 0])); up = np.cross(side, d); side, up = side * math.cos(.16) - s * up * math.sin(.16), up * math.cos(.16) + s * side * math.sin(.16)          # the outer corners hang a little: a kind look
        st.bone("lid" + nm, swing(c[None], OPEN)[0], rot=UP @ np.stack([side, up, np.cross(side, up)], 1), parent="head"); both(lambda k: ball(EYE, HI(k, 90, 14), HI(k, 50, 7)).rot("x", 90).move(*c), "eye", "head", (s * 12, 12, 0), cage=.05, dens=.9)
        at = lambda a, b: d * (math.cos(a) * math.cos(b)) + side * (math.sin(a) * math.cos(b)) + up * math.sin(b)
        edge = lambda a: -.21 - .16 * math.cos(a * 1.3)          # the closed line, curved like a smile
        def lid(k):          # a heavy lid that follows the eye, with the fur and the paint of the face and one soft fold
            m, q = HI(k, 90, 14), HI(k, 60, 5); rows = [(.985, 0.0)] + [(1.045, j / q) for j in range(q + 1)]; v = []
            for r, t in rows:
                for i in range(m + 1): a = -1.70 + 3.40 * i / m; b = edge(a) + (2.10 - edge(a)) * t; v.append(c + at(a, b) * EYE * (r + (.030 * math.exp(-((t - .03) / .05) ** 2) if k and r > 1 else .02 * (t < .2) * (r > 1))))
            f = [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(len(rows) - 1) for i in range(m)]; g = Geo(v, f, []); mid = normals(g)[(q // 2) * (m + 1) + m // 2]; g = g if mid @ d > 0 else g.flip()
            if k: j = np.repeat([t for _, t in rows], m + 1); g = push(g, -.055 * gauss(j, .27, .022) + .030 * gauss(j, .21, .04) - .022 * gauss(j, .37, .015) + (.12 * strands(g.v, 11) - .06) * smoothstep(.05, .22, j))
            return g
        st.hi(opened(lid(True)), "face"); st.lo(opened(lid(False)), "lid", bone="lid" + nm, cage=.17, dens=1.25); alone(st, (s * 12, 18, 0), len(st.his) - 1, len(st.los) - 1)
        def lashes(k):          # a dark line along the lower edge, thick in the middle, and seven short strokes: it reads from far
            on = lambda a: at(a, edge(a) - .015); t = np.linspace(-1.35, 1.35, HI(k, 40, 9)); out = [sweep([c + on(a) * EYE * 1.050 for a in t], .035 + .040 * np.cos(t * 1.1), HI(k, 12, 3), up=tuple(d), caps=False)]
            for a in np.linspace(-1.05, 1.05, 7): w = on(a); o = unit(w - up * .75 + side * a * .25); out.append(sweep([c + w * EYE * 1.04, c + w * EYE * 1.04 + o * .14, c + w * EYE * 1.04 + o * .27 + up * .04], [.045, .034, .006], HI(k, 10, 3), up=tuple(side), caps=False))
            return join(*out)
        both(lashes, "lash", "lid" + nm, (s * 12, 24, 0), cage=.03, dens=.8)
        root = np.array([s * 2.05, 4.35, 6.35]); st.bone("ear" + nm, swing(root[None], OPEN)[0], rot=UP, parent="head")          # the ear: a long soft leaf that hangs over the cheek
        def ear(k, s=s):
            n, m = HI(k, 80, 11), HI(k, 30, 4); mid = spline([root, (s * 2.62, 4.50, 6.40), (s * 3.10, 3.80, 6.45), (s * 3.24, 2.80, 6.50), (s * 3.12, 1.65, 6.40)], n); t = np.linspace(0, 1, n); wd = np.interp(t, np.linspace(0, 1, 21), np.maximum(spline([(0, .55), (.2, .95), (.6, 1.42), (.85, 1.18), (1, .10)], 21)[:, 1], .1)); wd = np.maximum(wd * np.sqrt(np.clip((1.004 - t) / .16, 0, 1)), .06)
            tn = np.gradient(mid, axis=0); tn /= np.linalg.norm(tn, axis=1)[:, None]; sd = np.cross(tn, [s * .80, .60, 0]); sd /= np.linalg.norm(sd, axis=1)[:, None]; no = np.cross(sd, tn); no *= np.sign(no @ [s * .80, .60, 0])[:, None]; v = []
            for sg in (1, -1):
                for i in range(n):
                    for j in range(m + 1): q = math.sin((j / m * 2 - 1) * math.pi / 2); v.append(mid[i] + sd[i] * q * wd[i] + no[i] * (sg * .27 * max(1 - q * q, 0) ** .5 - .26 * q * q * min(1, wd[i])))
            C = (m + 1) * n; f = [(b, b + 1, b + m + 2, b + m + 1) if o == 0 else (b + m + 1, b + m + 2, b + 1, b) for o in (0, 1) for i in range(n - 1) for j in range(m) for b in (o * C + i * (m + 1) + j,)]
            g = Geo(v, f, []); g = g if (normals(g)[:C] * np.repeat(no, m + 1, 0)).sum() > 0 else g.flip(); return push(g, (.09 * strands(g.v[:, [2, 0, 1]], 5) + fbm(g.v, .9, 3, 6) * .04) * (np.arange(len(g.v)) < C)) if k else g
        both(ear, "ear", "ear" + nm, (s * 14, 6, 0), cage=.24, dens=1.0)
    tufts(st)


def tufts(st):
    """Locks of fur that stand out of the outline: cheeks, brow, chin and the crown between the stones."""
    q = np.random.RandomState(8); P = []
    for s in (1, -1):
        P += [((s * x, y, z), (s * .55, -.35 + .25 * (y > 2), 1.0), L) for x, y, z, L in ((2.62, 2.75, 5.35, .75), (2.82, 2.10, 5.6, .95), (2.62, 1.45, 5.7, .90), (2.25, 1.0, 5.5, .75), (2.85, 2.5, 6.2, .9), (2.75, 1.7, 6.4, .9))]
    first = len(st.his), len(st.los)
    for a, way, L in P:
        a = np.array(a, float); way = unit(np.array(way) + q.normal(size=3) * .12); n = unit(np.cross(way, np.cross([a[0] * .6, .5, 0] if abs(a[0]) > .1 else [0, 1, .01], way))); line = [a - way * .25, a + way * L * .45 + n * .10, a + way * L - n * .02]
        make = lambda d: (lambda g: push(g, .10 * np.abs(noise(g.v @ np.stack([np.cross(way, n), n, way * .25], 1), 7, 3)) - .02) if d else g)(sweep(spline(line, HI(d, 24, 3)), np.interp(np.linspace(0, 1, HI(d, 24, 3)), [0, .45, 1], [.24, .19, .015]), HI(d, 24, 4), up=tuple(np.cross(way, n)), caps=False, shape=lambda t: 1 - .45 * abs(math.cos(t))))
        jaw = a[1] < 1; g, l = make(True), make(False); st.hi(g if jaw else opened(g), "jawfur" if jaw else "face"); st.lo(l if jaw else opened(l), "skin", cage=.10, dens=.6)
        alone(st, (24 + 3 * (len(st.los) % 6), 40 + 3 * (len(st.los) // 6), 0), len(st.his) - 1, len(st.los) - 1)


def jaw(st):
    def tongue(d):
        n, m = HI(d, 60, 9), HI(d, 28, 6); v = []
        for i in range(n + 1):
            t = i / n; z = 1.62 + 5.2 * t; w = .92 * min(1, math.sqrt(max(0, 1 - (1 - min(1, t * 4.2 + .06)) ** 2)))
            for j in range(m + 1): q = j / m * 2 - 1; v.append((q * w, .92 + .20 * float(smoothstep(.0, .25, t)) + .75 * float(smoothstep(.45, 1, t)) + .16 * (1 - q * q) - .12 * gauss(q, 0, .14) - .22 * (abs(q) == 1 or i == 0), z))
        g = Geo(v, [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)], []); g = g if normals(g)[len(v) // 2][1] > 0 else g.flip(); return push(g, fbm(g.v, 3, 3, 9) * .02) if d else g
    st.both(tongue, "tongue", cage=.10, dens=.9); st.apart((0, 30, 0)) if "bake" in DO else None
    peg = lambda d, r: (ico(1, 4) if d else ball(1, 6, 4)).scale(*r); first = len(st.his), len(st.los)
    for i in range(6): a = math.radians((i - 2.5) * 21); st.both(lambda d: peg(d, (.17, .20, .13)).rot("y", -math.degrees(a)).move(1.06 * math.sin(a), 1.00 + .20 * abs(math.sin(a)), 2.70 - 1.50 * math.cos(a)), "bone", cage=.04, dens=.5)
    for i in range(4): a = math.radians((i - 1.5) * 26); st.both(lambda d: opened(peg(d, (.16, .20, .12)).rot("y", -math.degrees(a)).move(1.08 * math.sin(a), 1.22, 2.62 - 1.62 * math.cos(a))), "bone", bone="head", cage=.04, dens=.5)
    fang = lambda g: Geo(g.v * np.stack([.19 * (1 + .24 * g.v[:, 1]), np.full(len(g.v), .40), .16 * (1 + .20 * g.v[:, 1])], 1), g.f, g.seams).rot("z", 9).rot("x", -5).move(.72, .96, .73)
    st.both(lambda d: opened(fang(ico(1, 4) if d else ball(1, 9, 6))), "tooth", bone="head", cage=.05, dens=.9)          # the crooked one: broad at the root under the lip, its tip looks out even in sleep
    for i in range(first[0], len(st.his)): alone_one(st, i, first[1] + i - first[0], (0, 52 + 2 * (i - first[0]), 0))


def alone_one(st, his, los, off):
    if "bake" in DO: g, mat, hard, m = st.his[his]; key = f"{m}|{off}"; st.place[key] = st.place["sleeper"] + np.array(off, float); st.his[his] = (g, mat, hard, key); st.los[los].aside = np.array(off, float)


def plates(st):
    """Slabs of rock in two rows along the crest. The largest stand over the ribs."""
    hi = []
    for x, y, z, h, tw in ((.62, 5.02, 6.1, .62, 8), (-.62, 5.08, 6.5, .85, -14)):          # small ones between the ears
        o = [(-.45 * h, -.35), (.45 * h, -.35), (.42 * h, .45 * h), (.06, h), (-.40 * h, .55 * h)]; g = opened(prism(o, .28).rot("y", 90 + tw).rot("z", -x * 18).move(x, y, z)); st.lo(g, "plate", bone="head", cage=.10, dens=.8, hard=30); f = _fine(bevel(g, .05, 2, 20), .07); hi.append(push(f, fbm(f.v, 2, 3, 77) * .05))
    z = 9.9; i = 0
    while z < 50:
        s = 1 if i % 2 else -1; h = float(np.interp(z, [9.5, 13, 19, 25, 30, 36, 44, 53], [.75, 1.6, 2.5, 2.2, 2.0, 1.35, .85, .45])) * rnd.uniform(.88, 1.1); w = h * rnd.uniform(.80, 1.0) + .12; t = float(smooth_table(z, T)); wd = float(smooth_table(z, W)); x = s * min(.95, wd * .30)
        o = [(-.50, -.45), (.50, -.45), (.56, .12), (.40, .62), (.08, 1.0), (-.26, .82), (-.54, .28)]; o = [(a * w * rnd.uniform(.92, 1.08), b * h * rnd.uniform(.94, 1.05)) for a, b in o]; thick = .22 + .10 * h
        g = prism(o, thick); g = cut(g, [((0, h * .55, thick * .5), unit((rnd.uniform(-.2, .2), .16, 1))), ((0, h * .55, -thick * .5), unit((rnd.uniform(-.2, .2), .16, -1)))])
        place = lambda g: g.rot("y", 90 + rnd_turn).rot("z", -s * 15).move(x, t - .10, z); rnd_turn = float(rnd.uniform(-14, 14)); lo = place(g); keep = [q for q in lo.f if lo.v[list(q), 1].max() > t - .25]; st.lo(Geo(lo.v, keep, lo.seams), "plate", cage=.13, dens=.8, hard=30)
        f = _fine(bevel(g, .05, 2, 20), .085); p = f.v; lay = (p[:, 1] + .12 * noise(p, 1.1, i)) / .20; f = push(f, fbm(p, 1.7, 3, i) * .05 - (lay - np.floor(lay)) ** 2 * .035 - np.maximum(0, noise(p, 2.4, 40 + i) - .32) * .22); hi.append(place(f)); z += .60 * w + .72; i += 1
    st.hi(join(*hi), "plate", hard=60)


def tuft(st):
    """The tip of the tail: a bush of dry leaves that could be a plant."""
    tip = np.array([0, .75, 56.4]); st.bone("tail", tip); hi = []
    for i in range(9):
        a = i / 9 * TAU + .3; lean = .9 if i % 2 else .45; L = 1.75 if i % 2 else 2.1; out = np.array([math.sin(a) * lean, 1.0, .75 + math.cos(a) * lean * .8]); out = unit(out)
        def leaf(d):
            n, m = HI(d, 24, 3), HI(d, 8, 1); sd = unit(np.cross(out, [.1, .2, 1])); v = []
            for k in range(n + 1):
                t = k / n; c = tip + out * L * t + np.array([0, -.5 * t * t, .35 * t * t]); w = .30 * math.sin(math.pi * min(1, .14 + .84 * t)) + .01
                for j in range(m + 1): q = j / m * 2 - 1; v.append(c + sd * q * w)
            f = [(k * (m + 1) + j, k * (m + 1) + j + 1, (k + 1) * (m + 1) + j + 1, (k + 1) * (m + 1) + j) for k in range(n) for j in range(m)]; g = Geo(v, f, []); return join(g, Geo(g.v - unit(np.cross(sd, out)) * .02 * 0, [q[::-1] for q in f], []))
        st.both(leaf, "leaf", bone="tail", cage=.04, dens=.6)


def shut(s):
    """The paint of the upper head uses places with a closed mouth."""
    y, z = s.sub(s.axis(1), float(HINGE[1])), s.sub(s.axis(2), float(HINGE[2])); c, k = math.cos(OPEN), math.sin(OPEN); n = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.axis(0), n.inputs[0]); s.l.new(s.add(s.add(s.mul(y, c), s.mul(z, k)), float(HINGE[1])), n.inputs[1]); s.l.new(s.add(s.sub(s.mul(z, c), s.mul(y, k)), float(HINGE[2])), n.inputs[2]); s.pos = n.outputs[0]; return s


def furry(s, a, b, tip, dark):
    """Short fur: two tones in soft patches, light tips, dark between the locks."""
    lock = s.noise(1.0, 3, s.stretch(4.6, 3.6, .95), warp=.35); fine = s.noise(1.0, 3, s.stretch(12, 10, 2.2)); c = s.mix(s.noise(.7, 4), a, b); c = s.mix(s.mul(s.ramp(lock, .50, .68), .55), c, tip); c = s.mix(s.mul(s.ramp(lock, .44, .30), .55), c, dark); return s.mix(s.mul(s.ramp(fine, .52, .70), .35), c, tip)


def surfaces():
    def dusty(s, c, amount=.85):
        up = s.mul(s.ramp(s.normal(1), .58, .90), s.ramp(s.noise(.55, 5), .34, .60)); foot = s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(.5, 3), .5), 1.1)), .75, .10); return s.mix(s.mul(s.big(up, foot), amount), c, s.mix(s.noise(1.2, 3), "#c98c56", "#ecc48c"))
    s = mats.Surface("hide"); s.soft = .10; warp = s.add(s.mul(s.noise(.16, 3), 2.0), s.mul(s.noise(.6, 3), .5)); h = s.add(s.axis(1), warp); n = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.mul(h, 1.0), n.inputs[1])
    a = s.noise(1.15, 2, n.outputs[0]); b = s.noise(3.1, 2, n.outputs[0]); c = s.mix(s.ramp(a, .36, .50), "#5a2a3e", "#964430"); c = s.mix(s.ramp(a, .52, .64), c, "#c47446"); c = s.mix(s.mul(s.ramp(b, .58, .66), .75), c, "#f0d0a0"); c = s.mix(s.mul(s.ramp(b, .42, .34), .60), c, "#4c2438")
    bare = s.ramp(s.add(s.axis(2), s.mul(s.sub(s.noise(.5, 3), .5), 3.0)), 12.5, 9.0); coat = furry(s, "#8a3b28", "#ad5636", "#d4895a", "#54222c"); belly = s.mul(s.ramp(s.add(s.axis(1), s.mul(s.sub(s.noise(.7, 3), .5), 1.4)), 1.9, .9), s.mul(s.ramp(s.axis(2), 13.0, 10.0), s.ramp(s.math("ABSOLUTE", s.axis(0)), 3.3, 2.7))); coat = s.mix(belly, coat, furry(s, "#dcb684", "#efd6a8", "#fff0cc", "#a87850")); c = s.mix(bare, c, coat); c = s.mix(s.mul(s.sub(1.0, s.cavity(.55)), .75), c, "#4a1e30"); c = s.mix(s.mul(s.edge(.10), .45), c, "#f6c896"); s.finish(dusty(s, c), .88, s.add(s.noise(2.2, 6), s.noise(9, 3)), .5, .06)
    mats.plain("skin", "#8a3b28").flags = (0, 0, 0, 1); mats.Surface.all["skin"].soft = .15
    CREAM = ("#e6c592", "#f3dcb0", "#fff2d2", "#c49a6c"); RUST = ("#8a3826", "#ae5434", "#d88c5a", "#4e1f2a")
    s = shut(mats.Surface("face")); z, y, x = s.axis(2), s.axis(1), s.math("ABSOLUTE", s.axis(0)); wob = s.mul(s.sub(s.noise(1.1, 4), .5), 1.3); n = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.add(y, s.add(s.mul(s.noise(.3, 3), 1.6), s.mul(s.noise(.9, 3), .4))), n.inputs[1]); a = s.noise(1.6, 2, n.outputs[0]); layers = s.mix(s.ramp(a, .40, .52), "#5a2a3e", "#964430"); layers = s.mix(s.ramp(a, .54, .66), layers, "#e8b47c")
    c = furry(s, *RUST); c = s.mix(s.mul(s.mul(s.ramp(s.add(z, wob), 5.6, 7.2), s.ramp(y, 3.0, 4.2)), .9), c, layers); cream = furry(s, *CREAM)
    snout = s.ramp(s.add(s.add(z, wob), s.mul(s.sub(y, 2.0), .8)), 3.7, 3.0); low = s.mul(s.ramp(s.add(y, wob), 2.0, 1.4), s.ramp(z, 7.6, 6.2)); blaze = s.mul(s.ramp(s.add(x, s.mul(wob, .22)), .46, .26), s.ramp(z, 6.0, 5.2)); dot = s.ramp(s.math("SQRT", s.add(s.math("POWER", s.math("ABSOLUTE", s.sub(x, 1.12)), 2.0), s.math("POWER", s.math("ABSOLUTE", s.mul(s.sub(y, 4.72), 1.35)), 2.0))), .46, .30); dot = s.mul(dot, s.ramp(z, 5.6, 5.0))
    c = s.mix(s.big(s.big(snout, low), s.big(blaze, dot)), c, cream); spots = s.mul(s.ramp(s.cells(4.2), .17, .12), s.mul(s.ramp(s.math("ABSOLUTE", s.sub(z, 1.7)), .75, .5), s.mul(s.ramp(s.math("ABSOLUTE", s.sub(y, 1.75)), .5, .35), s.ramp(x, .55, .75)))); c = s.mix(s.mul(spots, .8), c, "#6a3a34")
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.28)), .75), c, "#4a1c2a"); s.finish(dusty(s, c, .18), .85, s.noise(1.0, 4, s.stretch(9, 8, 2)), .45, .04)
    s = mats.Surface("jawfur"); c = furry(s, "#d8b07c", "#e8cc9c", "#f8e6c0", "#a87c54"); c = s.mix(s.ramp(s.add(s.axis(2), s.mul(s.sub(s.noise(1.0, 3), .5), 2.0)), 5.4, 7.0), c, furry(s, *RUST)); c = s.mix(s.mul(s.sub(1.0, s.cavity(.28)), .7), c, "#6a3a34"); s.finish(dusty(s, c, .2), .85, s.noise(1.0, 4, s.stretch(9, 8, 2)), .45, .04)
    s = mats.Surface("pawfur"); s.soft = .15; f = s.ramp(s.add(s.axis(2), s.mul(s.sub(s.noise(1.0, 3), .5), 2.2)), 4.6, 6.2); c = s.mix(f, furry(s, *CREAM), furry(s, *RUST)); c = s.mix(s.mul(s.sub(1.0, s.cavity(.28)), .8), c, "#6a3a34"); s.finish(dusty(s, c, .35), .86, s.noise(1.0, 4, s.stretch(9, 8, 2)), .45, .04)
    mats.plain("pad", "#74424c", .6, vary=.2); mats.plain("lipline", "#4a2030", .55, vary=.2)
    g = mats.plain("gum", "#c9584a", .5, vary=.15); g.soft = .75; g.flags = (0, 0, 0, 1); mats.plain("tongue", "#ee8272", .42, vary=.15).soft = .4; t = shut(mats.Surface("tooth")); t.soft = .6; t.finish(t.mix(t.ramp(t.axis(1), .98, 1.24), "#fdf0cc", "#d9a878"), .38, t.noise(6, 3), .15, .01); mats.plain("bone", "#fbe8c4", .4, vary=.2); mats.plain("lash", "#3a1626", .6)
    s = shut(mats.Surface("nose")); d = s.sub(1.0, s.cavity(.35)); s.finish(s.mix(d, s.mix(s.noise(1.4, 3), "#3c2438", "#6a4256"), "#12060f"), .62, s.cells(6), .25, .03)
    s = shut(mats.Surface("lid")); c = furry(s, "#94402c", "#b65c3a", "#dc9464", "#5a2430"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.14)), .8), c, "#4a1c2a"), .8, s.noise(4, 4), .3, .02)
    s = shut(mats.Surface("ear")); s.soft = .2; c = furry(s, "#6a2a2c", "#8e4030", "#bc7048", "#3e1826"); c = s.mix(s.ramp(s.normal(1), .10, -.35), c, "#c98a62"); s.finish(dusty(s, c, .45), .86, s.noise(1.0, 4, s.stretch(9, 3, 9)), .45, .04)
    s = mats.Surface("plate"); n = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.add(s.axis(1), s.mul(s.noise(.7, 3), .5)), n.inputs[1]); b = s.noise(2.6, 2, n.outputs[0]); c = s.mix(s.ramp(b, .38, .60), "#64303c", "#b9704a"); c = s.mix(s.mul(s.ramp(b, .60, .68), .8), c, "#f4d0a0"); c = s.mix(s.mul(s.ramp(s.noise(1.1, 5), .58, .66), .75), c, "#3f9a8c"); c = s.mix(s.mul(s.edge(.07), .7), c, "#ffdcae"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.5)), .7), c, "#42182c"); s.finish(dusty(s, c, .6), .85, s.noise(3, 6), .6, .05)
    s = shut(mats.Surface("eye", glow=.16)); _, c0, d = EYES[0]; x = s.math("ABSOLUTE", s.axis(0)); look_at = unit(d + np.array([-.13, -.12, -.10])); a = s.math("DIVIDE", s.add(s.add(s.mul(s.sub(x, c0[0]), float(look_at[0])), s.mul(s.sub(s.axis(1), c0[1]), float(look_at[1]))), s.mul(s.sub(s.axis(2), c0[2]), float(look_at[2]))), EYE)
    c = s.mix(s.ramp(a, .735, .765), "#fff2dc", "#5a2a14"); c = s.mix(s.ramp(a, .765, .92), c, "#e8963a"); c = s.mix(s.ramp(a, .885, .905), c, "#1a0c12"); u = unit(look_at + np.array([.12, .20, 0])); b = s.math("DIVIDE", s.add(s.add(s.mul(s.sub(x, c0[0]), float(u[0])), s.mul(s.sub(s.axis(1), c0[1]), float(u[1]))), s.mul(s.sub(s.axis(2), c0[2]), float(u[2]))), EYE)
    s.finish(s.mix(s.ramp(b, .986, .991), c, "#ffffff"), .12); s.soft = .5
    s = mats.Surface("leaf", sway=0); s.finish(s.mix(s.ramp(s.noise(1.4, 4), .3, .7), "#a8703a", "#e8c070"), .8, s.noise(6, 4, s.stretch(1, .3, 1)), .4, .03)


if __name__ == "__main__":
    st = Studio("sleeper", 1024, ao=.8, margin=.0032); surfaces(); st.model("sleeper"); body(st); paw(st, 1); paw(st, -1); jaw(st); head(st); plates(st); tuft(st); say(st.triangles()); st.heavy(14)
    if "count" in DO: sys.exit()
    V = [(180, 8, (0, 2.6, 2.5), 10), (215, 18, (0, 2.6, 4), 12), (260, 12, (0, 2.6, 5), 13), (180, 45, (0, 2.6, 4), 13), (180, 2, (0, 2.4, 2), 5.5), (140, 14, (0, 2, 12), 30)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/sleeper-{what}.png", V, clay=what == "clay", samples=24, size=640)
    if "bake" in DO: st.bake(tint=(.30, .40, .34))
    if "bake" in DO or "mesh" in DO: st.write((72, 62), low=(62, 52))
