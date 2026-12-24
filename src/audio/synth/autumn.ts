import { band, between, bubbles, crackle, fade, gain, geo, hit, hz, level, lift, lin, loop, low, mix, modes, noise, patter, put, room, sat, saw, silence, sine, swell, voice, wander, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

type R = () => number;
/** Planet 8. Its palette: warm dry wood, a wind with a voice, and a million leaves. */

/** A clarinet at the edge of the wood: only the odd overtones, and a breath before the tone. */
const clarinet = (m: number): Recipe["make"] => (r) => {
  const s = 1.25, f = hz(m), g = swell(0.05, 0.75, 0.42), p = (t: number) => f * (1 - 0.012 * Math.exp(-t * 18)) * (1 + 0.005 * Math.min(1, t * 2) * Math.sin(2 * Math.PI * 4.8 * t));
  return fade(room(mix(s, ...[[1, 0.8], [2, 0.06], [3, 0.42], [4, 0.05], [5, 0.2], [7, 0.1], [9, 0.05]].map(([k, a]): [Sig, number] => [sine(s, (t) => k * p(t), (t) => g(t) ** (1 + 0.12 * k)), a]), [gain(band(noise(s, r), 1500, 1), (t) => 0.5 * hit(0.01, 0.12)(t) + 0.05 * g(t)), 0.7]), 0.16, 1.2, 0.9, 2600, 0.08), 0.002, 0.25);
};
/** Gut strings, plucked with the thumb. */
const nylon = (m: number): Recipe["make"] => (r) => {
  const s = 0.95, f = hz(m), b = m < 60 ? 0.45 : 1;
  return fade(mix(s, [modes(s, f, [[1, b, 0.95], [2.001, 0.7, 0.6], [3.003, 0.5, 0.4], [4.007, 0.26, 0.25], [5.01, 0.16, 0.16], [6.02, 0.08, 0.1]], r), 0.8], [modes(0.12, 240, [[1, 0.6, 0.06], [2.3, 0.4, 0.04]], r), 0.35], [gain(band(noise(s, r), 1900, 1), hit(0.001, 0.014)), 0.35]), 0, 0.2);
};
/** Dry leaves that rub on each other. */
const leaves = (r: R, s: number, rate: number | ((t: number) => number), g: (t: number) => number) => level(gain(mix(s, [level(patter(s, r, rate, 900, 4200, 0.009)), 1], [band(noise(s, r, "pink"), 1700, 0.8), 0.35]), g));
/** Air with a pitch in it. */
const wind = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, q = 5) => level(gain(mix(s, [band(noise(s, r, "pink"), f, q), 1.6], [band(noise(s, r, "pink"), (t) => 1.9 * f(t), q), 0.8], [band(noise(s, r), (t) => 1.2 * f(t), 0.7), 0.25]), g));
/** Heavy wood on wood: it sticks and gives way. */
const creak = (r: R, s: number, f: number, rate: (t: number) => number, g: (t: number) => number) => level(gain(mix(s, [band(saw(s, rate), f, 5), 1], [band(saw(s, (t) => 1.013 * rate(t)), 1.9 * f, 6), 0.7], [band(saw(s, rate, 1, r()), 3.1 * f, 7), 0.4]), g));

