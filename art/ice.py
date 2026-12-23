"""The village on the ice planet, its broken ice, its cavern and the things that drift by on the way there.
    python art/ice.py <picture folder> [clay|color|bake|mesh|count] [names ...]

Checklist, written before the first shape
 1. Another world, not the pink village with snow: horizontal logs, deep eaves, thick snow over a fringe of turf.
 2. Three cabins that differ as black shapes: broad gable with crossed boards, tall store house on legs, long low boat roof.
 3. Snow lies in one calm blanket, 10 to 16 cm thick, with a round lip that hangs over the eaves. Never white paint.
 4. Ice has flat broken faces, sharp bright edges, a dark core, few long cracks and bubbles in groups. Never a blue potato.
 5. Ember orange only in windows, lamps and fire. Wood is brown, doors are dark blue green, carving is bleached.
 6. The ice house is built of cut blocks in rising rows. Its light comes through the wall, strongest low down.
 7. Firs lean away from the wind. Boughs hang under real pillows of snow, with dark air between the layers.
 8. Drifts have one sharp crest and one steep side. Rocks and drifts stay calm, so that houses lead.
 9. The sledge is empty. Its deck has room for two rows of three.
10. The cavern pieces are 3.6 to 4.4 m tall and close at the top and the foot, so they fit any ceiling.
11. Everything on the ground goes 0.1 to 0.2 m into it, so that no gap shows on the round planet.
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import numpy as np
from geo import *
from geo import _from_bm, _to_bm, bmesh
import studio
from studio import Studio, say
import mats
from village import _beam, _fine, _flat, _lo_beam, arch, frames, frame_ring, no_floor, outward, rect, sheet, soft_box, stamp, stones_band

OUT = sys.argv[1]; DO = [a for a in sys.argv[2:] if a in ("clay", "color", "bake", "mesh", "count")] or ["clay"]; ONLY = [a for a in sys.argv[2:] if a not in DO and not a.startswith("to=")]; studio.MODELS = next((a[3:] for a in sys.argv if a.startswith("to=")), studio.MODELS)
rnd = np.random.RandomState(12)
HI = lambda d, a, b: a if d else b
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


# ------------------------------------------------------------------ ice

def icy(g, seed, step=.05, rough=1.0):
    """The detailed form of a clean broken solid: narrow bright edges, shell-shaped breaks and a few chips."""
    g = _fine(bevel(g, .014, 2, 18), step); p = g.v
    shell = np.abs(np.sin(noise(p, 1.6, seed) * 9)) * smoothstep(.0, .35, noise(p, 1.1, seed + 3)) * .006
    chip = np.maximum(0, noise(p, 7, seed + 5) - .42) * .07
    return push(g, (fbm(p, 2.4, 3, seed + 8) * .010 - shell - chip) * rough)


def ice_piece(st, g, seed, mat="ice", cage=.035, dens=.7, step=.05, rough=1.0):
    st.hi(icy(g, seed, step, rough), mat, hard=60); st.lo(no_floor(g), mat, cage=cage, dens=dens, hard=22)


def shard(foot, tip, r, sides, seed, squash=1.0):
    """One crystal: an uneven prism with a slanted point."""
    q = np.random.RandomState(seed); foot, tip = np.array(foot, float), np.array(tip, float); y = unit(tip - foot); x = unit(np.cross(y, [.3, .1, 1])); z = np.cross(x, y); L = np.linalg.norm(tip - foot)
    a = (np.arange(sides) + q.uniform(-.22, .22, sides)) / sides * TAU; rr = r * q.uniform(.82, 1.12, sides); ring = lambda k, h: [foot + (x * math.cos(t) * s + z * math.sin(t) * s * squash) * k + y * (h if np.isscalar(h) else h[i]) for i, (t, s) in enumerate(zip(a, rr))]
    shoulder = L - r * q.uniform(.9, 1.9, sides); v = ring(.86, 0.) + ring(1.0, L * .45) + ring(.90, shoulder) + [tip + (x * q.uniform(-.4, .4) + z * q.uniform(-.3, .3)) * r]
    n = sides; f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(2) for i in range(n)] + [(2 * n + i, 3 * n, 2 * n + (i + 1) % n) for i in range(n)] + [tuple(range(n))]
    g = Geo(v, f); vol = sum(np.dot(g.v[p[0]] - foot, np.cross(g.v[p[i]] - foot, g.v[p[i + 1]] - foot)) for p in g.f for i in range(1, len(p) - 1)); return g if vol > 0 else g.flip()


def crystal(st, k):
    S = [[((0, -.18, 0), (.10, 1.75, .02), .27, 6), ((.20, -.18, .10), (.74, 1.02, .22), .18, 6), ((-.20, -.18, .05), (-.62, .86, .24), .16, 5), ((.02, -.18, .22), (.16, .58, .62), .12, 5)],
         [((0, -.18, 0), (-.16, 1.20, 0), .24, 6), ((.16, -.18, 0), (.36, 1.55, -.12), .17, 6), ((-.18, -.18, .12), (-.70, .60, .30), .13, 5)],
         [((0, -.18, 0), (.22, .74, .10), .20, 6), ((-.12, -.18, .06), (-.40, .52, .16), .15, 5), ((.10, -.18, -.12), (.10, .46, -.42), .11, 5)]][k]
    for i, (a, b, r, n) in enumerate(S): ice_piece(st, shard(a, b, r, n, 10 * k + i), 40 + 10 * k + i, dens=.75)
    foot = [.62, .55, .44][k]; mound(st, foot, .16, 60 + k)


def alone(st, off, his=0, los=0):
    """While baking, moves the detailed and light parts added since these counts to an empty place, so that nothing that crosses them leaves marks."""
    if "bake" not in DO: return
    for i in range(his, len(st.his)): g, mat, hard, m = st.his[i]; key = f"{m}/{off}"; st.place[key] = st.place[m] + np.array(off, float); st.his[i] = (g, mat, hard, key)
    for p in st.los[los:]: p.aside = np.array(off, float)


def mound(st, r, h, seed, at=(0, 0), stretch=1.0):
    """Snow blown against the foot of something."""
    def form(d):
        n, m = HI(d, 90, 9), HI(d, 24, 2); prof = [(r * t, h * (1 - t * t) ** 1.3 - .10 * t ** 6) for t in np.linspace(0, 1, m + 1)][::-1]; prof[-1] = (0, h)
        g = lathe(prof, n); a = np.arctan2(g.v[:, 0], g.v[:, 2]); w = 1 + .22 * np.sin(a * 2 + seed) + .12 * np.sin(a * 3 + seed * 2.1); g = Geo(g.v * np.stack([w * stretch, np.ones(len(w)), w], 1), g.f, [])
        return (push(g, fbm(g.v, 3, 3, seed) * .012) if d else g).move(at[0], 0, at[1])
    st.both(form, "snow", cage=.08, dens=.5); alone(st, (0, 20, 0), len(st.his) - 1, len(st.los) - 1)


def floe(outline, thick, seed, top=.74, shift=(0, 0), back=0):
    """A plate of old sea ice in its own space, y through the thickness: three layers that broke at different places, so that ledges show.
    back: size of a fourth layer that is left on the underside, for plates that also show that side.
    Gives the light form and a function that makes the detailed one. Both have the same shell-shaped bites."""
    q = np.random.RandomState(seed); o = np.array(outline, float); n = len(o); mid = o.mean(0); R = np.abs(o - mid).max(); rings = []; cuts = np.array([-.5, q.uniform(-.24, -.10), q.uniform(.12, .26), .5]) * thick
    sheets = [(q.uniform(.86, .94), -.4), (1.0, 0), (top, 1.0)]
    if back: sheets = [(back, -2.2), (.97, -.3), *sheets[1:]]; cuts = np.array([-.62, -.30, -.05, .22, .5]) * thick
    for l, (big, off) in enumerate(sheets):
        for y in cuts[l:l + 2]: rings.append((y, mid + (o - mid) * big * (1 + q.uniform(-.05, .05, (n, 1))) + np.array(shift) * off + q.uniform(-.035, .035, (n, 2)) * R))
    v = [(a[0], y, a[1]) for y, r in rings for a in r]; f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)] + [tuple(range(n)), tuple(range(len(v) - n, len(v)))[::-1]]
    g = Geo(v, f); vol = sum(np.dot(g.v[p[0]], np.cross(g.v[p[a]], g.v[p[a + 1]])) for p in g.f for a in range(1, len(p) - 1)); g = g if vol > 0 else g.flip(); bites = []
    for _ in range(9 if back else 5):          # shell-shaped breaks: balls that bite into the rims
        y, r = rings[q.choice([0, 0, 1, 3, 5, 7] if back else [1, 3, 3, 5, 5])]; i = q.randint(n); t = q.uniform(.15, .85); c = r[i] * (1 - t) + r[(i + 1) % n] * t; out = unit(c - mid); b = q.uniform(.55, 1.0) * thick; bites.append((np.array([c[0] + out[0] * b * .62, y + b * q.uniform(.1, .5) * (-1 if y < -.4 * thick and back else 1), c[1] + out[1] * b * .62]), b, np.array([c[0], y, c[1]])))
    def bite(p, ripple):
        p = p.copy()
        for c, b, rim in bites:
            w = p - c; d = np.linalg.norm(w, axis=1); m = d < b
            if m.any(): e = w[m] / np.maximum(d[m], 1e-6)[:, None]; at = c + e * b; p[m] = c + e * (b + ripple * np.sin(np.linalg.norm(at - rim, axis=1) * 62) * (.4 + noise(at, 3, seed)))[:, None]
        return p
    def fine():
        h = _fine(bevel(g, .016, 1, 18), .034); p = bite(h.v, .007); no = normals(Geo(p, h.f, [])); side = smoothstep(.85, .45, np.abs(no[:, 1])); flat = 1 - side
        lay = p[:, 1] / thick * 7 + 1.1 * noise(p, 1.3, seed + 2); saw = (lay - np.floor(lay)) ** 2          # thin yearly layers in the broken sides
        step = noise(p, 1.5, seed + 4) * 2.6 + .3; step = np.floor(step) + smoothstep(.40, .52, step - np.floor(step))       # sheets that flaked off the big faces
        chip = np.maximum(0, noise(p, 6, seed + 5) - .30) * .10
        return push(Geo(p, h.f, h.seams), -side * saw * .020 + flat * step * .032 + fbm(p, 2.2, 2, seed + 8) * .012 - chip)
    return Geo(bite(g.v, 0), g.f, g.seams), fine, rings


_crumb = cut(box(1, 1, 1), [((.3, .2, 0), unit((1, .5, .2))), ((-.2, .3, .1), unit((-.6, 1, .3))), ((0, 0, .3), unit((.2, -.4, 1)))])


def crushed(rings, seed, q):
    """Splinters of ice pressed out along the ledges and the rims."""
    P = []
    for y, r in (*rings[-4:], *(rings[:3] if len(rings) > 6 else ())):
        n = len(r)
        for i in range(n):
            if q.rand() < .62: continue
            m = q.randint(9, 20); t = q.normal(q.uniform(.2, .8), .09, m).clip(0, 1); c = r[i][None] * (1 - t[:, None]) + r[(i + 1) % n][None] * t[:, None]; P += [(a[0] + q.normal() * .020, y + q.normal() * .012, a[1] + q.normal() * .020) for a in c]
    P = np.array(P); m = len(P); X = q.normal(size=(m, 3)); X /= np.linalg.norm(X, axis=1)[:, None]; Y = np.cross(X, q.normal(size=(m, 3))); Y /= np.linalg.norm(Y, axis=1)[:, None]; return stamp(_crumb, P, X, Y, np.cross(X, Y), q.uniform(.03, .10, (m, 1)) * q.uniform(.5, 1.2, (m, 3)))


def packed(outline, h, d, seed, lee=(0, 1)):
    """Wind-packed snow on a plate: thin on the side of the wind, thick on the other, where a round lip hangs over the edge."""
    o = np.array(outline, float); c = o.mean(0); n = len(o); k = HI(d, 16, 1); ring = np.concatenate([np.linspace(o[i], o[(i + 1) % n], k, endpoint=False) for i in range(n)]) if d else o; lee = np.array(unit(lee)); R = np.abs((o - c) @ lee).max()
    if d:
        for _ in range(14): ring = (np.roll(ring, 1, 0) + ring * 2 + np.roll(ring, -1, 0)) / 4
        a = np.arctan2(ring[:, 0], ring[:, 1]); ring = c + (ring - c) * (1.03 + .03 * np.sin(a * 5 + seed) + .02 * np.sin(a * 11 + seed * 2))[:, None]
    m = len(ring); rows = [(.96, -.55), (1.07, .10), (.92, 1.0), (.45, 1.12)] if not d else [(.90, -.50), (.98, -.52), (1.04, -.40), (1.07, -.12), (1.07, .20), (1.04, .55), (.98, .86), (.90, 1.0), (.78, 1.07), (.6, 1.11), (.4, 1.12), (.2, 1.12)]; v = []
    for s, y in rows:
        w = ((ring - c) @ lee) / R * s; w01 = smoothstep(-1.0, .9, w); tall = h * (.34 + .90 * w01); q = c + (ring - c) * (1 + (s - 1) * (.35 + .9 * w01) if s > .96 else s)[:, None] if s > .96 else c + (ring - c) * s
        v += list(np.stack([q[:, 0], np.where(y < 0, y * h * w01 * 1.2 - .01, y * tall), q[:, 1]], 1))
    v.append((c[0], h * (.34 + .90 * float(smoothstep(-1.0, .9, 0.0))) * 1.12, c[1])); r = len(rows)
    f = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(r - 1) for i in range(m)] + [((r - 1) * m + i, (r - 1) * m + (i + 1) % m, r * m) for i in range(m)]
    g = Geo(v, f, []); g = g if normals(g)[-1][1] > 0 else g.flip(); return push(g, (fbm(g.v, 1.7, 2, seed) * .055 + fbm(g.v, 5, 2, seed) * .010) * smoothstep(-.5, .6, g.v[:, 1] / h)) if d else g


def slab(st, k):
    """Pressed-up sea ice for the skyline of the planet: thick plates in layers, leaning on each other over rubble."""
    big = [(-1.05, -.62), (-.30, -.86), (.62, -.74), (1.08, -.10), (.72, .58), (-.12, .80), (-.92, .46)]; mid = [(-.66, -.44), (.10, -.62), (.70, -.30), (.58, .36), (-.06, .56), (-.70, .22)]; tall = [(-.66, -.70), (-.34, -1.16), (.10, -.84), (.46, -.98), (.80, -.22), (.52, .30), (.64, .98), (-.42, 1.0), (-.78, .16)]; low = [(-.46, -.34), (.12, -.48), (.52, -.10), (.28, .40), (-.40, .30)]
    P = [[(big, .50, (0, .58, -.10), (32, -10, 7), 1, .80, (-.02, -.10)), (mid, .40, (.62, .20, .66), (-20, 30, -14), 2, .72, (.06, 0)), (low, .42, (-.80, .16, .56), (24, 14, 18), 3, .8, (0, 0))],
         [(tall, .46, (-.14, .76, -.06), (72, 12, 9), 4, .72, (.05, .12)), (mid, .44, (.52, .42, .10), (56, -36, -24), 5, .74, (-.04, .06)), (low, .40, (-.62, .12, .52), (18, 40, -16), 6, .8, (0, 0))],
         [(big, .34, (-.05, .10, 0), (6, 4, -5), 7, .78, (.06, -.04)), (mid, .32, (.26, .38, -.16), (-10, 26, 9), 8, .76, (0, .04))]][k]; q = np.random.RandomState(300 + k)
    def far(g, mat, off, dens, hard=25):          # the light version for slow devices, painted from the same detailed form
        st.model(f"slab{k}far", st.place[f"slab{k}"]); st.lo(no_floor(cut(g, [((0, -.12, 0), (0, -1, 0))]) if g.v[:, 1].min() < -.12 else g), mat, cage=.13, dens=dens, hard=hard); st.los[-1].aside = np.array(off, float) * ("bake" in DO); st.model(f"slab{k}", st.place[f"slab{k}"])
    def few(rings, i):
        pick = [rings[0], rings[-3], rings[-1]] if i < 2 else [rings[0], rings[-1]]; n = len(pick[0][1]); g = Geo([(a[0], y, a[1]) for y, r in pick for a in r], [(j * n + a, j * n + (a + 1) % n, (j + 1) * n + (a + 1) % n, (j + 1) * n + a) for j in range(len(pick) - 1) for a in range(n)] + [tuple(range(n)), tuple(range((len(pick) - 1) * n, len(pick) * n))[::-1]]); vol = sum(np.dot(g.v[p[0]], np.cross(g.v[p[a]], g.v[p[a + 1]])) for p in g.f for a in range(1, len(p) - 1)); return g if vol > 0 else g.flip()
    for i, (o, th, at, (rx, ry, rz), seed, top, shift) in enumerate(P):
        place = lambda g: g.rot("x", rx).rot("z", rz).rot("y", ry).move(*at); lo, fine, rings = floe(o, th, seed, top, shift, .66 if seed == 4 else 0); first = len(st.his), len(st.los); under = lambda g: cut(g, [((0, -.16, 0), (0, -1, 0))]) if g.v[:, 1].min() < -.16 else g
        axis = place(Geo([(0, 0, 0), (0, 1, 0)], [])).v; name = f"sea{k}{i}"; sea_ice(name, axis[1] - axis[0], axis[0], th, seed); st.hi(place(fine()), name, hard=60); st.hi(place(crushed(rings, seed, q)), "crumbs", hard=30)
        g = under(place(lo)); st.lo(no_floor(g), name, cage=.075, dens=[1.05, .80, .70][i], hard=25); alone(st, (0, 60 + 4 * i, 0), *first); far(place(few(rings, i)), name, (0, 60 + 4 * i, 0), .42)
        if rx < 45 and i < 2:
            crown = rings[-1][1]; snow = lambda d: place(packed(crown * [.90, .86] + [.03, .07], .13 if i == 0 else .09, d, seed, (.25, 1) if rx > 0 else (.3, -1)).move(0, th / 2 + .012, 0)); st.both(snow, "snow", cage=.07, dens=.6); alone(st, (0, 80 + 4 * i, 0), len(st.his) - 1, len(st.los) - 1)
            if i == 0: m = len(crown); edge = [crown.mean(0) + (crown - crown.mean(0)) * k * [.90, .86] + [.03, .07] for k in (1.03, .80)]; lid = [(a[0], y, a[1]) for a_, y in zip(edge, (.01, .13)) for a in a_]; cap = Geo(lid, [(a, (a + 1) % m, m + (a + 1) % m, m + a) for a in range(m)] + [tuple(range(m, 2 * m))]); cap = cap if normals(cap)[m][1] > 0 else cap.flip(); far(place(cap.move(0, th / 2, 0)), "snow", (0, 80, 0), .30, 180)
        if rx > 45:          # a cornice on the upper rim of a standing plate
            ring = rings[-3][1]; up = place(Geo([(a[0], 0, a[1]) for a in ring], [])).v; best = int(np.argmax(up[:, 1])); n = len(up); a, b, c = up[(best - 1) % n], up[best], up[(best + 1) % n]; steep = lambda e: min(.92, .34 / max(.2, float(b[1] - e[1]))); ka, kc = steep(a), steep(c); line = np.array([b + (a - b) * ka, b + (a - b) * ka * .5, b, b + (c - b) * kc * .5, b + (c - b) * kc]) + [0, -.01, .02]
            st.both(lambda d: sweep(spline(line, HI(d, 60, 5)), np.interp(np.linspace(0, 1, HI(d, 60, 5)), [0, .3, .55, .8, 1], [.03, .10, .115, .09, .03]) * (.9 if i else 1.15), HI(d, 30, 5), up=(0, 0, 1), caps=False).warp(lambda v: v), "snow", cage=.06, dens=.7); alone(st, (0, 90 + 4 * i, 0), len(st.his) - 1, len(st.los) - 1); far(sweep(line[[0, 2, 4]], np.array([.05, .11, .05]) * (.9 if i else 1.1), 4, up=(0, 0, 1), caps=False), "snow", (0, 90 + 4 * i, 0), .30, 180)
    spots = [[(-.30, 1.02, .15), (.16, .98, .20), (-1.15, .10, .15), (1.12, -.10, .18), (.78, 1.16, .11)], [(.02, .74, .19), (.42, .86, .13), (-1.0, .16, .14), (1.05, .42, .17), (-.24, .98, .11)], [(.98, .52, .15), (-.62, .84, .16), (.30, .92, .11)]][k]; first = len(st.his), len(st.los)
    for i, (x, z, r) in enumerate(spots):          # rubble
        g = cut(box(2 * r, 1.5 * r, 1.7 * r), [(unit(n) * r * u, unit(n)) for n, u in ((q.normal(size=3), q.uniform(.62, .8)) for _ in range(4))]).rot("x", q.uniform(-30, 30)).rot("y", q.uniform(0, 360)).move(x, r * .35, z); st.hi(icy(g, 400 + 10 * k + i, .03, .8), "rubble", hard=60); st.lo(no_floor(g), "rubble", cage=.03, dens=.6, hard=25)
    alone(st, (0, 100, 0), *first)
    mound(st, [.62, .60, .45][k], [.13, .20, .09][k], 70 + k, [(0, .62), (-.05, .34), (.55, .50)][k], 1.35)


def sea_ice(name, axis, centre, thick, seed):
    """Thick ice: nearly black blue in the middle of a plate, turquoise toward every break, white where it is crushed.
    The dark part of the paint tells the shader how thick the ice is (see `ICE` in src/scene/models.ts)."""
    s = mats.Surface(name, glass=1.0); s.soft = .58; r = np.random.RandomState(900 + seed); along = lambda v, o=0.0: s.sub(s.add(s.add(s.mul(s.axis(0), float(v[0])), s.mul(s.axis(1), float(v[1]))), s.mul(s.axis(2), float(v[2]))), float(np.dot(v, centre)) + o)
    y = along(axis); rough = s.noise(4.5, 5); wide, mid, near = s.edge(.26), s.edge(.10), s.edge(.030); cloud = s.noise(1.3, 3, warp=.8)
    c = s.mix(s.ramp(cloud, .32, .70), "#05203a", "#0b4766"); c = s.mix(s.mul(wide, .75), c, "#1a7d98"); c = s.mix(s.mul(mid, .80), c, "#5cc6cf")
    band = s.math("SINE", s.add(s.mul(y, 46 / max(thick, .3) * .5), s.mul(s.noise(1.6, 2), 7))); side = s.inv(s.ramp(s.math("ABSOLUTE", s.add(s.add(s.mul(s.normal(0), float(axis[0])), s.mul(s.normal(1), float(axis[1]))), s.mul(s.normal(2), float(axis[2])))), .55, .85))
    c = s.mix(s.mul(s.mul(s.ramp(band, .45, .95), side), .62), c, "#a8e4e6"); c = s.mix(s.mul(s.mul(s.ramp(band, -.55, -.95), side), .45), c, "#0a3d5c")
    x = unit(np.cross(axis, [.2, .3, 1])); z = np.cross(x, axis)
    for i in range(3 if seed == 4 else 2):          # one or two long cracks that go through the plate, each with a milky veil on one side
        a = r.uniform(0, TAU); v = x * math.cos(a) + z * math.sin(a) + np.array(axis) * r.uniform(-.5, .5); d = s.add(along(v, r.uniform(-.30, .30)), s.mul(s.sub(s.noise(1.8, 4), .5), .55)); line = s.ramp(s.math("ABSOLUTE", d), .036, .010); veil = s.mul(s.ramp(d, .30, .0), s.math("GREATER_THAN", d, 0.0)); keep = s.ramp(s.noise(1.5, 1), .40, .52) if i else 1.0
        c = s.mix(s.mul(s.mul(veil, keep), .60), c, "#8fd8de"); c = s.mix(s.mul(s.mul(line, keep), .95), c, "#f2fdff")
    where = s.ramp(s.noise(2.1, 2), .54, .66); drops = s.mul(s.big(s.ramp(s.cells(9), .30, .20), s.ramp(s.cells(19), .28, .16)), where); c = s.mix(s.mul(drops, .85), c, "#d4f4f8")
    crush = s.mul(s.ramp(s.add(s.mul(near, .75), s.mul(rough, .75)), .72, .92), 1.0); c = s.mix(crush, c, "#f4fdff"); up = s.mul(s.ramp(s.normal(1), .50, .78), s.ramp(s.add(s.mul(s.noise(3.4, 4), 1.0), s.mul(s.inv(s.cavity(.16)), .5)), .44, .56)); c = s.mix(up, c, "#fbf8f2")
    return s.finish(c, s.add(.27, s.big(s.mul(crush, .5), s.mul(up, .7))), s.add(rough, s.mul(band, .1)), .12, .02)


def blanket(outline, h, d, seed):
    """A flat pillow of snow with a round edge."""
    o = np.array(outline, float); c = o.mean(0); n = len(o); k = HI(d, 14, 1); ring = np.concatenate([np.linspace(o[i], o[(i + 1) % n], k, endpoint=False) for i in range(n)]) if d else o
    if d:
        for _ in range(9): ring = (np.roll(ring, 1, 0) + ring * 2 + np.roll(ring, -1, 0)) / 4
        a = np.arctan2(ring[:, 0], ring[:, 1]); ring = c + (ring - c) * (1.02 + .035 * np.sin(a * 5 + seed) + .025 * np.sin(a * 9 + seed * 2))[:, None]
    m = len(ring); rows = [(1, -.02), (1.0, h * .45), (.90, h)] if not d else [(1, -.02), (1.02, h * .2), (1.02, h * .5), (.99, h * .78), (.94, h * .95), (.86, h * 1.03), (.7, h * 1.08), (.5, h * 1.1), (.3, h * 1.1), (.1, h * 1.1)]
    v = [(*(c + (p - c) * s)[:1], y, (c + (p - c) * s)[1]) for s, y in rows for p in ring] + [(c[0], rows[-1][1] * 1.02, c[1])]
    f = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(len(rows) - 1) for i in range(m)] + [((len(rows) - 1) * m + i, (len(rows) - 1) * m + (i + 1) % m, len(rows) * m) for i in range(m)]
    g = Geo(v, f); up = normals(g)[-1][1] > 0; g = g if up else g.flip(); return push(g, fbm(g.v, 3, 3, seed) * .010) if d else g


def drift(st):
    """One calm wave of snow: a long slope on the side of the wind, a sharp crest, a hollow behind it."""
    def form(d):
        n, m = HI(d, 130, 11), HI(d, 90, 7); v = []
        us = np.linspace(-1, 1, n + 1); ws = np.linspace(0, 1, m + 1) if d else np.array([0, .22, .45, .60, .68, .82, 1.0])
        if not d: m = len(ws) - 1
        for u in us:
            H = .52 * (1 - u * u) ** 1.7 * (1 + .22 * math.sin(u * 3 + .6)); c = .16 * math.sin(u * 2.2 + .4); W = .30 + .72 * (1 - u * u) ** .6
            for w in ws:
                h = (w / .60) ** 1.7 if w <= .60 else (1 - smoothstep(.0, 1.0, (w - .60) / .40) ** .62); v.append((u * 1.25, -.10 + (H + .10) * float(h) if 0 < w < 1 else -.12, c + (w - .60) * W * 1.25))
        r = m + 1; f = [(i * r + j, i * r + j + 1, (i + 1) * r + j + 1, (i + 1) * r + j) for i in range(n) for j in range(m)]
        g = Geo(v, f, []); g = g if normals(g)[:, 1].mean() > 0 else g.flip()
        return push(g, np.sin((g.v[:, 2] + .25 * np.sin(g.v[:, 0] * 2.4)) * 42) * .0035 * smoothstep(.0, .3, g.v[:, 1]) + fbm(g.v, 3, 2, 3) * .008) if d else g
    st.both(form, "snow", cage=.04, dens=.7)


# ------------------------------------------------------------------ wood

def bar(st, a, b, w, t, mat, side=False, dens=.8, cage=.02, bev=.012):
    """A beam from a to b: hewn in the detailed form, a plain box in the light form."""
    st.hi(_beam(a, b, w, t, side=side, bev=bev, wob=.004), mat); a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); y = (b - a) / L
    n = np.array([1., 0, 0]) if side or abs(y[2]) > .95 else np.array([0, 0, 1.]); n = unit(n - y * n.dot(y)); x = np.cross(y, n); g = box(w, L, t); st.lo(Geo((a + b) / 2 + g.v[:, :1] * x + g.v[:, 1:2] * y + g.v[:, 2:] * n, g.f), mat, cage=cage, dens=dens)


def sledge(st):
    """Front is +z. The deck is at y = 0.40 and stays empty."""
    for s in (-1, 1):
        x = s * .36; line = [(x, -.02, -.98), (x, .0, -.4), (x, .0, .45), (x, .06, .86), (x, .28, 1.12), (x, .46, 1.08), (x, .47, .96)]
        st.both(lambda d: sweep(spline(line, HI(d, 80, 11)), .040, HI(d, 24, 4), up=(1, 0, 0), shape=lambda a: 1.0 if not d else 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** .7), "sledwood", cage=.025, dens=.8)
        st.hi(sweep(spline([(x, y - .045, z) for x, y, z in line[:5]], 60), .014, 10, up=(1, 0, 0)), "iron")
        for z in (-.70, 0, .62): bar(st, (x, .02, z), (x * .96, .36, z), .06, .05, "sledwood", dens=.6)
        rail = lambda d: sweep(spline([(s * .43, .52, -.98), (s * .43, .53, 0), (s * .42, .52, .80), (s * .36, .46, 1.0)], HI(d, 50, 4)), .024, HI(d, 18, 4), up=(1, 0, 0)); st.both(rail, "sledwood", cage=.02, dens=.7)
        for z in (-.92, -.3, .3, .78): st.hi(_beam((s * .40, .34, z), (s * .43, .53, z), .035, .03), "sledwood")
        for z in (-.92, .78): bar(st, (s * .40, .34, z), (s * .43, .53, z), .035, .03, "sledwood", dens=.5)
    for z in (-.70, 0, .62): bar(st, (-.44, .33, z), (.44, .33, z), .055, .06, "sledwood", dens=.6)
    for i, x in enumerate(np.linspace(-.36, .36, 6)): st.hi(_beam((x, .385, -1.0 + rnd.uniform(-.02, .02)), (x, .385, .84 + rnd.uniform(-.02, .02)), .035, .115, side=True), "deckwood")
    st.lo(box(.84, .035, 1.84).move(0, .385, -.08), "deckwood", cage=.02, dens=.9)
    st.hi(join(*[ball(.014, 10, 5, .6).move(x, .405, z) for x in np.linspace(-.36, .36, 6) for z in (-.70, 0, .62)]), "iron")
    st.both(lambda d: sweep(spline([(-.36, .30, 1.13), (-.20, .16, 1.42), (0, .10, 1.56), (.20, .16, 1.42), (.36, .30, 1.13)], HI(d, 60, 7)), .014, HI(d, 12, 3), caps=False), "rope", cage=.012, dens=.6)


# ------------------------------------------------------------------ building with logs and snow

def cover(f, nu, nt, h, d, seed=0, lump=.018, corners=True):
    """A blanket of snow on a surface(u, t): a calm top and a round lip all around. Open below, because something always lies there."""
    f = outward(f); U, T = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nt + 1)); u, t = U.ravel(), T.ravel(); m = nu + 1
    n = frames(f, np.clip(u, .004, .996), np.clip(t, .004, .996))[3]; b = f(u, t); v = [b + n * h]; ix = lambda r, i: r * m + i
    faces = [(ix(r, i), ix(r + 1, i), ix(r + 1, i + 1), ix(r, i + 1)) for r in range(nt) for i in range(nu)]
    loop = [ix(0, i) for i in range(nu)] + [ix(r, nu) for r in range(nt)] + [ix(nt, i) for i in range(nu, 0, -1)] + [ix(r, 0) for r in range(nt, 0, -1)]
    inner = [ix(1, min(max(i, 1), nu - 1)) for i in range(nu)] + [ix(min(max(r, 1), nt - 1), nu - 1) for r in range(nt)] + [ix(nt - 1, min(max(i, 1), nu - 1)) for i in range(nu, 0, -1)] + [ix(min(max(r, 1), nt - 1), 1) for r in range(nt, 0, -1)]
    o = b[loop] - b[inner]; o -= n[loop] * (o * n[loop]).sum(1)[:, None]; o /= np.linalg.norm(o, axis=1)[:, None]; k = len(loop); rows = [np.array(loop)]; at = len(b)
    for a in (np.radians([125]) if not d else np.linspace(0, math.pi, 10)[1:]):
        v.append(b[loop] + n[loop] * (h / 2 + math.cos(a) * h / 2) + o * math.sin(a) * h * .55); rows.append(np.arange(at, at + k)); at += k
    v = np.vstack(v); q = faces[0]; e = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]); faces = faces if e @ n[q[0]] > 0 else [w[::-1] for w in faces]
    side = [(rows[r][j], rows[r][(j + 1) % k], rows[r + 1][(j + 1) % k], rows[r + 1][j]) for r in range(len(rows) - 1) for j in range(k)]
    q = side[1]; e = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]); side = side if e @ (o[1] + n[loop[1]] * .3) > 0 else [w[::-1] for w in side]
    seams = [(rows[r][j], rows[r + 1][j]) for r in range(len(rows) - 1) for j in (0, nu, nu + nt, 2 * nu + nt)]
    g = Geo(v, faces + side, seams)
    return push(g, fbm(g.v, 1.7, 3, seed) * lump + noise(g.v, .9, seed + 5) * lump * 1.6) if d else g


def gable(points, length, sag=.05, along="z", flare=0.0):
    """A roof as one surface from the left eave over the ridge to the right eave. points: the line across."""
    line = spline(points, 200); s = np.linspace(0, 1, 200)
    def f(u, t):
        a, y, q = np.interp(t, s, line[:, 0]), np.interp(t, s, line[:, 1]), 2 * u - 1; y = y - sag * (1 - q * q) + flare * np.abs(q) ** 3; b = q * length / 2
        return np.stack([a, y, b] if along == "z" else [b, y, -a], 1)
    return f


def under(g, cells):
    """A roof sheet without its outer skin, which lies under the snow."""
    return Geo(g.v, [q for i, q in enumerate(g.f) if i >= 2 * cells or i % 2], g.seams)


def roof(st, points, length, sag, snow, along="z", flare=0.0, nu=3, nt=6, seed=0, icicles=()):
    """Boards, turf and snow. Three layers that a child can count at the edge."""
    f = gable(points, length, sag, along, flare); short = outward(lambda u, t: f(.03 + .94 * u, .02 + .96 * t))
    st.both(lambda d: sheet(f, 30, 60, .085) if d else under(sheet(f, max(2, nu - 1), nt, .085), max(2, nu - 1) * nt), "turf", cage=.05, dens=.55)
    if True:          # grass blades along the open edges
        e = np.concatenate([np.stack([np.linspace(0, 1, 260), np.full(260, k)], 1) for k in (0., 1.)] + [np.stack([np.full(170, k), np.linspace(0, 1, 170)], 1) for k in (0., 1.)]); g = outward(f); P, x, y, n = frames(g, np.clip(e[:, 0], .004, .996), np.clip(e[:, 1], .004, .996)); P = g(e[:, 0], e[:, 1])
        c = P.mean(0); out = P - g(.5 + (e[:, 0] - .5) * .9, .5 + (e[:, 1] - .5) * .9); out = out / np.linalg.norm(out, axis=1)[:, None]; dirn = out * .5 + [0, -.8, 0] + rnd.normal(size=P.shape) * .22; dirn /= np.linalg.norm(dirn, axis=1)[:, None]; w = np.cross(dirn, out); w /= np.linalg.norm(w, axis=1)[:, None]
        blade = Geo([(-.5, 0, 0), (.5, 0, 0), (.25, .6, .2), (0, 1, .6), (-.25, .6, .2)], [(0, 1, 2, 3, 4)]); k = len(P); z = np.cross(w, dirn); s = np.stack([np.full(k, .034), rnd.uniform(.06, .13, k), np.full(k, .03)], 1)
        for q in (blade, blade.flip()): st.hi(stamp(q, P - n * rnd.uniform(0, .07, k)[:, None] + out * .004, w, dirn, z, s), "grass")
    st.both(lambda d: cover(short, HI(d, 90, nu), HI(d, 130, nt), snow, d, seed), "snow", cage=.12, dens=.55)
    if "bake" in DO: st.apart((0, 0, 30 + 6 * seed))          # so that the turf below never shows through
    for u, t, L in icicles:
        q = outward(f)(np.array([u]), np.array([t]))[0]; st.both(lambda d: sweep([(q[0], q[1] - .02, q[2]), (q[0] + .004, q[1] - L * .5, q[2]), (q[0], q[1] - L, q[2])], [.026, .017, .002], 12, caps=False) if d else Geo([(q[0] + .032 * math.sin(a), q[1] - .02, q[2] + .032 * math.cos(a)) for a in (0, 2.09, 4.19)] + [(q[0], q[1] - L, q[2])], [(1, 0, 3), (2, 1, 3), (0, 2, 3)]), "icicle", cage=.012, dens=.8)
    return f


def one_log(a, b, r, seed):
    """A log with long cracks and year rings on both ends."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); y = (b - a) / L; g = sweep([a + (b - a) * t for t in np.linspace(0, 1, 26)], r, 22, up=(0, 1, 0)); v = g.v - a; h = v @ y; c = v - h[:, None] * y; ang = np.arctan2(c @ np.cross(y, [0, 1, 0]), c[:, 1])
    g = push(g, noise(np.stack([ang * 3, h * 1.1, ang * 0 + seed], 1), 1.3, 2) * .007 - np.maximum(0, noise(np.stack([ang * 5, h * .7, ang * 0 + seed], 1), 1.2, 6) - .45) * .05); rings = []
    for p, s in ((a, -1), (b, 1)):
        d = lathe([(r * k, .010 + (.009 if i % 2 else 0)) for i, k in enumerate(np.linspace(1, 0, 13))] , 24); n = y * s; x = unit(np.cross([.1, 1, .2], n)); z = np.cross(x, n)
        w = Geo(p + d.v[:, :1] * x + d.v[:, 1:2] * n + d.v[:, 2:] * z, d.f); rings.append(w if normals(w)[-1] @ n > 0 else w.flip())
    return g, join(*rings)


