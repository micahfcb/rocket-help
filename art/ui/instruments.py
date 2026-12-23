"""The play controls and gauges, as parts of the rocket: portholes with steel rims, enameled rings, screws, glass.
    python art/ui/instruments.py <work folder> [part ...]"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *


def passes(folder, name, fire=True):
    """The part in the light of space, and the same part lit only by a fire (added on top while a fire is near)."""
    lights()
    render(folder, name)
    if fire:
        clear_lights()
        fire_light()
        render(folder, name + "-fire")


def screws(n, r, z, size, mat, off=0.0):
    for i in range(n):
        a = 2 * math.pi * i / n + off
        screw(math.cos(a) * r, math.sin(a) * r, z, size, mat, a * 3.7 + i)


def porthole(color, bolts=8, well=(.012, .02, .03), window=.74, wear=.8, bolt=.036):
    """A ring of brushed steel with screws, a raised enamel collar, and a dark well behind the window."""
    w = window
    lathe("flange", [(w + .06, .0), (w + .06, .115), (.955, .07), (1, .03), (1, -.1)], steel(rough=.27), r=.02)
    lathe("collar", [(w - .005, -.05), (w + .005, .19), (w + .035, .235), (w + .095, .215), (w + .125, .06)], enamel(color, wear, scale=2.2), r=.03)
    lathe("lip", [(w - .055, -.12), (w - .055, .10), (w - .035, .14), (w - .003, .14), (w, .0)], steel((.72, .74, .77), .20), r=.014)
    if bolts:
        screws(bolts, (w + .125 + .97) / 2, .085, bolt, steel((.75, .76, .78), .25, False), math.pi / bolts)
    lathe("well", [(0, -.34), (w * .7, -.32), (w - .05, -.12)], rubber(well), r=.1)


def dome(folder, name, r, size, h=.24, lift=.1):
    """The glass alone. pack.py makes everything but its reflections clear."""
    start(size, 96)
    bpy.context.scene.render.film_transparent = True
    pts = [(r * math.sin(t), lift + h * (math.cos(t) - 1) + h * .0 + .1) for t in [i / 40 * math.pi / 2 * .92 for i in range(41)]]
    lathe("dome", pts, dark_glass(), r=.001)
    camera(2.2)
    # Only what would really be mirrored: a tall soft window, a thin edge, and blue from the right.
    world(0)
    area((-4.2, 5.2, 4.6), 3.2, (1, .95, .88), 420, size_y=1.5)
    area((-1.0, 7.5, 1.2), 5, (1, .96, .9), 200, size_y=.6)
    area((7, -2.4, 2.0), 3.6, (.45, .68, 1), 420, size_y=1.1)
    render(folder, name)


def water(folder):
    start(440)
    porthole(BLUE, 10)
    camera(2.2)
    passes(folder, "water")
    dome(folder, "water-glass", .69, 440)


def small(folder, name, color, bolts):
    start(300)
    porthole(color, bolts, window=.72, bolt=.045)
    camera(2.2)
    passes(folder, name)


def fire(folder):
    small(folder, "fire", RED, 6)
    dome(folder, "small-glass", .67, 300)


def slot(folder):
    small(folder, "slot", CREAM, 6)


# The controls sit on one pipe around the water tank. Unit: the radius of the tank's ring, 10.75 mm.
PIPE_R, SMALL_R = 20.5 / 10.75, 6.5 / 10.75
ANGLES = (200, 153, 106, 59)


def pipe(folder):
    for count in (3, 4):
        start(620)
        st, collar = steel((.55, .57, .61), .30, False), enamel(BLUE, .8, scale=2.5)
        used = ANGLES[:count]
        for a, b in zip(used, used[1:]):
            # Only the piece between two sockets, because an empty socket is see-through.
            tube("pipe", arc(PIPE_R, a - 16.5, b + 16.5, -.12), .062, st)
            m = (a + b) / 2
            c, s = math.cos(math.radians(m)), math.sin(math.radians(m))
            tube("feed", [(c * .95, s * .95, -.14), (c * PIPE_R, s * PIPE_R, -.12)], .050, st)
            tube("joint", arc(PIPE_R, m - 2.6, m + 2.6, -.12, 6), .098, collar)
            tube("nut", [(c * 1.05, s * 1.05, -.14), (c * 1.13, s * 1.13, -.14)], .088, st)
        camera(5.4, center=(-.25, .35, 0))
        passes(folder, f"pipe{count}", fire=False)


def launch(folder):
    # The housing has a deep groove: the glass tube that fills while the button is held.
    start(560)
    lathe("flange", [(.93, -.1), (.93, .10), (.955, .125), (.985, .09), (1, -.1)], steel(rough=.26), r=.014)
    lathe("groove", [(.72, -.1), (.93, -.1)], rubber((.006, .008, .014)), r=.001)
    lathe("inner", [(.60, -.1), (.60, .10), (.63, .15), (.69, .13), (.725, .05), (.725, -.1)], steel((.70, .72, .75), .22), r=.02)
    lathe("floor", [(0, -.1), (.6, -.1)], rubber((.006, .008, .014)), r=.001)
    camera(2.2)
    passes(folder, "launch")
    start(400)
    lathe("cap", [(0, .30), (.30, .29), (.50, .235), (.575, .15), (.585, -.05)], enamel(RED, .7, .24, 1.6), r=.06)
    arrow = [(0, .37), (.30, .03), (.11, .03), (.11, -.30), (-.11, -.30), (-.11, .03), (-.30, .03)]
    plate("sign", arrow, .02, enamel((.90, .84, .70), .35, .3, 3), .016, z=.292)
    camera(1.3)
    passes(folder, "launch-cap", fire=False)


def knob(folder):
    """The small push buttons of the menus and the pause button. Signs are cut in by the page."""
    start(260)
    lathe("ring", [(.80, -.1), (.80, .10), (.84, .15), (.93, .13), (1, .02), (1, -.1)], steel(rough=.24), r=.025)
    lathe("cap", [(0, .10), (.60, .10), (.74, .075), (.785, .0), (.79, -.1)], enamel((.030, .055, .125), .8, .30, 2), r=.04)
    camera(2.2)
    passes(folder, "knob", fire=False)


def pointer(folder):
    """The sign that shows the way to a fire: an enamel plate with one tip. The page turns it around the middle of its disc."""
    start(360)
    def drop(r, tip, soft):
        # A circle, and the two lines from it that meet in a rounded tip.
        a = math.degrees(math.acos((r - soft) / (tip - soft)))
        return [p[:2] for p in arc(r, 90 + a, 450 - a, steps=120) + arc(soft, 90 - a, 90 + a, steps=20, center=(0, tip - soft))]
    plate("back", drop(.77, 1.16, .07), .08, steel((.72, .74, .77), .24, False), .03)
    plate("red", drop(.715, 1.075, .05), .10, enamel(RED, .55, .26, 2), .035, z=.04)
    lathe("rim", [(.555, .05), (.565, .17), (.60, .20), (.645, .17), (.655, .05)], enamel(CREAM, .5, .28, 2.4), r=.02)
    lathe("disc", [(0, .135), (.57, .145)], enamel((.016, .028, .075), .3, .34, 2), r=.01)
    screw(0, .86, .115, .05, steel((.75, .76, .78), .25, False), .6)
    camera(2.4)
    passes(folder, "pointer", fire=False)


def lamp(folder):
    """The one main action of a screen: the round window of the rocket with the light on behind it."""
    start(640)
    lathe("flange", [(.80, .0), (.80, .115), (.955, .07), (1, .03), (1, -.1)], steel(rough=.27), r=.02)
    lathe("collar", [(.735, -.05), (.745, .19), (.775, .235), (.835, .215), (.865, .06)], enamel(RED, .8, scale=2.2), r=.03)
    lathe("lip", [(.685, -.12), (.685, .10), (.705, .14), (.737, .14), (.74, 0)], steel((.72, .74, .77), .20), r=.014)
    screws(12, .918, .085, .032, steel((.75, .76, .78), .25, False), math.pi / 12)
    # Behind the amber glass is a real little room: a pale bowl with a bulb in it.
    bowl, n, l, b = material("bowl")
    b.inputs["Base Color"].default_value = (.42, .30, .05, 1)
    b.inputs["Roughness"].default_value = .55
    lathe("bowl", [(0, -.62), (.40, -.58), (.62, -.36), (.70, .02)], bowl, r=.12)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.17, location=(0, -.12, -.42))
    bulb = bpy.context.object
    bpy.ops.object.shade_smooth()
    bulb.data.materials.append(glow((1, .66, .10), 15))
    m, n, l, b = material("amber")
    b.inputs["Base Color"].default_value = (1, .74, .07, 1)
    b.inputs["Transmission Weight"].default_value = 1
    b.inputs["Roughness"].default_value = .30
    b.inputs["IOR"].default_value = 1.25
    b.inputs["Coat Weight"].default_value = 1
    b.inputs["Coat Roughness"].default_value = .02
    # Fine rings in the pressed glass, as in an old signal lamp. They break the light.
    tc = n.new("ShaderNodeTexCoord"); ln = n.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; l.new(tc.outputs["Object"], ln.inputs[0])
    mu = n.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 78; l.new(ln.outputs["Value"], mu.inputs[0])
    si = n.new("ShaderNodeMath"); si.operation = "SINE"; l.new(mu.outputs[0], si.inputs[0])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .22; bp.inputs["Distance"].default_value = .02
    l.new(si.outputs[0], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"])
    lathe("glass", [(0, .20), (.35, .175), (.58, .10), (.69, .0)], m, r=.1)
    camera(2.2)
    lights(front=False)
    bpy.context.scene.cycles.samples = 400
    render(folder, "lamp")


def signs(folder):
    """The signs of the main button, cut from dark steel, lit from behind by the lamp and from above by the room."""
    def bow(cx, cy, r, w, a0, a1, n=40):
        o = [(cx + (r + w / 2) * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + (r + w / 2) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
        k = [(cx + (r - w / 2) * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + (r - w / 2) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
        return o + k[::-1]
    shapes = {
        "play": [[(-.52, .74), (.80, 0), (-.52, -.74)]],
        "next": [[(-.80, .20), (.10, .20), (.10, .66), (.86, 0), (.10, -.66), (.10, -.20), (-.80, -.20)]],
        "check": [[(-.82, .02), (-.52, .30), (-.20, -.06), (.52, .72), (.82, .44), (-.20, -.66)]],
        "again": [bow(0, -.04, .56, .30, 62, 372)[:-1], [(.12, .92), (.12, .16), (.72, .60)]],
    }
    for name, parts in shapes.items():
        start(260, 200)
        for i, p in enumerate(parts):
            p = p if sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(p, p[1:] + p[:1])) < 0 else p[::-1]
            plate("sign", p, .16, enamel((.045, .060, .105), .9, .30, 1.6), .05, z=.0 + i * .004)
        camera(2.2)
        lights(1.1)
        area((0, 0, -4), 3, (1, .5, .1), 200)
        area((0, -5, 1.0), 4, (1, .55, .15), 340, size_y=1)
        render(folder, "sign-" + name)


def heart_shape(s, n=120):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x / 17, (y + 2.4) / 17))
    # Round the notch and the point, so that rims can follow them.
    for _ in range(round(n * .09)):
        pts = [((a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4) for a, p, b in zip(pts[-1:] + pts[:-1], pts, pts[1:] + pts[:1])]
    return [(x * s, y * s) for x, y in pts]


def cushion(color, size=.80, high=.30):
    """A heart that is thick in the middle, like a poured drop of enamel."""
    pts = heart_shape(size, 120)
    verts, faces, rings = [], [], 14
    for j in range(rings):
        k = 1 - j / rings
        z = high * math.sqrt(1 - k ** 2.6)
        verts += [(x * k, y * k + (1 - k) * .02, z) for x, y in pts]
    verts.append((0, .02, high))
    for j in range(rings - 1):
        for i in range(120):
            q = (i + 1) % 120
            faces.append((j * 120 + i, j * 120 + q, (j + 1) * 120 + q, (j + 1) * 120 + i))
    for i in range(120):
        faces.append(((rings - 1) * 120 + i, (rings - 1) * 120 + (i + 1) % 120, len(verts) - 1))
    return link("cushion", verts, faces, enamel(color, .0, .16, 2))


def hearts(folder):
    def seat():
        plate("rim", heart_shape(1.0), .10, steel(rough=.24, turned=False), .045, holes=[heart_shape(.80)[::-1]])
        plate("bed", heart_shape(.86), .02, rubber((.012, .014, .028)), .001, z=-.07)
    # The player's hearts are red. The boss has violet ones, so that nobody mixes them up.
    for name, color in (("heart-off", None), ("heart-on", (.62, .022, .035)), ("heart-boss", (.30, .030, .62))):
        start(200)
        seat()
        if color:
            cushion(color)
        camera(2.3)
        passes(folder, name, fire=False)


def hit(folder):
    """The big heart that breaks in the middle of the screen, and the gold star of a hit on the boss."""
    start(560)
    cushion((.68, .018, .028), .98, .42)
    camera(2.3)
    passes(folder, "heart-big", fire=False)
    start(260)
    star = [((1 if i % 2 == 0 else .50) * math.sin(math.pi * i / 5), (1 if i % 2 == 0 else .50) * math.cos(math.pi * i / 5)) for i in range(10)]
    verts = [(x, y, 0) for x, y in star] + [(0, 0, .42), (0, 0, -.1)]
    faces = [(i, 10, (i + 1) % 10) for i in range(10)] + [(i, (i + 1) % 10, 11) for i in range(10)]
    ob = link("star", verts, faces, enamel((.92, .52, .03), .0, .2, 2), smooth=False)
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method = .07, 4, "NONE"
    apply(ob, m)
    camera(2.3)
    passes(folder, "gold", fire=False)


def gauge(folder):
    start(360)
    lathe("flange", [(.93, -.1), (.93, .12), (.955, .15), (.985, .10), (1, -.1)], steel(rough=.26), r=.014)
    lathe("groove", [(.745, -.1), (.93, -.1)], rubber((.006, .008, .014)), r=.001)
    lathe("inner", [(.66, -.1), (.66, .10), (.68, .15), (.72, .14), (.745, .05), (.745, -.1)], enamel(CREAM, .8, scale=2.2), r=.02)
    lathe("well", [(0, -.3), (.5, -.28), (.66, -.08)], rubber((.008, .012, .03)), r=.1)
    # Two stops at the lower ends of the scale.
    st = steel((.72, .74, .77), .22, False)
    for a in (-52, 232):
        tube("stop", [(.75 * math.cos(math.radians(a)), .75 * math.sin(math.radians(a)), 0), (.92 * math.cos(math.radians(a)), .92 * math.sin(math.radians(a)), 0)], .035, st)
    camera(2.2)
    passes(folder, "gauge")


def sheet(folder, name, w, h, r, color, px, bolts, rim=.05, wear=.7, bolt=.055):
    """An enameled plate in a steel frame. The page stretches the middle and keeps the corners (border-image)."""
    start(px, height=round(px * (h + .16) / (w + .16)))
    plate("frame", round_rect(w, h, r), .10, steel(rough=.28, turned=False), .025, holes=[round_rect(w - 2 * rim, h - 2 * rim, r - rim)[::-1]])
    plate("face", round_rect(w - 2 * rim - .012, h - 2 * rim - .012, r - rim), .08, enamel(color, wear, .34, 1.3), .022, z=-.015)
    st = steel((.75, .76, .78), .25, False)
    for i, (x, y) in enumerate(bolts):
        screw(x, y, .04, bolt, st, i * 1.3 + .4)
    camera(w + .16)
    passes(folder, name, fire=False)


def plates(folder):
    q = 1.28
    sheet(folder, "plate", 3.2, 3.2, .34, (.030, .052, .115), 420, [(sx * q, sy * q) for sx in (-1, 1) for sy in (-1, 1)], .05, .8, .07)
    sheet(folder, "strip", 3.2, 1.0, .30, (.030, .052, .115), 420, [], .06, .8, .07)


def port(folder):
    """A large window for a moving picture or a big portrait. The page draws behind the glass."""
    start(640)
    porthole(CREAM, 12, window=.80, bolt=.026)
    camera(2.2)
    passes(folder, "port", fire=False)


def switch(folder):
    """A toggle switch like the ones on the instrument panel, with a small lamp above it."""
    for on in (True, False):
        start(220, height=340)
        st = steel((.72, .74, .77), .22, False)
        plate("base", round_rect(1.16, 1.9, .3), .10, steel(rough=.28, turned=False), .03)
        plate("face", round_rect(.98, 1.72, .22), .06, enamel((.030, .052, .115), .7, .34, 1.5), .02, z=.05)
        for y in (.80, -.80):
            screw(0, y, .10, .05, st, y)
        m = glow((1, .55, .10), 3.2) if on else rubber((.05, .035, .02))
        o = lathe("lamp", [(0, .10), (.05, .08), (.075, .0)], m, 40, .01); o.location = (0, .60, .08)
        o = lathe("bezel", [(.075, .0), (.078, .07), (.115, .055), (.12, 0)], st, 40, .01); o.location = (0, .60, .08)
        o = lathe("nut", [(.12, .0), (.12, .14), (.17, .17), (.26, .12), (.27, 0)], st, 6, .02); o.location = (0, -.12, .08)
        o = lathe("collar", [(.02, .22), (.10, .20), (.15, .10), (.16, 0)], st, 64, .02); o.location = (0, -.12, .12)
        lever = lathe("lever", [(0, .98), (.07, .96), (.125, .86), (.125, .74), (.085, .5), (.060, 0)], enamel(CREAM, .5, .25, 2) if on else steel((.62, .64, .67), .25, False), 64, .03)
        lever.location = (0, -.12, .18)
        lever.rotation_euler = (math.radians(-33 if on else 33), 0, 0)
        camera(1.32, 0)
        lights()
        if on:
            li = bpy.data.lights.new("l", "POINT"); li.energy = .8; li.color = (1, .5, .1); q = bpy.data.objects.new("l", li); bpy.context.scene.collection.objects.link(q); q.location = (0, .60, .35)
        render(folder, "switch-on" if on else "switch-off")


PARTS = {"water": water, "fire": fire, "slot": slot, "pipe": pipe, "launch": launch, "knob": knob, "pointer": pointer, "lamp": lamp,
         "hearts": hearts, "hit": hit, "gauge": gauge, "plates": plates, "port": port, "switch": switch, "signs": signs}

if __name__ == "__main__":
    folder, names = args()
    for name in names or PARTS:
        PARTS[name](folder)