export const autumn: Recipe[] = [
  ...[58, 70].map((n): Recipe => ({ name: `clarinet.${n}`, note: n, lufs: -21, make: clarinet(n) })),
  ...[55, 69].map((n): Recipe => ({ name: `nylon.${n}`, note: n, lufs: -21, make: nylon(n) })),
  // A broom of twigs on leaves keeps the time.
  { name: "broom", lufs: -24, make: (r) => fade(leaves(r, 0.24, 260, swell(0.04, 0.05, 0.14)), 0.001, 0.03) },
  {
    // The wood at evening: leaves near and far, and the trees move a little.
    name: "woodAir", loop: true, lufs: -31,
    make(r) {
      const S = 3.9, a = wander(r, 1, S), b = wander(r, 1.5, S), x = leaves(r, S, 110, (t) => 0.55 + 0.4 * a(t));
      put(x, level(gain(band(noise(S, r, "pink"), (t) => 620 + 160 * b(t), 0.8), (t) => 0.7 + 0.3 * b(t))), 0, 0.6);
      return loop(level(x), 3.4, 0.45);
    },
  },
  // The voice of the wind. Each of the three winds has its own note, and one hears it slide when the wind turns.
  { name: "windTone", loop: true, lufs: -28, make: (r) => { const S = 2.4, a = wander(r, 1.8, S), b = wander(r, 2.4, S); return loop(level(room(wind(r, S, (t) => 560 * 2 ** (0.07 * a(t)), (t) => 0.7 + 0.3 * b(t), 9), 0.3, 1.5, 1.2, 2400, 0)), 1.9, 0.45); } },
  {
    // It turns: one great swing through all the trees.
    name: "windTurn", lufs: -17,
    make(r) {
      const s = 1.5;
      return fade(mix(s, [wind(r, s, geo([0, 420], [0.6, 980], [s, 620]), swell(0.5, 0.2, 0.75), 3), 1], [leaves(r, s, lin([0, 80], [0.6, 420], [s, 90]), swell(0.45, 0.25, 0.75)), 0.7]), 0.002, 0.1);
    },
  },
  {
    // The sign: the cap of the mill swings, 1.3 seconds long. "Krrrrr-AAAAK", up and up, and it falls into its place: "tock-TOCK".
    name: "capCreak", lufs: -12.5,
    make(r) {
      const s = 1.75, x = silence(s), knock = (f: number) => modes(0.35, f, [[1, 1, 0.16], [2.4, 0.7, 0.09], [4.1, 0.5, 0.05], [6.8, 0.25, 0.03]], r);
      put(x, creak(r, 1.3, 640, geo([0, 24], [0.45, 40], [0.7, 34], [1.3, 92]), (t) => swell(0.06, 1.12, 0.1)(t) * (1 + 0.15 * (t / 1.3))), 0, 1.35); put(x, sat(creak(r, 0.62, 830, geo([0, 52], [0.62, 128]), swell(0.12, 0.42, 0.06)), 2), 0.66, 0.7);
      put(x, knock(300), 1.27, 0.5); put(x, sat(mix(0.35, [knock(245), 1], [sine(0.2, geo([0, 330], [0.1, 190]), hit(0.002, 0.13)), 0.8]), 2), 1.4, 0.75);
      return fade(room(sat(level(x), 1.6), 0.16, 1.5, 0.9, 2600, 0), 0.001, 0.08);
    },
  },
  // A tree or a beam moves in its sleep.
  { name: "woodCreak", lufs: -24, make: (r) => fade(creak(r, 0.62, 560, (t) => 24 + 34 * Math.sin((Math.PI * t) / 0.62), swell(0.12, 0.25, 0.23)), 0.002, 0.04) },
  {
    // Something burning lands in dry leaves: "tk-tk-tk", and a thin fizz begins, that climbs like a question.
    name: "pileSmoke", lufs: -13,
    make(r) {
      const s = 1.35, x = silence(s), g = swell(0.35, 0.65, 0.3);
      for (const [k, t] of [0, 0.11, 0.24].entries()) { put(x, modes(0.12, [920, 1040, 1240][k], [[1, 1, 0.07], [2.7, 0.4, 0.03]], r), t, 0.8); put(x, leaves(r, 0.12, 500, hit(0.004, 0.09)), t, 0.5); }
      put(x, level(gain(band(noise(s, r), geo([0, 1500], [s, 4200]), 1.6), g)), 0, 0.45); put(x, sine(s, geo([0, 620], [0.3, 660], [s, 1320]), (t) => g(t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * (7 * t + 5 * t * t)))), 0, 0.35); put(x, level(crackle(s, r, 16, 0.3)), 0.1, 0.4);
      return fade(sat(level(x), 1.5), 0.001, 0.08);
    },
  },
  // Dry leaves that glow inside.
  { name: "smolder", loop: true, lufs: -23, make: (r) => { const S = 1.7; return loop(level(mix(S, [level(band(noise(S, r), 2300, 0.9)), 0.4], [level(crackle(S, r, 22, 0.25)), 0.8], [level(patter(S, r, 60, 1200, 3800, 0.006)), 0.4])), 1.3, 0.35); } },
  // Safe! Wet leaves fall together, "flump", and one last little "tsss".
  { name: "pileWet", lufs: -16, make: (r) => fade(mix(0.72, [sat(sine(0.22, geo([0, 480], [0.12, 260]), hit(0.004, 0.15)), 3), 0.6], [level(gain(band(noise(0.3, r), 950, 0.8), hit(0.005, 0.16))), 0.8], [level(bubbles(0.5, r, 34, 480, 1500, geo([0, 1], [0.5, 0.1]))), 0.4, 0.05], [level(gain(band(noise(0.5, r), geo([0, 3000], [0.5, 4800]), 1), swell(0.03, 0.05, 0.4))), 0.25, 0.1]), 0.001, 0.04) },
  // A wide sail of cloth goes by. It is nearest at 0.35 s.
  { name: "sailPass", lufs: -18, make: (r) => fade(mix(0.75, [level(gain(band(noise(0.75, r, "pink"), geo([0, 480], [0.35, 1150], [0.75, 520]), 1.2), (t) => Math.exp(-(((t - 0.35) / 0.13) ** 2)))), 1], [creak(r, 0.4, 640, geo([0, 30], [0.4, 54]), swell(0.1, 0.12, 0.16)), 0.16, 0.16]), 0.002, 0.05) },
  {
    // The great gust. It gathers under the feet, it lifts, it carries, and a whole wood of gold flies with it.
    name: "gust", lufs: -12.5,
    make(r) {
      const s = 3.3, x = silence(s), g = lin([0, 0], [0.12, 0.7], [0.55, 1], [1.7, 0.8], [2.5, 0.45], [s, 0]);
      put(x, wind(r, s, geo([0, 330], [0.6, 900], [1.6, 1250], [2.3, 980], [s, 700]), g, 2), 0, 1); put(x, wind(r, s, geo([0, 440], [0.7, 1320], [1.8, 1760], [s, 1050]), (t) => g(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 1.7 * t)), 9), 0, 0.4);
      put(x, leaves(r, s, lin([0, 120], [0.6, 600], [2, 420], [s, 80]), g), 0, 0.75); put(x, sat(sine(0.8, geo([0, 140], [0.6, 480]), swell(0.1, 0.3, 0.38)), 4), 0, 0.3);
      return fade(sat(level(x), 1.5), 0.002, 0.2);
    },
  },
  // Somebody is awake already.
  { name: "owl", lufs: -24, make: (r) => fade(room(mix(0.95, ...([[0, 0.14, 0.7], [0.24, 0.12, 0.6], [0.42, 0.42, 1]] as const).map(([t, n, a]): [Sig, number, number] => [mix(n, [sine(n, geo([0, 470], [0.4 * n, 520], [n, 455]), swell(0.03, n - 0.1, 0.07)), 0.8], [sine(n, geo([0, 940], [0.4 * n, 1040], [n, 910]), swell(0.03, n - 0.1, 0.07)), 0.18], [gain(band(noise(n, r), 900, 2), swell(0.03, n - 0.1, 0.07)), 0.3]), a, t])), 0.4, 1.8, 1.2, 2000, 0.12), 0.002, 0.1) },
];

