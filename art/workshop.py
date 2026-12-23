"""Inside the giant present: the workshop of the toys. It loads instead of the garden, so it has its own textures.
    python art/workshop.py <picture folder> [clay|color|bake|mesh|count] [names ...] [to=<model folder>]

Checklist, written before the first shape
 1. Toys that were loved: paint is gone where hands hold them, one repair is seen on each.
 2. Wood, card, paper, brass, cloth. Nothing looks like plastic.
 3. No red here: red belongs to ribbon, toadstools and lanterns.
 4. The jack-in-the-box sleeps. Nobody is afraid of it.
 5. Everything has a face to the front (+z) and is still good from behind.
"""
import green
from green import *
from village import _fine

DO, ONLY = green.DO, green.ONLY


def slab(st, size, at, mat, turn=(0, 0, 0), cut=.02, dens=.8, cage=.03, bone=None, wob=.012, side=None):
    """One board in both weights. side: another surface."""
    x, y, z = size; fix = lambda g: g.rot("x", turn[0]).rot("y", turn[1]).rot("z", turn[2]).move(*at); g = _fine(bevel(box(x, y, z), min(cut, min(size) * .4), 3), max(size) / 26); st.hi(fix(push(g, fbm(g.v + ARR(*at), 1.7, 3, len(st.his)) * wob)), mat); st.lo(fix(box(x, y, z)), mat, bone=bone, cage=cage, dens=dens)


