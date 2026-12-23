"""Surfaces along a line: ribbons, leaves and planks. Used by the pack of the green planet (green.py, gift.py, workshop.py)."""
import math
import numpy as np
from geo import *

HI = lambda d, a, b: a if d else b
ARR = lambda *p: np.array(p, float)
GLOBE = 16.0
unit = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(np.asarray(v, float), axis=-1, keepdims=True), 1e-9)


def ground(x, z): return np.sqrt(np.maximum(GLOBE ** 2 - np.asarray(x, float) ** 2 - np.asarray(z, float) ** 2, 0)) - GLOBE


class Band:
    """A surface along a line: s from -1 to 1 across, t from 0 to 1 along.
    side: the direction of s at every control point. width: half width over t. cup: how far the edges rise. fork: how deep the end is notched."""
    def __init__(b, points, side, width, cup=0.0, fork=0.0, wave=None, raw=False):
        """raw: the 400 places are given, not control points of a curve."""
        points = np.asarray(points, float); side = np.asarray(side, float); side = np.repeat(side[None], len(points), 0) if side.ndim == 1 else side
        if raw: b.p, s = points, side
        else: d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]); b.p = spline(points, 400); s = np.stack([np.interp(np.linspace(0, 1, 400), d / d[-1], side[:, i]) for i in range(3)], 1)
        b.t = unit(np.gradient(b.p, axis=0)); b.s = unit(s - b.t * (s * b.t).sum(1)[:, None]); b.n = np.cross(b.t, b.s)
        b.w = width if callable(width) else (lambda q: np.full(np.shape(q), float(width))); b.cup, b.fork, b.wave = cup, fork, wave
        b.length = float(np.sum(np.linalg.norm(np.diff(b.p, axis=0), axis=1)))

    def like(b, points, side):
        """The same ribbon in another pose."""
        return Band(points, side, b.w, b.cup, b.fork, b.wave, raw=True)

    def at(b, s, t, lift=0.0):
        s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float)); q = np.clip(t * (1 - b.fork * (1 - np.abs(s)) * smoothstep(.5, 1, t)), 0, 1) * 399
        i = np.clip(q.astype(int), 0, 398); f = (q - i)[..., None]; L = lambda a: a[i] * (1 - f) + a[i + 1] * f; n = unit(L(b.n)); w = b.w(t)
        cup = b.cup(t) if callable(b.cup) else b.cup; h = lift + cup * w * s * s + (b.wave(s, t) if b.wave else 0)
        return L(b.p) + L(b.s) * (w * s)[..., None] + n * np.asarray(h)[..., None]


def steps(b, n, even=0.6):
    """Places along a band for its light form: more of them where the line bends."""
    turn = np.concatenate([[0], np.arccos(np.clip((b.t[1:] * b.t[:-1]).sum(1), -1, 1))]); k = np.cumsum(turn / max(turn.sum(), 1e-6) + even / 400); k = (k - k[0]) / (k[-1] - k[0]); return np.interp(np.linspace(0, 1, n + 1), k, np.linspace(0, 1, 400))


def table(ns, nt, s0=-1, s1=1, t0=0, t1=1): return np.meshgrid(np.linspace(s0, s1, ns + 1), np.linspace(t0, t1, nt + 1))


def patch(b, S, T, lift=0.0, flip=False):
    """A piece of a band. S and T are tables of the same shape (rows along t, columns along s)."""
    r, c = S.shape; v = b.at(S, T, lift).reshape(-1, 3); f = [(j * c + i, (j + 1) * c + i, (j + 1) * c + i + 1, j * c + i + 1) for j in range(r - 1) for i in range(c - 1)]
    return Geo(v, [q[::-1] for q in f] if flip else f)


def thick(b, ns, nt, h, relief=None, edge=None):
    """A band as a solid: front, back, and the narrow rim between them. relief(s, t) raises both faces. edge(sign, t) moves the rim outward."""
    S, T = table(ns, nt); r = relief(S, T) if relief is not None else 0.0
    if edge is not None: S = S * (1 + edge(np.sign(S), T) * smoothstep(.75, 1, np.abs(S)))
    a = b.at(S, T, h / 2 + r).reshape(-1, 3); z = b.at(S, T, -h / 2 + r).reshape(-1, 3); c = ns + 1; n = len(a); f = [(j * c + i, (j + 1) * c + i, (j + 1) * c + i + 1, j * c + i + 1) for j in range(nt) for i in range(ns)]
    f += [tuple(i + n for i in q[::-1]) for q in f]; rim = [j * c for j in range(nt + 1)] + [nt * c + i for i in range(1, ns + 1)] + [j * c + ns for j in range(nt - 1, -1, -1)] + [i for i in range(ns - 1, 0, -1)]; m = len(rim)
    f += [(rim[i], rim[i] + n, rim[(i + 1) % m] + n, rim[(i + 1) % m]) for i in range(m)]
    return Geo(np.vstack([a, z]), f, [(rim[i] + k, rim[(i + 1) % m] + k) for i in range(m) for k in (0, n)])


def two_sided(b, ns, nt, gap=.004, T=None):
    """The light form: a front and a back without a rim."""
    S, Q = table(ns, nt); Q = np.repeat((steps(b, nt) if T is None else T)[:, None], ns + 1, 1); a = patch(b, S, Q, gap); z = patch(b, S, Q, -gap, True)
    for g in (a, z): g.seams = [(0, 1)]
    return a, z