def log_walls(st, W, D, y0, rows, rh, at=(0, 0), ends=.13, seed=0, dens=.9):
    """Four walls of round logs that cross at the corners. In the light form every row still bulges."""
    r = rh * .54; logs, caps = [], []
    for i in range(rows):
        y = y0 + rh * (i + .5)
        for s in (-1, 1):
            for a, b in (((-W / 2 - ends, y, s * D / 2), (W / 2 + ends, y, s * D / 2)), ((s * W / 2, y + rh * .5, -D / 2 - ends), (s * W / 2, y + rh * .5, D / 2 + ends))):
                q = one_log(a, b, r * rnd.uniform(.94, 1.04), seed + len(logs) * 1.7); logs.append(q[0].move(at[0], 0, at[1])); caps.append(q[1].move(at[0], 0, at[1]))
    st.hi(join(*logs), "logs"); st.hi(join(*caps), "logend"); st.hi(box(W * .98, rows * rh + .1, D * .98).move(at[0], y0 + rows * rh / 2 + .05, at[1]), "moss")
    v, f = [], []
    for j in range(rows * 2 + 1):
        o = (-.012 if j % 2 == 0 else r * .96); y = y0 + rh * j / 2; v += [(sx * (W / 2 + o), y, sz * (D / 2 + o)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    n = rows * 2; f = [(j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i) for j in range(n) for i in range(4)]
    st.lo(Geo(v, f, [(j * 4 + i, j * 4 + 4 + i) for j in range(n) for i in range(4)]).move(at[0], 0, at[1]), "logs", cage=.045, dens=dens)
    for sx in (-1, 1):          # the crossing ends as one post per corner and direction
        for sz in (-1, 1):
            for c, (w, t) in (((sx * (W / 2 + ends * .5 + .03), sz * D / 2), (ends + .06, r * 1.7)), ((sx * W / 2, sz * (D / 2 + ends * .5 + .03)), (r * 1.7, ends + .06))):
                g = box(w, rows * rh, t); hide = (0, 1) if t < w else (4, 5); s = sx if t < w else sz; g.f = [q for i, q in enumerate(g.f) if i not in (2, 3) and i != (hide[0] if s > 0 else hide[1])]; g = g.move(c[0] + at[0], y0 + rows * rh / 2 + .02, c[1] + at[1]); st.lo(g, "logs", cage=.045, dens=dens * .7)


def ribbon(path, width, depth, d, wave=0.0):
    """A carved board along a line in the plane (x, y)."""
    p = np.array(path, float); n = len(p); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; o = np.stack([-t[:, 1], t[:, 0]], 1); w = np.full(n, width) if np.isscalar(width) else np.array(width); s = np.linspace(0, 1, n)
    low = w * (.5 + (wave * np.abs(np.sin(s * math.pi * 11)) if d else wave * .6)); a, b = p + o * (w * .5)[:, None], p - o * low[:, None]
    v = [(*q, z) for z in (depth / 2, -depth / 2) for e in (a, b) for q in e]; f = []
    for i in range(n - 1): f += [(i, i + 1, n + i + 1, n + i), (2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1), (i, 2 * n + i, 2 * n + i + 1, i + 1), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i)]
    if not d: f = [q for i, q in enumerate(f) if i % 4 != 1]          # the back lies against the roof
    f += [(0, n, 3 * n, 2 * n), (n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1)]; g = Geo(v, f, [])
    return g if normals(g)[n // 2][2] > 0 else g.flip()


def horns(st, points, z, horn=.34, width=.13):
    """Two boards that follow the gable and cross above the ridge, with a curl at each end."""
    line = spline(points, 160); mid = int(np.argmax(line[:, 1])); top = line[mid]
    for s in (1, -1):
        half = line[: mid + 1] if s > 0 else line[mid:][::-1]; e = unit(half[-1] - half[-14]); tip = top + e * horn; curl = [tip + np.array([-s * .02, .09]), tip + np.array([-s * .085, .10])]
        run = np.vstack([half + [0, .055], [top + [0, .055] + e * horn * .5, tip], curl]); path = lambda d: resample(run, HI(d, 200, 7)); k = lambda d: np.interp(np.linspace(0, 1, HI(d, 200, 7)), [0, .72, .9, 1], [width, width, width * .8, width * .42])
        st.both(lambda d: (lambda g: bevel(g, .006, 1, 60) if d else g)(ribbon(path(d), k(d), .045, d, .32)).move(0, 0, z + s * .012), "carve", cage=.03, dens=.75)
        st.hi(join(*[(lambda q: lathe([(0, .008), (.016, .006), (.022, 0)], 14).rot("x", 90).move(q[0], q[1], z + s * .012 + .0225))(resample(run, 24)[i]) for i in range(1, 18)]), "paint")


def ring_lo(outline, width, out, inn):
    """The light form of a frame: outer wall and front."""
    g = frame_ring(outline, width, out, inn, False); n = len(outline); return Geo(g.v[: 3 * n], g.f[: 2 * n], [e for e in g.seams if max(e) < 3 * n])


def porthole(st, put, r, bars=True):
    """A round window with a deep wooden ring."""
    a = lambda d: [(r * math.cos(t), r * math.sin(t)) for t in np.arange(HI(d, 48, 8)) / HI(d, 48, 8) * TAU]
    st.both(lambda d: put(frame_ring(a(d), .055, .065, -.05, d, .012) if d else ring_lo(a(d), .055, .065, .0)), "carve", cage=.02, dens=1.1); st.hi(put(prism(a(True), .01).move(0, 0, .018)), "pane"); st.lo(put(_flat(a(False), .024)), "pane", cage=.02, dens=1.5)
    if bars: st.hi(put(join(*[bevel(box(*s, .025), .004, 2).move(0, 0, .026) for s in ((.018, 2 * r), (2 * r, .018))])), "carve")


def square_window(st, put, w, h):
    o = rect(w, h); st.both(lambda d: put(frame_ring(o, .05, .06, -.05, d) if d else ring_lo(o, .05, .06, .0)), "carve", cage=.02, dens=1.1); st.hi(put(prism(o, .01).move(0, h * 0, .020)), "pane"); st.lo(put(_flat(o, .026)), "pane", cage=.02, dens=1.4)
    st.hi(put(join(bevel(box(.018, h, .025), .004, 2).move(0, h / 2, .028), bevel(box(w, .018, .025), .004, 2).move(0, h * .5, .028))), "carve")
    st.both(lambda d: put(blanket([(-w * .62, .0), (w * .62, .0), (w * .60, .10), (-w * .60, .10)], .045, d, 3).move(0, -.03, .02) if d else Geo([(-w * .63, -.03, .13), (w * .63, -.03, .13), (w * .6, .015, .11), (-w * .6, .015, .11), (w * .6, .015, .02), (-w * .6, .015, .02)], [(0, 1, 2, 3), (3, 2, 4, 5)])), "snow", cage=.03, dens=.5)


def plank_door(st, put, w, h, mat="doorteal"):
    st.both(lambda d: put(frame_ring(arch(w, h, 24), .06, .075, -.05, d, .012) if d else ring_lo(arch(w, h, 5), .06, .075, .0)), "carve", cage=.025, dens=1.0); n = 5; out = []; top = lambda x: h - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - x * x))
    for k in range(n): x0, x1 = -w / 2 + w * k / n + .003, -w / 2 + w * (k + 1) / n - .003; out.append(bevel(prism([(x0, 0), (x1, 0), (x1, top(x1)), ((x0 + x1) / 2, top((x0 + x1) / 2)), (x0, top(x0))], .03), .006, 2, 50).move(0, 0, .02 + .004 * rnd.rand()))
    st.hi(put(join(*out)), mat); st.lo(put(_flat(arch(w, h, 5), .036)), mat, cage=.04, dens=1.1)
    st.hi(put(join(*[bevel(box(w * .72, .035, .012), .004, 2).move(-w * .11, h * y, .043) for y in (.2, .66)], ball(.024, 16, 8).move(w * .32, h * .44, .060))), "iron")