/** Boss 8. Its palette: thick old leather, one enormous nose, and a kazoo. */
const kazoo = (m: number): Recipe["make"] => (r) => {
  const s = 0.62, f = hz(m), g = swell(0.02, 0.36, 0.22), p = (t: number) => f * (1 - 0.05 * Math.exp(-t * 28)) * (1 + 0.008 * Math.sin(2 * Math.PI * 6 * t)), b = level(sat(mix(s, [sine(s, p), 0.8], [sine(s, (t) => 2 * p(t)), 0.4]), 3));
  return fade(level(gain(mix(s, [band(b, 900, 1.2), 0.9], [band(b, 2100, 2), 0.6], [band(noise(s, r), 2 * f, 3), 0.15], [low(b, 700), m < 64 ? 0.15 : 0.35]), g)), 0.001, 0.08);
};
type Path = Parameters<typeof voice>[3];
/** The nose speaks. There is no mouth. */
const nose = (r: R, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, breath = 0.16, rough = 0) => { const v = voice(s, f, g, path, r, { size: 0.86, breath, rough, tilt: 1900, vibrato: 0.018 }); return lift(level(mix(s, [v, 1], [band(v, 1050, 3), 0.6])), 1.6, 0.5); };
/** The nose as a trumpet. */
const toot = (r: R, s: number, f: (t: number) => number, g: (t: number) => number) => level(gain(mix(s, [band(saw(s, f), 720, 1.4), 1], [band(saw(s, (t) => 1.006 * f(t)), 1500, 1.8), 0.7], [band(noise(s, r), 1300, 0.8), 0.25]), (t) => g(t) * (0.72 + 0.28 * Math.sin(2 * Math.PI * 27 * t))));
const leather = (r: R, s: number, f: number) => mix(s, [sat(sine(0.2, geo([0, 1.9 * f], [0.05, f], [0.2, 0.7 * f]), hit(0.002, 0.15)), 5), 0.8], [level(gain(band(noise(s, r, "pink"), 760, 0.8), hit(0.002, 0.08))), 0.7]);

