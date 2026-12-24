"""From detailed form to game file: surfaces, light mesh, baking, packing, test pictures.

A script makes a Studio, adds detailed parts with `hi` and light parts with `lo`, looks at the clay with
`picture`, and calls `bake` and `write`. Usage of every script: python art/<name>.py <output folder for pictures> [clay|bake]
"""
import bpy, json, math, os, struct, subprocess, sys, time, zlib
import numpy as np
from mathutils import Vector, Matrix
from geo import to_object, Geo

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, "..", "..", "public", "models"))
T0 = time.time()
say = lambda *a: print(f"[{time.time() - T0:5.1f}s]", *a, flush=True)


def lin(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.,)


# ------------------------------------------------------------------ surfaces

class Surface:
    """A small language over Blender's shader nodes. Every surface ends in color, roughness and height."""
    all = {}
    soft = 0.0          # 0 to 1: weaker baked shade and flatter relief, for leaves
    cut = False         # a flat sheet with leaves on it: the alpha of the color picture is where a leaf is, not gloss. The pack needs `cut: true` in models.ts, the surface glass=1

    def __init__(s, name, metal=0.0, glow=0.0, glass=0.0, sway=0.0):
        s.name = name; s.flags = (metal, glow, glass, sway)
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.n, s.l = s.m.node_tree.nodes, s.m.node_tree.links
        s.bsdf = s.n["Principled BSDF"]; s.out = s.n["Material Output"]
        s.bsdf.inputs["Metallic"].default_value = metal
        s.geo = s.n.new("ShaderNodeNewGeometry"); s.pos = s.n.new("ShaderNodeTexCoord").outputs["Object"]     # places in the space of the model
        Surface.all[name] = s

    def _in(s, sock, x):
        if isinstance(x, bpy.types.NodeSocket): s.l.new(x, sock)
        elif isinstance(x, str): sock.default_value = lin(x)
        else: sock.default_value = x

    def math(s, op, a, b=0.0, clamp=False):
        n = s.n.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp; s._in(n.inputs[0], a); s._in(n.inputs[1], b); return n.outputs[0]
    add = lambda s, a, b: s.math("ADD", a, b)
    sub = lambda s, a, b: s.math("SUBTRACT", a, b)
    mul = lambda s, a, b: s.math("MULTIPLY", a, b)
    big = lambda s, a, b: s.math("MAXIMUM", a, b)
    low = lambda s, a, b: s.math("MINIMUM", a, b)
    inv = lambda s, a: s.math("SUBTRACT", 1.0, a)

    def axis(s, i, vec=None):
        n = s.n.new("ShaderNodeSeparateXYZ"); s.l.new(vec or s.pos, n.inputs[0]); return n.outputs[i]

    def normal(s, i):
        return s.axis(i, s.geo.outputs["Normal"])

    def ramp(s, x, a, b, lo=0.0, hi=1.0):
        n = s.n.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"; s._in(n.inputs[0], x)
        for i, k in ((1, a), (2, b), (3, lo), (4, hi)): s._in(n.inputs[i], k)
        return n.outputs[0]

    def stretch(s, x, y, z, vec=None):
        n = s.n.new("ShaderNodeVectorMath"); n.operation = "MULTIPLY"; s.l.new(vec or s.pos, n.inputs[0]); n.inputs[1].default_value = (x, y, z); return n.outputs[0]

    def round_y(s, scale_angle=1.0, scale_y=1.0, scale_r=1.0):
        """Coordinates around the y axis, for streaks and grain on turned parts."""
        x, y, z = s.axis(0), s.axis(1), s.axis(2)
        n = s.n.new("ShaderNodeCombineXYZ")
        s.l.new(s.mul(s.math("ARCTAN2", x, z), scale_angle), n.inputs[0]); s.l.new(s.mul(y, scale_y), n.inputs[1])
        s.l.new(s.mul(s.math("SQRT", s.add(s.mul(x, x), s.mul(z, z))), scale_r), n.inputs[2]); return n.outputs[0]

    def noise(s, scale, detail=3.0, vec=None, rough=.55, warp=0.0):
        n = s.n.new("ShaderNodeTexNoise"); s.l.new(vec or s.pos, n.inputs["Vector"])
        for k, x in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", warp)): n.inputs[k].default_value = x
        return n.outputs[0]

    def cells(s, scale, feature="F1", vec=None, random=1.0, out=0):
        n = s.n.new("ShaderNodeTexVoronoi"); n.feature = feature; s.l.new(vec or s.pos, n.inputs["Vector"])
        n.inputs["Scale"].default_value = scale; n.inputs["Randomness"].default_value = random; return n.outputs[out]

    def mix(s, f, a, b, mode="MIX"):
        n = s.n.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = mode
        s._in(n.inputs[0], f); s._in(n.inputs[6], a); s._in(n.inputs[7], b); return n.outputs[2]

    def edge(s, radius):
        """0 on flat ground, up to 1 on edges and in corners."""
        n = s.n.new("ShaderNodeBevel"); n.samples = 8; n.inputs[0].default_value = radius
        d = s.n.new("ShaderNodeVectorMath"); d.operation = "DOT_PRODUCT"; s.l.new(n.outputs[0], d.inputs[0]); s.l.new(s.geo.outputs["Normal"], d.inputs[1])
        return s.ramp(s.inv(d.outputs["Value"]), .01, .12)

    def cavity(s, distance, power=1.0):
        """1 in the open, 0 in corners and under things."""
        n = s.n.new("ShaderNodeAmbientOcclusion"); n.samples = 8; n.inputs["Distance"].default_value = distance
        return s.math("POWER", n.outputs["AO"], power)

    def finish(s, color, rough, height=None, strength=.3, depth=.01):
        s.color, s.rough = color, rough
        s._in(s.bsdf.inputs["Base Color"], color); s._in(s.bsdf.inputs["Roughness"], rough)
        if height is not None:
            b = s.n.new("ShaderNodeBump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = depth
            s.l.new(height, b.inputs["Height"]); s.l.new(b.outputs[0], s.bsdf.inputs["Normal"])
        if s.flags[1] > 0: s._in(s.bsdf.inputs["Emission Color"], color); s.bsdf.inputs["Emission Strength"].default_value = 1.2 * s.flags[1]
        s.emit = s.n.new("ShaderNodeEmission"); return s

    def show(s, what, ao):
        if what == "bsdf": s.l.new(s.bsdf.outputs[0], s.out.inputs[0]); return
        for k in list(s.emit.inputs[0].links): s.l.remove(k)
        if what == "color": s._in(s.emit.inputs[0], s.color)
        else:
            if not hasattr(s, "aux"):
                n = s.n.new("ShaderNodeCombineColor"); s.aux = n
                near, far = s.cavity(ao), s.cavity(ao * 5)
                s.l.new(near, n.inputs[0]); s._in(n.inputs[1], s.rough); s.l.new(far, n.inputs[2])
            s.l.new(s.aux.outputs[0], s.emit.inputs[0])
        s.l.new(s.emit.outputs[0], s.out.inputs[0])


# ------------------------------------------------------------------ studio

def normals_like(me, geo, off):
    """Gives every corner of a light mesh the direction of the nearest place on a detailed form."""
    from mathutils.bvhtree import BVHTree
    o = to_object(Geo(geo.v, geo.f), "like"); vn = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("normal", vn); vn = vn.reshape(-1, 3); tree = BVHTree.FromPolygons([tuple(p) for p in geo.v], [tuple(f) for f in geo.f]); out = []
    for v in me.vertices:
        i = tree.find_nearest(Vector(np.array(v.co) - off))[2]; n = vn[list(geo.f[i])].mean(0); own = np.array(v.normal); n = -n if n @ own < -.3 else n
        out.append(tuple(n / max(np.linalg.norm(n), 1e-6)))
    me.normals_split_custom_set_from_vertices(out); bpy.data.objects.remove(o)


class Part:
    def __init__(s, geo, mat, model, bone, cage, dens, copies, hard):
        s.geo, s.mat, s.model, s.bone, s.cage, s.dens, s.copies, s.hard = geo, mat, model, bone, cage, dens, copies, hard; s.also = []; s.aside = np.zeros(3); s.like = None


class Studio:
    def __init__(s, name, size, ao=.05, margin=.006):
        s.name, s.size, s.ao, s.margin = name, size, ao, margin
        bpy.ops.wm.read_factory_settings(use_empty=True); Surface.all.clear()
        sc = s.sc = bpy.context.scene; sc.render.engine = "CYCLES"
        try:
            pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
            for d in pr.devices: d.use = d.type == "METAL"
            sc.cycles.device = "GPU"
        except TypeError: say("no graphics chip, using the processor")
        s.his, s.los, s.place, s.bones = [], [], {}, {}
        s.current = name; s.place[name] = np.zeros(3)

    # A file may hold many models. They stand apart while baking, so that they do not shade each other.
    def model(s, name, at=(0, 0, 0)):
        s.current = name; s.place[name] = np.array(at, float)

    def bone(s, name, pos, rot=None, parent=None):
        """rot: 3x3 matrix whose columns are the bone's own axes."""
        s.bones.setdefault(s.current, [("body", np.zeros(3), np.eye(3), None)]).append((name, np.array(pos, float), np.eye(3) if rot is None else np.array(rot, float), parent))

    def _sound(s, geo, mat):
        if not np.isfinite(geo.v).all(): raise ValueError(f"{s.current}, {mat}: the form has invalid points")

    def hi(s, geo, mat, hard=40):
        s._sound(geo, mat); s.his.append((geo, mat, hard, s.current))

    def lo(s, geo, mat, bone=None, cage=.02, dens=1.0, copies=None, hard=180, like=None):
        """copies: list of (3x3 matrix, offset, bone). The same texture area is used for all of them.
        like: a smooth detailed form. The light form takes its normals from there, so that large faces do not look flat."""
        s._sound(geo, mat); s.los.append(Part(geo, mat, s.current, bone, cage, dens, copies, hard)); s.los[-1].like = like

    def both(s, make, mat, **kw):
        """make(detailed: bool) gives the form in two weights. smooth=True: the light form takes its normals from the detailed one."""
        g = make(True); s.hi(g, mat); s.lo(make(False), mat, like=g if kw.pop("smooth", False) else None, **kw)

    def apart(s, off):
        """Moves the newest pair from both() away while baking, so that forms that cross it leave no dark marks on it."""
        g, mat, hard, model = s.his[-1]; key = f"{model}/{len(s.his)}"; s.los[-1].aside = np.array(off, float); s.place[key] = s.place[model] + s.los[-1].aside; s.his[-1] = (g, mat, hard, key)

    def share(s, source, target, only, w):
        """Model `target` also gets the parts of `source` with these surfaces, on the same texture area. w goes into the free flag."""
        for p in s.los:
            if p.model == source and p.mat in only and getattr(p, "stays", True): p.also.append((target, w))

    def triangles(s):
        out = {}
        for p in s.los:
            for m in [p.model] + [a for a, _ in p.also]: out[m] = out.get(m, 0) + p.geo.tris() * (len(p.copies) if p.copies else 1)
        return out

    def heavy(s, n=14):
        """The parts that cost the most triangles."""
        c = sorted(((p.geo.tris() * (len(p.copies) if p.copies else 1), p.model, p.mat, p.bone) for p in s.los), key=lambda t: -t[0]); say(*[f"{a}:{b}:{d}" for a, b, d, _ in c[:n]])

    def _his(s):
        if hasattr(s, "hio"): return s.hio
        s.hio = []
        for g, mat, hard, name in s.his:
            o = to_object(Geo(g.v, g.f), "hi"); o.location = s.place[name]; o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(hard))
            o.data.materials.append(Surface.all[mat].m); s.hio.append(o)
        say("detailed faces", sum(len(o.data.polygons) for o in s.hio), "light triangles", s.triangles()); return s.hio

    def holes(s, lowest=-90, rays=26, ways=48, limit=.004):
        """Looks at every model from all sides and names the parts that show their back. In the game a back is a hole.
        lowest: the lowest view in degrees, for models that stand on the ground."""
        from mathutils.bvhtree import BVHTree
        found = []
        for kind, items in (("light", [(p.geo, p.mat, [p.model] + [m for m, _ in p.also], p.copies) for p in s.los]), ("detailed", [(h[0], h[1], [h[3]], None) for h in s.his])):
            for name in s.place:
                parts = [i for i in items if name in i[2]]
                if not parts: continue
                v, f, own, at = [], [], [], 0
                for k, (g, _, _, copies) in enumerate(parts):
                    for rot, off, _b in (copies or [(np.eye(3), np.zeros(3), None)]):
                        v.append(g.v @ np.array(rot).T + off); f += [tuple(i + at for i in q) for q in g.f]; own += [k] * len(g.f); at += len(g.v)
                v = np.concatenate(v); tree = BVHTree.FromPolygons(v.tolist(), f); c = (v.min(0) + v.max(0)) / 2; R = float(np.linalg.norm(v - c, axis=1).max()); back, front = {}, 0
                for w in range(ways):
                    y = 1 - 2 * (w + .5) / ways; a = w * 2.39996; q = math.sqrt(1 - y * y); d = np.array([q * math.sin(a), y, q * math.cos(a)])
                    if math.degrees(math.asin(y)) < lowest: continue
                    x = np.cross(d, [.13, .9, .2]); x /= np.linalg.norm(x); z = np.cross(d, x)
                    for i in range(rays):
                        for j in range(rays):
                            o = c + d * R * 2 + (x * ((i + .5) / rays * 2 - 1) + z * ((j + .5) / rays * 2 - 1)) * R; hit = tree.ray_cast(Vector(o), Vector(-d))
                            if hit[0] is None: continue
                            front += 1
                            if hit[1].dot(Vector(d)) < -.02: m = parts[own[hit[2]]][1]; back[m] = back.get(m, 0) + 1
                for m, n in back.items():
                    if n / front > limit: found.append((n / front, kind, name, m))
        for n, kind, name, m in sorted(found, reverse=True): print(f"[holes] {n:6.1%} of the {kind} {name} shows the back of {m}", flush=True)
        say("no part shows its back" if not found else f"{len(found)} parts show their back"); return found

    # -------------------------------------------------------------- pictures

    def picture(s, file, views, target=(0, 0, 0), span=2.4, size=620, clay=False, samples=40, focus=70, light=1.0, sky="#24324f", only=None):
        """views: list of (turn, height) in degrees. 0, 0 is the front (+z)."""
        os.makedirs(os.path.dirname(file), exist_ok=True)
        his = s._his(); sc = s.sc
        for o, h in zip(his, s.his): o.hide_render = bool(only) and h[3] not in only
        if clay and "clay" not in Surface.all: Surface("clay").finish("#a8a29a", .62)
        for o, h in zip(his, s.his): o.data.materials[0] = Surface.all["clay" if clay else h[1]].m
        if not hasattr(s, "rig"):
            s.rig = []
            w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
            for e, col, turn, h, soft in ((3.6, "#ffe2bd", -38, 42, 12), (1.5, "#7fa8ff", 150, 25, 20), (.7, "#a9b8ff", 70, 5, 40)):
                d = bpy.data.lights.new("sun", "SUN"); d.energy = e; d.color = lin(col)[:3]; d.angle = math.radians(soft)
                o = bpy.data.objects.new("sun", d); sc.collection.objects.link(o); s.rig.append((o, turn, h))
            cam = bpy.data.cameras.new("cam"); s.cam = bpy.data.objects.new("cam", cam); sc.collection.objects.link(s.cam); sc.camera = s.cam
        bg = sc.world.node_tree.nodes["Background"]; bg.inputs[0].default_value = lin(sky); bg.inputs[1].default_value = .8 * light
        s.cam.data.lens = focus
        sc.render.resolution_x = sc.render.resolution_y = size; sc.cycles.samples = samples; sc.cycles.use_denoising = True
        sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
        tiles = []
        for i, view in enumerate(views):
            turn, h = view[:2]; tg = Vector(view[2] if len(view) > 2 else target); sp = view[3] if len(view) > 3 else span
            s._look(s.cam, turn, h, sp / 2 / math.tan(math.atan(18 / focus)) * 1.04, tg)
            for o, lt, lh in s.rig: s._look(o, turn + lt, lh, 10, tg)
            sc.render.filepath = f"{file}.{i}.png"; bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(sc.render.filepath); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(sc.render.filepath)
            tiles.append(a.reshape(size, size, 4)[::-1])
        cols = min(len(tiles), 4); rows = math.ceil(len(tiles) / cols); sheet = np.zeros((rows * size, cols * size, 4), np.float32); sheet[..., 3] = 1
        for i, t in enumerate(tiles): sheet[(i // cols) * size:(i // cols + 1) * size, (i % cols) * size:(i % cols + 1) * size] = t
        save_png(file, (np.clip(sheet[..., :3], 0, 1) * 255).astype(np.uint8)); say("picture", os.path.basename(file))

    @staticmethod
    def _look(o, turn, h, dist, target):
        a, b = math.radians(turn), math.radians(h)
        d = Vector((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)))
        z = d; x = Vector((0, 1, 0)).cross(z)
        if x.length < 1e-4: x = Vector((1, 0, 0))
        x.normalize(); y = z.cross(x)
        o.matrix_world = Matrix.Translation(target + d * dist) @ Matrix((x, y, z)).transposed().to_4x4()

    # -------------------------------------------------------------- light mesh, texture layout, baking

    def _light(s):
        objs = []
        for k, p in enumerate(s.los):
            o = to_object(Geo(p.geo.v + s.place[p.model] + p.aside, p.geo.f, p.geo.seams), f"lo{k}"); me = o.data; me.shade_smooth()
            for nm, val in (("part", k),):
                a = me.attributes.new(nm, "INT", "FACE"); a.data.foreach_set("value", [val] * len(me.polygons))
            me.uv_layers.new(name="uv")
            bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
            smart = not p.geo.seams
            bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
            if smart: bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0, scale_to_bounds=False)
            else: bpy.ops.uv.unwrap(method="CONFORMAL", margin=0)
            bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT")
            uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
            if not np.isfinite(uv).all() or area2(me, uv) < 1e-9:          # the cut along the seams failed, so cut by angle
                say("layout by angle instead of seams:", p.model, p.mat); me.uv_layers[0].data.foreach_set("uv", np.zeros(uv.size))
                bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0, scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT")
                me = o.data; uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
            real = area3(me); flat = area2(me, uv); uv *= math.sqrt(real / max(flat, 1e-12)) * p.dens
            me.uv_layers[0].data.foreach_set("uv", uv.ravel())
            if p.hard < 180: me.set_sharp_from_angle(angle=math.radians(p.hard))
            m = o.modifiers.new("w", "WEIGHTED_NORMAL"); m.keep_sharp = True; m.weight = 50
            from geo import apply
            apply(o); objs.append(o)
            if p.like is not None: normals_like(o.data, p.like, s.place[p.model] + p.aside)
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); lo = bpy.context.object; lo.name = "light"; say("light parts joined")
        gap = s.margin * me_scale(lo)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, margin_method="ADD", margin=gap, shape_method="CONCAVE"); bpy.ops.object.mode_set(mode="OBJECT")
        uv = np.empty(len(lo.data.loops) * 2); lo.data.uv_layers[0].data.foreach_get("uv", uv); used = area2(lo.data, uv.reshape(-1, 2))
        say("light mesh laid out, texture area", round(used, 3))
        if not (np.isfinite(uv).all() and .25 < used <= 1 and uv.min() > -.001 and uv.max() < 1.001): sys.exit("the texture layout is unusable, so nothing was baked")
        return lo

    def bake(s, up=2, ao_strength=.85, tint=(.36, .30, .42), far=.5):
        his = s._his(); lo = s._light(); s.light = lo; me = lo.data
        job = os.environ.get("BAKE_JOB")
        if not job: maps = s._bake_apart()
        else: s._bake_one(*job.split("|"), his, lo, up)
        small, mask = {}, True
        for k, m in maps.items():
            cover = m[..., 3:4] > .5; small[k] = shrink(m[..., :3], cover, len(m) // s.size)
            mask = mask & (shrink(np.ones_like(cover, float), cover, len(m) // s.size)[..., 0] > 0)
        say("texture area used", round(float(mask.mean()), 2))
        soft = s._raster(lambda p: getattr(p, "soft", Surface.all[p.mat].soft))
        a = small["aux"]; shade = np.clip(a[..., 0], 0, 1) * (1 - far + far * np.clip(a[..., 2], 0, 1)); shade = 1 - ao_strength * (1 - soft) * (1 - shade)
        t = np.array(tint)[None, None]; tone = shade[..., None] ** (1 + t)          # shade keeps a little color
        col = srgb(np.clip(small["color"] * tone, 0, 1)); gloss = 1 - np.clip(a[..., 1], 0, 1)
        nrm = small["normal"] * 2 - 1; nrm = nrm * (1 - soft[..., None]) + np.array([0, 0, 1.]) * soft[..., None]; nrm /= np.maximum(np.linalg.norm(nrm, axis=2, keepdims=True), 1e-5)
        gloss = dilate(gloss[..., None], mask)
        if any(Surface.all[p.mat].cut for p in s.los):
            on = s._raster(lambda p: float(Surface.all[p.mat].cut))[..., None] > 0; k = len(maps["color"]) // s.size; there = maps["color"][..., 3:4].reshape(s.size, k, s.size, k, 1).mean((1, 3)); gloss = np.where(on, there, gloss)
        s.maps = {"color": np.dstack([dilate(col, mask), gloss]), "relief": dilate(nrm * .5 + .5, mask)}

    def _raster(s, value):
        """A picture of the layout that holds one number per light part."""
        me = s.light.data; n = s.size; out = np.zeros((n, n), np.float32); part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part)
        uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2) * n; val = [value(p) for p in s.los]; me.calc_loop_triangles()
        for t in me.loop_triangles:
            w = val[part[t.polygon_index]]
            if not w: continue
            q = uv[list(t.loops)]; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 1, n)
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); inside = np.ones(X.shape, bool); d = np.cross(q[1] - q[0], q[2] - q[0])
            for i in range(3): a, b = q[i], q[(i + 1) % 3]; e = b - a; inside &= ((e[0] * (Y - a[1]) - e[1] * (X - a[0])) * np.sign(d)) / (np.linalg.norm(e) + 1e-9) > -1.0
            out[y0:y1, x0:x1][inside] = w
        return out

    def _bake_apart(s):
        """Runs this script three more times, once per picture, because finding the hits uses one processor core each."""
        import tempfile
        d = tempfile.mkdtemp(prefix="bake-"); jobs = []
        for what in ("normal", "color", "aux"):
            jobs.append(subprocess.Popen([sys.executable] + sys.argv, env=os.environ | {"BAKE_JOB": f"{what}|{d}"}, stdout=subprocess.DEVNULL))
        if any([j.wait() for j in jobs]): sys.exit("a bake failed")
        maps = {w: np.load(f"{d}/{w}.npy").astype(np.float32) for w in ("normal", "color", "aux")}
        for w in maps: os.remove(f"{d}/{w}.npy")
        os.rmdir(d); say("baked"); return maps

    def _bake_one(s, what, folder, his, lo, up):
        me = lo.data
        for o, h in zip(his, s.his): o.hide_render = False; o.data.materials[0] = Surface.all[h[1]].m
        groups = {}                                     # Blender tests every object for every pixel, so few objects are much faster
        for o, h in zip(his, s.his): groups.setdefault(h[3], []).append(o)
        his = []
        for g in groups.values():
            bpy.ops.object.select_all(action="DESELECT")
            for o in g: o.select_set(True)
            bpy.context.view_layer.objects.active = g[0]
            if len(g) > 1: bpy.ops.object.join()
            his.append(g[0])
        part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part)
        cage = lo.copy(); cage.data = me.copy(); cage.name = "cage"; s.sc.collection.objects.link(cage)
        ext = np.zeros(len(me.vertices))
        for p in me.polygons: ext[list(p.vertices)] = s.los[part[p.index]].cage
        v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v); n = np.empty(len(v)); me.vertices.foreach_get("normal", n)
        cage.data.vertices.foreach_set("co", (v.reshape(-1, 3) + n.reshape(-1, 3) * ext[:, None]).ravel()); cage.data.update(); cage.hide_render = True
        m = bpy.data.materials.new("bake"); m.use_nodes = True; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set("material_index", [0] * len(me.polygons))
        node = m.node_tree.nodes.new("ShaderNodeTexImage"); m.node_tree.nodes.active = node
        big = s.size * (1 if what == "aux" else up)      # shade and gloss are soft, so they need no finer steps
        im = bpy.data.images.new(what, big, big, alpha=True, float_buffer=True); im.colorspace_settings.name = "Non-Color"; im.generated_color = (0, 0, 0, 0); node.image = im
        for h in {h[1] for h in s.his}: Surface.all[h].show("bsdf" if what == "normal" else what, s.ao)
        s.sc.cycles.samples = {"normal": 6, "color": 6, "aux": 8}[what]
        bpy.ops.object.select_all(action="DESELECT")
        for o in his: o.select_set(True)
        lo.select_set(True); bpy.context.view_layer.objects.active = lo
        bpy.ops.object.bake(type="NORMAL" if what == "normal" else "EMIT", use_selected_to_active=True, use_cage=True, cage_object="cage", max_ray_distance=0, margin=0, use_clear=False, normal_space="TANGENT")
        a = np.empty(big * big * 4, np.float32); im.pixels.foreach_get(a)
        np.save(f"{folder}/{what}.npy", a.reshape(big, big, 4).astype(np.float16)); sys.stdout.flush(); os._exit(0)

    # -------------------------------------------------------------- files

    def write(s, quality=(76, 80), half=True, low=None):
        """low: quality of the half size files, if it differs. Without a bake before it, only the mesh file is written. The texture layout is the same in every run."""
        os.makedirs(MODELS, exist_ok=True); s.light = getattr(s, "light", None) or s._light(); me = s.light.data
        part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part)
        uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
        co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        nr = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get("vector", nr); nr = nr.reshape(-1, 3)
        me.calc_loop_triangles(); rows = {}
        for t in me.loop_triangles:
            k = part[t.polygon_index]; p = s.los[k]
            for c, (rot, off, bone) in enumerate(p.copies or [(np.eye(3), np.zeros(3), p.bone)]):
                for model, w in [(p.model, None)] + p.also:
                    fl = Surface.all[p.mat].flags; fl = fl if w is None else (*fl[:3], w)
                    rows.setdefault(model, []).append((t.loops[:], np.array(rot), np.array(off, float), bone, s.place[p.model] + p.aside, fl))
        head, blob, sizes = {"meshes": []}, b"", {}
        for name, tris in rows.items():
            names = [b[0] for b in s.bones.get(name, [])]; seen, vs, idx = {}, [], []
            for loops, rot, off, bone, base, fl in tris:
                if np.linalg.det(rot) < 0: loops = loops[::-1]
                b = names.index(bone) if bone else 0; ids = []
                for l in loops:
                    p = rot @ (co[me.loops[l].vertex_index] - base) + off; q = rot @ nr[l]
                    key = (*np.round(p, 5), *np.round(q, 2), *np.round(uv[l], 5), b, fl)
                    if key not in seen: seen[key] = len(vs); vs.append((*p, *q, *uv[l], *fl, b))
                    ids.append(seen[key])
                if len(set(ids)) == 3: idx.append(ids)
            vs = np.array(vs); lo, hi = vs[:, :3].min(0), vs[:, :3].max(0); hi = np.maximum(hi, lo + 1e-6)
            data = [planes16(np.round((vs[:, k] - lo[k]) / (hi[k] - lo[k]) * 65535)) for k in range(3)]
            data += [planes16(np.round(np.clip(vs[:, 6 + k], 0, 1) * 65535)) for k in range(2)]
            data += [delta8(np.round(np.clip(vs[:, 3 + k], -1, 1) * 127)) for k in range(3)] + [delta8(np.round(np.clip(vs[:, 8 + k], 0, 1) * 255)) for k in range(4)] + [delta8(vs[:, 12])]
            data.append(planes16(np.array(idx).ravel()))
            head["meshes"].append({"name": name, "verts": len(vs), "tris": len(idx), "min": [round(float(x), 5) for x in lo], "max": [round(float(x), 5) for x in hi],
                "bones": [{"name": n, "pos": [round(float(x), 5) for x in p], "rot": [round(float(x), 5) for x in (Matrix(r.tolist()).to_quaternion())], "parent": q} for n, p, r, q in s.bones.get(name, [])]})
            blob += b"".join(data); sizes[name] = (len(idx), len(vs))
        h = json.dumps(head, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
        out = os.path.join(MODELS, s.name); open(out + ".bin", "wb").write(zlib.compress(struct.pack("<I", len(h)) + h + blob, 9))
        files = [out + ".bin"]
        for k, q, ql in zip(("color", "relief"), quality, low or quality) if hasattr(s, "maps") else ():
            m = (np.clip(s.maps[k], 0, 1) * 255 + .5).astype(np.uint8)
            for tag, im in (("", m),) + ((("-s", halve(m)),) if half else ()):
                tmp = f"/tmp/{s.name}-{k}{tag}.png"; save_png(tmp, im); f = f"{out}-{k}{tag}.webp"
                subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(ql if tag else q), "-alpha_q", "70", "-exact"] + (["-sharp_yuv"]) + [tmp, "-o", f], check=True); os.remove(tmp); files.append(f)
        for f in files: say(os.path.basename(f), round(os.path.getsize(f) / 1024, 1), "kB")
        say("written", sizes)


