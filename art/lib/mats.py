"""The surfaces of this world. Each one reads without its color: gloss, grain, wear and relief differ."""
from studio import Surface


def enamel(name, color, worn="#8d8f94", rough=.26, wear=1.0, dirt="#3a2b26", scale=1.0, deep=None):
    """Thick baked paint over steel: soft waves in the gloss, chips on the edges, dirt in the corners, faint streaks."""
    s = Surface(name)
    cloud = s.noise(3.2 / scale, 4)
    base = s.mix(s.ramp(cloud, .3, .72), deep or color, color)
    e = s.edge(.012 * scale); n = s.noise(38 / scale, 6, rough=.7); big = s.noise(6 / scale, 2)
    chip = s.ramp(s.add(s.mul(e, .62), s.mul(s.sub(n, .5), 1.25)), .52 - .06 * wear, .58 - .06 * wear)
    chip = s.mul(chip, s.ramp(big, .36, .55))
    primer = s.ramp(s.add(s.mul(e, .62), s.mul(s.sub(n, .5), 1.25)), .44 - .06 * wear, .50 - .06 * wear)
    scr = s.noise(9 / scale, 3, s.stretch(1.2, 14, 1.2), rough=.6); scratch = s.ramp(scr, .70, .74)
    rust = s.sub(1.0, s.cavity(.05 * scale, 1.3))
    streak = s.mul(s.ramp(s.noise(5 / scale, 4, s.round_y(3.0, .35, 1)), .50, .78), .34)
    c = s.mix(s.mul(primer, .55), base, deep or worn); c = s.mix(s.mul(scratch, .25), c, "#fff6e8"); c = s.mix(chip, c, worn)
    c = s.mix(s.mul(s.ramp(rust, .1, .8), .55), c, dirt); c = s.mix(streak, c, s.mix(.5, c, dirt))
    r = s.add(s.add(rough, s.mul(cloud, .12)), s.add(s.mul(chip, .22), s.add(s.mul(s.ramp(rust, .1, .7), .35), s.mul(streak, .5))))
    h = s.sub(s.mul(s.noise(26 / scale, 2), .22), s.mul(chip, .8))
    return s.finish(c, r, h, .35, .004 * scale)


def steel(name, color="#b9bec6", rough=.34, along=(30, 1.2, 30), dark="#5d626b", metal=1.0, scale=1.0):
    """Brushed metal. `along`: how much the brush lines are squeezed on each axis."""
    s = Surface(name, metal=metal)
    lines = s.noise(12 / scale, 4, s.stretch(*along), rough=.65); cloud = s.noise(5 / scale, 3)
    e = s.edge(.008 * scale); cav = s.sub(1.0, s.cavity(.04 * scale, 1.2))
    c = s.mix(s.mul(s.ramp(lines, .3, .75), .5), color, s.mix(.5, color, dark)); c = s.mix(s.mul(e, .6), c, "#eef1f5")
    c = s.mix(s.mul(s.ramp(cav, .1, .8), .75), c, "#2b2622")
    r = s.add(s.add(rough, s.mul(s.sub(lines, .5), .35)), s.add(s.mul(s.ramp(cloud, .5, .8), .14), s.mul(cav, .3)))
    return s.finish(c, r, lines, .12, .003 * scale)


def rubber(name, color="#26242a", dust="#6b5f5c", rough=.78, scale=1.0):
    s = Surface(name); e = s.edge(.015 * scale); n = s.noise(24 / scale, 5)
    c = s.mix(s.mul(e, s.ramp(n, .35, .7)), color, dust); return s.finish(c, s.add(rough, s.mul(n, .1)), n, .25, .003 * scale)


def leather(name, color="#5b3524", light="#9a6a45", rough=.55, scale=1.0):
    s = Surface(name); g = s.cells(60 / scale, "DISTANCE_TO_EDGE", random=.9); n = s.noise(5 / scale, 5); e = s.edge(.02 * scale)
    c = s.mix(s.ramp(n, .3, .7), s.mix(.35, color, "#1d120d"), color); c = s.mix(s.mul(e, .8), c, light)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.06 * scale)), .7), c, "#1d120d")
    return s.finish(c, s.add(s.sub(rough, s.mul(e, .15)), s.mul(s.sub(n, .5), .25)), s.add(s.ramp(g, 0, .25), s.mul(n, .6)), .35, .006 * scale)


