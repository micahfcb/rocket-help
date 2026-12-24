"""Inside the hill of cells on the honey planet: a dome of amber cells with light behind them, honey rain, and a sleeping baby bee.
    python art/honeycomb.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<folder for the files>]
Helpers come from art/honey.py. The pack is loaded instead of `honey`.

Checklist, written before the first shape
 1. Like a church window: dark ribs and dark cell walls, and light that comes THROUGH the honey. Bright at the top, dark at the floor.
 2. No two cells have the same color: pale gold, amber, nearly black. The color is thickness, as outside.
 3. The rain must be seen at once: drops are the palest, brightest honey in the room, fat, with a white glint.
 4. The middle stays free: 26 m wide, 13 m high, nothing hangs lower than 8 m.
 5. The floor is calm and dark, so that a shadow and a foot are easy to see on it.
 6. One cool thing for the eye: a turquoise pot, and a violet blanket on the baby bee.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from studio import Studio, say
import mats
import orange as city
from orange import DO, HI, ONLY, OUT, alone, count, flat_sides, gauss, unit
from village import _fine, _flat
from honey import HEX, Skep, collar, facing, grid, hanging, lobe, near, pour, split, straw_ring, syrupy, wax

SIDES, STEP = 8, math.radians(45)          # segments around, and the angle of one
DOME = np.array(spline([(13.0, 0), (13.35, 3.0), (12.7, 6.4), (10.4, 9.7), (6.8, 12.0), (3.1, 13.0)], 400)); ARC = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(DOME, axis=0), axis=1))])


def on_dome(a, s, off=0.0):
    """The place at the angle a and s metres up along the wall, off metres into the room. Angle 0 is the far wall (-z)."""
    r, y = np.interp(s, ARC, DOME[:, 0]), np.interp(s, ARC, DOME[:, 1]); r2, y2 = np.interp(s + .05, ARC, DOME[:, 0]), np.interp(s + .05, ARC, DOME[:, 1]); r1, y1 = np.interp(s - .05, ARC, DOME[:, 0]), np.interp(s - .05, ARC, DOME[:, 1]); t = np.stack([r2 - r1, y2 - y1]) / np.hypot(r2 - r1, y2 - y1); r, y = r - t[1] * off, y + t[0] * off
    return np.stack([np.sin(a) * r, y, -np.cos(a) * r], -1)


def domewall(st, k):
    """One of eight parts of the dome: 45 degrees around, looks inward. Origin: the middle of the floor. It has a rib at its left edge."""
    q = np.random.RandomState(5 + k); top = ARC[-1]; nu, nv = 440, 700; U, V = np.meshgrid(np.linspace(-.5, .5, nu + 1) * STEP, np.linspace(0, top, nv + 1)); u, v = U.ravel(), V.ravel(); p = on_dome(u, v)
    seeds = []; s = .6
    while s < top - .5: r = float(np.interp(s, ARC, DOME[:, 0])); w = r * STEP; n = max(2, round(w / 2.15)); o = .5 * (len({round(x[1], 3) for x in seeds}) % 2); seeds += [((i + o + .25) / (n + .5) - .5, s) for i in range(n + (0 if o else 1))]; s += 1.80
    seeds = np.array(seeds); P = on_dome(seeds[:, 0] * STEP + q.uniform(-.05, .05, len(seeds)), seeds[:, 1] + q.uniform(-.45, .45, len(seeds))); some = p[::11]
    for _ in range(40):
        i = near(some, P, np.zeros(len(P)))[1]
        for j in range(len(P)):
            if (i == j).any(): P[j] = some[i == j].mean(0)
    e, i = near(p, P, q.uniform(-.10, .10, len(P))); kind = np.array([0, 1, 1, 2, 1, 0, 2, 1])[(np.arange(len(P)) * 5 + q.randint(0, 3, len(P))) % 8]; w = .10 + .14 * np.clip(.5 + noise(p, .55, 8 + k), 0, 1); rim = 1 - smoothstep(w, w + .20, e); K = kind[i]
    off = .16 * rim + .05 * noise(p, .8, 3) * rim - (1 - rim) * (.30 - .16 * smoothstep(.2, 1.0, e)); g = Geo(on_dome(u, v, off), grid(nu, nv), []); g = facing(g, nu * 100 + 220, (0, 0, 1)); split(st, g, np.where(rim > .4, 3, K), ("ambergold", "amber", "amberdark", "domewax"))
    n, L = 4, np.array([0, .16, .36, .56, .76, 1.0]) * top; g = Geo(np.concatenate([on_dome(np.linspace(-.5, .5, n + 1) * STEP, np.full(n + 1, s)) for s in L]), grid(n, len(L) - 1), []); st.lo(facing(g, 2, (0, 0, 1)), "amber", cage=.55, dens=.60)
    # The rib: old dark wax that carries the dome.
    first = count(st); a = -.5 * STEP
    def rib(d):
        m = HI(d, 200, 7); T = np.linspace(0, 1, m); out = []; c = HI(d, 40, 5)
        for t in T:
            c0 = on_dome(a, t * top); o = on_dome(a, t * top, 1.0) - c0; o /= np.linalg.norm(o); side = np.array([math.cos(a), 0, math.sin(a)]); r = .62 - .22 * t + .35 * math.exp(-t * 14)
            for b in np.linspace(-.05, 1.05, c) * math.pi: out.append(c0 + side * math.cos(b) * r - o * .12 + o * math.sin(b) * r * .95)
        g = facing(Geo(out, grid(c - 1, m - 1), []), c * (m // 2) + c // 2, on_dome(a, 6.0, 1.0) - on_dome(a, 6.0)); return push(g, .16 * noise(g.v, .7, 4) + .07 * noise(g.v * [1, .5, 1], 2.4, 5)) if d else g
    st.both(rib, "ribwax", cage=.26, dens=.42); alone(st, (0, 30, 0), *first)


def domecrown(st):
    """The top of the dome with a round hole, and the evening sky behind it. A shaft of light falls from here."""
    prof = [(3.45, 12.80), (3.10, 12.70), (2.50, 13.05), (1.75, 13.15), (1.52, 13.45), (1.60, 14.3)]
    st.both(lambda d: (lambda g: push(facing(g, 60, (0, -1, 0)), .10 * noise(g.v, .8, 2) + .04 * noise(g.v, 3, 3)) if d else facing(g, 18, (0, -1, 0)))(lathe(spline(prof, 60) if d else prof, HI(d, 160, 16))), "ribwax", cage=.24, dens=.6)
    st.lo(facing(_flat([(math.cos(a) * 1.62, math.sin(a) * 1.62) for a in np.arange(12) / 12 * TAU], 0).rot("x", 90).move(0, 14.2, 0), 0, (0, -1, 0)), "skylight", cage=.1, dens=.4); st.hi(facing(_flat([(math.cos(a) * 1.7, math.sin(a) * 1.7) for a in np.arange(60) / 60 * TAU], 0).rot("x", 90).move(0, 14.2, 0), 0, (0, -1, 0)), "skylight")
    first = count(st); [hanging(st, (math.sin(t) * 2.6, 13.05, math.cos(t) * 2.6), L, .11, "drophoney", n=5) for t, L in ((.6, 1.7), (2.9, 1.1), (4.6, 2.2))]; alone(st, (0, 8, 0), *first)


FLOOR = 1.10          # half size of one cell of the floor
def domefloor(st, k):
    """Seven large flat cells. The pieces fit together: see `honeyFloor` in src/scene/honey.ts. The top of the walls is at y 0."""
    s = FLOOR; pos = [(0, 0)] + [(math.cos(math.radians(60 * i)) * s * math.sqrt(3), math.sin(math.radians(60 * i)) * s * math.sqrt(3)) for i in range(6)]; q = np.random.RandomState(3 + k); kind = [q.permutation([0, 1, 1, 2, 2, 2, 1]), q.permutation([0, 0, 1, 2, 2, 1, 2])][k]
    for (x, z), c in zip(pos, kind):
        n, m = 180, 60; a = np.arange(n) / n * TAU + math.radians(30); w = 1 / np.cos((a - math.radians(30)) % (TAU / 6) - math.pi / 6) * math.cos(math.pi / 6); lip = .90 + .022 * noise(np.stack([np.cos(a) * 1.4 + x, np.sin(a) * 1.4 + z, 0 * a], 1), 1.2, 4); deep_ = (.30, .09, .05)[c]; v = []
        rows = [(1.0, -.02), (.975, 0), (.93, 0), (0, -.05), (-.03, -deep_)] + [(-.04 - .86 * t, -deep_ + (.03 if c else .07) * t) for t in np.linspace(.05, 1, 26)]
        for r, y in rows: R = np.where(r > .92, r, np.maximum(lip + min(r, 0), .004)); v += [(math.cos(t) * s * R_ * w_ + x, y, math.sin(t) * s * R_ * w_ + z) for t, R_, w_ in zip(a, R, w)]
        g = facing(Geo(v, grid(n, len(rows) - 1, True), []), n, (0, 1, 0)); g = push(g, fbm(g.v, 1.2, 3, 4) * .02); f = np.arange(len(g.f)) // n; st.hi(Geo(g.v, [t for t, j in zip(g.f, f) if j < 4], []), "floorwax"); st.hi(Geo(g.v, [t for t, j in zip(g.f, f) if j >= 4], []), ("floordeep", "flooramber", "floorshut")[c])
        st.lo(facing(_flat(HEX(s), 0).rot("x", -90).move(x, -.01, z), 0, (0, 1, 0)), "floorwax", cage=.10, dens=.62)


def stalag(st, up=True):
    """A cone of old wax with honey on it: 2.6 m from the floor, or 3.4 m hanging from the ceiling. Origin where it stands or hangs."""
    if up:
        S = Skep([(1.35, -.10), (.95, .35), (.62, 1.05), (.42, 1.75), (.27, 2.25), (.07, 2.50)]); st.both(lambda d: (lambda g: push(g, .10 * noise(g.v, 1.3, 2) + .05 * noise(g.v * [1, .4, 1], 3.5, 3)) if d else g)(lathe(S.line if d else [(1.42, -.12), (.96, .35), (.62, 1.05), (.42, 1.75), (.05, 2.5)], HI(d, 120, 10))), "ribwax", cage=.14, dens=.8)
        pour(st, S.skin, .60, [(20, 1.10, .20), (150, .70, .19), (262, 1.35, .22)], .16, .0, "drophoney", .10, .9, 3, 240, .03, lift=.17, across=(-.97, -.72, -.36, 0, .36, .72, .97), rest=1)
    else:
        p = [(1.15, .15), (.72, -.45), (.46, -1.25), (.30, -2.1), (.05, -2.75)]; st.both(lambda d: (lambda g: push(facing(g, 500 if d else 12, g.v[g.f[500][0]] * [1, 0, 1]), .09 * noise(g.v, 1.3, 6) + .05 * noise(g.v * [1, .4, 1], 3.5, 7)) if d else facing(g, 12, g.v[g.f[12][0]] * [1, 0, 1]))(lathe(spline(p, 90) if d else p, HI(d, 120, 9))), "ribwax", cage=.14, dens=.8); first = count(st); hanging(st, (0, -2.55, 0), 1.0, .13, "drophoney"); hanging(st, (.40, -1.05, .22), .8, .085, "drophoney", n=5); alone(st, (0, 7, 0), *first)


def honeydrop(st):
    """One drop of the honey rain, 1.1 m tall. Origin: the middle of its round part. Its glint is painted, so that it always shows."""
    p = [(0, -.44), (.26, -.36), (.42, -.10), (.40, .10), (.22, .36), (.08, .56), (0, .70)]; st.both(lambda d: lathe(spline(p, 70 if d else 10), HI(d, 90, 13)), "rain", cage=.05, dens=1.3, smooth=True)
    st.hi(ball(.075, 30, 16).scale(.8, 1.5, .35).rot("z", 20).rot("y", -32).move(-.215, .11, .335), "shine"); st.hi(ball(.032, 20, 12).scale(1, 1, .4).rot("y", -26).move(-.175, -.10, .375), "shine")


def splash(st):
    """The honey where a drop has landed, 2 m wide. Let it grow from 0.3 to 1 and sink into the floor."""
    edge = lambda a: 1 + .16 * np.sin(a * 5 + .4) + .07 * np.sin(a * 3)
    def form(d):
        n = HI(d, 200, 21); a = np.arange(n) / n * TAU; rows = [(1.0, -.02), (.90, .10), (.62, .075), (.30, .16), (0.02, .26)] if not d else [tuple(x) for x in spline([(1.0, -.02), (.97, .07), (.86, .105), (.62, .075), (.34, .10), (.16, .22), (.02, .26)], 50)]; v = [(math.sin(t) * r * (1 + (edge(t) - 1) * r ** 2), y, math.cos(t) * r * (1 + (edge(t) - 1) * r ** 2)) for r, y in rows for t in a]; return facing(Geo(v, grid(n, len(rows) - 1, True), []), n * 2, (0, 1, 0))
    st.both(form, "rain", cage=.05, dens=1.0, smooth=True)


def cradle(st):
    """A cell of wax with a baby bee in it, asleep under a violet petal. 2 m wide, leans back, looks to +z."""
    put = lambda g: g.rot("x", -62).move(0, .62, 0); first = count(st); st.both(lambda d: put(collar(d, 1.02, .84, .50)), "cradlewax", cage=.08, dens=.9); st.both(lambda d: put(_flat(HEX(.86), -.42)), "cradlewax", cage=.08, dens=.4); alone(st, (0, 5, 0), *first)
    first = count(st); hd = (0, 1.02, -.12); st.both(lambda d: ico(.36, 5).scale(1.05, .97, .95).move(*hd) if d else ball(.365, 13, 7).scale(1.05, .97, .95).move(*hd), "babyfur", cage=.05, dens=1.3); sk = lambda x, y: hd[2] + .342 * math.sqrt(max(0, 1 - (x / .378) ** 2 - ((y - hd[1]) / .35) ** 2)) + .006
    for s in (-1, 1): st.hi(sweep([(x, y, sk(x, y)) for x, y in spline([(s * .055, 1.04), (s * .13, .995), (s * .205, 1.045)], 16)], .014, 8), "ink"); st.hi(ball(.055, 20, 12).scale(1.2, .8, .3).move(s * .205, .93, sk(s * .205, .93) - .01), "blush")
    st.hi(sweep([(x, y, sk(x, y)) for x, y in spline([(-.05, .915), (0, .895), (.05, .915)], 12)], .011, 8), "ink"); alone(st, (0, 10, 0), *first)
    for s in (-1, 1): first = count(st); st.both(lambda d: sweep(spline([(s * .10, 1.34, -.14), (s * .15, 1.50, -.08), (s * .26, 1.52, .0)], HI(d, 20, 3)), .018, HI(d, 10, 3), caps=False), "ink", cage=.015, dens=.6); st.both(lambda d: (ico(.05, 3) if d else ball(.055, 5, 3)).move(s * .27, 1.52, .0), "ink", cage=.02, dens=.6); alone(st, (0, 14 + s, 0), *first)
    def blanket(d):
        n, m = HI(d, 70, 6), HI(d, 60, 5); v = []
        for j in range(m + 1):
            for i in range(n + 1): x, t = i / n * 2 - 1, j / m; w = .70 - .10 * t; v.append((x * w * (1 + .06 * math.sin(t * 9)), .80 - .44 * t + .10 * (1 - x * x) - .06 * abs(x) ** 3, .16 + .50 * t + .20 * (1 - x * x) * math.sin(math.pi * (.25 + .6 * t)) + (.02 * math.sin(x * 22 + t * 2) * (.3 + t) if d else 0)))
        g = facing(Geo(v, grid(n, m), []), n * (m // 2) + n // 2, (0, .6, 1)); return g
    first = count(st); st.both(blanket, "petalcloth", cage=.07, dens=1.0); alone(st, (0, 20, 0), *first)


def honeypot(st):
    """A turquoise pot that runs over, 2.5 m tall, with its dipper."""
    S = Skep([(.72, 0), (1.05, .45), (1.14, .95), (.92, 1.48), (.78, 1.66), (.88, 1.86), (.80, 1.96), (.30, 2.02), (.05, 2.04)]); L = [(.74, -.04), (1.05, .45), (1.15, .95), (.93, 1.48), (.78, 1.66), (.92, 1.84), (.84, 1.97), (.3, 1.98)]; st.both(lambda d: (lambda g: push(g, .012 * noise(g.v, 2, 3)) if d else g)(lathe([q for q in S.line if q[1] < 1.97] if d else L, HI(d, 140, 13))), "glaze", cage=.08, dens=1.0)
    st.hi(join(*[sweep([(math.sin(a) * (S.reach(y + .05 * math.sin(a * 9)) + .006), y + .05 * math.sin(a * 9), math.cos(a) * (S.reach(y + .05 * math.sin(a * 9)) + .006)) for a in np.arange(241) / 240 * TAU], .030, 8, up=(0, 1, 0), caps=False) for y in (.62, 1.18)]), "cream")
    pour(st, S.skin, .98, [(24, 1.15, .22), (128, .55, .20), (232, .85, .22), (-50, .50, .20)], .12, .02, "drophoney", .07, 1.0, 5, 260, .03, across=(-.97, -.72, -.36, 0, .36, .72, .97), rest=1)
    first = count(st); put = lambda g: g.rot("z", -24).rot("x", 6).move(.10, 1.75, 0); st.both(lambda d: put(lathe([(.055, 0), (.055, 1.25), (.10, 1.29), (.10, 1.40), (0, 1.45)] if not d else fillet([(.055, 0), (.050, 1.25), (.10, 1.29), (.10, 1.40), (0, 1.45)], .03, 4), HI(d, 30, 6))), "dipper", cage=.04, dens=.8); alone(st, (0, 9, 0), *first)


def domegate(st):
    """The way in, seen from inside: a torn six-sided hole with the evening light in it. 3.4 m wide, stands in front of the wall and looks to +z. Origin: its middle."""
    st.both(lambda d: (lambda g: Geo(g.v * 1.45, g.f, []))(collar(d, 1.12, .84, .62)), "ribwax", cage=.12, dens=.7); st.lo(_flat(HEX(1.30), -.55), "skylight", cage=.1, dens=.45); st.hi(_flat(HEX(1.32), -.55), "skylight")
    def torn(d):
        n, m = HI(d, 240, 26), HI(d, 20, 2); a = np.arange(n) / n * TAU + math.radians(30); inn = .76 + .09 * np.sin(a * 3 + .5) + .06 * np.sin(a * 5 + 2) + .03 * np.sin(a * 8); v = []
        for j in range(m + 1): t = j / m; r = 1.30 * (1 - t) + inn * t; v += list(np.stack([np.cos(a) * r, np.sin(a) * r, .02 + .45 * t ** 1.5 * (1.3 - inn)], 1))
        g = facing(Geo(v, grid(n, m, True), []), n + 1, (0, 0, 1)); return push(g, fbm(g.v, 3, 3, 2) * .03) if d else g
    first = count(st); st.both(torn, "cradlewax", cage=.06, dens=.9); alone(st, (0, 7, 0), *first)


# ------------------------------------------------------------------ surfaces

def glass(name, thin, thick, glow=.30):
    """A window of honey. Thick and dark near the floor, thin and bright near the top."""
    from honey import deep
    s = mats.Surface(name, glass=1.0, glow=glow); s.soft = .5; n = s.noise(.45, 4); c = s.mix(s.ramp(n, .3, .7), deep(thin), deep(thick)); c = s.mix(s.mul(s.edge(.30), .8), c, deep(thin * .55)); c = s.mix(s.mul(s.ramp(s.axis(1), 6.0, -.5), .72), c, deep(thick * 1.9)); b = s.cells(2.6); c = s.mix(s.mul(s.ramp(b, .10, .05), .6), c, deep(thin * .5)); s.finish(c, .06); return s


def surfaces():
    glass("ambergold", 1.5, 2.7); glass("amber", 2.8, 4.6); glass("amberdark", 4.6, 7.4)
    wax("domewax", 4.0, 7.5, .6, glow=.30, edge=.05, cav=.4); wax("ribwax", 2.4, 5.6, .6, edge=.10, cav=.5); wax("cradlewax", .5, 2.0, .5, edge=.05, cav=.2)
    wax("floorwax", 2.2, 4.8, .55, edge=.03, cav=.12); wax("floordeep", 5.0, 8.0, .6, cav=.3); syrupy("flooramber", 4.0, 6.6, edge=.10); wax("floorshut", 3.0, 5.6, .55, cav=.2)
    wax("combwax", 1.4, 4.0, glow=.18, cav=.004); wax("capwax", .8, 2.6, .55); wax("deepwax", 3.4, 7.0, .5, edge=.02, cav=.4); syrupy("cellhoney", 1.0, 3.6, soft=.3)
    syrupy("drophoney", .5, 3.2, glow=.12, edge=.10); syrupy("rain", .35, 1.7, glow=.46, edge=.12)
    mats.plain("shine", "#fffdf0", .1, glow=.6, vary=.02, shade=False); mats.plain("ink", "#20121c", .35, shade=False); mats.plain("cream", "#f4e6c4", .4, vary=.1); mats.plain("blush", "#f0925c", .8, vary=.1, shade=False); mats.wood("dipper", "#b87440", "#80482c", (4, 4, 4), .5)
    s = mats.Surface("skylight", glow=.62); s.finish(s.mix(s.noise(.6, 4), "#ffb850", "#ffe09a"), .5)
    s = mats.Surface("babyfur"); f = s.noise(30, 4); c = s.mix(s.ramp(f, .3, .7), "#ffc860", "#ffe8b0"); c = s.mix(s.ramp(s.axis(1), 1.17, 1.28), c, "#5a3440"); s.finish(c, .92, f, .4, .008)
    s = mats.Surface("petalcloth"); a = s.math("ABSOLUTE", s.math("SINE", s.mul(s.axis(0), 9))); c = s.mix(s.ramp(s.axis(1), .35, .95), "#7a70ea", "#ccbcff"); c = s.mix(s.mul(s.ramp(a, .18, .04), .55), c, "#3c3490"); s.finish(s.mix(s.mul(s.edge(.03), .7), c, "#dcd0ff"), .6, s.noise(12, 4), .2, .006)
    s = mats.Surface("glaze"); n = s.noise(1.6, 5); c = s.mix(s.ramp(n, .3, .7), "#2a7ed0", "#6cc4f4"); c = s.mix(s.ramp(s.axis(1), .5, .05), c, "#1a4a80"); c = s.mix(s.mul(s.ramp(s.noise(5, 6), .60, .72), .5), c, "#b4ecff"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .6), c, "#143a66"), .22)


ALL = {"domewall0": lambda s: domewall(s, 0), "domewall1": lambda s: domewall(s, 1), "domecrown": domecrown, "domefloor0": lambda s: domefloor(s, 0), "domefloor1": lambda s: domefloor(s, 1), "waxcone": stalag, "waxicicle": lambda s: stalag(s, False),
       "hangcomb0": lambda s: lobe(s, 1.45, 3.9, 21, .46, .14, .06, (0, .3, .58, .82, .96), lambda g: g.move(0, -.3, 0).rot("x", 180), .7), "hangcomb1": lambda s: lobe(s, 1.05, 2.7, 25, .42, -.12, -.06, (0, .36, .68, .95), lambda g: g.move(0, -.3, 0).rot("x", 180), .7),
       "honeydrop": honeydrop, "splash": splash, "cradle": cradle, "honeypot": honeypot, "domegate": domegate}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("honeycomb", 1536, ao=.22, margin=.0022); city.st = st
    for i, n in enumerate(names): st.model(n, ((i % 5) * 40.0, 0, (i // 5) * -50.0)); ALL[n](st)
    surfaces(); say(st.triangles())
    if "count" in DO: st.heavy(24); sys.exit()
    V = []
    for n in names: c = tuple(st.place[n] + ([0, 6, -9] if n.startswith("domew") else [0, 1, 0])); V += [(12, 10, c, 14 if n.startswith("dome") else 4)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/honeycomb-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=420)
    if "bake" in DO: st.bake(tint=(.20, .30, .26), far=.8)
    if "bake" in DO or "mesh" in DO: st.write((68, 58), low=(54, 42))
