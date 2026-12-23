import type { V3 } from "../contract.ts";

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const clamp01 = (x: number) => clamp(x, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
/** Moves `a` toward `b` by at most `step`. */
export const toward = (a: number, b: number, step: number) => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));
/** The share of the way to the goal that a spring of this sharpness covers in dt. The same at every rate. */
export const ease = (sharpness: number, dt: number) => 1 - Math.exp(-sharpness * dt);

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const set = (out: V3, a: V3) => { out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; };

/** The part of `v` along the ground whose normal is `n`, as a unit vector. */
export const tangent = (v: V3, n: V3): V3 => {
  const t = add(v, n, -dot(v, n));
  if (len(t) > 1e-6) return norm(t);
  // `v` points straight up or down: any direction along the ground will do.
  return norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
};
/** Turns `v` around the unit axis `k`. */
export const rotate = (v: V3, k: V3, angle: number): V3 => {
  const c = Math.cos(angle), s = Math.sin(angle), x = cross(k, v), d = dot(k, v) * (1 - c);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
};
/** Angle between two unit vectors, in radians. */
export const angle = (a: V3, b: V3) => Math.acos(clamp(dot(a, b), -1, 1));
/** Signed turn from `a` to `b` around the axis `n`. Positive is to the left when n points up. */
export const turn = (a: V3, b: V3, n: V3) => Math.atan2(dot(cross(a, b), n), dot(a, b));
