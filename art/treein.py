"""Inside the mirror ball of the last planet: a round room of silver tiles that opens like a flower. Pack `treein`. Places, silver and light: src/scene/treein.ts.
    python art/treein.py <picture folder> [color|bake|count] [names ...] [to=<folder for the files>]

Checklist
 1. The real fire is the brightest and the only warm thing. So all metal is cool silver.
 2. Tiles are real pieces, each a little crooked: they flash one after the other when the eye moves. The shine is made in the game, the picture holds only the soft bevel.
 3. One angle opens the whole ball. The hinge of a petal lies on the floor.
 4. The bowls say "water": blue drops, as on the bowls outside.
"""
from tree import *

C, R, N, FOOT = 5.2, 14.6, 10, 13.642          # height of the middle over the floor, radius of the ball, petals, distance of the hinge. The same numbers stand in src/scene/treein.ts.
HALF = 180 / N; LOW, TOP = math.degrees(math.asin(-C / R)), 84.0
def at(turn, high, r=R): return np.array([math.sin(RAD(turn)) * math.cos(RAD(high)) * r, math.sin(RAD(high)) * r + C, math.cos(RAD(turn)) * math.cos(RAD(high)) * r - FOOT])

def tile(st):
    """One tile, 1 m wide and high, its face to +z, origin in its middle. It is drawn 1.8 m large."""
    def f(d):
        if d: return bevel(box(.97, .97, .10), .05, 5).move(0, 0, -.05)
        a, b = .485, .425; v = [(x * a, y * a, -.05) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x * b, y * b, 0) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; return Geo(v, [(4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)])
    st.both(f, "silvertile", cage=.03, dens=1.0)
def petal(st):
    """One of ten parts of the ball. Origin: the hinge on the floor, +z looks out of the room. Turn it around its own x: 0 shut, 70 degrees open. It carries the tiles."""
    skin = lambda d: facing(Geo([tuple(at(u * HALF, h, R + .42)) for h in np.linspace(LOW, TOP, HI(d, 60, 9)) for u in np.linspace(-1, 1, HI(d, 20, 4))], grid(HI(d, 20, 4) - 1, HI(d, 60, 9) - 1), [(0, 1)]), 0, (0, 0, -1)); st.both(skin, "petalskin", cage=.12, dens=.10)
    first = count(st); st.both(lambda d: sweep([at(HALF - .35, h, R - .02) for h in np.linspace(LOW, TOP, HI(d, 80, 10))], np.linspace(.17, .09, HI(d, 80, 10)), HI(d, 14, 4), up=(1, 0, 0)), "petalrib", cage=.05, dens=.22); repeat(st, first, [T(0), (np.diag([-1., 1, 1]), np.zeros(3))])
    st.both(lambda d: sweep([at(u * HALF, LOW + .8, R - .06) for u in np.linspace(-1, 1, HI(d, 40, 4))], .22, HI(d, 14, 5), caps=False), "petalrib", cage=.05, dens=.22)
    st.both(lambda d: lathe(turned([(.01, -.40), (.30, -.10), (.34, .16), (.18, .46), (.01, .80)], 30) if d else [(0, -.42), (.36, .02), (.22, .42), (0, .82)], HI(d, 40, 7)).rot("x", 62).move(*at(0, TOP + .6, R - .04)), "petalrib", cage=.05, dens=.5, smooth=True)
def glassbowl(st):
    """A bowl of blue glass on a foot, 2.8 m wide and 0.95 m high, with white drops. The water has a radius of 1.2 m at y 0.72, and it is not here. Origin on the floor."""
    lo = [(.62, .0), (.56, .08), (.24, .16), (.26, .26), (.90, .36), (1.30, .62), (1.42, .92), (1.34, .95), (1.18, .66), (.80, .46), (0, .42)]
    st.both(lambda d: lathe(turned(lo, 90) if d else lo, HI(d, 160, 20)), "bowlglass", cage=.06, dens=.8, smooth=True)
    st.both(lambda d: lathe(fillet([(1.33, .92), (1.39, .99), (1.46, .93), (1.40, .87)], .02, 5) if d else [(1.32, .93), (1.40, 1.0), (1.47, .90)], HI(d, 160, 20)), "silverrim", cage=.03, dens=.7)

def surfaces_in():
    s = mats.Surface("silvertile", metal=0.0); n = s.noise(3, 3); e = s.big(s.math("ABSOLUTE", s.axis(0)), s.math("ABSOLUTE", s.axis(1))); c = s.mix(s.ramp(n, .3, .7), "#b8bfe0", "#d4daf4"); c = s.mix(s.ramp(e, .415, .455), c, "#8088b8"); s.finish(c, .15)
    s = mats.Surface("petalskin"); s.finish(s.mix(s.noise(1.2, 3), "#1c1030", "#2c1848"), .8); mats.steel("petalrib", "#c4cae8", .30, (5, 5, 5), "#6a74a4", metal=.8); mats.steel("silverrim", "#ccd4ee", .22, (6, 6, 6), "#7a84ac", metal=.8)
    s = mats.Surface("bowlglass", glow=.18); y = s.axis(1); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); u = s.math("ABSOLUTE", s.mul(s.sub(s.math("FRACT", s.mul(a, 9 / TAU)), .5), TAU / 9 * 1.28)); v = s.mul(s.sub(y, .70), 1.15); far = s.math("SQRT", s.add(s.mul(s.axis(0), s.axis(0)), s.mul(s.axis(2), s.axis(2))))
    drop = s.big(s.ramp(s.math("SQRT", s.add(s.mul(u, u), s.mul(v, v))), .118, .108), s.mul(s.ramp(s.sub(u, s.mul(s.sub(.24, v), .50)), .006, -.006), s.mul(s.ramp(v, .24, .235), s.ramp(v, .0, .01)))); out = s.ramp(far, 1.10, 1.14); c = s.mix(s.ramp(y, .05, .95), "#1450b8", "#3aa0f4"); s.finish(s.mix(s.mul(drop, out), c, "#eef6ff"), .12)

ALL_IN = {"tile": tile, "petal": petal, "glassbowl": glassbowl}
VIEW_IN = {"tile": ((0, 0, 0), 1.6, 20, 14), "petal": ((0, 8, -4), 24, 205, 8), "glassbowl": ((0, .5, 0), 3.4, 20, 26)}
if __name__ == "__main__":
    st = Studio("treein", 512, ao=.12, margin=.004); city.st = st; only = [n for n in ALL_IN if n in sys.argv]; names = only or list(ALL_IN)
    for i, n in enumerate(names): st.model(n, (i * 34.0, 0, 0)); ALL_IN[n](st)
    surfaces(); surfaces_farm(); surfaces_tree(); surfaces_in(); say(st.triangles())
    if "count" in DO: sys.exit()
    if "color" in DO: st.picture(f"{OUT}/treein-color.png", [(t, h, tuple(st.place[n] + np.array(c)), w) for n in names for c, w, t, h in [VIEW_IN[n]]], samples=20, size=700, light=1.0, sky="#3a3c78")
    if BAKE: st.bake(tint=(.20, .22, .40), far=.5, ao_strength=.55); st.write((70, 60), low=(50, 40))
