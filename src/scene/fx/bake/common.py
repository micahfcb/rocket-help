"""Shared by the bakes: tiling noise, and a gray picture written as WebP.
Needs numpy and the `cwebp` command. The maps are data, not colours."""
import os, subprocess, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, "..", "maps")


def stretch(a, lo=0.5, hi=99.5):
    """Spread the values over the full 0 to 1 range, so that thresholds behave."""
    x, y = np.percentile(a, [lo, hi])
    return np.clip((a - x) / (y - x), 0, 1)


def tiling_noise(shape, scale, rng, soft=2.0):
    """Noise that repeats on every axis. `scale` is the number of features along each axis.
    `soft` is how fast small detail gets weaker: 1.5 is grainy, 3 is smooth."""
    f = [np.fft.fftfreq(n) * n / s for n, s in zip(shape, scale)]
    r = np.sqrt(sum(g ** 2 for g in np.meshgrid(*f, indexing="ij")))
    spec = np.fft.fftn(rng.standard_normal(shape)) * np.where(r > 0, 1 / (1 + r ** soft), 0)
    return stretch(np.fft.ifftn(spec).real)


def write_gray(name, a, quality=80):
    """`a` is height x width, 0 to 1."""
    b = (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "a.pgm")
        with open(p, "wb") as f:
            f.write(b"P5\n%d %d\n255\n" % (b.shape[1], b.shape[0]) + b.tobytes())
        out = os.path.join(MAPS, name + ".webp")
        subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", str(quality), p, "-o", out], check=True)
    print(name, b.shape, os.path.getsize(out) // 1024, "kB")
