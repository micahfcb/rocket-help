import { band, between, bubble, fade, gain, geo, high, hit, hz, level, lift, lin, loop, low, mix, modes, noise, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

type R = () => number;
/** Planet 6. Its palette: thick honey, warm wax, creaking straw, and bees like small old propeller planes. Everything is low and slow: a high buzz would hurt after a minute. */
const hum = (m: number): Recipe["make"] => (r) => {
  // A choir of three sleepy bees behind closed lips. The wings beat softly in it.
  const s = 1.75, f = hz(m), one = (k: number) => level(voice(s, (t) => f * k * (1 + 0.018 * Math.exp(-t * 7)), 1, [[0, "m"], [0.5, "o"], [s, "m"]], r, { size: 0.95, breath: 0.05, tilt: 1700 }));
  const x = mix(s, [one(1), 0.8], [one(1.004), 0.5], [one(0.9965), 0.5], [sine(s, f * 2), 0.16]);
  return fade(room(gain(level(x), (t) => swell(0.14, 0.75, 0.8)(t) * (0.82 + 0.18 * Math.sin(2 * Math.PI * 21 * t))), 0.2, 1.3, 1, 2600, 0), 0.002, 0.25);
};
/** A drop of amber on a tine of wood: it sags a little, like everything here. */
const amber = (m: number): Recipe["make"] => (r) => {
  const s = 1.15, f = hz(m), sag = (t: number) => 1 + 0.03 * Math.exp(-t * 26);
  return fade(room(mix(s, [sine(s, (t) => f * sag(t), hit(0.003, 0.8)), 0.8], [sine(s, (t) => f * 2.99 * sag(t), hit(0.002, 0.16)), 0.3], [sine(s, (t) => f * 5.4 * sag(t), hit(0.001, 0.05)), 0.16], [gain(band(noise(s, r), 1200, 1), hit(0.001, 0.02)), 0.4]), 0.22, 1.2, 1.1, 3600, 0.12), 0, 0.3);
};
/** Something thick closes over a hole: "plopp". */
const plop = (f: number, s = 0.24) => mix(s, [sine(s, geo([0, f * 0.65], [0.05, f * 0.88], [0.13, f * 1.8]), hit(0.006, 0.12)), 0.75], [sine(s, geo([0, f * 1.3], [0.05, f * 1.76], [0.13, f * 3.6]), hit(0.006, 0.09)), 0.55]);
/** Strings of honey that stretch and let go. */
const smack = (r: R, s: number) => level(gain(band(noise(s, r), geo([0, 500], [s, 1700]), 3), (t) => (t / s) ** 0.5 * (0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * (18 * t + 26 * t * t)))) * Math.min(1, (s - t) / 0.03)));

