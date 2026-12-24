import { band, between, bubble, bubbles, fade, gain, geo, high, hit, hz, level, lift, lin, loop, low, mix, modes, noise, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Planet 5. Its palette: a lit window high above the street. Glowing metal bars, fingers that snap, a soft brush, and a toy piano on the stairs. */
const vibe = (m: number): Recipe["make"] => (r) => {
  const s = 1.45, f = hz(m), turn = (t: number) => 1 - 0.32 * (0.5 - 0.5 * Math.cos(2 * Math.PI * 4.6 * t));
  return fade(room(gain(mix(s, [modes(s, f, [[1, 1, 2.4], [4, 0.22, 0.5], [10, 0.05, 0.1]], r), 0.7], [modes(s, f * 2, [[1, 0.36, 1.2]], r), 0.7], [gain(band(noise(s, r), 1500, 1), hit(0.001, 0.02)), 0.35]), turn), 0.3, 1.3, 1.5, 3800, 0.2), 0.001, 0.45);
};
const toy = (m: number): Recipe["make"] => (r) => {
  const s = 0.75;
  return fade(room(mix(s, [modes(s, hz(m), [[1, 0.8, 0.7], [1.004, 0.5, 0.55], [2.9, 0.4, 0.3], [5.7, 0.22, 0.12]], r), 0.7], [gain(band(noise(s, r), 2400, 1.4), hit(0.0004, 0.014)), 0.9]), 0.26, 1.2, 1.1, 5000, 0.18), 0, 0.22);
};

export const orange: Recipe[] = [
  ...[65, 77].map((n): Recipe => ({ name: `vibe.${n}`, note: n, lufs: -20, make: vibe(n) })),
  ...[70, 82].map((n): Recipe => ({ name: `toy.${n}`, note: n, lufs: -23, make: toy(n) })),
  {
    name: "fingers", takes: 2, lufs: -21.5,
    make(r) {
      const s = 0.18, f = between(r, 1550, 1750);
      return fade(room(mix(s, [gain(band(noise(s, r), f, 2.2), hit(0.0006, 0.035)), 2.6], [gain(band(noise(s, r), f * 2.1, 2), (t) => hit(0.0005, 0.02)(t - 0.009)), 1]), 0.3, 1.2, 0.8, 4500, 0.14), 0, 0.08);
    },
  },
  { name: "brush", takes: 3, lufs: -30, make: (r) => fade(mix(0.24, [gain(high(noise(0.24, r), 3200), hit(0.004, between(r, 0.12, 0.18))), 0.7], [gain(band(noise(0.24, r), 7200, 1.5), hit(0.0008, 0.09)), 0.7]), 0.001, 0.05) },
  {
    // The city at the blue hour: far wheels, and people behind warm windows whose words nobody can hear.
    name: "cityAir", loop: true, lufs: -31.5,
    make(r) {
      const S = 3.2, a = wander(r, 2, S), y = mix(S, [level(band(noise(S, r, "pink"), (t) => 480 * 2 ** (0.4 * a(t)), 0.9)), 0.8]);
      for (let k = 0; k < 5; k++) { const w = wander(r, 5, S), f = between(r, 170, 330); put(y, level(low(voice(S, (t) => f * (1 + 0.12 * w(t)), (t) => Math.max(0, w(t + 0.4)), [[0, "o"], [0.6, "a"], [1.2, "e"], [1.9, "o"], [2.5, "u"], [S, "a"]], r, { size: 1 }), 1100)), 0, 0.16); }
      return loop(level(room(y, 0.4, 1.6, 1.6, 2400, 0)), 2.8, 0.35);
    },
  },
  {
    // LOOK UP: a washing line that begins to burn. The rope is plucked twice, higher the second time, and the cloth sizzles.
    name: "lineSmoke", lufs: -13,
    make(r) {
      const s = 1.05, x = silence(s), rope = (f: number) => mix(0.5, [sat(sine(0.5, (t) => f * (1 + 0.1 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * 17 * t)), hit(0.002, 0.34)), 2.5), 0.7], [modes(0.5, f * 2, [[1, 0.6, 0.25], [2.01, 0.35, 0.15]], r), 0.6], [gain(band(noise(0.5, r), 2600, 1.5), hit(0.0005, 0.02)), 1]);
      put(x, rope(hz(74)), 0, 1); put(x, rope(hz(81)), 0.24, 1); put(x, level(gain(high(noise(s, r), 3600), (t) => swell(0.3, 0.3, 0.42)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 23 * t)))), 0, 0.3);
      return fade(x, 0, 0.1);
    },
  },
  {
    // Water on it: wet shirts slap, the sizzle dies, and it drips.
    name: "lineWet", lufs: -15,
    make(r) {
      const s = 0.85, x = silence(s), slap = (f: number) => mix(0.2, [gain(band(noise(0.2, r), f, 1), hit(0.001, 0.07)), 1.6], [sine(0.2, geo([0, f * 0.6], [0.12, f * 0.3]), hit(0.001, 0.1)), 0.5]);
      for (const [t, f] of [[0, 1100], [0.09, 1400], [0.2, 950]]) put(x, slap(f), t, 0.8);
      put(x, level(gain(high(noise(0.55, r), 3000), hit(0.004, 0.35))), 0.02, 0.45); for (const [k, f] of [900, 1250, 1050].entries()) put(x, bubble(f, 0.07, 0.7), 0.42 + k * 0.13, 0.45);
      return fade(x, 0, 0.08);
    },
  },
  // A burnt curtain in the draught: two soft flaps.
  { name: "curtain", lufs: -23, make: (r) => fade(mix(0.42, [gain(band(noise(0.42, r), geo([0, 700], [0.09, 1500], [0.42, 600]), 0.9), (t) => swell(0.05, 0.02, 0.1)(t) + 0.7 * swell(0.03, 0.02, 0.12)(t - 0.18)), 1]), 0.002, 0.05) },
  // A window opens: the latch, a tiny squeak, and two wooden wings.
  { name: "windowOpen", lufs: -18, make: (r) => fade(room(mix(0.42, [modes(0.12, 1900, [[1, 1, 0.03], [1.7, 0.6, 0.02]], r), 0.6], [sine(0.2, geo([0, 900], [0.1, 1350], [0.2, 1150]), swell(0.04, 0.08, 0.07)), 0.2, 0.05], [modes(0.2, 520, [[1, 1, 0.08], [1.8, 0.6, 0.05], [3.2, 0.4, 0.03]], r), 0.8, 0.2], [modes(0.2, 610, [[1, 1, 0.07], [1.8, 0.6, 0.05]], r), 0.6, 0.25]), 0.15, 0.8, 0.5, 4500, 0.08), 0, 0.06) },
  {
    // The cat: one long question, and it is not pleased.
    name: "whoCat", lufs: -15,
    make: (r) => fade(mix(0.85, [level(voice(0.8, geo([0, 520], [0.22, 880], [0.45, 800], [0.8, 430]), swell(0.05, 0.4, 0.33), [[0, "m"], [0.1, "i"], [0.35, "a"], [0.8, "u"]], r, { size: 1.35, breath: 0.12, rough: 0.12, tilt: 2600 })), 1], [sine(0.8, geo([0, 1040], [0.22, 1760], [0.45, 1600], [0.8, 860]), swell(0.08, 0.35, 0.33)), 0.12]), 0.002, 0.06),
  },
  {
    // The child in the bath: splash, a rubber duck, and a giggle.
    name: "whoChild", lufs: -15,
    make(r) {
      const s = 1.05, x = silence(s), giggle = (f: number) => level(voice(0.11, geo([0, f], [0.11, f * 0.8]), swell(0.012, 0.04, 0.05), [[0, "i"], [0.11, "e"]], r, { size: 1.4, breath: 0.35, tilt: 2600 }));
      put(x, level(bubbles(0.35, r, 38, 500, 1700)), 0, 0.5); put(x, gain(band(noise(0.25, r), 1800, 0.8), hit(0.004, 0.14)), 0, 0.6);
      for (const [t, a, b] of [[0.2, 900, 1500], [0.36, 1350, 850]]) put(x, level(gain(mix(0.14, [saw(0.14, geo([0, a], [0.14, b])), 0.4], [sine(0.14, geo([0, a * 2], [0.14, b * 2])), 0.5]), swell(0.015, 0.07, 0.05))), t, 0.45);
      for (let k = 0; k < 4; k++) put(x, giggle([620, 690, 640, 560][k]), 0.55 + k * 0.115, 0.85);
      return fade(x, 0, 0.05);
    },
  },
  {
    // The baker: a puff of flour, a big round belly laugh, and the bell of the oven.
    name: "whoBaker", lufs: -15,
    make(r) {
      const s = 1.1, x = silence(s), ho = (f: number, d: number) => lift(level(voice(d, geo([0, f], [d, f * 0.78]), swell(0.02, d * 0.4, d * 0.5), [[0, "o"], [d, "o"]], r, { size: 0.85, breath: 0.2, tilt: 1900 })), 1.8, 0.45);
      put(x, gain(band(noise(0.22, r), geo([0, 2400], [0.22, 900]), 0.8), hit(0.006, 0.12)), 0, 0.7); for (const [k, f] of [210, 230, 200].entries()) put(x, level(ho(f, 0.2)), 0.16 + k * 0.2, 0.9);
      put(x, modes(0.4, hz(91), [[1, 1, 0.3], [2.76, 0.4, 0.12]], r), 0.7, 0.35);
      return fade(x, 0, 0.1);
    },
  },
];

