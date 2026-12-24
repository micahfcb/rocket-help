"""Turns the renders of the work folder into the small WebP files of src/ui/img. Needs Pillow.
    python art/ui/pack.py <work folder> [name ... | scene]     "scene" packs what pictures.html made: planets, boss, what to try
Every picture that is seen large has two sizes: img/ for the tablet, one pixel for each point at 1280 x 800, and img/sharp/ for sharp screens.
A soft shade is put behind solid parts, so that they stand on the picture and stay readable over bright scenes."""
import io, os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "ui", "img")

# name: (width for the tablet, quality, kind, width for sharp screens or 0, its quality). "part" gets a soft shade, "glass" and "light" keep only their light.
FILES = {
    "button-play": (280, 70, "part", 640, 74),
    **{f"button-{n}": (150, 78, "part", 310, 76) for n in ("rocket", "map", "settings", "back", "left", "right", "redo")},
    # The three other caps of the large button lie on "button-play", which has the ring.
    **{f"cap-{n}": (174, 70, "cap", 396, 74) for n in ("next", "check", "again")},
    "button-pause": (96, 80, "part", 190, 78),
    "button-done": (60, 80, "part", 120, 80), **{f"tool-{n}": (130, 78, "part", 250, 76) for n in ("wheel", "star", "ornament", "land")}, "kid": (110, 78, "face", 210, 76),
    "water": (180, 78, "part", 360, 74), "water-glass": (160, 60, "glass", 320, 60), "water-fire": (112, 46, "light"),
    "fire": (116, 80, "part", 232, 80), "slot": (116, 80, "part", 232, 80), "small-glass": (110, 60, "glass", 220, 60), "slot-fire": (88, 46, "light"),
    "pipe3": (432, 66, "part", 800, 60), "pipe4": (432, 66, "part", 800, 60),
    "launch": (230, 74, "part", 450, 72), "launch-cap": (140, 78, "part", 270, 76), "launch-fire": (112, 46, "light"),
    "heart-on": (64, 82, "part", 128, 82), "heart-off": (64, 80, "part", 128, 80),
    "heart-boss": (84, 80, "part", 160, 78), "heart-big": (300, 66, "plain", 560, 66), "gold": (80, 78, "thing", 150, 78),
    "gauge": (150, 80, "part", 294, 78), "gauge-fire": (92, 46, "light"),
    "plate": (360, 80, "part"), "strip": (330, 80, "part"),
    "port": (420, 60, "part", 900, 62), "switch-on": (150, 80, "part", 300, 76), "switch-off": (150, 80, "part", 300, 76),
    **{f"rocket{i}": (300, 74, "plain", 420, 74) for i in range(1, 6)},
    **{n: (130, 80, "thing", 256, 78) for n in ("wheel", "star", "ornament", "land", "gift", "house", "ice-house", "red-house", "green-house", "orange-house", "honey-house", "sea-house", "autumn-house", "farm-house", "race-house", "tree-house")},
    "gift1": (96, 76, "thing", 192, 76), "gift2": (96, 76, "thing", 192, 76),
    **{f"sign-{n}": (90, 80, "part", 180, 78) for n in ("next", "music", "sound", "calm", "side")},
    **{f"boss-{b}": (250, 74, "plain", 480, 70) for b in ("egg", "letters", "unicorn", "hose", "clock", "umbrella", "boot", "pot", "light", "glove")}, "boss-teeth": (250, 74, "middle", 480, 70), "loss-clock": (250, 70, "plain", 480, 66), "loss-umbrella": (250, 70, "plain", 480, 66), "loss-boot": (250, 70, "plain", 480, 66), "loss-pot": (250, 70, "plain", 480, 66), "loss-light": (250, 70, "plain", 480, 66), "loss-glove": (250, 70, "plain", 480, 66),
    # A planet in a small window: the gauge and the goals, and beside the large one on the map.
    **{f"{p}-{s}-small": (230, 52, "plain", 480, 54) for p in ("pink", "ice", "red", "green", "orange", "honey", "sea", "autumn", "farm", "race", "tree") for s in ("burning", "saved")},
    "glove": (130, 78, "part", 256, 76), "glove-flat": (190, 76, "part", 380, 74), "pointer": (156, 74, "part", 310, 72),
    "nebula": (900, 80, "plain", 1920, 82), "stars": (512, 42, "plain", 1024, 46), "sun": (420, 60, "plain", 1000, 68),
    "caustic": (128, 30, "plain"),
    "flame-strip": (720, 52, "plain", 1300, 56),
    **{f"try-{n}": (240, 62, "round", 480, 56) for n in ("spray", "spray-low", "lake", "bonk", "throw")}, **{f"do-{n}": (240, 62, "round", 480, 56) for n in ("climb", "cave", "give", "wake", "wake-low")},
    # The same steps on the ice planet.
    **{f"ice-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-eyes", "try-cut", "do-climb", "do-chunk", "do-melt", "do-cave", "do-flood", "do-wash", "do-wash-low", "do-give")},
    # And on the red one.
    **{f"red-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-meet", "try-horn", "do-climb", "do-puff", "do-breath", "do-breath-low", "do-cave", "do-gate", "do-wash", "do-wash-low", "do-calm", "do-calm-low", "do-give")},
    # And on the green one.
    **{f"green-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-bend", "try-bend-low", "try-behind", "try-behind-low", "try-nozzle", "try-nozzle-low", "do-climb", "do-lamp", "do-lamp-low", "hide",
        "do-ribbon", "do-ribbon-low", "do-paper", "do-paper-low", "do-take", "do-box", "do-box-low", "do-cave", "do-wash", "do-wash-low", "do-give")},
    # And on the orange one.
    **{f"orange-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-jam", "try-jam-low", "try-tooth", "try-tooth-low", "do-climb", "do-snap", "do-snap-low", "do-line", "do-line-low",
        "hide", "do-window", "do-window-low", "do-wash", "do-wash-low", "do-aside", "do-aside-low", "do-rinse", "do-give")},
    # And on the honey one.
    **{f"honey-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-aside", "try-aside-low", "try-door", "try-door-low", "do-climb", "do-lump", "do-lump-low", "hide", "do-lid", "do-lid-low",
        "do-test", "do-test-low", "do-wax", "do-wax-low", "do-wash", "do-wash-low", "do-rinse", "do-give")},
    # And on the sea.
    **{f"sea-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-stick", "try-stick-low", "try-belly", "try-belly-low", "do-climb", "do-buoy", "do-buoy-low", "do-light", "do-light-low", "do-tower", "do-cave",
        "do-wash", "do-wash-low", "do-back", "do-back-low", "do-aside", "do-aside-low", "do-give")},
    # And in the autumn wood.
    **{f"autumn-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-nose", "try-nose-low", "try-sole", "try-sole-low", "do-climb", "do-stream", "do-pile", "do-pile-low", "do-mill", "do-mill-low", "do-next",
        "do-cave", "do-gap", "do-gap-low", "do-back", "do-back-low", "do-aside", "do-aside-low", "do-rinse", "do-give")},
    # And among the vegetables.
    **{f"farm-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-rings", "try-rings-low", "try-under", "try-under-low", "try-soup", "try-soup-low", "do-climb", "do-sprout", "do-carrot", "do-carrot-low",
        "do-cave", "do-peek", "do-rinse", "do-give")},
    # And on the race track.
    **{f"race-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-ball", "try-ball-low", "try-go", "try-go-low", "do-climb", "do-row", "do-signal", "do-signal-low", "do-stopped", "do-stopped-low",
        "do-cave", "do-give")},
    # And on the pink tree.
    **{f"tree-{n}": (240, 62, "round", 480, 56) for n in ("try-spray", "try-spray-low", "try-lake", "try-scissors", "try-scissors-low", "try-palm", "try-palm-low", "do-climb", "do-twins", "do-real", "do-ball", "do-ball-test", "do-ball-wax",
        "do-hall", "do-cave", "do-rinse", "do-give")},
    "title": (800, 66, "part", 1600, 66), "title-fire": (200, 34, "light"),
}


