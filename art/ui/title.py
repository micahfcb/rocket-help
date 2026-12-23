"""The name of the game as a sign built from the rocket's hull: steel letters with enameled faces, rivets, and the round window as "o".
    python art/ui/title.py <work folder> <font.ttf> [--draft]
The font is Lexend ExtraBold (open license), a static instance made with fontTools."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector
from kit import *


def striped(base, band, lo, hi, wear=.7):
    """Enamel with a painted band between two heights, like the livery of the rocket."""
    m = enamel(base, wear, .26, 1.2)
    n, l = m.node_tree.nodes, m.node_tree.links
    fr = next(x for x in n if x.type == "VALTORGB" and x.outputs[0].links and x.outputs[0].links[0].to_node.type == "MIX_RGB" and x.outputs[0].links[0].to_socket == x.outputs[0].links[0].to_node.inputs[1])
    dm = fr.outputs[0].links[0].to_node
    geo = n.new("ShaderNodeNewGeometry")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(geo.outputs["Position"], sep.inputs[0])
    a = n.new("ShaderNodeMath"); a.operation = "GREATER_THAN"; a.inputs[1].default_value = lo
    b = n.new("ShaderNodeMath"); b.operation = "LESS_THAN"; b.inputs[1].default_value = hi
    l.new(sep.outputs[1], a.inputs[0]); l.new(sep.outputs[1], b.inputs[0])
    c = n.new("ShaderNodeMath"); c.operation = "MULTIPLY"
    l.new(a.outputs[0], c.inputs[0]); l.new(b.outputs[0], c.inputs[1])
    mx = n.new("ShaderNodeMixRGB"); mx.inputs[2].default_value = (*band, 1)
    l.new(c.outputs[0], mx.inputs[0]); l.new(fr.outputs[0], mx.inputs[1]); l.new(mx.outputs[0], dm.inputs[1])
    return m


def letter(ch, font, size, x, y, z, mat, depth, bevel, offset):
    cu = bpy.data.curves.new(ch, "FONT")
    cu.body = ch
    cu.font = font
    cu.size = size
    cu.extrude = depth
    cu.bevel_depth = bevel
    cu.bevel_resolution = 6
    cu.offset = offset
    cu.resolution_u = 20
    ob = bpy.data.objects.new(ch, cu)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = (x, y, z)
    cu.materials.append(mat)
    bpy.context.view_layer.update()
    return ob


def advance(font_path, text, size):
    """Glyph positions from the font itself, in the units of Blender's text size."""
    from fontTools.ttLib import TTFont
    f = TTFont(font_path)
    hm, cm, upm = f["hmtx"], f.getBestCmap(), f["head"].unitsPerEm
    return [hm[cm[ord(c)]][0] / upm * size for c in text]


def word(text, font, path, size, y, face, edge, track, rivets, window=None):
    # Blender scales a font by its own height, so measure one glyph and correct.
    adv = advance(path, text, size)
    probe = letter("H", font, size, 0, 0, 0, edge, 0, 0, 0)
    from fontTools.ttLib import TTFont
    f = TTFont(path)
    cap = f["OS/2"].sCapHeight / f["head"].unitsPerEm * size
    k = cap / probe.dimensions.y
    bpy.data.objects.remove(probe)
    total = sum(adv) + track * (len(text) - 1)
    x = -total / 2
    for i, ch in enumerate(text):
        s = size * k
        if window == i:
            r = adv[i] * .47
            cx, cy = x + adv[i] / 2, y + f["OS/2"].sxHeight / f["head"].unitsPerEm * size / 2
            porthole(cx, cy, r)
        else:
            # The hull behind, thick and of bare steel, and the enameled face let into it.
            letter(ch, font, s, x, y, 0, edge, .15, .028, .030)
            letter(ch, font, s, x, y, .165, face, .035, .050, -.030)
        for (fx, fy) in rivets.get(i, ()):
            rv = lathe("rivet", [(0, .026), (.018, .022), (.030, .006), (.031, -.02)], STUD, 24, .004)
            rv.location = (x + fx * adv[i], y + fy * cap, .246)
        x += adv[i] + track
    return total


