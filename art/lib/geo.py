"""Shapes for the studio scripts. Game axes everywhere: x right, y up, z toward the viewer. Metres.

A Geo is a list of points and faces plus the edges where the texture is cut open (seams).
The same function usually makes the detailed form and the light form, with other step counts.
"""
import math
import numpy as np
import bpy   # must come before bmesh
import bmesh
from mathutils import Vector

TAU = math.tau


class Geo:
    def __init__(self, v, f, seams=()):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.f = [tuple(int(i) for i in q) for q in f]
        self.seams = [tuple(e) for e in seams]

    def copy(self):
        return Geo(self.v.copy(), self.f, self.seams)

    def move(self, x=0, y=0, z=0):
        return Geo(self.v + np.array([x, y, z]), self.f, self.seams)

    def scale(self, x, y=None, z=None):
        s = np.array([x, x if y is None else y, x if z is None else z], float)
        f = self.f if np.prod(s) > 0 else [q[::-1] for q in self.f]
        return Geo(self.v * s, f, self.seams)

    def rot(self, axis, degrees):
        a = math.radians(degrees); c, s = math.cos(a), math.sin(a)
        m = {"x": [[1, 0, 0], [0, c, -s], [0, s, c]],
             "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]],
             "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis]
        return Geo(self.v @ np.array(m).T, self.f, self.seams)

    def warp(self, fn):
        """fn takes the points (n, 3) and returns the new ones."""
        return Geo(fn(self.v.copy()), self.f, self.seams)

    def flip(self):
        return Geo(self.v, [q[::-1] for q in self.f], self.seams)

    def tris(self):
        return sum(len(q) - 2 for q in self.f)


def join(*geos):
    v, f, s, n = [], [], [], 0
    for g in geos:
        v.append(g.v); f += [tuple(i + n for i in q) for q in g.f]; s += [(a + n, b + n) for a, b in g.seams]
        n += len(g.v)
    return Geo(np.concatenate(v), f, s)


# ------------------------------------------------------------------ curves

def spline(points, n):
    """A smooth curve through the points, n samples, even spacing along the curve."""
    p = np.asarray(points, float)
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(ext) - 2):
        a, b, c, d = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for t in np.linspace(0, 1, 40, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-1]); out = np.array(out)
    return resample(out, n)


def resample(line, n):
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    t = np.linspace(0, d[-1], n)
    return np.stack([np.interp(t, d, line[:, k]) for k in range(line.shape[1])], 1)


def fillet(points, radius, steps, closed=False):
    """Rounds the corners of a line. `radius` is one number or one per point."""
    p = [np.asarray(q, float) for q in points]; n = len(p)
    r = [radius] * n if np.isscalar(radius) else list(radius)
    out = []
    for i in range(n):
        if (not closed and i in (0, n - 1)) or r[i] <= 0 or not steps:
            out.append(p[i]); continue
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b)
        k = min(r[i], la * .49, lc * .49)
        q0, q1 = b + (a - b) / la * k, b + (c - b) / lc * k
        for t in np.linspace(0, 1, steps + 1):
            out.append((1 - t) ** 2 * q0 + 2 * t * (1 - t) * b + t * t * q1)
    return np.array(out)


# ------------------------------------------------------------------ solids

