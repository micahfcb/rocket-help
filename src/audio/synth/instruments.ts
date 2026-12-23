import { band, between, fade, gain, geo, high, hit, hz, len, level, lift, lin, loop, low, mix, modes, noise, put, room, sat, saw, silence, sine, SR, swell, voice, wander, type Rng, type Sig } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/**
 * The little orchestra. Each instrument is one or a few recorded notes with its room already on it,
 * and the sequencer plays them at other pitches. That is a tenth of the size of finished songs,
 * and the music can change at any beat.
 */
const PAD = 2.4;

/** Several players on one note, never quite together. */
function section(s: number, midi: number, players: number, r: Rng, cut: number | ((t: number) => number), vib = 0.004): Sig {
  const o = silence(s);
  for (let k = 0; k < players; k++) {
    const d = 2 ** (between(r, -9, 9) / 1200), v = between(r, 4.6, 6.1), p = r(), w = wander(r, 3, s);
    put(o, saw(s, (t) => hz(midi) * d * (1 + vib * Math.sin(2 * Math.PI * (v * t + p)) + 0.0015 * w(t)), 1, r()));
  }
  return low(o, cut, 0.7);
}
function strings(notes: [number, number][], r: Rng): Sig {
  const s = PAD + 0.6, x = silence(s);
  for (const [m, g] of notes) put(x, level(section(s, m, 5, r, 2100)), 0, g);
  put(x, level(band(noise(s, r, "pink"), 2600, 0.6)), 0, 0.05); // bows
  const y = mix(s, [x, 1], [band(x, 520, 1.2), 0.5], [band(x, 1250, 1.4), 0.4]);
  // Keep the settled part, so that the loop has the room in it.
  return loop(level(room(y, 0.3, 1.5, 2, 3000, 0)).slice(len(0.25)) as Sig, PAD, 0.35);
}
function choir(notes: [number, number][], r: Rng): Sig {
  const s = PAD + 0.6, x = silence(s);
  for (const [m, g] of notes) for (let k = 0; k < 3; k++) {
    put(x, level(voice(s, hz(m) * 2 ** (between(r, -10, 10) / 1200), 1, [[0, "a"], [s / 2, "o"], [s, "a"]], r, { size: between(r, 1.02, 1.22), breath: 0.1, tilt: 1900, vibrato: 0.009 })), 0, g / 2);
  }
  return loop(level(room(x, 0.45, 1.7, 2.6, 4200, 0)).slice(len(0.25)) as Sig, PAD, 0.35);
}
/** A horn that blooms: the harder the breath, the brighter the tone. */
const horn = (m: number): Recipe["make"] => (r) => {
  const s = 1.5, cut = geo([0, 500], [0.05, 2300], [0.25, 1500], [s, 900]), f = hz(m);
  const x = section(s, m, 3, r, (t) => cut(t) + f * 0.8, 0.0035);
  const y = mix(s, [sat(level(x), 1.6), 1], [level(band(x, 640, 1.6)), 0.4], [gain(band(noise(s, r), f * 2, 2), hit(0.01, 0.07)), 0.25]);
  return fade(room(gain(level(y), (t) => swell(0.035, 0.75, 0.7)(t) * (1 - 0.25 * Math.min(1, t * 2))), 0.26, 1.4, 1.5, 3500, 0.35), 0.001, 0.4);
};
const bow = (m: number): Recipe["make"] => (r) => {
  const s = 0.42, x = section(s, m, 6, r, geo([0, 3600], [0.2, 1700]));
  const y = mix(s, [level(x), 1], [level(band(x, 1100, 1.5)), 0.35], [gain(high(noise(s, r), 2500), hit(0.001, 0.035)), 0.3]);
  return fade(room(gain(level(y), hit(0.008, 0.42)), 0.24, 1.2, 1, 3500, 0.22), 0.001, 0.2);
};
const bass = (m: number): Recipe["make"] => (r) => {
  const s = 0.95, x = section(s, m, 2, r, 1800, 0);
  const y = sat(level(mix(s, [x, 1], [band(x, 750, 0.8), 5])), 3);
  return fade(gain(mix(s, [y, 1], [gain(band(noise(s, r), 1500, 1), hit(0.0005, 0.02)), 0.4]), hit(0.004, 1.5)), 0.001, 0.12);
};
/** Rosewood bars. */
const mallet = (m: number): Recipe["make"] => (r) => {
  const s = 0.75;
  return fade(room(lift(mix(s, [modes(s, hz(m), [[1, 0.62, 0.9], [2, 0.4, 0.5], [3.93, 0.42, 0.25], [9.2, 0.12, 0.06]], r), 0.7], [gain(band(noise(s, r), 1900, 1.2), hit(0.0004, 0.02)), 1.1], [modes(s, 640, [[1, 0.3, 0.04]], r), 0.5]), 1.2, 0.7), 0.16, 1, 1, 4000, 0.15), 0, 0.2);
};
const bell = (m: number): Recipe["make"] => (r) => {
  const s = 1.3;
  return fade(room(mix(s, [modes(s, hz(m), [[1, 1, 1.5], [1.003, 0.4, 1.3], [2.0, 0.22, 0.9], [2.76, 0.3, 0.5], [5.4, 0.13, 0.2]], r), 0.55], [gain(high(noise(s, r), 5000), hit(0.0003, 0.007)), 0.25]), 0.24, 1.2, 1.6, 5500, 0.25), 0, 0.4);
};
/** Somebody whistles the tune: breath and a warm, round tone. */
const whistle = (m: number): Recipe["make"] => (r) => {
  const s = 1.35, f = hz(m), g = swell(0.05, 0.65, 0.6), w = wander(r, 7, s);
  const pitch = (t: number) => f * (1 - 0.045 * Math.exp(-t * 45)) * (1 + 0.007 * Math.min(1, t * 2.5) * Math.sin(2 * Math.PI * 5.3 * t) + 0.0015 * w(t));
  const x = mix(s, [sine(s, pitch), 1], [sine(s, (t) => pitch(t) * 2), 0.16], [sine(s, (t) => pitch(t) * 3), 0.05], [band(noise(s, r), f, 14), 1.1], [band(noise(s, r), f * 2.1, 3), 0.16]);
  return fade(room(gain(x, g), 0.26, 1.3, 1.6, 4200, 0.3), 0.001, 0.4);
};
/** A plucked string (Karplus-Strong). */
const pluck = (m: number): Recipe["make"] => (r) => {
  const s = 1.1, o = silence(s), f = hz(m), d = SR / f, N = Math.floor(d - 0.5), frac = d - 0.5 - N;
  const exc = low(noise(N / SR + 0.01, r), 4200), line = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) line[i] = exc[i];
  let prev = 0, i = 0;
  for (let k = 0; k < o.length; k++) {
    const a = line[i], b = line[(i + 1) % (N + 1)], v = a + (b - a) * frac;
    o[k] = v; line[i] = (v + prev) * 0.5 * 0.9965; prev = v; i = (i + 1) % (N + 1);
  }
  return fade(room(mix(s, [level(o), 0.8], [band(o, 420, 1.3), 0.6], [gain(high(noise(s, r), 3000), hit(0.0003, 0.006)), 0.12]), 0.2, 1.1, 1.2, 4500, 0.2), 0.0008, 0.3);
};
const sleigh = (r: Rng) => {
  const s = 0.42, x = silence(s);
  for (let k = 0; k < 26; k++) put(x, modes(0.25, between(r, 2900, 6400), [[1, 1, between(r, 0.08, 0.24)], [1.51, 0.5, 0.08]], r), r() ** 2 * 0.1, between(r, 0.1, 0.4));
  return fade(level(x), 0.001, 0.08);
};

