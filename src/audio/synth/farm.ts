import { band, between, bubbles, crackle, fade, gain, geo, hit, hz, level, lift, lin, loop, low, mix, modes, noise, patter, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

type R = () => number;
/** Planet 9. Its palette: dry black earth, fat vegetables that sound hollow, water, and a little glass. */

/** Five strings over a skin: bright, dry, and gone at once. */
const banjo = (m: number): Recipe["make"] => (r) => {
  const s = 0.55, f = hz(m);
  return fade(mix(s, [modes(s, f, [[1, 0.5, 0.36], [2.002, 1, 0.3], [3.006, 0.85, 0.22], [4.012, 0.6, 0.16], [5.02, 0.45, 0.12], [6.03, 0.35, 0.09], [7.05, 0.22, 0.07], [9.1, 0.14, 0.05]], r), 0.9], [modes(0.1, 640, [[1, 1, 0.04], [1.6, 0.5, 0.03]], r), 0.45], [gain(band(noise(0.05, r), 3200, 0.9), hit(0.0005, 0.012)), 0.5]), 0, 0.12);
};
/** A fiddle that plays for a dance: a bow with rosin, and a quick hand. */
const fiddle = (m: number): Recipe["make"] => (r) => {
  const s = 1.15, f = hz(m), g = swell(0.035, 0.8, 0.3), p = (t: number) => f * (1 - 0.02 * Math.exp(-t * 26)) * (1 + 0.007 * Math.min(1, t * 3) * Math.sin(2 * Math.PI * 6 * t)), b = saw(s, p);
  return fade(room(gain(mix(s, [low(b, 2600), 0.3], [band(b, 520, 2), 0.45], [band(b, 1150, 2.5), 0.5], [band(b, 2700, 2.5), 0.45], [band(noise(s, r), 3400, 1.2), 0.05]), (t) => g(t) * (1 + 0.5 * Math.exp(-t * 30))), 0.14, 1, 0.7, 3200, 0.05), 0.002, 0.2);
};
const water = (r: R, s: number, f: (t: number) => number, g: (t: number) => number) => level(gain(mix(s, [band(noise(s, r), f, 0.9), 1], [band(noise(s, r, "pink"), (t) => 0.45 * f(t), 0.8), 0.6]), g));
/** A lump of earth, or something heavy that falls on it. */
const clod = (r: R, f: number, a = 0.1) => mix(0.24, [sat(sine(0.2, geo([0, 2.1 * f], [0.05, f], [0.2, 0.8 * f]), hit(0.002, a)), 4), 0.8], [level(gain(band(noise(0.2, r, "pink"), 3 * f, 0.8), hit(0.002, 0.7 * a))), 0.6]);
const glass = (r: R, f: number, s = 0.5) => modes(s, f, [[1, 1, 0.3], [2.32, 0.6, 0.2], [4.25, 0.3, 0.1]], r);

export const farm: Recipe[] = [
  ...[57, 69].map((n): Recipe => ({ name: `banjo.${n}`, note: n, lufs: -21, make: banjo(n) })),
  ...[64, 76].map((n): Recipe => ({ name: `fiddle.${n}`, note: n, lufs: -21.5, make: fiddle(n) })),
  // A hoe hits a small stone. It keeps the time.
  { name: "hoe", lufs: -24, make: (r) => fade(mix(0.15, [modes(0.12, 1750, [[1, 1, 0.035], [2.7, 0.5, 0.02]], r), 0.6], [level(gain(band(noise(0.14, r), 1100, 0.9), hit(0.002, 0.04))), 0.8]), 0, 0.03) },
  {
    // Noon: warm air over the beds, and the crickets in the corn. They all sing at once, and stop to breathe.
    name: "farmAir", loop: true, lufs: -31,
    make(r) {
      const S = 3.3, a = wander(r, 1.2, S), b = wander(r, 1.6, S);
      return loop(mix(S, [level(gain(band(noise(S, r, "pink"), (t) => 520 + 130 * a(t), 0.8), (t) => 0.7 + 0.3 * a(t))), 0.8], [level(gain(band(noise(S, r), 4300, 9), (t) => (0.35 + 0.35 * b(t)) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 23 * t)))), 0.28]), 2.85, 0.42);
    },
  },
  // One pulls a rake through a bed, far away: "schrrr, schrrr".
  { name: "rake", lufs: -26, make: (r) => fade(mix(0.8, ...[0, 0.42].map((t): [Sig, number, number] => [level(gain(mix(0.36, [band(noise(0.36, r), geo([0, 1300], [0.36, 2100]), 1.4), 0.7], [patter(0.36, r, 110, 900, 2600, 0.006), 0.8]), swell(0.05, 0.14, 0.16))), t ? 0.8 : 1, t])), 0.002, 0.03) },
  // The fire is scared: "hih... hiiih!" It draws in its flames.
  { name: "diveGasp", lufs: -14.5, make: (r) => fade(mix(0.74, [voice(0.16, geo([0, 560], [0.16, 700]), swell(0.015, 0.08, 0.06), [[0, "i"], [0.16, "i"]], r, { size: 1.35, breath: 0.6 }), 0.7], [voice(0.46, geo([0, 640], [0.46, 1080]), swell(0.03, 0.33, 0.09), [[0, "i"], [0.46, "i"]], r, { size: 1.35, breath: 0.5, vibrato: 0.05 }), 0.9, 0.24], [level(gain(band(noise(0.74, r), geo([0, 900], [0.74, 3000]), 1.4), (t) => 0.2 + t)), 0.35]), 0.002, 0.03) },
  // Away! "Schlupp" into the earth, and it closes over it.
  { name: "diveDown", lufs: -14, make: (r) => fade(mix(0.56, [level(gain(band(noise(0.32, r), geo([0, 2600], [0.32, 420]), 1.6), swell(0.02, 0.18, 0.1))), 0.8], [sat(sine(0.26, geo([0, 980], [0.26, 210]), swell(0.01, 0.16, 0.08)), 2), 0.6], [clod(r, 190, 0.14), 1, 0.27], [level(patter(0.25, r, 80, 500, 1600, 0.01)), 0.35, 0.31]), 0.001, 0.04) },
  {
    // It runs under the ground: many quick feet and clods that roll off. Only while it runs, and from the side where it runs.
    name: "digRun", loop: true, lufs: -16,
    make(r) {
      const S = 1.76, x = silence(S);
      for (let k = 0; k < 16; k++) put(x, clod(r, between(r, 150, 205), k % 2 ? 0.05 : 0.075), k * 0.11, k % 2 ? 0.6 : 0.95);
      put(x, level(patter(S, r, 60, 420, 1500, 0.012)), 0, 0.4); put(x, level(crackle(S, r, 14, 0.25)), 0, 0.22); put(x, level(band(noise(S, r, "brown"), 300, 1)), 0, 0.35);
      return loop(lift(x, 2, 0.5), 1.32, 0.44);
    },
  },
  {
    // THE sound of the planet: the carrot shakes in its hole. "Tokka-tokka-tok!" Hollow and wooden, with a squeak and rustling leaves. Nothing else here is made of this.
    name: "carrotShake", lufs: -12,
    make(r) {
      const s = 0.4, x = silence(s);
      for (const [k, t] of [0, 0.075, 0.15, 0.225].entries()) { put(x, modes(0.16, k % 2 ? 1180 : 860, [[1, 1, 0.045], [2.42, 0.45, 0.025], [3.9, 0.2, 0.012]], r), t, k === 3 ? 1 : 0.85); put(x, level(gain(band(noise(0.07, r), 3600, 1.2), hit(0.004, 0.035))), t + 0.02, 0.3); }
      put(x, sine(0.3, (t) => 1500 + 260 * Math.sin(2 * Math.PI * 6.7 * t), swell(0.03, 0.18, 0.09)), 0.02, 0.2);
      return fade(sat(level(x), 1.6), 0, 0.05);
    },
  },
  // "PLOPP-fiiiuu!" Out like a cork, and up into the sky.
  { name: "carrotPop", lufs: -13.5, make: (r) => fade(mix(0.56, [sine(0.14, geo([0, 330], [0.09, 1250]), hit(0.001, 0.1)), 1], [level(gain(band(noise(0.1, r), 1200, 0.8), hit(0.001, 0.045))), 0.7], [sine(0.46, geo([0, 900], [0.46, 2500]), swell(0.03, 0.18, 0.25)), 0.35, 0.09], [level(patter(0.4, r, lin([0, 120], [0.4, 10]), 500, 1800, 0.01)), 0.35, 0.05]), 0.001, 0.04) },
  {
    // It ran into the water: "glupp... FFFSCHHHH!" A fountain as high as a house, and then the drops rain down.
    name: "drownJet", lufs: -12,
    make(r) {
      const s = 1.85, x = silence(s);
      put(x, sat(sine(0.2, geo([0, 520], [0.08, 240], [0.2, 640]), hit(0.004, 0.17)), 3), 0, 0.8); put(x, water(r, 1.35, geo([0, 520], [0.3, 1900], [0.7, 2500], [1.35, 1100]), lin([0, 0], [0.05, 0.8], [0.3, 1], [0.7, 0.55], [1.35, 0])), 0.1, 1);
      put(x, level(gain(band(noise(0.9, r), 4600, 0.8), swell(0.02, 0.1, 0.75))), 0.12, 0.35); put(x, level(bubbles(1.2, r, lin([0, 50], [0.4, 28], [1.2, 12]), 520, 1900, lin([0, 1], [1.2, 0.35]))), 0.6, 0.5);
      return fade(sat(level(x), 1.6), 0.001, 0.12);
    },
  },
  // It is somewhere else! "Juu-huu!", like someone who plays hide and seek and wants to be found.
  { name: "yoohoo", lufs: -15.5, make: (r) => fade(room(mix(0.62, ...([[0, 0.22, 640, 1010], [0.27, 0.34, 1010, 790]] as const).map(([t, n, a, b]): [Sig, number, number] => [mix(n, [voice(n, geo([0, a], [0.45 * n, b], [n, 0.98 * b]), swell(0.025, n - 0.12, 0.09), [[0, "u"], [n, "u"]], r, { size: 1.3, breath: 0.12, vibrato: 0.02 }), 0.9], [sine(n, geo([0, a], [0.45 * n, b], [n, 0.98 * b]), swell(0.025, n - 0.12, 0.09)), 0.5]), t ? 1 : 0.85, t]), [level(gain(band(noise(0.5, r, "pink"), 800, 0.8), hit(0.02, 0.3))), 0.25]), 0.12, 1, 0.6, 2800, 0.05), 0.002, 0.05) },
  // A mole looks out of its hill: "mep-mep!"
  { name: "mole", lufs: -20, make: (r) => fade(mix(0.34, ...[0, 0.17].map((t, i): [Sig, number, number] => [voice(0.13, geo([0, 420 + 90 * i], [0.05, 560 + 90 * i], [0.13, 480]), swell(0.012, 0.06, 0.05), [[0, "m"], [0.03, "e"], [0.13, "e"]], r, { size: 1.4 }), 1, t])), 0.001, 0.03) },
  {
    // The doors of the greenhouse roll apart, exactly 1 second: small wheels on a rail, and all panes shiver.
    name: "glassDoors", lufs: -16,
    make(r) {
      const s = 1.3, x = silence(s);
      put(x, level(gain(mix(1, [band(noise(1, r, "pink"), geo([0, 700], [0.6, 1150], [1, 800]), 1.6), 1], [band(saw(1, geo([0, 40], [0.5, 78], [1, 34])), 900, 3), 0.5]), (t) => swell(0.04, 0.75, 0.2)(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 13 * t)))), 0, 0.7);
      for (let k = 0; k < 9; k++) put(x, glass(r, between(r, 1500, 2900), 0.25), 0.05 + 0.1 * k, between(r, 0.1, 0.24));
      put(x, clod(r, 230, 0.07), 0.98, 0.6); for (const [k, f] of [1568, 2093].entries()) put(x, glass(r, f, 0.3), 1 + 0.05 * k, 0.4);
      return fade(level(x), 0.002, 0.08);
    },
  },
  {
    // The roof opens like a flower: a crank, and five petals of glass, each one brighter.
    name: "roofOpen", lufs: -15,
    make(r) {
      const s = 1.2, x = silence(s);
      for (let k = 0; k < 12; k++) put(x, modes(0.06, 1300 + 40 * k, [[1, 1, 0.02], [2.6, 0.5, 0.012]], r), 0.075 * k, 0.35);
      put(x, level(gain(band(noise(1, r, "pink"), geo([0, 500], [1, 1600]), 1.4), swell(0.3, 0.4, 0.3))), 0, 0.4); for (const [k, f] of [1047, 1319, 1568, 2093, 2637].entries()) put(x, glass(r, f, 0.5), 0.12 + 0.17 * k, 0.4 + 0.06 * k);
      return fade(room(level(x), 0.2, 1.6, 1, 4000, 0), 0.001, 0.1);
    },
  },
  {
    // The greatest fountain of all. The whole heap goes "blubb", and then it lifts the rocket through the roof.
    name: "harvest", lufs: -12,
    make(r) {
      const s = 3.1, x = silence(s), g = lin([0, 0], [0.08, 0.7], [0.45, 1], [1.6, 0.8], [2.4, 0.4], [s, 0]);
      for (let k = 0; k < 3; k++) put(x, sat(sine(0.18, geo([0, 420 + 90 * k], [0.07, 220 + 40 * k], [0.18, 520 + 120 * k]), hit(0.004, 0.15)), 3), 0.09 * k, 0.55);
      put(x, water(r, s, geo([0, 480], [0.5, 1700], [1.6, 2300], [s, 1200]), g), 0, 1); put(x, level(gain(band(noise(s, r), 4400, 0.8), g)), 0, 0.3); put(x, level(bubbles(s, r, lin([0, 60], [1.5, 40], [s, 14]), 480, 1900)), 0, 0.42); put(x, sat(sine(0.8, geo([0, 170], [0.7, 620]), swell(0.08, 0.35, 0.35)), 4), 0.05, 0.3);
      return fade(sat(level(x), 1.6), 0.002, 0.2);
    },
  },
  // It rains vegetables: "bonk", hollow like a pumpkin.
  { name: "veg", takes: 2, lufs: -18, make: (r, k) => fade(mix(0.26, [modes(0.26, [390, 540][k], [[1, 1, 0.09], [1.83, 0.6, 0.05], [2.9, 0.35, 0.03]], r), 1], [level(gain(band(noise(0.1, r), 1500, 0.9), hit(0.001, 0.02))), 0.4]), 0, 0.04) },
];