def doll_house(st):
    """A doll's house, open in front: four rooms, a stair, and a lamp that still burns."""
    w, d, t = 3.5, 1.5, .11; y1, y2 = 1.42, 2.72
    slab(st, (w + .5, .18, d + .5), (0, .05, .08), "floorwood", dens=.45)
    for s in (-1, 1): slab(st, (t, y2 - .10, d), (s * (w / 2 - t / 2), .14 + (y2 - .10) / 2, 0), "housepaint", dens=.62)
    slab(st, (w - t, y2 - .10, .08), (0, .14 + (y2 - .10) / 2, -d / 2 + .04), "housepaint", dens=.5)
    # Wallpaper and floors of the rooms are thin sheets, so that every room has its own.
    for x0, x1, a, b, m in ((-w / 2 + t, .0, .14, y1, "wallmint"), (.0, w / 2 - t, .14, y1, "wallsun"), (-w / 2 + t, .0, y1, y2, "wallnight"), (.0, w / 2 - t, y1, y2, "wallmint")):
        st.both(lambda d2: (lambda g: g if not d2 else push(_fine(g, .12), lambda v: fbm(v, 1.5, 3, 2) * .012))(box(x1 - x0 - .02, b - a - .02, .02).move((x0 + x1) / 2, (a + b) / 2, -d / 2 + .10)), m, cage=.03, dens=.62)
    slab(st, (w - t * 2, .09, d - .06), (0, y1, .02), "floorwood", dens=.6); slab(st, (w + .12, .10, d + .08), (0, y2 + .02, .02), "floorwood", dens=.45); slab(st, (.08, y2 - .2, d - .10), (.0, .14 + (y2 - .16) / 2, .0), "housepaint", dens=.55)
    # The roof: scales of card, one is lost.
    H = 1.15; q = np.random.RandomState(4)
    for s in (-1, 1):
        L = math.hypot(w / 2 + .22, H); ang = math.degrees(math.atan2(H, w / 2 + .22)); put = lambda g, s=s: g.rot("z", -ang * s).move(s * (w / 2 + .22) / 2, y2 + .10 + H / 2, .02)
        st.hi(put(box(L, .08, d + .30)), "housetrim"); tiles = []
        for r in range(6):
            for c in range(7):
                if (r, c, s) == (2, 4, 1): continue
                z = -(d + .30) / 2 + (d + .30) * (c + (.5 if r % 2 else 0) + .25) / 7.25; x = (-L / 2 + L * (r + .55) / 6) * 1.0; tile = prism([(-.13, -.17), (.13, -.17), (.13, .06), (.09, .15), (0, .19), (-.09, .15), (-.13, .06)], .035); tile = bevel(tile, .008, 2).rot("x", 90).rot("y", 90 * -1 if s > 0 else 90).rot("y", 180); tiles.append(put(tile.rot("z", q.uniform(-2, 2) + 5 * s).move(s * (-x) * -1, .065 + q.uniform(0, .012), z)))
        st.hi(join(*tiles), "roofcard"); g = put(box(L + .10, .13, d + .32).move(0, .03, 0)); st.lo(g, "roofcard", cage=.08, dens=.60)
    st.both(lambda d2: (lambda o: bevel(prism(o, .07), .012, 3) if d2 else prism(o, .07))([(-w / 2 + .05, 0), (w / 2 - .05, 0), (0, H - .10)]).move(0, y2 + .08, -d / 2 + .10), "housepaint", cage=.03, dens=.55)
    st.hi(join(*[sweep([(s * (w / 2 + .20), y2 + .10, d / 2 + .16), (0, y2 + .12 + H, d / 2 + .16)], .05, 10) for s in (-1, 1)]), "housetrim")
    slab(st, (.34, .80, .34), (.95, y2 + 1.05, -.2), "claybrick", dens=.7)
    # Furniture: a bed, a table with a lamp, a stair, a chest, a small paper tree in the attic.
    B = -.92; slab(st, (1.05, .22, .62), (B, y1 + .20, -.18), "blockyellow"); slab(st, (.08, .56, .62), (B - .52, y1 + .34, -.18), "blockyellow", dens=.6)
    st.both(lambda d2: (lambda g: push(g, fbm(g.v, 4, 2, 1) * .02) if d2 else g)(ball(1, HI(d2, 60, 8), HI(d2, 30, 4)).warp(lambda v: np.sign(v) * np.abs(v) ** .6).scale(.44, .10, .30)).move(B + .10, y1 + .34, -.16), "quilt", cage=.05); st.both(lambda d2: ball(1, HI(d2, 40, 6), HI(d2, 20, 3)).scale(.16, .08, .22).move(B - .34, y1 + .37, -.18), "linen", cage=.04)
    slab(st, (.80, .07, .56), (.98, .66, -.12), "blockblue"); [slab(st, (.09, .46, .09), (.98 + x, .40, -.12 + z), "blockblue", dens=.5) for x, z in ((-.30, .18), (.30, .18), (.30, -.18))]
    st.both(lambda d2: lathe([(.03, .02), (.035, .20), (.17, .20), (.10, .42), (0, .42)] if not d2 else fillet([(.09, 0), (.10, .03), (.03, .05), (.03, .20), (.17, .20), (.10, .42), (0, .42)], .008, 3), HI(d2, 50, 8)).move(1.05, .69, -.12), "lampshade", cage=.03, dens=1.0)
    for i in range(6): st.hi(bevel(box(.17, .12, .52), .01, 2).move(-1.42 + i * .20, .22 + i * .20, -.32), "floorwood")
    st.lo(Geo([(-1.55, .14, -.06), (-.30, 1.38, -.06), (-.30, 1.18, -.06), (-1.35, .14, -.06), (-1.55, .14, -.58), (-.30, 1.38, -.58), (-.30, 1.18, -.58), (-1.35, .14, -.58)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (3, 7, 6, 2)]), "floorwood", cage=.12, dens=.7)
    slab(st, (.62, .40, .42), (1.05, y1 + .26, -.35), "blockgreen"); st.both(lambda d2: ball(.15, HI(d2, 40, 7), HI(d2, 20, 4)).move(.50, y1 + .20, .15), "blockyellow", cage=.03)


