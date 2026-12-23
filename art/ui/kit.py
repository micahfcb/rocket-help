"""Shared workshop for the interface pictures: materials, light, turned parts, screws, camera.

Every script here runs with Blender 5 as a Python module and gets a work folder for its PNG files:
    python art/ui/instruments.py <work folder> [part ...]
Afterwards `python art/ui/pack.py <work folder>` writes the small WebP files into src/ui/img.

The light is one story for all parts: a warm soft key from the upper left, blue space from the right and
from below, and near-black behind the camera. ART.md has the colours.
"""
import bpy, math, os, sys
from mathutils import Vector

STEEL = (.62, .64, .67)
CREAM = (.86, .74, .53)
BLUE = (.10, .47, .72)
RED = (.60, .030, .022)
YELLOW = (.86, .47, .035)
NAVY = (.022, .035, .085)


def hexa(h):
    """An sRGB hex colour as linear values."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


# Every picture is made once, large enough for a sharp screen. pack.py makes both sizes from it.
SHARP = 2


def start(size=512, samples=160, height=None):
    """`size` is in points of the page. The picture gets SHARP pixels for each."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    try:
        pr = bpy.context.preferences.addons["cycles"].preferences
        pr.compute_device_type = "METAL"
        pr.get_devices()
        for d in pr.devices:
            d.use = d.type == "METAL"
        sc.cycles.device = "GPU"
    except TypeError:
        pass
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = size * SHARP
    sc.render.resolution_y = (height or size) * SHARP
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Punchy"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    return sc


def camera(width, tilt=0.0, center=(0, 0, 0)):
    """Looks down -z at the parts, which lie in the xy plane. `width` is the width of the picture."""
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    sc = bpy.context.scene
    ratio = sc.render.resolution_y / sc.render.resolution_x
    cam.ortho_scale = width if ratio <= 1 else width * ratio
    ob = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(ob)
    c = Vector(center)
    ob.location = c + Vector((0, -math.sin(tilt) * 12, math.cos(tilt) * 12))
    ob.rotation_euler = (tilt, 0, 0)
    sc.camera = ob
    return ob


def area(loc, size, color, power, target=(0, 0, 0), size_y=None):
    li = bpy.data.lights.new("a", "AREA")
    li.shape = "RECTANGLE"
    li.size = size
    li.size_y = size_y or size
    li.color = color
    li.energy = power
    ob = bpy.data.objects.new("a", li)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def world(strength=1.0):
    """Space around the parts: blue on the right, violet below, dark in front."""
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    bg = n["Background"]
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0, (.10, .06, .17, 1)
    e[1].position, e[1].color = 1, (.05, .10, .30, 1)
    m = n.new("ShaderNodeMapRange")
    m.inputs[1].default_value, m.inputs[2].default_value = -1, 1
    l.new(sep.outputs[0], m.inputs[0])
    l.new(m.outputs[0], ramp.inputs[0])
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1.6
    l.new(tc.outputs["Generated"], nz.inputs[0])
    mul = n.new("ShaderNodeMixRGB")
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = .8
    l.new(ramp.outputs[0], mul.inputs[1])
    l.new(nz.outputs[0], mul.inputs[2])
    l.new(mul.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = strength


def lights(power=1.0, front=True):
    world(.55)
    area((-3.6, 6.0, 4.2), 3.2, (1, .88, .72), 900 * power, size_y=2.2)   # warm key, upper left
    area((-1.0, 7.5, 1.2), 5, (1, .94, .86), 260 * power, size_y=.7)      # thin strip for the edges
    area((7, -2.4, 2.2), 4, (.26, .48, 1), 520 * power, size_y=1.4)       # blue space, right
    area((-2.5, -7, 1.8), 4, (1, .42, .16), 90 * power, size_y=1.0)       # a little fire from below
    if front:
        area((1.5, 1.0, 9), 1.6, (.80, .88, 1), 90 * power)               # soft fill from the front


def fire_light(power=1.0):
    """The second light pass: only a fire on the side of the play field."""
    world(0)
    area((-6, 1.0, 1.7), 3.5, (1, .33, .07), 620 * power, size_y=4)
    area((-2, 6, 1.2), 3, (1, .45, .12), 170 * power, size_y=1)


# ------------------------------------------------------------ materials

def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]


