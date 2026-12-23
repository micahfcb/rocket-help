"""What the later bosses share: soft bones, painted points, copies of a part, a lighter model, and the file format.
The first boss with soft bones was made of letters (letters.py), so the studio with bones comes from there."""
import json, math, os, struct, subprocess, sys, zlib
import numpy as np
from letters import Soft, BONES, KEEP, DO, OUT, LOOK, HI, tint, flags, gauss, unit
from geo import *
import studio
from studio import Surface, say
import mats

BONES.clear(); P = Soft.paint
SIDES = (("L", -1), ("R", 1))
COPIES = {}      # model name: list of (names of the joints, what happens to the points). Copies use the same piece of the texture.


def paint(g, *c):
    """Up to four numbers per point for the surfaces."""
    n = len(g.v); KEEP.append(g); P[id(g)] = np.stack([np.broadcast_to(np.asarray(x, float), (n,)) for x in (*c, 0, 0, 0, 0)[:4]], 1); return g


def moved(g, fn):
    """The same shape somewhere else, with its paint."""
    h = fn(g); KEEP.extend((g, h))
    if id(g) in P: P[id(h)] = P[id(g)]
    return h


def both(*gs):
    """Joins shapes with their paint."""
    h = join(*gs); KEEP.append(h); P[id(h)] = np.concatenate([P.get(id(g), np.zeros((len(g.v), 4))) for g in gs]); return h


def bone(n, p): BONES.append((n, tuple(float(x) for x in p)))


def two(a, b, y0, y1):
    """Between two joints, along y."""
    def fn(q): t = float(np.clip((q[1] - y0) / (y1 - y0), 0, 1)); t = t * t * (3 - 2 * t); return [(a, 1 - t), (b, t)] if t < .5 else [(b, t), (a, 1 - t)]
    return fn


def mirror(name, names): COPIES[name] = [(names, lambda v, n: (v * [-1, 1, 1], n * [-1, 1, 1], True))]


def lid(R, up, d, n=(100, 15), m=(60, 6), start=30, end=128, wide=86):
    """A piece of a ball that turns around an eye. It opens by turning up into the head."""
    n, m = HI(d, *n), HI(d, *m); a0, a1 = (start, end) if up else (-start - 8, -end + 8); v, f = [], []; row = [(R - .045, a0)] + [(R + (.026 * math.exp(-((a - a0) / 5) ** 2) if d else .020 * (i == 0)), a) for i, a in enumerate(np.linspace(a0, a1, m))]
    for r, a in row:
        for b in np.linspace(-wide, wide, n): A, C = math.radians(a), math.radians(b); v.append((r * math.sin(C), r * math.cos(C) * math.sin(A), r * math.cos(C) * math.cos(A)))
    for i in range(len(row) - 1): f += [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for k in range(n - 1)]
    g = Geo(v, f, [(k, k + 1) for k in range(n - 1)] if not d else []); g = g if up else g.flip()
    if d: r = np.repeat(np.arange(len(row)), n) / len(row); paint(g, smoothstep(.75, .1, r), smoothstep(.05, .02, r), r * 0 + (1 if up else 0))
    return g