def jack_box(st):
    """A jack-in-the-box that fell asleep: a round moon face with a night cap on a spring. Bones: lid, crank, spring, head."""
    S, H = 2.0, 1.8; st.bone("lid", (0, H + .08, -S / 2)); st.bone("crank", (S / 2 + .05, .95, 0)); st.bone("spring", (0, .25, 0)); st.bone("head", (0, 2.62, 0))
    for k in range(4):
        put = lambda g, k=k: g.move(0, 0, S / 2 - .06).rot("y", 90 * k); g = _fine(bevel(box(S - .02, H, .12), .02, 3), .12); st.hi(put(push(g, fbm(g.v + k, 1.6, 3, k) * .015).move(0, H / 2 + .02, 0)), "blockblue"); fr = [bevel(box(.22, H + .02, .12), .025, 3).move(s * (S / 2 - .10), H / 2 + .02, .045) for s in (-1, 1)] + [bevel(box(S - .44, .20, .12), .025, 3).move(0, y, .040) for y in (.14, H - .08)]; st.hi(put(join(*fr)), "blockyellow")
        st.hi(put(bevel(prism(green.gift.star(.52), .05), .012, 2).rot("z", (6, -10, 0, 12)[k]).move(0, H / 2 + .03, .07)), "paintstar")
    g = box(S + .08, H + .04, S + .08).move(0, H / 2 + .02, 0); g = Geo(g.v, [f for f in g.f if not (np.abs(g.v[list(f)][:, 1]) < .03).all() and not (g.v[list(f)][:, 1] > H).all()]); st.lo(g, "blockblue", cage=.07, dens=.75)
    st.both(lambda d: Geo(box(S - .20, H - .1, S - .20).move(0, H / 2 + .08, 0).v, [f for f in box(S - .20, H - .1, S - .20).f if not (box(S - .20, H - .1, S - .20).v[list(f)][:, 1] > 0).all()]).flip(), "boxinside", cage=.03, dens=.3)
    st.both(lambda d: (lambda o, i: Geo(np.vstack([o, i]), [(j, (j + 1) % 4, (j + 1) % 4 + 4, j + 4) for j in range(4)]))(ARR((-S / 2 - .04, H + .04, S / 2 + .04), (S / 2 + .04, H + .04, S / 2 + .04), (S / 2 + .04, H + .04, -S / 2 - .04), (-S / 2 - .04, H + .04, -S / 2 - .04)), ARR((-S / 2 + .10, H + .03, S / 2 - .10), (S / 2 - .10, H + .03, S / 2 - .10), (S / 2 - .10, H + .03, -S / 2 + .10), (-S / 2 + .10, H + .03, -S / 2 + .10))), "blockyellow", cage=.03, dens=.6)
    lid = lambda g: g.move(0, 0, S / 2 + .02).rot("x", -112).move(0, H + .08, -S / 2 - .02); g = _fine(bevel(box(S + .16, .14, S + .16), .03, 3), .12); st.hi(lid(push(g, fbm(g.v, 1.6, 3, 9) * .015)), "blockblue"); st.hi(lid(join(*[bevel(box(S + .20, .05, .20), .015, 2).move(0, .07, z) for z in (-.95, .95)], *[bevel(box(.20, .05, S - .2), .015, 2).move(x, .07, 0) for x in (-.98, .98)])), "blockyellow"); st.hi(lid(bevel(prism(green.gift.star(.5), .04), .01, 2).rot("x", 90).move(0, -.08, 0)), "paintstar"); st.lo(lid(box(S + .18, .16, S + .18)), "blockblue", bone="lid", cage=.05, dens=.6)
    st.hi(join(sweep(fillet([(S / 2 - .05, .95, 0), (S / 2 + .28, .95, 0), (S / 2 + .28, 1.35, 0), (S / 2 + .55, 1.35, 0)], .05, 6), .045, 16, up=(0, 0, 1)), lathe([(0, -.02), (.13, -.02), (.13, .03), (0, .03)], 30).rot("z", -90).move(S / 2 + .08, .95, 0)), "brass"); st.hi(ball(.12, 30, 16).scale(1.3, 1, 1).move(S / 2 + .60, 1.35, 0), "blockyellow")
    st.lo(sweep([(S / 2, .95, 0), (S / 2 + .28, .95, 0), (S / 2 + .28, 1.35, 0), (S / 2 + .48, 1.35, 0)], .055, 4, up=(0, 0, 1), caps=False), "brass", bone="crank", cage=.05, dens=.8); st.lo(ball(.135, 6, 4).scale(1.3, 1, 1).move(S / 2 + .60, 1.35, 0), "blockyellow", bone="crank", cage=.03)
    # The spring under a sleeve of striped cloth.
    sleeve = lambda d: lathe([(.40 + (.045 * math.cos(y * TAU * 3.6) if d else 0) + .06 * (1 - y), .25 + 2.0 * y) for y in np.linspace(0, 1, HI(d, 160, 8))], HI(d, 80, 9), start=180); st.both(sleeve, "sleeve", bone="spring", cage=.09, dens=.7)
    # The head: a round face like a pale moon, closed eyes, and a paper collar.
    c = ARR(0, 2.78, .02); face = lambda g: g.rot("z", 9).rot("x", 7).move(*c)
    def collar(d): n = 28 if d else 14; m = HI(d, 8, 1); v = []; f = []; k = n * (8 if d else 1); [v.append((math.sin(a) * r, .05 * (j / m) * (math.cos(a * 14) if d else (1 if i % 2 else -1)) + (.0 if r < .4 else -.10 * (j / m)), math.cos(a) * r)) for j in range(m + 1) for r in [.26 + .52 * j / m] for i, a in enumerate(np.linspace(0, TAU, k + 1)[:-1])]; f = [(j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k) for j in range(m) for i in range(k)]; return Geo(v, f, [(j * k, (j + 1) * k) for j in range(m)]).rot("x", 6).move(0, 2.30, 0)
    up = lambda g: g if normals(g)[:, 1].mean() > 0 else g.flip()
    st.both(lambda d: up(collar(d)), "linen", bone="head", cage=.07, dens=.7); st.lo(up(collar(False)).move(0, -.01, 0).flip(), "linen", bone="head", cage=.07, dens=.35)
    def head(d): g = ball(1, HI(d, 160, 13), HI(d, 90, 8)); v = g.v; a = np.exp(-(((np.abs(v[:, 0]) - .55) / .3) ** 2 + ((v[:, 1] + .22) / .28) ** 2)) * (v[:, 2] > 0); g = Geo(v * [.62, .56, .56] + np.stack([v[:, 0] * a * .06, v[:, 1] * 0, a * .06], 1), g.f, g.seams); return face(push(g, fbm(g.v, 3, 3, 2) * .010) if d else g)
    st.both(head, "moonface", bone="head", cage=.05, dens=1.5); on = lambda x, y, o=0.0: (lambda q: ARR(x, y, .56 * math.sqrt(max(0, 1 - (x / .62) ** 2 - (y / .56) ** 2)) + o))(0)
    for s in (-1, 1): st.hi(face(sweep([on(s * (.23 + .115 * math.sin(t)), .02 - .075 * math.cos(t), .008) for t in np.linspace(-1.25, 1.25, 20)], np.interp(np.linspace(0, 1, 20), [0, .5, 1], [.008, .022, .008]), 10)), "ink"); st.hi(face(ball(1, 30, 12).scale(.085, .055, .02).move(*on(s * .37, -.16, .035))), "blush")
    st.hi(face(sweep([on(.10 * math.sin(t), -.20 - .045 * math.cos(t), .012) for t in np.linspace(-1.2, 1.2, 16)], np.interp(np.linspace(0, 1, 16), [0, .5, 1], [.006, .016, .006]), 8)), "ink"); st.both(lambda d: face(ball(.075, HI(d, 30, 6), HI(d, 16, 4)).move(*on(0, -.06, .03))), "nose", bone="head", cage=.02)
    cap = spline([(0, 3.02, -.05), (.05, 3.30, -.10), (.28, 3.52, -.14), (.58, 3.46, -.10), (.76, 3.18, -.02), (.80, 2.90, .05)], 100); rr = np.interp(np.linspace(0, 1, 100), [0, .12, .35, .7, 1], [.56, .50, .33, .17, .06]); st.both(lambda d: (lambda i: (lambda g: push(g, fbm(g.v, 3.2, 2, 3) * .03) if d else g)(sweep(cap[i], rr[i], HI(d, 60, 8), up=(0, 0, 1), caps=False)))(np.arange(100) if d else ARR(0, 14, 34, 56, 78, 99).astype(int)), "nightcap", bone="head", cage=.06, dens=1.0)
    st.both(lambda d: sweep([(math.sin(a) * .57, 3.03 + .05 * math.sin(a) * .4, math.cos(a) * .53 - .03) for a in np.linspace(0, TAU, HI(d, 90, 12))], .085, HI(d, 20, 5), up=(0, 1, 0), caps=False).rot("z", 0), "linen", bone="head", cage=.04, dens=.7); st.both(lambda d: push(ball(.15, HI(d, 50, 7), HI(d, 30, 5)), (lambda v: np.abs(noise(v, 22, 2)) * .035) if d else 0.0 * np.zeros(len(ball(.15, 7, 5).v))).move(.80, 2.80, .06), "linen", bone="head", cage=.05)


