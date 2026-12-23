import { band, between, fade, gain, geo, high, hit, lin, mix, modes, noise, put, room, silence, sine, type Rng } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** A switch of enamelled metal under glass. */
const key = (r: Rng, metal: number, glass: number, ring: number) => mix(0.35,
  [gain(band(noise(0.35, r), 3200, 1), hit(0.0003, 0.012)), 0.9],
  [modes(0.35, metal, [[1, 1, 0.07], [1.59, 0.6, 0.05], [2.8, 0.35, 0.03]], r), 0.45],
  [modes(0.35, glass, [[1, 0.8, ring], [2.65, 0.35, ring * 0.5]], r), 0.35, 0.012]);

export const screens: Recipe[] = [
  { name: "tap", takes: 2, lufs: -23, note: 84, make: (r) => fade(key(r, 640 * between(r, 0.98, 1.02), 1046.5, 0.14), 0, 0.06) },
  { name: "back", lufs: -24, note: 79, make: (r) => fade(key(r, 480, 784, 0.12), 0, 0.06) },
  {
    name: "choose", lufs: -19, note: 72,
    make(r) {
      const s = 1.1, x = mix(s, [key(r, 520, 1046.5, 0.3), 0.8]);
      for (const [k, m] of [523.25, 784, 1046.5].entries()) put(x, modes(0.9, m, [[1, 1, 0.8], [2, 0.3, 0.5], [2.76, 0.2, 0.25]], r), 0.03 + k * 0.075, 0.28);
      return fade(room(x, 0.18, 0.8, 0.9, 5000, 0.15), 0, 0.2);
    },
  },
  {
    // A knob that does not move. Dull, short, no tune, no blame.
    name: "blocked", lufs: -23,
    make: (r) => fade(mix(0.26, ...[0, 0.085].flatMap((t) => [[gain(band(noise(0.12, r), 700, 1.6), hit(0.0008, 0.05)), 1.4, t], [modes(0.12, 310 * between(r, 0.97, 1.03), [[1, 0.8, 0.06], [1.7, 0.4, 0.04]], r), 0.5, t]] as [Float32Array<ArrayBuffer>, number, number][])), 0, 0.04),
  },
  {
    // The map opens: a small drum roll that ends on the first beat.
    name: "open", lufs: -17.5,
    make(r) {
      const s = 2.1, x = silence(s), end = 1.15;
      const stick = (g: number, t: number) => {
        put(x, gain(high(noise(0.12, r), 1700), hit(0.0004, 0.06)), t, 0.5 * g);
        put(x, modes(0.12, 330 * between(r, 0.98, 1.02), [[1, 1, 0.07], [1.6, 0.5, 0.05]], r), t, 0.5 * g);
      };
      for (let t = 0, k = 0; t < end - 0.03; t += 0.047 * between(r, 0.93, 1.07), k++) stick((0.16 + 0.75 * (t / end) ** 1.7) * (k % 2 ? 0.8 : 1), t);
      stick(1.5, end); put(x, sine(0.4, geo([0, 480], [0.08, 210]), hit(0.002, 0.3)), end, 0.9);
      put(x, gain(high(noise(0.9, r), 4500), hit(0.002, 0.8)), end, 0.4);
      put(x, gain(band(noise(s, r), 900, 0.8), lin([0, 0], [end, 0.12], [end + 0.05, 0])), 0, 1);
      return fade(room(x, 0.18, 0.9, 0.8, 4000, 0.1), 0.001, 0.3);
    },
  },
];