# Their edges lie on a busy picture, so a coarser edge saves much and is not seen.
SOFT = ("title", "title-fire", "port", "flame-strip")


def shade(im, strength=.55, blur=.018, down=.012):
    """A soft contact shade behind the part."""
    a = im.getchannel("A")
    w = im.width
    s = a.filter(ImageFilter.GaussianBlur(w * blur))
    s = Image.fromarray((np.asarray(s).astype(float) * strength).astype("uint8"))
    under = Image.new("RGBA", im.size, (4, 6, 16, 0))
    moved = Image.new("L", im.size, 0)
    moved.paste(s, (0, round(w * down)))
    under.putalpha(moved)
    under.alpha_composite(im)
    return under


def light_only(im, gain=1.0):
    """Black becomes clear, and light keeps its colour. Laid on top, it adds light."""
    a = np.asarray(im).astype(float) / 255
    rgb = a[..., :3] * a[..., 3:]
    k = np.clip((rgb.max(-1) - .03) / .97 * gain, 0, 1)
    c = np.where(k[..., None] > .004, rgb / np.maximum(rgb.max(-1, keepdims=True), .004), 0)
    return Image.fromarray((np.dstack([c, k]) * 255).round().astype("uint8"), "RGBA")


def thing(im):
    """A found thing must read at 9 mm in a dark socket: it fills the picture, and its dark sides are lifted."""
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox())
    side = round(max(im.size) * 1.04)
    out = Image.new("RGBA", (side, side))
    out.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    a = np.asarray(out).astype(float) / 255
    lum = a[..., :3].max(-1, keepdims=True)
    lift = np.clip(lum, .02, 1) ** .62 / np.clip(lum, .02, 1)
    a[..., :3] = np.clip(a[..., :3] * lift, 0, 1)
    return Image.fromarray((a * 255).astype("uint8"), "RGBA")


