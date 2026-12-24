"""Pictures of the game's own models for the interface, in the light of the interface.
    python art/ui/things.py <work folder> [picture ...]
Reads the packs of public/models as they are, so a picture always matches what the game shows. Run it again when a model changes."""
import json, math, os, struct, sys, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from kit import *

MODELS = os.environ.get("MODELS") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "models")


def read_pack(pack):
    """The same reading as src/scene/models.ts, in numpy."""
    raw = open(os.path.join(MODELS, pack + ".bin"), "rb").read()
    data = zlib.decompress(raw)
    size = struct.unpack("<I", data[:4])[0]
    head = json.loads(data[4:4 + size])
    b = np.frombuffer(data, np.uint8)
    at = 4 + size
    out = {}

    def wide(n):
        nonlocal at
        z = b[at:at + n].astype(np.int64) | (b[at + n:at + 2 * n].astype(np.int64) << 8)
        at += 2 * n
        return np.cumsum((z >> 1) ^ -(z & 1)) & 65535

    def narrow(n):
        nonlocal at
        v = np.cumsum(b[at:at + n].astype(np.int64)) & 255
        at += n
        return v

    if "meshes" not in head:  # the egg (src/scene/cast/egg-model.ts): one closed body, then its inside and the chick
        head = {"meshes": [{**head, "name": pack, "closed": head["tris"][0], "tris": sum(head["tris"])}]}
    for m in head["meshes"]:
        n = m["verts"]
        pos = np.stack([m["min"][k] + wide(n) * (m["max"][k] - m["min"][k]) / 65535 for k in range(3)], 1)
        uv = np.stack([wide(n) / 65535 for _ in range(2)], 1)
        nor = np.stack([narrow(n) for _ in range(3)], 1)
        nor = np.where(nor > 127, nor - 256, nor) / 127
        flags = np.stack([narrow(n) for _ in range(4)], 1) / 255
        for _ in range(12 if "closed" in m else 1):
            narrow(n)  # bones: pictures use the resting pose
        out[m["name"]] = (pos, uv, nor, flags, wide(m["tris"] * 3).reshape(-1, 3)[:m.get("closed")])
    return out


# Walls that the game paints. A flag of .15 says where, as in art/orange.py.
PAINT = {"town2": (1.7, .46, .09)}


