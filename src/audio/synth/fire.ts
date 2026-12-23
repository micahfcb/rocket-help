import { band, between, crackle, fade, gain, geo, high, hit, level, lift, lin, loop, low, mix, noise, patter, put, room, sat, sine, snap, swell, wander, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** The breath of a flame: slow licking and fast flutter on a warm band of noise. */
function roar(r: Rng, s: number, f: number, lick: number): Sig {
  const a = wander(r, lick, s), b = wander(r, 17, s), n = noise(s, r, "pink");
  const g = (t: number) => Math.max(0.12, 0.65 + 0.55 * a(t) + 0.25 * b(t));
  const body = gain(band(n, (t) => f * (1 + 0.3 * a(t)), 0.9), g), breath = gain(band(n, (t) => f * 2.7 * (1 + 0.25 * a(t)), 0.8), (t) => g(t) ** 2);
  return level(mix(s, [body, 1], [breath, 0.6], [gain(high(n, 4500), (t) => g(t) ** 2), 0.1]));
}

export const fire: Recipe[] = [
  {
    name: "fireSmall", loop: true, lufs: -29,
    make: (r) => loop(level(mix(2.85, [roar(r, 2.85, 480, 4.5), 0.5], [level(crackle(2.85, r, 11, 0.35)), 0.8])), 2.5),
  },
  {
    name: "fireBig", loop: true, lufs: -24.5,
    make: (r) => loop(sat(level(mix(3.35, [roar(r, 3.35, 290, 3.1), 0.85], [roar(r, 3.35, 560, 5.2), 0.4], [level(crackle(3.35, r, 9, 1)), 0.75])), 1.6), 3),
  },
  {
    // Loose snaps over the loops, so that a bed never repeats itself.
    name: "snap", takes: 5, lufs: -24,
    make(r, take) {
      const x = mix(0.26);
      const n = [1, 2, 1, 3, 4][take];
      for (let k = 0; k < n; k++) put(x, snap(r, k ? r() * 0.5 : 0.95), k * between(r, 0.02, 0.055), k ? 0.45 : 1);
      return fade(room(x, 0.12, 0.6, 0.4, 3500, 0.08), 0, 0.05);
    },
  },
  {
    name: "flare", lufs: -17,
    make(r) {
      const s = 1.5, p = noise(s, r, "pink"), f = wander(r, 15, s);
      return fade(mix(s,
        [sat(sine(s, geo([0, 210], [0.12, 420], [0.5, 190]), swell(0.09, 0.05, 0.4)), 3), 0.5], // the air is pulled in, then "whoomp"
        [sat(gain(band(p, geo([0, 260], [0.15, 950], [s, 330]), 0.8), (t) => swell(0.12, 0.12, 1.15)(t) * (1 + 0.4 * f(t))), 2), 2.4],
        [gain(band(p, geo([0, 1200], [0.18, 3100], [s, 1200]), 0.8), swell(0.13, 0.05, 0.8)), 1.2],
        [crackle(s, r, 22, 0.8), 0.5]), 0.002, 0.25);
    },
  },
  {
    // Fire on fire: a deep "whoomp" that swallows the air, and then a wide bloom.
    name: "whoomp", lufs: -13,
    make(r) {
      const s = 1.5, p = noise(s, r, "pink"), f = wander(r, 11, s);
      const x = mix(s,
        [sat(sine(s, geo([0, 150], [0.1, 330], [0.55, 105]), swell(0.07, 0.08, 0.7)), 4), 1],
        [sat(gain(low(p, geo([0, 300], [0.14, 1300], [s, 260]), 1.1), (t) => swell(0.09, 0.1, 1.2)(t) * (1 + 0.35 * f(t))), 2.5), 1.7],
        [gain(band(p, geo([0, 500], [0.16, 1500], [s, 500]), 0.8), swell(0.1, 0.05, 0.9)), 1.3], [crackle(s, r, 16, 1), 0.35]);
      return fade(lift(x, 1.8, 0.75), 0.003, 0.3);
    },
  },
  {
    // The flame thrower: a gas jet, tight and hot. It must never be mistaken for water.
    name: "flame", loop: true, lufs: -22,
    make(r) {
      const s = 1.95, p = noise(s, r, "pink"), a = wander(r, 38, s), b = wander(r, 7, s);
      const g = (t: number) => 1 + 0.55 * a(t) + 0.25 * b(t);
      const x = mix(s, [level(gain(band(p, 340, 1.3), g)), 1], [level(gain(band(p, (t) => 980 + 160 * b(t), 1.6), g)), 0.7], [level(gain(high(p, 3200), (t) => g(t) ** 2)), 0.1]);
      return loop(sat(level(x), 3), 1.6);
    },
  },
  {
    name: "flameGo", lufs: -20,
    make(r) {
      const s = 0.55, p = noise(s, r, "pink");
      return fade(mix(s,
        [gain(high(p, 3500), hit(0.0003, 0.01)), 1.2], [gain(high(p, 3500), hit(0.0003, 0.01)), 1, 0.045], // spark, spark
        [sat(gain(band(p, geo([0.05, 300], [0.14, 1100], [s, 450]), 0.9), (t) => swell(0.05, 0.05, 0.35)(t - 0.05)), 2), 2.2],
        [sat(sine(s, geo([0, 480], [0.2, 220]), (t) => hit(0.01, 0.25)(t - 0.05)), 2), 0.4]), 0, 0.08);
    },
  },
  {
    // The hidden fire draws in air. Like the snort of a boss, it climbs until the moment of the blow.
    name: "fireBreath", lufs: -12.5,
    make(r) {
      const s = 1.9, p = noise(s, r, "pink"), f = wander(r, 13, s);
      const g = (t: number) => (0.12 + 0.88 * (t / s) ** 1.6) * Math.min(1, t / 0.05) * Math.min(1, (s - t) / 0.03);
      return mix(s,
        [gain(band(p, geo([0, 420], [s, 1900]), 3.2), (t) => g(t) * (1 + 0.3 * f(t))), 3],
        [gain(band(p, geo([0, 1100], [s, 4300]), 2.5), (t) => g(t) ** 1.4), 1.6],
        [sine(s, geo([0, 330], [s, 660]), (t) => 0.16 * g(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (5 * t + 3.2 * t * t)))), 1]);
    },
  },
  {
    name: "houseLost", lufs: -17,
    make(r) {
      const s = 1.9, n = noise(s, r, "pink"), x = mix(s, [crackle(s, r, 26, 1), 0.6]);
      for (const [t, f] of [[0, 560], [0.22, 470], [0.52, 520], [0.72, 400], [0.86, 450], [1, 360]]) { // beams fall
        put(x, sat(sine(0.22, geo([0, f], [0.09, f * 0.45]), hit(0.002, 0.2)), 3), t, 0.55);
        put(x, gain(band(noise(0.2, r), f * 2.6, 1.4), hit(0.001, 0.12)), t, 1.2);
      }
      put(x, gain(low(n, lin([0, 500], [1, 1400], [s, 500])), swell(0.7, 0.2, 0.9)), 0, 0.9);
      put(x, patter(s, r, lin([0, 20], [1, 200], [s, 15]), 900, 3500, 0.02), 0, 0.7);
      return fade(room(x, 0.15, 1, 0.8, 3000, 0.2), 0.001, 0.3);
    },
  },
];
