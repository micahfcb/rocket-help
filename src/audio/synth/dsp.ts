/**
 * The workbench for all sounds: pure functions on arrays of samples, with a seeded chance.
 * It runs only at the desk (build.ts), never in the game. The game plays the finished files.
 */
export const SR = 48000;
export type Sig = Float32Array<ArrayBuffer>;
export type Curve = number | ((t: number) => number);
export type Rng = () => number;

export const len = (s: number) => Math.round(s * SR);
export const silence = (s: number): Sig => new Float32Array(len(s));
const at = (c: Curve, t: number) => (typeof c === "number" ? c : c(t));

export function rng(seed: number): Rng {
  let a = (seed * 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const pick = <T>(r: Rng, list: readonly T[]) => list[Math.floor(r() * list.length)];
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const db = (x: number) => 10 ** (x / 20);

// ------------------------------------------------------------ curves

/** Straight lines between points [time, value]. */
export const lin = (...p: [number, number][]) => (t: number) => {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (t < p[i][0]) {
      const [t0, a] = p[i - 1], [t1, b] = p[i];
      return a + ((b - a) * (t - t0)) / (t1 - t0);
    }
  }
  return p[p.length - 1][1];
};
/** The same by equal ratios: for frequencies, and for levels that the ear hears as even. */
export const geo = (...p: [number, number][]) => {
  const f = lin(...p.map(([t, v]) => [t, Math.log(Math.max(v, 1e-5))] as [number, number]));
  return (t: number) => Math.exp(f(t));
};
/** Fast rise, then a natural decay: `fall` is the time to -60 dB. */
export const hit = (rise: number, fall: number) => (t: number) =>
  t < 0 ? 0 : t < rise ? Math.sin((t / rise) * Math.PI / 2) : Math.exp((-6.9 * (t - rise)) / fall);
/** Swell, hold, fade, with round corners. */
export const swell = (rise: number, hold: number, fall: number) => (t: number) => {
  const s = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  return t < rise ? s(t / rise) : t < rise + hold ? 1 : s(1 - (t - rise - hold) / fall);
};
/** Slow wandering between -1 and 1. */
export function wander(r: Rng, rate: number, seconds: number) {
  const v = Float32Array.from({ length: Math.ceil(rate * seconds) + 4 }, () => r() * 2 - 1);
  return (t: number) => {
    const x = Math.max(0, t * rate), i = Math.min(v.length - 2, Math.floor(x)), f = x - i, u = f * f * (3 - 2 * f);
    return v[i] + (v[i + 1] - v[i]) * u;
  };
}

// ------------------------------------------------------------ sources

export function noise(seconds: number, r: Rng, color: "white" | "pink" | "brown" = "white"): Sig {
  const o = silence(seconds);
  let b0 = 0, b1 = 0, b2 = 0, w = 0;
  for (let i = 0; i < o.length; i++) {
    const x = r() * 2 - 1;
    if (color === "white") o[i] = x;
    else if (color === "pink") {
      b0 = 0.99765 * b0 + x * 0.099046; b1 = 0.963 * b1 + x * 0.2965164; b2 = 0.57 * b2 + x * 1.0526913;
      o[i] = (b0 + b1 + b2 + x * 0.1848) * 0.28;
    } else { w = w * 0.996 + x * 0.06; o[i] = w; }
  }
  return o;
}

export function sine(seconds: number, f: Curve, amp: Curve = 1, phase = 0): Sig {
  const o = silence(seconds);
  let p = phase;
  for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = Math.sin(p * 2 * Math.PI) * at(amp, t); p += at(f, t) / SR; }
  return o;
}
/** A saw without harsh mirror tones (polyBLEP). */
export function saw(seconds: number, f: Curve, amp: Curve = 1, phase = 0): Sig {
  const o = silence(seconds);
  let p = phase % 1;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, d = at(f, t) / SR;
    let v = 2 * p - 1;
    if (p < d) { const x = p / d; v -= x + x - x * x - 1; } else if (p > 1 - d) { const x = (p - 1) / d; v -= x * x + x + x + 1; }
    o[i] = v * at(amp, t);
    p += d; if (p >= 1) p -= 1;
  }
  return o;
}
/** A struck body: partials [ratio, level, decay seconds]. */
export function modes(seconds: number, f: number, parts: readonly (readonly [number, number, number])[], r: Rng, bend: Curve = 1): Sig {
  const o = silence(seconds);
  for (const [ratio, level, decay] of parts) {
    const w = f * ratio;
    if (w > SR * 0.45) continue;
    let p = r();
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      o[i] += Math.sin(p * 2 * Math.PI) * level * Math.exp((-6.9 * t) / decay) * Math.min(1, t / 0.0006);
      p += (w * at(bend, t)) / SR;
    }
  }
  return o;
}

// ------------------------------------------------------------ shaping

