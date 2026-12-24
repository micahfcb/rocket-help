import { band, between, bubble, crackle, fade, gain, geo, hit, hz, len, level, lift, loop, low, mix, modes, noise, patter, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import { boot } from "./autumn.ts";
import { egg } from "./egg.ts";
import { pot } from "./farm.ts";
import { hose } from "./green.ts";
import { clock } from "./honey.ts";
import { eggInstruments } from "./instruments.ts";
import { letters } from "./letters.ts";
import { teeth } from "./orange.ts";
import { light } from "./race.ts";
import type { Recipe } from "./recipe.ts";
import { umbrella } from "./sea.ts";
import { unicorn } from "./unicorn.ts";

type R = () => number;
/** Planet 11, the last one. Its palette: thin glass, warm lamps, snow, and a music box as large as a tree. */

/** The music box of the tree. A tooth of steel in a wooden box, and a lamp that glows behind the note. */
const carol = (m: number): Recipe["make"] => (r) => {
  const s = 1, f = hz(m);
  return fade(room(lift(mix(s, [modes(s, f, [[1, 1, 0.75], [2.01, 0.45, 0.45], [3.02, 0.35, 0.3], [5.9, 0.18, 0.08]], r), 0.8], [gain(sine(s, (t) => f * (1 + 0.004 * Math.sin(2 * Math.PI * 5 * t))), swell(0.06, 0.1, 0.7)), 0.35], [gain(band(noise(0.05, r), 2400, 1.5), hit(0.0005, 0.01)), 0.5]), 1.2, 0.75), 0.22, 1.1, 1.2, 4500, 0.1), 0, 0.3);
};
const glass = (r: R, f: number, s = 0.8, a = 0.3) => modes(s, f, [[1, 1, a], [2.32, 0.7, 0.7 * a], [4.25, 0.5, 0.4 * a], [6.6, 0.25, 0.2 * a]], r);
const click = (r: R, f = 2400, a = 0.015) => gain(band(noise(0.08, r), f, 1.2), hit(0.0006, a));

export const tree: Recipe[] = [
  ...[64, 76].map((n): Recipe => ({ name: `carol.${n}`, note: n, lufs: -20.5, make: carol(n) })),
  {
    // Night wind in branches with snow, and far away thousands of tiny glasses touch each other.
    name: "treeAir", loop: true, lufs: -32,
    make(r) {
      const S = 2.9, a = wander(r, 1, S), x = mix(S, [level(gain(band(noise(S, r, "pink"), (t) => 520 + 160 * a(t), 0.9), (t) => 0.7 + 0.3 * a(t))), 1]);
      for (let k = 0; k < 7; k++) put(x, glass(r, between(r, 2100, 3900), 0.35, 0.1), 0.1 + k * 0.36 + 0.15 * r(), between(r, 0.05, 0.14));
      return loop(x, 2.4, 0.42);
    },
  },
  // Only a mirror: the glass rings, round and clear. It is empty in there.
  { name: "glassRing", lufs: -15, make: (r) => fade(room(mix(0.85, [glass(r, 988, 0.8, 0.34), 0.8], [glass(r, 1318, 0.7, 0.25), 0.35, 0.06], [click(r), 0.4]), 0.15, 0.8, 0.8, 5000, 0.05), 0, 0.15) },
  // The picture runs down like paint: "swiiiuuu-plip".
  { name: "glassWet", lufs: -16, make: (r) => { const a = wander(r, 24, 0.7); return fade(mix(0.8, [gain(sine(0.6, (t) => geo([0, 1500], [0.55, 480])(t) * (1 + 0.03 * a(t))), swell(0.05, 0.3, 0.22)), 0.45], [level(gain(band(noise(0.65, r), geo([0, 3000], [0.6, 900]), 1.5), swell(0.03, 0.35, 0.25))), 0.6], [bubble(620, 0.08, 1), 0.7, 0.6]), 0.001, 0.05); } },
  // A child sits in the ball, and finds it very funny. The glass makes the voice small and round.
  { name: "glassLaugh", takes: 3, lufs: -15.5, make: (r, k) => { const f = [430, 520, 380][k], n = [4, 5, 4][k], x = silence(0.75); for (let i = 0; i < n; i++) put(x, level(voice(0.12, geo([0, f * (1.35 - 0.07 * i)], [0.12, f * (1.05 - 0.06 * i)]), swell(0.012, 0.05, 0.05), [[0, k === 1 ? "i" : "e"], [0.12, "i"]], r, { size: 1.35, breath: 0.25 })), 0.02 + i * 0.125, 1 - 0.1 * i); return fade(mix(0.75, [x, 0.7], [band(x, 1550, 3), 0.7]), 0.001, 0.05); } },
  // There is a real fire behind this glass. It trembles, thin and quick, and it does not stop.
  { name: "glassFire", loop: true, lufs: -18, make: (r) => { const S = 1.7, a = wander(r, 9, S), x = silence(S); for (let t = 0; t < S - 0.1; t += 0.052 + 0.02 * r()) put(x, glass(r, 1480 * (1 + 0.012 * a(t)), 0.09, 0.03), t, 0.45 + 0.3 * Math.sin(2 * Math.PI * 2.5 * t) ** 2); return loop(mix(S, [level(x), 0.8], [level(band(crackle(S, r, 34, 0.5), 1300, 0.7)), 0.55], [level(gain(band(noise(S, r, "pink"), 480, 1), (t) => 0.6 + 0.4 * a(t))), 0.35]), 1.25, 0.4); } },
  // Water on it: "KSSSCHHH", and the hot glass sings upward.
  { name: "glassHiss", lufs: -14, make: (r) => fade(mix(1, [level(gain(band(noise(0.95, r), geo([0, 5200], [0.9, 2200]), 0.7), hit(0.004, 0.45))), 0.9], [gain(sine(0.7, geo([0, 740], [0.6, 1480])), swell(0.1, 0.3, 0.25)), 0.25, 0.08], [level(patter(0.8, r, 70, 1500, 4000, 0.006)), 0.3]), 0.001, 0.1) },
  // The snow under it melts: "plip... tss".
  { name: "snowDrop", takes: 2, lufs: -17, make: (r, k) => fade(mix(0.26, [bubble(k ? 940 : 760, 0.07, 1.2), 1], [level(gain(band(noise(0.16, r), 4200, 1), hit(0.01, 0.06))), 0.22, 0.07]), 0.0005, 0.03) },
  { name: "ribbonFire", loop: true, lufs: -20, make: (r) => loop(mix(1.5, [level(gain(band(noise(1.5, r), 2900, 1.2), (t) => 0.55 + 0.45 * Math.sin(2 * Math.PI * 14 * t) ** 2)), 0.6], [level(crackle(1.5, r, 45, 0.4)), 0.8]), 1.1, 0.35) },
  // One lamp of the garland: "pop!" It only got warm.
  { name: "lampPop", lufs: -16, make: (r) => fade(mix(0.3, [sat(sine(0.12, geo([0, 900], [0.08, 380]), hit(0.0008, 0.07)), 2), 0.9], [glass(r, 2600, 0.28, 0.09), 0.5, 0.01], [click(r, 1800, 0.02), 0.5]), 0, 0.03) },
  // The ball turns once, 2.5 seconds. Heavy glass on snow, round and round, and slower at the end.
  {
    name: "ballTurn", lufs: -17,
    make(r) {
      const s = 2.55, sp = (t: number) => Math.sin(Math.PI * Math.min(1, t / 2.5)), x = silence(s); let ph = 0;
      for (let t = 0.05; t < 2.45; ) { put(x, glass(r, 1100 + 500 * sp(t), 0.14, 0.05), t, 0.3 + 0.7 * sp(t)); ph++; t += 0.3 - 0.21 * sp(t); }
      return fade(mix(s, [level(x), 0.6], [level(gain(band(noise(s, r, "pink"), (t) => 380 + 700 * sp(t), 1.6), (t) => 0.1 + sp(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 7 * t)))), 0.7], [gain(sine(s, (t) => 330 + 220 * sp(t)), (t) => 0.8 * sp(t)), 0.35]), 0.01, 0.1);
    },
  },
  {
    // The ball opens like a flower. Petal after petal, and each one is a note of the same wide chord.
    name: "flower", lufs: -13,
    make(r) {
      const s = 2, x = silence(s);
      for (const [k, m] of [48, 55, 60, 64, 67, 72, 76, 79].entries()) { put(x, glass(r, hz(m + 12), 1.4, 0.9), 0.05 + 0.11 * k, 0.45); put(x, gain(saw(1.7, hz(m)), swell(0.35, 0.4, 0.8)), 0.05 + 0.11 * k, 0.12); }
      return fade(room(mix(s, [low(x, 5200), 1], [level(gain(band(noise(1.4, r), geo([0, 500], [1.1, 2600]), 1), swell(0.7, 0.1, 0.5))), 0.14]), 0.2, 1.3, 1.4, 5000, 0.1), 0.001, 0.3);
    },
  },
];

