"""A Studio for packs with very many parts that are baked apart. Blender tests every detailed object for every pixel, so here a few objects are
baked at a time, each only against its own light parts. Result and files are the same as with Studio."""
import os, subprocess, sys
import numpy as np
import bpy
from studio import Studio, Surface, say

AT_ONCE = 14


class PartStudio(Studio):
    def _bake_apart(s):
        """As in Studio, but the pictures stay in the folder BAKE_KEEP, so that a stopped bake can go on with KEEP_GOING=1."""
        d = os.environ.get("BAKE_KEEP")
        if not d: return super()._bake_apart()
        os.makedirs(d, exist_ok=True); want = [w for w in ("normal", "color", "aux") if not (os.environ.get("KEEP_GOING") and os.path.exists(f"{d}/{w}.npy"))]
        jobs = [subprocess.Popen([sys.executable] + sys.argv, env=os.environ | {"BAKE_JOB": f"{w}|{d}"}, stdout=subprocess.DEVNULL) for w in want]
        if any([j.wait() for j in jobs]): sys.exit("a bake failed")
        say("baked"); return {w: np.load(f"{d}/{w}.npy").astype(np.float32) for w in ("normal", "color", "aux")}

    def _bake_one(s, what, folder, his, lo, up):
        me = lo.data; groups = {}
        for o, h in zip(his, s.his): o.data.materials[0] = Surface.all[h[1]].m; o.hide_render = True; groups.setdefault(tuple(np.round(s.place[h[3]], 3)), []).append(o)
        for k, g in groups.items():
            bpy.ops.object.select_all(action="DESELECT")
            for o in g: o.select_set(True)
            bpy.context.view_layer.objects.active = g[0]
            if len(g) > 1: bpy.ops.object.join()
            groups[k] = g[0]
        part = np.empty(len(me.polygons), int); me.attributes["part"].data.foreach_get("value", part); home = [tuple(np.round(s.place[p.model] + p.aside, 3)) for p in s.los]; lost = {p.model + " " + p.mat for p, h in zip(s.los, home) if h not in groups}
        if lost: sys.exit(f"light parts without a detailed form: {lost}")
        cage = lo.copy(); cage.data = me.copy(); cage.name = "cage"; s.sc.collection.objects.link(cage); ext = np.zeros(len(me.vertices))
        for p in me.polygons: ext[list(p.vertices)] = s.los[part[p.index]].cage
        v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v); n = np.empty(len(v)); me.vertices.foreach_get("normal", n)
        cage.data.vertices.foreach_set("co", (v.reshape(-1, 3) + n.reshape(-1, 3) * ext[:, None]).ravel()); cage.data.update(); cage.hide_render = True
        big = s.size * (1 if what == "aux" else up); images = []; me.materials.clear()
        for name, size in ((what, big), ("nothing", 4)):          # what is not baked now writes into a tiny picture
            m = bpy.data.materials.new(name); m.use_nodes = True; me.materials.append(m); node = m.node_tree.nodes.new("ShaderNodeTexImage"); m.node_tree.nodes.active = node
            im = bpy.data.images.new(name, size, size, alpha=True, float_buffer=True); im.colorspace_settings.name = "Non-Color"; im.generated_color = (0, 0, 0, 0); node.image = im; images.append(im)
        for h in {h[1] for h in s.his}: Surface.all[h].show("bsdf" if what == "normal" else what, s.ao)
        s.sc.cycles.samples = {"normal": 6, "color": 6, "aux": 8}[what]; keys = list(groups)
        for i in range(0, len(keys), AT_ONCE):
            now = set(keys[i:i + AT_ONCE]); mine = np.array([h in now for h in home]); me.polygons.foreach_set("material_index", (~mine[part]).astype(np.int32)); me.update(); bpy.ops.object.select_all(action="DESELECT")
            for k, o in groups.items(): o.hide_render = k not in now; o.select_set(k in now)
            lo.select_set(True); bpy.context.view_layer.objects.active = lo
            bpy.ops.object.bake(type="NORMAL" if what == "normal" else "EMIT", use_selected_to_active=True, use_cage=True, cage_object="cage", max_ray_distance=0, margin=0, use_clear=False, normal_space="TANGENT")
        a = np.empty(big * big * 4, np.float32); images[0].pixels.foreach_get(a)
        np.save(f"{folder}/{what}.npy", a.reshape(big, big, 4).astype(np.float16)); sys.stdout.flush(); os._exit(0)