/** Boss 9. Its palette: cast iron, a hen, and thick soup. */

/** A trumpet with a hat before it: "wah". It struts like a hen that has laid an egg. */
const wah = (m: number): Recipe["make"] => (r) => {
  const s = 0.5, f = hz(m), g = swell(0.015, 0.27, 0.2), p = (t: number) => f * (1 - 0.03 * Math.exp(-t * 30)), b = saw(s, p), mouth = geo([0, 420], [0.09, 1500], [0.24, 1150], [s, 480]);
  return fade(level(gain(mix(s, [band(b, mouth, 3.2), 1], [band(b, (t) => 1.9 * mouth(t), 3), 0.4], [low(b, 700), 0.16], [band(noise(s, r), 1800, 1), 0.02]), g)), 0.001, 0.07);
};
const iron = (r: R, s: number, f: number, a = 0.3) => modes(s, f, [[1, 1, a], [1.51, 0.6, 0.7 * a], [2.37, 0.7, 0.5 * a], [3.42, 0.4, 0.3 * a], [4.9, 0.22, 0.16 * a]], r);
type Path = Parameters<typeof voice>[3];
/** The hen speaks out of an iron belly: every word rings a little. */
const hen = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath = 0.12, rough = 0.12) => { const v = voice(s, f, g, path, r, { size: 1.18, breath, rough, tilt: 2200, vibrato: 0.012 }); return lift(level(mix(s, [v, 1], [band(v, 940, 9), 0.55], [band(v, 1650, 9), 0.35])), 1.6, 0.5); };
/** "Bok!" */
const bok = (r: R, up: number, s = 0.13) => hen(r, s, geo([0, 330 * up], [0.3 * s, 455 * up], [s, 300 * up]), swell(0.008, 0.45 * s, 0.45 * s), [[0, "o"], [0.4 * s, "a"], [s, "o"]]);
const clank = (r: R, f: number, a = 0.05) => mix(0.2, [iron(r, 0.2, f, a), 1], [gain(band(noise(0.03, r), 2600, 1), hit(0.0005, 0.008)), 0.5]);
/** Times that come faster and faster. */
const quicker = (from: number, to: number, first: number, last: number) => { const out: number[] = []; for (let t = from; t < to; t += first + (last - first) * ((t - from) / (to - from))) out.push(t); return out; };