def ramp(n, a, b, ca=(0, 0, 0, 1), cb=(1, 1, 1, 1)):
    r = n.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    e[0].position, e[1].position = a, b
    e[0].color, e[1].color = ca, cb
    return r


def noise(n, l, scale, detail=4, stretch=None):
    t = n.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = scale
    t.inputs["Detail"].default_value = detail
    tc = n.new("ShaderNodeTexCoord")
    if stretch:
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = stretch
        l.new(tc.outputs["Object"], mp.inputs[0])
        l.new(mp.outputs[0], t.inputs[0])
    else:
        l.new(tc.outputs["Object"], t.inputs[0])
    return t


def turned_streaks(n, l, fine=70):
    """Fine grooves around the z axis, as a lathe leaves them."""
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Object"], sep.inputs[0])
    comb = n.new("ShaderNodeCombineXYZ")
    ln = n.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    flat = n.new("ShaderNodeCombineXYZ")
    l.new(sep.outputs[0], flat.inputs[0])
    l.new(sep.outputs[1], flat.inputs[1])
    l.new(flat.outputs[0], ln.inputs[0])
    l.new(ln.outputs["Value"], comb.inputs[0])
    # The direction instead of an angle, because an angle jumps on one side and leaves a seam.
    di = n.new("ShaderNodeVectorMath")
    di.operation = "NORMALIZE"
    l.new(flat.outputs[0], di.inputs[0])
    ds = n.new("ShaderNodeSeparateXYZ")
    l.new(di.outputs[0], ds.inputs[0])
    for i in (0, 1):
        k = n.new("ShaderNodeMath")
        k.operation = "MULTIPLY"
        k.inputs[1].default_value = .035
        l.new(ds.outputs[i], k.inputs[0])
        l.new(k.outputs[0], comb.inputs[i + 1])
    t = n.new("ShaderNodeTexNoise")
    t.inputs["Scale"].default_value = fine
    t.inputs["Detail"].default_value = 3
    l.new(comb.outputs[0], t.inputs[0])
    return t


def steel(color=STEEL, rough=.30, turned=True, dirt=.7):
    m, n, l, b = material("steel")
    b.inputs["Metallic"].default_value = 1
    t = turned_streaks(n, l) if turned else noise(n, l, 6, 6, (1, 60, 1))
    r = n.new("ShaderNodeMapRange")
    r.inputs[3].default_value, r.inputs[4].default_value = rough - .10, rough + .14
    l.new(t.outputs[0], r.inputs[0])
    l.new(r.outputs[0], b.inputs["Roughness"])
    b.inputs["Anisotropic"].default_value = .75
    if turned:
        tan = n.new("ShaderNodeTangent")
        tan.direction_type = "RADIAL"
        tan.axis = "Z"
        l.new(tan.outputs[0], b.inputs["Tangent"])
    # Darker in the corners, where a cloth does not reach.
    ao = n.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = .12
    mx = n.new("ShaderNodeMixRGB")
    mx.inputs[1].default_value = (*[c * (1 - dirt) for c in color], 1)
    mx.inputs[2].default_value = (*color, 1)
    p = ramp(n, .35, .95)
    l.new(ao.outputs["AO"], p.inputs[0])
    l.new(p.outputs[0], mx.inputs[0])
    l.new(mx.outputs[0], b.inputs["Base Color"])
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = .05
    bp.inputs["Distance"].default_value = .02
    l.new(t.outputs[0], bp.inputs["Height"])
    l.new(bp.outputs[0], b.inputs["Normal"])
    return m


