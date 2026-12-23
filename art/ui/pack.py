"""Turns the renders of the work folder into the small WebP files of src/ui/img. Needs Pillow.
    python art/ui/pack.py <work folder> [name ... | scene]     "scene" packs what pictures.html made: planets, boss, what to try
A soft shade is put behind solid parts, so that they stand on the picture and stay readable over bright scenes."""
import io, os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "ui", "img")

# name: (width in pixels, quality, kind). "part" gets a soft shade, "glass" and "light" keep only their light.
FILES = {
    "water": (352, 74, "part"), "water-glass": (320, 60, "glass"), "water-fire": (150, 50, "light"),
    "fire": (232, 80, "part"), "slot": (232, 80, "part"), "small-glass": (200, 60, "glass"), "slot-fire": (110, 50, "light"),
    "pipe3": (560, 64, "part"), "pipe4": (560, 64, "part"),
    "launch": (330, 72, "part"), "launch-cap": (230, 78, "part"), "launch-fire": (150, 50, "light"),
    "knob": (200, 80, "part"), "pointer": (220, 70, "part"), "lamp": (440, 70, "part"),
    "heart-on": (128, 82, "part"), "heart-off": (128, 80, "part"),
    "heart-boss": (150, 80, "part"), "heart-big": (360, 66, "plain"), "gold": (120, 80, "thing"),
    "gauge": (288, 80, "part"), "gauge-fire": (120, 50, "light"),
    "plate": (360, 80, "part"), "strip": (330, 80, "part"),
    "port": (440, 68, "part"), "switch-on": (150, 80, "part"), "switch-off": (150, 80, "part"),
    **{f"rocket{i}": (300, 74, "plain") for i in range(1, 6)},
    **{n: (160, 82, "thing") for n in ("wheel", "star", "ornament", "land", "gift", "house")},
    **{f"boss-{b}": (330, 72, "plain") for b in ("egg", "letters", "unicorn", "ess", "teeth")},
    **{f"sign-{n}": (190, 80, "part") for n in ("play", "next", "check", "again")},
    "glove": (210, 74, "part"),
    "nebula": (760, 74, "plain"), "stars": (512, 60, "plain"), "sun": (520, 66, "plain"),
    "caustic": (128, 46, "plain"),
    "flame-strip": (900, 58, "plain"),
    **{f"try-{n}": (330, 58, "round") for n in ("spray", "spray-low", "lake", "bonk", "throw")},
    "title": (1060, 68, "part"), "title-fire": (330, 40, "light"),
}


# Their edges lie on a busy picture, so a coarser edge saves much and is not seen.
SOFT = ("title", "title-fire", "lamp", "port", "flame-strip")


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
    return (260 if name.endswith("dark") else 380, 64, "plain")


def off(im):
    """The unlit version of a small sign: dark metal in the same shape."""
    a = np.asarray(im).astype(float)
    lum = a[..., :3].mean(-1, keepdims=True) / 255
    a[..., :3] = np.array([88, 104, 140]) * (.35 + .9 * lum)
    a[..., 3] *= .85
    return Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA")


def pack(work, name, spec=None):
    width, quality, kind = spec or FILES.get(name) or planet_spec(name)
    im = Image.open(os.path.join(work, name + ".png")).convert("RGBA")
    if kind == "thing":
        im = thing(im)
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
    os.makedirs(OUT, exist_ok=True)
    f = os.path.join(OUT, name + ".webp")
    im.save(f, "WEBP", quality=quality, method=6, alpha_quality=50 if name in SOFT or name.endswith(("-saved", "-burning", "-dark")) else 74)
    return os.path.getsize(f)


if __name__ == "__main__":
    work, names = sys.argv[1], sys.argv[2:]
    total = 0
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
    tries = [n for n in FILES if n.startswith("try-")]
    if names == ["scene"]:
        names = []
        FILES = {n: FILES[n] for n in tries + ["boss-egg"]}
    planets = [f[:-4] for f in sorted(os.listdir(work)) if f.endswith(("-saved.png", "-burning.png", "-dark.png"))]
    for name in names or [n for n in FILES if os.path.exists(os.path.join(work, n + ".png"))] + planets:
        size = pack(work, name)
        total += size
        print(f"{size / 1024:6.1f} kB  {name}")
    print(f"{total / 1024:6.1f} kB  together")