/** Boss 5. Its palette: ivory, clockwork, a steel spring, and a very happy mouth. */
const ivory = (m: number): Recipe["make"] => (r) => {
  // Teeth as piano keys: bone bars, dry and short.
  const s = 0.42;
  return fade(room(mix(s, [modes(s, hz(m), [[1, 1, 0.32], [3.01, 0.5, 0.12], [6.2, 0.25, 0.05]], r), 0.75], [gain(band(noise(s, r), 2700, 1.3), hit(0.0003, 0.012)), 1.1], [modes(s, 980, [[1, 0.3, 0.03]], r), 0.6]), 0.12, 0.8, 0.6, 5000, 0.06), 0, 0.1);
};
type R = () => number;
const tooth = (r: R, f: number, g = 1) => mix(0.07, [modes(0.07, f, [[1, 1, 0.03], [1.83, 0.6, 0.02], [3.1, 0.4, 0.012]], r), 0.8 * g], [gain(high(noise(0.07, r), 2200), hit(0.0003, 0.005)), 0.6 * g]);
const chat = (r: R, s: number, rate: number, g: (t: number) => number = () => 1) => { const x = silence(s); for (let t = 0.004, k = 0; t < s - 0.06; t += 1 / rate, k++) put(x, tooth(r, (k % 2 ? 1180 : 940) * between(r, 0.95, 1.05)), t, g(t) * between(r, 0.75, 1)); return x; };
/** Pawl on a wheel: the spring gets wound. */
const ratchet = (r: R, s: number, rate: (t: number) => number, f: (t: number) => number, g: (t: number) => number) => { const x = silence(s); for (let t = 0.004; t < s - 0.04; t += 1 / rate(t)) put(x, mix(0.05, [modes(0.05, f(t), [[1, 1, 0.025], [2.3, 0.6, 0.015]], r), 0.8], [gain(high(noise(0.05, r), 3500), hit(0.0003, 0.004)), 0.8]), t, g(t)); return x; };
const clack = (r: R) => mix(0.45, [modes(0.45, 620, [[1, 1, 0.14], [1.71, 0.7, 0.1], [2.9, 0.5, 0.06]], r), 0.9], [sat(sine(0.45, geo([0, 420], [0.05, 200]), hit(0.0008, 0.16)), 3), 0.7], [gain(high(noise(0.45, r), 1500), hit(0.0003, 0.03)), 1]);
const bubblesOf = (r: R, s: number) => bubbles(s, r, 30, 380, 1500);
const ting = (r: R, m = 96, s = 0.8) => modes(s, hz(m), [[1, 1, s], [2.76, 0.35, s * 0.4], [5.4, 0.12, 0.1]], r);
const boing = (s: number, f: number, rate = 12) => mix(s, [sine(s, (t) => f * (1 + 0.4 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * rate * t)), hit(0.002, s)), 0.7], [sine(s, (t) => 2.76 * f * (1 + 0.4 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * rate * t)), hit(0.002, s * 0.7)), 0.4]);
type Path = Parameters<typeof voice>[3];
/** A wide, round, happy mouth. */
const say = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath = 0.1, rough = 0) => level(voice(s, f, g, path, r, { size: 0.84, breath, rough, tilt: 2300, vibrato: 0.01 }));
const air = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, q = 1.5) => level(gain(band(noise(s, r), f, q), g));

