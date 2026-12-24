import { band, between, bubbles, fade, gain, geo, high, hit, hz, level, lift, lin, loop, low, mix, modes, noise, patter, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

type R = () => number;
/** Planet 7. Its palette: wet wood and rope, a heavy brass lamp, fog like breath, and somebody very large and very friendly. */

/** A singing saw under the moon: one pure line that arrives late at its note and trembles there. */
const moon = (m: number): Recipe["make"] => (r) => {
  const s = 1.9, f = hz(m), p = (t: number) => f * (1 - 0.045 * Math.exp(-t * 11)) * (1 + 0.011 * Math.min(1, t * 1.6) * Math.sin(2 * Math.PI * 5.1 * t)), g = swell(0.09, 1.15, 0.62);
  return fade(room(mix(s, [sine(s, p, g), 0.75], [sine(s, (t) => 2 * p(t), g), 0.24], [sine(s, (t) => 3 * p(t), g), 0.09], [gain(band(noise(s, r), (t) => 2 * p(t), 6), g), 0.35]), 0.3, 1.6, 1.4, 3000, 0.12), 0.002, 0.3);
};
/** A small harp with soft strings, a little wet. */
const harp = (m: number): Recipe["make"] => (r) => {
  const s = 1.05, f = hz(m);
  return fade(room(mix(s, [modes(s, f, [[1, m < 60 ? 0.6 : 1, 1.1], [2.002, 0.75, 0.8], [3.006, 0.6, 0.6], [4.01, 0.3, 0.35], [5.02, 0.12, 0.2]], r), 0.7], [gain(band(noise(s, r), 1500, 1), hit(0.001, 0.02)), 0.4]), 0.18, 1.2, 0.9, 3200, 0.08), 0, 0.3);
};
/** Old rope around old wood: it sticks and gives way, many times. */
const creak = (r: R, s: number, f: number, rate: (t: number) => number) => { const g = swell(0.2 * s, 0.4 * s, 0.36 * s); return level(gain(mix(s, [band(saw(s, rate), f, 5), 1], [band(saw(s, (t) => rate(t) * 1.01), f * 2.3, 6), 0.6]), g)); };
/** Air in something as large as a house. */
const breath = (r: R, s: number, f: (t: number) => number, g: (t: number) => number) => level(gain(mix(s, [band(noise(s, r, "pink"), f, 1.3), 1], [band(noise(s, r), (t) => 2.6 * f(t), 1.6), 0.4]), g));

export const sea: Recipe[] = [
  ...[64, 76].map((n): Recipe => ({ name: `moon.${n}`, note: n, lufs: -21, make: moon(n) })),
  ...[55, 72].map((n): Recipe => ({ name: `harp.${n}`, note: n, lufs: -21, make: harp(n) })),
  {
    // One slow wave comes, rests, and goes. Small ones talk at the shore.
    name: "seaAir", loop: true, lufs: -31,
    make(r) {
      const S = 5, a = wander(r, 1.2, S), g = (t: number) => 0.3 + 0.7 * Math.sin((Math.PI * (t % 4.4)) / 4.4) ** 2;
      const x = mix(S, [level(gain(band(noise(S, r, "pink"), (t) => 480 + 520 * g(t) + 90 * a(t), 0.7), g)), 1], [level(gain(band(noise(S, r), 2600, 0.8), (t) => g(t) ** 3)), 0.16], [level(bubbles(S, r, 5, 380, 1100)), 0.12]);
      return loop(level(x), 4.4, 0.5);
    },
  },
  { name: "ropeCreak", lufs: -23, make: (r) => fade(mix(0.8, [creak(r, 0.75, 620, (t) => 26 + 30 * Math.sin((Math.PI * t) / 0.75)), 0.9], [modes(0.2, 290, [[1, 1, 0.1], [2.6, 0.6, 0.06], [4.3, 0.4, 0.03]], r), 0.5, 0.56]), 0.002, 0.05) },
  {
    // The bell of a buoy: round, a bit out of tune, and the swing brings a second, softer stroke.
    name: "buoyBell", note: 76, lufs: -20,
    make(r) {
      const s = 1.5, one = (n: number) => modes(n, hz(76), [[0.5, 0.35, 1.3], [1, 1, 1.1], [1.19, 0.3, 0.6], [2.02, 0.4, 0.45], [2.98, 0.16, 0.2]], r);
      return fade(room(mix(s, [one(s), 1], [one(s - 0.42), 0.35, 0.42]), 0.15, 1.4, 1, 2800, 0), 0, 0.35);
    },
  },
  { name: "gull", lufs: -25, make: (r) => fade(room(mix(0.75, ...[0, 1, 2].map((k): [Sig, number, number] => [voice(0.24, geo([0, 760], [0.06, 1120 - 70 * k], [0.24, 700 - 40 * k]), swell(0.02, 0.1, 0.11), [[0, "i"], [0.24, "a"]], r, { size: 1.3, breath: 0.25, tilt: 1800 }), 1 - 0.2 * k, k * 0.25])), 0.35, 1.6, 1, 2500, 0.1), 0.002, 0.1) },
  {
    // The signature of the planet: a big switch, "ka-CHUNK", the heavy lamp rolls over its rail, and from 0.35 s it glows warm.
    name: "lampTurn", lufs: -13.5,
    make(r) {
      const s = 1.55, x = silence(s), iron = (f: number, n: number) => modes(n, f, [[1, 1, 0.16], [1.58, 0.7, 0.12], [2.76, 0.5, 0.07], [5.1, 0.3, 0.03]], r);
      put(x, iron(520, 0.15), 0, 0.5); put(x, sat(mix(0.4, [iron(310, 0.4), 1], [sine(0.25, geo([0, 380], [0.12, 180]), hit(0.002, 0.18)), 0.9], [gain(noise(0.1, r, "pink"), hit(0.001, 0.04)), 0.8]), 2), 0.085, 1);
      for (let k = 0; k < 9; k++) put(x, iron(430 + 22 * k, 0.09), 0.2 + 0.047 * k, 0.28 * (1 - 0.05 * k)); // the rail
      const g = swell(0.35, 0.35, 0.5); for (const [n, a] of [[55, 1], [62, 0.7], [67, 0.6], [71, 0.4], [74, 0.35]]) put(x, sine(1.25, (t) => hz(n) * (1 - 0.03 * Math.exp(-t * 7)), g), 0.3, 0.17 * a);
      put(x, gain(low(saw(1.25, hz(55)), (t) => 500 + 1700 * g(t)), g), 0.3, 0.16);
      return fade(room(x, 0.2, 1.6, 1.1, 2800, 0.1), 0.001, 0.2);
    },
  },
  // Warm glass and old wires.
  { name: "lampHum", loop: true, lufs: -26, make: (r) => { const S = 1; return loop(level(mix(S + 0.2, [high(low(saw(S + 0.2, 196), 1500), 350), 0.6], [sine(S + 0.2, 392), 0.3], [sine(S + 0.2, 588), 0.25], [gain(band(noise(S + 0.2, r), 1200, 2), 1), 0.12])), S, 0.15); } },
  // The fog gives way: "hhhaaah", soft, and it opens upward.
  { name: "fogBreath", lufs: -17.5, make: (r) => fade(mix(1.15, [breath(r, 1.15, geo([0, 420], [0.45, 1250], [1.15, 2100]), swell(0.28, 0.2, 0.65)), 0.9], [level(voice(1.05, geo([0, 210], [0.5, 262], [1.05, 247]), swell(0.3, 0.2, 0.5), [[0, "u"], [0.45, "a"], [1.05, "o"]], r, { size: 0.9, breath: 1.3, tilt: 1500 })), 0.35]), 0.002, 0.1) },
  {
    // A sleepy ship's horn, two pipes. It has the same throat as somebody else here.
    name: "shipHorn", note: 55, lufs: -17,
    make(r) {
      const s = 1.15, g = swell(0.12, 0.6, 0.4), p = (f: number) => (t: number) => f * (1 - 0.04 * Math.exp(-t * 12) - 0.03 * Math.max(0, t - 0.8));
      return fade(room(lift(gain(mix(s, [low(saw(s, p(hz(55))), 1300), 1], [low(saw(s, p(hz(59)), 1, 0.3), 1300), 0.7], [band(noise(s, r), 700, 1), 0.2]), g), 1.6, 0.5), 0.3, 1.8, 1.4, 1800, 0.2), 0.002, 0.3);
    },
  },
  {
    // The deck rises for 0.85 s and sinks again. In... and out. No engine sounds like this.
    name: "deckBreath", lufs: -14.5,
    make(r) {
      const s = 1.75, x = silence(s);
      put(x, breath(r, 0.86, geo([0, 330], [0.86, 820]), swell(0.4, 0.3, 0.16)), 0, 0.65); put(x, breath(r, 0.88, geo([0, 900], [0.88, 300]), swell(0.1, 0.25, 0.53)), 0.86, 1);
      put(x, lift(voice(0.84, geo([0, 118], [0.3, 131], [0.84, 88]), swell(0.12, 0.3, 0.42), [[0, "o"], [0.4, "u"], [0.84, "m"]], r, { size: 0.6, breath: 0.6, rough: 0.35, tilt: 1300 }), 2.2, 0.4), 0.88, 0.42);
      put(x, creak(r, 0.7, 480, geo([0, 18], [0.7, 44])), 0.12, 0.2); put(x, creak(r, 0.6, 430, geo([0, 40], [0.6, 16])), 1.02, 0.18);
      return fade(x, 0.002, 0.08);
    },
  },
  {
    // The whale sings the first three notes of the planet, from very deep to quite high, and slides between them.
    name: "whaleSong", note: 63, lufs: -13,
    make(r) {
      const s = 1.75, f = geo([0, hz(56)], [0.1, hz(58)], [0.4, hz(58)], [0.58, hz(63)], [0.88, hz(63)], [1.08, hz(67)], [1.45, hz(67)], [s, hz(65)]), g = swell(0.12, 1.15, 0.46), v = (t: number) => f(t) * (1 + 0.012 * Math.sin(2 * Math.PI * 4.6 * t) * Math.min(1, t));
      const throat = level(voice(s, v, g, [[0, "u"], [0.5, "o"], [1.1, "a"], [s, "u"]], r, { size: 0.72, breath: 0.12, tilt: 1700, vibrato: 0.008 }));
      return fade(room(sat(level(mix(s, [throat, 0.75], [sine(s, (t) => 0.5 * v(t), g), 0.4], [sine(s, v, g), 0.4], [sine(s, (t) => 2 * v(t), g), 0.34], [sine(s, (t) => 4 * v(t), (t) => g(t) * (0.4 + 0.6 * (t / s))), 0.12])), 1.5), 0.42, 2, 1.9, 2600, 0.55, 0.02), 0.002, 0.45);
    },
  },
  {
    // "PFFFSSSHHH!" The water shoots up, stands, and falls as a thousand drops.
    name: "fountain", lufs: -12.5,
    make(r) {
      const s = 2.5, x = silence(s);
      put(x, sat(sine(0.45, geo([0, 150], [0.3, 620]), hit(0.004, 0.4)), 4), 0, 0.5); put(x, level(gain(band(noise(s, r), geo([0, 480], [0.35, 1700], [s, 2300]), 0.7), lin([0, 0], [0.03, 1], [0.5, 0.75], [1.6, 0.42], [s, 0]))), 0, 0.95);
      put(x, level(patter(s, r, lin([0, 60], [0.5, 340], [s, 60]), 1400, 5200, 0.007, lin([0, 0], [0.5, 0.8], [1.6, 1], [s, 0.1]))), 0, 0.42); put(x, level(bubbles(s, r, 22, 420, 1500, lin([0, 1], [s, 0.2]))), 0, 0.3);
      return fade(sat(level(x), 1.5), 0.001, 0.25);
    },
  },
  // A little shy umbrella: "fwip!", and it is gone.
  { name: "parasol", lufs: -20, make: (r) => fade(mix(0.42, [gain(band(noise(0.2, r), geo([0, 500], [0.12, 1500]), 1.2), hit(0.02, 0.12)), 1.4], [voice(0.24, geo([0, 520], [0.09, 760], [0.24, 640]), swell(0.02, 0.09, 0.12), [[0, "u"], [0.24, "i"]], r, { size: 1.4, breath: 0.25, tilt: 1800 }), 0.8, 0.13]), 0.001, 0.04) },
];

/** Boss 7. Its palette: striped cloth, a bent wire, wet rubber, and an organ from a pier in better days. */
const organ = (m: number): Recipe["make"] => (r) => {
  const s = 0.62, f = hz(m), g = swell(0.018, 0.34, 0.24), w = (t: number) => 1 + 0.006 * Math.sin(2 * Math.PI * 6.2 * t);
  return fade(mix(s, ...[[1, m < 66 ? 0.6 : 0.8], [2.004, 0.5], [3, 0.32], [4.01, 0.18], [6, 0.06]].map(([k, a]): [Sig, number] => [sine(s, (t) => f * k * w(t), g), a]), [gain(band(noise(s, r), 2 * f, 2), (t) => hit(0.004, 0.06)(t) + 0.1 * g(t)), 0.8]), 0.001, 0.08);
};
type Path = Parameters<typeof voice>[3];
/** An old lady of the sea or an old gentleman, nobody knows. The tongue is always in the way. */
const say = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath_ = 0.14, rough = 0) => level(voice(s, f, g, path, r, { size: 1.08, breath: breath_, rough, tilt: 1900, vibrato: 0.018 }));
/** Cloth that moves air. */
const cloth = (r: R, s: number, f: (t: number) => number, g: (t: number) => number) => level(gain(mix(s, [band(noise(s, r, "pink"), f, 1), 1], [band(noise(s, r), (t) => 3 * f(t), 1.2), 0.35]), g));
/** Wet rubber that is pulled. */
const rubber = (s: number, a: number, b: number, g: (t: number) => number, chatter = 38) => level(gain(mix(s, [saw(s, geo([0, a], [s, b])), 0.4], [sine(s, geo([0, 2 * a], [s, 2 * b])), 0.6]), (t) => g(t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * chatter * t))));
const boing = (s: number, f: number) => mix(s, [sine(s, (t) => f * (1 + 0.4 * Math.exp(-t * 5) * Math.sin(2 * Math.PI * 12 * t)), hit(0.003, s * 0.9)), 0.7], [sine(s, (t) => 2 * f * (1 + 0.4 * Math.exp(-t * 5) * Math.sin(2 * Math.PI * 12 * t)), hit(0.003, s * 0.7)), 0.4]);
const smack = (r: R) => mix(0.16, [sine(0.1, geo([0, 420], [0.07, 1250]), hit(0.002, 0.06)), 0.8], [gain(band(noise(0.1, r), 1700, 1), hit(0.001, 0.025)), 0.9]);