def box_stack(st):
    """Boxes of card, not straight, held by string. The top one is open."""
    q = np.random.RandomState(2)
    for i, (w, h, d, x, y, z, t, mat) in enumerate(((2.0, 1.05, 1.5, 0, 0, 0, 6, "card"), (1.5, .80, 1.25, -.12, 1.05, .05, -11, "cardblue"), (1.0, .62, .95, .22, 1.85, -.05, 19, "card"), (.95, .72, .85, 1.45, 0, .45, -28, "cardsun"))):
        put = lambda g: g.move(0, y + h / 2, 0).rot("y", t).move(x, 0, z); g = _fine(bevel(box(w, h, d), .02, 3), .07); v = g.v; g = push(g, fbm(v + i * 7, 1.8, 3, i) * .035); st.hi(put(g), mat); st.hi(put(join(bevel(box(.20, h + .012, d + .012), .004, 1), )), "tape"); st.hi(put(join(*[sweep(fillet([(-w / 2 - .015, yy, -d / 2 - .015), (w / 2 + .015, yy, -d / 2 - .015), (w / 2 + .015, yy, d / 2 + .015), (-w / 2 - .015, yy, d / 2 + .015), (-w / 2 - .015, yy, -d / 2 - .015)], .02, 3), .018, 8, up=(0, 1, 0), caps=False) for yy in (.04 * h,)])), "rope"); lo = box(w + .02, h + .02, d + .02); lo = Geo(lo.v, [f for f in lo.f if not (lo.v[list(f)][:, 1] < 0).all()]); st.lo(put(lo), mat, cage=.05, dens=.85)
        st.hi(put(prism(green.gift.star(min(w, h) * .24), .008).move(w * .26, -.02, d / 2 + .03)), "inkprint")
    top = lambda g: g.rot("y", 19).move(.22, 2.49, -.05)
    for a, L, w, off in ((0, .42, .96, .475), (180, .42, .96, .475), (90, .36, .90, .50), (270, .36, .90, .50)):
        f = lambda d: top((lambda g: g if not d else push(_fine(bevel(g, .008, 2), .08), lambda v: fbm(v + a, 2.5, 2, 3) * .02))(box(w, .03, L)).move(0, 0, L / 2).rot("x", {0: 38, 180: 20, 90: 55, 270: 30}[a]).move(0, 0, off).rot("y", a)); st.both(f, "card", cage=.03, dens=.6)