export const honey: Recipe[] = [
  ...[57, 67].map((n): Recipe => ({ name: `hum.${n}`, note: n, lufs: -21.5, make: hum(n) })),
  ...[67, 79].map((n): Recipe => ({ name: `amber.${n}`, note: n, lufs: -21.5, make: amber(n) })),
  {
    // Late sun: warm air, and far away a whole village of bees that hums while it falls asleep.
    name: "honeyAir", loop: true, lufs: -31.5,
    make(r) {
      const S = 3, w = wander(r, 2, S), y = mix(S, [level(band(noise(S, r, "pink"), (t) => 520 * 2 ** (0.35 * w(t)), 0.8)), 0.6]);
      for (const f of [147, 165, 196]) { const a = wander(r, 1.6, S), b = wander(r, 3, S); put(y, level(low(saw(S, (t) => f * (1 + 0.012 * b(t)), (t) => 0.5 + 0.5 * a(t)), 1300)), 0, 0.2); }
      return loop(level(room(y, 0.35, 1.5, 1.4, 2200, 0)), 2.6, 0.35);
    },
  },
  {
    // One bee, close by: putt putt putt, an old propeller plane with a cold.
    name: "beePlane", loop: true, lufs: -22,
    make(r) {
      const s = 1, x = silence(s), n = 26;
      for (let k = 0; k < n; k++) { const f = k % 2 ? 500 : 440, y = mix(0.07, [sat(sine(0.07, geo([0, f], [0.05, f * 0.6]), hit(0.002, 0.026)), 2.5), 0.9], [gain(band(noise(0.07, r), 900, 1.2), hit(0.001, 0.014)), 0.6]), t = k / n; const room_ = Math.min(0.07, s - t); put(x, y.slice(0, Math.floor(room_ * 48000)) as Sig, t, k % 2 ? 0.75 : 1); if (room_ < 0.07) put(x, y.slice(Math.floor(room_ * 48000)) as Sig, 0, 1); }
      return x;
    },
  },
  // A hive of straw leans in the warm wind.
  { name: "hiveCreak", lufs: -24, make: (r) => fade(mix(0.75, [level(gain(band(saw(0.7, (t) => 34 + 26 * Math.sin((Math.PI * t) / 0.7) + 3 * Math.sin(40 * t)), 780, 4), swell(0.12, 0.3, 0.28))), 0.8], [gain(band(noise(0.7, r), 1500, 2), (t) => 0.5 * swell(0.12, 0.3, 0.28)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 24 * t))), 0.7]), 0.002, 0.08) },
  { name: "plop", takes: 2, lufs: -21, make: (r, k) => fade(mix(0.26, [plop((k ? 430 : 520) * between(r, 0.97, 1.03)), 1]), 0.001, 0.05) },
  {
    // Honey that boils: fat bubbles, never two the same.
    name: "honeyBoil", loop: true, lufs: -20,
    make(r) {
      const s = 1.6, x = silence(s), add = (y: Sig, t: number, g: number) => { put(x, y, t, g); put(x, y, t - s, g); };
      for (let k = 0; k < 11; k++) add(plop(between(r, 300, 640), 0.2), (k + 0.7 * r()) * (s / 11), between(r, 0.45, 1));
      return x;
    },
  },
  {
    // A wax lid gives way: sticky strings, and "PLOPP".
    name: "lidPlopp", lufs: -14.5,
    make(r) {
      const s = 0.62, x = silence(s);
      put(x, smack(r, 0.2), 0, 0.5); put(x, level(sat(plop(420, 0.3), 2)), 0.17, 1); put(x, gain(band(noise(0.2, r), 1500, 0.9), hit(0.002, 0.07)), 0.24, 0.7); put(x, bubble(880, 0.06, 0.8), 0.42, 0.3);
      return fade(x, 0.002, 0.06);
    },
  },
  {
    // The hot one: water jumps off with a sharp "tsss" that climbs. This is it!
    name: "lidSteam", lufs: -14.5,
    make(r) {
      const s = 0.95, g = swell(0.02, 0.3, 0.6);
      return fade(mix(s, [level(gain(band(noise(s, r), geo([0, 2200], [0.5, 5200], [s, 6000]), 0.8), g)), 0.8], [sine(s, (t) => geo([0, 700], [0.5, 1500], [s, 1750])(t) * (1 + 0.01 * Math.sin(2 * Math.PI * 9 * t)), g), 0.35], [level(gain(band(noise(s, r), 900, 1.5), (t) => hit(0.002, 0.2)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 31 * t)))), 0.5]), 0.001, 0.15);
    },
  },
  {
    // Who knocks? A long yawn that falls over its own end, and a smack of the lips.
    name: "beeYawn", lufs: -15,
    make(r) {
      const s = 1.2, f = geo([0, 330], [0.3, 560], [0.6, 480], [1.0, 230]);
      return fade(mix(s, [level(voice(1.02, f, (t) => swell(0.12, 0.45, 0.42)(t) * (0.85 + 0.15 * Math.sin(2 * Math.PI * 25 * t)), [[0, "u"], [0.3, "a"], [0.65, "o"], [1.02, "m"]], r, { size: 1.25, breath: 0.3, tilt: 2300 })), 1], [plop(700, 0.09), 0.4, 1.06]), 0.002, 0.03);
    },
  },
  // Honey on the rocket: "schlopp", and it hangs on.
  { name: "sticky", lufs: -14.5, make: (r) => fade(mix(0.72, [sat(sine(0.2, geo([0, 520], [0.16, 190]), hit(0.003, 0.14)), 3), 0.8], [gain(band(noise(0.25, r), 1000, 0.8), hit(0.003, 0.1)), 1.2], [smack(r, 0.36), 0.5, 0.18], [plop(600, 0.18), 0.6, 0.52]), 0.001, 0.05) },
  {
    // Look up! A drop lets go of the ceiling, and its note slides down until it lands.
    name: "dropSign", lufs: -16,
    make(r) {
      const s = 1.2, f = geo([0, 1150], [0.12, 1250], [s, 420]), g = (t: number) => (0.45 + 0.55 * (t / s)) * Math.min(1, t / 0.03) * Math.min(1, (s - t) / 0.03), w = (t: number) => 0.72 + 0.28 * Math.sin(2 * Math.PI * (6 * t + 3 * t * t));
      return mix(s, [sine(s, f, (t) => g(t) * w(t)), 0.8], [sine(s, (t) => 2 * f(t), (t) => g(t) * w(t)), 0.2], [plop(620, 0.16), 0.6], [gain(band(noise(s, r), (t) => f(t) * 1.5, 5), g), 0.8]);
    },
  },
];