/** Boss 11. Its palette: thick wool, big hands, and nobody to clap with. */

/** What a hand can play: one stroke over fat strings, damped with the palm. */
const strum = (m: number): Recipe["make"] => (r) => {
  const s = 0.6, f = hz(m), x = silence(s);
  for (const [k, c] of [-9, 5, 0].entries()) put(x, gain(low(saw(s - 0.05, f * 2 ** (c / 1200)), geo([0, 4200], [0.1, 1500], [s, 600])), hit(0.002, 0.2)), k * 0.011, 0.6);
  return fade(sat(level(mix(s, [level(x), 0.8], [band(level(x), 1050, 1.6), 1.3], [gain(band(noise(0.05, r), 1700, 1), hit(0.0005, 0.012)), 0.6])), 1.8), 0, 0.12);
};
const wool = (r: R, s: number, a: number, b: number, g = swell(0.05, s * 0.4, s * 0.4)) => level(gain(band(noise(s, r, "pink"), geo([0, a], [s, b]), 1.3), (t) => g(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (22 + 26 * t) * t))));
const clap = (r: R, f = 1200, a = 0.06) => { const x = silence(0.3); for (const t of [0, 0.007, 0.016]) put(x, gain(band(noise(0.25, r), f, 0.9), hit(0.0006, t > 0.01 ? a : 0.008)), t, 1); return level(x); };
const thud = (r: R, f = 150) => mix(0.45, [sat(sine(0.4, geo([0, 3.2 * f], [0.05, 1.3 * f], [0.4, f]), hit(0.002, 0.2)), 4), 0.9], [level(gain(band(noise(0.2, r, "pink"), 700, 0.8), hit(0.002, 0.06))), 0.6]);
type Path = Parameters<typeof voice>[3];
/** It speaks through its palm: soft, big, and full of fluff. */
const palm = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath = 0.18) => { const v = voice(s, f, g, path, r, { size: 0.82, breath, rough: 0.05, tilt: 1700 }); return lift(level(mix(s, [v, 1], [band(v, 900, 3), 0.3])), 1.4, 0.55); };