const note = (name: string, n: number, lufs: number, make: Recipe["make"], loops = false): Recipe => ({ name: `${name}.${n}`, note: n, lufs, make, loop: loops });

export const instruments: Recipe[] = [
  note("padMaj", 60, -26, (r) => strings([[55, 0.8], [60, 1], [64, 0.7], [67, 0.6], [72, 0.35]], r), true),
  note("padMin", 60, -26, (r) => strings([[55, 0.8], [60, 1], [63, 0.7], [67, 0.6], [72, 0.35]], r), true),
  note("choirMaj", 60, -25, (r) => choir([[60, 0.9], [64, 0.7], [67, 0.8], [72, 0.7]], r), true),
  note("choirMin", 60, -25, (r) => choir([[60, 0.9], [63, 0.7], [67, 0.8], [72, 0.7]], r), true),
  ...[60, 67, 74].map((n) => note("horn", n, -21, horn(n))),
  ...[57, 67].map((n) => note("bow", n, -23, bow(n))),
  ...[40, 48].map((n) => note("bass", n, -24, bass(n))),
  ...[60, 72].map((n) => note("mallet", n, -23, mallet(n))),
  ...[74, 86].map((n) => note("bell", n, -24, bell(n))),
  ...[70, 78].map((n) => note("whistle", n, -23, whistle(n))),
  ...[58, 70].map((n) => note("pluck", n, -23, pluck(n))),
  {
    // Inside a planet: one breath of stone, for the low end of a big hollow.
    ...note("drone", 57, -29, (r) => {
      const s = 3, x = silence(s), n = noise(s, r, "pink"), m = noise(s, r, "pink");
      for (const [i, [k, q, g]] of ([[1, 45, 0.6], [1.5, 55, 0.5], [2, 60, 0.9], [3, 70, 0.5], [4.02, 70, 0.3]] as const).entries()) put(x, band(i % 2 ? m : n, 220 * k, q), 0, g);
      put(x, level(section(s, 45, 3, r, 700)), 0, 0.12);
      return loop(level(room(lift(x, 1.6, 0.6), 0.5, 2, 3, 2200, 0)).slice(len(0.25)) as Sig, 2.4, 0.35);
    }, true),
  },
  {
    name: "taiko", takes: 2, lufs: -20,
    make(r) {
      const s = 0.6;
      return fade(room(lift(mix(s, [gain(high(noise(s, r), 1900), hit(0.0004, 0.02)), 0.8], [sat(sine(s, geo([0, 500], [0.075, between(r, 212, 225)]), hit(0.0015, 0.38)), 4), 0.9], [gain(band(noise(s, r), 640, 0.8), hit(0.002, 0.22)), 1]), 1.3, 0.65), 0.2, 1.3, 0.9, 2600, 0.15), 0, 0.15);
    },
  },
  {
    name: "tom", takes: 2, lufs: -22,
    make(r) {
      const s = 0.4;
      return fade(room(mix(s, [gain(high(noise(s, r), 2400), hit(0.0004, 0.01)), 0.4], [sat(sine(s, geo([0, 640], [0.06, between(r, 300, 320)]), hit(0.001, 0.26)), 2.4), 0.9]), 0.15, 1, 0.6, 3000, 0.1), 0, 0.1);
    },
  },
  {
    name: "snare", takes: 2, lufs: -23,
    make(r) {
      const s = 0.3;
      return fade(room(mix(s, [gain(high(noise(s, r), 1800), hit(0.0006, 0.17)), 0.6], [modes(s, 290, [[1, 1, 0.1], [1.6, 0.6, 0.07]], r), 0.5]), 0.16, 0.9, 0.6, 5000, 0.1), 0, 0.08);
    },
  },
  { name: "shaker", takes: 3, lufs: -29, make: (r) => fade(gain(band(noise(0.11, r), between(r, 5600, 6600), 0.9), swell(0.018, 0.004, between(r, 0.05, 0.08))), 0.001, 0.02) },
  { name: "sleigh", takes: 2, lufs: -27, make: sleigh },
  {
    name: "crash", lufs: -22,
    make(r) {
      const s = 1.5, n = noise(s, r), x = mix(s, [gain(high(n, geo([0, 2400], [s, 5200])), hit(0.002, 2.2)), 0.7]);
      put(x, modes(s, 610, [[1, 0.3, 0.5], [2.37, 0.4, 0.8], [3.91, 0.4, 0.9], [5.43, 0.4, 0.9], [7.7, 0.4, 0.8], [9.9, 0.3, 0.7]], r), 0, 0.12);
      return fade(x, 0, 0.7);
    },
  },
  { name: "rise", lufs: -22, make: (r) => fade(gain(band(noise(1.5, r), geo([0, 1400], [1.5, 6000]), 0.8), lin([0, 0], [0.9, 0.22], [1.47, 1], [1.5, 0])), 0.01, 0.005) },
];