def lighter(st, less):
    """The same model for weak devices. `less` says how much of a surface stays, by the name of a model or of a surface."""
    import bpy, bmesh
    out = []
    for k, p in enumerate(st.los):
        o = st.light.copy(); o.data = st.light.data.copy(); st.sc.collection.objects.link(o); b = bmesh.new(); b.from_mesh(o.data); part = b.faces.layers.int["part"]; bmesh.ops.delete(b, geom=[f for f in b.faces if f[part] != k], context="FACES"); b.to_mesh(o.data); b.free(); share = less.get(p.model, less.get(p.mat, 1))
        if share < 1: m = o.modifiers.new("d", "DECIMATE"); m.ratio = share; m.use_collapse_triangulate = True; m.delimit = {"UV"}; apply(o)
        out.append(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in out: o.select_set(True)
    bpy.context.view_layer.objects.active = out[0]; bpy.ops.object.join(); return bpy.context.object




def save(s, name, light, quality=(66, 70), pictures=True, extra=None, after=()):
    """The file format of the bosses: one mesh with four joints per point. Copies of a part share its piece of the texture."""
    me = light.data; read = lambda src, key, n, kind=float: (lambda a: (src.foreach_get(key, a), a)[1])(np.empty(n, kind)); part = read(me.attributes["part"].data, "value", len(me.polygons), int); uv = read(me.uv_layers[0].data, "uv", len(me.loops) * 2).reshape(-1, 2); co = read(me.vertices, "co", len(me.vertices) * 3).reshape(-1, 3); nr = read(me.corner_normals, "vector", len(me.loops) * 3).reshape(-1, 3); lv = read(me.loops, "vertex_index", len(me.loops), int); me.calc_loop_triangles()
    names = {b[0]: i for i, b in enumerate(BONES)}; vs, seen, tris, per = [], {}, [], {}
    for t in me.loop_triangles:
        k = part[t.polygon_index]; p = s.los[k]; off = s.place[p.model]; code = Surface.all[p.mat].code; jobs = COPIES.get(p.model, [])
        if not jobs or "a" not in jobs[0][0]: jobs = [(None, None)] + jobs
        for c, (table, move) in enumerate(jobs):
            ids = []; flip = False
            for l in t.loops:
                key = (int(lv[l]), *np.round(nr[l], 2), *np.round(uv[l], 5), k, c)
                if key not in seen or move:
                    q = co[lv[l]] - off; n = nr[l]; q2 = q; flip = False
                    if move: q2, n, flip = move(q, n)
                if key not in seen:
                    sk = p.skin(q) if callable(p.skin) else [(p.skin, 1.0)]; w = [(names[(table or {}).get(b, b)], x) for b, x in sk][:4]; w += [(0, 0)] * (4 - len(w)); seen[key] = len(vs); vs.append((*q2, *n, *uv[l], *code(q2 if p.mat in after else q), *[i for i, _ in w], *[x for _, x in w]))
                ids.append(seen[key])
            if len(set(ids)) == 3: tris.append(ids[::-1] if flip else ids); per[p.model] = per.get(p.model, 0) + 1
    vs = np.array(vs); lo, hi = vs[:, :3].min(0), vs[:, :3].max(0); w = vs[:, 16:20]; w = np.round(w / np.maximum(w.sum(1, keepdims=True), 1e-9) * 255); w[:, 0] += 255 - w.sum(1); order = {}
    for t in tris:
        for i in t: order.setdefault(i, len(order))
    inv = np.array(sorted(order, key=order.get)); vs, w = vs[inv], w[inv]; idx = np.array([[order[i] for i in t] for t in tris]); d8 = lambda x, m: studio.delta8(np.round(np.clip(x, -1, 1) * m))
    data = [studio.planes16(np.round((vs[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535)) for k in range(3)] + [studio.planes16(np.round(np.clip(vs[:, 6 + k], 0, 1) * 65535)) for k in range(2)] + [d8(vs[:, 3 + k], 127) for k in range(3)] + [d8(vs[:, 8 + k], 255) for k in range(4)] + [studio.delta8(vs[:, 12 + k]) for k in range(4)] + [studio.delta8(w[:, k]) for k in range(4)] + [studio.planes16(idx.ravel())]
    head_ = {"verts": len(vs), "tris": [len(tris), 0, 0], "gap": False, "min": lo.round(5).tolist(), "max": hi.round(5).tolist(), "bones": [[n, np.round(p, 4).tolist(), None if n == "body" else "body"] for n, p in BONES], **(extra or {})}; h = json.dumps(head_, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); f = os.path.join(studio.MODELS, name + ".bin"); open(f, "wb").write(zlib.compress(struct.pack("<I", len(h)) + h + b"".join(data), 9)); say(name, len(tris), "triangles", len(vs), "points", round(os.path.getsize(f) / 1024, 1), "kB", per)
    for k, q in zip(("color", "relief"), quality) if pictures else ():
        m = (np.clip(s.maps[k], 0, 1) * 255 + .5).astype(np.uint8); small = studio.halve(m); small = small if k == "color" else studio.halve(small)
        for tag, im, qq in (("", m, q), ("-s", small, q + 8)): tmp = f"/tmp/{name}-{k}{tag}.png"; studio.save_png(tmp, im); f = os.path.join(studio.MODELS, f"{name}-{k}{tag}.webp"); subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(qq), "-alpha_q", "60", "-exact", "-sharp_yuv", tmp, "-o", f], check=True); os.remove(tmp); say(os.path.basename(f), round(os.path.getsize(f) / 1024, 1), "kB")
