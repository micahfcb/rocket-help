"""The title picture, the home screen icons and the social picture, from the pictures that the game's own scene made.
First:  src/ui/dev/pictures.html (README.md says how)
Then:   python art/ui/icon.py <work folder>          (Pillow and numpy)"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

W = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
ICONS, IMG = os.path.join(HERE, "..", "..", "public", "icons"), os.path.join(HERE, "..", "..", "src", "ui", "img")
load = lambda n: Image.open(os.path.join(W, n + ".png")).convert("RGBA")

SHARP = 4 / 3
WIDE, HIGH = 1920, 800            # the title picture. Screens show its right part
ROCKET = (837, 288, 1576, 880)    # left, top, right, bottom of the rocket's box in it. The same box is in src/ui/screens.css and in pictures.ts


def trim(im, edge=8):
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > edge else 0).getbbox())


def lighter(im):
    a = np.asarray(im).astype(float) / 255
    a[..., :3] = np.clip(a[..., :3] ** .82 * 1.12, 0, 1)
    return Image.fromarray((a * 255).astype("uint8"), "RGBA")


def shadow(canvas, im, at, blur, strength):
    s = Image.new("RGBA", im.size, (4, 6, 22, 0))
    s.putalpha(im.getchannel("A").point(lambda v: int(v * strength)))
    pad = Image.new("RGBA", canvas.size)
    pad.paste(s, at)
    canvas.alpha_composite(pad.filter(ImageFilter.GaussianBlur(blur)))


def webp(im, name, quality, sharp=False, **more):
    f = os.path.join(IMG, "sharp" if sharp else "", name + ".webp")
    im.save(f, "WEBP", quality=quality, method=6, **more)
    print(f"{os.path.getsize(f) / 1024:6.1f} kB  {name} {im.size}{' sharp' if sharp else ''}")


def title():
    """Each picture for the tablet, and once more for sharp screens, SHARP times as wide."""
    large = load("poster")
    assert large.width >= WIDE * SHARP, "drawn too small"
    poster = large.resize((WIDE, HIGH), Image.LANCZOS)
    x0, y0, x1, y1 = ROCKET

    def rocket(k):
        a = np.asarray(load("poster-rocket").resize((round((x1 - x0) * k), round((y1 - y0) * k)), Image.LANCZOS)).copy()
        a[a[..., 3] < 10] = 0       # the points of nearly clear water mist cost much and show little
        return Image.fromarray(a, "RGBA")

    webp(poster.convert("RGB"), "cover", 56)
    webp(large.resize((round(WIDE * SHARP), round(HIGH * SHARP)), Image.LANCZOS).convert("RGB"), "cover", 46, True)
    layer = rocket(1)
    webp(layer, "cover-rocket", 58, alpha_quality=60)
    webp(rocket(SHARP), "cover-rocket", 50, True, alpha_quality=50)
    for n in ("ornament", "present", "star"):
        t = load(f"poster-{n}"); box = t.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        assert min(box[0], box[1], t.width - box[2], t.height - box[3]) > 4, f"{n} is cut off: give it a larger span"
        t = lighter(trim(t))
        for size, sharp in ((160, False), (300, True)):
            k = min(1, size / max(t.size))
            webp(t.resize((round(t.width * k), round(t.height * k)), Image.LANCZOS), f"cover-{n}", 66 if not sharp else 58, sharp, alpha_quality=70)
    poster.alpha_composite(layer.crop((0, 0, layer.width, HIGH - y0)), (x0, y0))
    return poster


def icons():
    big = load("icon")
    for name, px in (("icon-512", 512), ("icon-192", 192), ("apple-touch-icon", 180)):
        big.convert("RGB").resize((px, px), Image.LANCZOS).quantize(255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(ICONS, name + ".png"), optimize=True)


def social(poster):
    k = 630 / HIGH
    wide = poster.resize((round(WIDE * k), 630), Image.LANCZOS)
    wide = wide.crop((wide.width - 1200 - 120, 0, wide.width - 120, 630))
    t = trim(load("title"), 20); t = t.resize((590, round(t.height * 590 / t.width)), Image.LANCZOS)
    shadow(wide, t, (48, 44), 14, .7)
    wide.alpha_composite(t, (48, 38))
    wide.convert("RGB").save(os.path.join(ICONS, "social.jpg"), quality=84, optimize=True, progressive=True)


whole = title()
icons()
social(whole)
for f in sorted(os.listdir(ICONS)):
    print(f"{os.path.getsize(os.path.join(ICONS, f)) / 1024:6.1f} kB  {f}")