def plaster(name, color, warm="#b98d74", rough=.86, scale=1.0, soot=0.0):
    """Hand-laid lime plaster with trowel marks, damp at the foot and bare patches at the edges."""
    s = Surface(name); a = s.noise(7 / scale, 5, warp=.6); b = s.noise(30 / scale, 5); e = s.edge(.03 * scale)
    c = s.mix(s.ramp(a, .32, .68), s.mix(.30, color, warm), color)
    bare = s.ramp(s.add(s.mul(e, .5), s.sub(b, .5)), .42, .5); c = s.mix(s.mul(bare, .7), c, warm)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.16 * scale, 1.2)), .55), c, s.mix(.6, warm, "#3a2a3c"))
    return s.finish(_soot(s, c, soot), rough, s.sub(s.add(a, s.mul(b, .35)), s.mul(bare, .5)), .5, .02 * scale)


def wood(name, color, dark, along=(1, 9, 9), rough=.7, scale=1.0, soot=0.0):
    s = Surface(name); v = s.stretch(*along); g = s.noise(7 / scale, 6, v, rough=.62, warp=.4); f = s.noise(26 / scale, 3, v); e = s.edge(.02 * scale)
    c = s.mix(s.ramp(g, .32, .66), dark, color); c = s.mix(s.mul(s.ramp(f, .55, .72), .5), c, dark); c = s.mix(s.mul(e, .55), c, s.mix(.55, color, "#fff0d8"))
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.07 * scale)), .75), c, s.mix(.75, dark, "#120a12"))
    return s.finish(_soot(s, c, soot), s.add(rough, s.mul(s.sub(g, .5), .3)), s.add(g, s.mul(f, .5)), .5, .012 * scale)


def _soot(s, c, amount):
    if not amount: return c
    n = s.noise(5, 5); black = s.ramp(s.add(n, amount * .5), .52, .72); return s.mix(black, c, "#1b1619")


def shingle(name, color, dark, light, scale=1.0, soot=0.0, rough=.72):
    """Wooden roof tiles. Every tile is its own object in the detailed form, so the color changes per tile."""
    s = Surface(name)
    i = s.n.new("ShaderNodeNewGeometry").outputs["Random Per Island"]; g = s.noise(9 / scale, 5, s.stretch(6, 1.2, 1.2)); e = s.edge(.02 * scale)
    c = s.mix(i, dark, color); c = s.mix(s.mul(s.ramp(g, .5, .72), .5), c, dark); c = s.mix(s.mul(e, .7), c, light)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.09 * scale)), .8), c, s.mix(.7, dark, "#160c1c"))
    return s.finish(_soot(s, c, soot), s.add(rough, s.mul(s.sub(g, .5), .3)), g, .5, .012 * scale)


def stone(name, color, dark, light, rough=.85, scale=1.0, moss=None):
    s = Surface(name); a = s.noise(3.2 / scale, 7, warp=.5); b = s.noise(17 / scale, 6, rough=.65); e = s.edge(.035 * scale)
    c = s.mix(s.ramp(a, .3, .7), dark, color); c = s.mix(s.mul(s.ramp(b, .55, .75), .5), c, light); c = s.mix(s.mul(e, .6), c, light)
    c = s.mix(s.mul(s.sub(1.0, s.cavity(.14 * scale)), .75), c, s.mix(.7, dark, "#120e1a"))
    if moss: c = s.mix(s.ramp(s.mul(s.normal(1), s.add(s.noise(6 / scale, 5), .35)), .42, .62), c, moss)
    return s.finish(c, s.sub(rough, s.mul(s.ramp(b, .5, .7), .2)), s.add(a, s.mul(b, .5)), .7, .03 * scale)


def plain(name, color, rough=.5, metal=0.0, glow=0.0, glass=0.0, vary=.12, scale=1.0, shade=True):
    s = Surface(name, metal=metal, glow=glow, glass=glass); n = s.noise(9 / scale, 4)
    c = s.mix(s.mul(s.ramp(n, .3, .7), vary), color, "#000000")
    if shade: c = s.mix(s.mul(s.sub(1.0, s.cavity(.04 * scale)), .5), c, "#1a1220")
    return s.finish(c, s.add(rough, s.mul(s.sub(n, .5), .15)))