def spring_toy(st):
    """A strong spring that lost its toy."""
    n = 4.6; line = lambda k: (lambda t: np.stack([np.sin(t * TAU * n) * (.60 - .10 * t), .09 + 1.55 * np.clip((t * n - .5) / (n - 1), 0, 1), np.cos(t * TAU * n) * (.60 - .10 * t)], 1))(np.linspace(0, 1, k)); st.both(lambda d: sweep(line(HI(d, 420, 35)), .085 if d else .092, HI(d, 24, 4), up=(0, 1, 0)), "springsteel", cage=.05, dens=.8)
    st.hi(join(*[sweep(line(420)[a:b], .098, 24, up=(0, 1, 0)) for a, b in ((60, 84), (300, 320))]), "tape")


def paper_tree(st):
    """A fir folded from printed paper. Its trunk is a pencil."""
    st.both(lambda d: lathe([(.17, -.1), (.17, .95)], 6, start=30), "pencil", cage=.03, dens=.8)
    for i, (y, r, h) in enumerate(((.62, 1.06, 1.05), (1.28, .82, .95), (1.90, .58, .95))):
        def tier(d):
            n = 24; k = n if not d else n * 8; m = HI(d, 40, 1); a = np.arange(k) / k * TAU + i * .13; fold = np.abs(((a - i * .13) / TAU * 12) % 1 * 2 - 1); v = []          # 12 folds: ridge and valley
            for j in range(m + 1): t = j / m; rr = (r * (1 - t) + .03) * (1 - .17 * fold); v += list(np.stack([np.sin(a) * rr, y + h * t - .10 * (1 - fold) * (1 - t), np.cos(a) * rr], 1))
            return Geo(v, [(j * k + q, j * k + (q + 1) % k, (j + 1) * k + (q + 1) % k, (j + 1) * k + q) for j in range(m) for q in range(k)], [(j * k, (j + 1) * k) for j in range(m)])
        g = tier(True); st.hi(push(g, fbm(g.v, 3, 3, i) * .012), "treepaper"); st.lo(tier(False), "treepaper", cage=.06, dens=.85)
        st.hi(lathe([(.05, y + .30), (r * .84, y - .05)], 60).flip() if normals(lathe([(.05, y + .30), (r * .84, y - .05)], 60))[:, 1].mean() > 0 else lathe([(.05, y + .30), (r * .84, y - .05)], 60), "treepaperin"); g = lathe([(.05, y + .30), (r * .84, y - .05)], 10); st.lo(g if normals(g)[:, 1].mean() < 0 else g.flip(), "treepaperin", cage=.05, dens=.35)
    st.both(lambda d: (bevel(prism(green.gift.star(.26), .07), .012, 3) if d else prism(green.gift.star(.26), .07)).move(0, 3.02, 0), "blockyellow", cage=.02, dens=1.0)