export const teeth: Recipe[] = [
  ...[70, 82].map((n): Recipe => ({ name: `ivory.${n}`, note: n, lufs: -20, make: ivory(n) })),
  { name: "keyTick", takes: 2, lufs: -27, make: (r, k) => fade(mix(0.13, [modes(0.13, k ? 2050 : 1650, [[1, 1, 0.04], [2.4, 0.5, 0.025]], r), 0.8], [gain(high(noise(0.13, r), 4000), hit(0.0003, 0.004)), 0.7]), 0, 0.08) },
  { name: "chatter", loop: true, lufs: -21, make: (r) => { const s = 1; const x = silence(s); for (let k = 0; k < 16; k++) { const y = tooth(r, (k % 2 ? 1180 : 940) * between(r, 0.94, 1.06)); put(x, y, k / 16 + 0.003, between(r, 0.6, 1)); } return x; } },
  {
    // It rattles in from above, lands at 1.0 s, and shows all its teeth: "ting" at 1.55 s. The times fit an act of 2.4 s.
    name: "teethIntro", lufs: -14,
    make(r) {
      const s = 2.3, x = silence(s);
      put(x, chat(r, 1, 17, lin([0, 0.25], [1, 1])), 0, 0.8); put(x, sine(0.8, geo([0, 1500], [0.8, 420]), swell(0.1, 0.55, 0.12)), 0.2, 0.14); put(x, clack(r), 1.0, 1); put(x, boing(0.6, 190), 1.05, 0.5);
      put(x, ratchet(r, 0.35, () => 30, geo([0, 1500], [0.35, 2500]), () => 1), 1.22, 0.4); for (const [k, m] of [91, 96].entries()) put(x, ting(r, m), 1.55 + k * 0.05, 0.4);
      return fade(room(x, 0.16, 1, 0.9, 4500, 0.12), 0, 0.2);
    },
  },
  {
    // THE sign: a long breath in, a wind with a note in it, and the spring winds up, click click click, faster and higher.
    name: "teethSign", lufs: -12.5,
    make(r) {
      const s = 2.4, g = (t: number) => (0.55 + 0.45 * (t / s)) * Math.min(1, t / 0.06) * Math.min(1, (s - t) / 0.03), rise = geo([0, 480], [s, 1150]), n = noise(s, r);
      return mix(s, [gain(band(n, rise, 4), g), 2.4], [gain(band(n, (t) => rise(t) * 2.1, 4), g), 1.2], [sine(s, (t) => rise(t) * (1 + 0.012 * Math.sin(2 * Math.PI * 6 * t)), g), 0.35], [ratchet(r, s, (t) => 9 + 9 * (t / s), geo([0, 1300], [s, 2600]), g), 0.6]);
    },
  },
  {
    // The place stands still. The spring is full: three hard clicks that climb, and it trembles.
    name: "teethLock", lufs: -14,
    make(r) {
      const s = 0.8, x = silence(s);
      for (const [k, m] of [84, 88, 91].entries()) { put(x, modes(0.3, hz(m), [[1, 1, 0.22], [2.76, 0.5, 0.1]], r), k * 0.1, 0.7); put(x, tooth(r, 1500), k * 0.1, 0.8); }
      put(x, sine(0.5, (t) => 1568 * (1 + 0.03 * Math.sin(2 * Math.PI * 24 * t)), (t) => (0.6 + 0.8 * t) * Math.min(1, t / 0.02) * Math.min(1, (0.5 - t) / 0.02)), 0.3, 0.4); put(x, chat(r, 0.5, 26), 0.3, 0.35);
      return fade(x, 0, 0.02);
    },
  },
  // Whoosh from 0.16 s, and at 0.36 s, in an act of 1 s, the biggest hit of the game: a wardrobe that shuts. The spring wobbles after it, so nobody is afraid.
  { name: "teethBite", lufs: -11.5, make: (r) => fade(sat(level(room(mix(0.95, [air(r, 0.24, geo([0, 700], [0.2, 2600], [0.24, 2000]), swell(0.18, 0.02, 0.04)), 0.5, 0.14], [clack(r), 1.3, 0.36], [clack(r), 0.7, 0.372], [sat(sine(0.3, geo([0, 330], [0.09, 130]), hit(0.001, 0.2)), 4), 0.7, 0.36], [tooth(r, 1250), 0.6, 0.43], [boing(0.5, 230, 14), 0.38, 0.44]), 0.16, 1.1, 0.8, 3800, 0.1)), 3), 0.001, 0.12) }, // pressed: loud without a peak
  {
    // Stuck! A stone clonks between the teeth, the spring slips, "gnnk?", and two bright notes: the plan has worked.
    name: "teethJam", lufs: -12.5,
    make(r) {
      const s = 0.95, x = silence(s);
      put(x, clack(r), 0, 0.8); put(x, modes(0.3, 760, [[1, 1, 0.14], [1.47, 0.8, 0.1], [2.3, 0.5, 0.06]], r), 0, 0.9); put(x, ratchet(r, 0.3, geo([0, 40], [0.3, 12]), geo([0, 2300], [0.3, 1100]), lin([0, 1], [0.3, 0.6])), 0.09, 0.6);
      put(x, say(r, 0.26, geo([0, 260], [0.12, 300], [0.26, 420]), swell(0.02, 0.13, 0.1), [[0, "m"], [0.12, "e"], [0.26, "m"]], 0.1, 0.4), 0.3, 0.6); for (const [k, m] of [88, 95].entries()) put(x, ting(r, m, 0.45), 0.44 + k * 0.1, 0.55);
      return fade(sat(level(x), 2.5), 0, 0.1);
    },
  },
  // The loose grey tooth: a small wet squeak, there and back.
  { name: "teethWobble", lufs: -19, make: (r) => fade(mix(0.26, [sine(0.24, geo([0, 760], [0.07, 1250], [0.13, 800], [0.2, 1320], [0.24, 1000]), (t) => swell(0.01, 0.17, 0.05)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 52 * t))), 0.7], [tooth(r, 1500), 0.7, 0.003], [tooth(r, 1250), 0.6, 0.13]), 0.002, 0.03) },
  {
    // "Hah, hah", a happy dog with 1.75 breaths a second.
    name: "teethPant", loop: true, lufs: -18,
    make(r) {
      const s = 2 / 1.75, x = silence(s);
      for (const k of [0, 1]) { put(x, say(r, 0.24, geo([0, 300 + k * 15], [0.24, 235]), swell(0.03, 0.08, 0.12), [[0, "a"], [0.24, "a"]], 1.2), 0.01 + k / 1.75, 0.8); put(x, air(r, 0.24, geo([0, 1200], [0.24, 1900]), swell(0.09, 0.05, 0.09)), 0.29 + k / 1.75, 0.35); }
      return x;
    },
  },
  { name: "teethStrain", takes: 2, lufs: -18, make: (r) => fade(mix(0.85, [lift(say(r, 0.8, (t) => 215 * (1 + 0.25 * Math.sin((Math.PI * t) / 0.8)), swell(0.1, 0.45, 0.25), [[0, "m"], [0.4, "e"], [0.8, "m"]], 0.1, 0.7), 2, 0.3), 0.7], [ratchet(r, 0.8, () => 11, () => 1500, () => 1), 0.35]), 0.002, 0.08) },
  { name: "teethCrack", lufs: -14, make: (r) => fade(mix(0.55, [clack(r), 1], [gain(high(noise(0.55, r), 1200), (t) => hit(0.0005, 0.07)(t) + 0.6 * hit(0.0005, 0.05)(t - 0.07) + 0.4 * hit(0.0005, 0.05)(t - 0.16)), 1]), 0, 0.1) },
  { name: "teethChew", takes: 2, lufs: -19, make: (r, k) => fade(mix(0.5, [air(r, 0.4, geo([0, 520], [0.2, 900], [0.4, 420]), (t) => swell(0.06, 0.1, 0.2)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 46 * t)), 3), 0.9], [sine(0.35, geo([0, k ? 330 : 280], [0.35, k ? 520 : 460]), swell(0.05, 0.15, 0.12)), 0.35], [tooth(r, 900), 0.6, 0.36]), 0.002, 0.04) },
  {
    // The grey tooth jumps out at 0.22 s, the others chatter, and the wind whistles through the hole.
    name: "teethHurt", lufs: -13.5,
    make(r) {
      const s = 1.95, x = silence(s), f = geo([1.1, 1500], [1.35, 2050], [1.9, 1250]);
      put(x, ratchet(r, 0.2, () => 34, geo([0, 900], [0.2, 1900]), () => 1), 0.01, 0.5); put(x, level(sat(sine(0.16, geo([0, 420], [0.09, 1300]), hit(0.002, 0.14)), 2)), 0.22, 1); put(x, gain(high(noise(0.1, r), 1800), hit(0.0003, 0.03)), 0.22, 0.8);
      put(x, say(r, 0.34, geo([0, 520], [0.34, 330]), swell(0.02, 0.15, 0.17), [[0, "a"], [0.34, "u"]]), 0.27, 0.6); put(x, chat(r, 0.5, 19, lin([0, 1], [0.5, 0.5])), 0.6, 0.5);
      put(x, mix(s, [sine(s, f, (t) => swell(0.1, 0.4, 0.3)(t - 1.1)), 0.3], [gain(band(noise(s, r), f, 9), (t) => swell(0.1, 0.4, 0.3)(t - 1.1)), 1.6]), 0, 0.7); put(x, tooth(r, 2100), 0.95, 0.4);
      return fade(room(x, 0.12, 1, 0.8, 4500, 0.1), 0.0005, 0.15);
    },
  },
  // Little shows, and its things.
  { name: "teethBoing", lufs: -19, make: (r) => fade(mix(0.7, [boing(0.68, 330), 1], [tooth(r, 1300), 0.5]), 0, 0.1) },
  { name: "teethSnap", lufs: -18, make: (r) => fade(mix(0.22, [clack(r), 1]), 0, 0.08) },
  { name: "teethYum", lufs: -18, make: (r) => fade(say(r, 0.6, geo([0, 240], [0.25, 330], [0.6, 230]), swell(0.04, 0.35, 0.2), [[0, "i"], [0.12, "a"], [0.35, "m"], [0.6, "m"]]), 0.002, 0.08) },
  { name: "teethTing", lufs: -20, make: (r) => fade(room(ting(r, 96, 0.7), 0.2, 1, 0.9, 5500, 0.12), 0, 0.2) },
  { name: "teethCrunch", lufs: -16, make: (r) => { const x = silence(1.6); for (let k = 0; k < 9; k++) put(x, modes(0.2, between(r, 2200, 5200), [[1, 1, 0.12], [1.6, 0.5, 0.07]], r), 0.01 + 0.2 * r(), 0.35); put(x, gain(high(noise(0.3, r), 2200), hit(0.0005, 0.16)), 0.003, 0.7); for (let k = 0; k < 14; k++) put(x, ting(r, [84, 88, 91, 96][Math.floor(r() * 4)], 0.35), 0.82 + r() * 0.4, between(r, 0.08, 0.22)); put(x, air(r, 0.2, geo([0, 1800], [0.2, 700]), hit(0.004, 0.16)), 0.8, 0.7); return fade(x, 0, 0.15); } },
  { name: "teethHot", lufs: -17, make: (r) => fade(mix(1.05, ...[0, 1, 2, 3].map((k): [Sig, number, number] => [say(r, 0.2, geo([0, 420 + k * 25], [0.2, 300]), swell(0.015, 0.08, 0.1), [[0, "a"], [0.2, "a"]], 1.1), 1 - k * 0.1, k * 0.25])), 0.001, 0.05) },
  { name: "teethRing", lufs: -16, make: (r) => fade(mix(0.95, [clack(r), 0.6], ...Array.from({ length: 12 }, (_, k): [Sig, number, number] => [modes(0.3, 620 * 2 ** (k / 12), [[1, 1, 0.22], [3.01, 0.4, 0.08]], r), 0.5 - k * 0.03, 0.02 + k * 0.05])), 0, 0.12) },
  { name: "teethMmh", lufs: -17.5, make: (r) => fade(mix(1, [say(r, 0.85, geo([0, 230], [0.3, 350], [0.85, 210]), swell(0.08, 0.45, 0.3), [[0, "m"], [0.5, "a"], [0.85, "m"]]), 1], [ting(r, 91, 0.4), 0.15, 0.55]), 0.002, 0.08) },
  { name: "teethGargle", lufs: -17, make: (r) => fade(gain(mix(1.15, [say(r, 1.1, geo([0, 290], [0.3, 360], [0.6, 320], [1.1, 420]), swell(0.05, 0.8, 0.2), [[0, "a"], [1.1, "o"]]), 0.8], [level(bubblesOf(r, 1.1)), 0.5]), (t) => 0.55 + 0.45 * Math.sin(2 * Math.PI * 19 * t)), 0.002, 0.06) },
  {
    // The exit, 0.5 s after the last hit. Children ride in on a brush, "wheee". It scrubs in time and tickles, until the giggle is a squeal. Foam pops, water rinses,
    // the lips flap when the washing flies out, three golden teeth, "ting", the key runs down, and a nightcap lands: whistle and "pomf".
    name: "teethOut", lufs: -14.5,
    make(r) {
      const s = 7.4, x = silence(s), t = (a: number) => a - 0.5;
      put(x, air(r, 0.5, geo([0, 500], [0.5, 1500]), swell(0.3, 0.08, 0.12)), t(0.7), 0.5);
      for (let k = 0; k < 16; k++) put(x, air(r, 0.17, k % 2 ? geo([0, 2300], [0.17, 3600]) : geo([0, 3300], [0.17, 2000]), swell(0.03, 0.08, 0.05), 1.8), t(1.3 + k * 0.175), k % 4 ? 0.42 : 0.6);
      for (const [k, f] of [520, 640, 760].entries()) put(x, level(voice(0.55, geo([0, f], [0.35, f * 1.5], [0.55, f * 1.3]), swell(0.08, 0.3, 0.17), [[0, "u"], [0.12, "i"], [0.55, "i"]], r, { size: 1.3, breath: 0.15, tilt: 2600 })), t(0.72 + k * 0.05), 0.3);
      // Each laugh is higher and longer than the one before, and the last one ends in a squeal and a hiccup.
      for (const [n, a] of [1.6, 2.3, 3.05].entries()) for (let k = 0; k < 4 + n; k++) put(x, say(r, 0.1, geo([0, 440 + 110 * n + k * 22 * n], [0.1, 360 + 100 * n + k * 22 * n]), swell(0.01, 0.045, 0.04), [[0, k % 2 ? "e" : "i"], [0.1, "e"]], 0.4), t(a + k * 0.115), 0.62);
      put(x, say(r, 0.34, geo([0, 800], [0.2, 1250], [0.34, 1150]), swell(0.03, 0.2, 0.1), [[0, "i"], [0.34, "i"]], 0.3), t(3.76), 0.6); put(x, say(r, 0.09, geo([0, 420], [0.09, 900]), swell(0.01, 0.04, 0.03), [[0, "i"], [0.09, "u"]]), t(4.16), 0.8);
      for (const [k, a] of [1.95, 2.2, 2.85, 3.0, 3.6].entries()) put(x, bubble(620 + 130 * k, 0.05, 1.4), t(a), 0.5);
      // Lips that flap: 24 times a second, and slower at the end.
      put(x, level(gain(say(r, 0.62, geo([0, 210], [0.2, 260], [0.62, 130]), swell(0.03, 0.4, 0.18), [[0, "u"], [0.3, "e"], [0.62, "u"]], 0.8), (q) => Math.max(0, Math.sin(2 * Math.PI * (27 * q - 9 * q * q))) ** 0.6)), t(4.42), 0.75);
      put(x, sine(0.42, geo([0, 1500], [0.42, 640]), swell(0.05, 0.3, 0.06)), t(6.7), 0.22); put(x, gain(band(noise(0.16, r), 620, 0.9), hit(0.004, 0.09)), t(7.12), 1.3);
      put(x, level(bubblesOf(r, 0.6)), t(4.25), 0.45); put(x, air(r, 0.55, geo([0, 2600], [0.55, 900]), swell(0.05, 0.25, 0.25), 0.8), t(4.3), 0.5);
      for (const [k, m] of [84, 88, 91].entries()) put(x, ting(r, m, 1), t(4.9 + k * 0.3), 0.5);
      for (const [k, m] of [84, 91, 96].entries()) put(x, ting(r, m, 1.2), t(6 + k * 0.04), 0.35);
      put(x, ratchet(r, 0.95, (q) => 15 - 12 * q, geo([0, 1800], [0.95, 1100]), lin([0, 1], [0.95, 0.4])), t(6.85), 0.4);
      return fade(room(level(x), 0.16, 1.1, 1, 4500, 0.12), 0.002, 0.2);
    },
  },
  // Asleep, chattering softly.
  { name: "teethSleep", lufs: -25, make: (r) => fade(mix(0.75, [lift(say(r, 0.7, geo([0, 170], [0.35, 200], [0.7, 150]), swell(0.2, 0.2, 0.3), [[0, "m"], [0.35, "u"], [0.7, "m"]], 0.9), 1.8, 0.4), 0.45], [chat(r, 0.3, 14, lin([0, 0.8], [0.3, 0.3])), 0.6, 0.05]), 0.002, 0.06) },
];