/** Boss 6. Its palette: a brass case, a long spring, a soft bare foot, and an old gentleman who is always late. */
const bassoon = (m: number): Recipe["make"] => (r) => {
  const s = 0.82, f = hz(m), g = swell(0.025, 0.28, 0.5), src = saw(s, (t) => f * (1 + 0.012 * Math.exp(-t * 30) + 0.004 * Math.sin(2 * Math.PI * 5.2 * t)));
  return fade(room(gain(level(mix(s, [band(src, 480, 2.2), 1], [band(src, 1150, 3), 0.7], [low(src, 420), 0.35], [gain(band(noise(s, r), 1500, 1), hit(0.004, 0.03)), 0.25])), g), 0.14, 1, 0.7, 3000, 0.06), 0.002, 0.15);
};
/** The old gentleman himself: a round nose, and a moustache before the mouth. */
type Path = Parameters<typeof voice>[3];
const say = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath = 0.12, rough = 0) => lift(level(voice(s, f, g, path, r, { size: 0.82, breath, rough, tilt: 2000, vibrato: 0.016 })), 1.7, 0.5);
const tock = (r: R, f: number, s = 0.2) => mix(s, [modes(s, f, [[1, 1, 0.07], [2.41, 0.5, 0.035], [4.1, 0.3, 0.02]], r), 0.9], [gain(high(noise(s, r), 2400), hit(0.0003, 0.006)), 0.6]);
/** One stroke on a bell like a soup bowl: round, and no edge. */
const bowl = (r: R, m: number, s = 0.8) => modes(s, hz(m), [[1, 1, 0.7], [2.01, 0.35, 0.35], [2.83, 0.18, 0.16], [4.2, 0.06, 0.06]], r);
const spring = (s: number, f: number, rate: number, fall = 4) => mix(s, [sine(s, (t) => f * (1 + 0.35 * Math.exp(-t * fall) * Math.sin(2 * Math.PI * rate * t)), hit(0.003, s * 0.8)), 0.7], [sine(s, (t) => 2.76 * f * (1 + 0.35 * Math.exp(-t * fall) * Math.sin(2 * Math.PI * rate * t)), hit(0.003, s * 0.5)), 0.35]);
const wheels = (r: R, s: number, rate: (t: number) => number, f: (t: number) => number, g: (t: number) => number) => { const x = silence(s); for (let t = 0.004; t < s - 0.04; t += 1 / rate(t)) put(x, tock(r, f(t), 0.04), t, g(t)); return x; };