def clock_wheel(st):
    """A wheel of a giant clock, wood with brass teeth. Origin in the middle, axis along z, so that it can turn."""
    T, R, r, h = 12, 1.30, .92, .22
    def wheel(d):
        k = T * (40 if d else 4); a = np.arange(k) / k * TAU; p = (a / TAU * T) % 1; out = R - .19 * (smoothstep(.40, .48, p) * smoothstep(1.0, .92, p) if d else (np.abs(p - .625) < .2)); v = []; rings = [(0, 1), (1, 1), (1, -1), (0, -1)] if not d else [(0, .82), (.03, 1), (.35, 1), (.40, .8), (.60, .8), (.65, 1), (.97, 1), (1, .82), (1, -.82), (.97, -1), (.5, -1), (.03, -1), (0, -.82)]
        for q, z in rings: rr = r + (out - r) * q; v += list(np.stack([np.sin(a) * rr, np.cos(a) * rr, a * 0 + z * h / 2], 1))
        m = len(rings); g = Geo(v, [(j * k + i, j * k + (i + 1) % k, ((j + 1) % m) * k + (i + 1) % k, ((j + 1) % m) * k + i) for j in range(m) for i in range(k)], [(j * k + i, j * k + (i + 1) % k) for j in range(m) for i in range(k)] + [(j * k, ((j + 1) % m) * k) for j in range(m)] if not d else []); n = normals(g); return g if (n[:, 2] * np.sign(g.v[:, 2])).mean() > 0 else g.flip()
    st.both(wheel, "wheelbrass", cage=.05, dens=.55)
    for i in range(4): st.both(lambda d: (lambda g: push(_fine(bevel(g, .02, 3), .08), lambda v: fbm(v * [1, 4, 1] + i, 1.5, 3, i) * .015) if d else Geo(g.v, [f for f in g.f if not (np.abs(np.abs(g.v[list(f)][:, 1].mean()) - .41) < .01)]))(box(.24, .82, .14)).move(0, .56, 0).rot("z", 90 * i + 20), "spokewood", cage=.04, dens=.6)
    st.both(lambda d: lathe([(0, -.19), (.26, -.19), (.26, .19), (0, .19)] if not d else fillet([(0, -.24), (.09, -.24), (.09, -.17), (.27, -.17), (.27, .17), (.09, .17), (.09, .24), (0, .24)], .015, 4), HI(d, 70, 9)).rot("x", 90), "wheelbrass", cage=.07, dens=.6)
    st.hi(join(*[ball(.035, 16, 10).move(math.sin(a) * 1.0, math.cos(a) * 1.0, s * h * .5) for a in np.linspace(0, TAU, 13)[:-1] for s in (-1, 1)]), "wheelbrass")


