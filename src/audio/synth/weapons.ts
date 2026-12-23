import { band, between, fade, gain, geo, high, hit, level, lin, low, mix, modes, noise, patter, put, room, sat, sine, swell, voice, type Rng } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

const click = (r: Rng, s: number, f = 2500, fall = 0.014) => gain(high(noise(s, r), f), hit(0.0003, fall));
const thump = (s: number, from: number, to: number, fall: number) => sat(sine(s, geo([0, from], [0.1, to]), hit(0.002, fall)), 3);

export const weapons: Recipe[] = [
  {
    name: "wheelGo", takes: 2, lufs: -18,
    make(r) {
      const s = 0.8, n = noise(s, r, "pink");
      const x = mix(s, [click(r, s, 1800, 0.02), 0.5], [thump(s, 500, between(r, 200, 230), 0.22), 0.6]);
      // the tail: rubber treads hum past, slower and slower
      put(x, gain(band(n, geo([0, 900], [s, 380]), 1.4), (t) => swell(0.05, 0.1, 0.6)(t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * (38 * t - 14 * t * t)))), 0.03, 2);
      return fade(x, 0, 0.12);
    },
  },
  {
    name: "wheelHit", takes: 2, lufs: -14.5,
    make(r) {
      const s = 0.95;
      return fade(room(mix(s, [click(r, s, 2200, 0.03), 0.8], [thump(s, 520, 180, 0.32), 0.8], [gain(band(noise(s, r), 850, 0.9), hit(0.001, 0.28)), 1.6],
        [modes(s, 310, [[1, 0.6, 0.35], [1.7, 0.5, 0.25], [2.6, 0.3, 0.16]], r), 0.45], [patter(s, r, lin([0, 170], [0.7, 5]), 1200, 4200, 0.014, lin([0, 1], [s, 0.2])), 1]), 0.16, 0.9, 0.7, 3500, 0.15), 0, 0.15);
    },
  },
  {
    name: "starGo", takes: 2, lufs: -20,
    make(r) {
      const s = 0.6, n = noise(s, r), spin = between(r, 44, 52);
      return fade(mix(s, [click(r, s, 4000, 0.01), 0.5],
        [gain(band(n, geo([0, 2300], [0.08, 4200], [s, 2300]), 2.5), (t) => swell(0.02, 0.06, 0.45)(t) * (0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * spin * t)))), 2.4],
        [modes(s, 1900 * between(r, 0.98, 1.02), [[1, 0.5, 0.4], [1.49, 0.5, 0.35], [2.21, 0.4, 0.25], [3.3, 0.25, 0.15]], r, geo([0, 1.05], [0.3, 0.98])), 0.35]), 0, 0.12);
    },
  },
  {
    name: "starHit", takes: 2, lufs: -16,
    make(r) {
      const s = 0.8;
      return fade(room(mix(s, [click(r, s, 3500, 0.02), 0.9], [thump(s, 640, 300, 0.12), 0.6], [modes(s, 620, [[1, 0.6, 0.08], [2.2, 0.4, 0.05]], r), 0.6],
        // the blade trembles in the wood
        [gain(modes(s, 1450 * between(r, 0.98, 1.02), [[1, 0.7, 0.6], [1.52, 0.5, 0.45], [2.4, 0.4, 0.3]], r), (t) => 0.6 + 0.4 * Math.sin(2 * Math.PI * 27 * t)), 0.4]), 0.14, 0.8, 0.6, 4500, 0.12), 0, 0.15);
    },
  },
  {
    name: "ornamentGo", takes: 2, lufs: -20,
    make(r) {
      const s = 0.8, f = between(r, 1290, 1340);
      return fade(mix(s, [click(r, s, 4500, 0.008), 0.4], [modes(s, f, [[1, 0.7, 0.7], [2.62, 0.5, 0.4], [4.4, 0.25, 0.2]], r, geo([0, 1], [s, 1.06])), 0.5], [modes(s, 420, [[1, 0.5, 0.1]], r), 0.6], [gain(band(noise(s, r), geo([0, 1200], [0.2, 3200], [s, 1500]), 1.5), swell(0.06, 0.05, 0.35)), 0.6]), 0, 0.15);
    },
  },
  {
    // The mirror: a laser or a thing bounces off. Bright, long and proud.
    name: "ornamentHit", lufs: -16,
    make(r) {
      const s = 1.2, x = mix(s, [click(r, s, 3500, 0.02), 0.8], [thump(s, 700, 380, 0.1), 0.4], [modes(s, 1174.7, [[1, 1, 1.1], [1.004, 0.8, 1], [2.62, 0.6, 0.6], [4.4, 0.3, 0.3]], r), 0.4]);
      for (let k = 0; k < 12; k++) put(x, modes(0.3, between(r, 2200, 5200), [[1, 1, between(r, 0.08, 0.25)]], r), 0.02 + r() ** 2 * 0.5, between(r, 0.05, 0.17));
      return fade(room(x, 0.2, 0.9, 1, 6000, 0.2), 0, 0.2);
    },
  },
  {
    name: "landGo", takes: 2, lufs: -19,
    make(r) {
      const s = 0.75;
      return fade(mix(s, [click(r, s, 1500, 0.03), 0.5], [thump(s, 430, 190, 0.26), 0.7], [gain(low(noise(s, r, "pink"), geo([0, 2200], [s, 500])), hit(0.01, 0.4)), 1.4], [patter(s, r, lin([0, 220], [s, 10]), 500, 2200, 0.02, lin([0, 1], [s, 0.2])), 1.5]), 0, 0.12);
    },
  },
  {
    name: "landHit", takes: 2, lufs: -15.5,
    make(r) {
      const s = 1.2;
      return fade(room(mix(s, [click(r, s, 1600, 0.04), 0.8], [thump(s, 460, 170, 0.4), 0.9], [gain(band(noise(s, r, "pink"), geo([0, 1100], [s, 380]), 0.8), hit(0.002, 0.6)), 3], [patter(s, r, lin([0, 240], [s, 6]), 450, 2600, 0.028, lin([0, 1], [s, 0.25])), 2]), 0.15, 1, 0.8, 2800, 0.15), 0, 0.2);
    },
  },
  {
    // The wrong tool: it springs off. A funny hint, not a scolding.
    name: "wrong", takes: 2, lufs: -16,
    make(r, take) {
      const s = 0.85, f = take ? 340 : 390;
      return fade(mix(s, [click(r, s, 2000, 0.012), 0.5], [thump(s, 520, 330, 0.07), 0.5],
        [low(level(mix(s, ...[1, 2, 3.02, 4.05].map((k, i) => [sine(s, (t) => f * k * (1 + 0.55 * t) * (1 + 0.24 * Math.exp(-3.5 * t) * Math.sin(2 * Math.PI * (17 - 7 * t) * t)), hit(0.003, 0.75 - i * 0.12)), 1 / (i + 1)] as [ReturnType<typeof sine>, number]))), 2600), 0.75]), 0, 0.12);
    },
  },
  {
    name: "swap", lufs: -23,
    make: (r) => fade(mix(0.45, [click(r, 0.45, 3000, 0.012), 0.5], [modes(0.45, 720, [[1, 0.6, 0.1], [1.6, 0.4, 0.07]], r), 0.6], [gain(band(noise(0.45, r), geo([0, 1800], [0.4, 600]), 1.4), swell(0.05, 0.02, 0.35)), 1.2]), 0, 0.06),
  },
  {
    // Gunk is washed off the window: a squeak on clean glass.
    name: "wash", lufs: -20,
    make(r) {
      const s = 0.75;
      return fade(mix(s, [gain(band(noise(s, r), geo([0, 700], [0.3, 2600], [s, 1500]), 1), swell(0.08, 0.1, 0.4)), 1.6], [level(voice(0.3, geo([0, 900], [0.12, 1500], [0.3, 1250]), swell(0.04, 0.1, 0.14), [[0, "u"], [0.3, "i"]], r, { size: 1.6, vibrato: 0.03, tilt: 4000 })), 0.35, 0.38]), 0.001, 0.08);
    },
  },
];
