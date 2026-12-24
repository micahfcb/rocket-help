"""The helping hand: an astronaut's glove that points. Its fingertip is at the middle of the top edge. And the same glove flat and open: stop.
    python art/ui/glove.py <work folder>"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *


def limb(points, mat=None, seg=20):
    """A soft tube through (x, y, z, radius) points with round ends."""
    obs = []
    for (a, b) in zip(points, points[1:]):
        va, vb = Vector(a[:3]), Vector(b[:3])
        n = max(2, int((vb - va).length / .035))
        for i in range(n + 1):
            t = i / n
            bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=a[3] * (1 - t) + b[3] * t, location=va.lerp(vb, t))
            obs.append(bpy.context.object)
    return obs


def melt(obs, name, voxel, smooth):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel
    apply(o, m)
    m = o.modifiers.new("s", "SMOOTH"); m.iterations = smooth
    apply(o, m)
    bpy.ops.object.shade_smooth()
    return o


def cloth():
    m, n, l, b = material("cloth")
    b.inputs["Base Color"].default_value = (.80, .77, .70, 1)
    b.inputs["Roughness"].default_value = .72
    b.inputs["Sheen Weight"].default_value = .35
    ao = n.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = .25
    r = ramp(n, .25, .95, (.30, .26, .30, 1), (.82, .79, .72, 1)); l.new(ao.outputs["AO"], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"])
    fold = noise(n, l, 5, 3, (1, 3, 1))
    weave = noise(n, l, 90, 1)
    mx = n.new("ShaderNodeMixRGB"); mx.inputs[0].default_value = .12; l.new(fold.outputs[0], mx.inputs[1]); l.new(weave.outputs[0], mx.inputs[2])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .4; bp.inputs["Distance"].default_value = .05
    l.new(mx.outputs[0], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"])
    return m


def pointing():
    """Index finger up, the others curled in, thumb to the side. Palm at the origin."""
    parts = []
    parts += limb([(-.24, .30, .06, .19), (-.23, .72, .10, .172), (-.21, 1.10, .08, .160), (-.20, 1.36, .02, .150)])
    for x, y, r in ((.08, .42, .175), (.33, .36, .165), (.54, .22, .15)):
        parts += limb([(x, y - .22, .04, r), (x + .01, y + .06, .16, r), (x + .01, y + .04, .38, r * .95), (x - .01, y - .22, .42, r * .9)])
    parts += limb([(-.34, -.42, .06, .22), (-.56, -.06, .20, .19), (-.40, .16, .40, .165), (-.18, .16, .52, .15)])
    parts += limb([(-.10, -.45, 0, .34), (-.06, .02, 0, .36)]) + limb([(.26, -.45, 0, .32), (.28, .02, 0, .32)]) + limb([(.05, -.75, 0, .33), (.10, -.45, 0, .36)])
    return parts


def flat():
    """All fingers up and apart, the palm to the front."""
    parts = []
    for x, top, lean, r in ((-.42, 1.02, -.20, .165), (-.12, 1.26, -.05, .172), (.20, 1.18, .09, .168), (.48, .88, .24, .15)):
        parts += limb([(x * .82, .10, 0, r * 1.12), (x + lean * .45, top * .6, .05, r * 1.02), (x + lean, top, .02, r * .94)])
    parts += limb([(-.36, -.50, .06, .24), (-.74, -.16, .14, .20), (-1.00, .20, .16, .175)])
    parts += limb([(-.20, -.50, 0, .36), (-.18, .05, 0, .36)]) + limb([(.22, -.50, 0, .34), (.22, .02, 0, .35)]) + limb([(.05, -.75, 0, .33), (.05, -.40, .06, .38)])
    return parts


def build(open_hand=False):
    c = cloth()
    hand = melt(flat() if open_hand else pointing(), "hand", .018, 6)
    hand.data.materials.append(c)
    # The cuff: a ring of enameled metal between two of steel, as on the rocket.
    for r0, h0, h1, m in ((.42, -.98, -.86, steel(rough=.25)), (.46, -1.22, -.98, enamel(RED, .7, .28, 1.4)), (.43, -1.32, -1.22, steel(rough=.25)), (.40, -1.75, -1.30, c)):
        o = lathe("cuff", [(0, h0), (r0, h0), (r0 + .01, (h0 + h1) / 2), (r0, h1), (0, h1)], m, 96, .03)
        o.rotation_euler = (-math.pi / 2, 0, 0)
        o.location = (.08, 0, 0)
    for o in list(bpy.context.scene.collection.objects):
        o.select_set(False)


folder, only = args()
for name in only or ("glove", "glove-flat"):
    start(420, 160, height=560)
    build(name == "glove-flat")
    cam = camera(2.55, 0, (.02, -.15, 0)) if name == "glove" else camera(3.0, 0, (-.06, -.17, 0))
    lights(1.05)
    area((-3, -1, 6), 3, (1, .92, .85), 160)
    render(folder, name)