def boards(st, outline, z, depth, mat="planks", dens=.7, n=11):
    """A wall of upright boards inside an outline, front and back."""
    o = np.array(outline, float); x0, x1 = o[:, 0].min(), o[:, 0].max(); g = prism(o, depth); parts = []; w = (x1 - x0) / n
    for k in range(n):
        a, b = x0 + w * k + .003, x0 + w * (k + 1) - .003; parts.append(bevel(cut(g, [((a, 0, 0), (-1, 0, 0)), ((b, 0, 0), (1, 0, 0))]), .008, 2, 50).move(0, 0, rnd.uniform(-.006, .006)))
    st.hi(join(*parts).move(0, 0, z), mat); st.lo(no_floor(g).move(0, 0, z), mat, cage=.03, dens=dens)


def smoke_hood(st, x, z, y0, y1, w=.30):
    """A hood of boards that lets the smoke out, with its own small roof of snow. Warm light inside."""
    form = lambda d: (lambda g: bevel(g, .012, 2) if d else no_floor(g))(Geo([(sx * w * k, y, sz * w * k) for y, k in ((y0, .72), (y1, .46)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4, 5, 6, 7), (3, 2, 1, 0)], [])).move(x, 0, z); form = (lambda old: lambda d: old(d) if d else Geo(old(False).v, old(False).f[:4]))(form); st.both(form, "planks", cage=.03, dens=.7)
    st.hi(join(*[_beam((sx * w * .72, y0, sz * w * .72), (sx * w * .46, y1, sz * w * .46), .04, .04).move(x, 0, z) for sx in (-1, 1) for sz in (-1, 1)]), "carve")
    st.hi(join(*[_beam((x + sx * w * .36, y1 - .02, z + sz * w * .36), (x + sx * w * .36, y1 + .15, z + sz * w * .36), .05, .05) for sx in (-1, 1) for sz in (-1, 1)]), "carve"); st.hi(box(w * .62, .16, w * .62).move(x, y1 + .07, z), "ember"); g = box(w * .82, .17, w * .82); g.f = [q for i, q in enumerate(g.f) if i not in (2, 3)]; st.lo(g.move(x, y1 + .07, z), "carve", cage=.02, dens=.6)
    f = gable([(-w * .85, y1 + .08), (-w * .4, y1 + .18), (0, y1 + .25), (w * .4, y1 + .18), (w * .85, y1 + .08)], w * 1.9, .0); f2 = lambda u, t: f(u, t) + [x, 0, z]
    st.both(lambda d: sheet(f2, 10, 20, .04) if d else under(sheet(f2, 1, 2, .04), 2), "planks", cage=.03, dens=.5); st.both(lambda d: cover(f2, HI(d, 40, 2), HI(d, 60, 2), .085, d, 5), "snow", cage=.04, dens=.5)