/** A two-pole filter whose frequency may move while it runs (state variable, trapezoid). */
export function filter(x: Sig, kind: "low" | "high" | "band", f: Curve, q: Curve = 0.707): Sig {
  const o = new Float32Array(x.length);
  let a = 0, b = 0, g = 0, k = 1, n = 1;
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) {
      const t = i / SR;
      g = Math.tan(Math.PI * Math.min(0.46, Math.max(10, at(f, t)) / SR)); k = 1 / at(q, t); n = 1 / (1 + g * (g + k));
    }
    const v3 = x[i] - b, v1 = n * a + g * n * v3, v2 = b + g * v1;
    a = 2 * v1 - a; b = 2 * v2 - b;
    o[i] = kind === "low" ? v2 : kind === "band" ? v1 * k : x[i] - k * v1 - v2;
  }
  return o;
}
export const low = (x: Sig, f: Curve, q?: Curve) => filter(x, "low", f, q);
export const high = (x: Sig, f: Curve, q?: Curve) => filter(x, "high", f, q);
export const band = (x: Sig, f: Curve, q?: Curve) => filter(x, "band", f, q);

export const gain = (x: Sig, g: Curve): Sig => x.map((v, i) => v * at(g, i / SR));
export const sat = (x: Sig, drive: number): Sig => x.map((v) => Math.tanh(v * drive) / Math.tanh(drive));
/** Adds `x` into `out` at a time. */
export function put(out: Sig, x: Sig, time = 0, g = 1): Sig {
  const s = len(time);
  for (let i = Math.max(0, -s); i < x.length && i + s < out.length; i++) out[i + s] += x[i] * g;
  return out;
}
export function mix(seconds: number, ...parts: [Sig, number?, number?][]): Sig {
  const o = silence(seconds);
  for (const [x, g = 1, time = 0] of parts) put(o, x, time, g);
  return o;
}
export function peak(x: Sig) { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; }
export const rms = (x: Sig) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
export const level = (x: Sig, to = 1): Sig => { const p = peak(x) || 1; return x.map((v) => (v * to) / p); };
export function fade(x: Sig, start = 0.001, end = 0.03): Sig {
  const a = len(start), b = len(end), o = x.slice();
  for (let i = 0; i < a && i < o.length; i++) o[i] *= i / a;
  for (let i = 0; i < b && i < o.length; i++) o[o.length - 1 - i] *= i / b;
  return o;
}
/** Cuts `seconds` out of a longer sound so that its end runs into its start. `x` must be `over` longer. */
export function loop(x: Sig, seconds: number, over = 0.35): Sig {
  const n = len(seconds), m = len(over), o = x.slice(0, n);
  for (let i = 0; i < m; i++) {
    const k = i / m; // noise adds by power, so the two weights lie on a circle
    o[i] = x[i] * Math.sin((k * Math.PI) / 2) + (x[n + i] ?? 0) * Math.cos((k * Math.PI) / 2);
  }
  return o;
}

/** Makes a deep sound readable on a speaker without bass: overtones first, then less of the bottom. */
export const lift = (x: Sig, drive = 2.5, bottom = 0.45): Sig => { const y = sat(level(x), drive), h = high(y, 480); return y.map((v, i) => v * bottom + h[i] * 1.3); };

/** A room, baked into the sound: eight crossed delay lines that lose their highs. */
export function room(x: Sig, wet: number, size: number, decay: number, dark: number, tail = decay * 0.8, pre = 0.008): Sig {
  const o = new Float32Array(x.length + len(tail));
  const base = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0683, 0.0797];
  const lines = base.map((b) => new Float32Array(len(b * size)));
  const pos = lines.map(() => 0), lp = lines.map(() => 0);
  const g = lines.map((l) => 10 ** ((-3 * l.length) / SR / decay));
  const c = Math.exp((-2 * Math.PI * dark) / SR), p = len(pre);
  // Two all-pass steps smear the start, so that no single echo sticks out.
  const ap = [len(0.0051), len(0.0127)].map((n) => ({ b: new Float32Array(n), i: 0 }));
  let hp = 0, last = 0;
  for (let i = 0; i < o.length; i++) {
    let v = i - p >= 0 && i - p < x.length ? x[i - p] : 0;
    for (const a of ap) { const d = a.b[a.i]; const u = v + d * 0.6; a.b[a.i] = u; v = d - u * 0.6; a.i = (a.i + 1) % a.b.length; }
    let sum = 0, out = 0;
    const y: number[] = [];
    for (let k = 0; k < 8; k++) { lp[k] = lines[k][pos[k]] * (1 - c) + lp[k] * c; y[k] = lp[k] * g[k]; sum += y[k]; out += k % 2 ? y[k] : -y[k]; }
    for (let k = 0; k < 8; k++) { lines[k][pos[k]] = v + y[k] - sum * 0.25; pos[k] = (pos[k] + 1) % lines[k].length; }
    hp = 0.985 * (hp + out - last); last = out; // no mud under about 115 Hz
    o[i] = (i < x.length ? x[i] : 0) + hp * wet;
  }
  return o;
}

// ------------------------------------------------------------ nature

