"""The buttons of the screens: every one is a whole modeled thing, sign and all, lit as one piece.
    python art/ui/buttons.py <work folder> [play next check again | pause settings back left right redo done | wheel star ornament land | sign-next sign-music ... | rocket map]
The big ones are launch buttons: a red dome that glows from the inside, with a fat cream sign on it. The small ones are caps of
colored enamel with a raised sign, or a little glass dome with the real thing in it."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector
from kit import *

BRASS = (.80, .44, .10)


# ------------------------------------------------------------ outlines

def soften(points, r, steps=10):
    """Rounds every corner of a closed outline with the radius r."""
    out, n = [], len(points)
    for i in range(n):
        a, p, b = (Vector(points[(i + k) % n]) for k in (-1, 0, 1))
        u, v = (a - p).normalized(), (b - p).normalized()
        half = math.acos(max(-1, min(1, u.dot(v)))) / 2
        if half > math.pi / 2 - .02:
            out.append(tuple(p)); continue
        d = min(r / math.tan(half), (a - p).length * .49, (b - p).length * .49)
        rr = d * math.tan(half)
        c = p + (u + v).normalized() * (rr / math.sin(half))
        s, e = p + u * d - c, p + v * d - c
        a0, a1 = math.atan2(s.y, s.x), math.atan2(e.y, e.x)
        while a1 - a0 > math.pi: a1 -= 2 * math.pi
        while a1 - a0 < -math.pi: a1 += 2 * math.pi
        out += [(c.x + rr * math.cos(a0 + (a1 - a0) * k / steps), c.y + rr * math.sin(a0 + (a1 - a0) * k / steps)) for k in range(steps + 1)]
    return out


def line(points, w, steps=16):
    """A fat stroke with round ends along a list of points, as one outline."""
    left, right = [], []
    p = [Vector(q) for q in points]
    for i, q in enumerate(p):
        t = ((p[min(i + 1, len(p) - 1)] - q).normalized() + (q - p[max(i - 1, 0)]).normalized()).normalized()
        n = Vector((-t.y, t.x)) * w / 2
        left.append(q + n); right.append(q - n)
    t0, t1 = (p[1] - p[0]).normalized(), (p[-1] - p[-2]).normalized()
    cap = lambda c, t: [c + (Vector((t.y, -t.x)) * math.cos(a) + t * math.sin(a)) * w / 2 for a in (math.pi * k / steps for k in range(steps + 1))]
    return [tuple(v) for v in right + cap(p[-1], t1) + left[::-1] + cap(p[0], -t0)]


TRIANGLE = soften([(-.40, .56), (.62, 0), (-.40, -.56)], .15)
ARROW = soften([(-.60, .17), (-.02, .17), (-.02, .54), (.64, 0), (-.02, -.54), (-.02, -.17), (-.60, -.17)], .085)
flip = lambda pts, k=1.0: [(-x * k, y * k) for x, y in pts][::-1]
scaled = lambda pts, k, dx=0.0, dy=0.0: [(x * k + dx, y * k + dy) for x, y in pts]


def turned_arrow(r=.40, w=.20):
    """Three quarters of a ring with an arrow head: once again."""
    a0, a1 = 25, 318
    ring = [(r * math.cos(math.radians(a0 + (a1 - a0) * i / 60)), r * math.sin(math.radians(a0 + (a1 - a0) * i / 60))) for i in range(61)]
    tip = Vector(ring[0]); t = Vector((ring[0][0] - ring[1][0], ring[0][1] - ring[1][1])).normalized(); n = Vector((-t.y, t.x))
    head = [tip - t * .08 + n * .33, tip + t * .42, tip - t * .08 - n * .33]
    return [line(ring, w), soften([tuple(v) for v in head][::-1], .075)]


# ------------------------------------------------------------ materials

def candy(deep, bright, power, middle=(.03, -.17, .2), size=1.0):
    """The dome: thick colored glass with a lamp under it. Bright in the middle and low, deep at the rim."""
    m, n, l, b = material("candy")
    geo = n.new("ShaderNodeNewGeometry")
    d = n.new("ShaderNodeVectorMath"); d.operation = "DISTANCE"; d.inputs[1].default_value = middle
    l.new(geo.outputs["Position"], d.inputs[0])
    r = ramp(n, .06 * size, .70 * size, (*bright, 1), (*deep, 1)); r.color_ramp.interpolation = "EASE"
    l.new(d.outputs["Value"], r.inputs[0])
    l.new(r.outputs[0], b.inputs["Base Color"]); l.new(r.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = power
    b.inputs["Roughness"].default_value = .22
    b.inputs["Coat Weight"].default_value = 1
    b.inputs["Coat Roughness"].default_value = .03
    b.inputs["Coat IOR"].default_value = 1.6
    return m


def porcelain(color=(1, .86, .58), power=.07):
    """The raised signs and the ring of the big buttons: thick, clean cream enamel."""
    m, n, l, b = material("porcelain")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = .26
    b.inputs["Coat Weight"].default_value = .8
    b.inputs["Coat Roughness"].default_value = .06
    b.inputs["Emission Color"].default_value = (1, .80, .50, 1)
    b.inputs["Emission Strength"].default_value = power
    return m


def raised(outlines, mat, z, depth=.16, bevel=.055):
    for i, p in enumerate(outlines):
        area2 = sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(p, p[1:] + p[:1]))
        plate("sign", p if area2 < 0 else p[::-1], depth, mat, bevel, z=z + i * .002)


def stage(size, samples=260):
    """Clear, full colors: these stand before a bright world."""
    sc = start(size, samples)
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"


def day(power=.52, front=True):
    """The light of the screens. Three clear shapes are mirrored in every dome: a window at the upper left, a thin strip above, blue space at the lower right."""
    world(1.0)
    area((-3.4, 5.4, 6.2), 2.3, (1, .93, .82), 760 * power, size_y=1.5)
    area((-.4, 7.5, 1.6), 6, (1, .95, .88), 330 * power, size_y=.6)
    area((7, -2.8, 2.4), 3.6, (.30, .50, 1), 560 * power, size_y=1.2)
    area((-4.5, -6, 2.2), 3.5, (1, .44, .18), 170 * power, size_y=.9)
    area((1.2, .8, 10), 4.5, (1, .95, .86), 420 * power).visible_glossy = front
    area((4.5, 5.5, 5), 3, (.70, .82, 1), 300 * power)


# ------------------------------------------------------------ the big ones

def big(folder, name, outlines):
    stage(340)
    lathe("bezel", [(.885, .02), (.892, .14), (.935, .19), (.985, .15), (1, .06), (1, -.12)], steel((.74, .76, .79), .20), r=.028)
    lathe("ring", [(.745, .05), (.755, .17), (.80, .205), (.868, .19), (.888, .08)], porcelain((.95, .80, .56), .0), r=.03)
    screws(10, .828, .195, .030, steel((.78, .79, .80), .22, False), math.pi / 10)
    lathe("lip", [(.675, -.1), (.68, .17), (.705, .225), (.735, .20), (.752, .05)], steel((.80, .81, .83), .16), r=.02)
    lathe("groove", [(.60, -.06), (.69, -.06)], rubber((.006, .006, .01)), r=.001)
    lathe("dome", [(0, .40), (.30, .375), (.50, .295), (.615, .165), (.652, .0), (.655, -.1)], candy((.42, .004, .004), (1, .15, .008), 1.0), r=.09)
    raised(outlines, porcelain(), .40)
    camera(2.2)
    day(front=False)  # its mirror image would lie across the sign
    render(folder, "button-" + name)


BIG = {
    "play": lambda: [scaled(TRIANGLE, .70)], "next": lambda: [scaled(ARROW, .66)],
    "check": lambda: [soften([(-.42, .01), (-.27, .16), (-.09, -.02), (.29, .38), (.44, .24), (-.09, -.32)], .055)],
    "again": lambda: [scaled(p, .74) for p in turned_arrow()],
}


# ------------------------------------------------------------ the small ones

def cap(color, high=.12):
    lathe("bezel", [(.80, .0), (.805, .15), (.87, .215), (.965, .165), (1, .07), (1, -.12)], steel((.74, .76, .79), .19), r=.04)
    lathe("groove", [(.74, -.05), (.81, -.05)], rubber((.006, .006, .01)), r=.001)
    lathe("cap", [(0, high + .055), (.40, high + .045), (.64, high + .01), (.745, .03), (.775, -.1)], enamel(color, .25, .22, 2), r=.06)


def small_one(folder, name, color, build):
    stage(170)
    cap(color)
    build(.165)
    camera(2.2)
    day()
    render(folder, "button-" + name)


SEA, GRAPE, LEAF, NIGHT = (.020, .20, .42), (.17, .055, .40), (.020, .27, .21), (.022, .050, .15)


def gear(z):
    teeth, pts = 8, []
    for i in range(teeth):
        a = 2 * math.pi * i / teeth
        for da, r in ((-.24, .385), (-.155, .56), (.155, .56), (.24, .385)):
            pts.append((r * math.cos(a + da), r * math.sin(a + da)))
    st = steel(BRASS, .20)
    ob = plate("gear", soften(pts, .035, 5), .13, st, .035, holes=[[(.19 * math.cos(t), .19 * math.sin(t)) for t in [-2 * math.pi * k / 60 for k in range(60)]]], z=z)
    lathe("hub", [(.15, z - .05), (.16, z + .11), (.20, z + .145), (.25, z + .12), (.27, z)], steel((.80, .81, .83), .16), r=.02)
    lathe("eye", [(0, z + .05), (.17, z + .02)], candy((.7, .05, .0), (1, .32, .04), 1.0), r=.02)
    return ob


def bars(z):
    raised([soften([(x - .125, .40), (x + .125, .40), (x + .125, -.40), (x - .125, -.40)], .07) for x in (-.215, .215)], porcelain(), z + .01, .15, .055)


SMALL = {
    "pause": (NIGHT, bars),
    "settings": (NIGHT, gear),
    "back": (SEA, lambda z: raised([flip(scaled(ARROW, .86))], porcelain(), z + .01, .15, .06)),
    "left": (SEA, lambda z: raised([line([(.16, .36), (-.20, 0), (.16, -.36)], .24)], porcelain(), z + .01, .15, .06)),
    "right": (SEA, lambda z: raised([line([(-.16, .36), (.20, 0), (-.16, -.36)], .24)], porcelain(), z + .01, .15, .06)),
    "done": ((.012, .36, .06), lambda z: raised([soften([(-.56, .02), (-.33, .25), (-.10, .02), (.36, .46), (.58, .24), (-.10, -.44)], .06)], porcelain(power=.2), z + .01, .16, .06)),
    "redo": (LEAF, lambda z: raised([scaled(p, 1.0) for p in turned_arrow(.39, .20)], porcelain(), z + .01, .15, .055)),
}


def corners(n, turn=0.0, r=1.0, inner=None, soft=.16):
    """A shape with `n` soft corners. With `inner` it has as many bays between them, like a flower or a star."""
    k = n * 2 if inner else n
    pts = [((inner if inner and i % 2 else r) * math.cos(turn + 2 * math.pi * i / k), (inner if inner and i % 2 else r) * math.sin(turn + 2 * math.pi * i / k)) for i in range(k)]
    return soften(pts, soft, 8)


def tool(folder, name, outline, deep, bright):
    """The button of one thing to throw. Each has its own shape and its own color, so that it is known without looking twice. The thing itself is laid on top by the page."""
    stage(190)
    plate("bezel", outline, .22, steel((.76, .78, .80), .19), .085, z=-.06)
    plate("groove", scaled(outline, .845), .02, rubber((.006, .006, .01)), .004, z=.155)
    plate("cap", scaled(outline, .80), .10, candy(deep, bright, .85, (0, .05, .2), 1.25), .05, z=.15)
    camera(2.2)
    day(front=False)
    render(folder, "tool-" + name)


q = math.pi
TOOL = {
    "wheel": (lambda: [(math.cos(q * i / 90), math.sin(q * i / 90)) for i in range(180)], (.80, .22, .0), (1, .62, .04)),        # round, yellow
    "star": (lambda: corners(4, q / 4, 1.20, None, .42), (.0, .06, .40), (.02, .42, 1)),       # a square, blue
    "ornament": (lambda: corners(8, q / 8, 1.0, .80, .30), (.36, .0, .12), (1, .10, .36)),   # a flower, pink
    "land": (lambda: corners(6, q / 2, 1.07, None, .16), (.02, .16, .02), (.22, .74, .06)),     # six corners, green
}


def showcase(folder, name, picture, size, dy, tint, bright):
    """A little glass dome with the real thing in it, on a lit stage."""
    stage(230, 300)
    lathe("bezel", [(.80, .0), (.805, .15), (.87, .215), (.965, .165), (1, .07), (1, -.12)], steel((.74, .76, .79), .19), r=.04)
    lathe("collar", [(.735, -.05), (.74, .19), (.765, .225), (.80, .20), (.81, .05)], enamel(RED, .4, .24, 2.2), r=.02)
    m, n, l, b = material("stage")
    geo = n.new("ShaderNodeNewGeometry"); d = n.new("ShaderNodeVectorMath"); d.operation = "DISTANCE"; d.inputs[1].default_value = (0, -.12, -.4)
    l.new(geo.outputs["Position"], d.inputs[0]); r = ramp(n, .05, .80, (*[min(1, c * 2.6) for c in tint], 1), (*[c * .16 for c in tint], 1)); r.color_ramp.interpolation = "EASE"
    l.new(d.outputs["Value"], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"]); l.new(r.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = .8; b.inputs["Roughness"].default_value = .6
    lathe("bowl", [(0, -.42), (.45, -.38), (.68, -.18), (.745, .06)], m, r=.12)
    im = bpy.data.images.load(os.path.join(folder, picture + ".png"))
    m = bpy.data.materials.new("cut"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new("ShaderNodeTexImage"); t.image = im; e = n.new("ShaderNodeEmission"); e.inputs[1].default_value = bright; c = n.new("ShaderNodeBsdfTransparent"); x = n.new("ShaderNodeMixShader")
    l.new(t.outputs[0], e.inputs[0]); l.new(t.outputs[1], x.inputs[0]); l.new(c.outputs[0], x.inputs[1]); l.new(e.outputs[0], x.inputs[2]); l.new(x.outputs[0], n["Material Output"].inputs[0])
    w, h = im.size; k = size / max(w, h); w, h = w * k / 2, h * k / 2
    me = bpy.data.meshes.new("cut"); me.from_pydata([(-w, dy - h, -.05), (w, dy - h, -.05), (w, dy + h, -.05), (-w, dy + h, -.05)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], "uv", q) for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
    me.materials.append(m); ob = bpy.data.objects.new("cut", me); bpy.context.scene.collection.objects.link(ob)
    # The glass: clear, with only its mirror light.
    m = bpy.data.materials.new("glass"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    g = n.new("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = .02; c = n.new("ShaderNodeBsdfTransparent"); f = n.new("ShaderNodeFresnel"); f.inputs[0].default_value = 1.45; x = n.new("ShaderNodeMixShader")
    l.new(f.outputs[0], x.inputs[0]); l.new(c.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], n["Material Output"].inputs[0])
    lathe("glass", [(0, .40), (.30, .365), (.55, .265), (.72, .10)], m, r=.1)
    camera(2.2)
    day(front=False)
    render(folder, "button-" + name)


def oval(x, y, a, b, turn=0.0):
    c, s = math.cos(turn), math.sin(turn)
    return [(x + a * math.cos(t) * c - b * math.sin(t) * s, y + a * math.cos(t) * s + b * math.sin(t) * c) for t in (-2 * math.pi * i / 48 for i in range(48))]


def wave(y):
    return line([(x / 20, y + .15 * math.sin(x / 20 * 2 * math.pi / 1.05)) for x in range(-16, 17)], .21)


def bow(r, a, w=.17):
    return line([(-.20 + r * math.cos(math.radians(t)), r * math.sin(math.radians(t))) for t in range(-a, a + 1, 4)], w)


def loose(folder, name, outlines, holes=(), dot=None):
    """A raised sign without a button around it, screwed on a plate: cream enamel on a dark steel back. It is not for tapping."""
    stage(170)
    back, front = steel((.30, .33, .40), .3), porcelain(power=.12)
    for i, p in enumerate(outlines):
        area2 = sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(p, p[1:] + p[:1])); p = p if area2 < 0 else p[::-1]
        o = plate("back", p, .10, back, .03, z=-.04 + i * .002); o.data.offset = .045
        plate("sign", p, .14, front, .05, holes, z=.10 + i * .002)
    if dot: lathe("dot", [(0, .27), (.10, .25), (.17, .16), (.175, .0)], candy((.42, .004, .004), (1, .15, .008), 1.0, (dot[0], dot[1], .2), .5), r=.04, loc=(*dot, 0))
    camera(2.2)
    day(front=False)
    render(folder, "sign-" + name)


LOOSE = {
    "next": lambda: dict(outlines=[ARROW]),
    "music": lambda: dict(outlines=[line([(-.30, -.50), (-.30, .52)], .16), line([(.50, -.34), (.50, .70)], .16), line([(-.30, .50), (.50, .68)], .26), oval(-.48, -.54, .28, .21, .35), oval(.32, -.38, .28, .21, .35)]),
    "sound": lambda: dict(outlines=[soften([(-.82, .25), (-.52, .25), (-.12, .60), (-.12, -.60), (-.52, -.25), (-.82, -.25)], .07), bow(.42, 42), bow(.80, 46)]),
    "calm": lambda: dict(outlines=[wave(.27), wave(-.27)]),
    "side": lambda: dict(outlines=[round_rect(1.70, 1.14, .20)], holes=[round_rect(1.32, .76, .09)[::-1]], dot=(.40, -.14)),
}

SHOW = {"rocket": ("rocket5", 1.34, .03, (.10, .22, .70), 1.4), "map": ("pink-saved", 1.66, 0, (.24, .12, .52), 1.05)}

if __name__ == "__main__":
    folder, names = args()
    for name in names or [*BIG, *SMALL, *TOOL, *("sign-" + n for n in LOOSE), *SHOW]:
        if name in BIG: big(folder, name, BIG[name]())
        elif name in SMALL: small_one(folder, name, *SMALL[name])
        elif name.startswith("sign-"): loose(folder, name[5:], **LOOSE[name[5:]]())
        elif name in TOOL: tool(folder, name, TOOL[name][0](), *TOOL[name][1:])
        else: showcase(folder, name, *SHOW[name])