export const boot: Recipe[] = [
  ...[58, 70].map((n): Recipe => ({ name: `kazoo.${n}`, note: n, lufs: -21.5, make: kazoo(n) })),
  // One step of the old boot. The laces click.
  { name: "bootStep", takes: 2, lufs: -16, make: (r, k) => fade(mix(0.32, [leather(r, 0.3, k ? 235 : 260), 1], [modes(0.05, 2100, [[1, 1, 0.03]], r), 0.25, 0.05], [modes(0.05, 2500, [[1, 1, 0.03]], r), 0.2, 0.1]), 0.001, 0.04) },
  // DANGER, three times: "haaa!" Air and leaves go into the nose. Each breath is played higher.
  {
    name: "bootBreath", lufs: -11.5,
    make(r) {
      const s = 0.45, g = swell(0.05, 0.27, 0.1);
      return fade(sat(level(mix(s, [level(gain(band(noise(s, r), geo([0, 620], [s, 1750]), 2.2), g)), 0.8], [nose(r, s, geo([0, 250], [s, 420]), g, [[0, "o"], [0.2, "a"], [s, "a"]], 0.7, 0.2), 0.9], [level(patter(s, r, 120, 1300, 3600, 0.006, g)), 0.25])), 1.8), 0.002, 0.03);
    },
  },
  // It holds the air, and everything trembles: "iiiii".
  { name: "bootHeld", lufs: -12, make: (r) => fade(sat(level(mix(0.5, [gain(mix(0.5, [sine(0.5, geo([0, 760], [0.5, 1180])), 0.6], [saw(0.5, geo([0, 380], [0.5, 590])), 0.35]), (t) => swell(0.04, 0.44, 0.02)(t) * (0.6 + 0.4 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 24 * t))), 1], [level(gain(band(noise(0.5, r), geo([0, 1100], [0.5, 1900]), 3), (t) => 0.4 + t)), 0.25])), 1.5), 0.005, 0.015) },
  {
    // At 0.16 s: "TSCHIIIII!" A storm of wet leaves until 0.72 s.
    name: "bootSneeze", lufs: -10.5,
    make(r) {
      const s = 1.2, x = silence(s), at = 0.15, g = lin([0, 0], [0.012, 1], [0.4, 0.85], [0.58, 0.5], [1, 0]);
      put(x, nose(r, 0.15, geo([0, 420], [0.15, 560]), swell(0.02, 0.1, 0.02), [[0, "a"], [0.15, "a"]], 0.5), 0, 0.4);
      put(x, sat(sine(0.3, geo([0, 620], [0.08, 300], [0.3, 170]), hit(0.002, 0.24)), 5), at, 0.6); put(x, nose(r, 0.52, geo([0, 640], [0.12, 760], [0.52, 330]), swell(0.008, 0.28, 0.22), [[0, "e"], [0.1, "i"], [0.52, "u"]], 0.6, 0.35), at, 0.8);
      put(x, level(gain(band(noise(1, r), geo([0, 2600], [0.2, 1700], [1, 800]), 0.7), g)), at, 0.9); put(x, leaves(r, 1, lin([0, 500], [1, 100]), g), at, 0.5);
      return fade(sat(level(x), 2.2), 0.002, 0.1);
    },
  },
  // "Plop!" Something sits in the nose. "Mmh?!"
  { name: "bootPlug", lufs: -13, make: (r) => fade(mix(0.72, [sine(0.14, geo([0, 1150], [0.1, 330]), hit(0.002, 0.11)), 1], [gain(band(noise(0.08, r), 1300, 1), hit(0.001, 0.03)), 0.6], [nose(r, 0.4, geo([0, 260], [0.2, 280], [0.4, 470]), swell(0.03, 0.27, 0.1), [[0, "m"], [0.4, "m"]], 0.1), 0.9, 0.26]), 0.001, 0.04) },
  {
    // The sneeze goes the wrong way: "mmmPFFF" up through the shaft, and "whoooa".
    name: "bootBack", lufs: -13,
    make(r) {
      const s = 0.68, x = silence(s);
      put(x, sat(sine(0.26, geo([0, 260], [0.12, 520], [0.26, 300]), hit(0.004, 0.2)), 4), 0, 0.7); put(x, level(gain(band(noise(0.35, r), geo([0, 600], [0.35, 1400]), 1), hit(0.006, 0.26))), 0, 0.9); put(x, nose(r, 0.5, geo([0, 560], [0.5, 250]), swell(0.03, 0.3, 0.16), [[0, "u"], [0.2, "o"], [0.5, "a"]], 0.2), 0.14, 0.75);
      return fade(x, 0.001, 0.04);
    },
  },
  // It lies: a big soft fall into leaves.
  { name: "bootThud", lufs: -13, make: (r) => fade(mix(0.72, [leather(r, 0.35, 240), 1], [leaves(r, 0.7, lin([0, 600], [0.7, 60]), hit(0.006, 0.6)), 0.55]), 0.001, 0.06) },
  // The sole claps: "klapp".
  { name: "bootClap", lufs: -16, make: (r) => fade(mix(0.26, [level(gain(band(noise(0.2, r), 1150, 0.9), hit(0.001, 0.05))), 0.9], [modes(0.2, 430, [[1, 1, 0.1], [2.2, 0.6, 0.06]], r), 0.7], [level(gain(band(noise(0.1, r), 2000, 1), hit(0.001, 0.03))), 0.4, 0.035]), 0, 0.03) },
  { name: "bootDizzy", lufs: -17, make: (r) => fade(nose(r, 0.8, (t) => 330 - 90 * t + 48 * Math.sin(2 * Math.PI * 3.3 * t), swell(0.05, 0.5, 0.24), [[0, "o"], [0.25, "u"], [0.5, "o"], [0.8, "u"]], 0.18), 0.002, 0.04) },
  // It has to swallow, a mouthful as big as a fist.
  { name: "bootGulp", lufs: -15, make: (r) => fade(mix(0.42, [sat(sine(0.2, geo([0, 620], [0.08, 300], [0.2, 500]), hit(0.006, 0.17)), 2), 0.9], [nose(r, 0.26, geo([0, 300], [0.26, 420]), swell(0.02, 0.16, 0.07), [[0, "m"], [0.26, "m"]]), 0.7, 0.16]), 0.001, 0.03) },
  // Out of the nose like a cork: "PLOPP-tröt!"
  { name: "bootCork", lufs: -12.5, make: (r) => fade(mix(0.55, [sine(0.13, geo([0, 420], [0.09, 1500]), hit(0.001, 0.1)), 1], [gain(band(noise(0.1, r), 1500, 0.8), hit(0.001, 0.04)), 0.7], [toot(r, 0.4, geo([0, 330], [0.12, 440], [0.4, 260]), swell(0.02, 0.2, 0.17)), 0.65, 0.07]), 0.001, 0.04) },
  // Into the handkerchief, or just because it is cross: "TRÖÖÖÖT!"
  { name: "bootToot", lufs: -13, make: (r) => fade(toot(r, 0.85, geo([0, 210], [0.1, 294], [0.6, 277], [0.85, 220]), swell(0.03, 0.62, 0.18)), 0.002, 0.04) },
  // It smells along the ground like a dog.
  { name: "bootSniffs", lufs: -18, make: (r) => { const x = silence(0.66); for (let k = 0; k < 4; k++) put(x, level(gain(band(noise(0.12, r), geo([0, 850], [0.12, 1750]), 2.5), swell(0.02, 0.05, 0.05))), 0.02 + k * 0.155, 0.7 + 0.1 * k); return fade(x, 0.002, 0.02); } },
  { name: "bootHm", lufs: -17, make: (r) => fade(nose(r, 0.3, geo([0, 280], [0.12, 300], [0.3, 450]), swell(0.03, 0.17, 0.09), [[0, "m"], [0.3, "m"]]), 0.002, 0.03) },
  { name: "bootOh", lufs: -16.5, make: (r) => fade(nose(r, 0.38, geo([0, 330], [0.1, 520], [0.38, 370]), swell(0.02, 0.19, 0.16), [[0, "o"], [0.38, "u"]]), 0.002, 0.04) },
  // A handkerchief as large as a sail.
  { name: "bootCloth", lufs: -17, make: (r) => fade(level(gain(mix(0.62, [band(noise(0.62, r, "pink"), geo([0, 520], [0.3, 1200], [0.62, 620]), 1), 1], [band(noise(0.62, r), 2400, 1), 0.3]), (t) => swell(0.12, 0.25, 0.25)(t) * (0.45 + 0.55 * Math.sin(2 * Math.PI * 5.5 * t) ** 2))), 0.002, 0.05) },
  // For the first time in years: "hhhhhh... aaaaaaah!"
  { name: "bootFree", lufs: -15, make: (r) => fade(mix(1.55, [level(gain(band(noise(0.65, r), geo([0, 700], [0.65, 2300]), 1.5), swell(0.3, 0.25, 0.1))), 0.6], [nose(r, 0.95, geo([0, 440], [0.2, 523], [0.95, 330]), swell(0.08, 0.4, 0.47), [[0, "a"], [0.6, "a"], [0.95, "o"]], 0.35), 0.9, 0.6]), 0.002, 0.06) },
  { name: "mouse", takes: 2, lufs: -20, make: (r, k) => fade(mix(0.24, ...[0, 0.11].map((t, i): [Sig, number, number] => [sine(0.1, geo([0, between(r, 1500, 1650)], [0.04, 2100 + 150 * k], [0.1, 1650 + 100 * i]), swell(0.012, 0.045, 0.04)), 0.9 - 0.2 * i, t])), 0.001, 0.02) },
];