export const umbrella: Recipe[] = [
  ...[60, 72].map((n): Recipe => ({ name: `organ.${n}`, note: n, lufs: -21.5, make: organ(n) })),
  {
    // It comes down like a parasol: the cloth flutters, a whistle sinks, "splish" at 2.24 s, and a proud "a-hem".
    name: "umbIntro", lufs: -14.5,
    make(r) {
      const s = 3.0, x = silence(s), sway = (t: number) => 0.6 + 0.4 * Math.sin(2 * Math.PI * 0.8 * t);
      put(x, cloth(r, 2.2, (t) => 520 + 180 * Math.sin(5 * t), (t) => swell(0.3, 1.6, 0.25)(t) * (0.45 + 0.55 * Math.sin(2 * Math.PI * 9 * t) ** 2)), 0, 0.6); put(x, sine(2.15, (t) => geo([0, 1250], [2.15, 420])(t) * (1 + 0.05 * Math.sin(2 * Math.PI * 1.6 * t)), (t) => swell(0.3, 1.6, 0.2)(t) * sway(t)), 0.05, 0.3);
      put(x, level(gain(band(noise(0.45, r), geo([0, 900], [0.45, 2400]), 0.7), hit(0.003, 0.3))), 2.24, 0.8); put(x, level(bubbles(0.5, r, 40, 500, 1700, geo([0, 1], [0.5, 0.1]))), 2.26, 0.5); put(x, boing(0.4, 300), 2.26, 0.4);
      put(x, say(r, 0.14, geo([0, 330], [0.14, 380]), swell(0.02, 0.06, 0.05), [[0, "a"], [0.14, "e"]]), 2.6, 0.6); put(x, say(r, 0.2, geo([0, 430], [0.2, 340]), swell(0.02, 0.08, 0.09), [[0, "e"], [0.2, "m"]]), 2.77, 0.7);
      return fade(x, 0.002, 0.04);
    },
  },
  // A twirl as in the old days, one second long. The cloth whirrs and the drops fly.
  { name: "umbTwirl", lufs: -19, make: (r) => fade(mix(1.05, [cloth(r, 1.05, geo([0, 420], [0.5, 1050], [1.05, 480]), (t) => swell(0.2, 0.45, 0.4)(t) * (0.4 + 0.6 * Math.sin(2 * Math.PI * 6 * t) ** 2)), 1], [level(patter(1.05, r, 70, 1800, 4200, 0.005, swell(0.3, 0.3, 0.4))), 0.3]), 0.002, 0.06) },
  // The tongue rolls out like a paper horn. Backwards in pitch, it rolls in.
  { name: "umbToot", lufs: -19, make: (r) => fade(level(mix(0.36, [low(saw(0.36, geo([0, 260], [0.1, 420], [0.36, 520]), swell(0.02, 0.24, 0.08)), 2200), 0.6], [gain(band(noise(0.36, r), 1700, 1), swell(0.02, 0.2, 0.1)), 0.4])), 0.002, 0.04) },
  { name: "umbSmack", lufs: -19, make: (r) => fade(mix(0.36, [smack(r), 1], [smack(r), 0.7, 0.18]), 0, 0.03) },
  // "Fwump!" It is open, and everything flies back.
  { name: "umbOpen", lufs: -14.5, make: (r) => fade(mix(0.46, [sat(sine(0.26, geo([0, 260], [0.09, 560], [0.26, 340]), hit(0.006, 0.2)), 4), 0.6], [cloth(r, 0.4, geo([0, 500], [0.1, 1300], [0.4, 600]), hit(0.012, 0.28)), 0.9], [modes(0.2, 1150, [[1, 1, 0.1], [2.7, 0.5, 0.06]], r), 0.2, 0.05]), 0.001, 0.05) },
  { name: "umbWhirr", loop: true, lufs: -23, make: (r) => { const S = 0.6; return loop(level(gain(mix(S + 0.1, [band(noise(S + 0.1, r, "pink"), 760, 1.2), 1], [band(noise(S + 0.1, r), 2100, 1.5), 0.4]), (t) => 0.4 + 0.6 * Math.sin(2 * Math.PI * 5 * t) ** 2)), S, 0.08); } },
  // DANGER, one: "zzzip!", it folds up thin like a needle.
  { name: "umbZip", lufs: -13, make: (r) => fade(sat(level(mix(0.34, [gain(saw(0.34, geo([0, 320], [0.3, 1700])), (t) => swell(0.02, 0.2, 0.08)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 62 * t))), 0.5], [gain(band(noise(0.34, r), geo([0, 700], [0.3, 2600]), 2), swell(0.02, 0.22, 0.08)), 0.7], [modes(0.1, 1500, [[1, 1, 0.07]], r), 0.4, 0.27])), 1.6), 0.001, 0.02) },
  {
    // Two: the tongue goes around the lips, once, slowly. "SSLLLUUURRRP". One second long.
    name: "umbLick", lufs: -11.5,
    make(r) {
      const s = 1, f = geo([0, 420], [0.35, 760], [0.6, 980], [0.86, 1500], [1, 1250]), g = (t: number) => swell(0.05, 0.75, 0.16)(t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * (17 * t + 9 * t * t)));
      return fade(sat(level(mix(s, [level(gain(band(noise(s, r), f, 4), g)), 1], [level(voice(s, (t) => 0.5 * f(t), g, [[0, "u"], [0.4, "o"], [0.8, "e"], [1, "u"]], r, { size: 1.1, breath: 0.5, tilt: 2200 })), 0.6], [sine(s, f, g), 0.3], [level(bubbles(s, r, 26, 500, 1500, g)), 0.35])), 2), 0.002, 0.04);
    },
  },
  // Three: the place is chosen. "Ting!" on the tip.
  { name: "umbLock", lufs: -12, make: (r) => fade(mix(0.34, [modes(0.34, hz(83), [[1, 1, 0.3], [2.01, 0.4, 0.15], [3.4, 0.2, 0.06]], r), 0.7], [modes(0.34, hz(76), [[1, 1, 0.25], [2.76, 0.4, 0.08]], r), 0.6], [gain(high(noise(0.05, r), 1500), hit(0.0005, 0.01)), 0.4]), 0, 0.06) },
  // Four: every rib trembles, higher and higher.
  { name: "umbTremble", lufs: -12, make: (r) => fade(sat(level(mix(0.42, [gain(saw(0.42, geo([0, 420], [0.42, 940])), (t) => (0.4 + 0.6 * (t / 0.42)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 27 * t))), 0.5], [gain(band(noise(0.42, r), geo([0, 900], [0.42, 1900]), 3), (t) => (0.3 + 0.7 * (t / 0.42)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 27 * t + 1))), 0.9])), 1.6), 0.01, 0.015) },
  {
    // The tongue flies, and at 0.39 s it lands flat: "SLAPP!", wet and huge and soft.
    name: "umbSlap", lufs: -11,
    make(r) {
      const s = 0.84, x = silence(s), at = 0.39;
      put(x, sine(0.38, geo([0, 480], [0.2, 1300], [0.38, 620]), swell(0.02, 0.3, 0.05)), 0, 0.28); put(x, level(gain(band(noise(0.39, r), geo([0, 700], [0.39, 1600]), 1.4), (t) => (t / 0.39) ** 1.5)), 0, 0.35);
      put(x, sat(sine(0.28, geo([0, 430], [0.06, 220], [0.28, 130]), hit(0.002, 0.18)), 5), at, 0.65); put(x, level(gain(band(noise(0.25, r), 1300, 0.6), hit(0.001, 0.09))), at, 1); put(x, level(gain(band(noise(0.2, r), 2400, 1), hit(0.002, 0.05))), at + 0.045, 0.4); put(x, level(bubbles(0.35, r, 40, 480, 1300, geo([0, 1], [0.35, 0.05]))), at + 0.06, 0.4);
      return fade(sat(level(x), 2), 0.001, 0.05);
    },
  },
  // Home it comes like a tape measure, and "gulp".
  { name: "umbReel", lufs: -18, make: (r) => { const s = 0.72, x = silence(s); for (let t = 0, k = 0; t < 0.5; t += 0.034 - 0.02 * t, k++) put(x, modes(0.05, 900 + 900 * t, [[1, 1, 0.03], [2.4, 0.5, 0.02]], r), t, k % 2 ? 0.5 : 0.7); put(x, cloth(r, 0.5, geo([0, 600], [0.5, 1300]), swell(0.05, 0.38, 0.06)), 0, 0.3); put(x, sine(0.14, geo([0, 620], [0.06, 330], [0.14, 520]), hit(0.006, 0.12)), 0.56, 0.9); return fade(x, 0.001, 0.03); } },
  // Stuck! "Schmmmack", and a very surprised "mmh?!"
  { name: "umbStick", lufs: -14, make: (r) => fade(mix(0.7, [sat(sine(0.18, geo([0, 300], [0.16, 620]), hit(0.003, 0.14)), 3), 0.7], [level(gain(band(noise(0.22, r), 900, 1), hit(0.003, 0.1))), 0.7], [rubber(0.24, 210, 330, swell(0.03, 0.12, 0.09), 46), 0.4, 0.1], [say(r, 0.3, geo([0, 330], [0.12, 360], [0.3, 590]), swell(0.02, 0.18, 0.09), [[0, "m"], [0.15, "e"], [0.3, "m"]]), 0.9, 0.36]), 0.001, 0.03) },
  // One pull, 0.8 s, and it snaps back: "nnnnngh... BOING".
  { name: "umbPull", lufs: -15, make: (r) => fade(mix(1.25, [rubber(0.8, 190, 420, swell(0.1, 0.6, 0.08)), 0.55], [say(r, 0.78, geo([0, 260], [0.7, 400], [0.78, 380]), (t) => swell(0.08, 0.55, 0.12)(t) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 19 * t)), [[0, "m"], [0.4, "e"], [0.78, "m"]], 0.2, 0.5), 0.6], [boing(0.42, 330), 1, 0.81]), 0.002, 0.05) },
  // It is so ticklish. Never two the same, and never shrill.
  { name: "umbGiggle", takes: 3, lufs: -14, make: (r, k) => { const n = 5, base = [560, 640, 520][k]; return fade(mix(0.62, ...Array.from({ length: n }, (_, i): [Sig, number, number] => [say(r, 0.11, geo([0, base * (1.18 - 0.05 * i) * between(r, 0.96, 1.05)], [0.11, base * (0.9 - 0.04 * i)]), swell(0.01, 0.05, 0.045), [[0, "i"], [0.11, k === 1 ? "e" : "i"]], 0.45), 1 - 0.09 * i, i * 0.115])), 0.001, 0.03); } },
  // Something gives way. A rib: "PING!"
  { name: "umbPing", lufs: -13, make: (r) => fade(mix(0.75, [modes(0.75, 784, [[1, 1, 0.6], [2.76, 0.6, 0.3], [5.4, 0.25, 0.12]], r, (t) => 1 + 0.05 * Math.sin(2 * Math.PI * 13 * t) * Math.exp(-3 * t)), 0.9], [boing(0.5, 390), 0.6]), 0, 0.08) },
  // The cloth: "rrrRIP!"
  { name: "umbRip", lufs: -13, make: (r) => fade(level(gain(mix(0.5, [band(noise(0.5, r), geo([0, 900], [0.42, 2600]), 1.5), 1], [saw(0.5, geo([0, 110], [0.42, 300])), 0.25]), (t) => swell(0.03, 0.36, 0.08)(t) * (0.35 + 0.65 * (Math.sin(2 * Math.PI * (32 * t + 40 * t * t)) > -0.2 ? 1 : 0)))), 0.001, 0.04) },
  // Inside out: "WHOOMP!"
  { name: "umbWhoomp", lufs: -13, make: (r) => fade(mix(0.7, [sat(sine(0.45, geo([0, 220], [0.14, 640], [0.45, 330]), hit(0.01, 0.4)), 4), 0.6], [cloth(r, 0.6, geo([0, 380], [0.16, 1500], [0.6, 520]), hit(0.02, 0.45)), 0.9], [modes(0.4, 640, [[1, 1, 0.3], [2.3, 0.6, 0.2]], r), 0.3, 0.1]), 0.001, 0.05) },
  { name: "umbOh", lufs: -17, make: (r) => fade(say(r, 0.36, geo([0, 360], [0.12, 620], [0.36, 470]), swell(0.02, 0.16, 0.16), [[0, "o"], [0.36, "u"]]), 0.002, 0.05) },
  // It breathes in, and from 0.17 s: "PFRRRRRT!" It hurts nobody.
  { name: "umbRasp", lufs: -14, make: (r) => fade(mix(1.05, [cloth(r, 0.17, geo([0, 600], [0.17, 1500]), swell(0.12, 0.02, 0.03)), 0.4], [sat(level(gain(mix(0.85, [saw(0.85, (t) => 118 + 26 * Math.sin(9 * t) - 30 * t), 0.6], [band(noise(0.85, r), 1100, 0.8), 0.7]), (t) => swell(0.03, 0.68, 0.13)(t) * (0.3 + 0.7 * Math.max(0, Math.sin(2 * Math.PI * 31 * t + 2 * Math.sin(17 * t)))))), 2), 0.9, 0.17]), 0.002, 0.04) },
  { name: "umbFlap", lufs: -18, make: (r) => fade(cloth(r, 0.17, geo([0, 420], [0.05, 950], [0.17, 480]), hit(0.012, 0.13)), 0.001, 0.02) },
  // Cold glass on the tongue: "brrrr!"
  { name: "umbBrr", lufs: -16, make: (r) => fade(level(gain(say(r, 0.62, geo([0, 470], [0.15, 520], [0.62, 330]), () => 1, [[0, "u"], [0.62, "u"]], 0.3), (t) => swell(0.03, 0.4, 0.18)(t) * (0.4 + 0.6 * Math.sin(2 * Math.PI * 23 * t) ** 2))), 0.002, 0.04) },
  // The wet tongue finds nothing to hold: "fweeep", and "bah!"
  { name: "umbSlip", lufs: -14, make: (r) => fade(mix(0.68, [rubber(0.32, 420, 980, swell(0.02, 0.24, 0.06), 52), 0.6], [level(gain(band(noise(0.3, r), geo([0, 900], [0.3, 2300]), 2), swell(0.02, 0.2, 0.07))), 0.35], [say(r, 0.28, geo([0, 520], [0.1, 470], [0.28, 300]), swell(0.012, 0.13, 0.13), [[0, "e"], [0.08, "a"], [0.28, "a"]], 0.35), 0.9, 0.36]), 0.001, 0.04) },
  {
    // The wind pulls: a gust, the hook holds, holds... and "plop" at 0.68 s. Up it goes, "aaah!"
    name: "umbGust", lufs: -14,
    make(r) {
      const s = 1.75, x = silence(s);
      put(x, level(gain(band(noise(s, r, "pink"), geo([0, 420], [0.5, 1150], [1.1, 900], [s, 500]), 1.1), swell(0.2, 0.8, 0.7))), 0, 0.7); put(x, rubber(0.6, 210, 390, swell(0.15, 0.38, 0.05)), 0.08, 0.35); put(x, sine(0.13, geo([0, 420], [0.1, 1400]), hit(0.002, 0.09)), 0.68, 1);
      put(x, say(r, 0.85, geo([0, 420], [0.25, 700], [0.85, 520]), (t) => swell(0.05, 0.4, 0.38)(t) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 9 * t)), [[0, "o"], [0.2, "a"], [0.85, "a"]], 0.3), 0.8, 0.75);
      return fade(x, 0.002, 0.08);
    },
  },
  // Flying is lovely: "wheee-hee!"
  { name: "umbWhee", lufs: -14, make: (r) => fade(mix(1.3, [say(r, 0.92, geo([0, 420], [0.45, 780], [0.92, 640]), swell(0.05, 0.6, 0.25), [[0, "u"], [0.15, "i"], [0.92, "i"]], 0.2), 1], [say(r, 0.15, geo([0, 720], [0.15, 600]), swell(0.012, 0.07, 0.06), [[0, "i"], [0.15, "i"]], 0.3), 0.8, 0.95], [say(r, 0.16, geo([0, 800], [0.16, 620]), swell(0.012, 0.07, 0.07), [[0, "i"], [0.16, "i"]], 0.3), 0.7, 1.12]), 0.002, 0.04) },
];