def porthole(cx, cy, r):
    k = r
    def ring(pts, mat, seg=160, rr=.012):
        o = lathe("o", [(a * k, b * k) for a, b in pts], mat, seg, rr * k)
        o.location = (cx, cy, .02)
    ring([(.66, -.3), (.66, .52), (.72, .60), (.96, .52), (1.02, .40), (1.02, -.5)], steel(rough=.24), rr=.05)
    ring([(.62, -.3), (.62, .50), (.655, .60), (.70, .56), (.70, .3)], enamel(RED, .7, .25, 2), rr=.03)
    m, n, l, b = material("window")
    b.inputs["Emission Color"].default_value = (1, .43, .03, 1)
    b.inputs["Base Color"].default_value = (.4, .15, .01, 1)
    lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .35
    rp = ramp(n, 0, .8, (1, 1, 1, 1), (.25, .25, .25, 1)); l.new(lw.outputs["Facing"], rp.inputs[0])
    mu = n.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 2.2
    l.new(rp.outputs[0], mu.inputs[0]); l.new(mu.outputs[0], b.inputs["Emission Strength"])
    b.inputs["Roughness"].default_value = .08
    b.inputs["Coat Weight"].default_value = 1
    ring([(0, .52), (.3, .48), (.5, .36), (.63, .16)], m, rr=.1)
    for i in range(8):
        a = math.pi * 2 * i / 8 + .39
        rv = lathe("bolt", [(0, .030), (.016, .026), (.026, .008), (.027, -.02)], STUD, 24, .004)
        rv.location = (cx + math.cos(a) * k * .845, cy + math.sin(a) * k * .845, .02 + .565 * k)
    li = bpy.data.lights.new("w", "POINT"); li.energy = 9; li.color = (1, .5, .1); li.shadow_soft_size = .1
    o = bpy.data.objects.new("w", li); bpy.context.scene.collection.objects.link(o); o.location = (cx, cy, .75)


def build(path):
    global STUD
    STUD = steel((.72, .73, .76), .24, False)
    font = bpy.data.fonts.load(path)
    edge = steel((.52, .54, .58), .30, False)
    cream = striped((.92, .80, .57), RED, .335, .475)
    red = striped((.62, .030, .022), (.80, .70, .52), -1.02, -.90)
    word("Rocket", font, path, 1.62, 0, cream, edge, .055,
         {0: ((.21, .90), (.21, .10)), 3: ((.17, .93), (.17, .08)), 5: ((.42, .10),)}, window=1)
    word("Help", font, path, 1.62, -1.36, red, edge, .055, {0: ((.20, .90), (.20, .10), (.80, .90), (.80, .10)), 2: ((.5, .93), (.5, .08))})
    # Each word sits on two rails, as a sign on the side of a tower does.
    rod = steel((.42, .44, .48), .3, False)
    for x0, x1, y in ((-2.75, 2.65, .30), (-2.75, 2.65, .74), (-1.75, 1.75, -1.10), (-1.75, 1.75, -.66)):
        tube("rail", [(x0, y, -.20), (x1, y, -.20)], .034, rod)
    for x in (-1.15, 1.30):
        tube("post", [(x, .95, -.26), (x, -1.3, -.26)], .045, rod)


def look():
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("cam"); cam.lens = 70
    ob = bpy.data.objects.new("cam", cam); sc.collection.objects.link(ob)
    ob.location = (.9, -4.6, 12.6)
    # A little roll: the name climbs to the right, like the rocket.
    look_at = (Vector((0, -.17, 0)) - ob.location).normalized()
    right = look_at.cross(Vector((0, 1, 0))).normalized()
    m = Matrix((right, right.cross(look_at), -look_at)).transposed()
    ob.rotation_euler = (m @ Matrix.Rotation(math.radians(-7), 3, "Z")).to_euler()
    sc.camera = ob


def light_title():
    world(.5)
    area((6.5, -3.6, 4.2), 4.0, (1, .58, .26), 1500, size_y=2.2)     # the burning planet: warm, low, from the right
    area((-6, 5.5, 3.6), 4.5, (.42, .62, 1), 1150, size_y=2)         # cool space, upper left
    area((.5, 7, 6), 6, (1, .93, .84), 900, size_y=1.4)              # a soft strip along the upper edges
    area((-1, 1, 11), 4, (.95, .95, 1), 150)


if __name__ == "__main__":
    folder, rest = args()
    draft = "--draft" in rest
    start(760 if draft else 1360, 48 if draft else 200, height=460 if draft else 823)
    build(rest[0])
    look()
    light_title()
    render(folder, "title")
    if not draft:
        clear_lights()
        world(0)
        area((6, -4.5, 2.4), 4, (1, .36, .08), 1500, size_y=3)
        render(folder, "title-fire")