export const pot: Recipe[] = [
  ...[58, 70].map((n): Recipe => ({ name: `wah.${n}`, note: n, lufs: -21, make: wah(n) })),
  // A ladle on a pan hangs the harmony on the wall.
  { name: "pan.72", note: 72, lufs: -22, make: (r) => fade(mix(0.7, [modes(0.7, hz(72), [[1, 1, 0.45], [2.01, 0.55, 0.3], [2.76, 0.3, 0.14], [4.1, 0.25, 0.08]], r), 0.9], [gain(band(noise(0.04, r), 2900, 1), hit(0.0005, 0.01)), 0.4]), 0, 0.15) },
  { name: "lidTap", lufs: -23, make: (r) => fade(clank(r, 1050, 0.04), 0, 0.03) },
  // An iron hen has feet with claws: "klonk-tk".
  { name: "potStep", takes: 2, lufs: -17, make: (r, k) => fade(mix(0.3, [iron(r, 0.28, k ? 410 : 460, 0.09), 0.9], [clod(r, 210, 0.05), 0.6], [modes(0.04, 2300, [[1, 1, 0.015]], r), 0.3, 0.06], [modes(0.04, 2600, [[1, 1, 0.015]], r), 0.25, 0.085]), 0, 0.03) },
  { name: "potCluck", takes: 2, lufs: -17, make: (r, k) => fade(k ? mix(0.36, [bok(r, 1), 0.8], [bok(r, 1.12, 0.17), 1, 0.17]) : mix(0.2, [bok(r, 1.05, 0.17), 1]), 0.001, 0.02) },
  {
    // DANGER, 1.9 s: it presses. The hat rattles faster and faster over a belly that growls. At 62 %, "ting": now the rings stand still. Then only "iiiih", higher and higher.
    name: "potPress", lufs: -13.5,
    make(r) {
      const s = 1.9, lock = 0.62 * s, x = silence(s);
      for (const [k, t] of quicker(0, s - 0.05, 0.2, 0.042).entries()) put(x, clank(r, k % 2 ? 1010 : 830, 0.045), t, 0.4 + 0.5 * (t / s));
      for (const [k, t] of [0.02, 0.42, 0.8].entries()) put(x, bok(r, 0.9 + 0.12 * k, 0.24), t, 0.6 + 0.08 * k);
      put(x, level(gain(mix(s, [band(saw(s, geo([0, 62], [s, 124])), 620, 2), 1], [band(noise(s, r), geo([0, 700], [s, 1500]), 2), 0.4]), (t) => 0.25 + 0.75 * (t / s))), 0, 0.42);
      put(x, glass(r, 2093, 0.4), lock, 0.6); put(x, glass(r, 3136, 0.3), lock + 0.045, 0.35); put(x, hen(r, s - lock - 0.03, geo([0, 520], [0.68, 940]), (t) => swell(0.06, 0.56, 0.04)(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 21 * t)), [[0, "e"], [0.2, "i"], [0.7, "i"]], 0.2, 0.2), lock + 0.02, 0.6);
      return fade(sat(level(x), 1.7), 0.001, 0.02);
    },
  },
  {
    // "k... TOCK! Fip, fip, fip!" At 0.14 s the hat flies, and it whirs until it is back at 0.98 s.
    name: "potToss", lufs: -11.5,
    make(r) {
      const s = 0.98, x = silence(s), at = 0.14;
      put(x, hen(r, 0.13, geo([0, 420], [0.13, 640]), swell(0.01, 0.09, 0.02), [[0, "o"], [0.13, "o"]]), 0, 0.4); put(x, sat(mix(0.4, [iron(r, 0.4, 480, 0.18), 1], [sine(0.2, geo([0, 260], [0.09, 1150]), hit(0.001, 0.13)), 0.8], [level(gain(band(noise(0.12, r), 1500, 0.8), hit(0.001, 0.05))), 0.6]), 2), at, 1); put(x, hen(r, 0.3, geo([0, 560], [0.06, 820], [0.3, 520]), swell(0.008, 0.14, 0.14), [[0, "o"], [0.08, "a"], [0.3, "o"]]), at, 0.55);
      for (let k = 0; k < 3; k++) put(x, sine(0.24, geo([0, 620 + 140 * k], [0.24, 1700 + 260 * k]), swell(0.02, 0.08, 0.13)), at + 0.09 + 0.09 * k, 0.32);
      put(x, level(gain(band(noise(0.8, r), geo([0, 1700], [0.4, 2300], [0.8, 1300]), 2), (t) => swell(0.08, 0.45, 0.27)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 17 * t)))), at + 0.04, 0.35);
      return fade(sat(level(x), 1.6), 0.002, 0.04);
    },
  },
  // The hat is back: "KLAPP-app".
  { name: "potClap", lufs: -15, make: (r) => fade(mix(0.4, [clank(r, 640, 0.11), 1], [clank(r, 720, 0.08), 0.55, 0.12], [clank(r, 760, 0.05), 0.3, 0.2]), 0, 0.05) },
  // "Plopp." Hot, round and soft.
  { name: "dumpling", takes: 3, lufs: -13.5, make: (r, k) => fade(mix(0.3, [sat(sine(0.2, geo([0, 620 + 60 * k], [0.05, 270 + 30 * k], [0.2, 210]), hit(0.002, 0.13)), 4), 1], [level(gain(band(noise(0.2, r), 1000, 0.8), hit(0.003, 0.07))), 0.55], [level(gain(band(noise(0.28, r), 3400, 1), swell(0.02, 0.04, 0.2))), 0.2, 0.02]), 0.001, 0.04) },
  // It sits down on its fire: "Tsss-klonk. Hm!"
  { name: "potSit", lufs: -15, make: (r) => fade(mix(0.62, [level(gain(band(noise(0.3, r), 3000, 1), swell(0.01, 0.06, 0.2))), 0.45], [iron(r, 0.4, 420, 0.13), 0.9, 0.06], [hen(r, 0.26, geo([0, 420], [0.1, 480], [0.26, 340]), swell(0.02, 0.14, 0.09), [[0, "m"], [0.26, "m"]]), 0.8, 0.28]), 0.001, 0.04) },
  // Its fire is out: "PSCHHHH... ooooh?"
  { name: "potCold", lufs: -12.5, make: (r) => fade(mix(0.95, [level(gain(mix(0.85, [band(noise(0.85, r), geo([0, 4200], [0.85, 1500]), 0.8), 1], [band(noise(0.85, r, "pink"), 800, 1), 0.4]), hit(0.004, 0.42))), 1], [hen(r, 0.6, geo([0, 640], [0.2, 560], [0.6, 300]), swell(0.05, 0.3, 0.24), [[0, "o"], [0.6, "u"]], 0.25), 0.7, 0.3]), 0.001, 0.06) },
  {
    // It freezes, and its lid with it: "brrr-tktktktk".
    name: "potChatter", lufs: -16,
    make(r) {
      const s = 1.2, x = silence(s), g = (t: number) => swell(0.03, 1, 0.15)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 1.7 * t));
      for (let k = 0; k < 16; k++) put(x, clank(r, k % 2 ? 1300 : 1120, 0.025), k * 0.073, 0.8 * g(k * 0.073 + 0.03));
      put(x, hen(r, 1.1, (t) => 430 + 25 * Math.sin(2 * Math.PI * 3 * t), (t) => swell(0.05, 0.85, 0.18)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 19 * t)), [[0, "u"], [0.5, "e"], [1.1, "u"]]), 0.03, 0.5);
      return fade(x, 0.001, 0.04);
    },
  },
  // The hat rolls on the ground like a coin, and lies still.
  { name: "potRoll", lufs: -15, make: (r) => { const x = silence(0.98); put(x, clank(r, 600, 0.12), 0, 1); for (const [k, t] of quicker(0.14, 0.86, 0.13, 0.028).entries()) put(x, clank(r, (k % 2 ? 700 : 780) + 220 * t, 0.035), t, 0.75 - 0.5 * t); put(x, clod(r, 240, 0.05), 0.87, 0.35); return fade(level(x), 0, 0.04); } },
  // Thick soup that boils: "blubb, blobb". It is open.
  { name: "soup", loop: true, lufs: -21, make: (r) => { const S = 1.7; return loop(level(mix(S, [level(bubbles(S, r, 13, 300, 760)), 1], [level(bubbles(S, r, 22, 700, 1500)), 0.35], [level(band(noise(S, r, "pink"), 1300, 0.8)), 0.12])), 1.3, 0.35); } },
  // Something falls into the soup: "PLATSCH", and "GLUPP" goes down.
  { name: "potSplash", lufs: -12.5, make: (r) => fade(mix(0.5, [sat(sine(0.16, geo([0, 700], [0.06, 260], [0.16, 480]), hit(0.002, 0.13)), 3), 0.8], [water(r, 0.42, geo([0, 2300], [0.42, 900]), hit(0.003, 0.2)), 0.9], [level(bubbles(0.4, r, 34, 500, 1500)), 0.4, 0.08]), 0.001, 0.05) },
  { name: "potGulp", lufs: -14, make: (r) => fade(mix(0.42, [sat(sine(0.22, geo([0, 560], [0.09, 270], [0.22, 520]), hit(0.006, 0.18)), 2), 1], [iron(r, 0.3, 520, 0.08), 0.35, 0.1], [hen(r, 0.2, geo([0, 330], [0.2, 480]), swell(0.02, 0.1, 0.07), [[0, "m"], [0.2, "m"]]), 0.6, 0.2]), 0.001, 0.03) },
  // Burp! And its fire is on again.
  { name: "potBurp", lufs: -13.5, make: (r) => fade(mix(0.62, [hen(r, 0.44, geo([0, 210], [0.12, 290], [0.44, 180]), (t) => swell(0.02, 0.28, 0.13)(t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 25 * t)), [[0, "o"], [0.2, "a"], [0.44, "o"]], 0.2, 0.5), 1], [level(gain(band(noise(0.5, r, "pink"), geo([0, 500], [0.2, 1300], [0.5, 700]), 0.8), swell(0.05, 0.1, 0.33))), 0.5, 0.1]), 0.001, 0.04) },
  // It is so cross that it whistles like a kettle.
  { name: "potWhistle", lufs: -16, make: (r) => fade(mix(0.8, [sine(0.8, (t) => 1500 + 900 * Math.min(1, t / 0.45) + 40 * Math.sin(2 * Math.PI * 26 * t), swell(0.06, 0.56, 0.16)), 0.8], [level(gain(band(noise(0.8, r), geo([0, 1500], [0.45, 2600], [0.8, 2500]), 4), swell(0.03, 0.6, 0.15))), 0.4]), 0.002, 0.04) },
  { name: "potScratch", lufs: -19, make: (r) => fade(mix(0.5, ...[0, 0.17, 0.34].map((t, k): [Sig, number, number] => [level(gain(mix(0.15, [band(noise(0.15, r), geo([0, 1900], [0.15, 900]), 1.2), 1], [patter(0.15, r, 150, 500, 1500, 0.008), 0.6]), swell(0.012, 0.05, 0.08))), 1 - 0.15 * k, t])), 0.001, 0.02) },
  // It smells its own soup: "Mmmmh."
  { name: "potMm", lufs: -17, make: (r) => fade(hen(r, 0.62, geo([0, 330], [0.2, 440], [0.62, 300]), swell(0.05, 0.35, 0.2), [[0, "m"], [0.62, "m"]]), 0.002, 0.04) },
  // A wooden spoon goes around in it, and it tickles.
  { name: "potStir", lufs: -17, make: (r) => fade(mix(0.95, [level(gain(band(noise(0.95, r, "pink"), (t) => 900 + 350 * Math.sin(2 * Math.PI * 2.1 * t), 2), (t) => swell(0.05, 0.75, 0.15)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 2.1 * t)))), 0.7], [clank(r, 780, 0.05), 0.4, 0.2], [clank(r, 860, 0.05), 0.35, 0.68], [level(bubbles(0.9, r, 14, 450, 1100)), 0.35]), 0.002, 0.04) },
  { name: "potGiggle", lufs: -16.5, make: (r) => fade(mix(0.6, ...[0, 0.12, 0.24, 0.37].map((t, k): [Sig, number, number] => [hen(r, 0.1, geo([0, 620 + 50 * k], [0.1, 500 + 50 * k]), swell(0.012, 0.04, 0.045), [[0, "i"], [0.1, "e"]], 0.3), 0.8 + 0.06 * k, t])), 0.001, 0.02) },
  // A child tastes: "Mmmh!" The one word that it has waited for.
  { name: "potTaste", lufs: -15.5, make: (r) => fade(voice(0.7, geo([0, 430], [0.16, 400], [0.4, 640], [0.7, 500]), swell(0.04, 0.42, 0.22), [[0, "m"], [0.7, "m"]], r, { size: 1.3, breath: 0.08, vibrato: 0.02 }), 0.002, 0.05) },
  // Nobody was ever as proud as this: "bok-bok-bok-bo-BOOOOK!"
  { name: "potProud", lufs: -13.5, make: (r) => fade(mix(1, ...[0, 0.14, 0.28].map((t, k): [Sig, number, number] => [bok(r, 1 + 0.06 * k, 0.12), 0.7, t]), [hen(r, 0.5, geo([0, 520], [0.12, 860], [0.3, 800], [0.5, 540]), swell(0.02, 0.27, 0.2), [[0, "o"], [0.12, "a"], [0.5, "o"]]), 1, 0.44]), 0.001, 0.04) },
];