def surfaces():
    green.surfaces()
    for nm, a, b, wear in (("housepaint", "#e6d3a4", "#c9ad78", "#9a7448"), ("housetrim", "#4f8f8a", "#376a68", "#d8c090"), ("roofcard", "#4a7898", "#335a7c", "#c8b088"), ("cardblue", "#6a94a0", "#4c7484", "#c8a878"), ("cardsun", "#d8a850", "#b88434", "#ecd8a8"), ("card", "#c49a66", "#a27a4a", "#e0c08c"), ("claybrick", "#b87850", "#8a5236", "#d8a880")):
        s = mats.Surface(nm); i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; n = s.noise(1.8, 5); f = s.noise(10, 5, rough=.7); c = s.mix(s.ramp(n, .3, .7), b, a); c = s.mix(s.mul(i, .30 if nm == "roofcard" else 0.0), c, "#9ab0a0"); chip = s.ramp(s.add(s.mul(s.edge(.03), .75), s.mul(s.sub(f, .5), 1.2)), .44, .52); c = s.mix(s.mul(chip, .75), c, wear); c = s.mix(s.mul(s.sub(1.0, s.cavity(.20)), .8), c, "#2a1c1c"); c = s.mix(s.mul(s.ramp(s.noise(1.1, 4), .56, .72), .25), c, wear); s.finish(c, .72, s.sub(s.add(n, s.mul(f, .4)), s.mul(chip, .5)), .35, .012)
    for nm, a, b, k in (("wallmint", "#a8ccb4", "#e4e2c0", 0), ("wallsun", "#e8c880", "#f4e6c0", 1), ("wallnight", "#2f4f78", "#f0d890", 2)):
        s = mats.Surface(nm); x, y = s.axis(0), s.axis(1); n = s.noise(2, 5); stripe = s.ramp(s.math("PINGPONG", x, .10), .052, .060); dots = s.ramp(s.cells(4.5 if k == 2 else 6, random=.6 if k == 2 else .0), .16, .12); c = s.mix(stripe if k == 0 else dots, a, b); c = s.mix(s.mul(s.ramp(n, .45, .75), .35), c, "#8a6a48"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.30)), .75), c, "#2a1c20"); s.finish(c, .85, n, .2, .006)
    mats.wood("floorwood", "#c09058", "#7a5030", (1.2, 9, 9), .6); mats.wood("spokewood", "#a87848", "#6a4428", (8, 1, 8), .6); mats.wood("pencil", "#e0b040", "#b88428", (8, .6, 8), .45); mats.plain("tape", "#d8c08c", .5, vary=.25); mats.plain("ink", "#3a2430", .5); mats.plain("inkprint", "#4a3a3c", .8, vary=.5); mats.plain("blush", "#e8a080", .7); mats.plain("nose", "#d8906a", .55); mats.plain("boxinside", "#5a3c28", .9, vary=.4)
    mats.steel("springsteel", "#c0a060", .36, (3, 3, 3), "#6a4a28", metal=.75); s = mats.Surface("wheelbrass", metal=.75); n = s.noise(2.4, 5); f = s.noise(12, 5, rough=.7); c = s.mix(s.ramp(n, .3, .7), "#a8742c", "#dca648"); c = s.mix(s.mul(s.ramp(f, .56, .72), .55), c, "#6a7a58"); c = s.mix(s.mul(s.edge(.03), .7), c, "#f6d88a"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.15)), .85), c, "#2a1a14"); s.finish(c, s.add(.34, s.mul(f, .3)), s.add(n, s.mul(f, .4)), .25, .008)
    s = mats.Surface("lampshade", glow=1.0); s.soft = .5; s.finish(s.mix(s.ramp(s.axis(1), .86, .92), "#a87838", "#ffd890"), .7)
    s = mats.Surface("linen"); n = s.noise(5, 5); w = s.noise(60, 2); c = s.mix(s.ramp(n, .3, .7), "#d8c8a4", "#f6ecd2"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#7a6050"); s.finish(c, .9, s.add(w, n), .4, .01)
    s = mats.Surface("quilt"); x, z = s.axis(0), s.axis(2); chk = s.math("FRACT", s.mul(s.add(s.math("FLOOR", s.mul(x, 7)), s.math("FLOOR", s.mul(z, 7))), .5)); c = s.mix(s.ramp(chk, .2, .3), "#4f8f8a", "#e4c886"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .7), c, "#2a2430"); s.finish(c, .9, s.noise(30, 3), .4, .01)
    s = mats.Surface("sleeve"); y = s.axis(1); st_ = s.ramp(s.math("PINGPONG", y, .278), .125, .150); n = s.noise(4, 5); c = s.mix(st_, "#3f7f88", "#e8d6a4"); c = s.mix(s.mul(s.ramp(n, .45, .7), .3), c, "#8a6848"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.12)), .85), c, "#1c2430"); s.finish(c, .9, s.noise(50, 2), .3, .008)
    s = mats.Surface("moonface"); n = s.noise(3, 5); f = s.noise(12, 5, rough=.7); c = s.mix(s.ramp(n, .3, .7), "#e2c690", "#f8e8c0"); c = s.mix(s.mul(s.ramp(f, .62, .74), .5), c, "#b8925c"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.08)), .7), c, "#7a4a3a"); s.finish(c, .58, s.add(n, s.mul(f, .3)), .2, .006)
    s = mats.Surface("nightcap"); x, y = s.axis(0), s.axis(1); a = s.math("PINGPONG", s.add(y, s.mul(x, -.55)), .13); n = s.noise(4, 5); c = s.mix(s.ramp(a, .060, .070), "#2f5f86", "#e8d6a4"); c = s.mix(s.mul(s.ramp(n, .45, .7), .3), c, "#6a5a68"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.10)), .8), c, "#1a2034"); s.finish(c, .92, s.noise(50, 2), .4, .01)
    s = mats.Surface("treepaper"); y = s.axis(1); n = s.noise(2, 5); f = s.noise(9, 5, rough=.7); line = s.ramp(s.math("PINGPONG", y, .085), .012, .004); dots = s.ramp(s.cells(5.5, random=.35), .13, .10); c = s.mix(s.ramp(n, .3, .7), "#4f8a62", "#7fb07c"); c = s.mix(s.mul(line, .7), c, "#e4e6c0"); c = s.mix(s.mul(dots, .8), c, "#f0e4b8"); c = s.mix(s.mul(s.ramp(s.add(s.mul(s.edge(.03), .8), s.mul(s.sub(f, .5), .9)), .36, .50), .85), c, "#f4ecd0"); c = s.mix(s.mul(s.sub(1.0, s.cavity(.25)), .75), c, "#1c3a34"); s.finish(c, .85, n, .3, .01)
    s = mats.Surface("treepaperin"); s.finish(s.mix(s.noise(3, 4), "#8a7a54", "#c4b48a"), .9)