def foot_snow(st, W, D, seed, h=.17, gap=None, out=.30, at=(0, 0), square=.55):
    """Snow blown against the walls. gap: (from, to) along the front, kept free for the door."""
    n = lambda d: HI(d, 220, 16)
    def form(d):
        k = n(d); a = np.arange(k) / k * TAU; se = lambda q, e: np.sign(q) * np.abs(q) ** e; x, z = se(np.sin(a), square), se(np.cos(a), square); lift = 1 + .45 * np.sin(a * 2 + seed) + .25 * np.sin(a * 5 + seed * 2)
        if gap: xx = x * W / 2; lift = lift * np.where(z > .5, 1 - .92 * smoothstep(gap[0] - .16, gap[0], xx) * smoothstep(gap[1] + .16, gap[1], xx), 1)
        rows = [(0, .95), (.45, .34), (1, -.55)] if not d else [(q, (1 - q) ** 1.7 - .55 * q ** 5) for q in np.linspace(0, 1, 18)]; v = []
        for q, y in rows: o = q * out * (.75 + .25 * lift); v += list(np.stack([x * (W / 2 + .0 + o) , h * lift * y if y > 0 else np.full(k, h * y * 1.3), z * (D / 2 + .0 + o)], 1))
        m = len(rows); g = Geo(v, [(j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k) for j in range(m - 1) for i in range(k)], [(j * k + k // 2, (j + 1) * k + k // 2) for j in range(m - 1)]); g = g if normals(g)[k][1] > 0 else g.flip()
        return (push(g, fbm(g.v, 3, 3, seed) * .010) if d else g).move(at[0], 0, at[1])
    st.both(form, "snow", cage=.10, dens=.45); alone(st, (0, 25 + seed % 7, 0), len(st.his) - 1, len(st.los) - 1)


# ------------------------------------------------------------------ three cabins

LINE = {}

def cabin_gable(st):
    """Cabin 0: broad and friendly, the gable looks at you, deep eaves on two posts."""
    W, D, E = 1.66, 1.30, 1.08; log_walls(st, W, D, -.12, 6, .20, (0, -.10), seed=1)
    line = [(-1.26, .82), (-.92, 1.10), (-.45, 1.62), (0, 2.18), (.45, 1.62), (.92, 1.10), (1.26, .82)]; g = [(-W / 2 - .06, E - .06), (W / 2 + .06, E - .06), (W / 2 + .03, 1.16), (0, 2.06), (-W / 2 - .03, 1.16)]
    front = len(st.los); boards(st, g, D / 2 - .10, .07); boards(st, g, -D / 2 - .10, .07)
    for p in st.los[front:]: p.stays = False
    gone = len(st.los); roof(st, line, D + 1.05, .06, .15, seed=2, icicles=[(.12, .004, .22), (.30, .004, .15), (.72, .004, .26), (.2, .996, .18), (.55, .996, .25), (.86, .996, .16)])
    horns(st, line, D / 2 + .55)
    for p in st.los[gone:]: p.stays = False
    up = lambda x, y, z=D / 2 - .10: (lambda q: q.move(x, y, z)); wall = D / 2 - .10 + .108
    for s in (-1, 1): bar(st, (s * .92, -.15, D / 2 + .30), (s * .92, 1.10, D / 2 + .30), .10, .10, "carve", dens=.6); bar(st, (s * .92, .72, D / 2 + .30), (s * .58, 1.10, D / 2 + .30), .06, .06, "carve", dens=.4)
    bar(st, (-1.02, 1.08, D / 2 + .30), (1.02, 1.08, D / 2 + .30), .11, .10, "carve", dens=.6)
    plank_door(st, up(-.30, .06, wall), .48, .86); square_window(st, up(.40, .36, wall), .36, .38)
    keep = len(st.los); porthole(st, up(0, 1.46, D / 2 - .06), .17)
    for p in st.los[keep:]: p.stays = False
    for s in (-1, 1): square_window(st, lambda q, s=s: q.rot("y", 90 * s).move(s * (W / 2 + .108), .40, -.12), .38, .36)
    square_window(st, lambda q: q.rot("y", 180).move(0, .40, -D / 2 - .208), .40, .36); gone = len(st.los); smoke_hood(st, .0, -.42, 1.98, 2.46)
    for p in st.los[gone:]: p.stays = False
    foot_snow(st, W + .1, D + .1, 1, gap=(-.62, .02), at=(0, -.10)); st.both(lambda d: soft_box(.62, .20, .40, .03, d, 4, .03, .01) .move(-.30, -.05, D / 2 + .16), "planks", cage=.03, dens=.6)


def cabin_store(st):
    """Cabin 1: the tall store house. It stands on legs, and the upper floor leans out over the lower one."""
    W, D = 1.02, .98
    for sx in (-1, 1):
        for sz in (-1, 1):
            st.both(lambda d: (soft_box(.24, .44, .24, .05, d, 3, .04, .03) if d else no_floor(box(.24, .44, .24))).move(sx * W * .44, .04, sz * D * .44), "stonefoot", cage=.03, dens=.6)
    st.both(lambda d: bevel(box(1.30, .09, 1.26), .015, HI(d, 2, 1) if d else 1) .move(0, .29, 0) if d else box(1.30, .09, 1.26).move(0, .29, 0), "carve", cage=.02, dens=.5)
    log_walls(st, W, D, .33, 4, .19, ends=.10, seed=60)
    up = len(st.los); U = 1.44; st.hi(join(*[_beam((-U / 2 + .02, 1.11 + .02 * k, z), (U / 2 - .02, 1.11 + .02 * k, z), .10, .10) for k, z in enumerate((-D * .72, D * .72))], *[_beam((x, 1.10, -D * .74), (x, 1.10, D * .74), .09, .09) for x in (-.6, 0, .6)]), "carve")
    st.lo(box(U, .11, 1.46).move(0, 1.12, 0), "carve", cage=.03, dens=.5); g = [(-U / 2, 1.16), (U / 2, 1.16), (U / 2 - .02, 1.78), (0, 2.72), (-U / 2 + .02, 1.78)]
    boards(st, g, 0, 1.34, dens=.85, n=13)
    for s in (-1, 1): st.hi(join(*[bevel(box(.04, .62, .095), .008, 2).move(s * (U / 2 + .004), 1.47, z) for z in np.linspace(-.61, .61, 13)]), "planks"); st.hi(join(*[_beam((s * (U / 2 - .02), 1.18, z), (s * (U / 2 - .02), 1.84, z), .09, .09) for z in (-.66, .66)]), "carve")
    line = [(-1.02, 1.50), (-.74, 1.80), (-.36, 2.32), (0, 2.86), (.36, 2.32), (.74, 1.80), (1.02, 1.50)]; roof(st, line, 1.92, .04, .14, seed=7, nu=3, icicles=[(.2, .004, .2), (.62, .004, .28), (.3, .996, .26), (.75, .996, .17)]); horns(st, line, .99, .30, .12)
    porthole(st, lambda q: q.move(0, 2.16, .675), .15); square_window(st, lambda q: q.move(0, 1.40, .675), .46, .36)
    for s in (-1, 1): square_window(st, lambda q, s=s: q.rot("y", 90 * s).move(s * (U / 2 + .02), 1.38, 0), .34, .34)
    for p in st.los[up + 1:]: p.stays = False
    plank_door(st, lambda q: q.move(0, .38, D / 2 + .105), .42, .70); square_window(st, lambda q: q.rot("y", 90).move(W / 2 + .105, .56, 0), .30, .30)
    for i in range(3): st.both(lambda d: (soft_box(.56, .09, .20, .015, d, 2, .04, .006) if d else no_floor(box(.56, .09, .20))).move(0, .24 - .11 * i, .74 + .17 * i), "planks", cage=.02, dens=.5)
    foot_snow(st, W + .25, D + .2, 4, .13, gap=(-.4, .4), out=.34)


def cabin_boat(st):
    """Cabin 2: long and low. The ridge bends like the keel of a boat, and the snow almost touches the ground."""
    W, D = 2.10, 1.10; log_walls(st, W, D, -.12, 4, .20, seed=90, ends=.10)
    line = [(-.94, .60), (-.68, .84), (-.34, 1.24), (0, 1.60), (.34, 1.24), (.68, .84), (.94, .60)]; first = len(st.los)
    for s in (-1, 1):
        g0 = len(st.his); l0 = len(st.los); boards(st, [(-D / 2 - .02, .66), (D / 2 + .02, .66), (D / 2, .84), (0, 1.60), (-D / 2, .84)], 0, .06, n=9)
        turn = lambda q, s=s: q.rot("y", 90 * s).move(s * (W / 2 + .02), 0, 0); a = st.his[g0]; st.his[g0] = (turn(a[0]), *a[1:]); st.los[l0].geo = turn(st.los[l0].geo); porthole(st, lambda q, s=s: turn(q.move(0, 1.00, .035)), .15)
    roof(st, line, W + .84, -.02, .15, along="x", flare=.30, nu=4, seed=11)
    for s in (-1, 1): k0, l0 = len(st.his), len(st.los); horns(st, [(x, y + .27) for x, y in line], 0, .24, .12); turn = lambda q, s=s: q.rot("y", 90 * s).move(s * (W / 2 + .38), 0, 0); st.his[k0:] = [(turn(a[0]), *a[1:]) for a in st.his[k0:]]; [setattr(p, "geo", turn(p.geo)) for p in st.los[l0:]]
    for p in st.los[first:]: p.stays = False
    # A small porch breaks through the long roof.
    wall = D / 2 + .50; boards(st, [(-.44, -.12), (.44, -.12), (.44, .92), (0, 1.36), (-.44, .92)], wall - .30, .60, n=8); pl = [(-.68, .80), (-.36, 1.08), (0, 1.47), (.36, 1.08), (.68, .80)]; plank_door(st, lambda q: q.move(0, .04, wall + .005), .46, .80)
    late = len(st.los); f = gable(pl, 1.10, .02); f2 = lambda u, t: f(u, t) + [0, 0, wall - .30]
    st.both(lambda d: sheet(f2, 16, 30, .06) if d else under(sheet(f2, 1, 4, .06), 4), "turf", cage=.04, dens=.5); st.both(lambda d: cover(f2, HI(d, 50, 2), HI(d, 70, 4), .11, d, 17), "snow", cage=.09, dens=.55); ("bake" in DO) and st.apart((0, 0, 24)); horns(st, pl, wall + .28, .20, .10)
    for p in st.los[late:]: p.stays = False
    for s in (-1, 1): square_window(st, lambda q, s=s: q.move(s * .78, .26, D / 2 + .105), .32, .26)
    late = len(st.los); smoke_hood(st, .66, 0, 1.52, 2.0, .26)
    for p in st.los[late:]: p.stays = False
    foot_snow(st, W + .1, D + .1, 8, .13, gap=(-.5, .5), out=.34)


CHAR = lambda st: (lambda p, q, w=.09: (st.hi(_beam(p, q, w, w), "char"), st.lo(_lo_beam(p, q, w), "char", cage=.02, dens=.5)))

def charred(st, k):
    """What the fire leaves: the log walls, black beams, ash inside. The snow is gone."""
    b = CHAR(st); W, D, h, z0 = [(1.66, 1.30, 1.10, -.10), (1.02, .98, 1.08, 0), (2.10, 1.10, .70, 0)][k]; low = [0, .34, 0][k]
    def room(d): w, e = W / 2 - .04, D / 2 - .04; v = [(sx * w, y, sz * e + z0) for y in (low + .05, h) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; return Geo(v, [((i + 1) % 4, i, 4 + i, 4 + (i + 1) % 4) for i in range(4)] + [(0, 1, 2, 3)], [])
    st.both(lambda d: _fine(room(d), .1) if d else room(d), "ash", cage=.02, dens=.4)
    if k == 0:
        for z in (.52, -.10, -.72): s = z == -.10; b((-.98, .98, z), (0, 2.08, z)); b((.98, .98, z), (.44, 1.60, z) if s else (0, 2.08, z))
        b((0, 2.08, -.78), (0, 2.04, .0)); b((-.92, 1.10, -.8), (-.92, 1.10, .95), .10); b((.92, 1.10, -.8), (.92, 1.10, .95), .10); b((.1, .1, .1), (.5, 1.3, -.4))
    if k == 1:
        for sx in (-1, 1):
            for sz in (-1, 1): t = 1.0 if sx * sz > 0 else .55; b((sx * .52, 1.10, sz * .52), (sx * .60, 1.10 + .75 * t, sz * .54), .10)
        b((-.60, 1.84, -.54), (-.56, 1.12, .4), .08); b((-.6, 1.84, -.5), (.0, 2.50, -.1), .08); b((.60, 1.84, .54), (.0, 2.50, -.1), .08); b((-.70, 1.14, .56), (.70, 1.14, .50), .10); b((-.70, 1.14, -.56), (.70, 1.14, -.50), .10); b((.0, .5, .1), (.3, 1.4, -.2), .07)
    if k == 2:
        for x in (-.90, -.35, .35, .90): s = x == .35; b((x, .62, -.62), (x, 1.46 + .1 * abs(x), 0)); b((x, .62, .62), (x, 1.05, .32) if s else (x, 1.46 + .1 * abs(x), 0))
        b((-1.0, 1.56, 0), (.40, 1.46, 0), .10); b((.2, .1, .2), (.7, .95, -.2))


# ------------------------------------------------------------------ the ice house and the lamp

def ice_house(st):
    """Cut blocks in seven rising rows, a short tunnel, a wooden door. The lamp inside shines through the wall."""
    R, Y = 1.12, 1.26; e = 1.12; prof = lambda t: (R * math.cos(t) ** (1 / e), Y * math.sin(t)); rows = 6; T = np.linspace(-.02, 1.33, rows + 1); q = np.random.RandomState(4); blocks = []
    for r in range(rows):
        n = max(5, int(round(15 * math.cos((T[r] + T[r + 1]) / 2) ** .8))); off = q.uniform(0, 1)
        for i in range(n):
            a0, a1 = (i + off) / n * TAU, (i + 1 + off) / n * TAU; tilt = .02 * q.uniform(-1, 1); v = []
            for k in (-.10, .02 + q.uniform(-.018, .022)):
                for t, a in ((T[r] + tilt, a0), (T[r] - tilt, a1), (T[r + 1] - tilt, a1), (T[r + 1] + tilt, a0)):
                    rr, y = prof(t); no = unit((math.cos(t) * Y, math.sin(t) * R, 0)); v.append(((rr + no[0] * k) * math.sin(a), y + no[1] * k, (rr + no[0] * k) * math.cos(a)))
            g = Geo(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); c = g.v.mean(0); g = Geo(c + (g.v - c) * .955, g.f)
            if abs(c[0]) < .44 and c[1] < .80 and c[2] > 0: continue
            g = push(_fine(bevel(g, .022, 2, 30), .09), lambda v: fbm(v, 3, 3, r) * .012); blocks.append(g if np.dot(normals(g)[np.argmax(np.linalg.norm(g.v, axis=1))], c) > 0 else g.flip())
    st.hi(join(*blocks), "icewall"); core = lambda n, m, o: lathe([(prof(t)[0] + o, prof(t)[1] + o * math.sin(t)) for t in np.linspace(-.12, 1.45, m)] + [(0, Y + o)], n, start=180)
    st.hi(core(80, 30, -.020), "seam"); st.lo(core(14, 6, .018), "icewall", cage=.06, dens=.95)
    # The tunnel: an arch of blocks, open to the front, with the door set back.
    r0, r1, z0, z1, K = .36, .50, .82, 1.46, 1.66; arcs = np.linspace(-.12, math.pi + .12, 8); parts = []
    for j in range(2):
        for i in range(7):
            a, b = arcs[i], arcs[i + 1]; za, zb = z0 + (z1 - z0) * j / 2, z0 + (z1 - z0) * (j + 1) / 2; o = q.uniform(-.012, .016); v = [(math.cos(t) * r, math.sin(t) * r * K + .02, z) for z in (za, zb) for r, t in ((r0, a), (r1 + o, a), (r1 + o, b), (r0, b))]
            g = Geo(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); c = g.v.mean(0); g = bevel(Geo(c + (g.v - c) * .955, g.f), .02, 2, 30); parts.append(push(_fine(g, .08), lambda v: fbm(v, 3, 3, 9) * .010))
    parts = [g if sum(np.dot(g.v[f[0]] - g.v.mean(0), np.cross(g.v[f[1]] - g.v[f[0]], g.v[f[2]] - g.v[f[0]])) for f in g.f) > 0 else g.flip() for g in parts]; st.hi(join(*parts), "icewall")
    def tube(ra, rb, n, za, zb):
        t = np.linspace(-.12, math.pi + .12, n + 1); L = [[(math.cos(a) * r, math.sin(a) * r * K + .02, z) for a in t] for r, z in ((rb, za), (rb, zb), (ra, zb), (ra, za))]; v = sum(L, []); m = n + 1
        g = Geo(v, [(k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i) for k in range(3) for i in range(n)], [(m + i, m + i + 1) for i in range(n)] + [(2 * m + i, 2 * m + i + 1) for i in range(n)]); return g if normals(g)[m + n // 2][1] > 0 else g.flip()
    st.hi(tube(r0 + .02, r1 - .02, 40, z0, z1 - .02), "seam"); st.lo(tube(r0, r1 + .005, 8, z0 - .02, z1), "icewall", cage=.045, dens=.9)
    plank_door(st, lambda g: g.move(0, -.06, 1.12), .52, .60); st.hi(prism(arch(.72, .66, 20), .02).move(0, -.04, 1.09), "seam"); st.lo(_flat(arch(.72, .66, 6), 0).move(0, -.04, 1.10), "seam", cage=.02, dens=.3)
    st.both(lambda d: (lambda g: g.warp(lambda v: v * [1, 1, 1] + [0, .03, 0]))(cover(lambda u, t: (lambda a, r: np.stack([np.sin(a) * r, Y * np.sqrt(np.clip(1 - (r / R) ** 2, 0, 1)) + .01, np.cos(a) * r], 1))(u * TAU * .9999, .02 + t * (.52 + .09 * np.sin(u * TAU * 3))), HI(d, 90, 9), HI(d, 40, 2), .07, d, 3)), "snow", cage=.05, dens=.55)
    st.both(lambda d: cover(lambda u, t: np.stack([math.sin(1) * 0 + np.sin((u - .5) * 1.7) * .53, np.cos((u - .5) * 1.7) * .51 * K + .02, z0 + .12 + t * .50], 1), HI(d, 60, 4), HI(d, 40, 1), .07, d, 6), "snow", cage=.04, dens=.55)
    foot_snow(st, 2.16, 2.16, 3, .14, gap=(-.46, .46), out=.30, square=1.0)
    st.both(lambda d: sweep(spline([(.30, 1.05, -.22), (.30, 1.44, -.22)], HI(d, 20, 2)), .06, HI(d, 24, 6)), "iron", cage=.02, dens=.5); st.both(lambda d: mound_cap(.10, .06, d).move(.30, 1.43, -.22), "snow", cage=.02, dens=.5)


def mound_cap(r, h, d):
    n, m = HI(d, 40, 7), HI(d, 14, 2); return lathe([(r * math.cos(t) ** .6 if t < math.pi / 2 - .01 else 0, h * math.sin(t)) for t in np.linspace(0, math.pi / 2, m + 1)], n)


def ice_lamp(st):
    """A lantern of ice blocks on a sawn log. 1.25 m tall."""
    st.both(lambda d: (lambda g: push(g, noise(np.stack([np.arctan2(g.v[:, 0], g.v[:, 2]) * 3, g.v[:, 1] * 1.4, g.v[:, 0] * 0], 1), 1.4, 3) * .010) if d else g)(lathe([(.21, -.16), (.18, .0), (.165, .40), (.0, .41)] if not d else [*spline([(.21, -.16), (.18, .0), (.165, .39)], 30), (.150, .41), (0, .41)], HI(d, 60, 9))), "logs", cage=.03, dens=.7)
    st.both(lambda d: mound_cap(.24, .10, d).move(0, .38, 0), "snow", cage=.05, dens=.6); alone(st, (0, 30, 0), len(st.his) - 1, len(st.los) - 1); q = np.random.RandomState(8); hi, lo = [], []
    for i in range(6):
        g = box(.155, .50 + .07 * q.uniform(-1, 1), .075).rot("x", -7).move(0, .74, .165).rot("y", 60 * i + q.uniform(-4, 4)); hi.append(icy(g, 200 + i, .035, .5)); lo.append(no_floor(g))
    st.hi(join(*hi), "lampice", hard=60); st.lo(join(*lo), "lampice", cage=.025, dens=1.0, hard=22)
    st.both(lambda d: lathe([(.0, .50), (.10, .50), (.115, .74), (.07, .93), (0, .98)] if not d else spline([(.0, .50), (.10, .50), (.115, .74), (.07, .93), (0, .98)], 30), HI(d, 40, 7)), "ember", cage=.02, dens=1.0)
    st.both(lambda d: (soft_box(.46, .10, .46, .03, d, 4, .03, .01) if d else bevel(box(.46, .10, .46), .03, 1)).rot("y", 14).move(0, 1.03, 0), "lampice", cage=.03, dens=.8); st.both(lambda d: blanket([(-.21, -.21), (.21, -.21), (.21, .21), (-.21, .21)], .10, d, 5).rot("y", 14).move(0, 1.08, 0), "snow", cage=.03, dens=.7)
    mound(st, .42, .12, 33)


# ------------------------------------------------------------------ firs

_needle = Geo([(0, 0, 0), (.5, .35, .02), (0, 1, 0), (-.5, .35, .02)], [(0, 1, 2, 3)])

def fir(st, k):
    """Bent by the wind from the left. Layers of hanging boughs, each bough under its own lobe of snow, dark air between the layers."""
    H, N, base = [(2.55, 6, 1.00), (1.75, 5, .78)][k]; q = np.random.RandomState(50 + k); name = f"fir{k}"; bend = lambda y: np.array([.72 * (max(y, 0) / H) ** 1.7 * [1, .8][k], y, .06 * math.sin(y * 2)])
    st.both(lambda d: sweep([bend(y) for y in np.linspace(-.2, H * .93, HI(d, 40, 5))], np.linspace(.105, .02, HI(d, 40, 5)) * [1, .8][k], HI(d, 24, 5), up=(1, 0, 0), caps=False), "bark", cage=.03, dens=.5); T = []
    for i in range(N):
        t = i / (N - 1); R = base * (1 - .78 * t ** .95); T.append((bend(H * (.33 + .56 * t ** .94)), R, [7, 7, 6, 6, 5, 5][i + 6 - N], R * (.78 - .10 * t), q.uniform(0, TAU), q.uniform(0, TAU)))
    def skin(i, a, s):
        """Layer i at the angle a, s from the trunk (0) to the edge (1). Tips hang lower and reach farther than the gaps between them."""
        c, R, n, drop, a0, w = T[i]; g = (.5 + .5 * np.cos((a - a0) * n)) ** .8; L = R * (1 + .26 * np.sin(a)) * (.74 + .26 * g) * (1 + .06 * np.sin(a * 2 + w)); y = drop * .55 + .05 - drop * (1.18 + .42 * g + .06 * np.sin(a * 3 + w)) * s ** 1.25
        return np.stack([c[0] + np.sin(a) * L * s + .16 * R * s, c[1] + y, c[2] + np.cos(a) * L * s], 1), g
    for i in range(N):
        first = len(st.his); m = int(1500 * T[i][1] / base + 260); a = q.uniform(0, TAU, m); s = q.uniform(.22, 1.0, m) ** .62; p0, _ = skin(i, a, s); p1, _ = skin(i, a, s + .02); p2, _ = skin(i, a + .02, s); y = p1 - p0; y /= np.linalg.norm(y, axis=1)[:, None]; x = p2 - p0; x /= np.linalg.norm(x, axis=1)[:, None]; n = np.cross(y, x); n *= np.sign(n[:, 1:2]); n /= np.linalg.norm(n, axis=1)[:, None]
        y = y + x * q.normal(size=(m, 1)) * .35 + n * q.uniform(-.05, .22, (m, 1)); y /= np.linalg.norm(y, axis=1)[:, None]; x = np.cross(y, n); x /= np.linalg.norm(x, axis=1)[:, None]; P, X, Y, Z = p0 - y * .05, x, y, np.cross(x, y)
        nu, nt = 220, 26; U, S = np.meshgrid(np.arange(nu) / nu * TAU, np.linspace(.02, 1, nt)); U, S = U.ravel(), S.ravel(); _, g = skin(i, U, S); far = .70 + .22 * g + .05 * np.sin(U * 5 + i); b, _ = skin(i, U, S * far); up, _ = skin(i, U, np.zeros(len(U)) + .001)
        thick = (.040 + .050 * g) * (.7 + T[i][1] * .5) * np.sqrt(np.clip(1 - S ** 5, 0, 1)); o = b - up; o[:, 1] = 0; b = b + np.stack([0 * thick, thick + .010, 0 * thick], 1) + o * (S ** 8)[:, None] * .02
        f = [(r * nu + c, r * nu + (c + 1) % nu, (r + 1) * nu + (c + 1) % nu, (r + 1) * nu + c) for r in range(nt - 1) for c in range(nu)]; sn = Geo(b, f, []); sn = sn if normals(sn)[nu * 8][1] > 0 else sn.flip(); st.hi(push(sn, fbm(sn.v, 5, 2, i) * .010), "snow")
        inner = Geo(skin(i, U, S * .97)[0] - [0, .012, 0], f, []); inner = inner if normals(inner)[nu * 8][1] > 0 else inner.flip(); st.hi(inner, "firdeep"); st.hi(inner.flip(), "firdeep")
        t = skin(i, T[i][4] + np.arange(T[i][2]) / T[i][2] * TAU, np.ones(T[i][2]) * 1.06)[0]; e = [t[c * T[i][2] // nu] + (t[(c * T[i][2] // nu + 1) % T[i][2]] - t[c * T[i][2] // nu]) * (c * T[i][2] / nu % 1) for c in range(nu)]
        skirt = Geo([*(np.array(e) - [0, .05, 0]), T[i][0] + [0, T[i][3] * .45, 0]], [(c, (c + 1) % nu, nu) for c in range(nu)], []); st.hi(skirt, "firdeep"); st.hi(skirt.flip(), "firdeep")          # closes the gaps, so that no ray misses
        size = np.stack([q.uniform(.030, .048, m), q.uniform(.11, .17, m), np.full(m, .05)], 1); st.hi(stamp(_needle, P, X, Y, Z, size), "fir"); st.hi(stamp(_needle.flip(), P - Z * .002, X, Y, Z, size), "fir"); alone(st, (0, 40 + 5 * i, 0), first, len(st.los))
    top = bend(H)
    st.both(lambda d: sweep([T[-1][0] + [0, .02, 0], (T[-1][0] + top) / 2 + [.02, .04, 0], top + [.04, .04, 0]], [.055, .040, .004], HI(d, 16, 4), caps=False), "snow", cage=.03, dens=.6)
    def star(i, m=None):
        """A layer in the light form: tips and gaps, the crown above, the dark side below."""
        c, R, n, drop, a0, w = T[i]; m = m or 2 * n; a = a0 + np.arange(m) / m * TAU; rim, _ = skin(i, a, np.ones(m)); mid = c + [0, drop * .55 + .07, 0]; v = [*rim, mid, c + [.08 * R, -drop * .30, 0]]; f = [(j, (j + 1) % m, m) for j in range(m)] + [((j + 1) % m, j, m + 1) for j in range(m)]
        g = Geo(v, f, [(j, (j + 1) % m) for j in range(m)] + [(0, m)]); return g if np.cross(g.v[f[0][1]] - g.v[f[0][0]], g.v[f[0][2]] - g.v[f[0][0]])[1] > 0 else g.flip()
    for i in range(N): st.lo(star(i), "fir", cage=.22, dens=.66); alone(st, (0, 40 + 5 * i, 0), len(st.his), len(st.los) - 1)
    mound(st, .46 * [1, .8][k], .15, 20 + k, stretch=1.15); st.model(name + "far", st.place[name])
    for i in range(N): st.lo(star(i, T[i][2]), "fir", cage=.20, dens=.40); alone(st, (0, 40 + 5 * i, 0), len(st.his), len(st.los) - 1)
    st.lo(sweep([bend(-.2), bend(H * .3)], [.11, .08], 4, up=(1, 0, 0), caps=False), "bark", cage=.05, dens=.3); st.lo(Geo([(math.sin(t) * .44, -.08, math.cos(t) * .42) for t in np.arange(6) / 6 * TAU] + [(0, .14, 0)], [(i, (i + 1) % 6, 6) for i in range(6)]), "snow", cage=.08, dens=.3); alone(st, (0, 20, 0), len(st.his), len(st.los) - 1)


# ------------------------------------------------------------------ geyser and cavern

def geyser(st):
    """Rims of ice and lime around a warm hole. The steam comes from the effects, at y = 0.62."""
    prof = [(1.18, -.16), (1.12, .05), (1.00, .13), (.94, .09), (.76, .11), (.72, .27), (.63, .33), (.57, .27), (.44, .29), (.40, .52), (.31, .60), (.22, .55), (.19, .30), (0, .24)]
    def uneven(g):          # rims and pools bend together
        a = np.arctan2(g.v[:, 0], g.v[:, 2]); r = np.hypot(g.v[:, 0], g.v[:, 2]); w = 1 + (.10 * np.sin(a * 2 + 1) + .06 * np.sin(a * 5)) * smoothstep(.2, .6, r); return Geo(g.v * np.stack([w, 1 + .12 * np.sin(a * 3) * smoothstep(.3, .6, r), w], 1), g.f, g.seams)
    def form(d):
        g = uneven(lathe(prof if not d else fillet(prof, .035, 5), HI(d, 200, 13))); a = np.arctan2(g.v[:, 0], g.v[:, 2]); r = np.hypot(g.v[:, 0], g.v[:, 2]); g.seams = [] if d else g.seams
        return push(g, fbm(g.v, 4, 4, 2) * .018 + np.abs(np.sin(a * 21 + noise(g.v, 3, 2) * 3)) * .012 * smoothstep(.2, .5, r)) if d else g
    st.both(form, "lime", cage=.10, dens=.85); st.hi(join(*[(lambda g: g if normals(g)[0][1] > 0 else g.flip())(uneven(lathe([(a, y), (b, y + .001)], 160))) for a, b, y in ((.70, 1.03, .128), (.40, .64, .300))]), "pool")


def falls(st):
    """A waterfall that froze while it fell: bundles of hanging ice from a wide lip, thick feet, dark gaps between them."""
    q = np.random.RandomState(3); parts = [ico(1, 4).scale(1.30, .24, .40).move(-.05, 4.10, -.10), box(1.9, 3.7, .14).move(0, 2.2, -.34)]
    # Back curtain: many thin hangers. Front: heavy bundles that step out like stairs and end at different heights.
    B = [(-1.20 + 2.40 * (i + q.uniform(-.3, .3)) / 12, -.16 + .10 * q.uniform(-1, 1), q.uniform(.10, .16), 0. if q.rand() < .75 else q.uniform(.8, 1.8), 4.14) for i in range(13)]
    B += [(-.86, .16, .27, 0., 4.10), (-.30, .30, .20, 1.15, 4.12), (.18, .22, .34, 0., 4.12), (.74, .34, .24, .75, 4.08), (1.06, .10, .22, 0., 4.06), (-.52, .44, .22, 0., 2.35), (.52, .52, .26, 0., 1.75), (-1.18, .26, .17, 0., 1.55), (.0, .58, .19, 0., 1.05)]
    for i, (x, z, r, end, top) in enumerate(B):
        full = end == 0.; y = np.linspace(top, end - .12 * full, 40); k = np.linspace(0, 1, 40); w = np.interp(k, [0, .10, .55, 1], [r * (1.2 if top > 4 else .30), r, r * .74, r * 1.55 if full else .010]) * (1 + .13 * np.sin(k * (top - end) * 5 + i * 2))
        parts.append(sweep(np.stack([x + .05 * np.sin(k * 5 + i), y, z + .10 * np.sin(k * math.pi)], 1), w, 16, up=(1, 0, 0)))
        if top < 4: parts.append(ico(1, 3).scale(r * 1.15, r * .8, r * 1.3).move(x, top, z - r * .4))
    f = melt(parts, .032, 2); v = f.v; hi = push(f, (np.abs(np.sin(v[:, 0] * 24 + noise(v * [1, .25, 1], 2.0, 3) * 5)) * .022 - .010) * smoothstep(-.35, .0, v[:, 2]) + fbm(v * [1, .4, 1], 3.5, 3, 4) * .016); st.hi(hi, "icefrost"); st.lo(reduce(melt(parts, .065, 2), 540), "icefrost", cage=.10, dens=.44)
    tips = [(x, y, L) for x, y, L in ((-1.16, 3.96, .8), (.46, 3.96, .9))]
    for x, y, L in tips: st.both(lambda d: sweep([(x, y, .28), (x, y - L * .5, .29), (x, y - L, .29)], [.085, .055, .004], HI(d, 16, 5), up=(1, 0, 0), caps=False), "icefrost", cage=.025, dens=.5)


def pillar(st, k):
    if k == 0:          # grown from above and below until both met
        line = [(.78, -.14), (.62, .16), (.40, .62), (.27, 1.30), (.21, 2.0), (.26, 2.7), (.42, 3.40), (.66, 3.86), (.86, 4.14)]; q = np.random.RandomState(6)
        parts = [lathe(np.vstack([[0, -.14], spline(line, 40), [0, 4.14]]), 40)] + [sweep([(math.sin(a) * r, 4.10, math.cos(a) * r), (math.sin(a) * r * .93, 4.10 - L * .5, math.cos(a) * r * .93), (math.sin(a) * r * .9, 4.10 - L, math.cos(a) * r * .9)], [.17, .10, .015], 12, up=(1, 0, 0)) for a, r, L in ((.4, .52, 1.7), (1.7, .50, 1.25), (2.9, .55, 1.9), (4.2, .48, 1.4), (5.3, .56, 1.1))] + [ico(1, 3).scale(.30, .42, .28).move(math.sin(a) * .44, .10, math.cos(a) * .44) for a in (.9, 3.2, 5.0)]
        f = melt(parts, .03, 3); v = f.v; a = np.arctan2(v[:, 0], v[:, 2]); st.hi(push(f, np.abs(np.sin(a * 7 + noise(v * [1, .3, 1], 1.8, 2) * 4)) * .022 + fbm(v, 3.4, 3, 6) * .018), "icefrost"); st.lo(reduce(melt(parts, .06, 3), 240), "icefrost", cage=.09, dens=.46); return
    S = [((0, -.16, 0), (.05, 4.30, 0), .36, 6), ((.44, -.16, .10), (.52, 3.05, .12), .25, 6), ((-.40, -.16, .16), (-.46, 2.35, .20), .27, 5), ((.06, -.16, .46), (.10, 1.45, .54), .22, 6), ((-.12, -.16, -.42), (-.16, 3.5, -.44), .26, 5), ((.40, -.16, -.34), (.50, 1.9, -.42), .20, 5)]
    for i, (a, b, r, n) in enumerate(S): ice_piece(st, shard(a, b, r, n, 90 + i), 90 + i, dens=.5, step=.08)


# ------------------------------------------------------------------ on the way there

def strokes(ch):
    """Letters as brush lines, inside a square from -1 to 1."""
    if ch == "O": t = np.linspace(0, TAU + .12, 62); return [np.stack([np.sin(t) * .58, np.cos(t) * .70], 1)]
    if ch == "S": return [spline([(.50, .52), (.20, .72), (-.22, .70), (-.48, .42), (-.28, .12), (.22, -.10), (.50, -.38), (.26, -.68), (-.20, -.74), (-.54, -.52)], 60)]
    return [np.array([(-.46, -.72), (-.46, 0), (-.46, .72)]), spline([(-.46, .72), (.10, .72), (.42, .38), (.12, .04), (-.44, .02)], 40), spline([(-.44, .02), (.18, .02), (.54, -.34), (.18, -.72), (-.46, -.72)], 40)]


def letter_block(st, k):
    """A toy block with a letter. A sword went through it: the cut is flat, and the two halves have slipped apart."""
    ch, paint = [("B", "paintblue"), ("O", "paintred"), ("S", "paintgreen"), ("S", "paintplum")][k]; a = .58; q = np.random.RandomState(70 + k)
    plane, slip = [(((.16, .22, 0), (.72, .66, .20)), (.05, .10, .02)), (((0, -.02, 0), (.52, .84, -.14)), (.14, .06, .04)), (((0, .05, 0), (-.16, .98, .12)), (.13, .05, -.05)), (((-.10, -.06, 0), (-.80, .56, .18)), (-.07, .09, .06))][k]; no = unit(plane[1]); co = np.array(plane[0])
    body = bevel(box(2 * a, 2 * a, 2 * a), .075, 1); fine = push(_fine(bevel(box(2 * a, 2 * a, 2 * a), .075, 5), .05), lambda v: fbm(v, 2, 3, k) * .003); signs, rims = [], []
    for turn in (0, 90, 180, 270): signs += [sweep(np.stack([s[:, 0] * a * .86, s[:, 1] * a * .86, np.full(len(s), a + .004)], 1), .088, 14, up=(0, 0, 1)).warp(lambda v: np.stack([v[:, 0], v[:, 1], a + (v[:, 2] - a) * .42], 1)).rot("y", turn) for s in map(np.array, strokes(ch))]; r = a * .80; rims += [bevel(box(*w, .05), .008, 1).move(*p, a - .010).rot("y", turn) for w, p in (((2 * r + .055, .055), (0, r)), ((2 * r + .055, .055), (0, -r)), ((.055, 2 * r - .055), (r, 0)), ((.055, 2 * r - .055), (-r, 0)))]
    for s in (1, -1):
        first = len(st.his), len(st.los); off = np.array(slip) * (1 if s > 0 else 0) + no * .022 * s; piece = lambda g: cut(g, [(co, no * -s)]).move(*off); g = piece(body); st.lo(g, "blockwood", cage=.055, dens=1.35, hard=50); h = piece(fine); st.hi(h, "blockwood"); st.hi(join(*[piece(w) for w in signs]), paint); st.hi(join(*[piece(w) for w in rims]), paint)
        c = [f for f in h.f if len(f) > 12]          # the fresh cut shows pale wood with a few splinters
        if c: ring = h.v[list(max(c, key=len))] + no * -s * .004; st.hi(Geo(ring, [tuple(range(len(ring)))]) if np.dot(np.cross(ring[len(ring) // 3] - ring[0], ring[2 * len(ring) // 3] - ring[0]), no * -s) > 0 else Geo(ring, [tuple(range(len(ring)))[::-1]]), "freshwood")
        alone(st, (0, 3 * s, 0), *first)          # the halves must not shade each other's fresh cut


def space_plant(st):
    """Grows on a lump of rock in space. The bone `top` sits at the light ring on the stalk: there a ninja star cuts it."""
    path = np.array([(0, -.62, 0), (.05, -.30, .02), (.12, .05, .03), (.06, .42, .0), (-.08, .74, -.02)]); full = spline(path, 200); k = 104; at = full[k]; ax = unit(full[k + 2] - full[k - 2]); st.bone("top", at)
    rad = lambda s: .115 - .035 * s + .012 * np.sin(s * 40)
    for part, bone, ends in ((slice(0, k + 1), None, 1), (slice(k, 200), "top", 0)):
        run = full[part]; s = np.linspace(0, 1, 200)[part]
        st.both(lambda d: (lambda g: push(g, noise(g.v * [6, 1.2, 6], 1, 3) * .012) if d else g)(sweep(resample(run, HI(d, 70, 5)), np.interp(np.linspace(s[0], s[-1], HI(d, 70, 5)), s, rad(s)) , HI(d, 36, 8), up=(1, 0, 0), caps=False)), "stalk", bone=bone, cage=.03, dens=.9)
        x = unit(np.cross(ax, [0, 0, 1])); z = np.cross(x, ax); r = float(rad(np.array([k / 199]))[0]); sg = 1 if ends else -1
        disc = lambda n, rr, o: (lambda g: g if normals(g)[0] @ (ax * sg) > 0 else g.flip())(Geo([at + ax * o * sg + (x * math.cos(t) + z * math.sin(t)) * rr for t in np.arange(n) / n * TAU], [tuple(range(n))])); st.hi(join(*[disc(40, r * q, .001 + .003 * i) for i, q in enumerate((1, .72, .44, .2))]), "flesh"); st.lo(disc(8, r * 1.02, 0), "flesh", bone=bone, cage=.012, dens=.9)
    for o, bone in ((-.032, None), (.032, "top")): ring = lambda d, o=o: sweep([at + ax * (o - .020), at + ax * o, at + ax * (o + .020)], [.105, .122, .105] if not d else [.106, .120, .106], HI(d, 40, 8), up=(1, 0, 0), caps=False); st.both(ring, "collar", bone=bone, cage=.015, dens=.8)
    r0 = lambda: melt([ico(1, 4).scale(.44, .28, .40).move(0, -.80, 0), ico(1, 4).scale(.26, .24, .24).move(.24, -.74, .10), ico(1, 4).scale(.24, .30, .22).move(-.20, -.92, -.06)], .02, 4)
    f = r0(); st.hi(push(f, fbm(f.v, 5, 4, 3) * .035 + np.minimum(0, noise(f.v, 2.4, 9) + .1) * .05), "rock"); st.lo(reduce(f, 84), "rock", cage=.05, dens=.6)
    for a, h, L in ((.5, 44, .62), (3.7, 74, .52)):          # two leaves below the cut
        def leaf(d, a=a, h=h, L=L):
            n, m = HI(d, 30, 4), HI(d, 12, 2); o = np.array([math.sin(a), 0, math.cos(a)]); sd = np.cross(o, [0, 1, 0]); v, f = [], []
            for i in range(n + 1):
                t = i / n; c = full[h] + o * (L * t) + np.array([0, .24 * math.sin(t * 2.2) , 0]); w = .17 * math.sin(math.pi * min(1, t * .92 + .08)) ** .7 + .004
                for j in range(m + 1): e = 2 * j / m - 1; v.append(c + sd * w * e + np.array([0, .05 * e * e, 0]))
            f = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)]; g = Geo(v, f, []); g = g if normals(g)[len(v) // 2][1] > 0 else g.flip(); return join(g, Geo(g.v - [0, .012, 0], [q[::-1] for q in g.f], []))
        st.both(leaf, "plantleaf", cage=.02, dens=.7)
    c = full[-1] + [0, .16, 0]; bud = [(0, -.20), (.13, -.15), (.24, .0), (.235, .14), (.13, .30), (0, .36)]; st.both(lambda d: (lambda g: push(g, np.abs(np.cos(np.arctan2(g.v[:, 0], g.v[:, 2]) * 4)) * .022) if d else g)(lathe(spline(bud, HI(d, 40, 6)) if d else bud, HI(d, 90, 8))).rot("z", 14).move(*c), "bud", bone="top", cage=.05, dens=1.0); ("bake" in DO) and st.apart((0, 0, 40))
    for i in range(5):
        def petal(d, i=i):
            n, m = HI(d, 26, 3), HI(d, 10, 2); v, f = [], []
            for a in range(n + 1):
                t = a / n; r = .13 + .30 * math.sin(t * 1.5); y = -.16 + .30 * t - .20 * t ** 3; w = .15 * math.sin(math.pi * min(1, .12 + t * .86)) ** .8 + .003
                for j in range(m + 1): e = 2 * j / m - 1; v.append((w * e, y + .05 * e * e, r - .04 * e * e))
            f = [(a * (m + 1) + j, a * (m + 1) + j + 1, (a + 1) * (m + 1) + j + 1, (a + 1) * (m + 1) + j) for a in range(n) for j in range(m)]; g = Geo(v, f, []); g = g if normals(g)[(n // 2) * (m + 1) + m // 2][1] > 0 else g.flip(); return join(g, Geo(g.v - [0, .012, 0], [q[::-1] for q in g.f], [])).rot("y", 72 * i + 20).rot("z", 14).move(*c)
        st.both(petal, "petal", bone="top", cage=.018, dens=.75); ("bake" in DO) and st.apart((4 * i - 8, 0, 44))


# ------------------------------------------------------------------ surfaces

def ice_surface(name, glow=0.0, frost=.0, sway=0.0, cracks=1.0):
    """Only what lies on or near the skin is painted: a dark core, long cracks, groups of bubbles, bright broken edges.
    The depth itself is made in the shader (`ICE` in src/scene/models.ts). z = 1 marks ice there."""
    s = mats.Surface(name, glow=glow, glass=1.0, sway=sway); s.soft = .35
    big = s.noise(1.1, 3, warp=.8); c = s.mix(s.ramp(big, .30, .70), "#12607c", "#2f93ab")
    crack = s.ramp(s.cells(1.5, "DISTANCE_TO_EDGE", s.stretch(1, .55, 1)), .030, .0); crack = s.mul(crack, s.ramp(s.noise(1.7, 2), .46, .62)); fine = s.mul(s.ramp(s.cells(4.6, "DISTANCE_TO_EDGE"), .035, .0), s.ramp(s.noise(2.6, 2), .56, .70))
    veil = s.mul(s.ramp(s.cells(1.5, "DISTANCE_TO_EDGE", s.stretch(1, .55, 1)), .16, .0), s.mul(s.ramp(s.noise(1.7, 2), .46, .62), .42))
    drops = s.mul(s.ramp(s.cells(17, random=1.0), .24, .12), s.ramp(s.noise(2.2, 2), .55, .68)); tiny = s.mul(s.ramp(s.cells(40, random=1.0), .24, .10), s.ramp(s.noise(2.0, 2), .50, .66))
    c = s.mix(s.mul(veil, cracks), c, "#9adbe4"); c = s.mix(s.mul(s.add(crack, s.mul(fine, .6)), .85 * cracks), c, "#e8fbff"); c = s.mix(s.mul(s.big(drops, tiny), .75), c, "#d8f6fa")
    wide = s.edge(.10); near = s.edge(.026); c = s.mix(s.mul(wide, .50), c, "#7fd0dc"); c = s.mix(s.mul(near, .92), c, "#f4feff")
    white = s.ramp(s.noise(3.2, 5) if not frost else s.noise(1.9, 5, s.stretch(2.6, .16, 2.6)), .66 - .35 * frost, .82 - .30 * frost); c = s.mix(s.mul(white, .8 if not frost else .6), c, "#dcf2f6")
    return s.finish(c, s.add(.07, s.add(s.mul(white, .45), s.mul(near, .12))), s.noise(2.4, 2), .10, .02)


def warm_ice(name, glow):
    """Ice with a lamp behind it. The more orange the paint, the more it shines (see `deepIce` in src/scene/models.ts)."""
    s = ice_surface(name, glow=glow); y = s.axis(1); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; n = s.noise(1.6, 3)
    heat = s.add(s.ramp(y, .95, .10), s.mul(s.sub(i, .5), .60)) if name == "icewall" else s.mul(s.ramp(s.math("ABSOLUTE", s.sub(y, .70)), .30, .02), s.add(.75, s.mul(s.sub(n, .5), .8)))
    heat = s.mul(s.ramp(heat, .30, 1.0), s.sub(1.0, s.mul(s.edge(.07), .90)))
    return s.finish(s.mix(s.mul(heat, .88), s.color, "#ff8a2a"), s.rough, s.noise(2.4, 2), .10, .02)


def snow_surface(name="snow"):
    s = mats.Surface(name); s.soft = .30; n = s.noise(2.2, 3); g = s.noise(60, 3); low = s.sub(1.0, s.cavity(.34, 1.1))
    c = s.mix(s.ramp(n, .3, .7), "#eef0f0", "#fdf8f0"); c = s.mix(s.mul(low, .75), c, "#93c6d4"); return s.finish(c, .80, s.add(n, s.mul(g, .35)), .30, .012)


def surfaces():
    ice_surface("ice"); ice_surface("icefrost", frost=.30, cracks=.35); w = mats.Surface("pool"); w.finish(w.mix(w.ramp(w.noise(2.4, 3), .3, .7), "#0f7f94", "#35c0c8"), .06); snow_surface(); snow_surface("seam"); mats.plain("crumbs", "#eefaff", .5, vary=.25); ice_surface("rubble", frost=.10, cracks=.5); warm_ice("icewall", .55); warm_ice("lampice", .9)
    mats.plain("icicle", "#c4ecf4", .12, vary=.2, shade=False)
    e = mats.Surface("ember", glow=1.0); e.finish(e.mix(e.ramp(e.noise(9, 3), .3, .7), "#ff8a2c", "#ffd070"), .5); p = mats.Surface("pane", glow=1.0); n = p.noise(3, 2); p.finish(p.mix(p.ramp(n, .3, .7), "#ff9a34", "#ffcc66"), .16, p.noise(14, 2), .05)
    mats.wood("logs", "#b87848", "#744a34", (1.6, 9, 1.6), .7); mats.wood("logend", "#e2ba88", "#cfa270", (3, 3, 3), .8); mats.plain("moss", "#4a3a2c", .95, vary=.5); mats.wood("planks", "#9c684a", "#623e34", (9, 1.1, 9), .72); mats.wood("carve", "#efd9b0", "#d2b084", (4, 1.2, 4), .6)
    mats.wood("doorteal", "#1f7480", "#12424f", (9, 1, 9), .5); mats.plain("paint", "#1f7480", .5); mats.stone("stonefoot", "#8d98a6", "#566274", "#c4d0d8"); mats.wood("char", "#3a3236", "#121014", (7, 7, 7), .9); mats.plain("ash", "#332e36", .95, vary=.5)
    t = mats.Surface("turf"); n = t.noise(9, 6); m = t.noise(40, 4); c = t.mix(t.ramp(n, .3, .7), "#4a4a2a", "#80763c"); c = t.mix(t.mul(t.ramp(m, .5, .7), .5), c, "#b5a050"); under = t.ramp(t.normal(1), -.2, -.6); c = t.mix(under, c, t.mix(t.ramp(t.noise(6, 4, t.stretch(6, 6, 1)), .3, .7), "#5a382a", "#8a5a3c")); c = t.mix(t.mul(t.sub(1.0, t.cavity(.10)), .7), c, "#1e1a1c"); t.finish(c, .9, t.add(n, m), .6, .02)
    g = mats.Surface("grass"); i = g.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g.finish(g.mix(g.ramp(i, .7, .95), g.mix(i, "#4e5230", "#8f8650"), "#dfe6dc"), .85)
    f = mats.Surface("fir", sway=1); f.soft = .30; i = f.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = f.mix(i, "#174a4a", "#2f7a66"); c = f.mix(f.mul(f.ramp(i, .80, .98), .6), c, "#7fb8a8"); f.finish(f.mix(f.mul(f.sub(1.0, f.cavity(.14)), .8), c, "#0a1f2a"), .7)
    d = mats.Surface("firdeep"); d.finish(d.mix(d.noise(9, 3), "#123c42", "#2a6256"), .8)
    b = mats.Surface("bark"); g = b.noise(1, 6, b.round_y(5, 3.0, 4)); c = b.mix(b.ramp(g, .3, .7), "#3a2a2a", "#7a5a4a"); b.finish(b.mix(b.mul(b.sub(1.0, b.cavity(.12)), .7), c, "#1c1418"), .85, g, .8, .02)
    l = mats.Surface("lime"); up = l.normal(1); r = l.math("SQRT", l.add(l.mul(l.axis(0), l.axis(0)), l.mul(l.axis(2), l.axis(2)))); n = l.noise(5, 5); c = l.mix(l.ramp(n, .3, .7), "#9fd0d2", "#f2f2ea"); pool = l.mul(l.ramp(up, .80, .97), l.sub(1.0, l.ramp(l.cavity(.16), .55, .95))); c = l.mix(pool, c, "#2aa0b0"); c = l.mix(l.ramp(r, .26, .16), c, "#0c3444"); c = l.mix(l.mul(l.edge(.04), .8), c, "#ffffff"); c = l.mix(l.mul(l.sub(1.0, l.cavity(.12)), .5), c, "#2c7c90"); l.finish(c, l.sub(.6, l.mul(pool, .5)), n, .5, .02)
    mats.wood("blockwood", "#e6c08c", "#b98a5c", (1.5, 9, 9), .5); mats.wood("freshwood", "#fff0cc", "#ecc48a", (3, 9, 3), .7)
    for nm, a, b in (("paintblue", "#2f6fc4", "#1d4488"), ("paintred", "#d8503c", "#983028"), ("paintgreen", "#2f9a78", "#1c6454"), ("paintplum", "#8a4aa8", "#5a2c74")): mats.enamel(nm, a, "#e6c08c", .35, .2, "#3a2b26", 1.0, b)
    s = mats.Surface("stalk"); n = s.noise(1, 4, s.stretch(9, 1.4, 9)); d = s.cells(13); c = s.mix(s.ramp(n, .3, .7), "#3d7a4e", "#8fc85a"); c = s.mix(s.mul(s.ramp(d, .20, .10), .8), c, "#d8f07a"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .6), c, "#173a34"), .45, n, .4, .01)
    mats.plain("flesh", "#fff0c0", .5, vary=.25); mats.plain("collar", "#ffe07a", .4, glow=.35); mats.stone("rock", "#7d86b0", "#454a78", "#b8bfe0")
    for nm, a, b, k in (("plantleaf", "#4fa068", "#a8e07a", 9), ("petal", "#7a3ac0", "#ff8ad0", 5)): s = mats.Surface(nm); n = s.noise(k, 3); c = s.mix(s.ramp(n, .3, .7), a, b); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .6), c, "#241446"), .5, n, .3, .006)
    s = mats.Surface("bud"); y = s.axis(1); c = s.mix(s.ramp(y, .80, 1.22), "#5a2ca8", "#ff7ac4"); c = s.mix(s.mul(s.ramp(s.cells(11), .26, .14), .9), c, "#fff0a0"); s.finish(s.mix(s.mul(s.sub(1.0, s.cavity(.07)), .6), c, "#2a1250"), .35)
    mats.wood("sledwood", "#b8703f", "#84492f", (4, 4, .8), .6); mats.wood("deckwood", "#dcae7c", "#b07c50", (4, 4, .7), .65); mats.plain("rope", "#c9ae84", .85); mats.steel("iron", "#4a4c58", .5, (8, 8, 8), "#25252e", metal=.7)


ALL = {"crystal0": lambda s: crystal(s, 0), "crystal1": lambda s: crystal(s, 1), "crystal2": lambda s: crystal(s, 2), "slab0": lambda s: slab(s, 0), "slab1": lambda s: slab(s, 1), "slab2": lambda s: slab(s, 2), "drift0": drift, "sledge": sledge,
       "cabin0": cabin_gable, "cabin1": cabin_store, "cabin2": cabin_boat, "icehouse0": ice_house, "icelamp": ice_lamp, "fir0": lambda s: fir(s, 0), "fir1": lambda s: fir(s, 1), "geyser": geyser,
       "waterfall": falls, "icepillar0": lambda s: pillar(s, 0), "icepillar1": lambda s: pillar(s, 1), "block0": lambda s: letter_block(s, 0), "block1": lambda s: letter_block(s, 1), "block2": lambda s: letter_block(s, 2), "block3": lambda s: letter_block(s, 3), "spaceplant": space_plant}
WALLS = ("logs", "planks", "carve", "stonefoot", "doorteal", "pane")          # what a burned cabin keeps, unless the part burned down
VIEW = {"cabin": (1.15, 3.6), "iceho": (.6, 3.2), "icela": (.6, 1.7), "fir0": (1.25, 3.2), "fir1": (.9, 2.4), "geyse": (.2, 2.9), "water": (2.0, 5.0), "icepi": (2.0, 5.0), "block": (0, 2.0), "space": (0, 2.6), "cryst": (.75, 2.6), "slab0": (.45, 2.9), "slab1": (.6, 2.9), "slab2": (.2, 2.6), "drift": (.2, 2.8), "sledg": (.3, 2.6)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("ice", 1024, ao=.12, margin=.0028); surfaces()
    for i, n in enumerate(names): st.model(n, ((i % 6) * 9.0, 0, (i // 6) * -9.0)); ALL[n](st)
    for k in range(3):
        if f"cabin{k}" not in names: continue
        st.model(f"cabin{k}burned", (k * 9.0, 0, 9.0)); charred(st, k); st.share(f"cabin{k}", f"cabin{k}burned", WALLS, w=.5)
    say(st.triangles())
    if "count" in DO: sys.exit()
    st.heavy(16); V = []
    for n in names:
        h, s = VIEW[n[:5]]; c = tuple(st.place[n] + [0, h, 0]); V += [(28, 14, c, s), (205, 20, c, s)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/ice-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=24, size=420)
    if "bake" in DO: st.bake(tint=(.30, .30, .32))
    if "bake" in DO or "mesh" in DO: st.write((55, 44), low=(39, 31))