export const glove: Recipe[] = [
  ...[52, 64].map((n): Recipe => ({ name: `strum.${n}`, note: n, lufs: -21, make: strum(n) })),
  { name: "fingers", lufs: -22, make: (r) => fade(mix(0.14, [clap(r, 2100, 0.018), 0.8], [modes(0.12, 1250, [[1, 1, 0.025]], r), 0.5]), 0, 0.02) },
  // The three signs. Learn them with closed eyes.
  // 1 FIST: one low, round, closed knock. "BOMM."
  { name: "signFist", lufs: -12.5, make: (r) => fade(lift(mix(0.42, [sat(sine(0.36, geo([0, 420], [0.06, 270], [0.36, 247]), hit(0.003, 0.2)), 6), 0.8], [level(gain(band(saw(0.36, 247), 740, 1.6), hit(0.004, 0.17))), 1], [gain(band(noise(0.1, r), 900, 1), hit(0.001, 0.02)), 0.5]), 2, 0.4), 0.0005, 0.05) },
  // 2 FLAT HAND: one long and wide tone that opens to all sides. "wuuuAAAAH."
  { name: "signFlat", lufs: -13, make: (r) => fade(sat(level(mix(0.85, ...[294, 370, 440].map((f, i): [Sig, number] => [low(saw(0.85, (t) => f * (1 + (i - 1) * 0.02 * Math.min(1, t * 2)), swell(0.12, 0.45, 0.26)), geo([0, 500], [0.45, 3000], [0.85, 2200])), 0.6]), [wool(r, 0.8, 600, 1800), 0.25])), 1.5), 0.002, 0.06) },
  // 3 SCISSORS: two quick, high, thin tones. "tschi-KLIPP."
  { name: "signSnip", lufs: -12.5, make: (r) => fade(sat(level(mix(0.42, [modes(0.2, 1568, [[1, 1, 0.07], [2.7, 0.6, 0.03]], r), 0.8], [level(gain(band(noise(0.1, r), geo([0, 2200], [0.1, 3800]), 2), swell(0.03, 0.03, 0.03))), 0.4], [modes(0.26, 2093, [[1, 1, 0.09], [2.7, 0.6, 0.04]], r), 1, 0.14], [clap(r, 2700, 0.015), 0.6, 0.14])), 1.5), 0.001, 0.05) },
  // Its eye turns gold: this one it means. A warm "ding".
  { name: "gloveDing", lufs: -12.5, make: (r) => fade(room(mix(0.65, [modes(0.6, 880, [[1, 1, 0.4], [2, 0.5, 0.25], [3, 0.25, 0.15]], r), 0.8], [modes(0.6, 1109, [[1, 1, 0.35], [2, 0.4, 0.2]], r), 0.6, 0.02]), 0.12, 1, 0.8, 4500, 0), 0, 0.12) },
  // Something very large comes through the air, 0.52 s until it is here.
  { name: "gloveSwing", lufs: -15.5, make: (r) => fade(level(gain(band(noise(0.55, r, "pink"), geo([0, 350], [0.5, 1700], [0.55, 900]), 1.3), swell(0.44, 0.02, 0.09))), 0.002, 0.03) },
  { name: "gloveFist", lufs: -11.5, make: (r) => fade(lift(mix(0.48, [thud(r, 170), 1], [level(gain(band(noise(0.3, r), 820, 0.9), hit(0.002, 0.09))), 0.7]), 2.2, 0.4), 0.0005, 0.05) },
  { name: "gloveFlat", lufs: -11.5, make: (r) => fade(sat(level(mix(0.45, [clap(r, 850, 0.09), 1], [thud(r, 190), 0.6], [clap(r, 2200, 0.03), 0.35])), 1.7), 0, 0.05) },
  { name: "gloveSnip", lufs: -12, make: (r) => fade(mix(0.55, ...[0, 0.33].map((t, i): [Sig, number, number] => [mix(0.2, [clap(r, 2300, 0.03), 1], [modes(0.18, i ? 2093 : 1760, [[1, 1, 0.05], [2.7, 0.6, 0.02]], r), 0.6]), i ? 0.8 : 1, t])), 0, 0.03) },
  // Land between the fingers: "knrrrz... plopp?" It pulls, and nothing moves.
  { name: "gloveStuck", lufs: -13, make: (r) => fade(mix(0.75, [thud(r, 220), 0.8], [level(gain(band(saw(0.5, (t) => 90 + 60 * Math.sin(2 * Math.PI * 5 * t)), 900, 2), swell(0.03, 0.3, 0.15))), 0.6, 0.12], [palm(r, 0.24, geo([0, 260], [0.24, 480]), swell(0.02, 0.14, 0.07), [[0, "u"], [0.24, "o"]]), 0.8, 0.5]), 0.0005, 0.04) },
  { name: "gloveStep", takes: 2, lufs: -18, make: (r, k) => fade(mix(0.16, [sat(sine(0.12, geo([0, k ? 620 : 520], [0.1, 260]), hit(0.001, 0.05)), 3), 0.8], [level(gain(band(noise(0.1, r, "pink"), 1100, 1), hit(0.002, 0.03))), 0.6]), 0, 0.03) },
  { name: "gloveWool", lufs: -19, make: (r) => fade(wool(r, 0.3, 700, 1900), 0.001, 0.03) },
  // The palm is open and tired: "hah... hah..."
  { name: "glovePant", loop: true, lufs: -20, make: (r) => { const S = 1.65, P = 0.6; return loop(palm(r, S, (t) => 250 + 40 * Math.sin((2 * Math.PI * t) / P), (t) => Math.max(0, Math.sin((2 * Math.PI * t) / P)) ** 1.5 + 0.02, [[0, "a"], [S, "a"]], 0.8), 1.2, 0.4); } },
  // Right in the palm, and there it is the most ticklish.
  { name: "gloveTickle", lufs: -13, make: (r) => { const x = silence(1); for (let i = 0; i < 6; i++) put(x, palm(r, 0.13, geo([0, 480 - 25 * i + 60 * (i % 2)], [0.13, 330 - 15 * i]), swell(0.012, 0.06, 0.055), [[0, i % 2 ? "o" : "i"], [0.13, i % 2 ? "o" : "i"]], 0.3), 0.02 + 0.145 * i, 1 - 0.07 * i); return fade(x, 0.001, 0.04); } },
  { name: "gloveOoh", lufs: -16, make: (r) => fade(palm(r, 0.5, geo([0, 290], [0.2, 430], [0.5, 360]), swell(0.05, 0.22, 0.2), [[0, "u"], [0.25, "o"], [0.5, "u"]]), 0.001, 0.05) },
  { name: "gloveHm", lufs: -16.5, make: (r) => fade(palm(r, 0.26, geo([0, 230], [0.1, 280], [0.26, 200]), swell(0.02, 0.13, 0.09), [[0, "m"], [0.26, "m"]]), 0.001, 0.03) },
  // Wet wool, shaken like a dog.
  { name: "gloveShake", lufs: -14.5, make: (r) => fade(mix(0.75, [level(gain(band(noise(0.7, r), 1300, 0.8), (t) => swell(0.04, 0.4, 0.25)(t) * Math.abs(Math.sin(2 * Math.PI * 6.5 * t)))), 0.9], [level(patter(0.7, r, 90, 1500, 4200, 0.007)), 0.4]), 0.001, 0.04) },
  {
    /**
     * THE HIGH FIVE. A clap of two hands that were made for each other: the crack, the warm belly of it, the air that rushes away, and then the whole tree begins to ring.
     */
    name: "highFive", lufs: -7.5,
    make(r) {
      const s = 2.2, x = silence(s);
      put(x, clap(r, 1250, 0.11), 0, 1); put(x, clap(r, 2700, 0.05), 0, 0.55); put(x, thud(r, 165), 0, 0.9);
      for (const [k, m] of [50, 57, 62, 66, 69, 74, 78, 81].entries()) { put(x, gain(sat(saw(2, hz(m)), 1.4), swell(0.012, 0.7, 1.1)), 0.012, 0.13 - 0.007 * k); put(x, modes(1.9, hz(m + 12), [[1, 1, 1], [2, 0.4, 0.5], [2.76, 0.25, 0.3]], r), 0.012 + 0.012 * k, 0.12); }
      put(x, level(gain(band(noise(1.5, r), geo([0, 3600], [1.4, 700]), 0.7), hit(0.004, 0.45))), 0.01, 0.4);
      return fade(sat(level(room(low(x, 7500), 0.2, 1.5, 1.7, 5500, 0.1)), 2.2), 0, 0.4);
    },
  },
];

