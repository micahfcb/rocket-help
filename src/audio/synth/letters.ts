import { band, between, bubbles, fade, gain, geo, high, hit, hz, level, lift, lin, mix, modes, noise, put, room, sat, saw, silence, sine, swell, voice, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Boss 2. Its palette: bright steel, springs, and four silly brass mouths. */

/** A sword that rings: thin, hard and long. */
const steel = (r: Rng, s: number, f: number, ring = 0.9) => modes(s, f, [[1, 0.6, ring], [1.503, 0.6, ring * 0.9], [2.27, 0.5, ring * 0.7], [3.41, 0.35, ring * 0.45], [4.9, 0.2, ring * 0.25]], r);
/** Steel along steel. */
const scrape = (r: Rng, s: number, from: number, to: number): Sig => gain(mix(s, [band(noise(s, r), geo([0, from], [s, to]), 7), 2.2], [band(noise(s, r), geo([0, from * 1.62], [s, to * 1.62]), 9), 1.6]), (t) => swell(s * 0.2, s * 0.5, s * 0.3)(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 57 * t)));
const boing = (s: number, f: number, up = 1.6, rate = 11) => mix(s, [sine(s, (t) => f * (1 + (up - 1) * Math.min(1, t / s)) * (1 + 0.3 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * rate * t)), hit(0.004, s)), 1], [sine(s, (t) => 2.01 * f * (1 + (up - 1) * Math.min(1, t / s)) * (1 + 0.3 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * rate * t)), hit(0.004, s * 0.6)), 0.5]);
/** A heavy letter of painted wood lands on ice. */
const clonk = (r: Rng, f: number) => mix(0.35, [sat(sine(0.35, geo([0, f * 1.8], [0.05, f]), hit(0.001, 0.2)), 2.5), 0.8], [modes(0.35, f * 2.3, [[1, 1, 0.09], [1.7, 0.6, 0.06], [2.9, 0.4, 0.03]], r), 0.6], [gain(high(noise(0.35, r), 1500), hit(0.0004, 0.03)), 0.7]);
const honk = (m: number): Recipe["make"] => (r) => {
  const s = 0.62, f = hz(m), pitch = geo([0, f * 0.86], [0.05, f * 1.02], [0.12, f], [s, f * 0.985]);
  const v = voice(s, pitch, swell(0.016, 0.26, 0.32), [[0, "u"], [0.05, "a"], [0.3, "o"], [s, "u"]], r, { size: 1.08, breath: 0.05, tilt: 2600, vibrato: 0.01 });
  return fade(room(sat(level(mix(s, [level(v), 1], [gain(band(saw(s, pitch), 1700, 1.5), swell(0.02, 0.2, 0.36)), 0.35])), 1.7), 0.16, 1, 0.8, 3200, 0.12), 0.001, 0.1);
};
const cry = (r: Rng, f: number, size: number, s: number): Sig => voice(s, (t) => f * (1.25 - (0.3 * t) / s) * (1 + 0.09 * Math.sin(2 * Math.PI * 5.5 * t)), (t) => swell(0.06, s * 0.6, s * 0.35)(t) * (0.65 + 0.35 * Math.sin(2 * Math.PI * 5.5 * t)), [[0, "u"], [0.15, "a"], [s, "u"]], r, { size, tilt: 2400, breath: 0.12 });