def enamel(color, wear=.5, rough=.30, scale=1.0):
    """Paint baked on metal: a soft clear coat, tiny waves, and edges rubbed down to the steel."""
    m, n, l, b = material("enamel")
    geo = n.new("ShaderNodeNewGeometry")
    nz = noise(n, l, 9 * scale, 8)
    # Edges: the difference between a rounded normal and the real one marks them, on any mesh.
    bev = n.new("ShaderNodeBevel")
    bev.samples = 8
    bev.inputs["Radius"].default_value = .035 / scale
    dot = n.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    l.new(bev.outputs[0], dot.inputs[0])
    l.new(geo.outputs["Normal"], dot.inputs[1])
    inv = n.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1
    l.new(dot.outputs["Value"], inv.inputs[1])
    mul = n.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    pr = ramp(n, .40, .56)
    l.new(nz.outputs[0], pr.inputs[0])
    l.new(inv.outputs[0], mul.inputs[0])
    l.new(pr.outputs[0], mul.inputs[1])
    edge = ramp(n, .008, .02)
    l.new(mul.outputs[0], edge.inputs[0])
    amt = n.new("ShaderNodeMath")
    amt.operation = "MULTIPLY"
    amt.inputs[1].default_value = wear
    l.new(edge.outputs[0], amt.inputs[0])
    # Colour: slight fading, dirt in the corners.
    fade = noise(n, l, 2.2 * scale, 5)
    fr = ramp(n, .3, .7, (*[c * .84 for c in color], 1), (*[min(1, c * 1.08) for c in color], 1))
    l.new(fade.outputs[0], fr.inputs[0])
    ao = n.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = .14 / scale
    ar = ramp(n, .3, .9, (.30, .26, .26, 1), (1, 1, 1, 1))
    l.new(ao.outputs["AO"], ar.inputs[0])
    dm = n.new("ShaderNodeMixRGB")
    dm.blend_type = "MULTIPLY"
    dm.inputs[0].default_value = 1
    l.new(fr.outputs[0], dm.inputs[1])
    l.new(ar.outputs[0], dm.inputs[2])
    mx = n.new("ShaderNodeMixRGB")
    mx.inputs[2].default_value = (*STEEL, 1)
    l.new(amt.outputs[0], mx.inputs[0])
    l.new(dm.outputs[0], mx.inputs[1])
    l.new(mx.outputs[0], b.inputs["Base Color"])
    l.new(amt.outputs[0], b.inputs["Metallic"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = .55
    b.inputs["Coat Roughness"].default_value = .12
    peel = noise(n, l, 5 * scale, 2)
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = .05
    bp.inputs["Distance"].default_value = .03
    l.new(peel.outputs[0], bp.inputs["Height"])
    l.new(bp.outputs[0], b.inputs["Normal"])
    l.new(bp.outputs[0], b.inputs["Coat Normal"])
    return m


def rubber(color=(.012, .013, .016)):
    m, n, l, b = material("rubber")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = .62
    return m


def glow(color, power):
    m, n, l, b = material("glow")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = power
    b.inputs["Roughness"].default_value = .15
    return m


def dark_glass():
    """Only its reflections are used: pack.py turns black into clear."""
    m, n, l, b = material("glass")
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    b.inputs["Roughness"].default_value = .035
    b.inputs["IOR"].default_value = 1.6
    b.inputs["Coat Weight"].default_value = 1
    b.inputs["Coat Roughness"].default_value = .02
    return m


# ------------------------------------------------------------ shapes

def rounded(profile, r, steps=5):
    """Rounds the inner corners of a list of (radius, height) points."""
    out = [profile[0]]
    for a, p, b in zip(profile, profile[1:], profile[2:]):
        a, p, b = Vector(a), Vector(p), Vector(b)
        d1, d2 = (a - p), (b - p)
        k = min(r, d1.length * .48, d2.length * .48)
        s, e = p + d1.normalized() * k, p + d2.normalized() * k
        for i in range(steps + 1):
            t = i / steps
            out.append(tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t))
    out.append(profile[-1])
    return out


def link(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return ob


def lathe(name, profile, mat, seg=192, r=.012, loc=(0, 0, 0)):
    """Turns a profile of (radius, height) around z. Points run from the inside to the outside, or downwards."""
    p = rounded(profile, r)
    verts, faces = [], []
    for rad, z in p:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append((rad * math.cos(a), rad * math.sin(a), z))
    for j in range(len(p) - 1):
        for i in range(seg):
            k = (i + 1) % seg
            faces.append((j * seg + i, (j + 1) * seg + i, (j + 1) * seg + k, j * seg + k))
    ob = link(name, verts, faces, mat)
    ob.location = loc
    return ob


def tube(name, points, radius, mat, seg=24, closed=False):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = seg // 4
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for q, p in zip(sp.points, points):
        q.co = (*p, 1)
    sp.use_cyclic_u = closed
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(mat)
    sp.use_smooth = True
    return ob


def arc(r, a0, a1, z=0, steps=64, center=(0, 0)):
    """Points on a circle. Angles in degrees, against the clock, 0 is to the right."""
    return [(center[0] + r * math.cos(math.radians(a0 + (a1 - a0) * i / steps)),
             center[1] + r * math.sin(math.radians(a0 + (a1 - a0) * i / steps)), z) for i in range(steps + 1)]


def apply(ob, mod):
    with bpy.context.temp_override(object=ob, active_object=ob):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def screw(x, y, z, r, mat, turn=0.0):
    """A small pan head with one slot."""
    ob = lathe("screw", [(0, .55 * r), (.5 * r, .5 * r), (.86 * r, .3 * r), (r, 0), (r, -.4 * r)], mat, 40, .1 * r)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .5 * r))
    cut = bpy.context.object
    cut.scale = (3 * r, .24 * r, .5 * r)
    with bpy.context.temp_override(object=cut, active_object=cut, selected_editable_objects=[cut]):
        bpy.ops.object.transform_apply(location=True, scale=True)
    m = ob.modifiers.new("b", "BOOLEAN")
    m.object = cut
    m.operation = "DIFFERENCE"
    apply(ob, m)
    bpy.data.objects.remove(cut)
    ob.location = (x, y, z)
    ob.rotation_euler = (0, 0, turn)
    return ob


