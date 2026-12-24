import { band, bubbles, fade, gain, geo, high, hit, hz, level, lift, lin, loop, low, mix, modes, noise, patter, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

type R = () => number;
/** Planet 10. Its palette: hot engines, rubber on the road, tin, and a guitar with a long spring in it. */

/** A guitar in the desert: a fat string near the bridge, a lazy bend, and a spring that answers. */
const twang = (m: number): Recipe["make"] => (r) => {
  const s = 0.85, f = hz(m), p = (t: number) => f * (1 + 0.012 * Math.exp(-t * 9)) * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t)), str = gain(low(saw(s, p), geo([0, 5200], [0.12, 2300], [s, 900])), (t) => Math.min(1, t / 0.002) * Math.exp(-3.4 * t));
  return fade(room(sat(level(mix(s, [str, 0.6], [band(str, 1500, 1.6), 0.9], [band(str, 2900, 2), 0.35], [low(str, 260), -0.25], [gain(band(noise(0.05, r), 2600, 1), hit(0.0005, 0.012)), 0.4])), 1.7), 0.3, 0.6, 1, 3400, 0.05), 0, 0.2);
};
/** A small motor with a lot of courage. `f`: how often it fires in a second. */
const motor = (r: R, s: number, f: number) => { const a = wander(r, 5, s), p = (t: number) => f * (1 + 0.015 * a(t)); return level(mix(s, [band(saw(s, p), 420, 1.2), 1], [band(saw(s, (t) => 2.01 * p(t)), 900, 1.4), 0.8], [band(saw(s, (t) => 0.5 * p(t), 1, 0.3), 1700, 1.5), 0.4], [gain(band(noise(s, r), 1300, 0.9), (t) => 0.5 + 0.5 * Math.sin(2 * Math.PI * f * t)), 0.12])); };
/** Rubber on hot road. */
const squeal = (r: R, s: number, f: (t: number) => number, g: (t: number) => number) => { const a = wander(r, 26, s), p = (t: number) => f(t) * (1 + 0.035 * a(t)); return level(gain(mix(s, [band(saw(s, p), f, 5), 0.8], [sine(s, (t) => 2.02 * p(t)), 0.25], [band(noise(s, r), (t) => 1.1 * f(t), 6), 0.7]), g)); };
const clunk = (r: R, f: number, a = 0.08) => mix(0.22, [modes(0.22, f, [[1, 1, a], [1.7, 0.6, 0.6 * a], [2.9, 0.4, 0.35 * a]], r), 0.9], [level(gain(band(noise(0.1, r), 2.4 * f, 0.8), hit(0.001, 0.03))), 0.6]);
const ding = (r: R, f: number, s = 0.4) => modes(s, f, [[1, 1, 0.24], [2, 0.5, 0.16], [2.76, 0.45, 0.1], [5.4, 0.2, 0.04]], r);
/** The language of all traffic lights, on the planet and in the boss. RED stands still: one high note, struck hard, three times. */
const stop = (r: R): Sig => { const x = silence(0.72); for (let k = 0; k < 3; k++) { put(x, ding(r, 1661, 0.4), 0.13 * k, k ? 0.85 : 1); put(x, clunk(r, 620, 0.02), 0.13 * k, 0.3); } return x; };
/** GREEN goes: low, soft and round, and it slides up: "duu-IIII". */
const goes = (): Sig => mix(0.72, ...([[1, 0.75], [2, 0.32], [3, 0.16]] as const).map(([k, a]): [Sig, number] => [sine(0.72, geo([0, 330 * k], [0.16, 330 * k], [0.32, 494 * k], [0.72, 494 * k]), (t) => swell(0.03, 0.4, 0.28)(t) * (0.75 + 0.25 * Math.min(1, t / 0.3))), a]));

