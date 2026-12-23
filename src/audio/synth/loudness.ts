import { len, type Sig } from "./dsp.ts";

/** The ear's curve of ITU-R BS.1770, for 48,000 samples per second. */
function heard(x: Sig): Float64Array {
  const o = Float64Array.from(x);
  for (const [b0, b1, b2, a1, a2] of [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621],
  ]) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < o.length; i++) { const v = o[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; o[i] = y; }
  }
  return o;
}
const lufs = (power: number) => -0.691 + 10 * Math.log10(power + 1e-12);
/** The loudest 0.4 s. Short sounds count as if silence followed them. */
export function momentary(x: Sig): number {
  const y = heard(x), w = len(0.4);
  let sum = 0, best = 0;
  for (let i = 0; i < y.length; i++) { sum += y[i] * y[i]; if (i >= w) sum -= y[i - w] * y[i - w]; best = Math.max(best, sum); }
  return lufs(best / w);
}
/** Loudness of the whole signal, with the gates of the standard. */
export function integrated(x: Sig): number {
  const y = heard(x), w = len(0.4), step = len(0.1), z: number[] = [];
  for (let s = 0; s + w <= y.length; s += step) { let p = 0; for (let i = s; i < s + w; i++) p += y[i] * y[i]; z.push(p / w); }
  const mean = (a: number[]) => a.reduce((p, v) => p + v, 0) / Math.max(1, a.length);
  const loud = z.filter((p) => lufs(p) > -70), rel = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((p) => lufs(p) > rel)));
}
/** The highest value between the samples too (four times finer). */
export function truePeak(x: Sig): number {
  const taps = 12, h: number[][] = [];
  for (let p = 0; p < 4; p++) h.push(Array.from({ length: 2 * taps }, (_, i) => {
    const t = i - taps + 1 - p / 4;
    return (t === 0 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t)) * (0.5 + 0.5 * Math.cos((Math.PI * t) / taps));
  }));
  let m = 0;
  for (let i = taps; i < x.length - taps; i++) {
    if (Math.abs(x[i]) < m * 0.6) continue;
    for (const c of h) { let v = 0; for (let k = 0; k < c.length; k++) v += x[i - taps + 1 + k] * c[k]; m = Math.max(m, Math.abs(v)); }
  }
  return 20 * Math.log10(m + 1e-9);
}
