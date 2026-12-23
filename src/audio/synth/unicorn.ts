import { band, between, bubble, bubbles, fade, gain, geo, high, hit, hz, level, lift, lin, loop, mix, modes, noise, patter, put, room, sat, silence, sine, swell, voice, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Boss 3. Its palette: a singer who loves her own voice, big wet feathers, brass, and three lamps of glass. */
const lamp = (r: Rng, m: number, s = 1.2) => modes(s, hz(m), [[1, 1, s], [1.004, 0.5, s * 0.9], [2.0, 0.25, s * 0.6], [2.76, 0.25, s * 0.35], [5.4, 0.08, 0.15]], r);
type Path = Parameters<typeof voice>[3];
const aria = (r: Rng, s: number, f: (t: number) => number, g: (t: number) => number, path: Path, vibrato = 0.035, breath = 0.06) => level(voice(s, f, g, path, r, { size: 1.16, tilt: 3000, vibrato, breath }));
/** Long feathers that slide over each other. `beats` is how often the wing moves. */
const wings = (r: Rng, s: number, beats: number, wet = 0): Sig => {
  const g = (t: number) => Math.max(0, Math.sin((Math.PI * beats * t) / s * 1)) ** 0.8 * (Math.floor((beats * t) / s) % 2 ? 0.7 : 1);
  const f = (t: number) => Math.abs(Math.sin((Math.PI * beats * t) / s));
  return mix(s, [gain(band(noise(s, r, "pink"), (t) => 420 + 900 * f(t), 1.1), beats === 1 ? g : f), 2.2], [patter(s, r, (t) => 30 + 260 * f(t), wet ? 900 : 1800, wet ? 3600 : 6500, wet ? 0.02 : 0.008, f), 1.6]);
};
const diva = (m: number): Recipe["make"] => (r) => {
  const s = 0.95, f = hz(m);
  return fade(room(aria(r, s, (t) => f * (1 - 0.06 * Math.exp(-t * 22)), swell(0.05, 0.45, 0.42), [[0, "o"], [0.12, "a"], [s, "a"]]), 0.26, 1.4, 1.4, 4500, 0.25), 0.001, 0.3);
};

export const unicorn: Recipe[] = [
  ...[70, 80].map((n): Recipe => ({ name: `diva.${n}`, note: n, lufs: -21, make: diva(n) })),
  {
    // The curtain of wings opens, and she sings a flourish for herself. Feathers at 0.55 s, open at 0.95 s, sparkle at 1.3 s.
    name: "uniIntro", lufs: -14,
    make(r) {
      const s = 2.3, x = silence(s), pitch = geo([0, 392], [0.18, 392], [0.2, 523], [0.36, 523], [0.38, 659], [0.54, 659], [0.56, 784], [1.15, 784]);
      put(x, level(wings(r, 0.8, 1)), 0.5, 0.6); put(x, aria(r, 1.15, pitch, swell(0.04, 0.8, 0.3), [[0, "a"], [0.5, "a"], [1.15, "i"]], 0.045), 0.95, 0.5);
      for (const [k, m] of [84, 88, 91, 96].entries()) put(x, lamp(r, m, 0.8), 1.3 + k * 0.06, 0.13);
      return fade(room(x, 0.24, 1.4, 1.3, 5000, 0.2), 0.002, 0.3);
    },
  },
  {
    // THE sign: she breathes in, longer and longer, and three lamps light up in the horn, each one higher. Then everything trembles.
    name: "hornSign", lufs: -11,
    make(r) {
      const s = 3, n = noise(s, r), g = (t: number) => (0.42 + 0.58 * (t / s) ** 1.5) * Math.min(1, t / 0.08) * Math.min(1, (s - t) / 0.03), rise = geo([0, 392], [s, 784]), shake = (t: number) => (t > 2.55 ? 0.6 + 0.4 * Math.sin(2 * Math.PI * 17 * t) : 1);
      const x = mix(s, [gain(band(n, geo([0, 700], [s, 2400]), 2.6), (t) => g(t) * shake(t)), 2.6], [sine(s, rise, (t) => g(t) * shake(t)), 0.42], [sine(s, (t) => rise(t) * 2.004, (t) => g(t) * shake(t)), 0.25], [sine(s, (t) => rise(t) * 3.01, (t) => g(t) * shake(t)), 0.1]);
      for (const [k, m] of [67, 74, 79].entries()) { put(x, lamp(r, m, 1.5), 0.15 + k * 0.95, 0.3 + k * 0.06); put(x, lamp(r, m + 12, 1), 0.15 + k * 0.95, 0.14); }
      return x;
    },
  },
  {
    // The fake: no breath at all, only sparkles, and she giggles.
    name: "hornFake", lufs: -14.5,
    make(r) {
      const s = 2.4, x = silence(s);
      for (let k = 0; k < 16; k++) put(x, lamp(r, [84, 88, 91, 93, 96][Math.floor(r() * 5)], 0.4), 0.005 + k * 0.135 + (k ? r() * 0.05 : 0), between(r, 0.08, 0.2));
      for (const [t0, f] of [[0.2, 560], [1.25, 640]]) for (let k = 0; k < 5; k++) put(x, aria(r, 0.11, geo([0, f - k * 22], [0.11, (f - k * 22) * 0.82]), swell(0.012, 0.035, 0.05), [[0, "i"], [0.11, "i"]], 0, 0.4), t0 + k * 0.125, 0.5 - k * 0.04);
      return fade(x, 0.001, 0.1);
    },
  },
  {
    // A wheel of fire leaves the mouth: "fwoooom", and it spins.
    name: "wheelBlow", lufs: -13,
    make(r) {
      const s = 1.6, p = noise(s, r, "pink"), spin = (t: number) => 0.65 + 0.35 * Math.sin(2 * Math.PI * (4 * t + 3 * t * t));
      const x = mix(s, [sat(gain(band(p, geo([0, 280], [0.16, 1300], [s, 480]), 0.8), (t) => swell(0.07, 0.12, 1.3)(t) * spin(t)), 2), 2.4], [sat(sine(s, geo([0, 160], [0.14, 380], [0.6, 210]), swell(0.08, 0.06, 0.6)), 3), 0.55], [gain(high(noise(s, r), 2600), (t) => swell(0.08, 0.05, 0.9)(t) * spin(t)), 0.35]);
      for (const [k, m] of [72, 76, 79, 84, 88].entries()) put(x, gain(lamp(r, m, 1.1), spin), 0.06 + k * 0.03, 0.09);
      return fade(x, 0.002, 0.35);
    },
  },
  { name: "wheelFake", lufs: -16, make: (r) => fade(mix(0.95, [gain(band(noise(0.95, r), geo([0, 2600], [0.4, 900]), 1.6), (t) => swell(0.01, 0.05, 0.4)(t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 23 * t))), 1.6], ...[91, 88, 96, 84, 93].map((m, k): [Sig, number, number] => [lamp(r, m, 0.5), 0.16, 0.05 + k * 0.09])), 0.001, 0.15) },
  { name: "sparkle", loop: true, lufs: -25, make: (r) => { const s = 1.95, x = silence(s); for (let k = 0; k < 34; k++) { const t = r() * 1.95, y = lamp(r, [84, 88, 91, 93, 96][Math.floor(r() * 5)], 0.4), g = between(r, 0.1, 0.4); put(x, y, t, g); put(x, y, t - 1.95, g); } return level(x); } },
  {
    // She lands on her perch, wet to the bone: flop, the brass rail rings, "ouf!"
    name: "perchLand", lufs: -13,
    make(r) {
      const s = 1.5, x = silence(s), at = 0.12;
      put(x, gain(band(noise(0.6, r, "pink"), geo([0, 900], [0.5, 380]), 0.9), hit(0.002, 0.45)), at, 3); put(x, patter(1, r, lin([0, 320], [1, 12]), 900, 3800, 0.02, lin([0, 1], [1, 0.25])), at, 1.3);
      put(x, sat(sine(0.4, geo([0, 420], [0.06, 190]), hit(0.002, 0.25)), 3), at, 0.7); put(x, modes(1.2, 466, [[1, 0.7, 1.1], [2.71, 0.5, 0.8], [5.15, 0.3, 0.5]], r), at, 0.3);
      put(x, aria(r, 0.4, geo([0, 520], [0.4, 300]), swell(0.02, 0.1, 0.27), [[0, "a"], [0.4, "u"]], 0.02, 0.4), at + 0.16, 0.45);
      return fade(room(x, 0.15, 1, 0.8, 3800, 0.1), 0.001, 0.25);
    },
  },
  { name: "wingFlop", takes: 2, lufs: -20, make: (r) => fade(mix(0.5, [level(wings(r, 0.4, 1, 1)), 0.8], [gain(band(noise(0.5, r, "pink"), 480, 1), (t) => hit(0.002, 0.14)(t - 0.34)), 1.6], [bubbles(0.3, r, 24, 600, 1600), 0.3, 0.2]), 0.002, 0.06) },
  // Like a dog after a bath.
  { name: "wingShake", lufs: -14.5, make: (r) => fade(mix(1.05, [level(wings(r, 0.95, 13, 1)), 0.9], [patter(1.05, r, 260, 1500, 6000, 0.012, swell(0.1, 0.6, 0.3)), 1.4], [aria(r, 0.9, (t) => 440 * (1 + 0.12 * Math.sin(2 * Math.PI * 13 * t)), swell(0.1, 0.5, 0.3), [[0, "u"], [0.9, "u"]], 0, 0.3), 0.3]), 0.002, 0.08) },
  { name: "wingsClose", lufs: -18, make: (r) => fade(mix(0.5, [level(wings(r, 0.42, 1)), 1], [gain(band(noise(0.5, r, "pink"), 600, 1), (t) => hit(0.003, 0.1)(t - 0.33)), 1.2]), 0.002, 0.06) },
  {
    // One lamp of the horn goes out: pfff, and its note slides down.
    name: "bandOut", lufs: -13,
    make(r) {
      const s = 1.3, x = mix(s, [gain(band(noise(s, r), geo([0, 5200], [s, 1600]), 0.7), (t) => hit(0.006, 1.1)(t)), 1.6], [sine(s, geo([0, 1568], [0.7, 392]), swell(0.004, 0.2, 0.6)), 0.4], [sine(s, geo([0, 3140], [0.7, 784]), swell(0.004, 0.1, 0.5)), 0.12], [gain(high(noise(s, r), 2500), hit(0.0004, 0.03)), 0.9], [modes(s, 1240, [[1, 0.8, 0.12], [1.7, 0.6, 0.09], [2.6, 0.5, 0.06]], r), 0.5]);
      return fade(room(x, 0.18, 1, 0.9, 5000, 0.12), 0, 0.2);
    },
  },
  // How dare you! Each time the great voice breaks a little more.
  ...[1, 2, 3].map((n): Recipe => ({ name: `uniOw${n}`, lufs: -16, make: (r) => { const f = 620 + n * 60, s = 0.9, crackAt = 0.2 + n * 0.05; return fade(room(aria(r, s, (t) => f * (t < crackAt ? 1 + 0.35 * (t / crackAt) : 0.78 - 0.18 * (t - crackAt)) , swell(0.02, 0.3, 0.55), [[0, "a"], [crackAt, n === 3 ? "i" : "a"], [s, "o"]], 0.05, 0.12), 0.2, 1.2, 1, 4500, 0.12), 0.002, 0.15); } })),
  { name: "uniOoh", lufs: -17.5, make: (r) => fade(room(aria(r, 1.1, geo([0, 440], [0.35, 700], [1.1, 587]), swell(0.12, 0.45, 0.5), [[0, "u"], [0.5, "o"], [1.1, "u"]], 0.04), 0.24, 1.3, 1.2, 4500, 0.2), 0.003, 0.25) },
  { name: "uniScream", lufs: -15.5, make: (r) => fade(room(mix(1.1, [gain(high(noise(1.1, r), 3000), hit(0.0003, 0.03)), 0.8], [aria(r, 0.9, geo([0, 620], [0.12, 1180], [0.9, 880]), swell(0.03, 0.45, 0.4), [[0, "i"], [0.2, "a"], [0.9, "a"]], 0.06, 0.15), 0.6, 0.15]), 0.18, 1.1, 0.9, 4500, 0.12), 0.001, 0.15) },
  {
    // The exit, 0.5 s after the last hit. The dark paint runs off, poof, two tiny wings. A look, a look, "oh!" A burp in all colours, small hooves, and the bubble pops.
    name: "uniOut", lufs: -15,
    make(r) {
      const s = 6.7, x = silence(s), t = (at: number) => at - 0.5;
      put(x, bubbles(1.4, r, 22, 400, 1500), t(0.7), 0.8); put(x, gain(band(noise(1.4, r, "pink"), geo([0, 900], [1.4, 420]), 1.4), swell(0.1, 0.9, 0.4)), t(0.7), 0.8);
      put(x, gain(band(noise(0.5, r, "pink"), geo([0, 1500], [0.4, 600]), 0.9), hit(0.006, 0.4)), t(2.15), 2.4); put(x, lamp(r, 88, 0.8), t(2.2), 0.2);
      for (const [at, f] of [[2.6, 520], [3.1, 600]]) put(x, aria(r, 0.22, geo([0, f], [0.22, f * 1.3]), swell(0.03, 0.08, 0.1), [[0, "m"], [0.22, "u"]], 0.01, 0.2), t(at), 0.4);
      put(x, aria(r, 0.75, geo([0, 660], [0.2, 988], [0.75, 880]), swell(0.03, 0.35, 0.35), [[0, "o"], [0.75, "a"]], 0.04), t(3.6), 0.5);
      put(x, level(lift(voice(0.5, geo([0, 120], [0.3, 170], [0.5, 105]), swell(0.02, 0.3, 0.17), [[0, "o"], [0.3, "a"], [0.5, "o"]], r, { size: 1, rough: 1, tilt: 1800 }), 2, 0.4)), t(4.5), 0.5); put(x, bubble(330, 0.3, 1.2), t(4.85), 0.6);
      for (let k = 0; k < 11; k++) put(x, modes(0.1, k % 2 ? 940 : 760, [[1, 1, 0.06], [2.3, 0.5, 0.03]], r), t(5 + k * 0.17), 0.5 - k * 0.03);
      put(x, bubble(1300, 0.05, 0.4), t(6.1), 0.7); for (const [k, m] of [84, 86, 88, 91, 93, 96].entries()) put(x, lamp(r, m, 0.9), t(6.12 + k * 0.07), 0.13);
      return fade(room(level(x), 0.18, 1.2, 1.1, 4500, 0.15), 0.001, 0.4);
    },
  },
];