/** One air bubble in water: a sine that rises while it dies. Small means high and short. */
export function bubble(f: number, decay: number, rise = 0.6): Sig {
  const s = decay * 1.1;
  return sine(s, (t) => f * (1 + (rise * t) / decay), (t) => Math.min(1, t / 0.0015) * Math.exp((-5.5 * t) / decay) * Math.min(1, (s - t) / 0.004));
}
/** A crowd of bubbles. `rate` per second. */
export function bubbles(seconds: number, r: Rng, rate: Curve, lo: number, hi: number, amp: Curve = 1): Sig {
  const o = silence(seconds);
  for (let t = 0; t < seconds;) {
    const n = Math.max(0.5, at(rate, t));
    t += -Math.log(1 - r()) / n;
    const u = r() ** 0.8, f = lo * (hi / lo) ** u;
    put(o, bubble(f, 0.03 + 28 / f, between(r, 0.15, 0.9)), t, at(amp, t) * between(r, 0.25, 1) * (lo / f) ** 0.35);
  }
  return o;
}
/** Many tiny impacts of drops, each a short grain of filtered noise. */
export function patter(seconds: number, r: Rng, rate: Curve, lo: number, hi: number, grain = 0.006, amp: Curve = 1): Sig {
  const o = silence(seconds), n = noise(1, r);
  for (let t = 0; t < seconds;) {
    t += -Math.log(1 - r()) / Math.max(0.5, at(rate, t));
    const f = lo * (hi / lo) ** r(), L = len(grain * between(r, 0.6, 1.8)), s = Math.floor(r() * (n.length - L)), a = at(amp, t) * r() ** 1.6, st = len(t);
    let y1 = 0, y2 = 0; // a small resonator
    const R = 0.93, w = 2 * Math.cos((2 * Math.PI * f) / SR) * R;
    for (let i = 0; i < L && st + i < o.length; i++) {
      const e = Math.min(1, i / 12) * (1 - i / L) ** 2, y = n[s + i] * e + w * y1 - R * R * y2;
      y2 = y1; y1 = y; o[st + i] += y * a * 0.09;
    }
  }
  return o;
}
/** Wood that snaps in the heat: a sharp crack with a short knock of the log. */
export function snap(r: Rng, size: number): Sig {
  const s = 0.05 + size * 0.09, o = silence(s), f = between(r, 700, 1500) / (0.6 + size);
  put(o, gain(high(noise(s, r), 1800), hit(0.0003, 0.006 + size * 0.016)), 0, 1);
  put(o, modes(s, f, [[1, 0.7, 0.05 + size * 0.07], [1.83, 0.5, 0.035], [2.71, 0.4, 0.025], [4.2, 0.25, 0.015]], r), 0.0004, 0.8);
  return fade(o, 0, 0.01);
}
export function crackle(seconds: number, r: Rng, rate: number, big: number): Sig {
  const o = silence(seconds);
  for (let t = 0; t < seconds;) {
    t += -Math.log(1 - r()) / rate;
    const burst = r() < 0.25 ? 2 + Math.floor(r() * 5) : 1; // snaps come in little groups
    for (let k = 0; k < burst; k++) put(o, snap(r, r() ** 3 * big), t + k * between(r, 0.012, 0.05), 0.15 + 0.85 * r() ** 2.5);
  }
  return o;
}

// ------------------------------------------------------------ voices

type Vowel = readonly [number, number, number, number];
/** Formants of an adult. `size` in voice() scales them: 1.3 is a small child, 0.55 a giant. */
export const VOWELS = {
  a: [800, 1250, 2600, 3500], e: [480, 1950, 2600, 3500], i: [300, 2250, 3000, 3700],
  o: [460, 850, 2500, 3400], u: [330, 760, 2300, 3300], m: [260, 1000, 2200, 3300],
} satisfies Record<string, Vowel>;

/** A singing or calling throat. `path` lists vowels over time, and the mouth glides between them. */
export function voice(seconds: number, f: Curve, amp: Curve, path: [number, keyof typeof VOWELS][], r: Rng, opt: { size?: number; breath?: number; rough?: number; vibrato?: number; tilt?: number } = {}): Sig {
  const { size = 1, breath = 0.08, rough = 0, vibrato = 0.012, tilt = 1400 } = opt;
  const drift = wander(r, 9, seconds), vr = between(r, 5, 6.2), vp = r(), slow = wander(r, 28, seconds);
  const pitch = (t: number) => at(f, t) * (1 + vibrato * Math.min(1, t * 4) * Math.sin(2 * Math.PI * (vr * t + vp)) + 0.008 * drift(t) + rough * 0.09 * slow(t));
  const src = low(saw(seconds, pitch), (t) => tilt + at(f, t) * 1.5, 0.6);
  if (rough) for (let i = 0; i < src.length; i++) src[i] *= 1 - rough * 0.5 * (1 + Math.sin((2 * Math.PI * 29 * i) / SR + 3 * slow(i / SR)));
  put(src, noise(seconds, r, "pink"), 0, breath);
  const out = silence(seconds), levels = [1, 0.75, 0.42, 0.25], q = [7, 10, 12, 12];
  for (let k = 0; k < 4; k++) {
    const freq = lin(...path.map(([t, v]) => [t, VOWELS[v][k] * size] as [number, number]));
    put(out, band(src, freq, q[k]), 0, levels[k]);
  }
  return gain(out, amp);
}