# ------------------------------------------------------------------ small tools for pictures and bytes

def area3(me): return sum(p.area for p in me.polygons)


def area2(me, uv):
    a = 0
    for p in me.polygons:
        q = uv[list(p.loop_indices)]; x, y = q[:, 0], q[:, 1]; a += abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2
    return a


def me_scale(o):
    """About the edge length of the whole layout before packing. The margin is given in those units."""
    me = o.data; uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv); return math.sqrt(area2(me, uv.reshape(-1, 2)) / .7)


def srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - .055)


def shrink(a, cover, k):
    h, w, c = a.shape; w8 = cover.astype(np.float32)
    s = lambda x: x.reshape(h // k, k, w // k, k, -1).sum((1, 3))
    return s(a * w8) / np.maximum(s(w8), 1e-6)


def dilate(a, mask, rounds=24):
    a = a.copy().astype(np.float32); m = mask.copy(); mean = a[mask].mean(0)
    for _ in range(rounds):
        acc, cnt = np.zeros_like(a), np.zeros(m.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            r = np.roll(m, (dy, dx), (0, 1)); acc += np.roll(a, (dy, dx), (0, 1)) * r[..., None]; cnt += r
        new = ~m & (cnt > 0); a[new] = acc[new] / cnt[new][:, None]; m |= new
    a[~m] = mean
    return a


def halve(m):
    h, w, c = m.shape; return (m.reshape(h // 2, 2, w // 2, 2, c).astype(np.float32).mean((1, 3)) + .5).astype(np.uint8)


def delta8(x):
    x = np.asarray(x).astype(np.int64); return (np.diff(x, prepend=0) & 255).astype(np.uint8).tobytes()


def planes16(x):
    d = np.diff(np.asarray(x).astype(np.int64), prepend=0); d = ((d + 32768) & 65535) - 32768
    d = (d << 1) ^ (d >> 63)   # zigzag keeps small steps small
    return (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes()


def save_png(path, a):
    h, w, c = a.shape; raw = np.hstack([np.zeros((h, 1), np.uint8), a.reshape(h, -1)]).tobytes()
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, {3: 2, 4: 6}[c], 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 4)) + chunk(b"IEND", b""))