def add(pack, name, glow=1.7):
    pos, uv, nor, flags, tri = read_pack(pack)[name]
    if name in PAINT:
        flags = flags.copy(); flags[:, 2] = (np.abs(flags[:, 2:] - .15) < .03).any(axis=1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(pos.tolist(), [], tri.tolist())
    li = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", li)
    uvl = me.uv_layers.new(name="uv")
    t = uv[li].copy(); t[:, 1] = 1 - t[:, 1]
    uvl.data.foreach_set("uv", t.astype(np.float32).ravel())
    fl = me.color_attributes.new("flags", "FLOAT_COLOR", "POINT")
    fl.data.foreach_set("color", flags.astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.normals_split_custom_set_from_vertices((nor / np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6)).tolist())
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    m, n, l, b = material(name)
    def tex(kind, data):
        i = n.new("ShaderNodeTexImage")
        i.image = bpy.data.images.load(os.path.join(MODELS, f"{pack}-{kind}.webp"))
        i.image.alpha_mode = "CHANNEL_PACKED"
        if data:
            i.image.colorspace_settings.name = "Non-Color"
        return i
    c, r = tex("color", False), tex("relief", True)
    at = n.new("ShaderNodeVertexColor"); at.layer_name = "flags"
    sep = n.new("ShaderNodeSeparateColor"); l.new(at.outputs[0], sep.inputs[0])
    l.new(c.outputs[0], b.inputs["Base Color"])
    if name in PAINT:
        mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"
        l.new(sep.outputs[2], mx.inputs[0]); l.new(c.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*PAINT[name], 1); l.new(mx.outputs[2], b.inputs["Base Color"])
    inv = n.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1; l.new(c.outputs[1], inv.inputs[1]); soft = n.new("ShaderNodeMath"); soft.operation = "MAXIMUM"; soft.inputs[1].default_value = .24; l.new(inv.outputs[0], soft.inputs[0]); l.new(soft.outputs[0], b.inputs["Roughness"])
    l.new(sep.outputs[0], b.inputs["Metallic"])
    l.new(c.outputs[0], b.inputs["Emission Color"])
    g = n.new("ShaderNodeMath"); g.operation = "MULTIPLY"; g.inputs[1].default_value = glow; l.new(sep.outputs[1], g.inputs[0]); l.new(g.outputs[0], b.inputs["Emission Strength"])
    nm = n.new("ShaderNodeNormalMap"); l.new(r.outputs[0], nm.inputs["Color"]); l.new(nm.outputs[0], b.inputs["Normal"])
    b.inputs["Coat Weight"].default_value = .15
    me.materials.append(m)
    return ob


# picture: (pack, model, turn around x, y, z in degrees, width of the view, width and height in pixels)
SHOTS = {
    **{f"rocket{i}": (f"rocket{i}", f"rocket{i}", 14, 24, 0, 1.75, 420, 560) for i in range(1, 6)},
    "icon-rocket": ("rocket5", "rocket5", 10, -28, 0, 1.75, 840, 1120),
    "wheel": ("floats", "wheel", 12, 62, 0, 0, 256, 256),
    "star": ("floats", "star", -30, 16, 12, 0, 256, 256),
    "ornament": ("floats", "ornament0", 8, 0, 10, 0, 256, 256),
    "land": ("floats", "land0", 24, 30, 0, 0, 256, 256),
    "house": ("village", "house0", 16, 30, 0, 0, 256, 256),
    "ice-house": ("ice", "cabin0", 14, 32, 0, 0, 256, 256),
    "red-house": ("red", "clay0", 14, 28, 0, 0, 256, 256),
    "green-house": ("green", "teapot0", 14, 28, 0, 0, 256, 256),
    "orange-house": ("orange", "town2", 14, 28, 0, 0, 256, 256),
    "honey-house": ("honey", "hive1", 14, 28, 0, 0, 256, 256),
    "sea-house": ("sea", "stilt0", 12, 30, 0, 0, 256, 256),
    "autumn-house": ("autumn", "mush0", 12, 28, 0, 0, 256, 256),
    "farm-house": ("farm", "pumpkin0", 14, 28, 0, 0, 256, 256),
    "race-house": ("race", "garage0", 14, 24, 0, 0, 256, 256),
    "tree-house": ("tree", "home0", 14, 28, 0, 0, 256, 256),
    "boss-egg": ("egg", "egg", 4, -18, 0, 0, 400, 400),
    **{n: ("floats", f"present{i}", 28, 34, 0, 0, 256, 256) for i, n in enumerate(("gift", "gift1", "gift2"))},
}


def shot(folder, name):
    pack, mod, rx, ry, rz, span, w, h = SHOTS[name]
    start(w, 160, height=h)
    ob = add(pack, mod)
    ob.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
    bpy.context.view_layer.update()
    # The turned thing fills the picture, whatever its size in the game.
    pts = np.array([ob.matrix_world @ v.co for v in ob.data.vertices])
    lo, hi = pts.min(0), pts.max(0)
    mid = (lo + hi) / 2
    k = (hi[1] - lo[1]) / 2 if span else np.linalg.norm(pts[:, :2] - mid[:2], axis=1).max()
    ob.scale = (1 / k,) * 3
    ob.location = tuple(-mid / k)
    camera(2.1 * w / h if span else 2.12)
    lights(.95)
    area((-1, 1, 9), 3, (1, .95, .9), 170)
    if not mod.startswith("rocket"):  # Mirror-bright things need a room to reflect: large pale walls behind the camera.
        area((-6, 3, 8), 9, (.86, .90, 1), 420)
        area((6, -3, 8), 8, (.55, .66, 1), 260)
    render(folder, name)


if __name__ == "__main__":
    folder, names = args()
    for name in names or SHOTS:
        if os.path.exists(os.path.join(MODELS, SHOTS[name][0] + ".bin")):
            shot(folder, name)
        else:
            print("no model yet for", name)
