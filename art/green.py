"""The garden after a giant's party: one present as large as a hill, houses in teapots and gourds, clover, ferns, lanterns.
    python art/green.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<model folder>]

Checklist, written before the first shape
 1. The present reads as a black shape: a sunk, tilted box with a loose lid and a bow that hangs down to the moss on both sides.
 2. It is three things, one inside the other: ribbon, paper, wooden box. All of them share one origin and one tilt.
 3. The bow is a bow at first sight: full loops with a visible inside, and a fat knot. A narrow path of planks on them shows how large it is.
 4. Paper is thick and old: soft edges, creases, a printed pattern that faded, water that climbs from the ground.
 5. Red belongs to ribbon, toadstools and lanterns only. Doors, windows and pots stay blue, clay and ochre.
 6. A teapot is glazed clay: the glaze ran and stopped above the foot, it has fine cracks, and one break was mended with staples.
 7. Leaves are blades with a middle rib, veins and a cup shape that holds water. They are never flat cards.
 8. Ferns have an air gap between the leaflets, and the young ones are rolled like a snail.
 9. Brightest: paper and pot. Darkest: under the lid, under the leaves. Plants stay in the middle.
10. Everything on the ground goes 0.1 to 0.3 m into it. Wide things follow the round planet (16 m).
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
import bpy
import studio
from studio import say
from parts import PartStudio as Studio
import mats
from bands import *
from village import _beam, _fine, _lo_beam, arch, door, inside, no_floor, soft_box, window
import gift
from gift import LID, PITCH, ROLL, TOP

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO and a not in ("small", "fast") and not a.startswith("to=")]; studio.MODELS = next((a[3:] for a in sys.argv if a.startswith("to=")), studio.MODELS)
rnd = np.random.RandomState(4)


# ------------------------------------------------------------------ houses

def leaf(points, side, half, cup=.18, fork=0.0, shape=None, wave=0.0, seed=0):
    prof = shape or (lambda t: np.sin(np.clip(t * .97 + .03, 0, 1) ** .72 * math.pi) ** .75)
    return Band(points, side, lambda t: half * np.maximum(prof(t), .03), cup=cup, fork=fork, wave=(lambda s, t: wave * half * np.sin(t * 9 + seed + np.sign(s) * .8) * np.abs(s) ** 2) if wave else None)


def blade(st, b, mat, light, veins=7, h=.02, dens=.8, cage=.05, mark=None, back=None, nt=90, rib=.03, puff=.02, T=None, T2=None, away=None):
    """A thick leaf with a middle rib and side veins. Its two faces are separate light parts."""
    def relief(s, t): a = np.abs(s); vein = np.abs(((t - a * .22) * veins) % 1 - .5) * 2; w = b.w(t); return (puff * (np.sin(np.clip(vein, 0, 1) * math.pi / 2) - 1) * smoothstep(.02, .15, a) * smoothstep(1.0, .8, a) + rib * np.exp(-(a / .05) ** 2) * (1 - .7 * t) - rib * .6 * np.exp(-((a - .11) / .05) ** 2))
    rows = (T, T2 if T2 is not None else T); n0 = len(st.his); st.hi(thick(b, 44, nt, h, relief=relief), mat)
    if mark: S, T = table(34, 4, -mark[1], mark[1]); T = mark[0] + mark[2] * (1 - (np.abs(S) / mark[1]) ** 1.3) * 1.0 + (T - .5) * mark[3] * (1 - .6 * np.abs(S) / mark[1]); g = patch(b, S, T, 0); n = patch(b, S, T, 1.0); st.hi(Geo(g.v + (n.v - g.v) * (relief(S, T).reshape(-1, 1) + h / 2 + .004), g.f), mat + "mark")
    for k in (0, 1):
        q = rows[k]; g = two_sided(b, light[0], light[1] if q is None else len(q) - 1, h * .5, None if q is None else ARR(*q))[k]; st.lo(g, mat if k == 0 or not back else back, cage=cage, dens=dens * (1 if k == 0 else .5))
        if away: st.los[-1].aside = ARR(*away)
    if away: gift.away_from(st, len(st.his) - n0, away)


def house_teapot(st):
    """House 0: a round old teapot. The spout is the chimney, the lid lies under big leaves."""
    prof = [(.66, -.16), (.66, .05), (.72, .10), (.90, .38), (1.00, .78), (.95, 1.15), (.76, 1.44), (.60, 1.56), (.60, 1.64)]; lo = [(.70, -.16), (.70, .08), (.90, .38), (1.005, .80), (.94, 1.18), (.74, 1.46), (.60, 1.62)]
    def body(d):
        if not d: return lathe(lo, 15, start=180)
        g = lathe(spline(prof, 130), 260); v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); return push(g, fbm(v, 1.5, 2, 4) * .022 + np.sin(v[:, 1] * 62 + np.sin(a) * 1.4) * .0022)
    st.both(body, "glaze", cage=.06)
    st.both(lambda d: lathe(fillet([(.62, 1.55), (.70, 1.58), (.70, 1.66), (.50, 1.86), (.24, 1.97), (0, 1.99)], .03, HI(d, 5, 0)) if d else [(.70, 1.56), (.70, 1.67), (.44, 1.90), (0, 2.0)], HI(d, 120, 10), start=180), "glaze", cage=.04, dens=.6); gone(st, 1)
    st.both(lambda d: lathe(spline([(.0, 1.95), (.09, 1.98), (.075, 2.07), (.15, 2.17), (.13, 2.29), (0, 2.33)], 40) if d else [(.09, 1.95), (.08, 2.07), (.155, 2.19), (.11, 2.30), (0, 2.33)], HI(d, 50, 6)), "glaze", cage=.05, dens=.8); gone(st, 1)
    # Spout with a torn lip, and a small iron hat above it.
    sp = [(.80, .52, 0), (1.08, .62, 0), (1.27, .90, 0), (1.36, 1.22, 0), (1.52, 1.47, 0)]; rr = lambda t: np.interp(t, [0, .3, .7, .92, 1], [.27, .20, .125, .125, .155])
    st.both(lambda d: sweep(spline(sp, HI(d, 90, 6)), rr(np.linspace(0, 1, HI(d, 90, 6))), HI(d, 60, 7), up=(0, 0, 1), seam_side=0), "glaze", cage=.05, dens=.9)
    st.hi(sweep([(1.505, 1.445, 0), (1.525, 1.478, 0)], .118, 40, up=(0, 0, 1)), "soot")
    st.both(lambda d: lathe(fillet([(.0, .17), (.10, .11), (.205, .04), (.205, .02), (.0, .05)], .006, HI(d, 3, 0)), HI(d, 50, 6)).rot("z", -14).move(1.555, 1.56, 0), "iron", cage=.04, dens=.7); st.hi(join(*[sweep([(1.52 + .10 * math.cos(a), 1.42, .10 * math.sin(a)), (1.56 + .13 * math.cos(a), 1.62, .13 * math.sin(a))], .010, 8) for a in (.5, 2.6, 4.7)]), "iron")
    # Handle, wrapped with cane.
    hd = spline([(-.84, 1.18, 0), (-1.10, 1.42, 0), (-1.38, 1.36, 0), (-1.47, 1.05, 0), (-1.32, .70, 0), (-1.06, .50, 0), (-.90, .46, 0)], 120)
    st.hi(sweep(hd, .070, 30), "glaze"); 
    wind = np.linspace(22, 88, 900); a = np.linspace(0, TAU * 21, 900); i = wind.astype(int); T = unit(np.gradient(hd, axis=0)); c = hd[i] + (hd[i + 1] - hd[i]) * (wind - i)[:, None]; up = ARR(0, 0, 1); side = np.cross(T[i], up)
    st.hi(sweep(c + (side * np.cos(a)[:, None] + up * np.sin(a)[:, None]) * .082, .024, 8, up=(.3, .2, 1)), "cane")
    st.lo(sweep(resample(hd, 9), .088, 5, caps=False), "glaze", cage=.05, dens=.9)
    # A break that somebody mended with metal staples.
    at = lambda turn, y, o=0.0: (lambda r: ARR(math.sin(turn) * (r + o), y, math.cos(turn) * (r + o)))(float(np.interp(y, [p[1] for p in prof], [p[0] for p in prof])))
    crack = [(.86, 1.40), (.80, 1.22), (.88, 1.08), (.79, .92), (.86, .78), (.80, .62)]; st.hi(sweep(spline([at(t, y, .004) for t, y in crack], 60), .010, 6), "soot")
    st.hi(join(*[sweep(fillet([at(t - .10, y - .02, -.01), at(t - .10, y - .02, .028), at(t + .10, y + .02, .028), at(t + .10, y + .02, -.01)], .015, 3), .015, 8) for t, y in ((.83, 1.30), (.835, 1.10), (.825, .90), (.83, .70))]), "brass")
    put = lambda turn, y, o=0.0, tip=0.0: (lambda g: g.rot("x", tip).move(0, y, float(np.interp(y + .2, [p[1] for p in prof], [p[0] for p in prof])) + o).rot("y", turn))
    door(st, lambda g: g.rot("x", 3).move(0, .10, .985), .52, .88); st.both(lambda d: soft_box(.72, .30, .40, .05, d, 4, .03, .02, 1).move(0, -.03, 1.10), "mossstone", cage=.04, dens=.7)
    window(st, put(-46, .66, .02, -6), .30, .34, True)
    window(st, put(172, .60, .02, -4), .34, .38, True)
    # The roof: leaves laid over the lid like a hat.
    leaf_roof(st, ((8, 1.30, .50, .0), (64, 1.18, .47, .03), (122, 1.26, .50, .0), (178, 1.20, .48, .02), (236, 1.28, .50, .0), (300, 1.22, .48, .04)), [(.02, 2.10), (.34, 2.03), (.70, 1.83), (.99, 1.55), (1.0, 1.30), (1.12, 1.08)])


CHAR = lambda st, p, q, w=.09: (st.hi(_beam(p, q, w, w), "char"), st.lo(_lo_beam(p, q, w), "char", cage=.02, dens=.5))
gone = lambda st, n: [setattr(p, "stays", False) for p in st.los[-n:]]          # these parts burn away


def leaf_roof(st, leaves, lifts, put=lambda g: g, tail=.0):
    """Big leaves laid over a roof like a hat. leaves: (turn, length, half width, dip). lifts: (r, y) of the roof from the middle outward."""
    for i, (turn, L, half, dip) in enumerate(leaves):
        P = [ARR(0, y + .012 * i - dip * smoothstep(.3, 1, k / (len(lifts) - 1)), r * (1 + (L - 1) * smoothstep(.4, 1, k / (len(lifts) - 1)))) for k, (r, y) in enumerate(lifts)]; R = put(Geo(P + [(1, 0, 0), (0, 0, 0)], []).rot("y", turn)).v; n0 = len(st.los)
        blade(st, leaf(R[:-2], R[-2] - R[-1], half, cup=-.16, wave=.05, seed=i, shape=lambda t: np.interp(t, [0, .10, .30, .55, .78, .92, 1], [.20, .52, .90, 1.0, .76, .40, .06])), "roofleaf", (2, 4), 7, .024, dens=1.0, cage=.09, back="leafback", rib=.045, puff=.034, away=(0, 5 + 3 * i, 0)); gone(st, len(st.los) - n0)


def lathe_put(prof): return lambda turn, y, o=0.0, tip=0.0: (lambda g: g.rot("x", tip).move(0, y, float(np.interp(y + .15, [p[1] for p in prof], [p[0] for p in prof])) + o).rot("y", turn))


def house_gourd(st):
    """House 1: a dried bottle gourd, two rooms high. Its bent neck is the chimney."""
    low = [(.62, -.16), (.80, .10), (1.00, .48), (1.04, .82), (.92, 1.16), (.70, 1.46), (.59, 1.62)]; top = [(.59, 1.60), (.62, 1.76), (.72, 2.02), (.70, 2.30), (.52, 2.56), (.30, 2.72), (.17, 2.84)]
    bend = lambda g: g.warp(lambda v: v + np.stack([.05 * np.sin(v[:, 1] * 2.2), v[:, 1] * 0, .04 * np.sin(v[:, 1] * 1.7)], 1)); skin = lambda g: push(g, fbm(g.v, 1.6, 3, 9) * .03 + np.cos(np.arctan2(g.v[:, 0], g.v[:, 2]) * 9) * .006)
    st.both(lambda d: bend(skin(lathe(spline(low, 110), 240)) if d else lathe(low, 13, start=180)), "gourd", cage=.07); n0 = len(st.los)
    st.both(lambda d: bend(skin(lathe(spline(top, 110), 200)) if d else lathe(top[:1] + top[2:], 12, start=180)), "gourd", cage=.07)
    neck = spline([(.0, 2.80, .0), (.03, 2.98, 0), (.14, 3.14, .02), (.32, 3.20, .04), (.46, 3.14, .05)], 60); st.both(lambda d: sweep(neck if d else resample(neck, 5), np.linspace(.17, .10, HI(d, 60, 5)), HI(d, 40, 6), up=(0, 0, 1)), "gourd", cage=.05, dens=.8); st.hi(sweep([neck[-1] - (neck[-1] - neck[-4]) * .2, neck[-1] + (neck[-1] - neck[-4]) * .15], .075, 30), "soot"); gone(st, 2)
    put = lathe_put(low); door(st, lambda g: g.rot("x", 2).move(0, .08, 1.00), .54, .90); st.both(lambda d: soft_box(.74, .30, .40, .05, d, 4, .03, .02, 1).move(0, -.05, 1.13), "mossstone", cage=.04, dens=.7)
    window(st, put(58, .72, .07, 2), .32, .36, True); window(st, put(-150, .66, .06, 0), .32, .36, True); up = lathe_put(top); window(st, up(-16, 1.92, .03, 0), .34, .38, True); gone(st, 3)
    # A cord around the waist holds the roof of leaves over the door.
    st.both(lambda d: bend(sweep([(math.sin(a) * .62, 1.62 + .012 * math.sin(a * 3), math.cos(a) * .62) for a in np.linspace(0, TAU, HI(d, 90, 13))], .045, HI(d, 14, 4), up=(0, 1, 0), caps=False)), "rope", cage=.03, dens=.6); gone(st, 1)
    leaf_roof(st, ((0, 1.12, .50, .0), (75, 1.0, .44, .02), (150, 1.05, .46, .0), (222, 1.0, .44, .03), (292, 1.04, .45, .01)), [(.50, 1.70), (.70, 1.66), (.96, 1.52), (1.16, 1.30), (1.27, 1.08)], bend)


def house_pumpkin(st):
    """House 2: a wide pumpkin with ribs, pale as clay in the rain. A clay pipe is its chimney."""
    low = [(.86, -.16), (1.12, .16), (1.30, .56), (1.26, .92), (1.06, 1.20)]; top = [(1.06, 1.20), (.78, 1.42), (.44, 1.52), (.20, 1.46), (0, 1.42)]; ribs = lambda g, a=.075: g.warp(lambda v: v * (1 + a * np.stack([o := np.abs(np.cos(np.arctan2(v[:, 0], v[:, 2]) * 5)) ** .7 - .62, o * .5, o], 1)))
    def body(prof, d):
        if not d: return ribs(lathe(prof, 20, start=180))
        g = lathe(spline(low + top[1:], 190), 300); g = push(ribs(g), fbm(g.v, 1.7, 3, 4) * .02); y = g.v[:, 1]; keep = [q for q in g.f if (y[list(q)].mean() < 1.20) == (prof is low)]; return Geo(g.v, keep)
    st.both(lambda d: body(low, d), "pumpkin", cage=.08); st.both(lambda d: body(top, d), "pumpkin", cage=.09); gone(st, 1)
    stalk = spline([(0, 1.36, 0), (.02, 1.62, .02), (-.08, 1.84, .05), (-.24, 1.96, .06)], 50); st.both(lambda d: sweep(stalk if d else resample(stalk, 4), np.interp(np.linspace(0, 1, HI(d, 50, 4)), [0, .2, 1], [.19, .11, .10]), HI(d, 40, 6), up=(0, 0, 1), shape=(lambda a: 1 + .16 * math.cos(a * 5)) if d else None), "stalk", cage=.05, dens=.8); gone(st, 1)
    pipe = [(.10, 1.0), (.10, 1.80), (.15, 1.82), (.15, 1.92), (.085, 1.92), (.08, 1.80)]; st.both(lambda d: lathe(fillet(pipe, .01, HI(d, 3, 0)) if d else [(.105, 1.0), (.105, 1.80), (.155, 1.86), (.15, 1.92), (0, 1.84)], HI(d, 60, 7)).rot("z", -5).move(.62, 0, -.42), "claypipe", cage=.04, dens=.7); gone(st, 1)
    put = lathe_put(low); door(st, lambda g: g.rot("x", -1).move(0, .06, 1.385), .56, .86); st.both(lambda d: soft_box(.78, .30, .42, .05, d, 4, .03, .02, 1).move(0, -.06, 1.50), "mossstone", cage=.04, dens=.7)
    for a in (-54, 54, 162): window(st, put(a, .52, .07, -2), .34, .34, True)
    leaf_roof(st, ((4, 1.05, .52, .0), (92, 1.0, .46, .02), (178, 1.0, .50, .0), (270, 1.05, .46, .02)), [(.16, 1.60), (.46, 1.66), (.86, 1.52), (1.16, 1.30), (1.36, 1.04)])


def ruin(st, kind):
    """What a fire leaves: the lower wall with soot (shared with the whole house), a black inside, and curved ribs of the roof."""
    R, top, H = ((.60, 1.60, 1.95), (.59, 1.60, 2.30), (1.03, 1.18, 1.62))[kind]; q = np.random.RandomState(3 + kind); inside(st, R, R, top, 13, 1.0, 1.0)
    for i, a in enumerate(np.linspace(0, TAU, 7 if kind == 2 else 6)[:-1] + .4):
        k = [1, .55, .85, .4, .95, .6][i]; f = lambda t: ARR(math.sin(a) * R * (1 - t * t * .8) * 1.0, top - .12 + (H - top) * math.sin(t * math.pi / 2) * 1.05, math.cos(a) * R * (1 - t * t * .8)); L = [f(0), f(.5 * k), f(k)]; st.hi(sweep(spline(L, 20), np.linspace(.050, .030, 20), 14, up=(.1, 0, 1)), "char"); st.lo(sweep(L, ARR(.055, .048, .034), 4, up=(.1, 0, 1)), "char", cage=.03, dens=.5)
    CHAR(st, (-R * .5, .30, .1), (R * .55, top + .12, -.15), .08); CHAR(st, (R * .3, .25, -R * .4), (-R * .45, top - .1, .1), .07)


# ------------------------------------------------------------------ plants and lights

def heads_of(k):
    """Every head of clover: place, size, turn, tilt."""
    return [((.16, 2.15, .10), .98, 14, (10, 0)), ((-.62, 1.52, .30), .80, 62, (14, 12)), ((.52, 1.02, .58), .66, 100, (16, -10))] if k == 0 else [((-.10, 1.30, .05), 1.02, 40, (12, 4)), ((.66, .84, .22), .70, 5, (14, -14)), ((-.52, .58, .52), .54, 80, (18, 10))]


def stem_of(top): foot = ARR(top[0] * .10, -.15, top[2] * .10 - .05); return [foot, foot * .6 + ARR(top[0] * .25, top[1] * .38, top[2] * .1), ARR(top[0] * .75, top[1] * .78, top[2] * .7), np.array(top)]


def clover(st, k=0):
    """Clover as tall as a house: three heads at three heights, and rain that stays in the leaves."""
    for h, (top, size, turn, tip) in enumerate(heads_of(k)):
        top = np.array(top); line = stem_of(top); st.both(lambda d: sweep(spline(line, 50) if d else ARR(line[0], line[2], line[3]), np.linspace(.060, .036, HI(d, 50, 3)) * (.7 + .3 * size), HI(d, 20, 3), caps=False, up=(1, 0, 0)), "stem", cage=.05, dens=.45)
        for i in range(3):
            b = clover_leaf(top, size, turn + 120 * i, tip, h * 3 + i); blade(st, b, "clover", (2, 5), 8, .018 * size, T=(0, .15, .38, .64, .88, 1), T2=(0, .30, .70, 1), dens=(1.0, .82, .74)[h], cage=.06, mark=(.44, .66, .14, .09), back="leafback", rib=.030, puff=.022)
            for a, t, q in ((.30, .30, .050), (-.42, .55, .036), (.10, .72, .042), (.55, .62, .024)): st.hi(ball(q * size, 20, 12, .5).move(*b.at(ARR(a), ARR(t), .016).ravel()), "drop")


def clover_leaf(top, size, turn, tip, seed, wave=.05):
    way = lambda g: g.rot("y", turn).rot("x", tip[0]).rot("z", tip[1]); P = way(Geo([(0, .0, .02), (0, .10, .22), (0, .16, .50), (0, .11, .80), (0, -.02, 1.04), (1, 0, 0)], [])).v
    return leaf(P[:-1] * size + top, P[-1], .54 * size, cup=.26, fork=.20, wave=wave, seed=seed, shape=lambda t: np.interp(t, [0, .07, .15, .26, .38, .51, .64, .77, .88, .95, 1], [.06, .24, .44, .69, .89, 1.02, 1.07, 1.03, .89, .71, .47]))


def far_clover(st, k):
    """For a distance: every head is three plain leaves with soft shade."""
    for h, (top, size, turn, tip) in enumerate(heads_of(k)):
        line = stem_of(top); st.both(lambda d: sweep(spline(line, 30) if d else ARR(line[0], line[3]), .06, HI(d, 12, 3), caps=False, up=(1, 0, 0)), "stem", cage=.35, dens=.25)
        for i in range(3):
            b = clover_leaf(np.array(top), size * 1.04, turn + 120 * i, tip, 0, 0); st.hi(thick(b, 20, 40, .02), "clover"); n0 = len(st.los)
            for k2, g in enumerate((two_sided(b, 1, 3, .01, ARR(0, .42, .80, 1))[0], two_sided(b, 1, 2, .01, ARR(0, .60, 1))[1])): st.lo(g, "clover" if k2 == 0 else "leafback", cage=.12, dens=.40 if k2 == 0 else .2); st.los[-1].soft = .7


def far_fern(st):
    for i, (turn, L, up) in enumerate(FRONDS):
        b = frond(turn, L, up); W2 = b.w; b.w = lambda t: np.maximum(W2(t), .03) * 1.15; S, T = table(16, 90); teeth = lambda S, T: S * (.52 + .50 * np.abs(np.sin(T * 27)) ** .45); under = patch(b, S * .95, T, -.02); st.hi(under, "ferndeep"); g = patch(b, teeth(S, T), T); st.hi(Geo(np.vstack([g.v, g.v - [0, .012, 0]]), g.f + [tuple(j + len(g.v) for j in q[::-1]) for q in g.f]), "fern"); st.hi(sweep(b.p[::8] + [0, .012, 0], np.linspace(.03, .010, 50), 8, up=(.3, 0, 1)), "fernvein")
        for k, g in enumerate(two_sided(b, 1, 4, .008, ARR(0, .25, .5, .78, 1))): st.lo(g, "fern" if k == 0 else "fernback", cage=.22, dens=.42 if k == 0 else .2); st.los[-1].soft = .6


def toadstool(st, k=0, far=False):
    """Three toadstools with red caps. The largest is a roof for two children."""
    for i, (x, z, H, R, lx, lz) in enumerate(((0, 0, 1.55, .92, .10, .04), (.78, .42, .82, .50, .12, .10), (-.62, .50, .56, .36, -.10, .08))):
        n = (12, 9, 8)[i] if not far else (7, 6, 5)[i]; cap = [(R * .16, -.02), (R * .80, -.10 * R), (R * 1.0, -.03), (R * .95, .16 * R), (R * .68, .45 * R), (R * .34, .60 * R), (0, .65 * R)]; tilt = lambda g: g.rot("z", -lx * 60).rot("x", lz * 60).move(x + lx, H, z + lz)
        def top(d):
            if not d: return tilt(lathe([(R * 1.03, -.02), cap[4], cap[6]] if far else [(R * 1.02, -.03)] + cap[3:] if i == 0 else [(R * 1.02, -.03), cap[3], cap[4], cap[6]], n, start=180))
            g = lathe(spline([(R * 1.0, -.05), (R * 1.012, -.015)] + cap[3:], 80), 180); return tilt(push(g, fbm(g.v, 2.4, 2, i) * .025 * R))
        under = lambda d: tilt(lathe(cap[:2] + [(R * .99, -.044)] if d else [(0, -.05), (R * 1.0, -.05)] if far else [cap[0], (R * 1.0, -.05)], HI(d, 180, n), start=180))
        st.both(top, "toadcap", cage=.09 if not far else .16, dens=(1.0, .9, .8)[i] * (1 if not far else .5)); st.los[-1].soft = .5 if far else .1
        st.both(under, "toadcap", cage=.08, dens=.45 if not far else .25)
        q = np.random.RandomState(5 + i); dots = []          # warts: bits of the old skin
        for a, t, s in ((.3, .30, .13), (1.5, .55, .11), (2.7, .35, .12), (4.0, .60, .12), (5.2, .40, .14), (.9, .82, .08), (3.3, .85, .08), (4.7, .84, .07), (2.1, .80, .09), (6.0, .78, .08), (0, .02, .10)): r = float(np.interp(t, [0, .35, .7, .95, 1], [0, .34, .68, .95, 1])) * R; y = float(np.interp(t, [0, .35, .7, .95, 1], [.65, .60, .45, .16, -.03])) * R; g = ball(s * R * 1.15, 16, 9, .45).rot("x", math.degrees(math.atan2(t * t * .9, .8))); dots.append(tilt(push(g, fbm(g.v + a, 9 / R, 2, i) * .018 * R).move(0, y, r).rot("y", math.degrees(a))))
        st.hi(join(*dots), "toadwart")
        st.both(lambda d: (lambda g: push(g, fbm(g.v * [5, 1, 5], 1.5, 3, i) * .012) if d else g)(sweep(spline([(x, -.16, z), (x + lx * .2, H * .4, z + lz * .2), (x + lx, H + .02, z + lz)], 60) if d else ARR((x, -.16, z), (x + lx * .2, H * .4, z + lz * .2), (x + lx, H + .02, z + lz)), np.interp(np.linspace(0, 1, HI(d, 60, 3)), [0, .2, .5, 1], [.27, .23, .16, .14]) * R * 1.15, HI(d, 40, (7, 6, 5)[i] if not far else 4), caps=False, up=(1, 0, 0))), "toadstem", cage=.05, dens=.6 if not far else .3)
        if not far: st.both(lambda d: tilt(lathe(fillet([(.24, -.35), (.30, -.34), (.17, -.16)], .015, 3) if d else [(.30, -.35), (.16, -.15)], HI(d, 60, 7)).scale(R)), "toadstem", cage=.04, dens=.5)


def far_lantern(st):
    st.both(lambda d: sweep([(0, -.2, 0), (-.03, 1.3, 0), (.10, 2.30, 0), (.68, 2.36, 0)], ARR(.07, .055, .042, .028), HI(d, 16, 3), up=(0, 0, 1)), "stick", cage=.06, dens=.4)
    st.both(lambda d: lathe([(0, -.36), (.16, -.33), (.17, -.28), (.30, 0), (.17, .28), (.16, .33), (0, .36)] if d else [(0, -.36), (.17, -.30), (.30, 0), (.17, .30), (0, .36)], HI(d, 60, 7)).move(.70, 1.82, 0), "lanternred", cage=.05, dens=.8); st.los[-1].soft = .4


def moss_stone(st, k):
    """A stone that has lain in the rain for ever: moss like a cushion on top."""
    q = np.random.RandomState(20 + k); s = ((1.05, .62, .82), (.62, .74, .55), (.80, .34, .66))[k]
    def form(d):
        g = ico(1, HI(d, 6, 2)); v = g.v; d1 = np.random.RandomState(20 + k).normal(size=(9, 3)); d1 /= np.linalg.norm(d1, axis=1)[:, None]; r = np.minimum(1, (.80 / np.maximum(v @ d1.T, 1e-3)).min(1)); v = v * r[:, None] * s; g = Geo(v, g.f); g = push(g, fbm(v, 1.8, 2, k) * .05) if not d else push(g, fbm(v, 1.8, 2, k) * .05 + fbm(v, 5, 3, k + 3) * .022); n = normals(g); 
        if d: g = push(g, smoothstep(.45, .75, n[:, 1] + fbm(g.v, 2.6, 3, 8) * .35) * (.05 + np.abs(noise(g.v, 7, 2)) * .03))
        g = g.move(0, s[1] * .52, 0); f = [q for q in g.f if d or g.v[list(q)][:, 1].max() > -.12]; return Geo(g.v, f)
    st.both(form, "mossstone2", cage=.24, dens=.8)


def ribbon_path(st, burned=False):
    """A piece of the ribbon that runs over the land like a fuse. Both ends fit to the next piece (every 2.6 m along x). It follows the round planet."""
    P = 2.6; wave = lambda x: .20 * np.sin(x / P * TAU) + .05 * np.sin(x / P * TAU * 2 + 1) - .05 * math.sin(1); lift = lambda x: .075 + .055 * np.sin(x / P * TAU + 1.4) + .02 * np.sin(x / P * TAU * 3); x = np.linspace(-P / 2 - 2 * P / 30, P / 2 + 2 * P / 30, 35); rad = lambda x: ARR(0, -GLOBE, 0) + np.stack([np.sin(x / GLOBE), np.cos(x / GLOBE), x * 0], -1) * (GLOBE + lift(x))[..., None] + np.stack([x * 0, x * 0, wave(x)], -1)
    X = np.linspace(-P / 2, P / 2, 400); w = .52; b = Band(rad(X), (0, 0, -1), (lambda t: w * (1 + .0 * t)) if not burned else (lambda t: w * (.80 + .16 * np.cos(t * TAU * 3) * .5 + .10 * np.cos(t * TAU * 7 + 1) - .10 * math.cos(1))), cup=.0 if not burned else .22, raw=True); per = lambda f: (lambda S, T: f(S, np.cos(T * TAU), np.sin(T * TAU)))
    folds = per(lambda S, c, s: noise(np.stack([S.ravel() * 1.6, c.ravel() * .9, s.ravel() * .9], 1), 1.0, 5).reshape(S.shape) * (.03 if not burned else .06)); crack = per(lambda S, c, s: noise(np.stack([S.ravel() * 4, c.ravel() * 4, s.ravel() * 4], 1), 1.0, 7).reshape(S.shape) * .03); face = lambda S, T: folds(S, T) + (crack(S, T) if burned else 0)
    n0 = len(st.his); st.hi(thick(b, 26, 220, .05, relief=face, edge=lambda S, T: per(lambda S2, c, s: noise(np.stack([S2.ravel() * 9, c.ravel() * 6, s.ravel() * 6], 1), 1.0, 9).reshape(S2.shape) * (.02 if not burned else .12))(S, T)), "ribbon" if not burned else "ribbonash")
    if not burned:
        for a, z in ((-.88, -.79), (.79, .88), (-.73, -.70), (.70, .73)): S, T = table(4, 220, a, z); g = patch(b, S, T, 0); n = patch(b, S, T, 1.0); st.hi(Geo(g.v + (n.v - g.v) * (face(S, T).reshape(-1, 1) + .031), g.f), "ribbonline")
    S, T = table(2, 9); S = np.concatenate([S[:, :1], S, S[:, -1:]], 1); T = np.concatenate([T[:, :1], T, T[:, -1:]], 1); up = np.full(S.shape, .03); up[:, 0] = up[:, -1] = -.20; g = patch(b, S, T, up); g = g if normals(g)[:, 1].mean() > 0 else g.flip(); g.seams = [(0, 1)]; st.lo(g, "ribbon" if not burned else "ribbonash", cage=.16, dens=.95)


def leaf_hat(st):
    """A rain hat of leaves for a child. It sits on the head between y = 0.54 and 0.70, and the ears look out of it."""
    for i, (turn, L, dip) in enumerate(((0, 1.0, 0), (72, 1.05, .008), (144, 1.0, .0), (216, 1.03, .010), (288, .98, .004))):
        P = [ARR(0, y + .003 * i - (dip if r > .15 else 0), r * (L if r > .1 else 1)) for r, y in ((.012, .705), (.075, .688), (.150, .640), (.215, .585), (.262, .535))]; R = Geo(P + [(1, 0, 0)], []).rot("y", turn).v
        b = leaf(R[:-1], R[-1], .150, cup=-.14, wave=.04, seed=i, shape=lambda t: np.interp(t, [0, .15, .40, .66, .86, 1], [.22, .50, .88, 1.0, .74, .16])); blade(st, b, "hatleaf", (2, 3), 5, .008, dens=2.2, cage=.028, back="hatback", rib=.007, puff=.008, T=(0, .36, .72, 1), T2=(0, .55, 1), away=(0, 3 + 2 * i, 0))
    st.both(lambda d: ball(.030, HI(d, 24, 6), HI(d, 14, 3)).move(0, .712, 0), "hatknob", cage=.010, dens=1.6)


def leaflet(p, d, e, n, l, w, curl=.22):
    """One round leaflet of a fern. p: its foot, d: outward, e: along the rib, n: up. Returns light front, light back, and the detailed parts."""
    at = lambda x, y, o=0.0: p + d * (l * x) + e * (w * y) - n * (l * curl * x * x - o); P = [at(0, 0), at(.42, -1), at(.42, 1), at(.93, -.52), at(.93, .52)]; F = [(0, 1, 2), (1, 3, 4), (1, 4, 2)]; c = np.cross(P[1] - P[0], P[2] - P[0]); F = F if c.dot(n) > 0 else [q[::-1] for q in F]
    front = Geo(np.array(P) + n * .006, F); back = Geo(np.array(P) - n * .006, [q[::-1] for q in F]); m = np.mean(P, 0); under = Geo(np.vstack([m + (np.array(P) - m) * 1.3 + n * .000, m + (np.array(P) - m) * 1.3 - n * .003]), F + [tuple(i + 5 for i in q[::-1]) for q in F]); lobes = []
    for x in np.linspace(.13, .84, 6):          # the notched edge: round lobes on both sides of a small rib
        y = float(np.interp(x, [0, .42, .84, 1], [.42, .98, .74, .4]))
        for sg in (-1, 1): a, b = at(x - .05, 0, .008), at(x + .06, sg * y, .006); lob = ball(1, 12, 6); lobes.append(Geo((a + b) / 2 + lob.v[:, :1] * (b - a) * .60 + lob.v[:, 2:] * d * l * .078 + lob.v[:, 1:2] * n * .012, lob.f if np.dot(np.cross(b - a, n), d) > 0 else lob.flip().f))
    lobes.append(Geo(at(.89, 0, .006) + ball(1, 12, 6).v @ np.stack([d * l * .10, n * .012, e * w * .34]), ball(1, 12, 6).f if np.dot(np.cross(d, n), e) > 0 else ball(1, 12, 6).flip().f))
    return front, back, under, join(*lobes), sweep([at(x, 0, .017) for x in np.linspace(0, .9, 8)], np.linspace(.010, .003, 8), 6, up=tuple(e), caps=False)


FRONDS = ((14, 1.65, 1.62), (104, 1.45, 1.20), (196, 1.60, 1.50), (286, 1.50, 1.34))


def frond(turn, L, up):
    s = lambda r, y: ARR(0, y, r); P = [s(.03, -.12), s(.12, up * .42), s(.36, up * .80), s(.74 * L / 1.3, up * .98), s(L * .84, up * .88), s(L, up * .62)]; R = Geo(P + [(1, 0, 0)], []).rot("y", turn).v
    return Band(R[:-1], R[-1], lambda t: np.interp(t, [0, .22, .36, .55, .78, 1], [0, 0, .30, .44, .32, .10]), cup=-.22)


def fern(st):
    """Four fronds that bend outward from one crown, with round leaflets. Between the leaflets is air."""
    for i, (turn, L, up) in enumerate(FRONDS):
        b = frond(turn, L, up); n = 5; parts = []
        st.both(lambda d: sweep(b.p[np.linspace(0, 399, 60).astype(int)] if d else b.p[[0, 150, 290, 385]], np.linspace(.036, .012, 60) if d else ARR(.042, .034, .024, .008), HI(d, 12, 3), caps=False, up=(1, 0, 0) if abs(math.cos(math.radians(turn))) > .5 else (0, 0, 1)), "fernrib", cage=.02, dens=.4)
        for j in range(n):
            t = .33 + .56 * j / (n - 1); k = int(t * 399); dt = .56 / (n - 1) * b.length
            for sg in (-1, 1): N, A = b.n[k], b.s[k] * sg; d = unit(A + b.t[k] * .34 - N * .10); e = unit(b.t[k] - d * b.t[k].dot(d)); up2 = unit(np.cross(d, e)); parts.append(leaflet(b.p[k] + b.t[k] * sg * dt * .10, d, e, up2 if up2.dot(N) > 0 else -up2, float(b.w(t)) * 1.26, dt * .50))
        k = 372; parts.append(leaflet(b.p[k], b.t[k], b.s[k], b.n[k], .26, .10)); F, B, U, O, R = ([q[c] for q in parts] for c in range(5))
        st.hi(join(*U), "ferndeep"); st.hi(join(*O), "fern"); st.hi(join(*R), "fernvein"); st.lo(join(*F), "fern", cage=.035, dens=.85); st.lo(join(*B), "fernback", cage=.03, dens=.4)


def fern_rolled(st):
    """The same plant before it opens: three young fronds, rolled like snails, with brown scales."""
    for i, (turn, H, R0) in enumerate(((20, 1.55, .27), (150, 1.12, .22), (265, .80, .17))):
        a = np.linspace(-.5 * math.pi, 2.15 * TAU - .5 * math.pi, 140); r = R0 * np.exp(-(a + .5 * math.pi) * .135); spiral = np.stack([np.linspace(0, .05, 140), H + r * np.sin(a + .5 * math.pi), .30 - r * np.cos(a + .5 * math.pi)], 1); stalk = spline([(0, -.15, .10), (0, H * .35, .06), (0, H * .75, .02), tuple(spiral[0])], 60)[:-1]; line = np.vstack([stalk, spiral]); rad = np.concatenate([np.linspace(.058, .066, 59), .066 * np.exp(-np.linspace(0, 1.5, 140))]) * (.7 + .3 * H / 1.5)
        fix = lambda g: g.rot("y", turn).move(.10 * math.sin(math.radians(turn)), 0, .10 * math.cos(math.radians(turn)))
        st.hi(fix(sweep(line, rad, 18, up=(1, 0, 0))), "fernrib"); beads = []
        for j in range(62, 196, 3):
            for s in (-1, 1): beads.append(ball(1, 10, 6).scale(rad[j] * .75, rad[j] * .75, rad[j] * .75).move(*(line[j] + ARR(s * rad[j] * .85, 0, 0) + unit(ARR(0, H, .30) - line[j]) * rad[j] * .5)))
        st.hi(fix(join(*beads)), "fern")
        k = np.concatenate([[0, 30], np.linspace(58, 175, 12)]).astype(int); st.lo(fix(sweep(line[k], rad[k] * 1.18, 4, up=(1, 0, 0), shape=None)), "fernrib", cage=.05, dens=.8)


def lantern(st):
    """A red paper lantern on a bent stick. The paper is patched, and its ribs show."""
    line = spline([(0, -.2, 0), (.03, .6, .02), (-.05, 1.35, 0), (.04, 2.05, .01), (.26, 2.42, 0), (.56, 2.44, 0), (.70, 2.30, 0)], HI(True, 120, 8))
    def pole(d):
        k = HI(d, 120, 9); p = resample(line, k); t = np.linspace(0, 1, k); g = sweep(p, np.interp(t, [0, .1, .6, 1], [.075, .058, .046, .024]), HI(d, 30, 5), up=(0, 0, 1))
        if d: v = g.v; g = push(g, fbm(v * [6, 1, 6], 1.4, 3, 2) * .012 + sum(np.exp(-((v[:, 1] - y) / .035) ** 2) for y in (.42, .98, 1.55, 1.98)) * .016)
        return g
    st.both(pole, "stick", cage=.03, dens=.8)
    st.hi(join(*[ball(1, 40, 20).scale(a, b, c).move(x, y, z) for x, y, z, a, b, c in ((.10, .0, .05, .17, .13, .15), (-.11, .0, .07, .14, .11, .13), (.0, .0, -.12, .16, .12, .13))]), "mossstone"); st.lo(lathe([(.27, -.12), (.23, .06), (.05, .14)], 7), "mossstone", cage=.09, dens=.6)
    C = ARR(.70, 1.82, 0); st.both(lambda d: sweep([C + ARR(0, .28, 0), C + ARR(0, .50, 0)], HI(d, .010, .014), HI(d, 8, 3), caps=False), "cane", cage=.012, dens=.5)
    pr = lambda a: (.285 * np.cos(a) ** .72, .30 * np.sin(a))
    def paper(d):
        n = HI(d, 130, 6); a = np.linspace(-1.22, 1.22, n + 1); g = lathe([pr(q) for q in a], HI(d, 150, 10), start=180)
        if d: v = g.v; k = np.arctan2(v[:, 0], v[:, 2]); g = push(g, -np.abs(np.sin((v[:, 1] + .02 * np.sin(k)) * 38)) ** 5 * -.007 + fbm(v, 5, 2, 3) * .010 - .006)
        return g.move(*C)
    st.both(paper, "lanternred", cage=.03, dens=1.5)
    for y, r in ((-.285, .135), (.285, .135)): st.both(lambda d: lathe(fillet([(0, -.035), (r, -.035), (r, .035), (0, .035)], .010, HI(d, 3, 0)), HI(d, 50, 8)).move(*(C + ARR(0, y, 0))), "lacquer", cage=.015, dens=.7)
    st.hi(join(*[sweep(spline([C + ARR(math.sin(a) * r, y, math.cos(a) * r) for y, r in ((-.32, .02), (-.42, .035), (-.56, .045))], 10), .008, 6, up=(1, 0, .3)) for a in np.linspace(0, TAU, 12)[:-1]] + [ball(.034, 20, 12).move(*(C + ARR(0, -.345, 0)))]), "lanterncord")
    st.lo(lathe([(.058, -.24), (.030, -.02), (0, 0)], 5).move(*(C + ARR(0, -.32, 0))), "lanterncord", cage=.03, dens=.6)


KEEP = ("glaze", "cane", "gourd", "pumpkin", "trim", "doorwood", "pane", "mossstone", "iron")          # surfaces that stay after a fire


# ------------------------------------------------------------------ surfaces

def upright(s):
    """The place as if the present stood straight, so that the print follows the box."""
    n = s.n.new("ShaderNodeVectorRotate"); n.rotation_type = "EULER_XYZ"; n.invert = True; s.l.new(s.pos, n.inputs["Vector"]); n.inputs["Rotation"].default_value = (math.radians(PITCH), 0, math.radians(ROLL)); return n.outputs[0]


def upright_normal(s):
    n = s.n.new("ShaderNodeVectorRotate"); n.rotation_type = "EULER_XYZ"; n.invert = True; s.l.new(s.geo.outputs["Normal"], n.inputs["Vector"]); n.inputs["Rotation"].default_value = (math.radians(PITCH), 0, math.radians(ROLL)); return n.outputs[0]


def mossy(s, c, up, low=None, color=("#2c5230", "#6f9a48")):
    """Moss on what looks up, and moss that climbs from the ground."""
    n = s.noise(1.5, 6, rough=.65); f = s.noise(9, 4); k = s.ramp(s.add(s.mul(s.normal(1), .5), s.add(n, s.mul(f, .25))), 1.18 - up, 1.30 - up)
    if low is not None: k = s.big(k, s.ramp(s.sub(s.add(s.mul(s.sub(n, .5), 2.2), s.mul(s.sub(f, .5), .5)), s.mul(s.axis(1), 1.0)), low, low + .22))
    return s.mix(k, c, s.mix(s.ramp(f, .3, .7), *color)), k


def surfaces():
    s = mats.Surface("paper"); p = upright(s); q = upright_normal(s); x, y, z = (s.axis(i, p) for i in range(3)); flat = s.ramp(s.math("ABSOLUTE", s.axis(1, q)), .6, .8); wob = s.mul(s.sub(s.noise(1.1, 2), .5), .10)
    u = s.add(s.add(x, z), wob); v = s.add(s.mul(y, s.inv(flat)), s.mul(s.sub(x, z), flat)); saw = s.math("PINGPONG", u, .72); broad = s.ramp(saw, .373, .393); thin = s.mul(s.ramp(saw, .268, .281), s.ramp(saw, .321, .308))
    n = s.noise(.9, 5); f = s.noise(8, 5, rough=.65); c = s.mix(s.ramp(n, .3, .7), "#e2cfa6", "#f2e6c8"); fade = s.ramp(s.add(n, s.mul(f, .5)), .50, .95, .92, .45); c = s.mix(s.mul(broad, fade), c, "#4f9a96"); c = s.mix(s.mul(thin, fade), c, "#d39a3c")
    grid = s.n.new("ShaderNodeCombineXYZ"); s.l.new(s.add(s.math("DIVIDE", u, 1.44), .5), grid.inputs[0]); s.l.new(s.math("DIVIDE", v, .96), grid.inputs[1]); dot = s.ramp(s.cells(1.0, vec=grid.outputs[0], random=0.0), .115, .095); c = s.mix(s.mul(dot, fade), c, "#f4e6c0")
    edge = s.edge(.06); c = s.mix(s.mul(s.ramp(s.add(s.mul(edge, .7), s.mul(s.sub(f, .5), 1.1)), .32, .52), .85), c, "#fbf4e2"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.35)), .75), c, "#6a5236")
    streak = s.ramp(s.noise(1.0, 4, s.stretch(3.2, .22, 3.2, p)), .52, .74); c = s.mix(s.mul(s.mul(streak, s.inv(flat)), .32), c, "#6f6a4c")
    soak = s.ramp(s.sub(s.add(y, s.mul(s.sub(s.noise(.8, 4, s.stretch(1.6, .5, 1.6, p)), .5), -2.6)), 0.0), 2.3, .9); c = s.mix(s.mul(soak, .50), c, "#7d7448"); lidlow = s.mul(s.ramp(y, LID - .95, LID - .05), s.ramp(y, LID + .20, LID + .08)); burnt = s.mul(lidlow, s.ramp(s.add(s.noise(1.1, 4), s.mul(s.ramp(z, 1, 3), .12)), .42, .66)); c = s.mix(s.mul(burnt, .88), c, "#1f1512")
    c, k = mossy(s, c, -.02, .95); s.finish(c, s.add(s.sub(.66, s.mul(soak, .22)), s.mul(k, .2)), s.add(s.mul(f, .5), s.mul(k, s.noise(22, 3))), .4, .03)
    s = mats.Surface("ribbon", glow=.16); s.soft = .15; n = s.noise(.8, 4); f = s.noise(5, 5, rough=.65); weave = s.noise(46, 2); c = s.mix(s.ramp(n, .3, .7), "#8c0d0e", "#b91d12"); c = s.mix(s.mul(s.ramp(f, .56, .80), .30), c, "#cc3a1a"); c = s.mix(s.mul(s.edge(.03), .40), c, "#d4581f"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.30)), .8), c, "#3c0608"); wet = s.ramp(s.noise(1.3, 4, s.stretch(1.5, .5, 1.5)), .50, .66); c = s.mix(s.mul(wet, .30), c, "#5c080c")
    s.finish(c, s.sub(s.add(.80, s.mul(s.sub(weave, .5), .2)), s.mul(wet, .14)), s.add(weave, s.mul(f, .8)), .35, .014)
    s = mats.Surface("ribbonash", glow=.9); s.soft = .3; n = s.noise(3, 6, rough=.7); f = s.noise(11, 5, rough=.7); g = s.cells(5.5, "DISTANCE_TO_EDGE"); hot = s.mul(s.ramp(g, .035, .008), s.ramp(s.noise(2.1, 3), .50, .66)); c = s.mix(s.ramp(n, .3, .7), "#0d0a0b", "#2c2524"); c = s.mix(s.mul(s.ramp(f, .58, .78), .5), c, "#6d625c"); c = s.mix(s.mul(s.ramp(s.noise(1.4, 3), .60, .74), .7), c, "#4a0f0c"); s.finish(s.mix(hot, c, "#ff6a1c"), .9, s.add(n, f), .6, .02)
    s = mats.Surface("ribbonline"); n = s.noise(6, 4); c = s.mix(s.ramp(n, .35, .7), "#e0b060", "#f6e0a8"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .6), c, "#7a3018"), .5, s.noise(60, 2), .3, .008)
    s = mats.Surface("moss"); s.soft = .15; n = s.noise(.9, 5); f = s.noise(7, 5, rough=.7); i = s.cells(5.5, random=1.0); up = s.normal(1); c = s.mix(s.ramp(n, .3, .7), "#1f3f28", "#3b6a36"); c = s.mix(s.mul(s.ramp(s.add(s.mul(up, .35), f), .62, .98), .6), c, "#6f9548"); c = s.mix(s.mul(s.ramp(i, .45, .15), .25), c, "#a9c674"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.40)), .85), c, "#0e2218"); s.finish(c, .85, s.add(s.noise(20, 4), s.mul(f, .6)), .8, .05)
    for nm, a, b in (("crate", "#b98654", "#7c4f30"), ("crateframe", "#8f6238", "#573620")):
        s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(1.0, 6, s.stretch(1.0, 7, 1.0), rough=.62, warp=.5); f = s.noise(4, 4, s.stretch(1.2, 9, 1.2)); c = s.mix(s.ramp(g, .30, .68), b, a); c = s.mix(s.mul(i, .38), c, b); c = s.mix(s.mul(s.ramp(f, .55, .72), .45), c, b); c = s.mix(s.mul(s.edge(.05), .6), c, "#ecc890"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.22)), .85), c, "#1e100c"); c = s.mix(s.mul(s.ramp(s.noise(.7, 4), .52, .70), .35), c, "#6d7356"); c, k = mossy(s, c, -.02, .75); s.finish(c, .74, s.add(g, s.mul(f, .5)), .6, .03)
    mats.plain("ember", "#ff8a2a", .4, glow=1.0, vary=.35, scale=4, shade=False)
    s = mats.Surface("embers", glow=1.0); s.soft = 1; n = s.noise(1.0, 4); f = s.noise(5, 4); k = s.mul(s.ramp(s.add(n, s.mul(s.sub(f, .5), .5)), .50, .80), s.ramp(s.axis(2), -1.5, 2.0, .35, 1.0)); s.finish(s.mix(s.ramp(k, .5, 1.0), s.mix(k, "#140c0a", "#ff5a14"), "#ffc060"), .7)
    # Glaze that ran down over raw clay.
    s = mats.Surface("glaze"); y = s.axis(1); x = s.axis(0); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); run = s.noise(1.0, 3, s.round_y(3.2, .0, 0)); far = s.ramp(s.math("ABSOLUTE", x), 1.0, 1.05); line = s.add(.16, s.mul(run, .62)); g = s.big(s.ramp(s.sub(y, line), .0, .03), far); thickline = s.mul(s.ramp(s.sub(y, line), .16, .03), g); n = s.noise(2.0, 5); f = s.noise(26, 4)
    raw = s.mix(s.ramp(s.noise(5, 5), .3, .7), "#a8623c", "#cf8e5c"); blue = s.mix(s.ramp(n, .32, .70), "#2f6f94", "#6fb0bc"); pool = s.ramp(s.noise(1.0, 4, s.round_y(5.5, .8, 0)), .42, .72); blue = s.mix(s.mul(pool, .75), blue, "#dfe4cf"); blue = s.mix(s.mul(thickline, .75), blue, "#1f4e78"); blue = s.mix(s.mul(s.ramp(f, .64, .74), .5), blue, "#7a4a30"); crackle = s.ramp(s.cells(9, "DISTANCE_TO_EDGE"), .030, .008); blue = s.mix(s.mul(crackle, .34), blue, "#3a3a3c")
    c = s.mix(g, raw, blue); chip = s.ramp(s.add(s.mul(s.edge(.03), .75), s.mul(s.sub(s.noise(17, 5), .5), 1.2)), .50, .56); c = s.mix(s.mul(chip, .9), c, "#c58a5c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), .75), c, "#2c1f22")
    foot = s.ramp(s.add(y, s.mul(s.sub(s.noise(4, 5), .5), .55)), .16, .04); c = s.mix(s.mul(foot, .85), c, "#5b6f2c"); s.finish(c, s.add(s.add(.22, s.mul(s.inv(g), .58)), s.add(s.mul(chip, .4), s.mul(foot, .5))), s.add(s.mul(g, .8), s.mul(n, .5)), .35, .012)
    mats.plain("soot", "#241a18", .9, vary=.4); mats.steel("iron", "#4a4c58", .5, (8, 8, 8), "#25252e", metal=.6); mats.steel("brass", "#c8923c", .34, (8, 8, 8), "#5a3a18", metal=.8)
    mats.wood("trim", "#d8b47a", "#8a5a34", (7, 1.5, 7), .62); mats.wood("doorwood", "#c08a3a", "#7c5026", (9, 1, 9), .55); mats.wood("plank", "#dcb47c", "#a87c50", (2.2, 2.2, .35), .78); mats.plain("plankdeep", "#5c2018", .9); mats.wood("stick", "#8a6844", "#4c3526", (6, 1, 6), .8); mats.plain("rope", "#dcc08a", .85); mats.plain("cane", "#c8a060", .7, vary=.3); mats.plain("lacquer", "#33221e", .35); mats.stone("mossstone", "#93958a", "#5a5f58", "#c8c8b4", moss="#7f963a")
    p = mats.Surface("pane", glow=1.0, glass=1.0); p.finish(p.mix(p.ramp(p.noise(3, 2), .3, .7), "#ffae48", "#ffd884"), .16, p.noise(14, 2), .05)
    # Leaves: light from above, dark ribs toward the foot, wet.
    for nm, dark, mid, light, r in (("roofleaf", "#27562c", "#548c3a", "#a3c45a", .42), ("clover", "#1a5236", "#3c8646", "#8cc060", .40), ("fern", "#1f5a30", "#4c9440", "#a4cc5c", .55), ("fernback", "#25501f", "#4c7c2e", "#8fae48", .65), ("leafback", "#56864a", "#8ab466", "#c0d490", .62)):
        s = mats.Surface(nm, sway=1); s.soft = .25; n = s.noise(1.8, 4); f = s.noise(5, 3); c = s.mix(s.ramp(n, .3, .7), s.mix(.40, dark, mid), mid); c = s.mix(s.mul(s.ramp(s.add(s.mul(s.normal(1), .3), f), .66, .98), .35), c, light); c = s.mix(s.mul(s.edge(.03), .75), c, light); c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .8), c, dark); c = s.mix(s.mul(s.sub(1.0, s.cavity(.16)), .8), c, dark); c = s.mix(s.mul(s.ramp(s.noise(3.1, 5, rough=.7), .66, .74), .55), c, "#b08a3c"); s.finish(c, s.add(r, s.mul(s.sub(f, .5), .3)), s.add(f, n), .3, .012)
    s = mats.Surface("clovermark", sway=1); s.soft = .25; s.finish(s.mix(s.ramp(s.noise(8, 4), .3, .7), "#5fa254", "#86bb6c"), .45)
    s = mats.Surface("stem", sway=1); s.finish(s.mix(s.ramp(s.axis(1), .1, 1.6), "#7a5a48", "#6fa24a"), .5, s.noise(8, 3), .2); s = mats.Surface("fernrib", sway=1); s.finish(s.mix(s.ramp(s.add(s.axis(1), s.mul(s.noise(14, 4), .9)), .35, 1.0), "#7a4e2c", "#7fa840"), .6, s.noise(22, 3), .4, .01)
    s = mats.Surface("drop", glass=1.0, sway=1); s.soft = .6; s.finish(s.mix(s.ramp(s.normal(1), -.2, .9), "#4f9a72", "#eafff2"), .05)
    s = mats.Surface("lanternred", glow=.85); s.soft = .3; y = s.axis(1); n = s.noise(5, 4); c = s.mix(s.ramp(n, .3, .7), "#d42a1c", "#f0502c"); mid = s.ramp(s.math("ABSOLUTE", s.sub(y, 1.82)), .28, .02); c = s.mix(s.mul(mid, .55), c, "#ff8a3c"); rib = s.math("POWER", s.math("ABSOLUTE", s.math("SINE", s.mul(y, 38))), 7); c = s.mix(s.mul(rib, .55), c, "#7a1010"); s.finish(c, .6, n, .2)
    mats.plain("lanterncord", "#b0201a", .8, vary=.3)
    # Inside of the giant box: the wall paint of a child's room, a floor of old boards, and a warm light from below.
    for nm, a, b, wear in (("paint", "#2f5f86", "#234a70", "#c89c68"), ("blockblue", "#2f7f9c", "#1f5a78", "#d8b888"), ("blockyellow", "#e0a63a", "#b87a24", "#f0d8a0"), ("blockgreen", "#7a9a48", "#566f34", "#d8c898")):
        s = mats.Surface(nm); n = s.noise(1.6, 5); f = s.noise(9, 5, rough=.7); g = s.noise(3, 4, s.stretch(1, 7, 7)); c = s.mix(s.ramp(n, .3, .7), b, a); chip = s.ramp(s.add(s.mul(s.edge(.05), .75), s.mul(s.sub(f, .5), 1.2)), .42, .50); c = s.mix(s.mul(chip, .85), c, wear); c = s.mix(s.mul(s.ramp(g, .56, .74), .30), c, wear); c = s.mix(s.mul(s.sub(1.0, s.cavity(.25)), .75), c, "#141a2a"); s.finish(c, .62, s.sub(n, s.mul(chip, .8)), .3, .012)
    s = mats.Surface("paintstar"); n = s.noise(7, 5, rough=.7); s.finish(s.mix(s.ramp(n, .36, .56), "#b8935c", "#f4dda0"), .6)
    s = mats.Surface("gatefloor"); x, z = s.axis(0), s.axis(2); chk = s.math("FRACT", s.mul(s.add(s.math("FLOOR", s.mul(x, .9)), s.math("FLOOR", s.mul(z, .9))), .5)); g = s.noise(2, 6, s.stretch(1, 1, 7), warp=.4); c = s.mix(s.ramp(chk, .2, .3), "#caa068", "#7d5434"); c = s.mix(s.mul(s.ramp(g, .4, .7), .5), c, "#5c3c26"); line = s.big(s.ramp(s.math("PINGPONG", s.mul(x, .9), .5), .02, .008), s.ramp(s.math("PINGPONG", s.mul(z, .9), .5), .02, .008)); c = s.mix(s.mul(line, .8), c, "#20120c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.5)), .8), c, "#1c100c"); s.finish(c, .55, g, .3, .01)
    s = mats.Surface("gateglow", glow=1.0); s.soft = 1; q = s.n.new("ShaderNodeVectorMath"); q.operation = "LENGTH"; s.l.new(s.stretch(1, 0, 1), q.inputs[0]); d = q.outputs["Value"]; s.finish(s.mix(s.ramp(d, .4, 2.3), "#ffd98a", "#d8641c"), .6)
    # Gourd and pumpkin: hard dry skins with spots of rain.
    s = mats.Surface("gourd"); y = s.axis(1); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); n = s.noise(1.8, 5); f = s.noise(9, 5, rough=.7); stripe = s.math("SINE", s.add(s.mul(a, 9), s.mul(s.sub(s.noise(2.2, 4), .5), 5))); c = s.mix(s.ramp(n, .3, .7), "#c98a34", "#e8bc62"); c = s.mix(s.mul(s.ramp(stripe, .1, .8), .72), c, "#6f7f34"); c = s.mix(s.mul(s.ramp(f, .60, .70), .6), c, "#f4dc9c"); c = s.mix(s.mul(s.ramp(s.noise(4.2, 5, rough=.7), .60, .70), .6), c, "#7a4a22"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), .8), c, "#2c1a14"); foot = s.ramp(s.add(y, s.mul(s.sub(f, .5), .8)), .34, .10); c = s.mix(s.mul(foot, .8), c, "#5b6f2c"); s.finish(c, s.add(.46, s.mul(s.sub(f, .5), .5)), s.add(n, s.mul(f, .6)), .4, .015)
    s = mats.Surface("pumpkin"); y = s.axis(1); a = s.math("ARCTAN2", s.axis(0), s.axis(2)); n = s.noise(1.8, 5); f = s.noise(8, 5, rough=.7); rib = s.math("ABSOLUTE", s.math("COSINE", s.mul(a, 5))); c = s.mix(s.ramp(n, .3, .7), "#7f9c92", "#b8c6ac"); c = s.mix(s.mul(s.ramp(rib, .45, .05), .75), c, "#3f6660"); c = s.mix(s.mul(s.ramp(s.noise(2.6, 5, rough=.65), .52, .66), .7), c, "#d49a4c"); c = s.mix(s.mul(s.ramp(f, .62, .72), .6), c, "#e6e2c4"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), .8), c, "#1c2826"); foot = s.ramp(s.add(y, s.mul(s.sub(f, .5), .8)), .34, .10); c = s.mix(s.mul(foot, .8), c, "#4f682c"); s.finish(c, s.add(.52, s.mul(s.sub(f, .5), .5)), s.add(n, s.mul(f, .6)), .4, .015)
    mats.wood("stalk", "#a8925c", "#5f5a30", (9, 1.2, 9), .8); mats.plaster("claypipe", "#c07c50", "#7a4428"); mats.wood("char", "#3a3236", "#121014", (7, 7, 7), .9); mats.plain("ash", "#2e2a2c", .95, vary=.5)
    # Toadstools: a red cap with bits of old skin, wet and a little eaten.
    s = mats.Surface("toadcap", glow=.10); s.soft = .1; up = s.normal(1); n = s.noise(2.0, 4); f = s.noise(9, 5, rough=.7); c = s.mix(s.ramp(n, .3, .7), "#8e1410", "#c42a16"); c = s.mix(s.mul(s.ramp(f, .62, .74), .4), c, "#e0743a"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#3c0a0a"); under = s.ramp(up, -.10, -.35); gills = s.math("SINE", s.mul(s.math("ARCTAN2", s.axis(0), s.axis(2)), 70)); c = s.mix(under, c, s.mix(s.ramp(gills, -.4, .6), "#8f7a58", "#e4d2a4")); s.finish(c, s.add(.42, s.mul(under, .4)), s.add(n, s.mul(f, .4)), .3, .012)
    s = mats.Surface("toadwart"); n = s.noise(12, 5); s.finish(s.mix(s.ramp(n, .3, .7), "#c8b184", "#f4e8c8"), .8, n, .4, .01); s = mats.Surface("toadstem"); n = s.noise(3, 5, s.stretch(5, 1, 5)); f = s.noise(9, 4); c = s.mix(s.ramp(n, .3, .7), "#b79c70", "#ece0bc"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.25)), .8), c, "#4a3a2c"); c = s.mix(s.ramp(s.add(s.axis(1), s.mul(s.sub(f, .5), .5)), .22, .0), c, "#5f7434"); s.finish(c, .75, n, .5, .015)
    s = mats.Surface("mossstone2"); n = s.noise(2.2, 6, warp=.5); f = s.noise(12, 5, rough=.7); c = s.mix(s.ramp(n, .3, .7), "#565e5c", "#969a8e"); c = s.mix(s.mul(s.ramp(f, .56, .74), .5), c, "#c2c4b0"); c = s.mix(s.mul(s.edge(.05), .5), c, "#c8ccb8"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.16)), .75), c, "#1a201e"); k = s.ramp(s.add(s.normal(1), s.mul(s.sub(n, .5), 1.6)), .42, .62); c = s.mix(k, c, s.mix(s.ramp(f, .35, .65), "#335a30", "#7fa24c")); s.finish(c, s.add(.66, s.mul(k, .2)), s.add(s.add(n, s.mul(f, .5)), s.mul(k, .5)), .6, .03)
    s = mats.Surface("ferndeep", sway=1); s.finish("#2a6230", .7); s = mats.Surface("fernvein", sway=1); s.finish("#a9c86a", .6)
    for nm, src, a, b, c2 in (("hatleaf", 0, "#2f6a30", "#5f9a40", "#acca62"), ("hatback", 1, "#4a7440", "#7ea45c", "#b8cc88")):
        s = mats.Surface(nm); s.soft = .2; n = s.noise(9, 4); c = s.mix(s.ramp(n, .3, .7), a, b); c = s.mix(s.mul(s.edge(.008), .7), c, c2); c = s.mix(s.mul(s.sub(1.0, s.cavity(.02)), .8), c, "#1d4a26"); s.finish(c, .5, n, .3, .004)
    mats.plain("hatknob", "#c89a50", .6)


ALL = {"giftribbon": gift.gift_ribbon, "giftknot": gift.gift_knot, "giftpaper": gift.gift_paper, "giftbox": gift.gift_box, "giftgate": gift.gift_gate, "giftmoss": gift.gift_moss, "teapot0": house_teapot, "gourd0": house_gourd, "gourd1": house_pumpkin,
       "clover0": clover, "clover1": lambda s: clover(s, 1), "clover0far": lambda s: far_clover(s, 0), "clover1far": lambda s: far_clover(s, 1), "fern0": fern, "fern0far": far_fern, "fernroll0": fern_rolled, "toadstool0": toadstool, "toadstool0far": lambda s: toadstool(s, far=True), "lantern0": lantern, "lantern0far": far_lantern,
       "mossrock0": lambda s: moss_stone(s, 0), "mossrock1": lambda s: moss_stone(s, 1), "mossrock2": lambda s: moss_stone(s, 2), "ribbonpath": ribbon_path, "ribbonpathburned": lambda s: ribbon_path(s, True), "leafhat": leaf_hat}
HOUSES = ("teapot0", "gourd0", "gourd1")
VIEW = {"giftribbon": (4.0, 24), "giftknot": (0, 3.6), "giftpaper": (2.8, 14), "giftbox": (2.8, 14), "giftgate": (1.2, 11), "giftmoss": (.0, 17), "teapot0": (1.1, 3.6), "gourd0": (1.55, 4.0), "gourd1": (.95, 3.6), "clover0": (1.2, 3.2), "clover1": (.8, 3.0), "clover0far": (1.2, 3.2), "clover1far": (.8, 3.0), "fern0": (.9, 3.4), "fern0far": (.9, 3.4), "fernroll0": (.8, 2.2), "toadstool0": (.95, 2.8), "toadstool0far": (.95, 2.8), "lantern0": (1.25, 3.1), "lantern0far": (1.25, 3.1),
        "mossrock0": (.35, 2.3), "mossrock1": (.4, 1.9), "mossrock2": (.2, 1.9), "ribbonpath": (0, 3.0), "ribbonpathburned": (0, 3.0), "leafhat": (.62, .72)}


def build(names):
    st = Studio("green", 1024 if "small" in sys.argv else 2048, ao=.16, margin=.0020); surfaces()
    for i, n in enumerate(names):
        st.model(n, ((i % 6) * 34.0, 0, (i // 6) * -34.0)); ALL[n](st)
        if n in HOUSES: st.model(n + "burned", (HOUSES.index(n) * 34.0, 0, 34.0)); ruin(st, HOUSES.index(n)); st.share(n, n + "burned", KEEP, w=.5)
    return st


if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; gift.APART = "bake" in DO or "mesh" in DO; st = build(names); say(st.triangles()); st.heavy(24)
    if "count" in DO: sys.exit()
    V = []
    for n in names: h, w = VIEW[n]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 16, c, w), (205, 20, c, w)] + ([(24, 16, tuple(st.place[n + "burned"] + [0, h, 0]), w)] if n in HOUSES else [])
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/green-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=520)
    if "bake" in DO: st.bake(up=1 if "fast" in sys.argv else 2, tint=(.42, .28, .40))
    if "bake" in DO or "mesh" in DO: st.write((56, 48), low=(54, 42)); gift.moves(os.path.join(studio.MODELS, "green.bin"))