/** The voice of the egg boss: a fat, grumpy reed, and spoons on a shell. */
const reed = (m: number): Recipe["make"] => (r) => {
  const s = 0.62, f = hz(m), w = wander(r, 12, s);
  const x = saw(s, (t) => f * (1 - 0.05 * Math.exp(-t * 40)) * (1 + 0.004 * w(t)), 1), y = saw(s, (t) => f * 1.004 * (1 + 0.004 * w(t + 0.1)), 1, 0.5);
  const src = mix(s, [x, 1], [y, -0.85]); // two saws against each other: a hollow, nasal pulse
  const z = mix(s, [level(band(src, 470, 2.6)), 1], [level(band(src, 1150, 3.5)), 0.55], [level(band(src, 2600, 3)), 0.18], [gain(band(noise(s, r), 1400, 2), hit(0.001, 0.03)), 0.6]);
  return fade(room(gain(sat(level(z), 1.8), swell(0.014, 0.2, 0.36)), 0.18, 1.1, 0.9, 2800, 0.15), 0.001, 0.12);
};
export const eggInstruments: Recipe[] = [
  ...[45, 55, 66].map((n) => note("reed", n, -20.5, reed(n))),
  {
    name: "spoon", takes: 2, lufs: -25,
    make: (r) => fade(room(mix(0.16, [gain(high(noise(0.16, r), 2600), hit(0.0003, 0.008)), 0.5], [modes(0.16, between(r, 900, 960), [[1, 1, 0.07], [1.47, 0.6, 0.05], [2.9, 0.4, 0.03]], r), 0.7]), 0.12, 0.8, 0.4, 4000, 0.05), 0, 0.04),
  },
];