export const race: Recipe[] = [
  ...[52, 64].map((n): Recipe => ({ name: `twang.${n}`, note: n, lufs: -21, make: twang(n) })),
  // Two dry hands.
  { name: "clap", lufs: -23, make: (r) => fade(mix(0.17, ...[0, 0.011, 0.024].map((t, i): [Sig, number, number] => [level(gain(band(noise(0.14, r), 1450, 1.1), hit(0.0008, i === 2 ? 0.045 : 0.007))), 0.8, t])), 0, 0.03) },
  {
    // Hot wind over sand, and strings of small flags that flutter in it.
    name: "raceAir", loop: true, lufs: -31,
    make(r) {
      const S = 3.3, a = wander(r, 1.1, S), b = wander(r, 2.2, S);
      return loop(mix(S, [level(gain(band(noise(S, r, "pink"), (t) => 640 + 190 * a(t), 1), (t) => 0.65 + 0.35 * a(t))), 1], [level(gain(band(noise(S, r), 1900, 1.1), (t) => Math.max(0, b(t)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * (15 * t + 0.6 * Math.sin(5 * t)))) ** 2)), 0.45]), 2.85, 0.42);
    },
  },
  // Played higher when the car comes, and lower when it goes away.
  { name: "carEngine", loop: true, lufs: -18, make: (r) => loop(lift(motor(r, 1.35, 96), 1.5, 0.5), 0.95, 0.38) },
  // The tanker. One hears that it cannot stop easily.
  { name: "truckEngine", loop: true, lufs: -17, make: (r) => { const S = 1.6; return loop(lift(mix(S, [motor(r, S, 46), 1], [level(gain(band(noise(S, r, "pink"), 700, 0.9), (t) => 0.4 + 0.6 * Math.max(0, Math.sin(2 * Math.PI * 7.5 * t)))), 0.35], [level(patter(S, r, 20, 900, 2200, 0.012)), 0.25]), 1.8, 0.5), 1.2, 0.38); } },
  { name: "signalRed", lufs: -12.5, make: (r) => fade(sat(level(stop(r)), 1.3), 0, 0.08) },
  { name: "signalGreen", lufs: -13.5, make: () => fade(room(level(goes()), 0.12, 1, 0.6, 2600, 0), 0.002, 0.08) },
  // The ring runs down.
  { name: "signalTick", lufs: -23, make: (r) => fade(modes(0.07, 1240, [[1, 1, 0.018], [2.6, 0.4, 0.01]], r), 0, 0.02) },
  // "IIIIIeeek", the nose goes down, and the bonnet claps.
  { name: "carBrake", lufs: -13.5, make: (r) => fade(mix(1, [squeal(r, 0.62, geo([0, 1500], [0.4, 1180], [0.62, 860]), swell(0.03, 0.42, 0.16)), 0.9], [clunk(r, 330, 0.09), 0.9, 0.6], [clunk(r, 470, 0.05), 0.5, 0.74], [clunk(r, 510, 0.04), 0.3, 0.84]), 0.002, 0.05) },
  // Off it goes: "wrrr-RRROOOOM".
  { name: "carGo", lufs: -14, make: (r) => fade(mix(0.95, [squeal(r, 0.24, geo([0, 900], [0.24, 1500]), swell(0.02, 0.1, 0.11)), 0.4], [lift(level(gain(mix(0.95, [band(saw(0.95, geo([0, 58], [0.45, 175], [0.95, 235])), 520, 1), 1], [band(saw(0.95, geo([0, 116], [0.45, 352], [0.95, 470])), 1250, 1.3), 0.7]), swell(0.04, 0.42, 0.48))), 1.6, 0.5), 1]), 0.002, 0.08) },
  // It went by: "njiiii-AUUUuu", and a friendly "huii!" No horn, and nothing that scolds.
  {
    name: "carBy", lufs: -15,
    make(r) {
      const s = 1, g = lin([0, 0.1], [0.3, 1], [0.45, 0.8], [s, 0]), f = geo([0, 230], [0.28, 238], [0.48, 150], [s, 128]);
      return fade(mix(s, [lift(level(gain(mix(s, [band(saw(s, f), 520, 1), 1], [band(saw(s, (t) => 2 * f(t)), 1200, 1.3), 0.7], [band(noise(s, r), 1500, 0.8), 0.25]), g)), 1.5, 0.5), 0.9], [voice(0.42, geo([0, 520], [0.22, 980], [0.42, 860]), swell(0.03, 0.22, 0.16), [[0, "u"], [0.2, "i"], [0.42, "i"]], r, { size: 1.3, breath: 0.15 }), 0.6, 0.46]), 0.003, 0.06);
    },
  },
  // A small tin horn, very happy: "mööp".
  { name: "carHonk", lufs: -17, make: (r) => fade(level(gain(mix(0.24, [band(saw(0.24, 392), 900, 1.5), 1], [band(saw(0.24, 494), 1500, 1.7), 0.8], [band(noise(0.24, r), 1200, 1), 0.04]), swell(0.012, 0.16, 0.06))), 0.001, 0.03) },
  {
    // Something is behind the closed gate. It puffs, slowly, and the tin trembles with each breath. It does not say what it is.
    name: "pitSmoke", loop: true, lufs: -19,
    make(r) {
      const S = 2.3, P = 0.95, g = (t: number) => { const u = (t % P) / P; return u < 0.22 ? Math.sin((u / 0.22) * Math.PI * 0.5) : Math.exp(-(u - 0.22) * 4.5); };
      return loop(lift(mix(S, [level(gain(band(noise(S, r, "pink"), (t) => 380 + 420 * g(t), 1.3), (t) => 0.08 + g(t))), 1], [level(gain(patter(S, r, 70, 1100, 2400, 0.016), (t) => g(t) ** 2)), 0.5], [level(gain(band(saw(S, 58), 330, 2), (t) => 0.3 + 0.7 * g(t))), 0.35]), 1.4, 0.5), 1.9, 0.4);
    },
  },
  {
    // The gate rolls up, 1.1 seconds: "rrrrRRRATATA-klong!"
    name: "pitGate", lufs: -14.5,
    make(r) {
      const x = silence(1.35);
      for (let t = 0, k = 0; t < 1.05; t += 0.058 - 0.026 * t, k++) put(x, clunk(r, (k % 2 ? 560 : 640) + 260 * t, 0.028), t, 0.45 + 0.3 * t);
      put(x, level(gain(band(noise(1.1, r, "pink"), geo([0, 600], [1.1, 1500]), 1), swell(0.1, 0.8, 0.2))), 0, 0.3); put(x, clunk(r, 300, 0.16), 1.08, 1);
      return fade(level(x), 0.001, 0.06);
    },
  },
  // Three pipes on a roof: "FOOOOP-foooop!" Big, and good-natured.
  { name: "truckHorn", lufs: -13, make: (r) => { const s = 1.15, g = (t: number) => (t < 0.32 ? swell(0.03, 0.18, 0.1)(t) : swell(0.03, 0.5, 0.25)(t - 0.36)); return fade(lift(level(gain(mix(s, ...[147, 185, 220].map((f, k): [Sig, number] => [mix(s, [band(saw(s, (t) => f * (1 - 0.03 * Math.exp(-((t % 0.36) * 22)))), 480, 1.1), 1], [band(saw(s, 1.004 * f), 1050, 1.5), 0.7]), 0.9 - 0.1 * k]), [band(noise(s, r), 900, 1), 0.06]), g)), 1.7, 0.45), 0.002, 0.08); } },
  // The big brakes: "PFFFFSCHHH", and the whole tanker groans lower and lower.
  { name: "truckHiss", lufs: -13.5, make: (r) => fade(mix(1.1, [level(gain(band(noise(0.7, r), geo([0, 3800], [0.7, 1500]), 0.8), hit(0.006, 0.36))), 0.9], [level(gain(mix(1.05, [band(saw(1.05, geo([0, 118], [1.05, 60])), 560, 3), 1], [band(saw(1.05, geo([0, 240], [1.05, 122])), 1150, 4), 0.7]), swell(0.08, 0.5, 0.45))), 0.75, 0.05]), 0.001, 0.06) },
  {
    // The lid pops, "PLOPP!", and lemonade rains on everybody. It fizzes to the end.
    name: "lemon", lufs: -12.5,
    make(r) {
      const s = 2.4, x = silence(s), g = lin([0, 0], [0.06, 0.8], [0.35, 1], [1.2, 0.7], [s, 0]);
      put(x, sine(0.16, geo([0, 300], [0.1, 1350]), hit(0.001, 0.12)), 0, 1); put(x, clunk(r, 520, 0.1), 0.01, 0.6);
      put(x, level(gain(mix(2.3, [band(noise(2.3, r), geo([0, 900], [0.4, 2400], [2.3, 1700]), 0.8), 1], [high(noise(2.3, r), 5200), 0.35]), g)), 0.1, 0.9); put(x, level(bubbles(2.2, r, lin([0, 70], [1, 48], [2.2, 20]), 700, 2600)), 0.15, 0.55); put(x, level(patter(2.1, r, lin([0, 60], [2.1, 220]), 2600, 6000, 0.003)), 0.25, 0.25);
      return fade(sat(level(x), 1.5), 0.001, 0.2);
    },
  },
  {
    // Once around, 1.6 seconds, and then up: one long note that climbs and never falls, and the wind goes around the ears with it.
    name: "loopRise", lufs: -13,
    make(r) {
      const s = 3, f = geo([0, 196], [0.8, 330], [1.6, 523], [2.2, 880], [s, 1320]), g = lin([0, 0], [0.1, 0.6], [1.6, 0.9], [2.1, 1], [s, 0]);
      return fade(sat(level(mix(s, [gain(mix(s, [sine(s, f), 0.7], [sine(s, (t) => 2 * f(t)), 0.35], [band(saw(s, (t) => 1.004 * f(t)), (t) => 3 * f(t), 2), 0.35]), g), 0.8], [level(gain(band(noise(s, r), (t) => 700 + 900 * (t / s) + 500 * Math.sin((2 * Math.PI * t) / 0.8), 1.3), (t) => g(t) * (0.6 + 0.4 * Math.sin((2 * Math.PI * t) / 0.8)))), 0.75], [lift(motor(r, 1.7, 150), 1.4, 0.4), 0.18])), 1.4), 0.003, 0.25);
    },
  },
];