/** The last party: a small version of one note, and of one joke, of each boss. Their whole banks stay on the disk. */
const from = (list: Recipe[], name: string, s: number, lufs?: number): Recipe => {
  const x = list.find((y) => y.name === name)!;
  return { name: x.name, lufs: lufs ?? x.lufs, ...(x.note !== undefined && { note: x.note }), make: (r) => { const y = x.make(r, 0); return y.length > len(s) ? fade(y.slice(0, len(s)) as Sig, 0, Math.min(0.12, s / 3)) : y; } };
};
export const friends: Recipe[] = [
  from(eggInstruments, "reed.55", 0.35), from(letters, "honk.60", 0.35), from(unicorn, "diva.70", 0.6), from(hose, "hosehorn.58", 0.4), from(teeth, "ivory.82", 0.22), from(clock, "bassoon.48", 0.45), from(umbrella, "organ.72", 0.35), from(boot, "kazoo.70", 0.42), from(pot, "wah.70", 0.4), from(light, "beep.76", 0.24),
  from(egg, "eggOuch", 0.7, -15), from(hose, "sprinkler", 0.6, -18), from(teeth, "teethSnap", 0.12, -15), from(clock, "clockRing", 0.75, -15), from(umbrella, "umbOpen", 0.24, -15), from(umbrella, "umbWhee", 0.85, -16),
  from(boot, "bootSneeze", 0.8, -14), from(pot, "potCluck", 0.2, -16.5), from(pot, "dumpling", 0.26, -14), from(light, "lightStop", 0.5, -13), from(light, "lightGo", 0.72, -14),
];