def screws(n, r, z, size, mat, off=0.0):
    for i in range(n):
        a = 2 * math.pi * i / n + off
        screw(math.cos(a) * r, math.sin(a) * r, z, size, mat, a * 3.7 + i)


def plate(name, outline, depth, mat, bevel=.03, holes=(), z=0.0):
    """A flat piece cut from sheet. `outline` and `holes` are lists of (x, y)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = depth / 2
    cu.bevel_depth = bevel
    cu.bevel_resolution = 5
    cu.offset = -bevel * .9
    for pts in (outline, *holes):
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for q, p in zip(sp.points, pts):
            q.co = (p[0], p[1], 0, 1)
        sp.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(mat)
    ob.location.z = z
    return ob


def round_rect(w, h, r, steps=14, cx=0, cy=0):
    pts = []
    for sx, sy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(steps + 1):
            t = math.radians(a + 90 * i / steps)
            pts.append((cx + sx * (w / 2 - r) + r * math.cos(t), cy + sy * (h / 2 - r) + r * math.sin(t)))
    return pts


def render(folder, name):
    sc = bpy.context.scene
    sc.render.filepath = os.path.join(folder, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("rendered", name, flush=True)


def clear_lights():
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(o)


def args():
    if len(sys.argv) < 2:
        sys.exit("usage: <script> <work folder> [part ...]")
    folder = os.path.abspath(sys.argv[1])
    os.makedirs(folder, exist_ok=True)
    return folder, sys.argv[2:]