/** Boss 10. Its palette: old tin, a spring, a police whistle, and a moustache. */

/** The voice of a machine that says when one may cross: a clean little beep, and it is proud of it. */
const beep = (m: number): Recipe["make"] => () => {
  const s = 0.36, f = hz(m), g = swell(0.004, 0.16, 0.18);
  return fade(level(gain(mix(s, [sine(s, f), 0.8], [sine(s, 3 * f), 0.4], [sine(s, 5 * f), 0.2], [sine(s, 7 * f), 0.08]), g)), 0.001, 0.05);
};
type Path = Parameters<typeof voice>[3];
/** An old gentleman in a tin case. */
const sir = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath = 0.12, rough = 0.1) => { const v = voice(s, f, g, path, r, { size: 0.94, breath, rough, tilt: 1900 }); return lift(level(mix(s, [v, 1], [band(v, 1250, 8), 0.45])), 1.6, 0.5); };
const pea = (r: R, s: number, f: number, g: (t: number) => number) => level(gain(mix(s, [sine(s, (t) => f * (1 + 0.035 * Math.sin(2 * Math.PI * 31 * t))), 0.8], [band(noise(s, r), f, 5), 0.4]), (t) => g(t) * (0.65 + 0.35 * Math.sin(2 * Math.PI * 31 * t))));
const spring = (s: number, a: number, b: number) => gain(mix(s, [sine(s, (t) => geo([0, a], [s, b])(t) * (1 + 0.16 * Math.exp(-3 * t) * Math.sin(2 * Math.PI * 17 * t))), 0.8], [sine(s, (t) => 2.4 * geo([0, a], [s, b])(t) * (1 + 0.16 * Math.exp(-3 * t) * Math.sin(2 * Math.PI * 17 * t))), 0.45]), hit(0.003, 0.7 * s));
/** A camera: the mirror, and the shutter. */
const shutter = (r: R) => { const x = silence(0.2); put(x, clunk(r, 950, 0.02), 0, 0.8); put(x, level(gain(band(noise(0.09, r), 3000, 1), swell(0.004, 0.04, 0.03))), 0.02, 0.5); put(x, clunk(r, 1250, 0.022), 0.085, 1); return x; };