def lathe(profile, n, start=0.0, warp=None):
    """Turns a line of (radius, height) around y. Radius 0 at an end closes it. The seam is at angle `start` (degrees from +z)."""
    p = np.asarray(profile, float)
    a = math.radians(start) + np.arange(n) / n * TAU
    v, f, seams, rows = [], [], [], []
    for r, y in p:
        if r < 1e-6:
            rows.append([len(v)]); v.append((0, y, 0)); continue
        rows.append(list(range(len(v), len(v) + n)))
        v += [(r * math.sin(t), y, r * math.cos(t)) for t in a]
    for lo, hi in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            q = [lo[i % len(lo)], lo[j % len(lo)], hi[j % len(hi)], hi[i % len(hi)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2: f.append(q)
        seams.append((lo[0], hi[0]))
    g = Geo(v, f, seams)
    if len(p) > 1 and p[-1][1] < p[0][1]: g = g.flip()
    return g.warp(warp) if warp else g


def sweep(path, radius, n, caps=True, shape=None, up=(0, 0, 1), seam_side=0):
    """A tube along a path. radius: a number or one per point. shape(angle) scales the cross-section."""
    p = np.asarray(path, float); m = len(p)
    r = np.full(m, radius, float) if np.isscalar(radius) else np.asarray(radius, float)
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
    u = np.array(up, float); u -= t[0] * u.dot(t[0])
    if np.linalg.norm(u) < 1e-3: u = np.array([1., 0, 0]) - t[0] * t[0][0]
    u /= np.linalg.norm(u)
    v, f, seams = [], [], []
    for k in range(m):
        u = u - t[k] * u.dot(t[k]); u /= np.linalg.norm(u); w = np.cross(t[k], u)
        for i in range(n):
            a = i / n * TAU; s = r[k] * (shape(a) if shape else 1)
            v.append(p[k] + (u * math.cos(a) + w * math.sin(a)) * s)
    for k in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
        seams.append((k * n + seam_side, (k + 1) * n + seam_side))
    if caps:
        f.append(tuple(range(n))[::-1]); f.append(tuple((m - 1) * n + i for i in range(n)))
        for k in (0, m - 1): seams += [(k * n + i, k * n + (i + 1) % n) for i in range(n)]
    return Geo(v, f, seams)


def box(x, y, z):
    v = [(sx * x / 2, sy * y / 2, sz * z / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return Geo(v, f, [])


def prism(outline, depth):
    """A flat outline (x, y), counter-clockwise, with thickness along z."""
    o = np.asarray(outline, float); n = len(o)
    v = [(x, y, -depth / 2) for x, y in o] + [(x, y, depth / 2) for x, y in o]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return Geo(v, f, [])


def ball(r, n=24, m=12, squash=1.0):
    a = np.linspace(-math.pi / 2, math.pi / 2, m + 1)
    pr = [(max(0, r * math.cos(t)) if 0 < i < m else 0, r * squash * math.sin(t)) for i, t in enumerate(a)]
    return lathe(pr, n)


def ico(r, sub):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return _from_bm(bm)


def _to_bm(g):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in g.v]; bm.verts.ensure_lookup_table()
    for q in g.f:
        try: bm.faces.new([vs[i] for i in q])
        except ValueError: pass
    bm.normal_update(); bm.verts.index_update()
    return bm


def _from_bm(bm):
    bm.verts.index_update()
    g = Geo([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces],
            [(e.verts[0].index, e.verts[1].index) for e in bm.edges if e.seam])
    bm.free()
    return g


def bevel(g, width, steps=1, angle=30, seams=True):
    """Rounds every edge sharper than `angle`. The seams follow the old hard edges, so each side gets its own flat chart."""
    bm = _to_bm(g)
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    r = bmesh.ops.bevel(bm, geom=es, offset=width, offset_type="OFFSET", segments=steps, profile=.5, affect="EDGES", clamp_overlap=True)
    out = _from_bm(bm)
    return out


def subdivide(g, levels, smooth=True):
    """Catmull-Clark subdivision, or plain cutting with smooth=False."""
    o = to_object(g, "tmp"); m = o.modifiers.new("s", "SUBSURF"); m.levels = levels; m.subdivision_type = "CATMULL_CLARK" if smooth else "SIMPLE"
    return from_object(apply(o))


def boolean(a, b, op="DIFFERENCE"):
    oa, ob = to_object(a, "a"), to_object(b, "b")
    m = oa.modifiers.new("b", "BOOLEAN"); m.operation = op; m.object = ob; m.solver = "EXACT"
    r = from_object(apply(oa)); bpy.data.objects.remove(ob); return r


def cut(g, planes):
    """Cuts a solid with planes (point, normal) and closes each cut with a flat face. What lies on the side of the normal goes away."""
    bm = _to_bm(g)
    for co, no in planes:
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=list(map(float, co)), plane_no=list(map(float, no)), clear_outer=True)
        es = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if es: bmesh.ops.contextual_create(bm, geom=es)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts[:], edges=bm.edges[:])
    return _from_bm(bm)


def melt(geos, voxel, smooth=6):
    """Melts solids into one skin, like clay."""
    o = to_object(join(*geos), "melt")
    m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel
    if smooth: s = o.modifiers.new("s", "SMOOTH"); s.iterations = smooth
    return from_object(apply(o))


def reduce(g, triangles):
    o = to_object(g, "red"); m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, triangles / max(1, g.tris())); m.use_collapse_triangulate = True
    return from_object(apply(o))


# ------------------------------------------------------------------ bridge to Blender

def to_object(g, name):
    me = bpy.data.meshes.new(name); me.from_pydata(g.v.tolist(), [], g.f); me.update()
    if g.seams:
        want = {tuple(sorted(e)) for e in g.seams}
        for e in me.edges:
            if tuple(sorted(e.vertices)) in want: e.use_seam = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o


def from_object(o, drop=True):
    me = o.data; v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v)
    g = Geo(v, [p.vertices[:] for p in me.polygons], [tuple(e.vertices) for e in me.edges if e.use_seam])
    if drop: bpy.data.objects.remove(o)
    return g


# ------------------------------------------------------------------ noise for sculpting

_rng = np.random.RandomState(7); _perm = np.concatenate([_rng.permutation(256)] * 3); _grad = _rng.normal(size=(256, 3)); _grad /= np.linalg.norm(_grad, axis=1)[:, None]


def noise(p, scale=1.0, seed=0):
    """Smooth 3D noise, about -1 to 1."""
    p = np.asarray(p) * scale + seed * 17.31; i = np.floor(p).astype(int); f = p - i; u = f * f * f * (f * (f * 6 - 15) + 10); i &= 255
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                g = _grad[_perm[_perm[_perm[(i[:, 0] + dx) & 255] + ((i[:, 1] + dy) & 255)] + ((i[:, 2] + dz) & 255)]]
                d = (g * (f - [dx, dy, dz])).sum(1)
                w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                out = out + w * d
    return out * 1.7


def fbm(p, scale=1.0, octaves=4, seed=0):
    return sum(noise(p, scale * 2 ** k, seed + k) * .5 ** k for k in range(octaves))


def cells(p, seeds):
    """Distance to the nearest and second nearest seed point, and the index of the nearest."""
    d = np.linalg.norm(p[:, None, :] - seeds[None], axis=2); o = np.argsort(d, axis=1); r = np.arange(len(p))
    return d[r, o[:, 0]], d[r, o[:, 1]], o[:, 0]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def normals(g):
    """Smooth normals per point."""
    n = np.zeros_like(g.v)
    for q in g.f:
        a, b, c = g.v[q[0]], g.v[q[1]], g.v[q[2]]
        k = np.cross(b - a, c - a)
        if len(q) > 3: k = k + np.cross(c - a, g.v[q[3]] - a)
        for i in q: n[i] += k
    l = np.linalg.norm(n, axis=1); l[l == 0] = 1
    return n / l[:, None]


def push(g, amount):
    """Moves points along their normals. amount: one number per point, or a function of the points."""
    a = amount(g.v) if callable(amount) else amount
    return Geo(g.v + normals(g) * np.reshape(a, (-1, 1)), g.f, g.seams)
