import { band, between, bubbles, crackle, fade, gain, geo, high, hit, level, lift, lin, loop, low, mix, modes, noise, patter, put, room, sat, silence, sine, swell, voice, wander, type Rng } from "./dsp.ts";
import type { Recipe } from "./recipe.ts";

/** Planet 3. Its palette: a huge soft throat, clay, wind chimes, and fire that rings like glass. */
const ring = (r: Rng, f: number, s: number) => modes(s, f, [[1, 1, s], [2.01, 0.3, s * 0.6], [2.76, 0.25, s * 0.35], [5.4, 0.1, s * 0.15]], r);
/** The colours of the rainbow, as notes. */
const RAINBOW = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];

export const red: Recipe[] = [
  {
    // In: air through a nose as big as a barn. It rattles. The game gives it its swell, so it is even here.
    name: "snoreIn", loop: true, lufs: -17.5,
    make(r) {
      const s = 2.3, p = noise(s, r, "pink"), a = wander(r, 7, s), flap = (t: number) => 0.3 + 0.7 * Math.max(0, Math.sin(2 * Math.PI * (24 * t) + 2.2 * a(t))) ** 0.7;
      const x = mix(s, [level(gain(band(p, 430, 2.4), flap)), 1], [level(gain(band(p, 1080, 2.6), flap)), 0.5], [level(gain(band(noise(s, r), 2500, 2), flap)), 0.1], [level(band(p, 700, 1)), 0.25]);
      return loop(sat(level(x), 2), 1.95);
    },
  },
  {
    // Out: a long soft "hooo" with loose lips.
    name: "snoreOut", loop: true, lufs: -19,
    make(r) {
      const s = 2.3, p = noise(s, r, "pink"), a = wander(r, 3, s), b = wander(r, 9, s);
      const x = mix(s, [level(gain(band(p, (t) => 360 * 2 ** (0.12 * a(t)), 5), (t) => 1 + 0.25 * b(t))), 1], [level(band(p, (t) => 780 * 2 ** (0.1 * a(t)), 5)), 0.55], [level(band(p, 1500, 1)), 0.16], [level(gain(band(p, 560, 2), (t) => Math.max(0, Math.sin(2 * Math.PI * 17 * t + b(t))) ** 2)), 0.4]);
      return loop(level(x), 1.95);
    },
  },
  {
    // The turn of the breath: loose skin flaps once. It comes first, and tells the ear "now".
    name: "snort", takes: 2, lufs: -19,
    make(r, take) {
      const s = 0.42, p = noise(s, r, "pink");
      return fade(mix(s, [gain(band(p, geo([0, take ? 480 : 420], [s, take ? 900 : 760]), 2.2), (t) => swell(0.03, 0.1, 0.28)(t) * (0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * (30 * t - 14 * t * t))))), 3], [gain(band(p, geo([0, 1300], [s, 2100]), 2), swell(0.03, 0.08, 0.28)), 0.8]), 0.002, 0.08);
    },
  },
  {
    // The mouth opens: wet lips part, and warm air comes up out of a deep throat. Slower, it is the yawn of somebody who slept well.
    name: "yawn", lufs: -18,
    make(r) {
      const s = 0.95, g = swell(0.12, 0.4, 0.4);
      return fade(mix(s, [level(lift(voice(s, geo([0, 130], [0.35, 235], [s, 120]), g, [[0, "m"], [0.15, "o"], [0.4, "a"], [s, "u"]], r, { size: 0.62, breath: 0.6, tilt: 2200 }), 2, 0.4)), 0.8], [gain(band(noise(s, r, "pink"), geo([0, 500], [0.4, 1300], [s, 600]), 1.5), g), 1.3], [patter(s, r, (t) => 40 * Math.exp(-t * 6), 900, 2600, 0.02), 1.2]), 0.003, 0.12);
    },
  },
  {
    // Wind chimes of clay and brass. They swing when the breath turns.
    name: "chimes", takes: 2, lufs: -26,
    make(r) {
      const s = 1.6, x = silence(s);
      for (let k = 0; k < 9; k++) put(x, modes(0.8, 880 * [1, 1.122, 1.335, 1.498, 1.782, 2][Math.floor(r() * 6)], [[1, 1, between(r, 0.35, 0.8)], [2.7, 0.35, 0.2], [5.1, 0.12, 0.08]], r), r() ** 1.3 * 0.75, between(r, 0.15, 0.45));
      return fade(room(x, 0.2, 1, 1, 5000, 0.2), 0.0005, 0.3);
    },
  },
  {
    // A hiccup, "ah ...", and the sneeze that shoots the rocket out.
    name: "sneeze", lufs: -11.5,
    make(r) {
      const s = 2.4, p = noise(s, r, "pink"), n = noise(s, r), blow = lin([0.72, 0], [0.76, 1], [1.05, 0.55], [s, 0]);
      const x = mix(s, [level(lift(voice(0.16, geo([0, 160], [0.16, 420]), swell(0.01, 0.06, 0.07), [[0, "u"], [0.16, "i"]], r, { size: 0.6, tilt: 2200 }), 2, 0.4)), 0.5],
        [level(lift(voice(0.42, geo([0, 130], [0.42, 230]), swell(0.12, 0.2, 0.08), [[0, "a"], [0.42, "a"]], r, { size: 0.58, breath: 1.1, tilt: 2000 }), 2, 0.4)), 0.6, 0.27],
        [gain(band(p, geo([0.72, 900], [1, 620], [s, 330]), 0.8), blow), 3.4], [gain(band(n, geo([0.72, 3200], [s, 1200]), 0.7), blow), 1.3], [sat(sine(s, geo([0.72, 420], [0.9, 170]), (t) => hit(0.003, 0.6)(t - 0.72)), 3.5), 0.7], [patter(s, r, (t) => (t < 0.75 ? 0.5 : 160 * Math.exp(-(t - 0.75) * 2.5)), 900, 4000, 0.02), 1.2]);
      return fade(room(x, 0.25, 1.5, 1.3, 3000, 0.2), 0.001, 0.5);
    },
  },
  {
    // Rainbow fire: a flame, and in it glass that sings all colours at once.
    name: "rainbowFire", loop: true, lufs: -19,
    make(r) {
      const s = 2.35, p = noise(s, r, "pink"), a = wander(r, 13, s), x = mix(s, [level(gain(band(p, 520, 0.9), (t) => 1 + 0.5 * a(t))), 0.75], [level(crackle(s, r, 14, 0.5)), 0.2]);
      for (const f of RAINBOW) { const w = wander(r, 5, s); put(x, sine(s, f, (t) => 0.5 + 0.5 * w(t)), 0, 0.07); put(x, sine(s, f * 1.004, (t) => 0.5 - 0.5 * w(t)), 0, 0.06); }
      return loop(level(x), 1.95);
    },
  },
  {
    // Water meets it: a gulp, a great puff of steam, and the colours run up through the cloud.
    name: "rainbowPuff", lufs: -13,
    make(r) {
      const s = 1.9, n = noise(s, r), x = mix(s, [sat(sine(s, geo([0, 480], [0.14, 220]), hit(0.003, 0.25)), 3), 0.5], [gain(band(n, geo([0, 1700], [0.07, 5000], [s, 2200]), 0.6), (t) => swell(0.02, 0.12, 1.2)(t) ** 1.5), 1.8], [gain(band(noise(s, r, "pink"), geo([0, 900], [s, 420]), 1), hit(0.006, 0.8)), 1.4]);
      RAINBOW.forEach((f, k) => put(x, ring(r, f * 2, 1), 0.1 + k * 0.065, 0.17));
      return fade(room(x, 0.22, 1, 1.1, 5000, 0.2), 0.0005, 0.35);
    },
  },
  {
    // Hot springs on terraces.
    name: "springs", loop: true, lufs: -25,
    make: (r) => loop(level(mix(2.3, [level(bubbles(2.3, r, 38, 320, 1500)), 1], [level(band(noise(2.3, r, "pink"), 850, 0.8)), 0.25])), 1.95),
  },
  // A clay drum with a goat skin: the middle, and the edge.
  { name: "doum", takes: 2, lufs: -21, make: (r) => fade(room(lift(mix(0.45, [sat(sine(0.45, geo([0, 420], [0.05, between(r, 172, 182)]), hit(0.0015, 0.34)), 3), 1], [gain(band(noise(0.45, r), 900, 1), hit(0.0006, 0.03)), 0.8]), 1.5, 0.7), 0.14, 0.9, 0.5, 3000, 0.08), 0, 0.1) },
  { name: "tek", takes: 3, lufs: -25, make: (r) => fade(room(mix(0.18, [modes(0.18, between(r, 610, 660), [[1, 0.7, 0.07], [1.59, 0.6, 0.05], [2.9, 0.5, 0.035]], r), 0.8], [gain(high(noise(0.18, r), 2200), hit(0.0003, 0.025)), 0.7]), 0.12, 0.8, 0.4, 4500, 0.05), 0, 0.04) },
  {
    // Deep inside: a heart as large as a house, through skin.
    name: "bigHeart", lufs: -20,
    make: (r) => fade(room(lift(mix(1.1, [low(sat(sine(0.5, geo([0, 260], [0.08, 128]), hit(0.012, 0.35)), 3), 1300), 1], [low(sat(sine(0.5, geo([0, 300], [0.08, 150]), hit(0.01, 0.28)), 3), 1500), 0.7, 0.27]), 2.4, 0.5), 0.3, 1.6, 1, 1600, 0.2), 0.002, 0.2),
  },
];