export const light: Recipe[] = [
  ...[64, 76].map((n): Recipe => ({ name: `beep.${n}`, note: n, lufs: -22.5, make: beep(n) })),
  // Its gears count.
  { name: "ratchet", lufs: -24, make: (r) => fade(mix(0.1, [clunk(r, 1500, 0.014), 0.8], [clunk(r, 1850, 0.012), 0.6, 0.032]), 0.001, 0.02) },
  {
    // YELLOW, 1.9 s: "ready... ready..." Two notes tremble against each other, closer and closer, and climb. They stop in the air, without an answer.
    name: "lightReady", lufs: -13.5,
    make(r) {
      const s = 1.9, x = silence(s);
      put(x, ding(r, 988, 0.4), 0, 0.9);
      for (let t = 0.02, k = 0; t < s - 0.05; t += 0.15 - 0.045 * t, k++) { const f = 700 * 2 ** (0.34 * (t / s)) * (k % 2 ? 1.122 : 1); put(x, gain(mix(0.12, [sine(0.12, f), 0.8], [sine(0.12, 3 * f), 0.3]), swell(0.004, 0.05, 0.05)), t, 0.4 + 0.5 * (t / s)); put(x, clunk(r, 900, 0.012), t, 0.12 + 0.2 * (t / s)); }
      return fade(sat(level(x), 1.4), 0, 0.01);
    },
  },
  // RED: a tyre stamps, a whistle shouts, and the three strikes that every light on this planet has. Then nothing at all.
  { name: "lightStop", lufs: -12.5, make: (r) => fade(sat(level(mix(0.74, [clunk(r, 280, 0.1), 0.8, 0.06], [stop(r), 0.8], [pea(r, 0.34, 2350, swell(0.01, 0.24, 0.07)), 0.5, 0.05])), 1.6), 0, 0.06) },
  // GREEN: the same slide upward as on the planet, only bigger, and both arms sweep past.
  { name: "lightGo", lufs: -12.5, make: (r) => fade(room(level(mix(0.78, [goes(), 1], [gain(goes(), 0.6), 0.5, 0.03], [ding(r, 988, 0.4), 0.35, 0.3], [level(gain(band(noise(0.5, r), geo([0, 700], [0.5, 2200]), 1.3), swell(0.2, 0.1, 0.18))), 0.3, 0.05])), 0.12, 1, 0.6, 3000, 0), 0.002, 0.08) },
  // One arm sweeps past: "swusch".
  { name: "lightSwish", lufs: -20, make: (r) => fade(level(gain(band(noise(0.36, r), geo([0, 700], [0.18, 1700], [0.36, 900]), 1.4), swell(0.14, 0.06, 0.15))), 0.002, 0.03) },
  // Somebody moved: "ka-KLICK! ...hihi". It has a photo now, and it is a funny one.
  { name: "lightPhoto", lufs: -13, make: (r) => fade(mix(0.95, [shutter(r), 1], [sine(0.34, geo([0, 1500], [0.34, 3600]), swell(0.02, 0.1, 0.2)), 0.12, 0.1], ...[0, 0.12, 0.24].map((t, k): [Sig, number, number] => [sir(r, 0.11, geo([0, 420 + 70 * k], [0.11, 330 + 70 * k]), swell(0.012, 0.05, 0.045), [[0, "e"], [0.11, "i"]], 0.3), 0.55 + 0.05 * k, 0.5 + t])), 0, 0.03) },
  // "Hihihi." It cheats, and it cannot hide that.
  { name: "lightGiggle", lufs: -17, make: (r) => fade(mix(0.56, ...[0, 0.1, 0.2, 0.32].map((t, k): [Sig, number, number] => [sir(r, 0.1, geo([0, 520 + 45 * (k % 3)], [0.1, 430]), swell(0.01, 0.04, 0.045), [[0, "i"], [0.1, "i"]], 0.4), 0.8, t])), 0.001, 0.02) },
  // It hops in on its one tyre.
  { name: "lightHop", lufs: -16, make: (r) => fade(mix(0.4, [sat(sine(0.2, geo([0, 420], [0.05, 230], [0.2, 190]), hit(0.002, 0.13)), 4), 0.8], [level(gain(band(noise(0.16, r, "pink"), 900, 0.8), hit(0.002, 0.05))), 0.6], [spring(0.34, 330, 520), 0.35, 0.05]), 0.001, 0.04) },
  { name: "lightWhistle", lufs: -18, make: (r) => fade(mix(0.5, [pea(r, 0.14, 2300, swell(0.01, 0.08, 0.04)), 0.8], [pea(r, 0.3, 2450, swell(0.01, 0.18, 0.1)), 1, 0.18]), 0.001, 0.03) },
  { name: "lightHm", lufs: -17, make: (r) => fade(sir(r, 0.32, geo([0, 240], [0.12, 270], [0.32, 210]), swell(0.02, 0.18, 0.1), [[0, "m"], [0.32, "m"]]), 0.001, 0.03) },
  // Deeply offended: "Hmmpf! Pfff."
  { name: "lightPff", lufs: -15.5, make: (r) => fade(mix(0.62, [sir(r, 0.3, geo([0, 300], [0.08, 360], [0.3, 220]), swell(0.012, 0.18, 0.1), [[0, "m"], [0.08, "u"], [0.3, "m"]], 0.2, 0.3), 1], [level(gain(band(noise(0.32, r), geo([0, 1700], [0.32, 1100]), 1), (t) => swell(0.02, 0.1, 0.18)(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 24 * t)))), 0.6, 0.29]), 0.001, 0.03) },
  // A glove on glass: "quietsch, quietsch".
  { name: "lightRub", lufs: -20, make: (r) => fade(mix(0.28, ...[0, 0.14].map((t, k): [Sig, number, number] => [squeal(r, 0.12, geo([0, k ? 1500 : 1250], [0.12, k ? 1250 : 1550]), swell(0.02, 0.05, 0.04)), 0.9, t])), 0.001, 0.02) },
  {
    // A glass ball sits in its lamp: "kling". The flash grows, cannot get out, and goes off in its own head at 0.85 s: "KLICK... uiuiui".
    name: "lightMirror", lufs: -14,
    make(r) {
      const s = 1.45, x = silence(s), at = 0.85;
      put(x, ding(r, 2093, 0.4), 0, 0.7); put(x, gain(mix(0.72, [sine(0.72, geo([0, 520], [0.72, 2300])), 0.6], [band(saw(0.72, geo([0, 260], [0.72, 1150])), 1700, 2), 0.4]), (t) => 0.15 + 0.85 * (t / 0.72) ** 1.5), 0.12, 0.45);
      put(x, shutter(r), at - 0.085, 1); put(x, sat(sine(0.24, geo([0, 700], [0.24, 230]), hit(0.002, 0.18)), 3), at, 0.6); put(x, sir(r, 0.56, (t) => 520 - 240 * t + 60 * Math.sin(2 * Math.PI * 6 * t), swell(0.03, 0.3, 0.22), [[0, "u"], [0.12, "i"], [0.25, "u"], [0.4, "i"], [0.56, "u"]], 0.15), at + 0.04, 0.75);
      return fade(sat(level(x), 1.4), 0, 0.04);
    },
  },
  // It does not know any more what is red and what is green: "ooh-aah-ooh".
  { name: "lightDizzy", lufs: -17.5, make: (r) => fade(mix(0.95, [sir(r, 0.95, (t) => 290 + 70 * Math.sin(2 * Math.PI * 2.3 * t), swell(0.06, 0.6, 0.28), [[0, "o"], [0.25, "a"], [0.5, "o"], [0.75, "a"], [0.95, "o"]], 0.18), 1], ...[0, 0.3, 0.6].map((t, k): [Sig, number, number] => [ding(r, [1760, 1480, 1661][k], 0.3), 0.22, t])), 0.002, 0.05) },
  { name: "lightGulp", lufs: -14, make: (r) => fade(mix(0.42, [sat(sine(0.22, geo([0, 600], [0.09, 270], [0.22, 520]), hit(0.006, 0.18)), 2), 1], [sir(r, 0.24, geo([0, 260], [0.24, 380]), swell(0.02, 0.13, 0.08), [[0, "m"], [0.24, "m"]]), 0.7, 0.17]), 0.001, 0.03) },
  // "Hicks!" Each one lights another lamp.
  { name: "lightHic", takes: 3, lufs: -14, make: (r, k) => fade(mix(0.34, [sir(r, 0.13, geo([0, 330 + 50 * k], [0.13, 760 + 110 * k]), swell(0.01, 0.08, 0.03), [[0, "i"], [0.13, "i"]], 0.25), 1], [level(gain(band(noise(0.04, r), 2200, 1), hit(0.001, 0.015))), 0.5, 0.125], [ding(r, [1319, 1661, 1976][k], 0.2), 0.4, 0.13]), 0.001, 0.03) },
  { name: "lightBoing", lufs: -16, make: () => fade(level(spring(0.42, 360, 590)), 0.001, 0.04) },
  // For the first time in its life a car has stopped: "Ohhh..."
  { name: "lightOh", lufs: -15.5, make: (r) => fade(sir(r, 0.95, geo([0, 260], [0.3, 390], [0.95, 330]), swell(0.1, 0.45, 0.4), [[0, "o"], [0.5, "a"], [0.95, "o"]], 0.2, 0), 0.002, 0.06) },
];