ALL = {"dollhouse": doll_house, "jackbox": jack_box, "boxstack": box_stack, "toyspring": spring_toy, "papertree": paper_tree, "clockwheel": clock_wheel}
VIEW = {"dollhouse": (1.9, 5.4), "jackbox": (1.8, 4.6), "boxstack": (1.3, 3.8), "toyspring": (.85, 2.3), "papertree": (1.6, 3.8), "clockwheel": (0, 3.0)}

if __name__ == "__main__":
    names = [n for n in ALL if not ONLY or n in ONLY]; st = Studio("workshop", 1024 if "small" in sys.argv else 2048, ao=.12, margin=.0024); surfaces()
    for i, n in enumerate(names): st.model(n, ((i % 3) * 12.0, 0, (i // 3) * -12.0)); ALL[n](st)
    say(st.triangles()); st.heavy(24)
    if "count" in DO: sys.exit()
    V = []
    for n in names: h, w = VIEW[n]; c = tuple(st.place[n] + [0, h, 0]); V += [(24, 14, c, w), (-160, 18, c, w)]
    for what in ("clay", "color"):
        if what in DO: st.picture(f"{OUT}/green-{what}{'-' + ONLY[0] if ONLY else ''}.png", V, clay=what == "clay", samples=20, size=520)
    if "bake" in DO: st.bake(up=1 if "fast" in sys.argv else 2, tint=(.32, .28, .40))
    if "bake" in DO or "mesh" in DO: st.write((62, 54), low=(54, 42))