export const clock: Recipe[] = [
  ...[48, 60].map((n): Recipe => ({ name: `bassoon.${n}`, note: n, lufs: -20.5, make: bassoon(n) })),
  // He is only a clock: tick, tock, soft and dark. Nobody has to do anything.
  { name: "clockTock", takes: 2, lufs: -26, make: (r, k) => fade(mix(0.16, [tock(r, k ? 640 : 780, 0.16), 1]), 0, 0.06) },
  {
    // DANGER counts: a big bright TICK, and the spring pulls him up behind it.
    name: "clockTick", lufs: -11.5,
    make(r) {
      const s = 0.36, x = silence(s);
      put(x, tock(r, 1320, 0.3), 0, 1); put(x, tock(r, 660, 0.3), 0.004, 0.8); put(x, bowl(r, 76, 0.3), 0, 0.5); put(x, level(gain(mix(0.26, [sine(0.26, geo([0, 420], [0.26, 860])), 0.7], [sine(0.26, geo([0, 840], [0.26, 1720])), 0.4]), (t) => swell(0.05, 0.1, 0.1)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 34 * t)))), 0.07, 0.6);
      return fade(sat(level(x), 2.2), 0, 0.03);
    },
  },
  {
    // RRRING: two soup bowls and a hammer that cannot decide. Fifteen strokes a second, round and silly.
    name: "clockRing", lufs: -11.5,
    make(r) {
      const s = 0.95, x = silence(s);
      for (let k = 0; k / 15 < s - 0.05; k++) put(x, bowl(r, k % 2 ? 80 : 75, Math.min(0.5, s - k / 15)), k / 15, 0.45);
      put(x, wheels(r, s, () => 30, () => 1050, () => 0.5), 0, 0.35);
      return fade(sat(level(x), 1.8), 0.001, 0.06);
    },
  },
  {
    // The foot comes: a whistle that falls, and at 0.4 s something huge, soft and warm lands. All five toes slap after it, and the wax goes "splat".
    name: "clockStomp", lufs: -11,
    make(r) {
      const s = 1.15, x = silence(s), at = 0.396;
      put(x, sine(0.39, geo([0, 1250], [0.39, 330]), (t) => 0.3 + 0.7 * (t / 0.39)), 0, 0.28); put(x, level(gain(band(noise(0.39, r), geo([0, 900], [0.39, 500]), 1), (t) => (t / 0.39) ** 2)), 0, 0.3);
      put(x, sat(sine(0.42, geo([0, 340], [0.07, 190], [0.42, 110]), hit(0.004, 0.24)), 7), at, 0.68); put(x, gain(band(noise(0.35, r, "pink"), 700, 0.7), hit(0.003, 0.12)), at, 2.2);
      for (let k = 0; k < 5; k++) put(x, gain(band(noise(0.08, r), 850 + 130 * k, 1.6), hit(0.002, 0.03)), at + 0.05 + k * 0.032, 1.3 - 0.12 * k);
      put(x, smack(r, 0.3), at + 0.2, 0.4); put(x, plop(480, 0.2), at + 0.48, 0.45);
      return fade(sat(level(x), 2.4), 0.001, 0.08);
    },
  },
  {
    // Stuck, with the times of the picture: "nnng" at 0.1 and 0.5 s, the spring twists at 0.92, a door creaks from 1.22, and "boing" at 1.35 s.
    name: "clockStuck", lufs: -13.5,
    make(r) {
      const s = 1.8, x = silence(s);
      for (const [t, f] of [[0.1, 175], [0.5, 205]]) { put(x, say(r, 0.33, geo([0, f], [0.25, f * 1.35], [0.33, f * 1.2]), swell(0.03, 0.2, 0.09), [[0, "m"], [0.15, "e"], [0.33, "m"]], 0.1, 0.55), t, 0.8); put(x, smack(r, 0.28), t + 0.03, 0.35); }
      put(x, sine(0.4, geo([0, 260], [0.4, 1150]), swell(0.03, 0.28, 0.08)), 0.92, 0.3); put(x, wheels(r, 0.4, (t) => 16 + 60 * t, geo([0, 700], [0.4, 1500]), () => 1), 0.92, 0.6);
      put(x, level(gain(band(saw(0.32, geo([0, 60], [0.32, 130])), 1250, 4), swell(0.05, 0.18, 0.08))), 1.22, 0.4); put(x, spring(0.45, 250, 13), 1.35, 0.8); put(x, tock(r, 880), 1.52, 0.5);
      return fade(x, 0.002, 0.1);
    },
  },
  // The open back door: little gold wheels that whirr.
  { name: "clockGears", loop: true, lufs: -21, make: (r) => { const s = 1, x = silence(s); for (let k = 0; k < 20; k++) put(x, tock(r, [1450, 1180, 1650, 1300][k % 4], 0.045), k / 20 + 0.002, k % 4 ? 0.6 : 1); for (let k = 0; k < 4; k++) put(x, modes(0.2, 1980, [[1, 1, 0.08]], r), k / 4 + 0.02, 0.22); return x; } },
  // His heart on the wheels: "bu-bum". Here!
  { name: "clockHeart", lufs: -18, make: () => fade(mix(0.36, [sat(sine(0.15, geo([0, 420], [0.1, 250]), hit(0.005, 0.09)), 4), 0.75], [sat(sine(0.17, geo([0, 500], [0.1, 300]), hit(0.005, 0.11)), 4), 1, 0.16]), 0.001, 0.04) },
  {
    // Something is in the wheels: "zonk", he spins home, "ding" at 0.57 s, and he is very sorry for himself.
    name: "clockHurt", lufs: -13,
    make(r) {
      const s = 1.7, x = silence(s);
      put(x, tock(r, 420), 0, 1); put(x, sat(sine(0.25, geo([0, 520], [0.2, 170]), hit(0.002, 0.18)), 3), 0, 0.7); put(x, wheels(r, 0.52, (t) => 44 - 50 * t, geo([0, 1800], [0.52, 800]), () => 1), 0.05, 0.55); put(x, sine(0.5, geo([0, 1300], [0.5, 420]), (t) => swell(0.03, 0.35, 0.12)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 11 * t))), 0.05, 0.25);
      put(x, bowl(r, 77, 0.8), 0.57, 0.75); put(x, bowl(r, 71, 0.6), 0.6, 0.4); for (let k = 0; k < 5; k++) put(x, modes(0.12, between(r, 1900, 3600), [[1, 1, 0.07]], r), 0.58 + k * 0.05 * r(), 0.25);
      for (const [k, f] of [330, 290, 230].entries()) put(x, say(r, 0.2 + k * 0.05, geo([0, f], [0.2 + k * 0.05, f * 0.82]), swell(0.02, 0.09, 0.09), [[0, "o"], [0.25, "u"]]), 0.85 + k * 0.24, 0.7);
      return fade(x, 0, 0.1);
    },
  },
  // Red in the face: he grumbles into his moustache.
  { name: "clockGrumble", lufs: -16, make: (r) => fade(mix(0.95, ...[0, 1, 2, 3, 4].map((k): [Sig, number, number] => [say(r, 0.17, geo([0, 190 + 35 * (k % 3)], [0.17, 165 + 20 * (k % 2)]), swell(0.02, 0.09, 0.05), [[0, "m"], [0.05, k % 2 ? "o" : "a"], [0.17, "u"]], 0.15, 0.7), 1, k * 0.18])), 0.002, 0.04) },
  {
    // Water in the bells: he wants to ring, and it only goes "blub, blub". At 2 s he shakes himself like a dog.
    name: "clockGurgle", lufs: -13.5,
    make(r) {
      const s = 2.4, x = silence(s);
      for (let k = 0; k < 17; k++) { const t = k * 0.112, m = k % 2 ? 74 : 69; put(x, sine(0.16, geo([0, hz(m) * 0.62], [0.06, hz(m) * 0.7], [0.16, hz(m) * 1.15]), hit(0.008, 0.1)), t, 0.8); put(x, bubble(between(r, 420, 900), 0.06, 0.9), t + 0.05, 0.5); }
      for (const t of [0.42, 0.7, 0.99, 1.4, 1.69]) put(x, gain(band(noise(0.14, r), 1300, 0.9), hit(0.004, 0.06)), t, 0.6);
      put(x, level(gain(say(r, 0.36, geo([0, 260], [0.36, 330]), swell(0.03, 0.25, 0.08), [[0, "u"], [0.18, "e"], [0.36, "u"]]), (t) => 0.5 + 0.5 * Math.sin(2 * Math.PI * 19 * t))), 1.99, 0.8); put(x, level(gain(band(noise(0.36, r), 2600, 0.8), (t) => swell(0.03, 0.25, 0.08)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 19 * t)))), 1.99, 0.45);
      return fade(x, 0.002, 0.03);
    },
  },
  // The wet foot slides away: a squeak on a wet floor, and "whoops".
  { name: "clockSlip", lufs: -14, make: (r) => fade(mix(0.82, [level(gain(mix(0.36, [saw(0.36, geo([0, 520], [0.36, 1400])), 0.35], [sine(0.36, geo([0, 1040], [0.36, 2800])), 0.5]), (t) => swell(0.02, 0.28, 0.06)(t) * (0.65 + 0.35 * Math.sin(2 * Math.PI * 43 * t)))), 0.55], [say(r, 0.36, geo([0, 240], [0.15, 520], [0.36, 330]), swell(0.02, 0.2, 0.13), [[0, "u"], [0.15, "o"], [0.36, "u"]]), 0.9, 0.34], [spring(0.2, 330, 14), 0.4, 0.6]), 0.001, 0.05) },
  // Little shows, and what he says to things.
  { name: "clockOh", lufs: -17, make: (r) => fade(say(r, 0.4, geo([0, 260], [0.1, 430], [0.4, 300]), swell(0.02, 0.18, 0.18), [[0, "o"], [0.4, "u"]]), 0.002, 0.06) },
  { name: "clockHm", lufs: -18, make: (r) => fade(mix(0.78, ...[0, 1, 2].map((k): [Sig, number, number] => [say(r, 0.22, geo([0, [210, 262, 330][k]], [0.22, [205, 255, 300][k]]), swell(0.03, 0.1, 0.09), [[0, "m"], [0.22, "m"]]), 0.9, k * 0.26])), 0.002, 0.05) },
  { name: "clockGiggle", lufs: -16, make: (r) => fade(mix(0.74, ...[0, 1, 2, 3, 4].map((k): [Sig, number, number] => [say(r, 0.12, geo([0, 390 + 45 * (k % 3)], [0.12, 310 + 40 * (k % 3)]), swell(0.012, 0.05, 0.05), [[0, "i"], [0.12, "o"]], 0.4), 1 - 0.08 * k, k * 0.14])), 0.002, 0.03) },
  { name: "clockHot", lufs: -16, make: (r) => fade(mix(1.05, [say(r, 0.42, geo([0, 230], [0.2, 300], [0.42, 260]), swell(0.05, 0.25, 0.12), [[0, "a"], [0.42, "a"]], 0.25), 0.8], ...[0, 1, 2, 3].map((k): [Sig, number, number] => [say(r, 0.12, geo([0, 420 + 40 * k], [0.12, 330 + 30 * k]), swell(0.01, 0.06, 0.045), [[0, "a"], [0.12, "o"]], 0.8), 0.95, 0.5 + k * 0.135])), 0.002, 0.03) },
  { name: "clockPfff", lufs: -18, make: (r) => fade(level(gain(mix(0.5, [say(r, 0.5, geo([0, 200], [0.5, 140]), () => 1, [[0, "u"], [0.5, "m"]], 0.5, 0.6), 0.6], [band(noise(0.5, r), 1500, 0.8), 0.9]), (t) => swell(0.02, 0.25, 0.22)(t) * Math.max(0.1, Math.sin(2 * Math.PI * (24 * t - 9 * t * t))))), 0.002, 0.05) },
  {
    // He arrives: a whistle that falls, and at 0.88 s the soft foot and a very long spring. Both bells say "ding dong", and he clears his throat.
    name: "clockIntro", lufs: -14,
    make(r) {
      const s = 2.35, x = silence(s);
      put(x, sine(0.8, geo([0, 1500], [0.8, 360]), swell(0.15, 0.6, 0.05)), 0.07, 0.25); put(x, sat(sine(0.4, geo([0, 330], [0.08, 180], [0.4, 110]), hit(0.004, 0.26)), 6), 0.88, 0.7); put(x, gain(band(noise(0.3, r, "pink"), 560, 0.8), hit(0.003, 0.1)), 0.88, 1.8);
      put(x, spring(0.85, 210, 7, 2.4), 0.93, 0.7); put(x, bowl(r, 80, 0.6), 1.12, 0.45); put(x, bowl(r, 75, 0.7), 1.34, 0.45);
      for (const [t, f] of [[1.72, 190], [1.98, 240]]) put(x, say(r, 0.22, geo([0, f], [0.22, f * 1.15]), swell(0.02, 0.1, 0.09), [[0, "e"], [0.08, "m"], [0.22, "m"]], 0.3, 0.4), t, 0.8);
      return fade(x, 0.002, 0.1);
    },
  },
  // One more time? He heaves the foot up, trembles, and puts it down again. 0.35 to 1.3 s of the farewell.
  { name: "clockHeave", lufs: -16, make: (r) => fade(mix(1.0, [say(r, 0.72, geo([0, 170], [0.6, 300], [0.72, 230]), (t) => swell(0.05, 0.55, 0.1)(t) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 17 * t)), [[0, "m"], [0.3, "e"], [0.72, "a"]], 0.15, 0.5), 0.9], [sat(sine(0.18, geo([0, 260], [0.18, 120]), hit(0.004, 0.14)), 3), 0.8, 0.79], [gain(band(noise(0.15, r), 600, 1), hit(0.003, 0.06)), 1, 0.79]), 0.002, 0.03) },
  // The snooze button. Everybody hears it.
  { name: "clockClick", lufs: -13.5, make: (r) => fade(mix(0.3, [tock(r, 1500, 0.1), 0.9], [tock(r, 980, 0.2), 1, 0.055], [bowl(r, 88, 0.24), 0.2, 0.06]), 0, 0.05) },
  { name: "clockYawn", lufs: -16, make: (r) => fade(say(r, 1.05, geo([0, 190], [0.35, 340], [0.65, 290], [1.05, 140]), swell(0.12, 0.45, 0.45), [[0, "u"], [0.35, "a"], [0.75, "o"], [1.05, "m"]], 0.35), 0.002, 0.08) },
  {
    // In: a small saw. Out: the moustache flutters, and the hat jumps.
    name: "clockSnore", lufs: -18,
    make: (r) => fade(mix(1.8, [lift(say(r, 0.75, geo([0, 95], [0.75, 130]), swell(0.2, 0.35, 0.18), [[0, "o"], [0.75, "a"]], 1.1, 0.9), 2, 0.4), 0.75], [level(gain(band(noise(0.8, r), geo([0, 1300], [0.8, 700]), 1.4), (t) => swell(0.08, 0.3, 0.4)(t) * (0.45 + 0.55 * Math.max(0, Math.sin(2 * Math.PI * 21 * t))))), 0.5, 0.92], [sine(0.8, geo([0, 620], [0.25, 880], [0.8, 430]), swell(0.1, 0.25, 0.42)), 0.2, 0.92]), 0.002, 0.06),
  },
];