def planet_spec(name):
    return (250, 56, "plain", 560, 60) if name.endswith("dark") else (370, 54, "plain", 820, 56)


def off(im):
    """The unlit version of a small sign: dark metal in the same shape."""
    a = np.asarray(im).astype(float)
    lum = a[..., :3].mean(-1, keepdims=True) / 255
    a[..., :3] = np.array([88, 104, 140]) * (.35 + .9 * lum)
    a[..., 3] *= .85
    return Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA")


def pack(work, name):
    spec = FILES.get(name) or planet_spec(name)
    sizes = [make(work, name, spec[2], spec[0], spec[1], OUT)]
    if len(spec) > 3:
        sizes.append(make(work, name, spec[2], spec[3], spec[4], os.path.join(OUT, "sharp")))
    return sizes


def make(work, name, kind, width, quality, out):
    im = Image.open(os.path.join(work, (f"button-{name[4:]}" if kind == "cap" else name.removesuffix("-small")) + ".png")).convert("RGBA")
    if kind == "cap":  # the middle of the button, as large as CAP in src/ui/stage.css
        im = im.crop([round(v * im.width) for v in (.19, .19, .81, .81)]).convert("RGB")
    if kind == "thing":
        im = thing(im)
    if kind == "middle":  # as large as it can be, without its spring, which only the game shows
        l, t, r, b = im.getbbox(); b = min(b, t + (r - l)); k = max(r - l, b - t) * 1.04; x, y = (l + r) / 2, (t + b) / 2
        im = im.crop([round(v) for v in (x - k / 2, y - k / 2, x + k / 2, y + k / 2)])
    if kind == "face":
        im = im.crop([round(v * im.width) for v in (.21, .07, .73, .59)])
    assert im.width >= width, f"{name} is drawn too small: {im.width} for {width}"
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    if kind == "part":
        im = shade(im)
    elif kind == "round":  # seen through a round window: the corners are never shown
        y, x = np.mgrid[0:width, 0:width]
        a = np.asarray(im).copy()
        a[np.hypot(x - width / 2, y - width / 2) > width * .507] = (20, 16, 44, 255)
        im = Image.fromarray(a).convert("RGB")
    elif kind == "glass":
        im = light_only(im.filter(ImageFilter.GaussianBlur(width * .012)), .8)
    elif kind == "light":
        im = light_only(im, .62 if name == "water-fire" else .85)
    os.makedirs(out, exist_ok=True)
    f = os.path.join(out, name + ".webp")
    im.save(f, "WEBP", quality=quality, method=6, alpha_quality=50 if name in SOFT or name.endswith(("-saved", "-burning", "-dark", "-small")) else 74)
    return os.path.getsize(f)


if __name__ == "__main__":
    work, names = sys.argv[1], sys.argv[2:]
    # Small signs that come from other pictures.
    strip = os.path.join(work, "flame-strip.png")
    if os.path.exists(strip):
        one = Image.open(strip).convert("RGBA")
        k = one.width // 10
        one = one.crop((k * 4, 0, k * 5, one.height)).resize((86, 96), Image.LANCZOS)
        one.save(os.path.join(OUT, "flame.webp"), "WEBP", quality=80, method=6)
        off(one).save(os.path.join(OUT, "flame-off.webp"), "WEBP", quality=70, method=6)
    for name in ("gift", "house"):
        f = os.path.join(work, name + ".png")
        if os.path.exists(f):
            off(Image.open(f).convert("RGBA").resize((120, 120), Image.LANCZOS)).save(os.path.join(OUT, name + "-off.webp"), "WEBP", quality=70, method=6)
    tries = [n for n in FILES if n.startswith(("try-", "do-", "ice-try", "ice-do", "red-try", "red-do", "green-try", "green-do", "green-hide", "orange-try", "orange-do", "orange-hide", "honey-try", "honey-do", "honey-hide", "sea-try", "sea-do", "autumn-try", "autumn-do", "farm-try", "farm-do", "race-try", "race-do", "tree-try", "tree-do"))]
    if names == ["scene"]:
        names = []
        FILES = {n: FILES[n] for n in tries + ["boss-egg", "boss-letters", "boss-unicorn", "boss-hose", "boss-teeth", "kid"]}
    planets = [f[:-4] for f in sorted(os.listdir(work)) if f.endswith(("-saved.png", "-burning.png", "-dark.png"))]
    total = [0, 0]
    for name in names or [n for n in FILES if os.path.exists(os.path.join(work, (f"button-{n[4:]}" if FILES[n][2] == "cap" else n.removesuffix("-small")) + ".png"))] + planets:
        size = pack(work, name)
        total = [total[0] + size[0], total[1] + size[-1]]
        print(f"{size[0] / 1024:6.1f} {size[-1] / 1024:6.1f} kB  {name}")
    print(f"{total[0] / 1024:6.1f} {total[1] / 1024:6.1f} kB  together: tablet, sharp")