export const letters: Recipe[] = [
  ...[48, 60].map((n): Recipe => ({ name: `honk.${n}`, note: n, lufs: -20, make: honk(n) })),
  {
    // They come up out of nothing: a rush, and then two eyes and a nose pop out. The times are the times of the picture.
    name: "lettersIntro", lufs: -14,
    make(r) {
      const s = 1.5, x = mix(s, [gain(band(noise(s, r, "pink"), geo([0, 300], [0.7, 1500]), 1), swell(0.55, 0.05, 0.5)), 2.6], [sat(sine(s, geo([0, 120], [0.75, 480]), swell(0.6, 0.05, 0.12)), 3), 0.5]);
      for (const [t, f] of [[0.5, 620], [0.68, 780], [0.8, 430]] as const) { put(x, boing(0.4, f, 1.3, 16), t, 0.55); put(x, gain(high(noise(0.05, r), 1500), hit(0.0004, 0.03)), t, 0.6); }
      return fade(room(x, 0.15, 1, 0.8, 4000, 0.1), 0.003, 0.15);
    },
  },
  {
    // THE sign. The sword is drawn, and its ring climbs and trembles faster until the slash. It is cut off by the slash itself.
    name: "swordSign", lufs: -11.5,
    make(r) {
      const s = 2.6, rise = geo([0.3, 740], [s, 1480]), shake = (t: number) => 0.62 + 0.38 * Math.sin(2 * Math.PI * (4 * t + 1.7 * t * t)), g = (t: number) => (0.52 + 0.48 * (t / s) ** 1.5) * Math.min(1, Math.max(0, t - 0.25) / 0.12) * Math.min(1, (s - t) / 0.02);
      return mix(s, [scrape(r, 0.5, 1500, 3600), 0.9], [steel(r, 1.3, 1108), 0.4, 0.4],
        [sine(s, rise, (t) => g(t) * shake(t)), 0.5], [sine(s, (t) => rise(t) * 1.498, (t) => g(t) * shake(t)), 0.35], [sat(sine(s, (t) => rise(t) / 2, g), 2), 0.28], [gain(band(noise(s, r), (t) => rise(t) * 2, 6), (t) => g(t) * shake(t)), 0.9]);
    },
  },
  {
    // The eyes lock on, and a light runs along the blade: from now on the side is sure.
    name: "swordGlint", lufs: -13,
    make: (r) => fade(room(mix(0.7, [gain(high(noise(0.7, r), 4500), hit(0.0004, 0.03)), 0.5], [steel(r, 0.7, 1760, 0.5), 0.6], [steel(r, 0.6, 2349, 0.6), 0.6, 0.08], [scrape(r, 0.3, 3000, 6500), 0.5]), 0.2, 0.8, 0.8, 6500, 0.12), 0, 0.15),
  },
  {
    // The fake: a slide whistle that cannot keep a straight face, and a snicker.
    name: "swordFake", lufs: -14.5,
    make(r) {
      const s = 1.35, slide = geo([0, 900], [0.35, 520], [0.6, 760]);
      const x = mix(s, [sine(s, (t) => slide(t) * (1 + 0.03 * Math.sin(2 * Math.PI * 7 * t)), swell(0.04, 0.35, 0.25)), 0.6], [sine(s, (t) => 2 * slide(t), swell(0.04, 0.3, 0.25)), 0.15]);
      for (let k = 0; k < 5; k++) put(x, level(voice(0.1, geo([0, 420 - k * 14], [0.1, 340 - k * 14]), swell(0.012, 0.03, 0.05), [[0, "i"], [0.1, "e"]], r, { size: 1.2, tilt: 2800, breath: 0.5 })), 0.62 + k * 0.125, 0.55 - k * 0.05);
      return fade(x, 0.002, 0.08);
    },
  },
  {
    // The blade hits at 0.275 s, as in the rules.
    name: "swordSlash", lufs: -13,
    make(r) {
      const s = 0.95, n = noise(s, r), g = lin([0, 0], [0.12, 0.25], [0.275, 1], [0.42, 0.3], [s, 0]);
      return fade(mix(s, [gain(band(n, geo([0, 700], [0.275, 3400], [0.6, 900]), 1.4), (t) => g(t) ** 1.3), 3], [gain(band(noise(s, r, "pink"), geo([0, 300], [0.275, 1100], [0.6, 350]), 1.2), g), 2], [steel(r, 0.65, 1318, 0.6), 0.35, 0.27]), 0.003, 0.2);
    },
  },
  {
    // It sticks in the ice, and the whole blade wobbles: the best sound of this fight.
    name: "swordStuck", lufs: -13.5,
    make(r) {
      const s = 1.35, wob = (t: number) => 1 + 0.22 * Math.exp(-t * 2.2) * Math.sin(2 * Math.PI * 13 * t);
      return fade(room(mix(s, [gain(high(noise(s, r), 1300), hit(0.0004, 0.06)), 1], [sat(sine(s, geo([0, 620], [0.05, 260]), hit(0.001, 0.16)), 3), 0.8], [sine(s, (t) => 300 * wob(t), hit(0.004, 1.3)), 0.75], [sine(s, (t) => 905 * wob(t), hit(0.004, 0.9)), 0.4], [sine(s, (t) => 1660 * wob(t), hit(0.003, 0.5)), 0.2]), 0.14, 0.9, 0.7, 4500, 0.12), 0, 0.2);
    },
  },
  {
    name: "swordTug", takes: 2, lufs: -19,
    make(r, take) {
      const s = 0.42, f = take ? 175 : 150;
      const x = mix(s, [level(lift(voice(0.36, geo([0, f], [0.22, f * 1.5], [0.36, f * 1.2]), swell(0.04, 0.14, 0.16), [[0, "m"], [0.2, "u"], [0.36, "m"]], r, { size: 0.9, rough: 0.35, tilt: 2000 }), 2.5, 0.35)), 0.7]);
      for (let t = 0.08; t < 0.3; t += between(r, 0.02, 0.035)) put(x, modes(0.05, between(r, 1500, 1900), [[1, 1, 0.03], [1.5, 0.6, 0.02]], r), t, 0.2); // steel creaks in ice
      return fade(x, 0.002, 0.06);
    },
  },
  {
    // Water in an eye: a wet rub. The game plays it higher while the eye closes.
    name: "eyeRub", takes: 2, lufs: -19,
    make: (r) => fade(mix(0.22, [sine(0.22, geo([0, 520], [0.18, 960]), (t) => swell(0.02, 0.1, 0.09)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 38 * t))), 0.7], [sine(0.22, geo([0, 1040], [0.18, 1920]), swell(0.02, 0.08, 0.1)), 0.25], [bubbles(0.2, r, 40, 700, 2000), 0.4]), 0.001, 0.03),
  },
  {
    // It is shut: a round plop, and a tiny "ew!"
    name: "eyeShut", lufs: -15.5,
    make: (r) => fade(room(mix(0.6, [sat(sine(0.6, geo([0, 900], [0.07, 330]), hit(0.002, 0.13)), 2), 0.9], [gain(high(noise(0.6, r), 2000), hit(0.0004, 0.02)), 0.6], [level(voice(0.4, geo([0, 330], [0.12, 520], [0.4, 300]), swell(0.03, 0.1, 0.25), [[0, "i"], [0.4, "u"]], r, { size: 1.25, tilt: 2600 })), 0.5, 0.1]), 0.12, 0.7, 0.5, 4000, 0.08), 0, 0.08),
  },
  {
    // A tiny umbrella: fwip, and it is open.
    name: "umbrella", lufs: -19,
    make: (r) => fade(mix(0.4, [gain(band(noise(0.4, r), geo([0, 900], [0.09, 3200]), 2), swell(0.08, 0.005, 0.03)), 1.4], [gain(band(noise(0.4, r), 720, 1.5), (t) => hit(0.001, 0.14)(t - 0.1)), 2], [sine(0.4, geo([0.1, 480], [0.16, 360]), (t) => hit(0.002, 0.14)(t - 0.1)), 0.6]), 0.001, 0.05),
  },
  {
    // The stalk is cut: snip, it snaps back like rubber, and the letter clonks down.
    name: "letterCut", lufs: -13.5,
    make(r) {
      const s = 1.25;
      return fade(room(mix(s, [gain(high(noise(s, r), 3000), hit(0.0003, 0.03)), 1], [steel(r, 0.5, 1975, 0.35), 0.4], [boing(0.55, 340, 2.6, 19), 0.7, 0.03], [clonk(r, 270), 1, 0.57], [clonk(r, 340), 0.45, 0.82], [clonk(r, 380), 0.25, 0.96]), 0.16, 1, 0.7, 4000, 0.1), 0, 0.15);
    },
  },
  // Who is cut says so: the round O, the little s, and the big B.
  ...([["o", 235, 1.0, "o"], ["s", 390, 1.35, "i"], ["b", 130, 0.72, "a"]] as const).map(([, f, size, v], i): Recipe => ({
    name: `letterOw${i + 1}`, lufs: -17,
    make: (r) => fade(room(lift(voice(0.75, geo([0, f], [0.08, f * 1.75], [0.75, f * 0.85]), swell(0.02, 0.2, 0.5), [[0, "a"], [0.15, v], [0.75, "u"]], r, { size, tilt: 2500, rough: i === 2 ? 0.4 : 0.1, vibrato: 0.05 }), 1.8, 0.6), 0.14, 1, 0.7, 3500, 0.1), 0.002, 0.12),
  })),
  { name: "letterOoh", lufs: -18, make: (r) => fade(room(mix(0.95, [level(voice(0.9, geo([0, 260], [0.35, 420], [0.9, 330]), swell(0.12, 0.3, 0.45), [[0, "u"], [0.5, "o"], [0.9, "u"]], r, { size: 1.05, tilt: 2000 })), 0.8], [level(voice(0.8, geo([0, 320], [0.35, 520], [0.8, 400]), swell(0.12, 0.25, 0.4), [[0, "u"], [0.8, "u"]], r, { size: 1.25, tilt: 2200 })), 0.5, 0.1]), 0.18, 1, 0.8, 4000, 0.1), 0.003, 0.15) },
  { name: "letterFan", lufs: -20, make: (r) => fade(mix(1, [gain(band(noise(1, r, "pink"), 1100, 1), (t) => swell(0.05, 0.6, 0.3)(t) * Math.max(0, Math.sin(2 * Math.PI * 6 * t)) ** 2), 2.4], [level(voice(0.9, geo([0, 240], [0.9, 200]), (t) => swell(0.05, 0.5, 0.3)(t) * Math.max(0, Math.sin(2 * Math.PI * 6 * t + 2)), [[0, "a"], [0.9, "a"]], r, { size: 1.1, breath: 1.6, tilt: 1800 })), 0.5, 0.05]), 0.003, 0.1) },
  {
    name: "lettersHop", lufs: -18,
    make(r) {
      const s = 0.95, x = silence(s);
      for (let k = 0; k < 9; k++) put(x, clonk(r, between(r, 280, 460)), 0.02 + k * 0.075 + r() * 0.02, between(r, 0.3, 0.6));
      return fade(mix(s, [x, 1], [boing(0.5, 300, 2, 9), 0.25]), 0.001, 0.1);
    },
  },
  {
    // The exit, 0.5 s after the last hit: they tumble into S-O-B-S, cry two fountains, open the umbrella, and shuffle off arm in arm.
    name: "lettersOut", lufs: -15,
    make(r) {
      const s = 5.4, x = silence(s);
      for (let k = 0; k < 7; k++) put(x, clonk(r, 440 - k * 22), 0.05 + k * 0.12, 0.35);
      for (const [k, m] of [60, 55, 48, 63].entries()) put(x, honk(m)(r, 0), 0.72 + k * 0.13, 0.5);
      put(x, level(cry(r, 330, 1.2, 1.7)), 1.5, 0.5); put(x, level(cry(r, 262, 1, 1.6)), 1.62, 0.45); put(x, level(cry(r, 150, 0.75, 1.5)), 1.75, 0.45);
      put(x, gain(bubbles(1.9, r, 45, 500, 2200), swell(0.2, 1.1, 0.5)), 1.55, 0.6); put(x, gain(band(noise(1.9, r), 2800, 0.8), swell(0.2, 1.1, 0.5)), 1.55, 0.35);
      put(x, gain(band(noise(0.3, r), 720, 1.5), hit(0.001, 0.14)), 2.2, 1.6);
      for (let k = 0; k < 6; k++) { put(x, clonk(r, k % 2 ? 330 : 290), 3.5 + k * 0.29, 0.4 - k * 0.045); if (k < 5) put(x, honk([60, 60, 63, 60, 55][k])(r, 0), 3.5 + k * 0.29, 0.26 - k * 0.035); }
      return fade(room(level(x), 0.16, 1.1, 0.9, 3500, 0.15), 0.001, 0.3);
    },
  },
];
