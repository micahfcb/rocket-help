import { band, between, bubble, bubbles, fade, gain, geo, high, hit, hz, level, lin, loop, low, mix, modes, noise, patter, put, room, sat, silence, sine, swell, wander, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Planet 2. Its palette: thick ice, glass, and hot water from below. */

/** A lake that cracks: high tones run faster through ice than low ones, so every crack is a tiny falling "pew". */
const pew = (r: Rng, top: number, s = 0.3): Sig => {
  const end = top * between(r, 0.14, 0.2);
  return mix(s, [sine(s, geo([0, top], [0.035, top * 0.38], [s, end]), hit(0.0006, s * 1.1)), 1], [sine(s, geo([0, top * 1.7], [0.02, top * 0.6], [s, end * 1.5]), hit(0.0006, s * 0.5)), 0.5], [gain(high(noise(s, r), 3000), hit(0.0003, 0.02)), 0.7]);
};
const shards = (r: Rng, s: number, count: number, late: number): Sig => {
  const x = silence(s);
  for (let k = 0; k < count; k++) put(x, modes(0.28, between(r, 1500, 5200), [[1, 1, between(r, 0.06, 0.25)], [1.58, 0.5, 0.08], [2.71, 0.3, 0.04]], r), r() ** 1.7 * late, between(r, 0.08, 0.3));
  return x;
};
/** A glass that is rubbed with a wet finger. */
const glass = (m: number): Recipe["make"] => (r) => {
  const s = 1.35, f = hz(m), g = swell(0.045, 0.35, 0.9), w = wander(r, 5, s);
  const x = mix(s, [sine(s, (t) => f * (1 + 0.0012 * w(t))), 1], [sine(s, f * 1.0035), 0.6], [sine(s, f * 2.005, hit(0.02, 1.2)), 0.3], [sine(s, f * 2.98, hit(0.004, 0.5)), 0.2], [band(noise(s, r), f, 30), 0.8]);
  return fade(room(mix(s, [gain(x, g), 0.6], [modes(s, f * 2, [[1, 0.4, 0.4], [2.76, 0.2, 0.15]], r), 0.35]), 0.3, 1.4, 1.8, 6000, 0.3), 0.001, 0.4);
};

export const ice: Recipe[] = [
  ...[67, 81].map((n): Recipe => ({ name: `glass.${n}`, note: n, lufs: -23, make: glass(n) })),
  {
    // Before a geyser jumps, the ground boils. Deep, round, and nearer and nearer.
    name: "geyserBoil", loop: true, lufs: -19,
    make(r) {
      const s = 2.3, p = noise(s, r, "pink"), a = wander(r, 9, s);
      return loop(sat(level(mix(s, [level(gain(band(p, 330, 1.6), (t) => 1 + 0.6 * a(t))), 0.7], [level(bubbles(s, r, 42, 260, 900)), 1], [level(band(p, 900, 1.2)), 0.2])), 1.8), 1.95);
    },
  },
  {
    name: "geyserJump", lufs: -16,
    make(r) {
      const s = 2.3, p = noise(s, r, "pink"), n = noise(s, r), g = lin([0, 0], [0.06, 1], [0.5, 0.75], [1.4, 0.35], [s, 0]);
      return fade(room(mix(s, [sat(sine(s, geo([0, 190], [0.25, 420], [0.7, 260]), hit(0.02, 0.8)), 3), 0.45], [gain(band(p, geo([0, 420], [0.3, 1500], [s, 900]), 0.8), g), 2.6], [gain(band(n, geo([0, 1700], [0.35, 4200], [s, 2600]), 0.7), g), 1.1], [patter(s, r, lin([0, 20], [0.5, 260], [s, 30]), 1200, 5200, 0.012, lin([0, 0.2], [0.6, 1], [s, 0.2])), 1.4]), 0.15, 0.9, 0.8, 3500, 0.1), 0.004, 0.35);
    },
  },
  {
    // Flame on ice: it fizzes, spits and runs.
    name: "iceMelt", loop: true, lufs: -21,
    make(r) {
      const s = 2.3, n = noise(s, r), a = wander(r, 16, s);
      return loop(level(mix(s, [level(gain(band(n, 3600, 0.8), (t) => 1 + 0.6 * a(t))), 0.55], [level(patter(s, r, 230, 1500, 6500, 0.01)), 0.7], [level(bubbles(s, r, 26, 650, 2300)), 0.55], [level(band(noise(s, r, "pink"), 620, 1)), 0.35])), 1.95);
    },
  },
  { name: "iceTick", takes: 3, lufs: -18, make: (r) => fade(room(mix(0.45, [pew(r, between(r, 3000, 4600), 0.32), 0.7], [shards(r, 0.45, 5, 0.1), 0.7]), 0.3, 1.3, 1.1, 4500, 0.2), 0, 0.12) },
  {
    // The ice gives way: three cracks run together, it breaks, and the pieces ring and swim.
    name: "iceBreak", lufs: -13.5,
    make(r) {
      const s = 1.9, x = mix(s, [pew(r, 4200), 0.5], [pew(r, 3500), 0.6, 0.09], [pew(r, 5000), 0.6, 0.15],
        [gain(high(noise(s, r), 1200), (t) => hit(0.0005, 0.16)(t - 0.22)), 0.9], [sat(sine(s, geo([0.22, 560], [0.32, 210]), (t) => hit(0.002, 0.35)(t - 0.22)), 3), 0.7],
        [shards(r, 1.5, 34, 0.9), 0.9, 0.23], [bubbles(0.8, r, lin([0, 60], [0.8, 8]), 350, 1500), 0.5, 0.5], [gain(low(noise(s, r, "pink"), 1400), (t) => swell(0.05, 0.1, 0.7)(t - 0.35)), 0.9]);
      return fade(room(x, 0.28, 1.4, 1.4, 5000, 0.2), 0, 0.3);
    },
  },
  {
    // The frozen waterfall comes down: a groan, a crack, and then all the water at once.
    name: "flood", lufs: -13,
    make(r) {
      const s = 3.4, p = noise(s, r, "pink"), n = noise(s, r), g = lin([0.25, 0], [0.6, 1], [1.5, 0.8], [s, 0]);
      const x = mix(s, [pew(r, 2600, 0.5), 0.8], [pew(r, 4000), 0.6, 0.14], [shards(r, 1.4, 26, 1), 0.7, 0.2],
        [gain(band(p, geo([0.25, 380], [0.8, 720], [s, 420]), 0.7), g), 3], [gain(band(n, geo([0.25, 1500], [0.8, 3300], [s, 1700]), 0.6), g), 1.3], [gain(bubbles(s, r, 60, 260, 1500), g), 0.8],
        [sat(sine(s, geo([0.55, 330], [0.8, 170]), (t) => hit(0.01, 0.9)(t - 0.55)), 3), 0.4]);
      return fade(room(x, 0.3, 1.6, 1.6, 3500, 0.2), 0.001, 0.7);
    },
  },
  {
    // A star goes through a stalk: snip, and the stalk swings.
    name: "snip", lufs: -18,
    make: (r) => fade(mix(0.6, [gain(high(noise(0.6, r), 3500), hit(0.0003, 0.02)), 0.8], [gain(high(noise(0.6, r), 2500), (t) => hit(0.0003, 0.025)(t - 0.045)), 0.7], [sine(0.6, (t) => 520 * (1 + 0.25 * Math.exp(-t * 5) * Math.sin(2 * Math.PI * 17 * t)), (t) => hit(0.004, 0.5)(t - 0.05)), 0.6], [bubble(1500, 0.06), 0.3, 0.09]), 0, 0.08),
  },
  {
    // Wind that finds edges of ice to sing on.
    name: "iceAir", loop: true, lufs: -29,
    make(r) {
      const s = 3.2, n = noise(s, r, "pink"), a = wander(r, 1.7, s), b = wander(r, 2.3, s), c = wander(r, 1.3, s);
      return loop(level(mix(s, [level(gain(band(n, (t) => 700 * 2 ** (0.3 * a(t)), 2.2), (t) => 0.8 + 0.4 * b(t))), 1], [level(gain(band(n, 1397, 45), (t) => 0.55 + 0.5 * a(t))), 0.35], [level(gain(band(n, 2093, 60), (t) => 0.5 + 0.5 * b(t))), 0.25], [level(gain(band(n, 2637, 60), (t) => 0.5 + 0.5 * c(t))), 0.16])), 2.85);
    },
  },
];
