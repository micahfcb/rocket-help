"""The children of the planets and the sleepy space monster, in one small shared texture.
    python art/cast.py <picture folder> [clay|color|bake|mesh] [names ...]

The children are Lumlings, beings of this world. Want: to be close to something warm. Flaw: they hide behind their own ears.
Shape: a soft bean with two leaf ears that show the mood. Motion: small hops, ears one beat late.
Checklist for the children
 1. 0.62 m tall without ears. Head and body are one bean, not a human child. No clothes that copy anyone.
 2. Two bodies: a tall one with leaf ears, a round one with a curled feeler and fluffy cheeks.
 3. Big low eyes, far apart, with a painted light. A small nose, a short smile.
 4. Short arms with mitten hands that can reach over the head. Two feet.
 5. A knitted scarf is the clear mark from behind. Fur: short, seen in the outline as soft tufts.
 6. White-cream base colour, so that one tint per copy gives three colours. Scarf and eyes keep their own colour.
 7. Under 600 triangles. One drawing order for all copies of one body.
 8. Parts are moved in the shader: flag w holds the part (see src/scene/cast/kids.ts).
 9. Friendly from every side, never a mascot with a stiff grin.
10. Readable at 40 pixels: ears, scarf, arms.
Checklist for the monster
 1. 2.4 m wide, round and heavy like a sleeping hippo made of rock moss. Origin in the middle.
 2. Two heavy eyelids. They open, and the glowing eyes are the brightest thing on it.
 3. Wide mouth with four blunt lower teeth. Medium scary: weight, not blood.
 4. Stubby horns and a ridge of plates along the back, small flippers. A belly paler than the back.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from studio import Studio, say
import mats

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO]
HI = lambda d, a, b: a if d else b
PART = {"body": 0, "armL": 1, "armR": 2, "earL": 3, "earR": 4, "footL": 5, "footR": 6}


def fur(g, amount, scale, seed=1):
    """Short combed fur: ridges that run downward."""
    v = g.v; a = np.arctan2(v[:, 0], v[:, 2]); q = np.stack([a * 5 * scale, v[:, 1] * 6 * scale, np.hypot(v[:, 0], v[:, 2]) * 5 * scale], 1)
    return push(g, (np.abs(noise(q + fbm(v, 6, 2, seed)[:, None] * .5, 1.6, seed)) - .3) * amount + noise(v, 9 * scale, seed + 4) * amount * .4)


def bean(prof, n, squash=.90): return lathe(prof, n, start=180).scale(1, 1, squash)


def kid(st, k):
    fur_ = "fur"; tall = k == 0
    prof = [(0, .055), (.10, .06), (.165, .11), (.185, .20), (.165, .30), (.158, .36), (.175, .44), (.165, .54), (.105, .615), (0, .64)] if tall else [(0, .05), (.13, .055), (.215, .11), (.235, .20), (.215, .30), (.205, .35), (.220, .42), (.200, .51), (.125, .585), (0, .61)]
    R = lambda y: np.interp(y, [p[1] for p in prof], [p[0] for p in prof])
    st.both(lambda d: fur(bean(spline(prof, 90), 160), .010, 1.0, k) if d else bean(prof, 12 if tall else 11), fur_, cage=.022, dens=1.0)
    # Belly patch and face mask are painted on by the surface. Eyes are glossy domes.
    ex, ey, er = (.070, .455, .036) if tall else (.088, .435, .038)
    for s in (-1, 1):
        z = float(R(ey)) * .90 * math.sqrt(max(0, 1 - (ex / float(R(ey))) ** 2)); yaw = s * math.degrees(math.asin(ex / float(R(ey)))) * .8
        eye = lambda d: lathe([(0, .020), (er * .55, .016), (er, 0)][::1] if not d else [(er * math.sin(t), .022 * math.cos(t)) for t in np.linspace(0, 1.55, 16)], HI(d, 40, 8)).scale(1, 1, 1.18).rot("x", 90).rot("y", yaw).move(s * ex, ey, z - .004)
        st.both(lambda d: _up(eye(d)), "eye", cage=.012, dens=1.5)
        st.hi(ball(.010, 14, 8).scale(1, 1, .5).rot("y", yaw).move(s * ex + .010, ey + .015, z + .014), "eyelight")
    z = float(R(.405)) * .90; st.both(lambda d: (ball(.017, 20, 12, .8) if d else ico(.018, 1).scale(1, .8, .8)).move(0, .425 if tall else .405, z + .002), "nose", cage=.01, dens=.9)
    mouth = [(x, (.398 if tall else .378) - .016 * math.cos(x / .036 * 1.4), z + .001) for x in np.linspace(-.036, .036, 12)]; st.hi(sweep(mouth, .0075, 8, up=(0, 0, 1)), "mouthline")
    # Scarf with one loose end at the back
    sy = .318 if tall else .312; sr = float(R(sy))
    st.both(lambda d: (lambda g: push(g, np.abs(np.sin(np.arctan2(g.v[:, 0], g.v[:, 2]) * 24)) * .007) if d else g)(lathe([(sr - .02, sy - .035), (sr + .022, sy - .026), (sr + .030, sy), (sr + .020, sy + .026), (sr - .02, sy + .032)], HI(d, 200, 10), start=180).scale(1, 1, .92)), "scarf", cage=.030, dens=.9)
    end = lambda d: (bevel(box(.075, .19, .022), .008, 2) if d else box(.075, .19, .022)).rot("x", 14).rot("z", 8).move(.045, sy - .105, -sr * .92 - .040); st.both(end, "scarf", cage=.012, dens=.9)
    # Arms hang from the shoulder. The shader turns them around (±x, .30, 0).
    for s, nm in ((1, "armL"), (-1, "armR")):
        x0 = float(R(.30)) * .92
        arm = lambda d: sweep(spline([(s * (x0 - .03), .305, 0), (s * (x0 + .045), .245, .01), (s * (x0 + .062), .165, .025), (s * (x0 + .060), .125, .030)], HI(d, 30, 4)), np.interp(np.linspace(0, 1, HI(d, 30, 4)), [0, .55, .85, 1], [.036, .034, .042, .024]), HI(d, 30, 5), up=(0, 0, 1))
        st.both(lambda d: fur(arm(d), .006, 1.6, 7) if d else arm(d), fur_ + nm, cage=.024, dens=.9)
        foot = lambda d: (ball(.075, 40, 20, .55) if d else ball(.076, 7, 4, .60)).scale(.85, 1, 1.25).move(s * (.075 if tall else .10), .032, .035)
        st.both(foot, "paw" + ("L" if s > 0 else "R"), cage=.030, dens=.8)
    if tall:
        for s, nm in ((1, "earL"), (-1, "earR")):
            def ear(d):
                n = HI(d, 40, 5); m = HI(d, 16, 2); t = np.linspace(0, 1, n); mid = spline([(s * .070, .575, -.01), (s * .125, .70, -.02), (s * .215, .80, -.045), (s * .315, .825, -.075)], n); w = np.interp(t, [0, .35, .7, 1], [.030, .070, .055, .004]) if not d else np.interp(t, np.linspace(0, 1, 9), spline([(0, .030), (.35, .072), (.7, .056), (1, .004)], 9)[:, 1])
                T = np.gradient(mid, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; side = np.cross(T, [0, 0, 1.]); side /= np.linalg.norm(side, axis=1)[:, None]; nn = np.cross(side, T); v, f = [], []
                for sg in (1, -1):
                    for i in range(n):
                        for j in range(m + 1): q = j / m * 2 - 1; v.append(mid[i] + side[i] * q * w[i] + nn[i] * (sg * .013 * (1 - q * q) ** .5 - .022 * (1 - q * q) * (w[i] / .07)))
                c = (m + 1) * n
                for sg in (0, 1):
                    for i in range(n - 1):
                        for j in range(m): b = sg * c + i * (m + 1) + j; q = (b, b + 1, b + m + 2, b + m + 1); f.append(q if sg == 0 else q[::-1])
                g = Geo(v, f, []); return g if normals(g)[: c][:, 2].mean() * nn[:, 2].mean() > 0 else g.flip()
            st.both(ear, "leafear" + nm[-1], cage=.030, dens=1.0)
    else:
        feeler = lambda d: sweep(spline([(0, .59, 0), (.0, .70, -.02), (.05, .79, -.03), (.12, .79, -.03), (.125, .73, -.03), (.085, .72, -.03)], HI(d, 60, 7)), np.interp(np.linspace(0, 1, HI(d, 60, 7)), [0, .5, .9, 1], [.026, .019, .020, .010]), HI(d, 24, 4), up=(0, 0, 1)); st.both(feeler, "leafearL", cage=.012, dens=.9)
        for s in (-1, 1): st.both(lambda d: (fur(ball(.058, 50, 26), .012, 2.4, 9) if d else ball(.062, 6, 3)).scale(.8, .85, .8).move(s * .185, .375, .085), "cheek", cage=.03, dens=.8)
        for a in (-24, 0, 24): st.both(lambda d: (lambda g: g.rot("z", a).move(-.09 * math.sin(math.radians(a)) * -1 * -1, .585, -.01))(sweep([(0, -.02, 0), (.0, .05, -.01), (.01, .10, -.02)], [.034, .024, .003], HI(d, 16, 4))), fur_, cage=.012, dens=.6)


def _up(g): return g if normals(g)[0][2] > 0 else g.flip()


def monster(st):
    """Front is +z."""
    core = [ico(1, 5).scale(1.12, .92, 1.0), ico(1, 4).scale(.88, .52, .60).move(0, -.18, .62), ico(1, 4).scale(.95, .58, .80).move(0, -.36, 0)]
    whole = melt(core, .022, 14); v = whole.v
    lip = lambda x: -.13 - .20 * np.abs(x) ** 1.8          # the mouth: wide, with the corners down
    fold = lambda v: (-.10 * np.exp(-((v[:, 1] - lip(v[:, 0])) / .035) ** 2) + .05 * np.exp(-((v[:, 1] - lip(v[:, 0]) + .10) / .06) ** 2) + .03 * np.exp(-((v[:, 1] - lip(v[:, 0]) - .09) / .05) ** 2)) * smoothstep(.95, .75, np.abs(v[:, 0])) * smoothstep(.2, .5, v[:, 2])
    front = lambda x, y: whole.v[np.argsort(np.hypot(whole.v[:, 0] - x, whole.v[:, 1] - y) + 9 * (whole.v[:, 2] < 0))[:6], 2].max()
    cr = fbm(v, 2.4, 4, 3) * .045 - np.exp(-(np.abs(noise(v, 2.1, 9)) / .05) ** 2) * .022
    st.hi(push(whole, cr + fold(v)), "hide"); st.lo(reduce(melt(core, .06, 10), 430), "hide", cage=.10, dens=.8)
    # Eyes under heavy lids. Bones: lidL, lidR (open = turn back), eyeL, eyeR.
    for s, n in ((1, "L"), (-1, "R")):
        c = np.array([s * .46, .30, .80]); st.bone("eye" + n, c); st.bone("lid" + n, c); r = .20
        st.both(lambda d: ball(r, HI(d, 80, 14), HI(d, 40, 7)).rot("x", 90).move(*c), "glowball", bone="eye" + n, cage=.02, dens=1.2)
        def lid(d):      # a half shell in front of the eye, closed in the rest pose
            m = HI(d, 60, 10); q = HI(d, 30, 6); vv, f = [], []
            for rr in (r + HI(d, .035, .042), r + HI(d, .006, .008)):
                for j in range(q + 1):
                    b = -.95 + (2.75 + .95) * j / q
                    for i in range(m + 1): a = -math.pi / 2 + math.pi * i / m; vv.append(c + np.array([math.sin(a), math.cos(a) * math.sin(b), math.cos(a) * math.cos(b)]) * rr)
            C = (m + 1) * (q + 1)
            for o in (0, 1):
                for j in range(q):
                    for i in range(m): b = o * C + j * (m + 1) + i; w = (b, b + 1, b + m + 2, b + m + 1); f.append(w if o == 0 else w[::-1])
            for i in range(m): f.append((i + 1, i, C + i, C + i + 1))
            g = Geo(vv, f, [(i, i + 1) for i in range(m)]); return push(g, (np.arange(len(g.v)) < C) * (fbm(g.v, 6, 3, 5) * .012 - .008 * np.exp(-(((np.arange(len(g.v)) // (m + 1)) % (q + 1) - q * .35) / (q * .04)) ** 2))) if d else g      # only the outer skin is rough, or the two skins cross
        st.both(lid, "lid", bone="lid" + n, cage=.020, dens=.9)
        if "bake" in DO: st.apart((s * 3, 4, 0))       # the brow and the hide cross the closed lid
        st.both(lambda d: sweep(spline([c + [-s * .24, .10, .10], c + [-s * .10, .26, .10], c + [s * .12, .24, .06], c + [s * .27, .06, -.02]], HI(d, 40, 5)), np.interp(np.linspace(0, 1, HI(d, 40, 5)), [0, .4, 1], [.05, .085, .045]), HI(d, 30, 6), up=(0, 0, 1)), "hide", cage=.075, dens=.7)
        if "bake" in DO: st.apart((s * 3, 6, 0))
        st.both(lambda d: (lambda g: push(g, np.sin(np.linalg.norm(g.v - c, axis=1) * 80) * .006) if d else g)(sweep(spline([c + [s * .06, .22, -.45], c + [s * .24, .62, -.42], c + [s * .30, .86, -.26]], HI(d, 40, 4)), np.linspace(.16, .02, 40), HI(d, 40, 7), up=(0, 0, 1))) if d else sweep(spline([c + [s * .06, .22, -.45], c + [s * .24, .62, -.42], c + [s * .30, .86, -.26]], 4), np.linspace(.16, .02, 4), 7, up=(0, 0, 1)), "bone", cage=.03, dens=.8)
        for x, h in ((.20, .15), (.50, .19)):
            st.both(lambda d: (bevel(box(.13, h, .09), .035, HI(d, 5, 1))).rot("x", -6).move(s * x, float(lip(x)) + h * .28, front(s * x, float(lip(x))) - .015), "bone", cage=.035, dens=.8)
            if "bake" in DO: st.apart((s * (3 + x * 4), 8, 0))      # else the lips stain the teeth
        fl = lambda d: (ico(1, 4) if d else ball(1.02, 9, 5)).scale(.34, .12, .24).rot("z", -28 * s).rot("y", -20 * s).move(s * 1.16, -.34, .28); st.both(lambda d: push(fl(d), lambda v: fbm(v, 4, 3, 2) * .02) if d else fl(d), "hide", cage=.060, dens=.8)
    for i, (z, y, h) in enumerate(((.22, .90, .22), (-.16, .92, .30), (-.52, .76, .27), (-.80, .48, .20))):
        pl = lambda d: (lambda g: push(g, fbm(g.v, 6, 3, i) * .012) if d else g)(subdivide(prism([(-h * .8, -.1), (h * .8, -.1), (h * .45, h * .75), (0, h * 1.15), (-h * .5, h * .7)], .13), HI(d, 4, 0), True) if d else bevel(prism([(-h * .7, -.1), (h * .7, -.1), (h * .40, h * .6), (0, h * .95), (-h * .42, h * .58)], .10), .02, 1, 60))
        st.both(lambda d: pl(d).rot("y", 90).rot("x", [12, -10, -38, -62][i]).move(0, y - .02, z), "bone", cage=.04, dens=.7)


def surfaces():
    def furry(name, part, patch=False):
        s = mats.Surface(name, sway=part / 10); x, y, z = s.axis(0), s.axis(1), s.axis(2); n = s.noise(9, 3, s.stretch(1, .25, 1)); fine = s.noise(42, 3, s.stretch(1, .22, 1))
        c = s.mix(s.ramp(n, .3, .7), "#dccdb8", "#fff6e6"); c = s.mix(s.mul(s.ramp(fine, .5, .75), .4), c, "#ffffff")
        if patch: f = s.mul(s.ramp(s.math("SQRT", s.add(s.mul(s.mul(x, 1.25), s.mul(x, 1.25)), s.math("POWER", s.sub(y, .20), 2.0))), .13, .08), s.ramp(z, .0, .06)); c = s.mix(f, s.mix(.28, c, "#8a7a86"), c)
        c = s.mix(s.mul(s.sub(1.0, s.cavity(.05)), .55), c, "#7a5a6a"); return s.finish(c, .78, s.add(fine, n), .4, .008)
    furry("fur", 0, True); furry("furarmL", 1); furry("furarmR", 2); furry("cheek", 0); furry("pawL", 5); furry("pawR", 6)
    for nm, p in (("L", 3), ("R", 4)):
        s = mats.Surface("leafear" + nm, sway=p / 10); v = s.noise(16, 3); c = s.mix(s.ramp(s.normal(2), -.2, .5), "#f2e4d2", "#ffd9c8"); s.finish(s.mix(s.mul(s.ramp(v, .5, .7), .3), c, "#d8a89a"), .6, v, .3, .004)
    # glass = 1 keeps these colours when a copy is tinted
    e = mats.Surface("eye", glass=1.0); e.soft = .8; e.finish(e.mix(e.ramp(e.axis(1), .42, .47), "#5a3416", "#1c1016"), .06); mats.plain("eyelight", "#ffffff", .1, glass=1.0, shade=False); mats.plain("nose", "#7a4038", .3, glass=1.0); mats.plain("mouthline", "#4a2830", .6, glass=1.0)
    s = mats.Surface("scarf", glass=.8); x, y, z = s.axis(0), s.axis(1), s.axis(2); st_ = s.math("SINE", s.mul(s.add(y, 0), 210)); a = s.math("ARCTAN2", x, z); knit = s.math("SINE", s.add(s.mul(a, 60), s.mul(st_, .8))); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.03)), .7), s.mix(s.ramp(st_, -.2, .3), "#ffc21a", "#fff0d0"), "#7a4418"), .85, s.add(knit, st_), .5, .006)
    s = mats.Surface("hide"); up = s.normal(1); n = s.noise(3.0, 6, warp=.6); w = s.cells(5.5, "DISTANCE_TO_EDGE"); belly = s.ramp(s.add(s.axis(1), s.mul(s.sub(n, .5), .5)), -.05, -.42); c = s.mix(s.ramp(n, .3, .7), "#2f3a72", "#5a6cb4"); c = s.mix(s.mul(s.ramp(up, .1, .9), .5), c, "#7f8fd8"); c = s.mix(belly, c, "#b79ac8"); sp = s.ramp(s.cells(2.6, random=1.0), .20, .15); c = s.mix(s.mul(sp, s.mul(s.inv(belly), .55)), c, "#4fd0c0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.14)), .85), c, "#120e2a"); s.finish(c, s.add(.55, s.mul(n, .2)), s.add(n, s.mul(s.ramp(w, .0, .12), .45)), .5, .03)
    s = mats.Surface("lid"); n = s.noise(5, 5); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), s.mix(s.ramp(n, .3, .7), "#3a4684", "#6c7ec8"), "#120e2a"), .55, n, .5, .02)
    s = mats.Surface("bone"); g = s.noise(5, 5, s.stretch(1, 3, 1)); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .8), s.mix(s.ramp(g, .3, .7), "#c9b48e", "#f4e8cc"), "#4a3a3a"), .42, g, .4, .015)
    s = mats.Surface("glowball", glow=1.0, glass=1.0); s.soft = 1.0; x, y, z = s.axis(0), s.axis(1), s.axis(2); ax = s.math("ABSOLUTE", x); r = s.math("SQRT", s.add(s.math("POWER", s.sub(ax, .455), 2.0), s.math("POWER", s.sub(y, .29), 2.0))); c = s.mix(s.ramp(r, .05, .17), "#ffd84a", "#ff8a1a"); slit = s.ramp(s.add(s.mul(s.math("ABSOLUTE", s.sub(ax, .455)), 2.4), s.mul(s.math("ABSOLUTE", s.sub(y, .29)), .5)), .062, .045); s.finish(s.mix(slit, c, "#1a0a10"), .08)


ALL = {"kid0": lambda s: kid(s, 0), "kid1": lambda s: kid(s, 1), "monster": monster}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("cast", 512, ao=.05, margin=.006); surfaces()
    for i, n in enumerate(names): st.model(n, (i * 5.0, 0, 0)); ALL[n](st)
    say(st.triangles()); st.heavy(20); V = []
    for n in names: c = tuple(st.place[n] + ([0, .40, 0] if n != "monster" else [0, .1, 0])); s = 1.05 if n != "monster" else 3.2; V += [(22, 8, c, s), (200, 12, c, s)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/cast-{what}.png", V, clay=what == "clay", samples=20, size=560)
    if "bake" in DO: st.bake()
    if "bake" in DO or "mesh" in DO: st.write((80, 82))
