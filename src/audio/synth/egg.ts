import { band, between, crackle, fade, gain, geo, high, hit, level, lift, lin, low, mix, modes, noise, patter, put, room, sat, silence, sine, swell, voice, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Boss 1. Its palette: hollow shell, horn, and a big silly nose. */
const shell = (r: Rng, s: number, f: number, ring = 0.12) => modes(s, f, [[1, 1, ring], [1.47, 0.7, ring * 0.8], [2.09, 0.6, ring * 0.6], [2.9, 0.4, ring * 0.45], [4.1, 0.25, ring * 0.3]], r);
const throat = { size: 0.62, rough: 0.55, tilt: 2400, breath: 0.15 };

/** Air pushed through two big nostrils, with lips that flap. */
function snort(r: Rng, s: number, from: number, to: number): Sig {
  const n = noise(s, r, "pink"), flap = (t: number) => 0.45 + 0.55 * Math.max(0, Math.sin(2 * Math.PI * (34 * t + 12 * t * t)));
  const g = swell(0.03, s * 0.25, s * 0.65);
  return sat(level(mix(s,
    [gain(band(n, geo([0, from], [s, to]), 2.2), (t) => g(t) * flap(t)), 1.6], [gain(band(n, geo([0, from * 2.6], [s, to * 2.4]), 2.5), (t) => g(t) * flap(t)), 1.3],
    [gain(voice(s, geo([0, 105], [s, 82]), 1, [[0, "u"], [s, "m"]], r, throat), g), 1.2])), 2.5);
}

export const egg: Recipe[] = [
  {
    // Its rock nudges the rocket. Rubber: "b-wip!" It goes up and wobbles, and there is no metal and no falling whistle in it. Nothing is lost.
    name: "eggNudge", lufs: -14,
    make(r) {
      const s = 0.38, f = (t: number) => geo([0, 520], [0.05, 370], [0.34, 760])(t) * (1 + 0.09 * Math.exp(-5 * t) * Math.sin(2 * Math.PI * 21 * t));
      return fade(mix(s, [low(gain(noise(s, r), hit(0.002, 0.05)), 1300), 0.9], [sine(s, f, hit(0.004, 0.33)), 1], [sine(s, (t) => 2 * f(t), hit(0.004, 0.2)), 0.35], [sine(s, (t) => 3 * f(t), hit(0.004, 0.1)), 0.15]), 0.001, 0.07);
    },
  },
  {
    // It walks on nothing. A stomp, the shell knocks, and the air gives way under it.
    name: "eggStep", takes: 2, lufs: -18,
    make(r) {
      const s = 0.65, f = between(r, 430, 480);
      return fade(room(lift(mix(s, [gain(band(noise(s, r), 2100, 1), hit(0.0006, 0.05)), 1.1], [sat(sine(s, geo([0, f], [0.1, 215]), hit(0.003, 0.34)), 3.5), 0.8], [shell(r, s, 620, 0.12), 0.5], [gain(low(noise(s, r, "pink"), 700), swell(0.05, 0.02, 0.4)), 0.8]), 1.3, 0.65), 0.18, 1.2, 0.9, 2500, 0.15), 0, 0.12);
    },
  },
  {
    // THE sign. The same every time: snort, snort, and a long breath in that climbs. The charge comes when it ends.
    name: "eggSnort", lufs: -11.5,
    make(r) {
      const s = 1.9, x = mix(s, [snort(r, 0.3, 720, 430), 1], [snort(r, 0.34, 820, 460), 1, 0.4]);
      const t0 = 0.85, d = 0.95, n = noise(d, r, "pink");
      put(x, gain(band(n, geo([0, 520], [d, 2500]), 3), lin([0, 0.15], [d - 0.05, 1], [d, 0])), t0, 3);
      put(x, level(voice(d, geo([0, 120], [d, 330]), lin([0, 0.1], [d - 0.06, 1], [d, 0]), [[0, "u"], [d, "a"]], r, { ...throat, size: 0.7 })), t0, 0.75);
      for (const t of [0.05, 0.45]) put(x, gain(band(noise(0.3, r), geo([0, 1500], [0.3, 800]), 1.4), swell(0.1, 0.05, 0.14)), t + 0.02, 0.6); // a foot scrapes
      return fade(sat(level(x), 1.6), 0.002, 0.02);
    },
  },
  {
    // The trick of stage 2: one snort, a giggle, and no charge.
    name: "eggFake", lufs: -13,
    make(r) {
      const s = 1.35, x = mix(s, [snort(r, 0.3, 720, 430), 0.9]);
      for (let k = 0; k < 4; k++) put(x, level(voice(0.13, geo([0, 250 + k * 14], [0.12, 205]), swell(0.02, 0.03, 0.07), [[0, "e"], [0.12, "i"]], r, { size: 0.85, tilt: 2600 })), 0.48 + k * 0.17, 0.75 - k * 0.08);
      return fade(room(x, 0.12, 1, 0.7, 3000, 0.1), 0.002, 0.12);
    },
  },
  {
    name: "eggCharge", lufs: -14,
    make(r) {
      const s = 1.5, n = noise(s, r, "pink"), g = lin([0, 0.5], [0.5, 1], [0.8, 0.8], [s, 0]);
      const x = mix(s, [gain(band(n, geo([0, 500], [0.6, 1900], [s, 320]), 1.1), g), 2.4],
        [gain(level(voice(s, geo([0, 210], [0.55, 285], [s, 120]), 1, [[0, "a"], [0.8, "o"], [s, "u"]], r, throat)), g), 0.6]);
      for (let t = 0, k = 0; t < 0.95; t += 0.118, k++) put(x, sat(sine(0.16, geo([0, 470], [0.07, 200]), hit(0.002, 0.14)), 3), t, 0.4); // gallop
      return fade(room(sat(level(x), 1.8), 0.15, 1.1, 0.9, 3000, 0.1), 0.004, 0.3);
    },
  },
  {
    // The horns go into the rock and stay there: tchunk, boi-oi-oing.
    name: "eggStuck", lufs: -13.5,
    make(r) {
      const s = 1.7, f = 246;
      const twang = level(mix(s, ...[1, 2.01, 3.02, 4.05, 5.1].map((k, i) => [sine(s, (t) => f * k * (1 + 0.16 * Math.exp(-2.4 * t) * Math.sin(2 * Math.PI * 11.5 * t)), hit(0.004, 1.35 - i * 0.18)), 1 / (1 + i * 0.7)] as [Sig, number])));
      return fade(room(mix(s, [gain(high(noise(s, r), 1600), hit(0.0005, 0.05)), 1], [sat(sine(s, geo([0, 540], [0.1, 170]), hit(0.002, 0.3)), 3.5), 0.9], [gain(band(noise(s, r), 760, 1), hit(0.001, 0.3)), 1.5],
        [gain(twang, lin([0.05, 0], [0.09, 1])), 0.6], [patter(s, r, lin([0, 180], [0.9, 8], [s, 1]), 700, 3000, 0.022, lin([0, 1], [s, 0.2])), 1.3]), 0.14, 1, 0.8, 3200, 0.1), 0, 0.25);
    },
  },
  {
    // It pulls and pulls. While this sounds, it is open.
    name: "eggPull", takes: 2, lufs: -19,
    make(r, take) {
      const s = 0.8, f = [165, 185, 175][take];
      const x = mix(s, [lift(voice(0.55, geo([0, f], [0.35, f * 1.45], [0.55, f * 1.1]), swell(0.12, 0.2, 0.2), [[0, "m"], [0.3, "u"], [0.55, "m"]], r, { ...throat, size: 0.9 }), 3, 0.25), 0.7]);
      for (let t = 0.12; t < 0.5; t += between(r, 0.02, 0.04)) put(x, modes(0.06, between(r, 700, 1000), [[1, 1, 0.03], [2.3, 0.5, 0.02]], r), t, between(r, 0.1, 0.3)); // horn creaks in stone
      return fade(x, 0.004, 0.08);
    },
  },
  ...[1, 2, 3].map((n): Recipe => ({
    // Each crack is longer, brighter and more hollow than the one before.
    name: `eggCrack${n}`, lufs: -14.5 + n,
    make(r) {
      const s = 0.8 + n * 0.35, x = mix(s, [gain(high(noise(s, r), 1500), hit(0.0003, 0.04 + n * 0.012)), 1], [sat(sine(s, geo([0, 560], [0.09, 230 - n * 18]), hit(0.002, 0.22 + n * 0.05)), 3), 0.7], [shell(r, s, 660 - n * 70, 0.12 + n * 0.05), 0.55]);
      for (let k = 0, t = 0.03; k < 5 + n * 7; k++, t += between(r, 0.008, 0.075) * (1 + k * 0.03)) if (t < s - 0.12) { // the line runs over the shell
        put(x, gain(high(noise(0.05, r), between(r, 1500, 3200)), hit(0.0002, between(r, 0.008, 0.025))), t, between(r, 0.25, 0.8));
        put(x, shell(r, 0.09, between(r, 800, 1500), 0.04), t, 0.18);
      }
      if (n === 3) put(x, patter(s, r, lin([0, 0.5], [0.4, 130], [1.2, 15], [s, 1]), 1200, 4200, 0.02), 0, 1.3); // pieces fall
      return fade(room(x, 0.14 + n * 0.04, 0.9, 0.6 + n * 0.25, 4000, 0.15), 0, 0.2);
    },
  })),
  {
    name: "eggOuch", takes: 2, lufs: -16.5,
    make(r, take) {
      const s = 0.85, f = take ? 215 : 190;
      return fade(room(lift(voice(s, geo([0, f * 1.1], [0.09, f * 1.9], [s, f * 0.8]), swell(0.02, 0.18, 0.6), [[0, "o"], [0.2, take ? "a" : "u"], [s, "o"]], r, { ...throat, size: 0.88, rough: 0.35, vibrato: 0.05 }), 2.5, 0.35), 0.15, 1, 0.8, 3000, 0.1), 0.002, 0.15);
    },
  },
  {
    // Fire cooks it: a pan, and then it sets.
    name: "eggCook", lufs: -18,
    make(r) {
      const s = 1.1;
      return fade(mix(s, [patter(s, r, lin([0, 60], [0.2, 330], [s, 40]), 1700, 6000, 0.01, lin([0, 0.3], [0.15, 1], [s, 0.2])), 1.6], [gain(band(noise(s, r), 3300, 0.8), swell(0.1, 0.2, 0.7)), 0.3], [crackle(s, r, 10, 0.4), 0.3], [sine(s, geo([0, 300], [0.8, 520]), swell(0.5, 0.05, 0.4)), 0.2]), 0.002, 0.2);
    },
  },
  {
    // Hard-boiled: no ring at all. "Donk."
    name: "eggClunk", lufs: -15,
    make(r) {
      const s = 0.42, f = between(r, 440, 465);
      return fade(mix(s, [gain(band(noise(s, r), 1100, 1.2), hit(0.0006, 0.03)), 1.1], [sat(sine(s, geo([0, f], [0.03, f * 0.82], [s, f * 0.78]), hit(0.002, 0.16)), 2.2), 1], [sine(s, f * 1.52, hit(0.001, 0.09)), 0.7]), 0, 0.06);
    },
  },
  {
    name: "eggIntro", lufs: -13,
    make(r) {
      const s = 1.35;
      const v = level(voice(s, geo([0, 95], [0.25, 190], [0.65, 215], [s, 88]), swell(0.13, 0.5, 0.7), [[0, "m"], [0.22, "a"], [0.75, "o"], [s, "u"]], r, { ...throat, rough: 0.9, vibrato: 0.03 }));
      const x = mix(s, [sat(v, 2.5), 0.9]);
      for (let k = 0; k < 9; k++) put(x, modes(0.05, 1500, [[1, 1, 0.03], [2.2, 0.5, 0.02]], r), 0.25 + k * 0.05, 0.14); // teeth clatter
      return fade(room(x, 0.25, 1.4, 1.5, 2800, 0.2), 0.003, 0.25);
    },
  },
  {
    // The shell opens, and out comes ... peep.
    name: "eggHatch", lufs: -15,
    make(r) {
      const s = 2.6, x = silence(s);
      const peep = (f: number, d: number) => level(mix(d, [sine(d, geo([0, f], [d * 0.35, f * 1.35], [d, f * 0.92]), swell(0.012, d * 0.3, d * 0.55)), 1], [sine(d, geo([0, f * 2], [d * 0.35, f * 2.7], [d, f * 1.84]), swell(0.01, d * 0.2, d * 0.45)), 0.35]));
      for (const t of [0, 0.16, 0.42]) { put(x, gain(high(noise(0.05, r), 2200), hit(0.0003, 0.015)), t, 0.6); put(x, shell(r, 0.1, 900, 0.05), t, 0.4); }
      put(x, sine(0.16, geo([0, 420], [0.09, 1150]), hit(0.003, 0.12)), 0.72, 0.8); // pop
      put(x, patter(0.6, r, lin([0, 120], [0.6, 5]), 1500, 4500, 0.015), 0.74, 0.8);
      for (const [t, f, d] of [[1.2, 2100, 0.13], [1.46, 2350, 0.12], [1.62, 2500, 0.2]]) put(x, peep(f, d), t, 0.55);
      return fade(room(x, 0.12, 0.7, 0.6, 5000, 0.1), 0, 0.15);
    },
  },
  {
    name: "chick", takes: 2, lufs: -21,
    make(r, take) {
      const s = 0.42, x = silence(s), f = between(r, 2050, 2450);
      for (let k = 0; k <= take % 2; k++) put(x, sine(0.14, geo([0, f], [0.05, f * 1.33], [0.14, f * 0.95]), swell(0.01, 0.04, 0.08)), k * 0.18, 0.8);
      return fade(room(x, 0.1, 0.6, 0.4, 5000, 0.05), 0.001, 0.05);
    },
  },
];
